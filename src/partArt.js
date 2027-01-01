/**
 * partArt.js — drawings (SVG, millimetre units, seen from above / the solder side) and key data of every part.
 * Circuit boards come from the same table as the 3D model, so pads are where they really are.
 */
import { BOARDS, LCD, lcdPadUp } from './compactSpecs.js';
import { NETS, WIRES, XIAO_GPIO } from './wiring.js';

// title, subtitle, data lines under the drawing, what it does (shown in the side panel)
export const PART_DATA = {
  bat: ['PIN LiPo 2S', '2 viên 803040 nối tiếp', ['7.4 V (đầy 8.4 V)', '≈1000 mAh · 42 × 30 × 17'], 'Nguồn của cả xe. Chân BM là điểm giữa hai viên, cần cho mạch BMS cân và bảo vệ từng viên.'],
  bms: ['BMS 2S', 'bảo vệ pin', ['8.4 V · từ 5 A', '41 × 8 × 2.3 mm'], 'Ngắt khi pin quá đầy, quá cạn hoặc bị chập. Mọi dòng điện vào ra pin đều đi qua P+ và P−.'],
  sw: ['CÔNG TẮC', 'nguồn chính', ['13 × 9 mm'], 'Ngắt pin khỏi toàn bộ mạch. Tắt khi sạc và khi cắm USB.'],
  jack: ['GIẮC SẠC', '8.4 V CC/CV', ['Ø11 mm'], 'Nối thẳng vào P+ và P− của BMS nên sạc được khi công tắc đang tắt.'],
  buck: ['MP1584EN', 'hạ áp 7.4 → 5 V', ['vào 4.5–28 V · tối đa 3 A', '22 × 17 mm · chỉnh 5.3 V'], 'Cấp 5 V cho hai ESP32 và ampli. Diode SS34 hàn ở OUT+ chặn điện USB chạy ngược.'],
  mic: ['INMP441', 'micro I2S', ['3.3 V · Ø14 mm'], 'Thu giọng nói cho Xiaozhi. Chân L/R nối GND để chọn kênh trái.'],
  lcd: ['LCD 1.47"', 'màu 320 × 172 · ST7789', ['3.3 V · SPI', '38.5 × 22 mm'], 'Hiện khuôn mặt và trạng thái. Hàn ba cầu dây ngắn ngay tại mạch: CS với GND, RES với VCC, BLK với VCC.'],
  amp: ['MAX98357A', 'ampli loa I2S', ['5 V · 3 W', '19 × 18 mm'], 'Nhận âm thanh số từ XIAO rồi kéo loa. Chân SD và GAIN để hở là mức mặc định.'],
  spk: ['LOA 2030', 'hộp kín', ['8 Ω 2 W', '30 × 20 × 5.5'], 'Loa có sẵn hộp cộng hưởng. Không nối chân loa nào xuống GND.'],
  xiao: ['XIAO ESP32S3', 'Xiaozhi AI', ['8 MB flash + 8 MB PSRAM', 'Wi-Fi, BLE, USB-C', '21 × 17.8 mm'], 'Chạy trợ lý giọng nói: mic, loa, màn hình. Nói chuyện với mạch lái qua UART.'],
  ant: ['ĂNG-TEN', '', [], 'Ăng-ten dán kèm theo XIAO, bấm vào đầu U.FL. Không có ăng-ten thì Wi-Fi rất yếu.'],
  tof: ['VL53L0X', 'đo khoảng cách laser', ['3.3 V · I2C 0x29 · tới 2 m', '25 × 12 mm'], 'Giúp xe dừng trước vật cản. Gỡ lớp phim trên mắt cảm biến trước khi dùng.'],
  s3zero: ['ESP32-S3-ZERO', 'lái xe, tay cầm Xbox', ['4 MB flash + 2 MB PSRAM', 'Wi-Fi, BLE, USB-C', '23.5 × 18 mm'], 'Nhận tay cầm Xbox qua Bluetooth, phát 8 xung PWM cho 4 motor và đọc cảm biến khoảng cách.'],
  drvR: ['DRV8833', 'motor bên phải xe', ['2.7–10.8 V · 1.5 A', '18.5 × 16 mm'], 'Lái hai motor bên phải. EEP phải ở mức cao (3.3 V) thì mạch mới chạy.'],
  drvL: ['DRV8833', 'motor bên trái xe', ['2.7–10.8 V · 1.5 A', '18.5 × 16 mm'], 'Lái hai motor bên trái. EEP phải ở mức cao (3.3 V) thì mạch mới chạy.'],
  mFR: ['TRƯỚC PHẢI', 'N20 · 6 V', [], 'Motor bánh trước phải. Quay ngược thì đổi hai dây M1, M2 cho nhau.'],
  mRR: ['SAU PHẢI', 'N20 · 6 V', [], 'Motor bánh sau phải. Quay ngược thì đổi hai dây M1, M2 cho nhau.'],
  mFL: ['TRƯỚC TRÁI', 'N20 · 6 V', [], 'Motor bánh trước trái. Quay ngược thì đổi hai dây M1, M2 cho nhau.'],
  mRL: ['SAU TRÁI', 'N20 · 6 V', [], 'Motor bánh sau trái. Quay ngược thì đổi hai dây M1, M2 cho nhau.'],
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
/** Solder pad: gold ring filled with the colour of its net; hollow when unused. */
const pad = (x, y, ref, r = 0.85) => {
  const net = netAt.get(ref);
  return circle(x, y, r, '#f2c230') + circle(x, y, r * 0.55, net ? NETS[net][1] : '#4b3a08');
};
const usb = (y) => rect(-4.5, y, 9, 7.4, '#c9ced6', 1) + rect(-3.6, y + 0.8, 7.2, 0.5, '#9aa1ab');
const chip = (x, y, w, h, name = '', size = 1.1) => rect(x - w / 2, y - h / 2, w, h, '#15181d', 0.3) + circle(x - w / 2 + 0.7, y - h / 2 + 0.7, 0.25, '#9ca3af') + (name ? label(x, y + size * 0.35, name, size, '#d1d5db') : '');
const smd = (...list) => list.map(([x, y, w = 1, h = 0.55]) => rect(x - w / 2, y - h / 2, w, h, '#b08d57') + rect(x - w / 4, y - h / 2, w / 2, h, '#3f3f46')).join('');

function board(id, pcb, inside) {
  const b = BOARDS[id];
  const o = [rect(-b.w / 2, -b.l / 2, b.w, b.l, pcb, 0.8, ' stroke="#0b0f16" stroke-width="0.15"'), inside];
  const xs = Object.values(b.pads).map((p) => p[0]);
  const sideways = new Set(xs.filter((x) => xs.filter((v) => v === x).length > 1));
  for (const [pin, [x, z]] of Object.entries(b.pads)) {
    if (pin === 'ANT') {
      o.push(circle(x, z, 1.1, '#d8dce2'), circle(x, z, 0.5, '#8b6b12'));
      continue;
    }
    o.push(pad(x, z, `${id}.${pin}`));
    const edge = sideways.has(x) && Object.keys(b.pads).length > 12;
    if (edge) o.push(label(x + (x < 0 ? 1.15 : -1.15), z + 0.35, pin, 0.95, '#f8fafc', x < 0 ? 'start' : 'end'));
    else if (id !== 'buck') o.push(label(0, 0.35, pin, 1.05, '#f8fafc', z < 0 ? 'start' : 'end', ` transform="translate(${x} ${z + (z < 0 ? 1.15 : -1.15)}) rotate(90)"`));
  }
  return { w: b.w, h: b.l, body: o.join('') };
}

const drv = (id) => board(id, '#6d1b63', chip(0, 0, 6.4, 5, 'DRV8833', 1.05) + smd([-5.6, 0], [5.6, -0.8], [5.6, 1]));
const motor = {
  w: 35, h: 12,
  body: rect(-17.5, -1.5, 10.5, 3, '#c6ccd4', 0.4) + rect(-7, -6, 1, 12, '#c9992b') + rect(1, -6, 1, 12, '#c9992b') + rect(-6, -5, 7, 10, '#e5e0d2')
    + rect(-5.4, -4.4, 1.6, 8.8, '#a8884a') + rect(-3.2, -2.4, 1.6, 6.8, '#b99a58') + rect(-1, -4.4, 1.5, 6, '#a8884a')
    + rect(2, -6, 14, 12, '#b7bec8', 0.8) + rect(2, -4, 14, 1.2, '#dfe4ea') + rect(16, -3, 1, 6, '#f1f5f9') + pad(17, -3.5, 'x.1', 0.7) + pad(17, 3.5, 'x.1', 0.7) + label(9, 1.6, 'N20', 3, '#475569'),
};

export const ART = {
  s3zero: board('s3zero', '#151a22', usb(-12.2) + chip(0, 1.5, 7, 7, 'ESP32-S3', 1.1) + rect(-2.5, 8.8, 5, 2, '#b3423a', 0.2) + rect(1.6, 6.1, 1.6, 1.6, '#f4f4f5', 0.2) + circle(2.4, 6.9, 0.5, '#22d3ee') + smd([-2.4, 6.4], [-0.6, 6.4], [-2.4, 7.5], [-2, -3], [1.6, -3])),
  xiao: board('xiao', '#1c2430', usb(-10.9) + rect(-4.2, -1.75, 8.4, 10.5, '#c9ced6', 0.5) + label(0, 2.4, 'ESP32-S3', 1.5, '#374151') + label(0, 4.4, '8 MB PSRAM', 1, '#6b7280') + rect(-2.6, -3.2, 1.5, 0.9, '#e5e7eb') + rect(1.1, -3.2, 1.5, 0.9, '#e5e7eb')),
  drvR: drv('drvR'),
  drvL: drv('drvL'),
  buck: board('buck', '#1d4fc4', rect(-3.5, -1.5, 7, 7, '#26292f', 0.8) + label(0, 2.6, '100', 2, '#d1d5db') + chip(3.5, -4.5, 5, 4, 'MP1584', 0.95) + rect(-8.3, 3.7, 2.6, 5, '#27272a', 0.3) + rect(-8.3, 4.2, 2.6, 0.6, '#d4d4d8') + label(0, 0, 'SS34', 1, '#e5e7eb', 'middle', ' transform="translate(-6.7 6.6) rotate(90)"')
    + circle(-3, -5, 1.4, '#d6b44c') + rect(-3.9, -5.2, 1.8, 0.4, '#6b5312') + label(-4.6, -9.1, 'IN+', 1.3, '#fff', 'start') + label(4.9, -9.1, 'IN−', 1.3, '#fff', 'end') + label(-4.6, 10, 'OUT+', 1.3, '#fff', 'start') + label(4.9, 10, 'OUT−', 1.3, '#fff', 'end') + circle(-7, 9.5, 0.85, '#f2c230')),
  amp: board('amp', '#5b2a91', chip(0, 0, 4, 4, 'MAX', 1) + smd([-4.4, -0.8], [-4.4, 0.8], [4.4, 0]) + rect(-5, 5.6, 10, 3.6, '#2f6f4f', 0.3)),
  bat: { w: 46, h: 30, body: rect(-21, -15, 42, 30, '#aeb7c2', 1.5) + rect(-21, -15, 42, 3, '#c9d0d9', 1.5) + rect(-21, -3, 42, 7, '#e8a33a') + label(0, 2, 'LiPo 803040', 4, '#1e293b') + label(0, 10.5, '3.7 V ×2', 3.6, '#1e293b') + rect(21, -11, 2, 5, '#d4d4d8') + rect(21, -2.5, 2, 5, '#d4d4d8') + rect(21, 6, 2, 5, '#d4d4d8') },
  bms: { w: 41, h: 8, body: rect(-20.5, -4, 41, 8, '#1d4fc4', 0.5) + [-7.5, -3.5, 3.5, 7.5].map((x) => chip(x, -1.6, 3, 3.2)).join('') + [['B-', -18.5], ['P-', -11], ['BM', 0], ['P+', 11], ['B+', 18.5]].map(([p, x]) => rect(x - 1.4, -0.6, 2.8, 2.6, '#f2c230', 0.3) + rect(x - 0.7, 0, 1.4, 1.4, NETS[netAt.get(`bms.${p}`)][1]) + label(x, -1.4, p, 1.6)).join('') },
  sw: { w: 13, h: 9, body: rect(-6.5, -4.5, 13, 9, '#15181d', 0.8) + rect(-4.5, -3, 9, 6, '#dc2626', 0.5) + rect(-4.5, -3, 4.5, 6, '#b91c1c', 0.5) + label(-2.2, 0.8, 'O', 2.2) + label(2.3, 0.8, 'I', 2.2) },
  jack: { w: 11, h: 11, body: circle(0, 0, 5.4, '#1f2937') + circle(0, 0, 3.8, '#c9ced6') + circle(0, 0, 3.1, '#0b0f16') + circle(0, 0, 1, '#f2c230') },
  lcd: { w: LCD.w, h: LCD.h, body: rect(-LCD.w / 2, -LCD.h / 2, LCD.w, LCD.h, '#14213d', 0.8) + rect(LCD.viewX - 17.5, -10.2, 35, 20.4, '#0b0f16', 2) + rect(LCD.viewX - LCD.viewW / 2, -LCD.viewH / 2, LCD.viewW, LCD.viewH, '#10203a', 2) + `<path transform="translate(${LCD.viewX} -1.5)" d="M-10 1q3 -5 6 0M4 1q3 -5 6 0M-2 3.5q2 2.2 4 0" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-linecap="round"/>` + LCD.pins.map((p, i) => pad(LCD.padX, -lcdPadUp(i), `lcd.${p}`) + label(LCD.padX - 1.15, -lcdPadUp(i) + 0.3, p, 0.85, '#f8fafc', 'end')).join('') },
  tof: { w: 25, h: 12, body: rect(-12.5, -6, 25, 12, '#1e3a8a', 0.6) + circle(-10.3, -3.4, 1.4, '#f8fafc', ' stroke="#f2c230" stroke-width="0.4"') + circle(10.3, -3.4, 1.4, '#f8fafc', ' stroke="#f2c230" stroke-width="0.4"') + rect(-2.2, -3.4, 4.4, 2.4, '#0b0f16', 0.3) + circle(-0.9, -2.2, 0.5, '#7f1d1d') + circle(1.1, -2.2, 0.7, '#7f1d1d') + smd([-5, -2], [5, -2]) + ['VIN', 'GND', 'SCL', 'SDA', 'GPIO1', 'XSHUT'].map((p, i) => pad((i - 2.5) * 2.54, 4.4, `tof.${p}`) + label((i - 2.5) * 2.54, 2.9, p, 0.8)).join('') },
  mic: { w: 14, h: 14, body: circle(0, 0, 7, '#6b21a8') + rect(-2.35, -1.9, 4.7, 3.8, '#c9ced6', 0.3) + circle(1.2, 0, 0.35, '#111') + [['L/R', -1, -1], ['WS', 0, -1], ['SCK', 1, -1], ['SD', -1, 1], ['VDD', 0, 1], ['GND', 1, 1]].map(([p, x, s]) => pad(x * 2.54, s * 4.6, `mic.${p}`, 0.8) + label(x * 2.54, s * 4.6 + (s < 0 ? 1.9 : -1.15), p, 0.9)).join('') },
  spk: { w: 30, h: 20, body: rect(-15, -10, 30, 20, '#191c21', 1.5) + circle(0, 0, 8, '#39424f') + circle(0, 0, 7.2, '#232a34') + circle(0, 0, 3, '#39424f') },
  ant: { w: 34, h: 7, body: rect(-17, -3.5, 34, 7, '#1f1a17', 0.8) + '<path d="M-14 1.5v-3h4v3h4v-3h4v3h4v-3h4v3h4v-3h3" fill="none" stroke="#c98a3a" stroke-width="0.7"/>' },
  mFR: motor, mRR: motor, mFL: motor, mRL: motor,
};

/** Drawing centred on (cx, cy) at `s` pixels per millimetre. */
export const drawPart = (id, cx, cy, s) => `<g class="art" transform="translate(${cx} ${cy}) scale(${s})">${ART[id].body}</g>`;
/** Stand-alone picture for the side panel. */
export const partPicture = (id) => {
  const { w, h } = ART[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-w / 2 - 1} ${-h / 2 - 1} ${w + 2} ${h + 2}" aria-hidden="true">${ART[id].body}</svg>`;
};
