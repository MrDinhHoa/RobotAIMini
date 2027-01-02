import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOARDS, LCD, computeCompactLayout, padMap } from '../../src/compactSpecs.js';
import { KINDS, NETS, PARTS, WIRES } from '../../src/wiring.js';
import { MODULES, STEPS, wireTable } from '../../src/buildGuide.js';
import routes from '../../src/wireRoutes.json' with { type: 'json' };
import { ART, PART_DATA, partSize, pinTable } from '../../src/partArt.js';
import { layerOf, liftOf, wireLift } from '../../src/layers.js';
import { BLOCKS, FLAGS, MM, SHEET, blockLayout, buildSchematicSVG, schematicGeometry } from '../../src/schematic.js';

// Pin -> nets, and net -> pins
const pinNets = new Map();
for (const w of WIRES) for (const ref of [w.from, w.to]) {
  if (!pinNets.has(ref)) pinNets.set(ref, new Set());
  pinNets.get(ref).add(w.net);
}
const netOf = (ref) => [...(pinNets.get(ref) ?? [])][0];

test('mọi đầu dây là một chân có thật, và mỗi chân chỉ thuộc một mạch', () => {
  const pads = padMap();
  for (const [ref, nets] of pinNets) {
    assert.ok(pads[ref], `${ref} không có trên linh kiện`);
    assert.ok(PARTS[ref.split('.')[0]], ref);
    assert.equal(nets.size, 1, `${ref} bị chập: ${[...nets]}`);
  }
  for (const w of WIRES) assert.ok(NETS[w.net] && KINDS[w.kind], `dây ${w.id}`);
});

test('mỗi mạch liền một khối, không có dây thừa', () => {
  for (const net of Object.keys(NETS)) {
    const ws = WIRES.filter((w) => w.net === net);
    if (net === 'GND') ws.push({ from: 'buck.IN-', to: 'buck.OUT-' }); // joined on the regulator board
    const pins = new Set(ws.flatMap((w) => [w.from, w.to]));
    assert.ok(ws.length, `${net} không có dây`);
    const seen = new Set([ws[0].from]);
    for (let grew = true; grew;) {
      grew = false;
      for (const w of ws) if (seen.has(w.from) !== seen.has(w.to)) { seen.add(w.from).add(w.to); grew = true; }
    }
    assert.equal(seen.size, pins.size, `${net} bị đứt`);
    assert.equal(ws.length, pins.size - 1, `${net} có dây thừa`);
  }
});

test('quy tắc điện: đúng mức điện áp và mát chung cho từng mạch', () => {
  const expected = {
    GND: ['bms.P-', 'jack.-', 'buck.IN-', 'buck.OUT-', 'drvR.GND', 'drvL.GND', 'xiao.GND', 's3zero.GND', 'amp.GND', 'mic.GND', 'mic.L/R', 'lcd.GND', 'lcd.CS', 'tof.GND'],
    '5V': ['buck.5V', 'xiao.5V', 's3zero.5V', 'amp.VIN'],
    VBAT: ['sw.2', 'buck.IN+', 'drvR.VCC', 'drvL.VCC'],
    '3V3_AI': ['xiao.3V3', 'lcd.VCC', 'lcd.RES', 'lcd.BLK', 'mic.VDD'],
    '3V3_DRV': ['s3zero.3V3', 'tof.VIN', 'drvR.EEP', 'drvL.EEP'],
  };
  for (const [net, pins] of Object.entries(expected)) {
    assert.deepEqual([...pinNets.keys()].filter((r) => netOf(r) === net).sort(), [...pins].sort(), net);
  }
  // Strapping / boot-log pins of the driving board stay free
  for (const ref of ['s3zero.GP3', 's3zero.TX', 's3zero.RX']) assert.ok(!pinNets.has(ref), ref);
  // UART is crossed: TX of one side reaches RX of the other
  assert.equal(netOf('s3zero.GP12'), netOf('xiao.D7'));
  assert.equal(netOf('s3zero.GP13'), netOf('xiao.D6'));
});

