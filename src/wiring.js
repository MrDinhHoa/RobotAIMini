/**
 * wiring.js — the one netlist behind the schematic, the 3D harness and the cut list (Ø48 robot).
 * Each wire is a real piece of cable from solder point to solder point: [from, to, net, kind].
 */
export const KINDS = {
  power: { name: 'Nguồn pin', awg: 22, od: 1.7 },
  rail: { name: 'Nguồn 5 V / 3.3 V', awg: 26, od: 1.3 },
  motor: { name: 'Motor', awg: 26, od: 1.3 },
  signal: { name: 'Tín hiệu', awg: 30, od: 0.8 },
};

// net: [label, colour, group shown in the filter]
export const NETS = {
  'CELL-': ['Cực âm pin', '#475569', 'power'],
  CELLM: ['Điểm giữa 2 pin', '#fb923c', 'power'],
  'CELL+': ['Cực dương pin', '#f87171', 'power'],
  VPACK: ['8.4 V sau BMS', '#ef4444', 'power'],
  VBAT: ['8.4 V sau công tắc', '#dc2626', 'power'],
  GND: ['GND (mát chung)', '#1e293b', 'gnd'],
  '5V': ['5 V', '#f59e0b', 'rail'],
  '3V3_AI': ['3.3 V từ XIAO', '#f472b6', 'rail'],
  '3V3_DRV': ['3.3 V từ S3-Zero', '#e879f9', 'rail'],
  ...Object.fromEntries(['R_IN1', 'R_IN2', 'R_IN3', 'R_IN4', 'L_IN1', 'L_IN2', 'L_IN3', 'L_IN4'].map((n, i) =>
    [n, [`PWM ${n.replace('_', ' ')}`, ['#22c55e', '#4ade80', '#16a34a', '#86efac', '#14b8a6', '#2dd4bf', '#0d9488', '#5eead4'][i], 'pwm']])),
  ...Object.fromEntries(['FR', 'RR', 'FL', 'RL'].flatMap((m, i) => [
    [`${m}_A`, [`Motor ${m} dây 1`, ['#facc15', '#eab308', '#fde047', '#ca8a04'][i], 'motor']],
    [`${m}_B`, [`Motor ${m} dây 2`, '#a8a29e', 'motor']],
  ])),
  TOF_SDA: ['I2C SDA (cảm biến)', '#38bdf8', 'signal'],
  TOF_SCL: ['I2C SCL (cảm biến)', '#0ea5e9', 'signal'],
  UART_A: ['UART: S3-Zero → XIAO', '#a3e635', 'signal'],
  UART_B: ['UART: XIAO → S3-Zero', '#84cc16', 'signal'],
  LCD_SDA: ['SPI SDA (màn hình)', '#60a5fa', 'signal'],
  LCD_SCL: ['SPI SCL (màn hình)', '#3b82f6', 'signal'],
  LCD_DC: ['SPI DC (màn hình)', '#93c5fd', 'signal'],
  MIC_WS: ['Mic WS', '#c084fc', 'audio'],
  MIC_SCK: ['Mic SCK', '#a855f7', 'audio'],
  MIC_SD: ['Mic SD', '#d8b4fe', 'audio'],
  SPK_DIN: ['Ampli DIN', '#818cf8', 'audio'],
  SPK_BCLK: ['Ampli BCLK', '#6366f1', 'audio'],
  SPK_LRC: ['Ampli LRC', '#a5b4fc', 'audio'],
  'SPK+': ['Loa +', '#fda4af', 'audio'],
  'SPK-': ['Loa −', '#cbd5e1', 'audio'],
  ANT: ['Dây ăng-ten (kèm theo XIAO)', '#94a3b8', 'signal'],
};
export const GROUPS = { power: 'Nguồn pin', gnd: 'Mát GND', rail: '5 V / 3.3 V', motor: 'Motor', pwm: 'Lái motor (PWM)', signal: 'SPI / I2C / UART', audio: 'Âm thanh' };

