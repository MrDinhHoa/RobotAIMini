import { mkdirSync, writeFileSync } from 'node:fs';
import { Mesh } from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { proDeckGeometry } from '../src/proGeometry.js';

// STL coordinates use Z up and millimetres. The plate sits on the print bed.
const mesh = new Mesh(proDeckGeometry());
mesh.rotation.x = Math.PI / 2;
mesh.updateMatrixWorld();
const output = new STLExporter().parse(mesh);
mkdirSync('dist-pro', { recursive: true });
writeFileSync('dist-pro/mini-pro-tam-ga-thu.stl', output);
