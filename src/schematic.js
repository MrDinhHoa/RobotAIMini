/**
 * schematic.js — wiring schematic (SVG) of the Ø48 robot, drawn from the same netlist as the 3D harness.
 * Supplies and ground use flags: every flag with the same name is one net.
 */
import { NETS, WIRES, XIAO_GPIO } from './wiring.js';

export const SHEET = { w: 1680, h: 1130 };

// Pins: l/r = [name, y], t/b = [name, x]. Rows are aligned so signal wires run straight.
export const BLOCKS = {
  bat: { x: 40, y: 145, w: 170, h: 120, title: 'PIN LiPo 2S', sub: '2 × 803040 · 7.4 V', r: [['B+', 175], ['BM', 205], ['B-', 235]] },
  bms: { x: 320, y: 145, w: 150, h: 120, title: 'BMS 2S', sub: '8.4 V · 5 A', l: [['B+', 175], ['BM', 205], ['B-', 235]], r: [['P+', 175], ['P-', 235]] },
  sw: { x: 650, y: 145, w: 120, h: 60, title: 'CÔNG TẮC', l: [['1', 175]], r: [['2', 175]] },
  jack: { x: 650, y: 240, w: 120, h: 76, title: 'SẠC 8.4 V', sub: 'CC/CV 2S', l: [['+', 262], ['-', 290]] },
  buck: { x: 940, y: 145, w: 180, h: 90, title: 'MP1584EN', sub: 'hạ áp, chỉnh 5.3 V', l: [['IN+', 175]], r: [['5V', 175, 'OUT+']], b: [['IN-', 975], ['OUT-', 1085]] },

  mic: { x: 210, y: 400, w: 160, h: 110, title: 'INMP441', sub: 'micro I2S', r: [['WS', 430], ['SCK', 455], ['SD', 480]], t: [['VDD', 290]], b: [['L/R', 250], ['GND', 330]] },
  oled: { x: 210, y: 610, w: 160, h: 84, title: 'OLED 0.96"', sub: 'I2C 0x3C', r: [['SDA', 640], ['SCL', 665]], t: [['VCC', 290]], b: [['GND', 290]] },
  amp: { x: 170, y: 795, w: 200, h: 110, title: 'MAX98357A', sub: 'ampli I2S 3 W', l: [['SPK+', 835], ['SPK-', 865]], r: [['DIN', 825], ['BCLK', 850], ['LRC', 875]], t: [['VIN', 290]], b: [['GND', 290]], nc: 'SD, GAIN để hở' },
  spk: { x: 30, y: 808, w: 90, h: 84, title: 'LOA', sub: '8 Ω 2 W', r: [['+', 835], ['-', 865]] },
  xiao: {
    x: 490, y: 400, w: 200, h: 505, title: 'XIAO ESP32S3', sub: 'Xiaozhi AI', ty: 745, nc: 'D2 để hở',
    l: [['D0', 430], ['D1', 455], ['D3', 480], ['D4', 640], ['D5', 665], ['D10', 825], ['D9', 850], ['D8', 875]],
    r: [['ANT', 430], ['D7', 500], ['D6', 525]], t: [['5V', 540], ['3V3', 640]], b: [['GND', 590]],
  },
  ant: { x: 760, y: 408, w: 100, h: 44, title: 'ĂNG-TEN', l: [['1', 430, '']] },
  tof: { x: 490, y: 970, w: 200, h: 120, ty: 1018, title: 'VL53L0X', sub: 'đo khoảng cách', r: [['SDA', 1020], ['SCL', 1045]], t: [['VIN', 640]], b: [['GND', 540]], nc: 'GPIO1, XSHUT để hở' },
  s3zero: {
    x: 920, y: 400, w: 180, h: 690, title: 'ESP32-S3-ZERO', sub: 'lái xe, tay cầm Xbox', nc: 'GP3, TX, RX để hở',
    l: [['GP12', 500], ['GP13', 525], ['GP6', 1020], ['GP11', 1045]],
    r: [['GP1', 440], ['GP2', 465], ['GP4', 490], ['GP5', 515], ['GP7', 800], ['GP8', 825], ['GP9', 850], ['GP10', 875]],
    t: [['5V', 960], ['3V3', 1060]], b: [['GND', 1010]],
  },
  drvR: { x: 1230, y: 400, w: 170, h: 170, title: 'DRV8833', sub: 'bên phải xe', l: [['IN1', 440], ['IN2', 465], ['IN3', 490], ['IN4', 515]], r: [['OUT1', 430], ['OUT2', 460], ['OUT3', 510], ['OUT4', 540]], t: [['VCC', 1265], ['EEP', 1365]], b: [['GND', 1315]], nc: 'ULT để hở' },
  drvL: { x: 1230, y: 760, w: 170, h: 170, title: 'DRV8833', sub: 'bên trái xe', l: [['IN1', 800], ['IN2', 825], ['IN3', 850], ['IN4', 875]], r: [['OUT1', 790], ['OUT2', 820], ['OUT3', 870], ['OUT4', 900]], t: [['VCC', 1265], ['EEP', 1365]], b: [['GND', 1315]], nc: 'ULT để hở' },
  mFR: { x: 1510, y: 414, w: 140, h: 62, title: 'TRƯỚC PHẢI', motor: true, l: [['M1', 430], ['M2', 460]] },
  mRR: { x: 1510, y: 494, w: 140, h: 62, title: 'SAU PHẢI', motor: true, l: [['M1', 510], ['M2', 540]] },
  mFL: { x: 1510, y: 774, w: 140, h: 62, title: 'TRƯỚC TRÁI', motor: true, l: [['M1', 790], ['M2', 820]] },
  mRL: { x: 1510, y: 854, w: 140, h: 62, title: 'SAU TRÁI', motor: true, l: [['M1', 870], ['M2', 900]] },
};
// Nets shown as flags instead of lines
export const FLAGS = { GND: 'GND', '5V': '5 V', '3V3_AI': '3.3 V (XIAO)', '3V3_DRV': '3.3 V (Zero)', VBAT: 'VBAT 7.4 V' };

