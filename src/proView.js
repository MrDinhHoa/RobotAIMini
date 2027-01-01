import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMecanumWheel } from './robotBuilder.js';
import { addProDecks } from './proGeometry.js';
import { PRO_PARTS, PRO_SIZE, PRO_STAGES, PRO_BUSES } from './proLayout.js';

function box(group, size, position, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color }));
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

function buildProModel(scene) {
  const layers = PRO_STAGES.map(() => new THREE.Group());
  const shell = new THREE.Group();
  const wiring = new THREE.Group();
  scene.add(...layers, shell, wiring);
  addProDecks(layers, new THREE.MeshStandardMaterial({ color: 0x637486 }));
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const wheel = createMecanumWheel(48, 25, -x * z);
      wheel.position.set(x * 56, 24, z * 46);
      layers[0].add(wheel);
      box(layers[0], [32, 2, 12], [x * 23, 16.5, z * 46], 0x435062);
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 9, 16),
        new THREE.MeshStandardMaterial({ color: 0xb1a28c }));
      axle.rotation.z = Math.PI / 2;
      axle.position.set(x * 44.5, 24, z * 46);
      layers[0].add(axle);
    }
  }
  const meshes = new Map();
  for (const p of PRO_PARTS) meshes.set(p.id, box(layers[p.tier], p.size, p.position, p.color));
  // Screen and lens are on the outside faces of the displayed modules.
  box(layers[2], [33, 17, 0.5], [0, 59, 67.25], 0x061626);
  for (const x of [-7.5, 7.5]) box(layers[2], [4.5, 7, 0.5], [x, 60, 67.75], 0x6de5f5);
  box(layers[2], [5, 1.6, 0.5], [0, 54, 67.75], 0x6de5f5);

  // Split panels leave apertures in front of the display, camera and ToF modules.
  const frame = 0xdbe7f0;
  box(shell, [93, 2, 140], [0, 84, 0], frame);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      box(shell, [2, 33, 55.5], [x * 46.5, 66.5, z * 41.25], frame);
      box(shell, [25.75, 54, 2], [x * 34.625, 56, z * 69], frame);
    }
    box(shell, [2, 23, 27], [x * 46.5, 71.5, 0], frame);
    box(shell, [2, 9, 27], [x * 46.5, 45.5, 0], frame);
  }
  for (const [y, height] of [[30.25, 2.5], [46.5, 4], [71.25, 1.5], [81.75, 2.5]]) {
    box(shell, [43.5, height, 2], [0, y, 69], frame);
  }
  for (const x of [-1, 1]) box(shell, [16, 9, 2], [x * 13.75, 76.5, 69], frame);
  box(shell, [43.5, 17.5, 2], [0, 37.75, -69], frame);
  box(shell, [43.5, 22.5, 2], [0, 71.75, -69], frame);

  const parts = new Map(PRO_PARTS.map(part => [part.id, part]));
  for (const [from, to, , color] of PRO_BUSES) {
    const a = parts.get(from).position;
    const b = parts.get(to).position;
    const vertices = [a, [a[0], a[1] + 5, a[2]], [a[0], b[1] + 5, b[2]], [b[0], b[1] + 5, b[2]], b];
    wiring.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(
      vertices.map(point => new THREE.Vector3(...point))), new THREE.LineBasicMaterial({ color })));
  }
  return { layers, shell, wiring, meshes };
}

export function setupProView() {
  const dialog = document.getElementById('pro-dialog');
  const find = id => document.getElementById('pro-' + id);
  const host = find('viewport');
  const picker = find('part');
  for (const part of PRO_PARTS) picker.add(new Option(part.name, part.id));
  find('size').textContent = `Dài ${PRO_SIZE[2]} × rộng ${PRO_SIZE[0]} × cao ${PRO_SIZE[1]} mm · bố trí thử`;
  let renderer, camera, orbit, scene, model, selected;
  function render() {
    if (dialog.open && renderer) renderer.render(scene, camera);
  }
  function resize() {
    if (!renderer || !dialog.open || !host.clientHeight) return;
    const ratio = host.clientWidth / host.clientHeight;
    camera.left = -114 * Math.max(ratio, 1);
    camera.right = 114 * Math.max(ratio, 1);
    camera.top = 114 * Math.max(1 / ratio, 1);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    render();
  }
  function update() {
    if (!model) return;
    const mode = find('mode').value;
    model.shell.visible = mode === 'full';
    model.wiring.visible = mode === 'wiring';
    model.layers.forEach((layer, index) => {
      layer.position.y = mode === 'explode' ? index * 37 : 0;
      layer.visible = !mode.startsWith('step-') || index <= Number(mode.slice(-1));
    });
    if (selected) selected.material.emissive.setHex(0);
    selected = model.meshes.get(picker.value);
    if (selected) selected.material.emissive.setHex(0x41b2a9);
    const part = PRO_PARTS.find(p => p.id === picker.value);
    find('part-size').textContent = part ? `${part.size.join(' × ')} mm theo ngang × cao × dọc, kích thước ước tính.` : '';
    find('note').textContent = mode.startsWith('step-') ? PRO_STAGES[Number(mode.slice(-1))][1]
      : mode === 'wiring' ? 'Đường tín hiệu minh họa. Xanh ngọc: I²C. Vàng: UART, PWM hoặc GPIO. Tím: màn hình, camera và ampli.' : '';
    render();
  }
  find('mode').addEventListener('change', update);
  picker.addEventListener('change', () => {
    if (picker.value && find('mode').value === 'full') find('mode').value = 'inside';
    update();
  });
  find('close').addEventListener('click', () => dialog.close());
  find('open').addEventListener('click', () => {
    dialog.showModal();
    if (!renderer) {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
        host.append(renderer.domElement);
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x111f31);
        camera = new THREE.OrthographicCamera(-160, 160, 114, -114, 1, 1200);
        camera.position.set(200, 155, 235);
        orbit = new OrbitControls(camera, renderer.domElement);
        orbit.target.set(0, 55, 0);
        orbit.update();
        orbit.addEventListener('change', render);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x475570, 2.4));
        const light = new THREE.DirectionalLight(0xffffff, 2.1);
        light.position.set(60, 120, 80);
        scene.add(light);
        model = buildProModel(scene);
        new ResizeObserver(resize).observe(host);
      } catch (error) {
        host.textContent = 'Không khởi tạo được mô hình Mini Pro trên thiết bị này.';
        console.error(error);
        return;
      }
    }
    resize();
    update();
  });
}
