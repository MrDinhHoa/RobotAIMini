/**
 * partArt.js — drawings (SVG, millimetre units, seen from above / the solder side) and key data of every part.
 * Circuit boards come from the same table as the 3D model, so pads are where they really are.
 */
import { BOARDS, LCD, lcdPadUp } from './compactSpecs.js';
import { NETS, WIRES, XIAO_GPIO } from './wiring.js';

// title, subtitle, data lines under the drawing, what it does (shown in the side panel)
export const PART_DATA = {
  bat: ['PIN LiPo 2S', '2 viên 803040 nối tiếp', ['7.4 V (đầy 8.4 V) · ≈1000 mAh', 'dày 17 mm · dây 22 AWG'], 'Nguồn của cả xe. Chân BM là điểm giữa hai viên, cần cho mạch BMS cân và bảo vệ từng viên.'],
  bms: ['BMS 2S', 'bảo vệ pin', ['8.4 V · từ 5 A', 'dày 2.3 mm · cân bằng qua BM'], 'Ngắt khi pin quá đầy, quá cạn hoặc bị chập. Mọi dòng điện vào ra pin đều đi qua P+ và P−.'],
  sw: ['CÔNG TẮC', 'nguồn chính', ['sâu 12 mm · từ 3 A'], 'Ngắt pin khỏi toàn bộ mạch. Tắt khi sạc và khi cắm USB.'],
  jack: ['GIẮC SẠC', '8.4 V CC/CV', ['sâu 12 mm · lõi dương'], 'Nối thẳng vào P+ và P− của BMS nên sạc được khi công tắc đang tắt.'],
  buck: ['MP1584EN', 'hạ áp 7.4 → 5 V', ['vào 4.5–28 V · tối đa 3 A', 'chỉnh 5.3 V · dày 4.2 mm'], 'Cấp 5 V cho hai ESP32 và ampli. Diode SS34 hàn ở OUT+ chặn điện USB chạy ngược.'],
  mic: ['INMP441', 'micro I2S', ['3.3 V · dày 3 mm', 'chân 2.54 mm'], 'Thu giọng nói cho Xiaozhi. Chân L/R nối GND để chọn kênh trái.'],
  lcd: ['LCD 1.47"', 'màu 320 × 172 · ST7789', ['3.3 V · SPI · dày 4.2 mm', 'vùng hiện 32.4 × 17.4 mm'], 'Hiện khuôn mặt và trạng thái. Hàn ba cầu dây ngắn ngay tại mạch: CS với GND, RES với VCC, BLK với VCC.'],
  amp: ['MAX98357A', 'ampli loa I2S', ['5 V · 3 W · dày 2.4 mm', 'chân 2.54 mm'], 'Nhận âm thanh số từ XIAO rồi kéo loa. Chân SD và GAIN để hở là mức mặc định.'],
  spk: ['LOA 2030', 'hộp kín', ['8 Ω 2 W · dày 5.5 mm'], 'Loa có sẵn hộp cộng hưởng. Không nối chân loa nào xuống GND.'],
  xiao: ['XIAO ESP32S3', 'Xiaozhi AI', ['8 MB flash + 8 MB PSRAM', 'Wi-Fi, BLE, USB-C', 'dày 4.4 mm · chân 2.54 mm'], 'Chạy trợ lý giọng nói: mic, loa, màn hình. Nói chuyện với mạch lái qua UART.'],
  ant: ['ĂNG-TEN', '', ['dán, dày 0.3 mm · cáp U.FL'], 'Ăng-ten dán kèm theo XIAO, bấm vào đầu U.FL. Không có ăng-ten thì Wi-Fi rất yếu.'],
  tof: ['VL53L0X', 'đo khoảng cách laser', ['3.3 V · I2C 0x29 · tới 2 m', 'dày 4.4 mm · chân 2.54 mm'], 'Giúp xe dừng trước vật cản. Gỡ lớp phim trên mắt cảm biến trước khi dùng.'],
  s3zero: ['ESP32-S3-ZERO', 'lái xe, tay cầm Xbox', ['4 MB flash + 2 MB PSRAM', 'Wi-Fi, BLE, USB-C', 'dày 4.4 mm · chân 2.54 mm'], 'Nhận tay cầm Xbox qua Bluetooth, phát 8 xung PWM cho 4 motor và đọc cảm biến khoảng cách.'],
  drvR: ['DRV8833', 'motor bên phải xe', ['2.7–10.8 V · 1.5 A', 'dày 2.5 mm'], 'Lái hai motor bên phải. EEP phải ở mức cao (3.3 V) thì mạch mới chạy.'],
  drvL: ['DRV8833', 'motor bên trái xe', ['2.7–10.8 V · 1.5 A', 'dày 2.5 mm'], 'Lái hai motor bên trái. EEP phải ở mức cao (3.3 V) thì mạch mới chạy.'],
  mFR: ['TRƯỚC PHẢI', 'N20 · 6 V · 200 vòng/phút', ['dày 10 mm · trục D Ø3 × 10'], 'Motor bánh trước phải. Quay ngược thì đổi hai dây M1, M2 cho nhau.'],
  mRR: ['SAU PHẢI', 'N20 · 6 V · 200 vòng/phút', ['dày 10 mm · trục D Ø3 × 10'], 'Motor bánh sau phải. Quay ngược thì đổi hai dây M1, M2 cho nhau.'],
  mFL: ['TRƯỚC TRÁI', 'N20 · 6 V · 200 vòng/phút', ['dày 10 mm · trục D Ø3 × 10'], 'Motor bánh trước trái. Quay ngược thì đổi hai dây M1, M2 cho nhau.'],
  mRL: ['SAU TRÁI', 'N20 · 6 V · 200 vòng/phút', ['dày 10 mm · trục D Ø3 × 10'], 'Motor bánh sau trái. Quay ngược thì đổi hai dây M1, M2 cho nhau.'],
};

