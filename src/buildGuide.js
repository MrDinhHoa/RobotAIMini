/**
 * buildGuide.js — content of the exploded view and of the step-by-step assembly (Ø48 robot).
 * Module names are the `userData.mod` tags set in compactBuilder.js; 'shell' is the printed cover.
 */
import { GROUPS, KINDS, NETS, WIRES, pinName } from './wiring.js';

// Module -> [label, detail line, part id of the inspector, how far it travels when taken apart (mm)]
export const MODULES = {
  shell: ['Vỏ chụp', 'In 3D · 100 × 54 × 57', 'shell', [0, 205, 0]],
  antenna: ['Ăng-ten', 'Dán dưới nóc vỏ', 's3', [0, 132, -34]],
  speaker: ['Loa 2030', '30 × 20 × 5.5 · 8 Ω 2 W', 'audio', [0, 124, 0]],
  mic: ['Mic INMP441', 'Ø14 · hướng lên trời', 'audio', [0, 120, 26]],
  xiao: ['XIAO ESP32S3', '21 × 17.8 · Xiaozhi AI', 's3', [16, 76, -22]],
  s3zero: ['ESP32-S3-Zero', '23.5 × 18 · lái xe', 'esp32', [-16, 76, -22]],
  drvL: ['DRV8833 trái', 'Lái 2 motor bên trái', 'driver', [20, 76, 0]],
  drvR: ['DRV8833 phải', 'Lái 2 motor bên phải', 'driver', [-20, 76, 0]],
  amp: ['MAX98357A', 'Ampli loa · 19 × 18', 'audio', [16, 76, 20]],
  buck: ['Hạ áp MP1584EN', '7.4 V xuống 5 V', 'buck', [-16, 76, 20]],
  lcd: ['LCD màu 1.47"', '38.5 × 22 · khuôn mặt', 'oled', [0, 58, 52]],
  tof: ['Cảm biến VL53L0X', 'Đo khoảng cách bằng laser', 'hcsr04', [0, 12, 66]],
  deck: ['Tấm đỡ mạch', '79 × 49 × 2', 'chassis', [0, 52, 0]],
  standoff: ['4 × Trụ M2', 'Cao 18', 'chassis', [0, 40, 0]],
  battery: ['Pin LiPo 2S', '2 × 803040 · 7.4 V', 'battery', [0, 24, 0]],
  bms: ['BMS 2S', 'Bảo vệ pin · 41 × 8', 'battery', [0, 24, 30]],
  switch: ['Công tắc', 'Mặt sau', 'chassis', [0, 14, -42]],
  jack: ['Giắc sạc', '8.4 V · mặt sau', 'chassis', [0, 14, -42]],
  motor: ['4 × Motor N20', '24 × 12 × 10 · 6 V', 'mecanum', [24, 0, 0]],
  wheel: ['4 × Bánh Mecanum', 'Ø48 × 25.5', 'mecanum', [62, 0, 0]],
  tray: ['Khay đáy', 'In 3D · 95 × 49', 'chassis', [0, 0, 0]],
};
/** 'motor_fl' -> 'motor' */
export const moduleKey = (mod) => mod.split('_')[0];

const wire = (test) => WIRES.filter(test).map((w) => w.id);
const nets = (...list) => wire((w) => list.includes(w.net));

