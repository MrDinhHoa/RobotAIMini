/**
 * schematic.js — wiring schematic (SVG) of the Ø48 robot, drawn from the same netlist as the 3D harness.
 * Supplies use flags: every flag with the same name is one net. Ground is drawn wire by wire.
 */
import { ART, PART_DATA, dimensions, drawPart } from './partArt.js';
import { NETS, WIRES, XIAO_GPIO } from './wiring.js';

// The sheet is A3 at 8 units per millimetre, and every part is drawn at that same scale:
// printed at 100 % the parts have their real size.
export const MM = 8;
export const SHEET = { w: 420 * MM, h: 297 * MM };

// Pins: l/r = [name, y], t/b = [name, x]. Rows are aligned so signal wires run straight.
// nc = pins left open; dx = drawing moved sideways to leave room for pin names
const C = 960; // top of the control half
const LEFT = { x: 460, w: 490 };
const DRV = { x: 2490, w: 330, h: 400, t: [['VCC', 2560], ['GND', 2655], ['EEP', 2750]], dx: 3 };
const MOT = { x: 2900, w: 365, h: 240, dx: 1 };
export const BLOCKS = {
  bat: { x: 60, y: 240, w: 470, h: 430, dx: -14, r: [['B+', 340], ['BM', 400], ['B-', 460]] },
  bms: { x: 730, y: 240, w: 520, h: 290, dx: 14, l: [['B+', 340], ['BM', 400], ['B-', 460]], r: [['P+', 340], ['P-', 460]] },
  sw: { x: 1500, y: 240, w: 250, h: 232, dx: 12, l: [['1', 340]], r: [['2', 340]] },
  jack: { x: 1500, y: 492, w: 250, h: 244, dx: 12, l: [['+', 600], ['-', 650]] },
  buck: { x: 2000, y: 240, w: 380, h: 400, dx: 8, l: [['IN+', 340]], r: [['5V', 340, 'OUT+']], b: [['IN-', 2060], ['OUT-', 2320]] },

  mic: { ...LEFT, y: C, h: 310, dx: 10, l: [['L/R', 1050], ['GND', 1130]], r: [['WS', 1050], ['SCK', 1090], ['SD', 1130]], t: [['VDD', 705]] },
  lcd: { ...LEFT, y: 1365, h: 395, dx: 15, l: [['GND', 1680], ['CS', 1720]], r: [['SDA', 1490], ['SCL', 1530], ['DC', 1570]], t: [['RES', 600], ['VCC', 705], ['BLK', 810]] },
  amp: { ...LEFT, y: 1860, h: 370, dx: 10, l: [['SPK+', 1960], ['SPK-', 2020]], r: [['DIN', 1950], ['BCLK', 1990], ['LRC', 2030]], t: [['GND', 560], ['VIN', 705]], ncr: [['SD', 2070], ['GAIN', 2110]] },
  spk: { x: 60, y: 1860, w: 330, h: 322, dx: 4, r: [['+', 1960], ['-', 2020]] },
  xiao: {
    x: 1080, y: C, w: 420, h: 1270, dx: 10,
    l: [['D0', 1050], ['D1', 1090], ['D3', 1130], ['D4', 1490], ['D5', 1530], ['D2', 1570], ['D10', 1950], ['D9', 1990], ['D8', 2030]],
    r: [['ANT', 1050], ['D7', 1380], ['D6', 1420]], t: [['5V', 1180], ['GND', 1290], ['3V3', 1400]],
  },
  ant: { x: 1580, y: C + 20, w: 330, h: 172, dx: 14, l: [['1', 1050, '']] },
  tof: { x: 1570, y: 1720, w: 350, h: 335, dx: -14, r: [['SDA', 1820], ['SCL', 1860]], t: [['GND', 1690], ['VIN', 1800]], ncr: [['GPIO1', 1900], ['XSHUT', 1940]] },
  s3zero: {
    x: 1990, y: C, w: 380, h: 1270, dx: 10,
    l: [['GP12', 1380], ['GP13', 1420], ['GP6', 1820], ['GP11', 1860]],
    r: [['GP1', 1090], ['GP2', 1130], ['GP4', 1170], ['GP5', 1210], ['GP7', 1710], ['GP8', 1750], ['GP9', 1790], ['GP10', 1830]],
    t: [['5V', 2070], ['GND', 2180], ['3V3', 2290]], ncl: [['GP3', 1510], ['TX', 1550], ['RX', 1590]],
  },
  drvR: { ...DRV, y: C, l: [['IN1', 1090], ['IN2', 1130], ['IN3', 1170], ['IN4', 1210]], r: [['OUT1', 1020], ['OUT2', 1065], ['OUT3', 1275], ['OUT4', 1320]], ncl: [['ULT', 1250]] },
  drvL: { ...DRV, y: 1580, l: [['IN1', 1710], ['IN2', 1750], ['IN3', 1790], ['IN4', 1830]], r: [['OUT1', 1640], ['OUT2', 1685], ['OUT3', 1895], ['OUT4', 1940]], ncl: [['ULT', 1870]] },
  mFR: { ...MOT, y: 930, l: [['M1', 1020], ['M2', 1065]] },
  mRR: { ...MOT, y: 1185, l: [['M1', 1275], ['M2', 1320]] },
  mFL: { ...MOT, y: 1550, l: [['M1', 1640], ['M2', 1685]] },
  mRL: { ...MOT, y: 1805, l: [['M1', 1895], ['M2', 1940]] },
};
// Nets shown as flags instead of lines
export const FLAGS = { '5V': '5 V', '3V3_AI': '3.3 V (XIAO)', '3V3_DRV': '3.3 V (Zero)', VBAT: 'VBAT 7.4 V' };