// What each pin is for; unused pins are left open
const ROLE = {
  'bat.B+': 'Cực dương', 'bat.BM': 'Điểm giữa 2 viên', 'bat.B-': 'Cực âm',
  'bms.B+': 'Pin +', 'bms.BM': 'Pin giữa', 'bms.B-': 'Pin −', 'bms.P+': 'Ra +', 'bms.P-': 'Ra −',
  'sw.1': 'Vào', 'sw.2': 'Ra', 'jack.+': 'Lõi giữa, +', 'jack.-': 'Vỏ ngoài, −',
  'buck.IN+': 'Vào 7.4 V', 'buck.IN-': 'Mát vào', 'buck.5V': 'Ra 5 V, sau diode', 'buck.OUT-': 'Mát ra',
  'mic.WS': 'Chọn kênh (word select)', 'mic.SCK': 'Xung nhịp bit', 'mic.SD': 'Dữ liệu âm thanh ra', 'mic.VDD': 'Nguồn 3.3 V', 'mic.L/R': 'Chọn kênh trái', 'mic.GND': 'Mát',
  'lcd.GND': 'Mát', 'lcd.VCC': 'Nguồn 3.3 V', 'lcd.SCL': 'Xung nhịp SPI', 'lcd.SDA': 'Dữ liệu SPI', 'lcd.RES': 'Khởi động lại', 'lcd.DC': 'Chọn lệnh / dữ liệu', 'lcd.CS': 'Chọn chip', 'lcd.BLK': 'Đèn nền',
  'amp.DIN': 'Dữ liệu âm thanh vào', 'amp.BCLK': 'Xung nhịp bit', 'amp.LRC': 'Chọn kênh', 'amp.VIN': 'Nguồn 5 V', 'amp.GND': 'Mát', 'amp.SPK+': 'Ra loa +', 'amp.SPK-': 'Ra loa −', 'amp.SD': 'Bật ampli', 'amp.GAIN': 'Chỉnh độ lớn',
  'spk.+': 'Loa +', 'spk.-': 'Loa −', 'ant.1': 'Đầu U.FL', 'xiao.ANT': 'Ổ ăng-ten U.FL',
  'xiao.D0': 'Mic WS', 'xiao.D1': 'Mic SCK', 'xiao.D2': 'Màn hình DC', 'xiao.D3': 'Mic SD', 'xiao.D4': 'Màn hình SDA', 'xiao.D5': 'Màn hình SCL', 'xiao.D6': 'UART TX', 'xiao.D7': 'UART RX', 'xiao.D8': 'Ampli LRC', 'xiao.D9': 'Ampli BCLK', 'xiao.D10': 'Ampli DIN', 'xiao.5V': 'Nguồn vào 5 V', 'xiao.3V3': 'Nguồn ra 3.3 V', 'xiao.GND': 'Mát',
  'tof.SDA': 'Dữ liệu I2C', 'tof.SCL': 'Xung nhịp I2C', 'tof.VIN': 'Nguồn 3.3 V', 'tof.GND': 'Mát', 'tof.GPIO1': 'Ngắt', 'tof.XSHUT': 'Tắt cảm biến',
  's3zero.5V': 'Nguồn vào 5 V', 's3zero.3V3': 'Nguồn ra 3.3 V', 's3zero.GND': 'Mát', 's3zero.GP1': 'PWM IN1 phải', 's3zero.GP2': 'PWM IN2 phải', 's3zero.GP3': 'Chân khởi động, tránh dùng', 's3zero.GP4': 'PWM IN3 phải', 's3zero.GP5': 'PWM IN4 phải', 's3zero.GP6': 'I2C SDA', 's3zero.GP7': 'PWM IN1 trái', 's3zero.GP8': 'PWM IN2 trái', 's3zero.GP9': 'PWM IN3 trái', 's3zero.GP10': 'PWM IN4 trái', 's3zero.GP11': 'I2C SCL', 's3zero.GP12': 'UART TX', 's3zero.GP13': 'UART RX', 's3zero.TX': 'Nhật ký khởi động', 's3zero.RX': 'Nhật ký khởi động',
};
for (const d of ['drvR', 'drvL']) Object.assign(ROLE, { [`${d}.VCC`]: 'Nguồn motor 7.4 V', [`${d}.GND`]: 'Mát', [`${d}.EEP`]: 'Cho phép chạy', [`${d}.ULT`]: 'Báo lỗi', [`${d}.IN1`]: 'Motor trước, chiều 1', [`${d}.IN2`]: 'Motor trước, chiều 2', [`${d}.IN3`]: 'Motor sau, chiều 1', [`${d}.IN4`]: 'Motor sau, chiều 2', [`${d}.OUT1`]: 'Motor trước, dây 1', [`${d}.OUT2`]: 'Motor trước, dây 2', [`${d}.OUT3`]: 'Motor sau, dây 1', [`${d}.OUT4`]: 'Motor sau, dây 2' });
for (const m of ['mFR', 'mRR', 'mFL', 'mRL']) Object.assign(ROLE, { [`${m}.M1`]: 'Cực 1', [`${m}.M2`]: 'Cực 2' });

