import * as THREE from 'three';
import { DECK_LEVELS, MOUNT_X, MOUNT_Z } from './proLayout.js';

export function proDeckGeometry() {
  const outline = new THREE.Shape();
  outline.moveTo(-41, -48);
  // Recess for the LCD behind the angled front panel (+Z after rotation).
  outline.lineTo(-21, -48);
  outline.lineTo(-21, -42);
  outline.lineTo(21, -42);
  outline.lineTo(21, -48);
  outline.lineTo(41, -48);
  outline.lineTo(41, 48);
  outline.lineTo(-41, 48);
  outline.closePath();
  for (const x of [-MOUNT_X, MOUNT_X]) {
    // 5 × 12 mm cable channels alongside the DevKit, clear of the motor cradles.
    const slot = new THREE.Path();
    slot.absarc(x, 17.5, 2.5, Math.PI, 0, false);
    slot.absarc(x, 24.5, 2.5, 0, Math.PI, false);
    slot.closePath();
    outline.holes.push(slot);
    for (const z of [-MOUNT_Z, MOUNT_Z]) {
      const hole = new THREE.Path();
      hole.absarc(x, z, 1.25, 0, Math.PI * 2, true);
      outline.holes.push(hole);
    }
  }
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: 3, bevelEnabled: false, curveSegments: 12 });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

export function addProDecks(layers, material) {
  DECK_LEVELS.forEach((level, index) => {
    const mesh = new THREE.Mesh(proDeckGeometry(), material);
    mesh.position.y = level - 1.5;
    layers[index].add(mesh);
    if (index === 0) return;
    const height = level - DECK_LEVELS[index - 1] - 3;
    for (const x of [-MOUNT_X, MOUNT_X]) {
      for (const z of [-MOUNT_Z, MOUNT_Z]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, height, 12), material);
        post.position.set(x, level - 1.5 - height / 2, z);
        layers[index].add(post);
      }
    }
  });
}