// add: modules appearing in this step, flying in from `from`; wires: ids soldered in this step
// net: the other wires fade and the solder points of this net are named
// look: camera direction, distance (mm) and target height
export const STEPS = [
  {
    title: 'Đặt khay đáy', add: ['tray'], from: [0, 60, 0],
    text: 'In khay bằng PETG, mặt phẳng úp xuống bàn in. Khay có 4 yên motor và một khuyết phía trước cho cảm biến.',
    look: [[0.7, 0.8, 0.9], 250, 18],
  },
  {
    title: 'Gắn 4 motor N20', add: ['motor'], from: [0, 55, 0],
    text: 'Đặt motor vào yên, trục quay ra ngoài, siết bằng dây rút hoặc một giọt keo. Đuôi hai motor đối diện cách nhau 6 mm.',
    tip: 'Quay thử từng trục bằng tay, motor không được cạ vào yên.',
    look: [[0.6, 1, 0.8], 240, 22],
  },
  {
    title: 'Hàn dây cho motor', wires: wire((w) => w.kind === 'motor'),
    text: 'Mỗi motor hai dây 26 AWG. Hàn trước khi đặt pin vì sau đó không đưa mỏ hàn vào được. Uốn dây như hình rồi để đầu còn lại chờ.',
    tip: 'Bọc ống co nhiệt từng chân. Nên hàn thêm tụ 100 nF ngang hai cực.',
    look: [[-0.5, 1, 0.9], 200, 28],
  },
  {
    title: 'Đặt pin và BMS', add: ['battery', 'bms'], from: [0, 60, 0], wires: nets('CELL-', 'CELLM', 'CELL+'),
    text: 'Hai viên LiPo nối tiếp. Hàn lần lượt B−, BM, B+ vào BMS, rồi dán pin vào giữa hai cặp motor.',
    tip: 'Nguy hiểm khi chập pin: bọc băng cách điện mọi đầu dây chưa hàn.',
    look: [[0.5, 0.7, 1], 210, 26],
  },
  {
    title: 'Công tắc và giắc sạc', add: ['switch', 'jack'], from: [0, 20, -60], wires: wire((w) => w.net === 'VPACK' || w.from === 'jack.-'),
    text: 'P+ của BMS đi tới công tắc và cực dương giắc sạc, cực âm giắc sạc về P−. Để công tắc ở vị trí tắt.',
    look: [[-0.6, 0.8, -1], 210, 26],
  },
  {
    title: 'Bắt 4 trụ M2', add: ['standoff'], from: [0, 45, 0],
    text: 'Trụ cao 18 mm, bắt vít từ dưới khay lên.',
    look: [[0.7, 0.7, 0.9], 220, 28],
  },
  {
    title: 'Lắp tấm đỡ mạch', add: ['deck'], from: [0, 60, 0],
    text: 'Luồn các dây chờ qua khe giữa và hai mép tấm trước khi siết vít.',
    tip: 'Còn 1 mm giữa pin và tấm. Nếu pin bị cấn thì dừng lại, không ép.',
    look: [[0.7, 0.9, 0.8], 220, 34],
  },
  {
    title: 'Dán 6 mạch lên tấm', add: ['drvR', 'drvL', 'buck', 'amp', 's3zero', 'xiao'], from: [0, 55, 0],
    text: 'Không hàn chân cắm vào mạch nào. Dán bằng băng xốp 1.5 mm, hai cổng USB-C quay ra sau.',
    look: [[0.5, 1, 0.7], 210, 38],
  },
  {
    title: 'Nguồn pin tới các mạch', wires: nets('VBAT'),
    text: 'Dây đỏ 22 AWG từ công tắc tới IN+ của MP1584EN rồi sang VCC của hai DRV8833.',
    look: [[-0.6, 1, -0.3], 190, 38],
  },
  {
    title: 'Đi dây mát GND', net: 'GND', wires: wire((w) => w.net === 'GND' && w.kind !== 'signal' && w.from !== 'jack.-'),
    text: 'Khung nhựa không dẫn điện nên mát đi hoàn toàn bằng dây đen. Từ P− của BMS tới IN− của MP1584EN, sang hai DRV8833. Từ OUT− tách hai nhánh: một tới XIAO rồi ESP32-S3-Zero, một tới ampli.',
    tip: 'Không lấy mát ở B− của pin. Đo thông mạch từ P− tới chân GND của từng mạch trước khi bật nguồn.',
    look: [[-0.5, 1, 0.7], 190, 36],
  },
  {
    title: 'Chỉnh điện áp 5.3 V', focus: ['buck'],
    text: 'Bật công tắc, đo tại OUT+ của MP1584EN và vặn biến trở tới 5.3 V. Sau diode SS34 còn khoảng 5 V. Tắt công tắc rồi mới làm tiếp.',
    tip: 'Bỏ qua bước này có thể làm cháy cả hai ESP32.',
    look: [[-0.6, 1, 0.8], 130, 38],
  },
  {
    title: 'Dây 5 V và 3.3 V', wires: wire((w) => w.net === '5V' || ['s3zero.3V3', 'drvR.EEP'].includes(w.from) && w.to.endsWith('.EEP')),
    text: 'Cấp 5 V cho hai ESP32 và ampli. Nối 3.3 V từ ESP32-S3-Zero vào chân EEP để bật hai DRV8833.',
    look: [[0.3, 1, 0.6], 190, 38],
  },
  {
    title: 'Dây tín hiệu lái', wires: [...wire((w) => /_IN\d$/.test(w.net)), ...nets('UART_A', 'UART_B')],
    text: 'Tám dây 30 AWG từ ESP32-S3-Zero tới IN1–IN4 của hai DRV8833, và hai dây UART nối chéo sang XIAO.',
    tip: 'Nạp chương trình lái và thử 4 motor ngay lúc này, khi vỏ còn mở.',
    look: [[-0.5, 1, -0.6], 180, 38],
  },
  {
    title: 'Màn hình, cảm biến, mic, loa', add: ['lcd', 'tof', 'mic', 'speaker', 'antenna'], from: [0, 45, 25],
    text: 'Dán các món này vào mặt trong của vỏ, hình đang ẩn vỏ để dễ nhìn. Mic đúng lỗ nhỏ trên nóc, loa đúng cụm lỗ giữa nóc.',
    look: [[0.7, 0.6, 1], 240, 38],
  },
  {
    title: 'Mát cho mic, màn hình, cảm biến', net: 'GND', wires: wire((w) => w.net === 'GND' && w.kind === 'signal'),
    text: 'Mát đi tiếp từ ampli lên mic rồi sang màn hình, và từ ESP32-S3-Zero tới cảm biến. Hai cầu dây ngắn: L/R với GND trên mic, CS với GND trên màn hình.',
    tip: 'Dây 30 AWG, cắt dư 60 mm để mở được vỏ. Không nối chân loa xuống GND.',
    look: [[0.9, 0.7, -0.6], 200, 40],
  },
  {
    title: 'Dây màn hình, cảm biến và âm thanh',
    wires: wire((w) => w.kind === 'signal' && w.net !== 'GND' && !/_IN\d$|^UART|^CELL/.test(w.net) && !w.to.endsWith('.EEP')),
    text: 'Dây 30 AWG. Cắt dư 60 mm cho các dây đi lên vỏ để mở vỏ ra không bị giật dây. Cắm ăng-ten vào XIAO.',
    tip: 'Thử mic, loa, màn hình và cảm biến trước khi đóng vỏ.',
    look: [[0.9, 0.8, 0.5], 210, 40],
  },
  {
    title: 'Chụp vỏ', add: ['shell'], from: [0, 80, 0],
    text: 'Gấp phần dây dư vào khoang trống trên các mạch, rồi chụp vỏ thẳng từ trên xuống. Khe hai bên vỏ ôm lấy trục motor.',
    look: [[0.7, 0.6, 1], 270, 34],
  },
  {
    title: 'Lắp 4 bánh Mecanum', add: ['wheel'], from: [70, 0, 0],
    text: 'Nhìn từ trên xuống, các con lăn của 4 bánh phải tạo thành hình chữ X. Siết ốc khớp nối và kiểm tra khe 2.5 mm với vỏ.',
    tip: 'Lắp sai chiều một bánh thì xe không đi ngang được.',
    look: [[0.9, 0.9, 0.9], 300, 28],
  },
];