const netAt = new Map(WIRES.flatMap((w) => [[w.from, w.net], [w.to, w.net]]));
/** Every pin of a part: { pin, gpio, role, net, to: [refs] } */
export function pinTable(part) {
  return Object.keys(ROLE).filter((r) => r.startsWith(`${part}.`)).map((ref) => ({
    ref,
    pin: ref.slice(part.length + 1),
    gpio: part === 'xiao' ? XIAO_GPIO[ref.slice(5)] : undefined,
    role: ROLE[ref],
    net: netAt.get(ref) ?? null,
    to: WIRES.filter((w) => w.from === ref || w.to === ref).map((w) => (w.from === ref ? w.to : w.from)),
  }));
}

// ---------- Drawings ----------
const rect = (x, y, w, h, fill, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${extra}/>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra}/>`;
const label = (x, y, s, size, fill = '#f8fafc', anchor = 'middle', extra = '') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" style="font-size:${size}px;font-weight:700;fill:${fill}"${extra}>${s}</text>`;
// Shared package artwork. Mini has three exposed leads to its separate BMS.
export function batteryBody(w, h) {
  return rect(-w/2, -h/2, w, h, '#bcc9d4', h*0.066)
    + rect(-w/2, -h*0.43, w, h*0.86, '#aab6c4', h*0.025)
    + rect(-w/2, -h*0.16, w, h*0.32, '#f6b43c')
    + label(0, h*0.053, 'LiPo 2S · 7,4 V', h*0.16, '#162437')
    + label(0, h*0.34, '8,4 V tối đa', h*0.115, '#162437');
}
export const pcbColors = { power: '#174d9a', controller: '#182232', coil: '#354355', gold: '#edbd56' };

