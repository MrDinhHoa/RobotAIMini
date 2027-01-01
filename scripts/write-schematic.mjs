// Writes the two wiring documents that can be opened or printed without the web app
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildSchematicSVG } from '../src/schematic.js';
import { wireTable } from '../src/buildGuide.js';
import routes from '../src/wireRoutes.json' with { type: 'json' };

mkdirSync(new URL('../docs/', import.meta.url), { recursive: true });
writeFileSync(new URL('../docs/so_do_nguyen_ly.svg', import.meta.url), `${buildSchematicSVG()}\n`);
writeFileSync(new URL('../docs/danh_sach_day.md', import.meta.url), wireTable(routes));
