import * as THREE from 'three';
import { setupSheet, VIEW_NAMES } from './views.js';
import { routeProLinks, proName } from './proView.js';
import { proLinks, proParts } from './proLayout.js';
import { connections, terminals, proDiagram } from './proSchematic.js';

const get = id => document.getElementById(id);
const steps = [
  ['Khung và truyền động', 'Gắn bốn N20 vào khay đáy, thử khớp trục và hướng con lăn.', 'motor', 'mecanum', 'chassis'],
  ['Cảm biến gầm', 'Đặt bốn mắt QRE1113 hướng xuống sàn. Kiểm tra từng góc trên bề mặt thực.', 'edge'],
  ['Pin và driver', 'Cố định pin ở giữa, lắp mỗi DRV8833 gần cặp động cơ cùng bên.', 'battery','driver'],
  ['Điều khiển', 'Gắn DevKit và RP2040 lên tầng hai. Chừa lối cho hai cáp USB.', 'devkit','rp2040'],
  ['Phân phối nguồn', 'Đo riêng đầu ra 6 V và 5 V trước khi nối tải. Chừa dây đi lên hai khe bên.', 'logic-power','motor-power'],
  ['Cảm biến khoảng cách', 'Gắn TCA9548A và nối mỗi VL53L0X vào một kênh riêng.', 'mux','tof'],
  ['Đo dòng và bảo vệ', 'Gắn cầu chì và INA226 lên tầng trên. Kiểm tra chiều đo dòng trước khi cấp nguồn.', 'fuse','current'],
  ['Cụm AI và âm thanh', 'Gắn XIAO Sense, MPU6050, ampli và loa. Giữ thoáng lỗ mic.', 'ai','imu','amp','speaker'],
  ['Mặt trước và nóc', 'Căn LCD, ống kính camera và vùng cảm ứng TTP223.', 'lcd','camera','touch'],
  ['Hoàn thiện vỏ', 'Kiểm tra đường dây, thử dừng động cơ và kiểm tra vùng nhìn trước khi đóng vỏ.', 'shell'],
];
const matches = (step,id) => step.slice(2).some(key => id === key || (id !== 'motor-power' && id.startsWith(key+'-')));
const hex = color => '#'+color.toString(16).padStart(6,'0');
const name = id => proName(proParts.get(id));
export function createProViews(ctx) {
  const {state} = ctx;
  let robot, step = 0, chosen = null, timer, isolated = null;
  const split = get('sl-split');
  const {sheet,fitSheet} = setupSheet(proDiagram, e => {
    const wire = e.target.closest('[data-wire]');
    const device = e.target.closest('[data-device]');
    if (wire) selectCircuit({wire:Number(wire.dataset.wire)});
    else if (device) selectCircuit({device:device.dataset.device});
    else selectCircuit({});
    if (wire || device) ctx.openPanel();
  }, 'mini-pro-nguyen-ly.svg');
  get('sheet-print').textContent = 'In sơ đồ A3';
  const hint = get('wire-list').parentElement.querySelector('.hint');
  const ground = get('btn-gnd');
  const card = get('part-card');
  let selection = {};
  const terminalName = (device,pin) => terminals[device]+' · '+pin;
  const circuitRows = connections.map(({a,b,pin,target,label,color,id}) => {
    const row = document.createElement('button');
    row.className = 'wire-row';
    row.innerHTML = `<i style="background:${color}"></i>${terminalName(a,pin)} ↔ ${terminalName(b,target)} <em>${label}</em>`;
    row.onclick = () => selectCircuit({wire:id});
    return row;
  });
  function selectCircuit(next) {
    const same = next.wire != null && next.wire === selection.wire || next.device && next.device === selection.device;
    selection = same ? {} : next;
    const {wire,device} = selection;
    const selected = connections[wire];
    const ids = new Set(connections.filter(c => {
      if (device === 'GND') return c.net === 'GND';
      if (device) return c.a === device || c.b === device;
      if (!selected) return false;
      const shared = ['GND','SDA','SCL','5V','6V','3V3','AI3'].includes(selected.net);
      return shared ? c.net === selected.net : c.id === wire;
    }).map(c => c.id));
    ground.setAttribute('aria-pressed',device === 'GND' || selected?.net === 'GND');
    sheet.classList.toggle('selected',ids.size > 0);
    for (const el of sheet.querySelectorAll('[data-wire]')) el.classList.toggle('pick',ids.has(Number(el.dataset.wire)));
    for (const el of sheet.querySelectorAll('[data-device]')) {
      el.classList.toggle('pick',el.dataset.device === device || [selected?.a,selected?.b].includes(el.dataset.device));
    }
    circuitRows.forEach((row,i) => {
      row.classList.toggle('active',ids.has(i));
      row.hidden = ids.size > 0 && !ids.has(i);
    });
    card.hidden = !device;
    if (device) {
      const part = proParts.get(device);
      card.innerHTML = `<h3>${terminals[device]}</h3>` + (part ? `<p>Kích thước dự kiến ${part.size.join(' × ')} mm</p>` : '');
    }
    get('wire-info').textContent = selected ? circuitRows[wire].textContent :
      device ? 'Chọn một chân trong danh sách. Bấm lại bo để xem tất cả.' :
      'Bấm vào bo hoặc dây để xem chân nối. Bấm vùng trống để bỏ chọn.';
  }
  ground.onclick = () => selectCircuit(ground.getAttribute('aria-pressed') === 'true' ? {} :
    {wire:connections.find(c => c.net === 'GND').id});
  const rows = proLinks.map(([a,b,label,color],i) => {
    const row = document.createElement('button');
    row.className = 'wire-row';
    row.innerHTML = `<i style="background:${hex(color)}"></i>${name(a)} ↔ ${name(b)} <em>${label}</em>`;
    row.onclick = () => selectLink(i);

    return row;
  });
  const filters = ['Tất cả', 'Tín hiệu', 'Nguồn'].map((label,index) => {
    const button = document.createElement('button');
    button.className = 'filter-btn';
    button.textContent = label;
    button.onclick = () => {
      filters.forEach(b => b.classList.toggle('active',b === button));
      rows.forEach((row,i) => {
        const power = ['2S','5 V','6 V'].includes(proLinks[i][2]);
        row.hidden = index === 1 ? power : index === 2 && !power;
      });
      selectLink(null);
    };
    get('wire-filters').append(button);
    return button;
  });
  function selectLink(index) {
    chosen = index == null || chosen === Number(index) ? null : Number(index);
    rows.forEach((row,i) => {
      row.classList.toggle('active',i === chosen);

    });
    get('wire-info').textContent = chosen === null ? 'Chọn một kết nối để xem hai đầu. Đường dẫn minh họa.' : rows[chosen].innerText;
    paint();
    ctx.refreshTags();
  }
  function paint() {
    robot.gWires.children.forEach((wire,i) => {
      const [a,b] = proLinks[i];
      wire.visible = !rows[i].hidden && (chosen === null || chosen === i) && [a,b].every(id =>
        robot.layers[proParts.get(id).tier].visible && robot.meshes.get(id).visible);
    });
  }
  const layers = ['Đáy','Điều khiển','Đầu'].map((label,i) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.setAttribute('aria-pressed','true');
    button.onclick = () => {
      button.setAttribute('aria-pressed',button.getAttribute('aria-pressed') !== 'true');
      layout();
    };
    get('layer-buttons').append(button);
    return button;
  });
  const progress = steps.map(([title],i) => {
    const row = document.createElement('button');
    row.className = 'step-row';
    row.innerHTML = `<span class="num">${i+1}</span>${title}`;
    row.onclick = () => go(i);
    get('step-list').append(row);
    get('step-bar').append(document.createElement('i'));
    return row;
  });
  function stop() {
    clearInterval(timer);
    timer = null;
    get('btn-play').textContent = 'Tự chạy';
  }
  function go(i,playing=false) {
    if (!playing) stop();
    step = Math.min(steps.length-1,Math.max(0,i));
    get('step-count').textContent = `Bước ${step+1}/${steps.length}`;
    get('step-title').textContent = steps[step][0];
    get('step-text').textContent = steps[step][1];
    get('btn-prev').disabled = !step;
    get('btn-next').disabled = step === steps.length-1;
    progress.forEach((row,j) => {
      row.classList.toggle('active',step === j);
      row.classList.toggle('done',step > j);
      get('step-bar').children[j].classList.toggle('on',step >= j);
    });
    layout();
    if (step === steps.length-1) stop();
  }
  get('btn-next').onclick = () => go(step+1);
  get('btn-prev').onclick = () => go(step-1);
  get('btn-play').onclick = () => {
    if (timer) return stop();
    if (step === steps.length-1) go(0);
    timer = setInterval(() => go(step+1,true),5000);
    get('btn-play').textContent = 'Tạm dừng';
  };
  const extraHeight = () => state.view === 'wiring' ? Number(split.value)*1.2 : state.view === 'explode' ? 190 : 0;
  function layout() {
    const build = state.view === 'build';
    const wiring = state.view === 'wiring';
    const explode = state.view === 'explode';
    get('val-split').textContent = split.value+'%';
    robot.layers.forEach((layer,i) => {
      layer.visible = !wiring || layers[i].getAttribute('aria-pressed') === 'true';
      layer.position.y = i*(explode ? 58 : extraHeight()/2);
      layer.children.forEach(obj => {
        const id = obj.userData.partId ?? 'chassis';
        obj.visible = !build || steps.slice(0,step+1).some(s => matches(s,id));
        if (build && i>0 && id === 'chassis') obj.visible = step >= (i===1 ? 3 : 6);
      });
    });
    robot.gShell.visible = explode || (build && step === steps.length-1);
    robot.gShell.position.y = explode ? 190 : 0;
    robot.gWires.visible = wiring || build;
    routeProLinks(robot);
    paint();
    ctx.refreshTags();
  }
  function frame() {
    ctx.flyLocal([0,42+extraHeight()/2,0],[0.68,0.62,1],
      Math.max(365+extraHeight()*1.4,340/ctx.camera.aspect),400);
  }
  split.oninput = () => { layout(); frame(); };
  function set(view) {
    stop();
    if (!VIEW_NAMES.includes(view)) view = 'robot';
    isolated = null;
    get('view-pill').hidden = true;
    ctx.enter(view);
    state.view = document.body.dataset.view = view;
    document.querySelectorAll('button[data-view]').forEach(b => b.classList.toggle('active',b.dataset.view===view));
    document.querySelectorAll('[data-in]').forEach(n => {n.hidden = !n.dataset.in.split(' ').includes(view);});
    const circuit = view === 'schematic';
    ground.hidden = !circuit;
    card.hidden = true;
    hint.textContent = circuit ? 'Chân nối dự kiến' : 'Kết nối theo cụm';
    get('wire-list').replaceChildren(...(circuit ? circuitRows : rows));
    if (circuit) selectCircuit({});
    else if (view === 'wiring') get('wire-info').textContent = 'Chọn kết nối để xem hai đầu.';
    ctx.resized();
    if (view === 'robot') return;
    if (view !== 'wiring') {
      rows.forEach(row => row.hidden = false);
      filters.forEach((button,i) => button.classList.toggle('active',i===0));
    }
    if (view !== 'schematic' && view !== 'wiring') selectLink(null);
    if (view === 'schematic') return fitSheet(true);
    if (view === 'build') {
      go(step);
    } else layout();
    frame();
  }
  function isolate(id) {
    isolated = id;
    robot.gShell.visible = !id || id === 'shell';
    for (const layer of robot.layers) {
      for (const obj of layer.children) obj.visible = !id || id === (obj.userData.partId ?? 'chassis');
    }
    const pill = get('view-pill');
    pill.hidden = !id;
    pill.textContent = 'Xem tất cả ×';
    if (id) ctx.onPart(id);
    const p = proParts.get(id);
    if (!p) return frame();
    const [x,y,z] = p.position;
    ctx.flyLocal([x,y+robot.layers[p.tier].position.y,z],[0.6,0.8,1],Math.max(...p.size)*3.5/Math.min(1,ctx.camera.aspect),400);
  }
  get('view-pill').onclick = () => isolate(null);
  document.querySelectorAll('button[data-view]').forEach(b => b.onclick = () => set(b.dataset.view));
  return {
    set, bind(model) { robot = model; }, extraHeight,
    reframe() { if (state.view === 'wiring') frame(); },
    update() {}, onGround: () => robot.layers[0].visible,
    tags() {
      if (state.view === 'explode') {
        return [...proParts.values()].filter(p => isolated ? p.id === isolated :
          ['battery','devkit','ai','lcd','motor-1-1','tof-front','speaker'].includes(p.id)).map(p => {
          const pos = new THREE.Vector3(...p.position);
          pos.y += robot.layers[p.tier].position.y+p.size[1]/2+6;
          return {pos,text:name(p.id),color:'#134e75'};
        });
      }
      if (state.view === 'wiring' && chosen != null) return proLinks[chosen].slice(0,2).map(id => {
        const p = proParts.get(id);
        const pos = new THREE.Vector3(...p.position);
        pos.y += robot.layers[p.tier].position.y+10;
        return {pos,text:name(id),color:'#9a3412'};
      });
      return [];
    },
    pick(hits) {
      if (state.view === 'explode') {
        const hit = hits(0,0).find(h => h.object.userData.partId);
        isolate(isolated ? null : hit?.object.userData.partId);
        return true;
      }
      if (state.view !== 'wiring') return state.view === 'build';
      selectLink(hits(0,0).find(h => h.object.userData.link != null)?.object.userData.link);
      return true;
    },
    debug: () => ({ view:state.view, step:step+1, steps:steps.length, wire:chosen }),
  };
}