/** Solder pad: gold ring filled with the colour of its net; hollow when unused. */
const pad = (x, y, ref, r = 0.85) => {
  const net = netAt.get(ref);
  return circle(x, y, r, '#f2c230') + circle(x, y, r * 0.55, net ? NETS[net][1] : '#4b3a08');
};
const line = (d, stroke, w = 0.15) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}"/>`;
/** USB-C socket, 9 × 7.4 mm, its opening at the top edge. */
const usb = (y) => rect(-4.5, y, 9, 7.4, '#c9ced6', 1) + rect(-3.9, y + 0.15, 7.8, 0.9, '#3f4650', 0.4) + rect(-3, y + 0.4, 6, 0.35, '#d9a520') + rect(-4, y + 2, 1.1, 2.2, '#aab1bb', 0.3) + rect(2.9, y + 2, 1.1, 2.2, '#aab1bb', 0.3) + line(`M-4.5 ${y + 5.6}h9`, '#9aa1ab');
/** Chip body with a pin 1 mark; legs = [per side, 'x' | 'y'] adds its leads. */
const chip = (x, y, w, h, name = '', size = 1.1, legs = null) => {
  const o = [];
  if (legs) for (let i = 0; i < legs[0]; i++) {
    const t = (i + 0.5) / legs[0] - 0.5;
    for (const e of [-1, 1]) o.push(legs[1] === 'x' ? rect(x + e * (w / 2 + 0.35) - 0.35, y + t * h - 0.13, 0.7, 0.26, '#d1d5db') : rect(x + t * w - 0.13, y + e * (h / 2 + 0.35) - 0.35, 0.26, 0.7, '#d1d5db'));
  }
  return o.join('') + rect(x - w / 2, y - h / 2, w, h, '#15181d', 0.25, ' stroke="#3b424d" stroke-width="0.12"') + circle(x - w / 2 + 0.6, y - h / 2 + 0.6, 0.2, '#9ca3af') + String(name).split('|').map((t, i, l) => (t ? label(x, +(y + size * 0.35 + (i - (l.length - 1) / 2) * size * 1.15).toFixed(3), t, size, '#d1d5db') : '')).join('');
};
/** 0402 / 0603 parts: [x, y, 'r' | 'c', upright] */
const smd = (...list) => list.map(([x, y, kind = 'c', up = 0]) => {
  const [w, h] = up ? [0.55, 1.1] : [1.1, 0.55];
  const end = up ? rect(x - w / 2, y - h / 2, w, 0.28, '#d1d5db') + rect(x - w / 2, y + h / 2 - 0.28, w, 0.28, '#d1d5db') : rect(x - w / 2, y - h / 2, 0.28, h, '#d1d5db') + rect(x + w / 2 - 0.28, y - h / 2, 0.28, h, '#d1d5db');
  return rect(x - w / 2, y - h / 2, w, h, kind === 'r' ? '#23272e' : '#b08d57') + end;
}).join('');
const button = (x, y) => rect(x - 1.1, y - 0.8, 2.2, 1.6, '#d1d5db', 0.2) + rect(x - 0.55, y - 0.45, 1.1, 0.9, '#2b303a', 0.3);
const crystal = (x, y) => rect(x - 1, y - 0.8, 2, 1.6, '#c9ced6', 0.2, ' stroke="#8b929c" stroke-width="0.1"') + label(x, y + 0.2, '40.0', 0.6, '#4b5563');

function board(id, pcb, inside) {
  const b = BOARDS[id];
  const o = [rect(-b.w / 2, -b.l / 2, b.w, b.l, pcb, 0.8, ' stroke="#0b0f16" stroke-width="0.15"'), inside];
  const xs = Object.values(b.pads).map((p) => p[0]);
  const sideways = new Set(xs.filter((x) => xs.filter((v) => v === x).length > 1));
  for (const [pin, [x, z]] of Object.entries(b.pads)) {
    if (pin === 'ANT') {
      o.push(rect(x - 1.5, z - 1.3, 3, 2.6, '#d8dce2', 0.2), circle(x, z, 1, '#eef1f4', ' stroke="#8b929c" stroke-width="0.2"'), circle(x, z, 0.3, '#c9992b'));
      continue;
    }
    const edge = sideways.has(x) && Object.keys(b.pads).length > 12;
    // Plated half holes on the edge of the two controller boards
    if (edge) o.push(rect(x < 0 ? -b.w / 2 : x, z - 0.8, b.w / 2 - Math.abs(x), 1.6, '#f2c230'), circle(Math.sign(x) * (b.w / 2), z, 0.45, '#fff'));
    o.push(pad(x, z, `${id}.${pin}`));
    if (edge) o.push(label(x + (x < 0 ? 1.15 : -1.15), z + 0.35, pin, 0.95, '#f8fafc', x < 0 ? 'start' : 'end'));
    else if (id !== 'buck') o.push(label(0, 0.35, pin, 1.05, '#f8fafc', z < 0 ? 'start' : 'end', ` transform="translate(${x} ${z + (z < 0 ? 1.15 : -1.15)}) rotate(90)"`));
  }
  return { w: b.w, h: b.l, body: o.join('') };
}