// Ground wires: corners between the two pins, and where the wire branches off. Real order of the cable.
const GND_A = 768; // battery side: P-, IN-, motor drivers
const GND_B = 815; // electronics side: OUT-
const GND_X = 415; // riser left of the microphone and the display
const GND_P = 1320; // down from P-
const GND_ROUTES = {
  'jack.-': { via: [[GND_P, 650], [GND_P, 460]], dot: [GND_P, 650] },
  'bms.P-': { via: [[GND_P, 460], [GND_P, GND_A], [2060, GND_A]] },
  'buck.IN-': { via: [[2060, GND_A], [2655, GND_A]], dot: [2060, GND_A] },
  'drvR.GND': { via: [[2655, GND_A], [3290, GND_A], [3290, 1490], [2655, 1490]], dot: [2655, GND_A] },
  'buck.OUT->xiao.GND': { via: [[2320, GND_B], [1290, GND_B]] },
  'xiao.GND': { via: [[1290, GND_B], [2180, GND_B]], dot: [1290, GND_B] },
  'buck.OUT->amp.GND': { via: [[2320, GND_B], [GND_X, GND_B], [GND_X, 1812], [560, 1812]] },
  'amp.GND': { via: [[560, 1812], [GND_X, 1812], [GND_X, 1130]], dot: [GND_X, 1130] },
  'mic.L/R': { via: [[438, 1050], [438, 1130]], dot: [438, 1130] },
  'mic.GND': { via: [[GND_X, 1130], [GND_X, 1680]], dot: [GND_X, 1680] },
  'lcd.CS': { via: [[438, 1720], [438, 1680]], dot: [438, 1680] },
  's3zero.GND': { via: [[2180, GND_B], [1950, GND_B], [1950, 1635], [1690, 1635]], dot: [1950, GND_B] },
};

