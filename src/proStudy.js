import * as THREE from 'three';
import { setupSheet, VIEW_NAMES } from './views.js';
import { routeProLinks, proName } from './proView.js';
import { proLinks, proParts } from './proLayout.js';
import { SHEET } from './schematic.js';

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
const matches = (step,id) => step.slice(2).some(key => id === key || id.startsWith(key+'-'));
const hex = color => '#'+color.toString(16).padStart(6,'0');
const name = id => proName(proParts.get(id));
function diagram() {
  const rows = proLinks.map(([a,b,label,color],i) => {
    const x = 55 + Math.floor(i/20)*1650;
    const y = 210 + i%20*106;
    return `<g data-link="${i}" transform="translate(${x} ${y})" cursor="pointer">
      <rect width="1590" height="94" rx="16" fill="#edf3f8"/>
      <text x="22" y="61">${name(a)}</text>
      <path d="M610 60H952" stroke="${hex(color)}" stroke-width="8"/>
      <text x="780" y="43" text-anchor="middle">${label}</text>
      <text x="980" y="61">${name(b)}</text></g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 ${SHEET.w} ${SHEET.h}" font-family="sans-serif" font-size="28" fill="#192d44">
    <style>.pick rect{fill:#fed7aa}</style>
    <text x="55" y="95" font-size="60" font-weight="bold">Mini Pro · Sơ đồ kết nối theo cụm</text>
    <text x="55" y="160">Mỗi đường biểu diễn một nhóm tín hiệu hoặc nguồn. Cần đối chiếu chân và mát chung trên bo thực.</text>
    ${rows.join('')}</svg>`;
}

export function createProViews(ctx) {
  const {state} = ctx;
  let robot, step = 0, chosen = null, timer, isolated = null;
  const split = get('sl-split');
  const {sheet,fitSheet} = setupSheet(diagram, e => selectLink(e.target.closest('[data-link]')?.dataset.link));
  get('sheet-print').textContent = 'In sơ đồ A3';
  get('btn-gnd').hidden = true;
  get('wire-list').parentElement.querySelector('.hint').textContent = 'Kết nối dự kiến theo cụm';
  const rows = proLinks.map(([a,b,label,color],i) => {
    const row = document.createElement('button');
    row.className = 'wire-row';
    row.innerHTML = `<i style="background:${hex(color)}"></i>${name(a)} ↔ ${name(b)} <em>${label}</em>`;
    row.onclick = () => selectLink(i);
    get('wire-list').append(row);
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
      sheet.querySelector(`[data-link="${i}"]`).classList.toggle('pick',i === chosen);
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
