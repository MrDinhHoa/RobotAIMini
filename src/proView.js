import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { registerShell } from './shellBuilder.js';
import { createMecanumWheel, createOledFace, createWire, tagPart } from './robotBuilder.js';
import { addProDecks } from './proGeometry.js';
import { PRO_PARTS, PRO_SIZE, PRO_STAGES, proParts, proLinks, envelopeOverlaps } from './proLayout.js';

function box(group, size, position, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color }));
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

export function buildProModel() {
  const scene = new THREE.Group();
  const wheels = {};
  const layers = PRO_STAGES.map(() => new THREE.Group());
  const shell = new THREE.Group();
  const wiring = new THREE.Group();
  scene.add(...layers, shell, wiring);
  addProDecks(layers, new THREE.MeshStandardMaterial({ color: 0x637486 }));
  for (const layer of layers) tagPart(layer, 'chassis');
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const wheel = createMecanumWheel(48, 25, -x * z);
      wheel.position.set(x * 56, 24, z * 46);
      wheels[(z > 0 ? 'f' : 'r') + (x < 0 ? 'l' : 'r')] = wheel;
      wheel.userData.partId = 'mecanum';
      layers[0].add(tagPart(wheel, 'mecanum'));
      box(layers[0], [32, 2, 12], [x * 23, 16.5, z * 46], 0x435062);
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 9, 16),
        new THREE.MeshStandardMaterial({ color: 0xb1a28c }));
      axle.rotation.z = Math.PI / 2;
      axle.position.set(x * 44.5, 24, z * 46);
      layers[0].add(axle);
    }
  }
  const meshes = new Map();
  for (const p of PRO_PARTS) {
    const mesh = box(layers[p.tier], p.size, p.position, p.color);
    meshes.set(p.id, mesh);
    const [w,h,l] = p.size;
    if (p.id.startsWith('motor-')) {
      const sign = Math.sign(p.position[0]);
      box(mesh, [10,h+0.1,l+0.1], [sign*12,0,0], 0xb68946);
      box(mesh, [2,h+0.2,l+0.2], [-sign*16,0,0], 0x126453);
    } else if (p.id.startsWith('tof-') || p.id === 'camera') {
      const side = w < l;
      const sensor = box(mesh, [6, 5, 1], [0,0,0], 0x151824);
      sensor.rotation.y = side ? Math.sign(p.position[0])*Math.PI/2 : p.position[2] < 0 ? Math.PI : 0;
      sensor.translateZ((side ? w : l)/2);
      box(sensor, [2.5,2.5,0.4], [0,0,0.55], 0x577fa0);
    } else if (!['battery','lcd','speaker','fuse','touch'].includes(p.id)) {
      mesh.geometry.scale(1, 1.4/h, 1);
      mesh.geometry.translate(0, (1.4-h)/2, 0);
      box(mesh, [w*0.55,h-1.4,l*0.48], [0,0.7,0], 0x202632);
      for (const sign of [-1,1]) {
        for (let x=-w/2+2; x<w/2-1; x+=2.54) box(mesh,[1.3,0.25,1.4],[x,1.5-h/2,sign*(l/2-1.2)],0xeab854);
      }
    }
    tagPart(mesh,p.id);
  }
  const { oledTex, updateOLED } = createOledFace();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(33,17), new THREE.MeshBasicMaterial({ map: oledTex }));
  face.position.set(0,0,1.6);
  meshes.get('lcd').add(tagPart(face,'lcd'));

  // Split panels leave apertures in front of the display, camera and ToF modules.
  const frame = 0xdbe7f0;
  const roof = new THREE.Mesh(new RoundedBoxGeometry(95, 2, 140, 3, 1), new THREE.MeshStandardMaterial({color:frame}));
  roof.position.y = 84;
  shell.add(roof);
  for (let i = -3; i <= 3; i++) {
    box(shell,[1.5,0.2,13],[18+i*3,85,-20],0x263748);
  }
  for (const side of [-1,1]) {
    box(shell,[2.2,3,137],[46.5*side,81,0],0x273341);
    box(shell,[2.2,2,50],[46.5*side,52,41],0xf57830);
    box(shell,[2.2,2,50],[46.5*side,52,-41],0xf57830);
    box(shell,[2,24,26],[46.5*side,36,0],frame);
    box(shell,[7,13,2],[16*side,38,69],frame);
    box(shell,[7,14,2],[16*side,54,-69],frame);
    box(shell,[4,23,2],[19.75*side,59,69],0x202c3c);
    box(shell,[7,2,2],[26*side,35,69],0xf57830);
  }
  for (const y of [49,69]) box(shell,[36,2,2],[0,y,69],0x202c3c);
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


  const shellCtx = { gShell: shell, ...registerShell(shell),
    cutawayHide: new Set(shell.children.filter(m => m.position.y === 84 || m.position.x > 0)) };
  const warnings = [];
  for (const [i,a] of PRO_PARTS.entries()) {
    for (const b of PRO_PARTS.slice(i+1)) {
      if (envelopeOverlaps(a,b,1)) warnings.push(a.name + ' / ' + b.name);
    }
  }
  const model = {
    root: scene, layers, meshes, wheels, shellCtx, updateOLED,
    gDrive: layers[0], gDeck1: new THREE.Group(), gDeck2: layers[1], gHead: layers[2],
    gWires: wiring, gShell: shell,
    dims: { model:'pro', len:PRO_SIZE[2], totalW:PRO_SIZE[0], totalH:PRO_SIZE[1], width:95, clearance:6.5 },
    validation: { valid: !warnings.length, warnings },
  };
  routeProLinks(model);
  return model;
}