/** Where the title, drawing and data lines of a block go; bottom = end of the last line. */
export function blockLayout(id) {
  const b = BLOCKS[id];
  const [, sub, data] = PART_DATA[id];
  const title = b.y + (b.t ? 60 : 34);
  const controller = id === 'xiao' || id === 's3zero';
  const top = controller ? b.y + (b.h - ART[id].h * MM) / 2 : title + (sub ? 24 : 0) + 16;
  const end = top + ART[id].h * MM;
  const firstLine = controller ? b.y + b.h - 56 - (data.length - 1) * 25 : end + 58;
  const lines = data.map((_, i) => firstLine + i * (controller ? 25 : 23));
  return { title, sub: title + 24, art: [b.x + b.w / 2 + (b.dx ?? 0), (top + end) / 2], data: lines, bottom: lines.at(-1) + 6 };
}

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
    const s = 32;
    const at = side === 't' ? [x, y - s] : side === 'b' ? [x, y + s] : [x + (side === 'l' ? -s : s), y];
    flags.push({ net, ref, pts: [[x, y], at], });
  };
  for (const w of WIRES) {
    const a = pins[w.from];
    const b = pins[w.to];
    if (w.net === 'GND') {
      const { via, dot } = GND_ROUTES[w.from] ?? GND_ROUTES[`${w.from}>${w.to}`];
      lines.push({ wire: w, pts: [[a.x, a.y], ...via, [b.x, b.y]], dot });
    } else if (w.from.split('.')[0] === w.to.split('.')[0]) { // jumper on one board, under its supply flag
      const y = a.y - 16;
      lines.push({ wire: w, pts: [[a.x, a.y], [a.x, y], [b.x, y], [b.x, b.y]], dot: [a.x, y] });
    } else if (w.net === 'VPACK' && w.from === 'jack.+') {
      lines.push({ wire: w, pts: [[a.x, a.y], [1400, a.y], [1400, b.y]], dot: [1400, b.y] });
    } else if (w.from === 'sw.2') {
      lines.push({ wire: w, pts: [[a.x, a.y], [b.x, b.y]], dot: [1870, a.y] });
      flags.push({ net: 'VBAT', ref: null, pts: [[1870, a.y], [1870, a.y - 32]] });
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

/** Point 12 units from a towards b, so the gap does not cut the outline of the part. */
const trim = (a, b) => a.map((v, i) => v + Math.sign(b[i] - v) * 12);

const NOTES = [
  'Nét đen đậm là dây mát GND, bắt đầu từ P− của BMS. Các cờ cùng tên là một mạch. Dấu × là chân để hở.',
  'Chỉnh MP1584EN ra 5.3 V trước khi nối tải; diode SS34 giảm còn khoảng 5 V.',
  'Tắt công tắc trước khi cắm USB để nạp chương trình.',
  'Chỉ sạc bằng bộ sạc 8.4 V CC/CV cho pin 2S, sạc khi tắt công tắc.',
  'Nên hàn tụ gốm 100 nF ngang hai cực mỗi motor để giảm nhiễu.',
  'Số màu nâu là kích thước thật, tính bằng mm. Hàng bán ngoài có thể lệch 1–2 mm.',
];

export function buildSchematicSVG() {
  const { pins, lines, flags } = schematicGeometry();
  const o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 ${SHEET.w} ${SHEET.h}" role="img" aria-label="Sơ đồ nguyên lý nối dây robot Ø48">`);
  o.push(`<style>
text{font-family:Arial,sans-serif;fill:#162437}
.h1{font-size:43px;font-weight:700}.h2{font-size:25px;fill:#475569}
.t{font-size:25px;font-weight:700}.s{font-size:18px;fill:#475569}.p{font-size:19px;font-weight:600}.nc{fill:#94a3b8}
.f{font-size:21px;font-weight:700}.n{font-size:22px}.art text,.dim{pointer-events:none}
.pick rect.body{fill:#fff2cb;stroke:#c3540a;stroke-width:5}
.net polyline,.net path{fill:none;stroke-width:3;stroke-linejoin:round;stroke-linecap:round}
.net.gnd polyline:not(.hit){stroke-width:5.5}.sel .net.gnd.on polyline:not(.hit){stroke-width:8}.gap{fill:none;stroke:#fff;stroke-width:16;pointer-events:none}
.net .hit{stroke:transparent;stroke-width:22}
.net,[data-part]{cursor:pointer}.net{transition:opacity .12s}
.sel .net:not(.on){opacity:.14}.sel .net.on polyline:not(.hit),.sel .net.on path{stroke-width:5.5}
</style>`);
  o.push(`<rect width="${SHEET.w}" height="${SHEET.h}" fill="#fff"/>`);
  o.push(text(60, 92, 'MINI   /   SƠ ĐỒ NGUYÊN LÝ NỐI DÂY', 'h1', 'start'), text(3290, 92, 'ROBOT AI     /     A3     /     01', 't', 'end'));
  o.push(text(60, 136, `Mecanum Ø48    ·    Pin 2S    /    Động cơ N20    /    ${WIRES.length} sợi dây    /    Tỉ lệ 1∶1 khi in A3 ở 100%`, 'h2', 'start'));
  for (const [y, s] of [[192, 'NGUỒN'], [872, 'MẠCH ĐIỀU KHIỂN']]) {
    o.push(`<path d="M60 ${y}H3290" stroke="#cbd5e1" stroke-width="1.5"/>`, `<rect x="60" y="${y - 15}" width="${s.length * 15 + 14}" height="30" fill="#fff"/>`, text(60, y + 7, s, 'f', 'start'));
  }
  NOTES.forEach((s, i) => {
    // Two lines at most, broken at a word
    const words = s.split(' ');
    let a = '';
    while (words.length && (a + words[0]).length < 62) a += `${words.shift()} `;
    const y = 250 + i * 70;
    o.push(text(2590, y, `${i + 1}.`, 'n', 'start'), text(2624, y, a.trim(), 'n', 'start'));
    if (words.length) o.push(text(2624, y + 27, words.join(' '), 'n', 'start'));
  });

  for (const [id, b] of Object.entries(BLOCKS)) {
    const cx = b.x + b.w / 2;
    const [title, sub, data] = PART_DATA[id];
    const at = blockLayout(id);
    o.push(`<g data-part="${id}"><rect class="body" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="9" fill="#f8fafc" stroke="#263849" stroke-width="2.6"/>`);
    o.push(text(cx, at.title, title, 't'));
    if (sub) o.push(text(cx, at.sub, sub, 's'));
    o.push(drawPart(id, at.art[0], at.art[1], MM), `<g transform="translate(${at.art[0]} ${at.art[1]})">${dimensions(id, MM, 18)}</g>`);
    data.forEach((t, i) => o.push(text(cx, at.data[i], t, 's')));
    for (const [pins2, x, dir] of [[b.ncl, b.x, -1], [b.ncr, b.x + b.w, 1]]) {
      for (const [pin, py] of pins2 ?? []) {
        o.push(`<path d="M${x} ${py}h${dir * 17}m-6 -6l12 12m0 -12l-12 12" stroke="#94a3b8" stroke-width="2.2" fill="none"/>`, text(x - dir * 11, py + 7, pin + (id === 'xiao' ? ` · IO${XIAO_GPIO[pin]}` : ''), 'p nc', dir < 0 ? 'start' : 'end'));
      }
    }
    o.push('</g>');
  }

  // Ground goes on top, with a gap in the wires it only crosses
  const ground = lines.filter((l) => l.wire.net === 'GND');
  for (const { wire, pts, dot } of [...lines.filter((l) => l.wire.net !== 'GND'), ...ground]) {
    if (wire === ground[0].wire) o.push(...ground.map((l) => `<polyline class="gap" points="${poly([trim(l.pts[0], l.pts[1]), ...l.pts.slice(1, -1), trim(l.pts.at(-1), l.pts.at(-2))])}"/>`));
    const c = ink(NETS[wire.net][1]);
    o.push(`<g class="net${wire.net === 'GND' ? ' gnd' : ''}" data-net="${esc(wire.net)}" data-wire="${wire.id}"><title>${esc(NETS[wire.net][0])}</title><polyline class="hit" points="${poly(pts)}"/><polyline points="${poly(pts)}" stroke="${c}"/>`);
    if (dot) o.push(`<circle cx="${dot[0]}" cy="${dot[1]}" r="6.5" fill="${c}"/>`);
    o.push('</g>');
  }
  for (const { net, ref, pts } of flags) {
    const c = ink(NETS[net][1]);
    const [a, b] = pts;
    const g = [`<polyline class="hit" points="${poly(pts)}"/><polyline points="${poly(pts)}" stroke="${c}"/>`];
    if (ref === 'buck.5V') {
      // Schottky symbol in the supply output
      const [x, y] = a;
      g[0] = `<polyline points="${x},${y} ${x + 34},${y}" stroke="${c}"/><path d="M${x + 34} ${y - 13}v26l23 -13zM${x + 57} ${y - 13}v26M${x + 57} ${y}h38v-32M${x + 75} ${y - 32}h40" stroke="${c}"/>`;
      g.push(text(x + 46, y + 36, 'SS34', 's'), text(x + 95, y - 41, FLAGS[net], 'f', 'middle', ` style="fill:${c}"`));
    } else {
      g.push(`<path d="M${b[0] - 20} ${b[1]}h40" stroke="${c}"/>`, text(b[0], b[1] - 9, FLAGS[net], 'f', 'middle', ` style="fill:${c}"`));
    }
    o.push(`<g class="net" data-net="${esc(net)}" data-ref="${ref ?? 'sw.2'}"><title>${esc(NETS[net][0])}</title>${g.join('')}</g>`);
  }

  const black = ink(NETS.GND[1]);
  const [inN, outN] = [pins['buck.IN-'], pins['buck.OUT-']];
  o.push(`<path d="M${GND_P} ${GND_A}h-56v10m-20 0h40m-33 9h26m-19 9h12" stroke="${black}" stroke-width="4" fill="none"/>`, text(GND_P - 92, GND_A + 7, 'MÁT CHUNG GND', 'f', 'end'));
  o.push(`<path d="M${inN.x + 32} ${inN.y - 17}H${outN.x - 40}" stroke="${black}" stroke-width="4" stroke-dasharray="10 7"/>`);

  for (const [ref, p] of Object.entries(pins)) {
    const [part, pin] = ref.split('.');
    const gpio = part === 'xiao' && XIAO_GPIO[pin] !== undefined ? ` · IO${XIAO_GPIO[pin]}` : '';
    const pos = { l: [p.x + 11, p.y + 7, 'start'], r: [p.x - 11, p.y + 7, 'end'], t: [p.x, p.y + 25, 'middle'], b: [p.x, p.y - 11, 'middle'] }[p.side];
    o.push(`<circle cx="${p.x}" cy="${p.y}" r="4" fill="#1e293b"/>`, text(pos[0], pos[1], p.label + gpio, 'p', pos[2]));
  }
  // Ruler: shows whether a print really came out at 1:1
  const [rx, ry] = [60, 2285];
  o.push(`<path d="M${rx} ${ry}h${50 * MM}${Array.from({ length: 51 }, (_, i) => `M${rx + i * MM} ${ry}v${i % 10 ? (i % 5 ? 9 : 14) : 21}`).join('')}" stroke="#1e293b" stroke-width="1.6" fill="none"/>`);
  for (let i = 0; i <= 50; i += 10) o.push(text(rx + i * MM, ry + 41, i, 's'));
  o.push(text(rx + 50 * MM + 40, ry + 12, 'Thước 50 mm. In A3 ngang ở 100% để kiểm tra kích thước theo thiết kế. Đo lại linh kiện thực tế trước khi lắp.', 'n', 'start'));
  o.push('</svg>');
  return o.join('\n');
}