test('sơ đồ nguyên lý: đủ mọi chân của danh sách dây, nét vẽ không cắt linh kiện, không chập nhau', () => {
  const { pins, lines, flags } = schematicGeometry();
  assert.deepEqual(Object.keys(pins).filter((r) => !pinNets.has(r)), []);
  // Side panel and sheet agree on every pin, used or open
  for (const [id, b] of Object.entries(BLOCKS)) {
    const open = [...(b.ncl ?? []), ...(b.ncr ?? [])].map(([p]) => p).sort();
    assert.deepEqual(pinTable(id).filter((p) => !p.net).map((p) => p.pin).sort(), open, `${id}: chân để hở`);
    assert.deepEqual(pinTable(id).filter((p) => p.net).map((p) => p.ref).sort(), [...pinNets.keys()].filter((r) => r.startsWith(`${id}.`)).sort(), id);
    assert.ok(ART[id] && PART_DATA[id].length === 4, id);
  }
  const drawn = new Map(); // pin -> net as drawn
  for (const f of flags) if (f.ref) drawn.set(f.ref, f.net);
  for (const { wire, pts } of lines) {
    assert.deepEqual(pts[0], [pins[wire.from].x, pins[wire.from].y]);
    drawn.set(wire.from, wire.net).set(wire.to, wire.net);
  }
  for (const ref of pinNets.keys()) assert.equal(drawn.get(ref), netOf(ref), `${ref} vẽ sai hoặc thiếu`);

  const segs = [...lines.map((l) => [l.wire.net, l.pts]), ...flags.map((f) => [f.net, f.pts])]
    .flatMap(([net, pts]) => pts.slice(1).map((p, i) => ({ net, a: pts[i], b: p })));
  const span = (s, k) => [Math.min(s.a[k], s.b[k]), Math.max(s.a[k], s.b[k])];
  for (const s of segs) {
    assert.ok(s.a[0] === s.b[0] || s.a[1] === s.b[1], `nét xiên ở ${s.net}`);
    for (const [id, b] of Object.entries(BLOCKS)) {
      const [x0, x1] = span(s, 0);
      const [y0, y1] = span(s, 1);
      assert.ok(x1 <= b.x || x0 >= b.x + b.w || y1 <= b.y || y0 >= b.y + b.h, `${s.net} đi qua ${id}`);
    }
  }
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    if (segs[i].net === segs[j].net) continue;
    const touch = [0, 1].every((k) => span(segs[i], k)[0] <= span(segs[j], k)[1] && span(segs[j], k)[0] <= span(segs[i], k)[1]);
    // Only ground may cross another wire, squarely and away from every corner and pin
    const inside = (s, o) => { const k = o.a[0] === o.b[0] ? 0 : 1; return s.a[k] !== s.b[k] && o.a[k] > span(s, k)[0] + 8 && o.a[k] < span(s, k)[1] - 8; };
    const crossing = [segs[i].net, segs[j].net].includes('GND') && inside(segs[i], segs[j]) && inside(segs[j], segs[i]);
    assert.ok(!touch || crossing, `${segs[i].net} chạm ${segs[j].net}`);
  }
  for (const b of Object.values(BLOCKS)) assert.ok(b.x >= 0 && b.x + b.w <= SHEET.w && b.y + b.h <= SHEET.h);
  assert.ok(!FLAGS.GND); // ground is drawn as wires
  assert.equal(lines.filter((l) => l.wire.net === 'GND').length, WIRES.filter((w) => w.net === 'GND').length);
});

test('sơ đồ vẽ đúng kích thước thật và mọi nội dung nằm trong khung của nó', () => {
  assert.deepEqual([SHEET.w / MM, SHEET.h / MM], [420, 297]); // A3
  for (const [id, b] of Object.entries(BOARDS)) assert.deepEqual(partSize(id), [b.w, b.l], id);
  const L = computeCompactLayout();
  for (const [id, box, axes] of [['bat', L.battery, 'wl'], ['bms', L.bms, 'wh'], ['sw', L.rearSwitch, 'wh'], ['jack', L.rearCharge, 'wh'], ['spk', L.speaker, 'wl'], ['mic', L.inmp441, 'wl'], ['tof', L.tof, 'wh'], ['mFR', L.motors.fl, 'wl']]) {
    assert.deepEqual(partSize(id), [...axes].map((k) => box.bbox[k]), id);
  }
  assert.deepEqual(partSize('lcd'), [LCD.w, LCD.h]);
  for (const [id, b] of Object.entries(BLOCKS)) {
    const at = blockLayout(id);
    assert.ok(at.bottom <= b.y + b.h - (b.b ? 30 : 0), `${id} cao quá khung ${at.bottom - b.y - b.h}`);
    assert.ok(at.art[0] - (ART[id].w * MM) / 2 >= b.x && at.art[0] + (ART[id].w * MM) / 2 <= b.x + b.w, `${id} rộng quá khung`);
  }
});

