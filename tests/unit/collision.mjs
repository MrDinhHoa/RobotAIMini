// Exact triangle-level interference between outer shell meshes and everything inside the shell.
import './domStub.mjs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { buildRobotModel } from '../../src/robotBuilder.js';
import { buildCompactRobot } from '../../src/compactBuilder.js';
import { buildProModel } from '../../src/proView.js';

const EXPLODE = { gDrive: 0, gDeck1: 0.28, gDeck2: 0.68, gShell: 1.42, gHead: 2.25 };
const ray = new THREE.Ray();
const DIR = new THREE.Vector3(0.5377, 0.6711, 0.5103).normalize();

function collect(root, group) {
  const out = [];
  root.traverse((m) => {
    if (!m.isMesh) return;
    const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
    geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3());
    out.push({ group, part: m.userData.partId, geo, box: geo.boundingBox, c, bvh: null });
  });
  return out;
}
const bvhOf = (o) => (o.bvh ??= new MeshBVH(o.geo));
function contains(outer, inner) {
  const p = inner.geo.attributes.position;
  ray.origin.set(p.getX(0), p.getY(0), p.getZ(0));
  ray.direction.copy(DIR);
  if (!outer.box.containsPoint(ray.origin)) return false;
  const hits = bvhOf(outer).raycast(ray, THREE.DoubleSide).map((h) => h.distance).sort((a, b) => a - b);
  return hits.filter((d, i) => i === 0 || d - hits[i - 1] > 1e-4).length % 2 === 1;
}
const I = new THREE.Matrix4();

export function shellInterference(cfg, explode = 0, shellOffset = [0, 0, 0]) {
  const robot = cfg.model === 'pro' ? buildProModel() : cfg.wheelDia === 48 ? buildCompactRobot() : buildRobotModel(cfg);
  for (const [g, k] of Object.entries(EXPLODE)) robot[g].position.y = explode * k;
  robot.gShell.position.add(new THREE.Vector3(...shellOffset));
  robot.root.updateMatrixWorld(true);
  const shell = collect(robot.gShell, 'gShell');
  const inner = ['gDrive', 'gDeck1', 'gDeck2', 'gHead'].flatMap((g) => collect(robot[g], g));
  const found = [];
  for (const s of shell) {
    for (const o of inner) {
      const b = s.box.clone().intersect(o.box);
      if (b.isEmpty()) continue;
      const d = b.getSize(new THREE.Vector3());
      const depth = Math.min(d.x, d.y, d.z);
      if (depth < 0.02) continue; // flush contact
      const surf = bvhOf(s).intersectsGeometry(o.geo, I);
      if (!surf && !contains(s, o) && !contains(o, s)) continue;
      const f = (v) => v.toArray().map((n) => +n.toFixed(1)).join(',');
      found.push({ shell: f(s.c), part: o.part, group: o.group, at: f(o.c), depth: +depth.toFixed(2) });
    }
  }
  const box = (g) => new THREE.Box3().setFromObject(robot[g]);
  const gaps = {
    shellToHead: +(box('gHead').min.y - box('gShell').max.y).toFixed(2),
    deck2ToShell: +(box('gShell').min.y - box('gDeck2').max.y).toFixed(2),
  };
  return { found, gaps };
}

// Check mounted modules against all three plates and their spacers, including the inclined LCD.
export function proDeckInterference() {
  const robot = buildProModel();
  robot.root.updateMatrixWorld(true);
  const parts = robot.layers.flatMap(layer => collect(layer, 'pro'));
  const supports = parts.filter(p => p.part === 'chassis');
  return parts.filter(p => robot.meshes.has(p.part) && supports.some(s => {
    const overlap = s.box.clone().intersect(p.box).getSize(new THREE.Vector3());
    if (Math.min(...overlap.toArray()) < 0.02) return false;
    return bvhOf(s).intersectsGeometry(p.geo, I) || contains(s,p) || contains(p,s);
  })).map(p => p.part);
}