/** "part.PIN" -> { x, y, side, label } */
export function pinMap() {
  const out = {};
  for (const [id, b] of Object.entries(BLOCKS)) {
    for (const [name, y, label = name] of b.l ?? []) out[`${id}.${name}`] = { x: b.x, y, side: 'l', label };
    for (const [name, y, label = name] of b.r ?? []) out[`${id}.${name}`] = { x: b.x + b.w, y, side: 'r', label };
    for (const [name, x, label = name] of b.t ?? []) out[`${id}.${name}`] = { x, y: b.y, side: 't', label };
    for (const [name, x, label = name] of b.b ?? []) out[`${id}.${name}`] = { x, y: b.y + b.h, side: 'b', label };
  }
  return out;
}

/** Drawn connections: lines between pins, and one flag per pin on a supply net. */
export function schematicGeometry() {
  const pins = pinMap();
  const lines = [];
  const flags = [];
  const flagged = new Set();
  const addFlag = (ref, net) => {
    if (flagged.has(ref)) return;
    flagged.add(ref);
    const { x, y, side } = pins[ref];
    const s = 22;
    const at = side === 't' ? [x, y - s] : side === 'b' ? [x, y + s] : [x + (side === 'l' ? -s : s), y];
    flags.push({ net, ref, pts: [[x, y], at], up: net !== 'GND' });
  };
  for (const w of WIRES) {
    const a = pins[w.from];
    const b = pins[w.to];
    if (w.net === 'VPACK' && w.from === 'jack.+') {
      lines.push({ wire: w, pts: [[a.x, a.y], [570, a.y], [570, b.y]], dot: [570, b.y] });
    } else if (w.from === 'sw.2') {
      lines.push({ wire: w, pts: [[a.x, a.y], [b.x, b.y]], dot: [855, a.y] });
      flags.push({ net: 'VBAT', ref: null, pts: [[855, a.y], [855, a.y - 22]], up: true });
    } else if (FLAGS[w.net]) {
      for (const ref of [w.from, w.to]) if (ref !== 'buck.IN+') addFlag(ref, w.net);
    } else {
      lines.push({ wire: w, pts: a.y === b.y ? [[a.x, a.y], [b.x, b.y]] : [[a.x, a.y], [(a.x + b.x) / 2, a.y], [(a.x + b.x) / 2, b.y], [b.x, b.y]] });
    }
  }
  return { pins, lines, flags };
}