const IN_SHELL = new Set(['lcd', 'tof', 'mic', 'spk']);
/** Length to cut: routed length + stripping and slack; wires up to the shell get 60 mm to open it. */
export function cutLength(w, routed) {
  if (w.net === 'ANT') return null; // comes with the board
  const [a, b] = [w.from, w.to].map((r) => IN_SHELL.has(r.split('.')[0]));
  return Math.ceil((routed + (a !== b ? 60 : 15)) / 5) * 5;
}

/** docs/danh_sach_day.md */
export function wireTable(routes) {
  const o = ['# Danh sách dây (robot Ø48)', '', 'File sinh tự động từ `src/wiring.js` bằng lệnh `npm run schematic`, đừng sửa tay. Chiều dài là chiều dài cắt, đã cộng phần tuốt vỏ; dây đi lên vỏ cộng thêm 60 mm để mở vỏ.', ''];
  for (const [id, name] of Object.entries(GROUPS)) {
    o.push(`## ${name}`, '', '| # | Từ | Đến | Mạch | Cỡ | Cắt (mm) |', '|---|---|---|---|---|---|');
    for (const w of WIRES.filter((x) => NETS[x.net][2] === id)) {
      o.push(`| ${w.id} | ${pinName(w.from)} | ${pinName(w.to)} | ${NETS[w.net][0]} | ${w.net === 'ANT' ? '-' : `${KINDS[w.kind].awg} AWG`} | ${cutLength(w, routes[w.id - 1].len) ?? 'kèm theo'} |`);
    }
    o.push('');
  }
  return o.join('\n');
}