export function routeProLinks(model) {
  const group = model.gWires;
  for (const wire of group.children) {
    wire.geometry.dispose();
    wire.material.dispose();
  }
  group.clear();
  function endpoint(id) {
    const {position:[x,y,z], tier, size} = proParts.get(id);
    const surface = y > 75 ? y-size[1]/2 : y+size[1]/2;
    return [x,surface + model.layers[tier].position.y,z];
  }
  for (const [i,[from,to,,color]] of proLinks.entries()) {
    const a = endpoint(from);
    const b = endpoint(to);
    const wire = createWire([a,[a[0],a[1]+4,a[2]], [b[0],b[1]+4,b[2]],b], color);
    // Keep schematic curves inside the roof when the assembly is closed.
    const vertices = wire.geometry.attributes.position;
    const limit = 82 + model.gHead.position.y;
    for (let j=0; j<vertices.count; j++) vertices.setY(j,Math.min(limit,vertices.getY(j)));
    wire.userData.link = i;
    group.add(wire);
  }
}

export function proBox(id) {
  const part = proParts.get(id);
  if (!part) return null;
  const {position:[x,y,z],size:[w,h,l],tier,name} = part;
  return [['drive','deck2','head'][tier], [[name,{x,y,z,bbox:{w,h,l}}]]];
}

export const proInfo = [
  {id:'shell', name:'Vỏ Mini Pro', dims:'140 × 95 × 56 mm', desc:'Vỏ ba tầng, mặt trước có camera và LCD.', mountNotes:'Kiểm tra cửa sổ quang trước khi đóng vỏ.'},
  {id:'chassis', name:'Tấm gá', dims:'82 × 122 × 3 mm', desc:'Ba tấm gá và trụ cách tầng.', mountNotes:'Căn bốn lỗ trụ M2.'},
  {id:'mecanum', name:'Bánh Mecanum', dims:'Ø48 × 25 mm', desc:'Hai bánh trái và hai bánh phải.', mountNotes:'Căn con lăn theo hình chữ X.'},
  ...PRO_PARTS.map(p => ({ ...p, name:proName(p), dims:p.size.join(' × ')+' mm (ngang × cao × dọc)',
    layer:'Tầng '+(p.tier+1), desc:PRO_STAGES[p.tier][0], mountNotes:PRO_STAGES[p.tier][1] })),
].map(p => ({layer:'Khung', ...p, color: typeof p.color === 'number' ? '#'+p.color.toString(16).padStart(6,'0') : '#167c83'}));

export function proName(part) {
  if (!/^(edge|motor)--?1-/.test(part.id)) return part.name;
  const side = part.position[0] < 0 ? 'trái' : 'phải';
  const end = part.position[2] > 0 ? 'trước' : 'sau';
  return part.name.split(' ·')[0]+' '+end+' '+side;
}
