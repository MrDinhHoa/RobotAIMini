/**
 * views.js — the four study views of the Ø48 robot: taken apart, step-by-step assembly,
 * internal wiring and schematic. main.js owns rendering and driving ("robot" view).
 */
import * as THREE from 'three';
import { MODULES, STEPS, cutLength, moduleKey } from './buildGuide.js';
import { LAYERS, LIFT, MAX_LIFT, layerOf, liftOf, wireLift } from './layers.js';
import { PART_DATA, partPicture, pinTable } from './partArt.js';
import { SHEET, buildSchematicSVG } from './schematic.js';
import { GROUPS, KINDS, NETS, WIRES, pinName } from './wiring.js';
import routes from './wireRoutes.json' with { type: 'json' };

export const VIEW_NAMES = ['robot', 'explode', 'build', 'wiring', 'schematic'];
const $ = (id) => document.getElementById(id);
const ease = (k) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const TOTAL_JOINTS = WIRES.length * 2;
// Module of the 3D model -> part names used in the netlist
const NET_PARTS = {
  battery: ['bat'], bms: ['bms'], switch: ['sw'], jack: ['jack'], buck: ['buck'], drvR: ['drvR'], drvL: ['drvL'], s3zero: ['s3zero'], xiao: ['xiao'],
  amp: ['amp'], speaker: ['spk'], mic: ['mic'], lcd: ['lcd'], tof: ['tof'], motor: ['mFR', 'mFL', 'mRR', 'mRL'],
};
const wiresOf = (key) => WIRES.filter((w) => [w.from, w.to].some((ref) => NET_PARTS[key]?.includes(ref.split('.')[0])));
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

/** Brings a row into view, whether the list itself or the whole side panel scrolls. */
function reveal(list, row) {
  if (list.scrollHeight > list.clientHeight + 1) {
    list.scrollTop = row.offsetTop - list.clientHeight / 2;
    return;
  }
  const side = list.closest('.sidebar');
  if (side.scrollHeight > side.clientHeight + 1) side.scrollTop += row.getBoundingClientRect().top - side.getBoundingClientRect().top - side.clientHeight / 2;
}

/**
 * ctx: { camera, wrap, state, getRobot, flyLocal(target, dir, dist, ms), refreshTags(), onPart(partId),
 *        enter(view) } — see main.js
 */