/** Darken a screen colour until it is readable on white paper. */
function ink(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lum = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
  const k = Math.min(1, 0.43 / lum);
  return `#${c.map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('')}`;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const text = (x, y, s, cls = '', anchor = 'middle', extra = '') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}"${extra}>${esc(s)}</text>`;
const poly = (pts) => pts.map((p) => p.join(',')).join(' ');

const NOTES = [
  'Các cờ cùng tên là cùng một mạch (GND nối chung toàn xe).',
  'Chỉnh MP1584EN ra 5.3 V trước khi nối tải; diode SS34 giảm còn khoảng 5 V.',
  'Tắt công tắc trước khi cắm USB để nạp chương trình.',
  'Chỉ sạc bằng bộ sạc 8.4 V CC/CV cho pin 2S, sạc khi tắt công tắc.',
  'Nên hàn tụ gốm 100 nF ngang hai cực mỗi motor để giảm nhiễu.',
];

export function buildSchematicSVG() {
  const { pins, lines, flags } = schematicGeometry();
  const o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET.w} ${SHEET.h}" role="img" aria-label="Sơ đồ nguyên lý nối dây robot Ø48">`);
  o.push(`<style>
text{font-family:"Segoe UI",Roboto,Arial,sans-serif;fill:#0f172a}
.h1{font-size:25px;font-weight:700}.h2{font-size:14px;fill:#475569}
.t{font-size:15px;font-weight:700}.s{font-size:12px;fill:#475569}.p{font-size:12px;font-weight:600}.nc{font-size:11px;fill:#64748b}
.f{font-size:12px;font-weight:700}.n{font-size:13px}
.net polyline,.net path{fill:none;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}
.net .hit{stroke:transparent;stroke-width:16}
.net,[data-part]{cursor:pointer}.net{transition:opacity .12s}
.sel .net:not(.on){opacity:.14}.sel .net.on polyline:not(.hit),.sel .net.on path{stroke-width:4}
</style>`);
  o.push(`<rect width="${SHEET.w}" height="${SHEET.h}" fill="#fff"/>`);
  o.push(text(40, 48, 'SƠ ĐỒ NGUYÊN LÝ NỐI DÂY', 'h1', 'start'));
  o.push(text(40, 74, `Robot Mecanum Ø48 · motor N20 · ${WIRES.length} sợi dây`, 'h2', 'start'));
  for (const [y, s] of [[108, 'NGUỒN'], [352, 'MẠCH ĐIỀU KHIỂN']]) {
    o.push(`<path d="M40 ${y}H1640" stroke="#cbd5e1"/>`, `<rect x="40" y="${y - 11}" width="${s.length * 9.5 + 8}" height="22" fill="#fff"/>`, text(40, y + 5, s, 'f', 'start'));
  }
  NOTES.forEach((s, i) => {
    // Two lines at most, broken at a word
    const words = s.split(' ');
    let a = '';
    while (words.length && (a + words[0]).length < 52) a += `${words.shift()} `;
    o.push(text(1290, 137 + i * 40, `${i + 1}.`, 'n', 'start'), text(1310, 137 + i * 40, a.trim(), 'n', 'start'));
    if (words.length) o.push(text(1310, 153 + i * 40, words.join(' '), 'n', 'start'));
  });

  for (const [id, b] of Object.entries(BLOCKS)) {
    const cx = b.x + b.w / 2;
    o.push(`<g data-part="${id}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="6" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>`);
    if (b.motor) {
      o.push(`<circle cx="${b.x + 50}" cy="${b.y + 31}" r="15" fill="#fff" stroke="#1e293b" stroke-width="1.6"/>`, text(b.x + 50, b.y + 36, 'M', 't'));
      b.title.split(' ').forEach((s, i) => o.push(text(b.x + 103, b.y + 28 + i * 16, s, 'p')));
    } else {
      const cy = b.ty ?? b.y + b.h / 2;
      o.push(text(cx, cy + (b.sub ? -1 : 5), b.title, 't'));
      if (b.sub) o.push(text(cx, cy + 16, b.sub, 's'));
      if (b.nc) o.push(text(cx, cy + 33, b.nc, 'nc'));
    }
    o.push('</g>');
  }

  for (const { wire, pts, dot } of lines) {
    const c = ink(NETS[wire.net][1]);
    o.push(`<g class="net" data-net="${esc(wire.net)}" data-wire="${wire.id}"><title>${esc(NETS[wire.net][0])}</title><polyline class="hit" points="${poly(pts)}"/><polyline points="${poly(pts)}" stroke="${c}"/>`);
    if (dot) o.push(`<circle cx="${dot[0]}" cy="${dot[1]}" r="4.5" fill="${c}"/>`);
    o.push('</g>');
  }
  for (const { net, ref, pts } of flags) {
    const c = ink(NETS[net][1]);
    const [a, b] = pts;
    const horizontal = a[1] === b[1];
    const g = [`<polyline class="hit" points="${poly(pts)}"/><polyline points="${poly(pts)}" stroke="${c}"/>`];
    if (net === 'GND') {
      const [x, y] = b;
      if (horizontal) g.push(`<path d="M${x} ${y}v10" stroke="${c}"/>`);
      const y0 = horizontal ? y + 10 : y;
      g.push(`<path d="M${x - 11} ${y0}h22M${x - 7} ${y0 + 5}h14M${x - 3} ${y0 + 10}h6" stroke="${c}"/>`);
    } else if (ref === 'buck.5V') {
      // Schottky symbol in the supply output
      const [x, y] = a;
      g[0] = `<polyline points="${x},${y} ${x + 24},${y}" stroke="${c}"/><path d="M${x + 24} ${y - 9}v18l16 -9zM${x + 40} ${y - 9}v18M${x + 40} ${y}h26v-22M${x + 52} ${y - 22}h28" stroke="${c}"/>`;
      g.push(text(x + 32, y + 26, 'SS34', 's'), text(x + 66, y - 28, FLAGS[net], 'f', 'middle', ` style="fill:${c}"`));
    } else {
      g.push(`<path d="M${b[0] - 14} ${b[1]}h28" stroke="${c}"/>`, text(b[0], b[1] - 6, FLAGS[net], 'f', 'middle', ` style="fill:${c}"`));
    }
    o.push(`<g class="net" data-net="${esc(net)}" data-ref="${ref ?? 'sw.2'}"><title>${esc(NETS[net][0])}</title>${g.join('')}</g>`);
  }

  for (const [ref, p] of Object.entries(pins)) {
    const [part, pin] = ref.split('.');
    const gpio = part === 'xiao' && XIAO_GPIO[pin] !== undefined ? ` · IO${XIAO_GPIO[pin]}` : '';
    const pos = { l: [p.x + 7, p.y + 4, 'start'], r: [p.x - 7, p.y + 4, 'end'], t: [p.x, p.y + 15, 'middle'], b: [p.x, p.y - 6, 'middle'] }[p.side];
    o.push(`<circle cx="${p.x}" cy="${p.y}" r="2.6" fill="#1e293b"/>`, text(pos[0], pos[1], p.label + gpio, 'p', pos[2]));
  }
  o.push('</svg>');
  return o.join('\n');
}