export const WIRES = [
  // Battery side
  ['bat.B-', 'bms.B-', 'CELL-', 'power'],
  ['bat.BM', 'bms.BM', 'CELLM', 'signal'],
  ['bat.B+', 'bms.B+', 'CELL+', 'power'],
  ['bms.P+', 'sw.1', 'VPACK', 'power'],
  ['jack.+', 'bms.P+', 'VPACK', 'power'],
  ['jack.-', 'bms.P-', 'GND', 'power'],
  ['sw.2', 'buck.IN+', 'VBAT', 'power'],
  ['buck.IN+', 'drvR.VCC', 'VBAT', 'power'],
  ['drvR.VCC', 'drvL.VCC', 'VBAT', 'power'],
  ['bms.P-', 'buck.IN-', 'GND', 'power'],
  ['buck.IN-', 'drvR.GND', 'GND', 'power'],
  ['drvR.GND', 'drvL.GND', 'GND', 'power'],
  // 5 V
  ['buck.5V', 'xiao.5V', '5V', 'rail'],
  ['xiao.5V', 's3zero.5V', '5V', 'rail'],
  ['buck.5V', 'amp.VIN', '5V', 'rail'],
  ['buck.OUT-', 'xiao.GND', 'GND', 'rail'],
  ['xiao.GND', 's3zero.GND', 'GND', 'rail'],
  ['buck.OUT-', 'amp.GND', 'GND', 'rail'],
  // 3.3 V
  ['xiao.3V3', 'lcd.VCC', '3V3_AI', 'signal'],
  ['lcd.VCC', 'mic.VDD', '3V3_AI', 'signal'],
  ['lcd.VCC', 'lcd.RES', '3V3_AI', 'signal'], // the driver is reset by software
  ['lcd.VCC', 'lcd.BLK', '3V3_AI', 'signal'],
  ['amp.GND', 'mic.GND', 'GND', 'signal'],
  ['mic.L/R', 'mic.GND', 'GND', 'signal'],
  ['mic.GND', 'lcd.GND', 'GND', 'signal'],
  ['lcd.CS', 'lcd.GND', 'GND', 'signal'], // only device on this bus
  ['s3zero.3V3', 'tof.VIN', '3V3_DRV', 'signal'],
  ['s3zero.GND', 'tof.GND', 'GND', 'signal'],
  ['s3zero.3V3', 'drvR.EEP', '3V3_DRV', 'signal'],
  ['drvR.EEP', 'drvL.EEP', '3V3_DRV', 'signal'],
  // Motor control: two PWM pins per motor
  ['s3zero.GP1', 'drvR.IN1', 'R_IN1', 'signal'],
  ['s3zero.GP2', 'drvR.IN2', 'R_IN2', 'signal'],
  ['s3zero.GP4', 'drvR.IN3', 'R_IN3', 'signal'],
  ['s3zero.GP5', 'drvR.IN4', 'R_IN4', 'signal'],
  ['s3zero.GP7', 'drvL.IN1', 'L_IN1', 'signal'],
  ['s3zero.GP8', 'drvL.IN2', 'L_IN2', 'signal'],
  ['s3zero.GP9', 'drvL.IN3', 'L_IN3', 'signal'],
  ['s3zero.GP10', 'drvL.IN4', 'L_IN4', 'signal'],
  ['drvR.OUT1', 'mFR.M1', 'FR_A', 'motor'],
  ['drvR.OUT2', 'mFR.M2', 'FR_B', 'motor'],
  ['drvR.OUT3', 'mRR.M1', 'RR_A', 'motor'],
  ['drvR.OUT4', 'mRR.M2', 'RR_B', 'motor'],
  ['drvL.OUT1', 'mFL.M1', 'FL_A', 'motor'],
  ['drvL.OUT2', 'mFL.M2', 'FL_B', 'motor'],
  ['drvL.OUT3', 'mRL.M1', 'RL_A', 'motor'],
  ['drvL.OUT4', 'mRL.M2', 'RL_B', 'motor'],
  // Data
  ['s3zero.GP6', 'tof.SDA', 'TOF_SDA', 'signal'],
  ['s3zero.GP11', 'tof.SCL', 'TOF_SCL', 'signal'],
  ['s3zero.GP12', 'xiao.D7', 'UART_A', 'signal'],
  ['xiao.D6', 's3zero.GP13', 'UART_B', 'signal'],
  ['xiao.D4', 'lcd.SDA', 'LCD_SDA', 'signal'],
  ['xiao.D5', 'lcd.SCL', 'LCD_SCL', 'signal'],
  ['xiao.D2', 'lcd.DC', 'LCD_DC', 'signal'],
  ['xiao.D0', 'mic.WS', 'MIC_WS', 'signal'],
  ['xiao.D1', 'mic.SCK', 'MIC_SCK', 'signal'],
  ['xiao.D3', 'mic.SD', 'MIC_SD', 'signal'],
  ['xiao.D10', 'amp.DIN', 'SPK_DIN', 'signal'],
  ['xiao.D9', 'amp.BCLK', 'SPK_BCLK', 'signal'],
  ['xiao.D8', 'amp.LRC', 'SPK_LRC', 'signal'],
  ['amp.SPK+', 'spk.+', 'SPK+', 'signal'],
  ['amp.SPK-', 'spk.-', 'SPK-', 'signal'],
  ['xiao.ANT', 'ant.1', 'ANT', 'signal'],
].map(([from, to, net, kind], i) => ({ id: i + 1, from, to, net, kind }));

export const PARTS = {
  bat: 'Pin LiPo 2S (2 × 803040)',
  bms: 'BMS 2S 8.4 V',
  sw: 'Công tắc',
  jack: 'Giắc sạc 8.4 V',
  buck: 'Hạ áp MP1584EN',
  drvR: 'DRV8833 phải',
  drvL: 'DRV8833 trái',
  s3zero: 'ESP32-S3-Zero',
  xiao: 'XIAO ESP32S3',
  amp: 'MAX98357A',
  spk: 'Loa 2030',
  mic: 'INMP441',
  lcd: 'LCD 1.47"',
  tof: 'VL53L0X (GY-530)',
  ant: 'Ăng-ten dán Wi-Fi / BLE',
  mFR: 'Motor trước phải',
  mFL: 'Motor trước trái',
  mRR: 'Motor sau phải',
  mRL: 'Motor sau trái',
};
// Chip GPIO behind each XIAO label
export const XIAO_GPIO = { D0: 1, D1: 2, D2: 3, D3: 4, D4: 5, D5: 6, D6: 43, D7: 44, D8: 7, D9: 8, D10: 9 };
export const pinName = (ref) => {
  const [part, ...rest] = ref.split('.');
  return `${PARTS[part]} · ${rest.join('.')}`;
};