export function createViews(ctx) {
  const { camera, wrap, state } = ctx;
  let robot = null;
  let objects = []; // { obj, key, home, center, index }
  let wires = []; // meshes, index = id - 1
  let view = 'robot';
  let k = 0; // how far apart the parts are, 0..1
  let isolated = null;
  let step = 0;
  let stepAt = 0;
  let autoplay = false;
  let sel = { net: null, wire: null, part: null }; // one net, one wire of it, or all wires of a part
  let chosen = null; // Set of highlighted wire ids, null = all
  const hiddenGroups = new Set();
  const hiddenLayers = new Set();
  let split = 0; // wiring view: how far the layers are apart, 0..1
  let splitGoal = 0.55;
  let bentAt = null; // split the wire meshes are currently shaped for
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Robot parts ----------
  function bind(next) {
    robot = next;
    objects = [];
    wires = [];
    if (robot.dims.model !== 'compact') return;
    robot.root.updateMatrixWorld(true);
    const add = (obj, key) => {
      const center = robot.root.worldToLocal(new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()));
      objects.push({ obj, key, home: obj.position.clone(), center, index: objects.filter((o) => o.key === key).length });
    };
    for (const g of [robot.gDrive, robot.gDeck1, robot.gDeck2, robot.gHead]) for (const c of g.children) add(c, moduleKey(c.userData.mod));
    add(robot.gShell, 'shell');
    wires = [...robot.gWires.children];
    for (const w of wires) {
      w.userData.count = w.geometry.index.count;
      w.userData.base = w.geometry.attributes.position.array.slice();
      w.userData.points = w.userData.path.points.map((p) => p.clone());
      w.userData.ends = [WIRES[w.userData.wireId - 1].from, WIRES[w.userData.wireId - 1].to].map((r) => r.split('.')[0]);
    }
    bentAt = 0;
    robot.root.add(...pulses);
    layout();
    paintWires();
  }

  /** Stretches every wire to the current distance between the layers. */
  function bendWires() {
    const s = view === 'wiring' ? ease(split) : 0;
    if (s === bentAt) return;
    bentAt = s;
    for (const w of wires) {
      const { base, points, ends, path } = w.userData;
      const pos = w.geometry.attributes.position;
      const ring = pos.count / points.length;
      points.forEach((p, i) => {
        const up = wireLift(p.y, p.z, ends[0], ends[1], s);
        path.points[i].y = p.y + up;
        for (let j = i * ring; j < (i + 1) * ring; j++) pos.array[j * 3 + 1] = base[j * 3 + 1] + up;
      });
      pos.needsUpdate = true;
      w.geometry.computeBoundingSphere();
      w.userData.cum = null;
    }
  }

  const offsetOf = (o, [x, y, z], amount) =>
    new THREE.Vector3((moduleKey(o.key) === 'motor' || o.key === 'wheel' ? Math.sign(o.center.x) : 1) * x * amount, y * amount, z * amount);

  /** Places and shows every part for the current view. */
  function layout() {
    if (!objects.length) return;
    const now = performance.now();
    const order = new Map(); // module -> first step
    STEPS.forEach((s, i) => s.add?.forEach((m) => order.set(m, i)));
    const s = STEPS[step];
    const count = s.add ? objects.filter((o) => s.add.includes(o.key)).length : 0;
    let n = 0;
    for (const o of objects) {
      let visible = true;
      let amount = 0;
      let dir = [0, 0, 0];
      if (view === 'explode') {
        dir = MODULES[o.key][3];
        amount = ease(k);
        visible = !isolated || isolated === o.key;
      } else if (view === 'build') {
        visible = order.get(o.key) <= step;
        if (order.get(o.key) === step) {
          // Parts of one step land one after another
          const t = still ? 1 : (now - stepAt - 350 - (n++ * 900) / Math.max(1, count - 1)) / 900;
          dir = s.from;
          amount = 1 - ease(t);
          visible = t > 0;
        }
      } else if (view === 'wiring') {
        visible = o.key !== 'shell' && o.key !== 'wheel' && !hiddenLayers.has(layerOf(o.key));
        dir = [0, 1, 0];
        amount = liftOf(o.key, ease(split));
      }
      o.obj.visible = visible;
      if (o.key === 'shell' && view === 'robot') continue;
      o.obj.position.copy(o.home).add(offsetOf(o, dir, amount));
      o.shift = offsetOf(o, dir, amount);
    }
    bendWires();
    if (view === 'robot') return;
    robot.gWires.visible = view === 'build' || view === 'wiring';
    const t = still ? 1 : (now - stepAt - (s.add ? 1700 : 350)) / 1600;
    const done = new Set(STEPS.slice(0, step).flatMap((x) => x.wires ?? []));
    for (const m of wires) {
      const id = m.userData.wireId;
      let part = 1;
      if (view === 'build') part = done.has(id) ? 1 : s.wires?.includes(id) ? ease(t) : 0;
      const total = m.userData.count;
      m.geometry.setDrawRange(0, part >= 1 ? Infinity : Math.floor((total * part) / 42) * 42);
      m.visible = part > 0 && (view !== 'wiring' || (!hiddenGroups.has(m.userData.group) && !m.userData.ends.some((p) => hiddenLayers.has(layerOf(p)))));
    }
  }

  function paintWires() {
    // Parts under the roof would hide the wires below them while the layers are close
    const ghost = view === 'wiring' && splitGoal < 0.25;
    for (const o of objects) {
      if (!['speaker', 'mic', 'antenna'].includes(o.key)) continue;
      o.obj.traverse((m) => {
        if (!m.isMesh) return;
        m.material.transparent = ghost;
        m.material.opacity = ghost ? 0.3 : 1;
        m.material.depthWrite = !ghost;
        m.material.needsUpdate = true;
      });
    }
    const net = view === 'build' && STEPS[step].net;
    for (const m of wires) {
      const on = net ? m.userData.net === net : view !== 'wiring' || !chosen || chosen.has(m.userData.wireId);
      const exact = view === 'wiring' && sel.wire === m.userData.wireId;
      m.material.transparent = !on || exact;
      m.material.opacity = on ? 1 : 0.1;
      m.material.depthWrite = on;
      m.material.depthTest = !exact; // the chosen wire shows through the boards
      m.renderOrder = exact ? 5 : 0;
      m.castShadow = on;
      m.material.needsUpdate = true;
    }
  }

  // Small lights running along the chosen wires, from source to destination
  const pulses = Array.from({ length: 36 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5a1f, depthTest: false, transparent: true }));
    m.renderOrder = 6;
    m.raycast = () => {};
    m.visible = false;
    return m;
  });
  function updatePulses(now) {
    let n = 0;
    const lit = view === 'wiring' ? chosen : view === 'build' && STEPS[step].net && now - stepAt > 2000 ? new Set(STEPS[step].wires) : null;
    if (lit) {
      for (const w of wires) {
        const on = view === 'build' ? lit.has(w.userData.wireId) : sel.wire ? w.userData.wireId === sel.wire : chosen.has(w.userData.wireId);
        if (!on || !w.visible) continue;
        for (let i = 0; i < (sel.part || lit.size > 8 ? 1 : 3) && n < pulses.length; i++) {
          const p = pulses[n++];
          const pts = w.userData.path.points;
          // points are unevenly spaced, so walk by length
          const cum = (w.userData.cum ??= pts.reduce((a, q, j) => (a.push(j ? a[j - 1] + q.distanceTo(pts[j - 1]) : 0), a), []));
          const d = ((still ? 0.5 : now / 1400) + i / 3 + w.userData.wireId * 0.17) % 1 * cum.at(-1);
          const j = Math.max(1, cum.findIndex((c) => c >= d));
          p.position.lerpVectors(pts[j - 1], pts[j], (d - cum[j - 1]) / (cum[j] - cum[j - 1] || 1));
          p.visible = true;
        }
      }
    }
    for (; n < pulses.length; n++) pulses[n].visible = false;
  }

  // ---------- Callouts with leader lines ----------
  const callEl = $('callouts');
  const lines = callEl.querySelector('svg');
  let calls = [];
  function buildCalls() {
    callEl.querySelectorAll('.callout').forEach((n) => n.remove());
    lines.replaceChildren();
    calls = Object.entries(MODULES).map(([key, [name, sub, partId]]) => {
      const tag = el('button', 'callout');
      tag.dataset.mod = key;
      tag.append(el('strong', '', name), el('span', '', sub));
      tag.addEventListener('click', () => (view === 'wiring' ? select(null, null, sel.part === key ? null : key) : isolate(key, partId)));
      callEl.append(tag);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', 3.2);
      lines.append(line, dot);
      return { key, tag, line, dot, side: null, y: null };
    });
  }
  buildCalls();
  const v = new THREE.Vector3();
  const project = (local) => {
    v.copy(local).applyMatrix4(robot.root.matrixWorld).project(camera);
    return [(v.x * 0.5 + 0.5) * wrap.clientWidth, (-v.y * 0.5 + 0.5) * wrap.clientHeight];
  };
  let sidesAt = 0;
  function updateCalls(now) {
    const show = (view === 'explode' && !isolated && k > 0.6) || (view === 'wiring' && !sel.net);
    callEl.classList.toggle('show', show);
    if (!show) return;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    const used = calls.filter((c) => view === 'explode' || (NET_PARTS[c.key] && !hiddenLayers.has(layerOf(c.key))));
    for (const c of used) {
      // Of repeated parts, point at the copy nearest to the camera
      let best = Infinity;
      for (const o of objects) {
        if (o.key !== c.key) continue;
        const local = v.copy(o.center).add(o.shift).clone();
        const d = camera.position.distanceToSquared(v.copy(local).applyMatrix4(robot.root.matrixWorld));
        if (d < best) { best = d; c.at = local; }
      }
      c.p = project(c.at);
    }
    // Sides only change now and then, otherwise labels would jump while orbiting
    if (now - sidesAt > 700) {
      sidesAt = now;
      const byX = [...used].sort((a, b) => a.p[0] - b.p[0]);
      byX.forEach((c, i) => {
        const side = i < byX.length / 2 ? 'l' : 'r';
        if (c.side !== side) { c.side = side; c.y = null; c.tag.classList.toggle('left', side === 'l'); }
      });
    }
    const top = 48;
    const bottom = h - (view === 'wiring' ? $('layer-bar').offsetHeight + 24 : 16);
    const inset = Math.max(10, (w - 1060) / 2); // on wide screens the labels stay near the model
    for (const side of ['l', 'r']) {
      const col = used.filter((c) => c.side === side).sort((a, b) => a.p[1] - b.p[1]);
      const gap = Math.min(44, (bottom - top) / col.length);
      let y = top + gap / 2;
      col.forEach((c, i) => {
        y = Math.max(y, Math.min(c.p[1] * 0.75 + (top + gap * (i + 0.5)) * 0.25, bottom - gap * (col.length - i - 0.5)));
        c.goal = y;
        y += gap;
      });
      for (const c of col) {
        c.y = c.y === null ? c.goal : c.y + (c.goal - c.y) * 0.18;
        const edge = c.tag.offsetWidth + inset + 4;
        c.tag.style[side === 'l' ? 'left' : 'right'] = `${inset}px`;
        c.tag.style[side === 'l' ? 'right' : 'left'] = 'auto';
        const x = side === 'l' ? edge : w - edge;
        c.tag.style.top = `${c.y}px`;
        c.line.setAttribute('points', `${x},${c.y} ${c.p[0]},${c.p[1]}`);
        c.dot.setAttribute('cx', c.p[0]);
        c.dot.setAttribute('cy', c.p[1]);
      }
    }
  }

  /** Second line of each label: size when taken apart, number of wires in the wiring view. */
  function captionCalls() {
    sidesAt = 0;
    for (const c of calls) {
      const off = view === 'wiring' && (!NET_PARTS[c.key] || hiddenLayers.has(layerOf(c.key)));
      for (const n of [c.tag, c.line, c.dot]) n.style.display = off ? 'none' : '';
      c.tag.lastChild.textContent = view === 'wiring' ? `${wiresOf(c.key).length} dây` : MODULES[c.key][1];
      c.tag.classList.toggle('active', view === 'wiring' && sel.part === c.key);
    }
  }

  const pill = $('view-pill');
  function updatePill() {
    pill.hidden = view !== 'explode';
    pill.disabled = !isolated;
    pill.textContent = isolated ? '← Hiện lại tất cả' : 'Bấm vào linh kiện để xem riêng';
  }
  pill.addEventListener('click', () => isolate(null));

  function flyExplode() {
    const w = wrap.clientWidth;
    const side = w < 620 ? 92 : 176; // room taken by the labels
    const wide = 250 / (0.728 * camera.aspect * Math.max(0.3, (w - 2 * side) / w));
    ctx.flyLocal([0, 127, 0], [0.72, 0.42, 1], Math.max(482, wide), 900);
  }
  function isolate(key, partId) {
    isolated = key;
    updatePill();
    layout();
    if (!key) return flyExplode();
    ctx.onPart(partId ?? MODULES[key][2]);
    ctx.openPanel();
    const box = new THREE.Box3();
    for (const o of objects) {
      if (o.key !== key) continue;
      const b = new THREE.Box3().setFromObject(o.obj);
      box.union(b);
    }
    const size = box.getSize(new THREE.Vector3()).length();
    const c = robot.root.worldToLocal(box.getCenter(new THREE.Vector3()));
    return ctx.flyLocal(c.toArray(), [0.6, 0.75, key === 'switch' || key === 'jack' ? -0.9 : 0.9], Math.max(75, size * 2.1), 700);
  }

  // ---------- Step-by-step assembly ----------
  const listEl = $('step-list');
  const rows = STEPS.map((s, i) => {
    const b = el('button', 'step-row');
    b.append(el('span', 'num', String(i + 1)), el('span', '', s.title));
    if (s.wires) b.append(el('em', '', `${s.wires.length} dây`));
    b.addEventListener('click', () => goStep(i));
    listEl.append(b);
    return b;
  });
  const bar = $('step-bar');
  STEPS.forEach(() => bar.append(el('i')));
  function goStep(i, keepPlaying = false) {
    step = Math.max(0, Math.min(STEPS.length - 1, i));
    stepAt = performance.now();
    if (!keepPlaying) autoplay = false;
    const s = STEPS[step];
    $('step-count').textContent = `Bước ${step + 1}/${STEPS.length}`;
    $('step-title').textContent = s.title;
    $('step-text').textContent = s.text;
    $('step-tip').textContent = s.tip ?? '';
    $('step-tip').hidden = !s.tip;
    const joints = STEPS.slice(0, step + 1).reduce((a, x) => a + (x.wires?.length ?? 0) * 2, 0);
    $('step-joints').textContent = `Mối hàn: ${joints}/${TOTAL_JOINTS}`;
    rows.forEach((r, j) => {
      r.classList.toggle('done', j < step);
      r.classList.toggle('active', j === step);
      if (j === step) r.setAttribute('aria-current', 'step'); else r.removeAttribute('aria-current');
    });
    [...bar.children].forEach((d, j) => d.classList.toggle('on', j <= step));
    $('btn-prev').disabled = step === 0;
    $('btn-next').disabled = step === STEPS.length - 1;
    $('btn-play').textContent = autoplay ? 'Tạm dừng' : 'Tự chạy';
    reveal(listEl, rows[step]);
    const [dir, dist, y] = s.look;
    const [, , focusAt] = s.focus ? [0, 0, objects.find((o) => o.key === s.focus[0])?.center] : [];
    ctx.flyLocal(focusAt ? focusAt.toArray() : [0, y, 0], dir, dist * Math.max(1, 1.15 / camera.aspect), 900);
    layout();
    paintWires();
    ctx.refreshTags();
    ctx.changed();
  }
  $('btn-prev').addEventListener('click', () => goStep(step - 1));
  $('btn-next').addEventListener('click', () => goStep(step + 1));
  $('btn-play').addEventListener('click', () => {
    autoplay = !autoplay;
    goStep(autoplay && step === STEPS.length - 1 ? 0 : step, true);
  });

  // ---------- Layers of the wiring view ----------
  const splitEl = $('sl-split');
  const splitText = () => { $('val-split').textContent = splitGoal ? `${Math.round(splitGoal * 100)}%` : 'như thật'; };
  function frameWiring(ms, dir) {
    const w = wrap.clientWidth;
    const free = Math.max(0.3, (w - 2 * (w < 620 ? 80 : 150)) / w);
    // Aim at the layers that are switched on
    const on = Object.keys(LAYERS).filter((id) => !hiddenLayers.has(id));
    const lifts = on.map((id) => LIFT[id] * ease(splitGoal));
    const lo = Math.min(...lifts, MAX_LIFT);
    const hi = Math.max(...lifts, 0);
    const up = Math.max(0, hi - lo);
    const mid = on.length ? (lo + hi) / 2 : 0;
    const bar = ($('layer-bar').offsetHeight + 10) / wrap.clientHeight; // share of the picture under the controls
    const dist = Math.max((138 + up * 1.2) / (1 - bar), 108 / (0.728 * camera.aspect * free));
    ctx.flyLocal([0, 29 + mid - dist * 0.33 * bar, 0], dir, dist, ms);
  }
  splitEl.addEventListener('input', () => {
    splitGoal = Number(splitEl.value) / 100;
    split = splitGoal;
    splitText();
    paintWires();
    frameWiring(200, null);
    ctx.refreshTags();
  });
  for (const [id, name] of Object.entries(LAYERS)) {
    const b = el('button', '', name);
    b.dataset.layer = id;
    b.setAttribute('aria-pressed', 'true');
    b.addEventListener('click', () => {
      if (!hiddenLayers.delete(id)) hiddenLayers.add(id);
      b.setAttribute('aria-pressed', String(!hiddenLayers.has(id)));
      layout();
      captionCalls();
      frameWiring(500, null);
      ctx.refreshTags();
      ctx.changed();
    });
    $('layer-buttons').append(b);
  }
  splitText();

  // ---------- Wire list, shared by the wiring and schematic views ----------
  const filterEl = $('wire-filters');
  for (const [id, name] of Object.entries(GROUPS)) {
    const b = el('button', 'filter-btn', `${name} (${WIRES.filter((w) => NETS[w.net][2] === id).length})`);
    b.dataset.group = id;
    b.setAttribute('aria-pressed', 'true');
    b.addEventListener('click', () => {
      if (!hiddenGroups.delete(id)) hiddenGroups.add(id);
      b.setAttribute('aria-pressed', String(!hiddenGroups.has(id)));
      const gone = sel.net && hiddenGroups.has(NETS[sel.net][2]);
      select(gone ? null : sel.net, gone ? null : sel.wire, sel.part);
      layout();
    });
    filterEl.append(b);
  }
  const wireRows = [];
  const wireList = $('wire-list');
  for (const w of WIRES) {
    const r = el('button', 'wire-row');
    r.dataset.wire = w.id;
    r.dataset.group = NETS[w.net][2];
    const dot = el('i');
    dot.style.background = NETS[w.net][1];
    const cut = cutLength(w, routes[w.id - 1].len);
    r.append(dot, el('span', '', `${pinName(w.from)} → ${pinName(w.to)}`), el('em', '', cut ? `${KINDS[w.kind].awg} AWG · ${cut} mm` : 'kèm theo'));
    r.addEventListener('click', () => select(sel.wire === w.id ? null : w.net, w.id));
    wireRows.push(r);
    wireList.append(r);
  }
  // ---------- Detail card of the chosen part: picture, data, every pin ----------
  const cardEl = $('part-card');
  function showCard(part) {
    cardEl.hidden = !part;
    cardEl.replaceChildren();
    if (!part) return;
    const ids = part === 'motor' ? [sel.one ?? 'mFR'] : NET_PARTS[part];
    const [title, sub, data, about] = PART_DATA[ids[0]];
    const pic = el('div', 'pic');
    pic.innerHTML = partPicture(ids[0]);
    cardEl.append(pic, el('h3', '', ids[0][0] === 'm' && part === 'motor' ? `Motor ${title.toLowerCase()}` : title), el('p', 'hint', [sub, ...data].filter(Boolean).join(' · ')), el('p', '', about));
    const table = el('table');
    const head = el('tr');
    for (const t of ['Chân', 'Công dụng', 'Nối tới']) head.append(el('th', '', t));
    table.append(head);
    for (const p of pinTable(ids[0])) {
      const tr = el('tr', p.net ? '' : 'nc');
      const name = el('td');
      const dot = el('i');
      if (p.net) dot.style.background = NETS[p.net][1];
      name.append(dot, el('b', '', p.pin), p.gpio === undefined ? '' : ` IO${p.gpio}`);
      tr.append(name, el('td', '', p.role), el('td', '', p.net ? p.to.map(pinName).join(', ') : 'để hở'));
      if (p.net) tr.addEventListener('click', () => select(p.net));
      table.append(tr);
    }
    cardEl.append(table);
  }

  /** Ground has its own card: where it starts, and every wire in soldering order. */
  function showGround() {
    cardEl.hidden = false;
    cardEl.replaceChildren(
      el('h3', '', 'Mát chung GND'),
      el('p', '', 'Vỏ nhựa không dẫn điện nên mát đi hoàn toàn bằng dây đen. Điểm gốc là chân P− của BMS, không phải B− của pin. IN− và OUT− đã nối sẵn với nhau trên MP1584EN.'),
    );
    const table = el('table');
    const head = el('tr');
    for (const t of ['#', 'Từ', 'Đến', 'Dây']) head.append(el('th', '', t));
    table.append(head);
    WIRES.filter((w) => w.net === 'GND').forEach((w, i) => {
      const tr = el('tr', w.id === sel.wire ? 'active' : '');
      tr.append(el('td', '', String(i + 1)), el('td', '', pinName(w.from)), el('td', '', pinName(w.to)), el('td', '', `${KINDS[w.kind].awg} AWG`));
      tr.addEventListener('click', () => select('GND', w.id === sel.wire ? null : w.id));
      table.append(tr);
    });
    cardEl.append(table);
  }
  $('btn-gnd').addEventListener('click', () => {
    if (sel.net === 'GND') return select(null);
    if (hiddenGroups.has('gnd')) filterEl.querySelector('[data-group="gnd"]').click();
    return select('GND');
  });

  const wireInfo = $('wire-info');
  /** `one` = the exact motor that was clicked, for its own card. */
  function select(net, wire = null, part = null, one = null) {
    sel = net ? { net, wire, part: null } : { net: null, wire: null, part, one };
    if (net === 'GND') showGround(); else showCard(sel.part);
    $('btn-gnd').setAttribute('aria-pressed', String(net === 'GND'));
    chosen = net ? new Set(WIRES.filter((w) => w.net === net).map((w) => w.id)) : part ? new Set(wiresOf(part).map((w) => w.id)) : null;
    for (const r of wireRows) {
      const id = Number(r.dataset.wire);
      r.hidden = (view === 'wiring' && hiddenGroups.has(r.dataset.group)) || (!!part && !chosen.has(id));
      r.classList.toggle('active', id === sel.wire);
      r.classList.toggle('same', !!net && chosen.has(id));
    }
    if (net) {
      wireInfo.textContent = `${NETS[net][0]}: ${chosen.size} sợi dây`;
      if (wire && net !== 'GND') reveal(wireList, wireRows[wire - 1]);
      else wireList.scrollTop = wireRows[[...chosen][0] - 1].offsetTop - wireList.clientHeight / 2;
    } else if (part) {
      wireInfo.textContent = `${MODULES[part][0]}: ${chosen.size} sợi dây`;
      wireList.scrollTop = 0;
    } else {
      wireInfo.textContent = 'Bấm một sợi dây hoặc một linh kiện để làm nổi';
    }
    sheet.classList.toggle('sel', !!chosen);
    for (const g of sheet.querySelectorAll('[data-part]')) g.classList.toggle('pick', !!part && (one ?? g.dataset.part) === g.dataset.part && !!NET_PARTS[part]?.includes(g.dataset.part));
    for (const g of sheet.querySelectorAll('.net')) {
      const mine = g.dataset.wire ? chosen?.has(Number(g.dataset.wire)) : NET_PARTS[part]?.includes(g.dataset.ref.split('.')[0]);
      g.classList.toggle('on', !!(net ? g.dataset.net === net : mine));
    }
    paintWires();
    captionCalls();
    ctx.refreshTags();
    ctx.changed();
  }

  // ---------- Schematic sheet: drag to pan, wheel / pinch to zoom ----------
  const { sheet, fitSheet } = setupSheet(buildSchematicSVG, e => {
    const g = e.target.closest('.net');
    const partId = e.target.closest('[data-part]')?.dataset.part;
    const key = Object.keys(NET_PARTS).find((m) => NET_PARTS[m].includes(partId));
    if (partId && !g) ctx.openPanel();
    if (!g) select(null, null, key === sel.part && (sel.one ?? partId) === partId ? null : key, key === 'motor' ? partId : null);
    else if (g.dataset.net === sel.net && (!g.dataset.wire || Number(g.dataset.wire) === sel.wire)) select(null);
    else select(g.dataset.net, g.dataset.wire ? Number(g.dataset.wire) : null);
  });

  // ---------- Switching ----------
  function set(name) {
    const next = VIEW_NAMES.includes(name) ? name : 'robot';
    ctx.enter(next); // swaps to the Ø48 robot when needed, calls bind()
    view = next;
    document.body.dataset.view = next;
    state.view = next;
    autoplay = false;
    isolated = null;
    k = 0;
    document.querySelectorAll('button[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    document.querySelectorAll('[data-in]').forEach((n) => { n.hidden = !n.dataset.in.split(' ').includes(view); });
    updatePill();
    ctx.resized(); // the build card shifts the picture sideways
    if (view === 'explode') flyExplode();
    else if (view === 'build') goStep(step);
    else if (view === 'wiring') {
      split = 0;
      frameWiring(900, [-0.62, 0.72, 0.85]);
    }
    else if (view === 'schematic') fitSheet(true);
    layout();
    paintWires();
    select(sel.net, sel.wire, sel.part, sel.one);
    ctx.highlight();
  }
  document.querySelectorAll('button[data-view]').forEach((b) => b.addEventListener('click', () => set(b.dataset.view)));

  window.addEventListener('keydown', (e) => {
    if (view !== 'build' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) return;
    if (e.key === 'ArrowRight') goStep(step + 1);
    else if (e.key === 'ArrowLeft') goStep(step - 1);
  });

  return {
    bind,
    set,
    /** Called once per frame, before rendering. */
    update(now, dt) {
      updatePulses(now);
      if (view !== 'explode' && view !== 'wiring') callEl.classList.remove('show');
      if (view === 'explode') {
        if (k < 1) k = still ? 1 : Math.min(1, k + dt / 1.3);
        layout();
        updateCalls(now);
      } else if (view === 'wiring') {
        if (split < splitGoal) { // opens up by itself when the view is entered
          split = still ? splitGoal : Math.min(splitGoal, split + dt * 0.6);
          layout();
          if (split === splitGoal) ctx.refreshTags();
        }
        updateCalls(now);
      }
      else if (view === 'build') {
        layout();
        const s = STEPS[step];
        const hold = 2600 + (s.add && s.wires ? 1700 : 0) + s.text.length * 28;
        if (autoplay && now - stepAt > hold) {
          if (step < STEPS.length - 1) goStep(step + 1, true);
          else { autoplay = false; $('btn-play').textContent = 'Tự chạy'; }
        }
      }
    },
    /** Labels at the solder points of the chosen wire or net. */
    tags() {
      const net = view === 'build' && robot?.pads && STEPS[step].net;
      if (net) {
        const refs = new Set(STEPS[step].wires.flatMap((id) => [WIRES[id - 1].from, WIRES[id - 1].to]));
        return [...refs].map((ref) => ({ pos: new THREE.Vector3(...robot.pads[ref].p), text: pinName(ref), color: '#9a3412' }));
      }
      if (view !== 'wiring' || !robot?.pads || !sel.net) return [];
      const lift = (ref) => new THREE.Vector3(0, liftOf(ref.split('.')[0], ease(split)), 0);
      const refs = sel.wire ? [WIRES[sel.wire - 1].from, WIRES[sel.wire - 1].to] : [...new Set(WIRES.filter((w) => w.net === sel.net).flatMap((w) => [w.from, w.to]))];
      return refs.map((ref) => ({ pos: new THREE.Vector3(...robot.pads[ref].p).add(lift(ref)), text: pinName(ref), color: '#9a3412' }));
    },
    /** Returns true when the click was used. `hitsAt(dx, dy)` raycasts near the pointer. */
    pick(hitsAt) {
      if (view === 'explode') {
        const hit = hitsAt(0, 0).find((h) => h.object.userData.partId);
        let o = hit?.object;
        while (o && !objects.some((x) => x.obj === o)) o = o.parent;
        const key = objects.find((x) => x.obj === o)?.key;
        if (isolated) isolate(null);
        else if (key) isolate(key);
        return true;
      }
      if (view === 'wiring') {
        for (const [x, y] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [8, 0], [-8, 0], [0, 8], [0, -8]]) {
          const first = hitsAt(x, y)[0]?.object;
          if (first?.userData.wireId) {
            select(first.userData.net, first.userData.wireId);
            return true;
          }
        }
        select(null);
        return true;
      }
      return view !== 'robot';
    },
    reframe: () => { if (view === 'wiring') frameWiring(400, null); },
    onGround: () => view !== 'wiring' || !hiddenLayers.has('base'),
    /** Extra height of the model in this view, for the camera presets. */
    extraHeight: () => (view === 'wiring' ? MAX_LIFT * ease(splitGoal) : 0),
    debug: () => ({ view, split: splitGoal, step: step + 1, steps: STEPS.length, isolated, net: sel.net, wire: sel.wire, part: sel.part, visibleParts: objects.filter((o) => o.obj.visible).length, visibleWires: wires.filter((w) => w.visible && robot.gWires.visible).length }),
  };
}