const drv = (id) => board(id, '#6d1b63', chip(0, 0, 5, 4.4, 'DRV8833', 1, [8, 'y']) + smd([-5.4, -1.4, 'r'], [-5.4, 0], [-5.4, 1.4, 'r'], [5.4, -1.4], [5.4, 0], [5.4, 1.4, 'r']) + rect(4.9, 2.6, 1.1, 0.6, '#86efac', 0.1) + label(-5.4, 3, 'J1', 0.8));
const teeth = (x, y, w, h, n) => rect(x, y, w, h, '#b88f35', 0.2) + Array.from({ length: n }, (_, i) => rect(x, +(y + (h * (i + 0.15)) / n).toFixed(3), w, +((h * 0.35) / n).toFixed(3), '#8a6a22')).join('');
const motor = {
  w: 35, h: 12, size: [24, 12], box: [-7, 17, -6, 6], dimRight: true,
  body: rect(-17.5, -1.5, 10.5, 3, '#c6ccd4', 0.4) + rect(-17.5, -1.5, 8, 0.8, '#9aa1ab') + rect(-7, -6, 1, 12, '#c9992b') + rect(1, -6, 1, 12, '#c9992b') + rect(-6, -5.6, 7, 11.2, '#3a3f48')
    + teeth(-5.6, -4.8, 1.6, 7.6, 9) + teeth(-3.7, -2, 1.5, 6.6, 8) + teeth(-1.9, -4.8, 1.3, 6.2, 8) + teeth(-0.3, -1, 1.1, 5.4, 6) + [-4.6, 4.6].map((y) => circle(-6.5, y, 0.5, '#e5e7eb') + circle(1.5, y, 0.5, '#e5e7eb')).join('')
    + rect(2, -6, 14, 12, '#b7bec8', 0.8) + rect(2, -4, 14, 1.2, '#dfe4ea') + line('M13.6 -6v12M4 -6v12', '#8d95a0') + rect(16, -5, 1, 10, '#cfd5dd', 0.2) + [-3.5, 3.5].map((y) => rect(16.2, y - 1, 1.3, 2, '#d9a520', 0.2) + circle(16.9, y, 0.35, '#4b3a08')).join('') + label(8.8, 2, 'N20 6V', 2.1, '#475569') + label(8.8, 4.2, '200 RPM', 1.3, '#64748b'),
};

