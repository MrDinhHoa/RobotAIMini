/**
 * schematic.js — wiring schematic (SVG) of the Ø48 robot, drawn from the same netlist as the 3D harness.
 * Supplies and ground use flags: every flag with the same name is one net.
 */
import { ART, PART_DATA, drawPart } from './partArt.js';
import { NETS, WIRES, XIAO_GPIO } from './wiring.js';

export const SHEET = { w: 2290, h: 1660 };

// Pins: l/r = [name, y], t/b = [name, x]. Rows are aligned so signal wires run straight.
// nc = pins left open; art = pixels per millimetre of the drawing
export const BLOCKS = {
  bat: { x: 40, y: 170, w: 240, h: 190, art: 2.9, r: [['B+', 235], ['BM', 270], ['B-', 305]] },
  bms: { x: 420, y: 170, w: 250, h: 190, art: 3.8, l: [['B+', 235], ['BM', 270], ['B-', 305]], r: [['P+', 235], ['P-', 305]] },
  sw: { x: 860, y: 170, w: 180, h: 128, art: 4.6, l: [['1', 235]], r: [['2', 235]] },
  jack: { x: 860, y: 316, w: 180, h: 130, art: 4.4, l: [['+', 372], ['-', 405]] },
  buck: { x: 1230, y: 170, w: 280, h: 230, art: 4.9, l: [['IN+', 235]], r: [['5V', 235, 'OUT+']], b: [['IN-', 1280], ['OUT-', 1460]] },

  mic: { x: 280, y: 525, w: 220, h: 190, art: 5.6, r: [['WS', 590], ['SCK', 618], ['SD', 646]], t: [['VDD', 390]], b: [['L/R', 335], ['GND', 445]] },
  oled: { x: 280, y: 795, w: 220, h: 232, art: 4.1, r: [['SDA', 885], ['SCL', 913]], t: [['VCC', 390]], b: [['GND', 390]] },
  amp: { x: 240, y: 1110, w: 260, h: 225, art: 4.8, l: [['SPK+', 1185], ['SPK-', 1225]], r: [['DIN', 1175], ['BCLK', 1203], ['LRC', 1231]], t: [['VIN', 390]], b: [['GND', 390]], ncr: [['SD', 1259], ['GAIN', 1287]] },
  spk: { x: 30, y: 1125, w: 140, h: 165, art: 3, r: [['+', 1185], ['-', 1225]] },
  xiao: {
    x: 640, y: 525, w: 300, h: 810, art: 8.3,
    l: [['D0', 590], ['D1', 618], ['D3', 646], ['D4', 885], ['D5', 913], ['D10', 1175], ['D9', 1203], ['D8', 1231]],
    r: [['ANT', 590], ['D7', 700], ['D6', 728]], t: [['5V', 720], ['3V3', 860]], b: [['GND', 790]], ncr: [['D2', 830]],
  },
  ant: { x: 1010, y: 545, w: 150, h: 90, art: 3.6, l: [['1', 590, '']] },
  tof: { x: 640, y: 1415, w: 300, h: 200, art: 5.6, r: [['SDA', 1490], ['SCL', 1518]], t: [['VIN', 860]], b: [['GND', 790]], ncr: [['GPIO1', 1546], ['XSHUT', 1574]] },
  s3zero: {
    x: 1230, y: 525, w: 280, h: 1090, art: 9.2,
    l: [['GP12', 700], ['GP13', 728], ['GP6', 1490], ['GP11', 1518]],
    r: [['GP1', 615], ['GP2', 643], ['GP4', 671], ['GP5', 699], ['GP7', 1145], ['GP8', 1173], ['GP9', 1201], ['GP10', 1229]],
    t: [['5V', 1300], ['3V3', 1440]], b: [['GND', 1370]], ncl: [['GP3', 980], ['TX', 1008], ['RX', 1036]],
  },
  drvR: { x: 1660, y: 525, w: 250, h: 245, art: 5.6, l: [['IN1', 615], ['IN2', 643], ['IN3', 671], ['IN4', 699]], r: [['OUT1', 555], ['OUT2', 590], ['OUT3', 675], ['OUT4', 710]], t: [['VCC', 1725], ['EEP', 1845]], b: [['GND', 1785]], ncl: [['ULT', 727]] },
  drvL: { x: 1660, y: 1055, w: 250, h: 245, art: 5.6, l: [['IN1', 1145], ['IN2', 1173], ['IN3', 1201], ['IN4', 1229]], r: [['OUT1', 1085], ['OUT2', 1120], ['OUT3', 1205], ['OUT4', 1240]], t: [['VCC', 1725], ['EEP', 1845]], b: [['GND', 1785]], ncl: [['ULT', 1257]] },
  mFR: { x: 2040, y: 520, w: 210, h: 106, art: 3.9, l: [['M1', 555], ['M2', 590]] },
  mRR: { x: 2040, y: 640, w: 210, h: 106, art: 3.9, l: [['M1', 675], ['M2', 710]] },
  mFL: { x: 2040, y: 1050, w: 210, h: 106, art: 3.9, l: [['M1', 1085], ['M2', 1120]] },
  mRL: { x: 2040, y: 1170, w: 210, h: 106, art: 3.9, l: [['M1', 1205], ['M2', 1240]] },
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
      lines.push({ wire: w, pts: [[a.x, a.y], [765, a.y], [765, b.y]], dot: [765, b.y] });
    } else if (w.from === 'sw.2') {
      lines.push({ wire: w, pts: [[a.x, a.y], [b.x, b.y]], dot: [1135, a.y] });
      flags.push({ net: 'VBAT', ref: null, pts: [[1135, a.y], [1135, a.y - 22]], up: true });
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
  'Các cờ cùng tên là cùng một mạch (GND nối chung toàn xe). Dấu × là chân để hở.',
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
.h1{font-size:33px;font-weight:700}.h2{font-size:18px;fill:#475569}
.t{font-size:18px;font-weight:700}.s{font-size:14px;fill:#475569}.p{font-size:14px;font-weight:600}.nc{fill:#94a3b8}
.f{font-size:15px;font-weight:700}.n{font-size:16px}.art text{pointer-events:none}
.pick rect.body{stroke:#ea580c;stroke-width:4}
.net polyline,.net path{fill:none;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}
.net .hit{stroke:transparent;stroke-width:16}
.net,[data-part]{cursor:pointer}.net{transition:opacity .12s}
.sel .net:not(.on){opacity:.14}.sel .net.on polyline:not(.hit),.sel .net.on path{stroke-width:4}
</style>`);
  o.push(`<rect width="${SHEET.w}" height="${SHEET.h}" fill="#fff"/>`);
  o.push(text(40, 58, 'SƠ ĐỒ NGUYÊN LÝ NỐI DÂY', 'h1', 'start'));
  o.push(text(40, 92, `Robot Mecanum Ø48 · motor N20 · ${WIRES.length} sợi dây`, 'h2', 'start'));
  for (const [y, s] of [[132, 'NGUỒN'], [470, 'MẠCH ĐIỀU KHIỂN']]) {
    o.push(`<path d="M40 ${y}H2250" stroke="#cbd5e1"/>`, `<rect x="40" y="${y - 11}" width="${s.length * 11 + 10}" height="22" fill="#fff"/>`, text(40, y + 5, s, 'f', 'start'));
  }
  NOTES.forEach((s, i) => {
    // Two lines at most, broken at a word
    const words = s.split(' ');
    let a = '';
    while (words.length && (a + words[0]).length < 56) a += `${words.shift()} `;
    const y = 178 + i * 46;
    o.push(text(1690, y, `${i + 1}.`, 'n', 'start'), text(1714, y, a.trim(), 'n', 'start'));
    if (words.length) o.push(text(1714, y + 19, words.join(' '), 'n', 'start'));
  });

  for (const [id, b] of Object.entries(BLOCKS)) {
    const cx = b.x + b.w / 2;
    const [title, sub, data] = PART_DATA[id];
    o.push(`<g data-part="${id}"><rect class="body" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="8" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>`);
    let y = b.y + (b.t ? 42 : 24);
    o.push(text(cx, y, title, 't'));
    if (sub) o.push(text(cx, (y += 18), sub, 's'));
    const h = ART[id].h * b.art;
    o.push(drawPart(id, cx, y + 10 + h / 2, b.art));
    y += 10 + h + 4;
    for (const line of data) o.push(text(cx, (y += 16), line, 's'));
    for (const [pins2, x, dir] of [[b.ncl, b.x, -1], [b.ncr, b.x + b.w, 1]]) {
      for (const [pin, py] of pins2 ?? []) {
        o.push(`<path d="M${x} ${py}h${dir * 12}m-4 -4l8 8m0 -8l-8 8" stroke="#94a3b8" stroke-width="1.6" fill="none"/>`, text(x - dir * 8, py + 5, pin + (id === 'xiao' ? ` · IO${XIAO_GPIO[pin]}` : ''), 'p nc', dir < 0 ? 'start' : 'end'));
      }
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
    const pos = { l: [p.x + 8, p.y + 5, 'start'], r: [p.x - 8, p.y + 5, 'end'], t: [p.x, p.y + 17, 'middle'], b: [p.x, p.y - 7, 'middle'] }[p.side];
    o.push(`<circle cx="${p.x}" cy="${p.y}" r="2.6" fill="#1e293b"/>`, text(pos[0], pos[1], p.label + gpio, 'p', pos[2]));
  }
  o.push('</svg>');
  return o.join('\n');
}