test('sơ đồ và danh sách dây trong docs khớp với mã nguồn', () => {
  const read = (name) => readFileSync(new URL(`../../docs/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(read('so_do_nguyen_ly.svg'), `${buildSchematicSVG()}\n`, 'chạy lại: npm run schematic');
  assert.equal(read('danh_sach_day.md'), wireTable(routes), 'chạy lại: npm run schematic');
});

test('lắp từng bước: mỗi linh kiện và mỗi sợi dây xuất hiện đúng một lần, dây chỉ hàn khi có linh kiện', () => {
  assert.deepEqual(STEPS.flatMap((s) => s.add ?? []).sort(), Object.keys(MODULES).sort());
  assert.deepEqual(STEPS.flatMap((s) => s.wires ?? []).sort((a, b) => a - b), WIRES.map((w) => w.id));
  const modOf = { bat: 'battery', sw: 'switch', spk: 'speaker', ant: 'antenna', mFR: 'motor', mFL: 'motor', mRR: 'motor', mRL: 'motor' };
  const present = new Set();
  for (const s of STEPS) {
    for (const m of s.add ?? []) present.add(m);
    for (const id of s.wires ?? []) {
      const w = WIRES[id - 1];
      const ends = [w.from, w.to].map((r) => r.split('.')[0]).map((p) => modOf[p] ?? p);
      // Motor leads are soldered to the motor first and wait for the driver
      const need = w.kind === 'motor' ? [ends[1]] : ends;
      for (const m of need) assert.ok(present.has(m), `bước "${s.title}" hàn vào ${m} khi chưa lắp`);
    }
  }
});

test('tách lớp: hai đầu dây luôn dính điểm hàn, dây trong một lớp không bị biến dạng', () => {
  const pads = padMap();
  for (const k of [0, 0.3, 1]) for (const w of WIRES) {
    const [a, b] = [w.from, w.to].map((r) => r.split('.')[0]);
    for (const [ref, part] of [[w.from, a], [w.to, b]]) {
      assert.ok(Math.abs(wireLift(pads[ref].p[1], pads[ref].p[2], a, b, k) - liftOf(part, k)) < 1e-9, `${ref} rời điểm hàn khi tách ${k}`);
    }
    if (layerOf(a) === layerOf(b)) for (const p of routes[w.id - 1].pts) assert.equal(wireLift(p[1], p[2], a, b, k), liftOf(a, k));
  }
  for (const m of Object.keys(MODULES)) assert.ok(['base', 'deck', 'top'].includes(layerOf(m)));
});

test('Mini Pro schematic covers all boards and four independent motor channels', async () => {
  const { connections, terminals, proDiagram } = await import('../../src/proSchematic.js');
  const { proParts, proLinks } = await import('../../src/proLayout.js');
  const svg = proDiagram();
  assert.doesNotMatch(svg, /undefined|NaN/);
  const ids = [...svg.matchAll(/data-wire="(\d+)"/g)].map(m => Number(m[1]));
  assert.deepEqual(ids.sort((a,b) => a-b), connections.map(c => c.id));
  for (const c of connections) assert.ok(terminals[c.a] && terminals[c.b] && c.pin && c.target);
  for (const id of proParts.keys()) assert.equal(svg.split(`data-device="${id}"`).length, 2, id);
  const motors = proLinks.filter(link => link[2] === 'Motor ±');
  assert.equal(motors.length, 4);
  for (const [driver,motor] of motors) {
    const pins = source => connections.filter(c => c.a === source && c.b === motor).map(c => c.target);
    assert.deepEqual(pins(driver), ['M1','M2']);
    assert.deepEqual(pins('rp2040'), ['A','B']);
    assert.deepEqual(pins('GND'), ['G enc']);
  }
});