// w, h: size of the drawing; size + box: the measured body when something sticks out of it
export const ART = {
  s3zero: board('s3zero', pcbColors.controller, usb(-12.2) + crystal(-2.4, -3.4) + chip(0.9, -3.4, 1.6, 1.6) + smd([2.9, -3.8], [2.9, -3, 'r']) + chip(0, 1.5, 7, 7, 'ESP32-S3|FH4R2', 1.15, [8, 'x']) + line('M-3.1 -1.6h6.2v6.2h-6.2z', '#2b303a') + button(-3, 6.5) + button(-0.4, 6.5) + label(-3, 8.1, 'BOOT', 0.6) + label(-0.4, 8.1, 'RST', 0.6) + rect(1.8, 5.7, 1.6, 1.6, '#f4f4f5', 0.2) + circle(2.6, 6.5, 0.5, '#22d3ee') + rect(-2.5, 8.8, 5, 2, '#b3423a', 0.2) + rect(-2.5, 8.8, 0.6, 2, '#d1d5db') + rect(1.9, 8.8, 0.6, 2, '#d1d5db')),
  xiao: board('xiao', '#1c2430', usb(-10.9) + button(-2.6, -2.6) + button(2.6, -2.6) + smd([0, -2.6]) + rect(-4.2, -1.3, 8.4, 9.4, '#c9ced6', 0.4) + line('M-3.7 -0.8h7.4v8.4h-7.4z', '#aab1bb', 0.2) + label(0, 1.6, 'XIAO', 1.7, '#374151') + label(0, 3.3, 'ESP32-S3', 1.15, '#374151') + label(0, 4.9, 'seeed studio', 0.85, '#6b7280') + label(0, 6.4, '8 MB PSRAM', 0.8, '#6b7280') + rect(1.2, 9, 1, 0.6, '#fbbf24', 0.1) + rect(3, 9, 1, 0.6, '#ef4444', 0.1)),
  drvR: drv('drvR'),
  drvL: drv('drvL'),
  buck: board('buck', pcbColors.power, rect(-3.5, -1.5, 7, 7, '#26292f', 1.4) + circle(0, 2, 2.85, pcbColors.coil) + label(0, 2.6, '100', 1.8, '#d1d5db') + chip(3.5, -4.5, 3.9, 4.6, 'MP|1584', 1, [4, 'x']) + rect(-8.3, 3.7, 2.6, 5, '#27272a', 0.3) + rect(-8.3, 4.2, 2.6, 0.5, '#d4d4d8') + rect(-7.8, 3.2, 1.6, 0.6, '#d1d5db') + rect(-7.8, 8.6, 1.6, 0.5, '#d1d5db') + label(0, 0, 'SS34', 1, '#e5e7eb', 'middle', ' transform="translate(-6.7 6.7) rotate(90)"')
    + rect(-5, -6.8, 3.6, 3.6, '#158cde', 0.3) + circle(-3.2, -5, 1.4, pcbColors.gold) + rect(-4.2, -5.2, 2, 0.4, '#6b5312') + rect(5.1, -0.9, 2.2, 3.4, '#b08d57', 0.1) + rect(5.1, -0.9, 2.2, 0.5, '#d1d5db') + rect(5.1, 2, 2.2, 0.5, '#d1d5db') + rect(5.1, 3.6, 2.2, 3.4, '#b08d57', 0.1) + rect(5.1, 3.6, 2.2, 0.5, '#d1d5db') + rect(5.1, 6.5, 2.2, 0.5, '#d1d5db') + smd([-5.2, -1.8, 'r'], [-5.2, -0.8, 'r'], [0.2, -5.6, 'c', 1], [0.2, -3.6, 'r', 1]) + label(-4.9, -9.1, 'IN+', 1.3, '#fff', 'start') + label(4.9, -9.1, 'IN−', 1.3, '#fff', 'end') + label(-5.4, 10, 'OUT+', 1.3, '#fff', 'start') + label(4.9, 10, 'OUT−', 1.3, '#fff', 'end') + circle(-7, 9.5, 0.85, '#f2c230')),
  amp: board('amp', '#5b2a91', chip(0, -0.4, 3, 3, 'MAX|98357A', 0.62) + line('M-1.8 -2.2h3.6v3.6h-3.6z', '#7c4bb5') + rect(-5.6, -1.6, 1.5, 2.4, '#b08d57', 0.1) + rect(-5.6, -1.6, 1.5, 0.4, '#d1d5db') + rect(-5.6, 0.4, 1.5, 0.4, '#d1d5db') + smd([-3, -1], [-3, 0.2], [3.2, -1, 'r'], [3.2, 0.2, 'r'], [5, -1, 'r'], [5, 0.2]) + rect(-3.4, 2.4, 1.6, 0.9, '#3f3f46', 0.1) + rect(1.8, 2.4, 1.6, 0.9, '#3f3f46', 0.1) + rect(-5, 5.6, 10, 3.6, '#2f6f4f', 0.3) + line('M0 5.6v3.6', '#1f4d37', 0.25)),
  bat: { w: 46, h: 30, size: [42, 30], box: [-21, 21, -15, 15], body: batteryBody(42, 30) + [['#dc2626', -8.5], ['#ea580c', 0], ['#111827', 8.5]].map(([c, y]) => rect(20, y - 1.6, 3, 3.2, '#d4d4d8', 0.2) + rect(21.4, y - 0.85, 1.6, 1.7, c)).join('') },
  bms: { w: 41, h: 8, body: rect(-20.5, -4, 41, 8, pcbColors.power, 0.5) + [-7.5, -3.5, 3.5, 7.5].map((x) => chip(x, -2, 2.6, 1.9, '', 1, [3, 'y'])).join('') + chip(14.6, -1.2, 1.6, 2.8, '', 1, [3, 'x']) + smd([-14.8, -2.6, 'r'], [-14.8, -1.6], [-14.8, -0.6, 'r'], [17.6, -2.9, 'r'], [0, -2.6, 'c', 1]) + [['B-', -18.5], ['P-', -11], ['BM', 0], ['P+', 11], ['B+', 18.5]].map(([p, x]) => rect(x - 1.4, 0.4, 2.8, 2.6, '#f2c230', 0.3) + rect(x - 0.7, 1, 1.4, 1.4, NETS[netAt.get(`bms.${p}`)][1]) + label(x + (x < -15 ? 2.2 : x > 15 ? -2.3 : 2.3), 2.2, p, 1.4)).join('') },
  sw: { w: 13, h: 9, body: rect(-6.5, -4.5, 13, 9, '#15181d', 0.8) + rect(-5.6, -3.6, 11.2, 7.2, '#262b33', 0.5) + rect(-4.5, -3, 4.5, 6, '#991b1b', 0.5) + rect(0, -3, 4.5, 6, '#dc2626', 0.5) + line('M0 -3v6', '#7f1d1d', 0.25) + circle(-2.3, 0, 0.9, 'none', ' stroke="#f8fafc" stroke-width="0.3"') + rect(2.1, -1, 0.35, 2, '#f8fafc') },
  jack: { w: 11, h: 11, body: circle(0, 0, 5.5, '#1f2937') + circle(0, 0, 4.4, '#9aa1ab') + circle(0, 0, 3.9, '#c9ced6') + circle(0, 0, 3.1, '#0b0f16') + circle(0, 0, 1.05, '#f2c230') + circle(0, 0, 0.45, '#8a6a22') },
  lcd: { w: LCD.w, h: LCD.h, body: rect(-LCD.w / 2, -LCD.h / 2, LCD.w, LCD.h, '#14213d', 0.8, ' stroke="#0b0f16" stroke-width="0.15"') + rect(LCD.viewX - 17.5, -10.2, 35, 20.4, '#0b0f16', 2) + rect(LCD.viewX - LCD.viewW / 2, -LCD.viewH / 2, LCD.viewW, LCD.viewH, '#10203a', 2) + `<path transform="translate(${LCD.viewX} -1.5)" d="M-10 1q3 -5 6 0M4 1q3 -5 6 0M-2 3.5q2 2.2 4 0" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-linecap="round"/>` + label(LCD.viewX, 6, '320 × 172', 1.7, '#64748b') + LCD.pins.map((p, i) => pad(LCD.padX, -lcdPadUp(i), `lcd.${p}`) + label(LCD.padX - 1.15, -lcdPadUp(i) + 0.3, p, 0.85, '#f8fafc', 'end')).join('') },
  tof: { w: 25, h: 12, body: rect(-12.5, -6, 25, 12, '#1e3a8a', 0.6) + [-10.3, 10.3].map((x) => circle(x, -3.4, 1.7, '#f2c230') + circle(x, -3.4, 1.2, '#fff')).join('') + rect(-2.2, -3.4, 4.4, 2.4, '#0b0f16', 0.3) + circle(-1.1, -2.2, 0.45, '#7f1d1d') + circle(1.1, -2.2, 0.7, '#7f1d1d') + label(0, 0.5, 'VL53L0X', 1) + chip(-5.6, -2.4, 1.6, 2.6, '', 1, [3, 'x']) + chip(5.6, -2.4, 1.4, 2.4, '', 1, [2, 'x']) + smd([-3.3, -3, 'c', 1], [3.3, -3, 'c', 1], [-7.9, -2, 'r', 1], [7.7, -2, 'r', 1], [-4.6, 0.2, 'r'], [4.6, 0.2, 'r']) + ['VIN', 'GND', 'SCL', 'SDA', 'GPIO1', 'XSHUT'].map((p, i) => pad((i - 2.5) * 2.54, 4.4, `tof.${p}`) + label((i - 2.5) * 2.54, 2.9, p, 0.75)).join('') },
  mic: { w: 14, h: 14, body: circle(0, 0, 7, '#6b21a8') + rect(-2.35, -1.9, 4.7, 3.8, '#c9ced6', 0.3) + line('M-2 -1.55h4v3.1h-4z', '#aab1bb', 0.12) + label(-0.3, 0.3, 'INMP441', 0.75, '#4b5563') + circle(1.75, 0, 0.3, '#111') + smd([-4.3, 0, 'c', 1], [4.3, 0, 'r', 1]) + [['L/R', -1, -1], ['WS', 0, -1], ['SCK', 1, -1], ['SD', -1, 1], ['VDD', 0, 1], ['GND', 1, 1]].map(([p, x, s]) => pad(x * 2.54, s * 4.6, `mic.${p}`, 0.8) + label(x * 2.54, s * 4.6 + (s < 0 ? 1.9 : -1.15), p, 0.9)).join('') },
  spk: { w: 30, h: 20, body: rect(-15, -10, 30, 20, '#191c21', 1.5) + rect(-14, -9, 28, 18, '#22262d', 1.2) + circle(0, 0, 8.2, '#4b5563') + circle(0, 0, 7.5, '#1b1f26') + circle(0, 0, 6, '#2b323c') + circle(0, 0, 4.4, '#232a34') + circle(0, 0, 2.6, '#4b5563') + [-1, 1].flatMap((x) => [-1, 1].map((y) => circle(x * 12.6, y * 7.6, 0.8, '#0b0e13'))).join('') + label(-11.4, 0.5, '8Ω', 1.6, '#9ca3af') + label(11.4, 0.5, '2W', 1.6, '#9ca3af') },
  ant: { w: 34, h: 7, body: rect(-17, -3.5, 34, 7, '#1f1a17', 0.8) + line('M-15 1.8v-3.6h4v3.6h4v-3.6h4v3.6h4v-3.6h4v3.6h4v-3.6h3', '#c98a3a', 0.8) + rect(10, 0.6, 3, 1.4, '#c98a3a', 0.2) + circle(14.6, 1.3, 0.8, '#d1d5db') },
  mFR: motor, mRR: motor, mFL: motor, mRL: motor,
};