export function setupSheet(buildSVG, onClick, filename = 'so_do_nguyen_ly_robot.svg') {
  const sheetWrap = $('schematic');
  sheetWrap.insertAdjacentHTML('afterbegin', buildSVG());
  const sheet = sheetWrap.querySelector('svg');
  let box = { x: 0, y: 0, w: SHEET.w };
  let filled = true;
  let fitted = true; // until the reader zooms or pans
  const scale = () => box.w / Math.max(1, sheetWrap.clientWidth);
  function setBox(next) {
    const minW = 260;
    const maxW = Math.max(SHEET.w, (SHEET.h * sheetWrap.clientWidth) / Math.max(1, sheetWrap.clientHeight)) * 1.1;
    next.w = Math.min(maxW, Math.max(minW, next.w));
    const hView = (next.w * sheetWrap.clientHeight) / Math.max(1, sheetWrap.clientWidth);
    next.x = Math.min(SHEET.w - next.w * 0.2, Math.max(-next.w * 0.8, next.x));
    next.y = Math.min(SHEET.h - hView * 0.2, Math.max(-hView * 0.8, next.y));
    box = next;
    sheet.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${hView}`);
  }
  /** Whole sheet; on a phone the first look fills the picture instead, so that names are readable. */
  function fitSheet(fill = false) {
    const W = sheetWrap.clientWidth;
    const H = sheetWrap.clientHeight;
    if (!W) return;
    const sizes = [SHEET.w, (SHEET.h * W) / H];
    const small = fill && document.body.classList.contains('phone');
    const w = small ? Math.min(...sizes, W * 2.4) : Math.max(...sizes);
    setBox({ x: small ? 0 : (SHEET.w - w) / 2, y: small ? 0 : (SHEET.h - (w * H) / W) / 2, w });
    fitted = true;
    filled = fill;
  }
  function zoom(f, cx = sheetWrap.clientWidth / 2, cy = sheetWrap.clientHeight / 2) {
    fitted = false;
    const s0 = scale();
    const before = box.w;
    const px = box.x + cx * s0;
    const py = box.y + cy * s0;
    const maxW = Math.max(SHEET.w, (SHEET.h * sheetWrap.clientWidth) / sheetWrap.clientHeight) * 1.1;
    const w = Math.min(maxW, Math.max(260, before * f));
    const s1 = w / sheetWrap.clientWidth;
    setBox({ x: px - cx * s1, y: py - cy * s1, w });
  }
  const fingers = new Map();
  let moved = 0;
  const local = (e) => {
    const r = sheetWrap.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  sheet.addEventListener('pointerdown', (e) => {
    if (!fingers.size) moved = 0;
    fingers.set(e.pointerId, local(e));
  });
  sheetWrap.addEventListener('pointermove', (e) => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    const p = local(e);
    moved += Math.hypot(p[0] - old[0], p[1] - old[1]);
    if (moved > 6 && !sheetWrap.hasPointerCapture(e.pointerId)) sheetWrap.setPointerCapture(e.pointerId);
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const d = (a) => Math.max(20, Math.hypot(a[0] - other[0], a[1] - other[1]));
      zoom(d(old) / d(p), (p[0] + other[0]) / 2, (p[1] + other[1]) / 2);
    }
    const n = fingers.size;
    fitted = false;
    setBox({ x: box.x - ((p[0] - old[0]) * scale()) / n, y: box.y - ((p[1] - old[1]) * scale()) / n, w: box.w });
    fingers.set(e.pointerId, p);
  });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => fingers.delete(e.pointerId));
  sheet.addEventListener('click', (e) => {
    if (moved > 6) return;
    fitted = false;
    onClick(e);
  });
  sheetWrap.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom(1.0016 ** e.deltaY, ...local(e));
  }, { passive: false });
  $('sheet-in').addEventListener('click', () => zoom(0.7));
  $('sheet-out').addEventListener('click', () => zoom(1.43));
  $('sheet-fit').addEventListener('click', () => fitSheet());
  $('sheet-save').addEventListener('click', () => {
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([buildSVG()], { type: 'image/svg+xml' }));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  $('sheet-print').addEventListener('click', () => {
    const frame = el('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
    frame.srcdoc = `<!doctype html><title>Sơ đồ nguyên lý</title><style>@page{size:A3 landscape;margin:0}body{margin:0}svg{display:block}</style>${buildSVG()}`;
    frame.onload = () => {
      frame.contentWindow.onafterprint = () => frame.remove();
      frame.contentWindow.print();
    };
    document.body.append(frame);
  });
  new ResizeObserver(() => (fitted ? fitSheet(filled) : setBox({ ...box }))).observe(sheetWrap);

  return { sheet, fitSheet };
}