/** Measured size in mm: [across, up]. */
export const partSize = (id) => ART[id].size ?? [ART[id].w, ART[id].h];

/** Dimension lines around a part centred on (0, 0) drawn at `s` units per mm; f = text size. */
export function dimensions(id, s, f) {
  const a = ART[id];
  const [w, h] = partSize(id);
  const [x0, x1, y0, y1] = (a.box ?? [-a.w / 2, a.w / 2, -a.h / 2, a.h / 2]).map((v) => v * s);
  const g = f * 0.75;
  const t = f * 0.3;
  const y = y1 + g;
  const x = a.dimRight ? x1 + g : x0 - g;
  const k = a.dimRight ? 1 : -1;
  const r = (v) => +v.toFixed(2);
  const path = [
    `M${r(x0)} ${r(y1 + t)}V${r(y + t)}M${r(x1)} ${r(y1 + t)}V${r(y + t)}M${r(x0)} ${r(y)}H${r(x1)}`,
    `M${r(x - k * (g - t))} ${r(y0)}H${r(x + k * t)}M${r(x - k * (g - t))} ${r(y1)}H${r(x + k * t)}M${r(x)} ${r(y0)}V${r(y1)}`,
    ...[[x0, y], [x1, y], [x, y0], [x, y1]].map(([px, py]) => `M${r(px - t / 2)} ${r(py + t / 2)}L${r(px + t / 2)} ${r(py - t / 2)}`),
  ].join('');
  const txt = (px, py, v, turn) => `<text text-anchor="middle" transform="translate(${r(px)} ${r(py)})${turn ? ' rotate(-90)' : ''}" style="font-size:${r(f)}px;font-weight:600;fill:#b45309">${v}</text>`;
  return `<g class="dim"><path d="${path}" fill="none" stroke="#b45309" stroke-width="${r(f * 0.07)}"/>${txt((x0 + x1) / 2, y + f * 1.05, w, false)}${txt(x + (k > 0 ? f * 1.05 : -f * 0.35), (y0 + y1) / 2, h, true)}</g>`;
}

/** Drawing centred on (cx, cy) at `s` pixels per millimetre. */
export const drawPart = (id, cx, cy, s) => `<g class="art" transform="translate(${cx} ${cy}) scale(${s})">${ART[id].body}</g>`;
/** Stand-alone picture with its size, for the side panel. */
export const partPicture = (id) => {
  const { w, h } = ART[id];
  const f = Math.max(w, h * 1.4) * 0.065;
  const m = f * 2.3;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-w / 2 - m} ${-h / 2 - 1} ${w + 2 * m} ${h + 1 + m}" aria-hidden="true">${ART[id].body}${dimensions(id, 1, f)}</svg>`;
};
