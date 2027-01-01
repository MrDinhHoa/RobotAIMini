// Coordinates in millimetres. +Z faces forward, +Y points up.
// Sizes include estimated component and connector envelopes.
export const PRO_SIZE = [140, 78, 114];
// The tilted face clears the upper deck at its front corners.
export const PRO_SHELL = {
  bodyW: 86.6, len: PRO_SIZE[2] - 1.4, roofY: PRO_SIZE[1], groundClearance: 12,
  wallThickness: 2, wb: PRO_SIZE[2] / 2 - 24, wheelR: 24, sensorY: 49, tolerance: 0.35, tilt: Math.PI / 30,
};
export const PRO_FACE = { camera: 67, lcd: 49, 'tof-front': 29 };
function faceCenter(id, depth) {
  const { tilt, len, groundClearance, wallThickness } = PRO_SHELL;
  const y = PRO_FACE[id];
  const setback = wallThickness + depth / 2 + 0.25;
  return [0, y, len / 2 - (y - groundClearance) * Math.tan(tilt) - setback / Math.cos(tilt)];
}
export const MOUNT_X = 36;
export const MOUNT_Z = 43;
export const DECK_LEVELS = [14, 38, 59];
export const PRO_STAGES = [
  ['Truyền động và pin', 'Gá bốn motor, kiểm tra chiều bánh và đặt pin thấp ở giữa. Chừa đường cho dây encoder.'],
  ['Điều khiển và nguồn', 'Gắn DevKit, mạch đọc encoder và các bộ nguồn. Kiểm tra dòng khởi động trước khi nối pin.'],
  ['AI và cảm biến', 'Gắn màn hình, camera, loa và cảm biến. Thử góc nhìn rồi mới lắp vỏ.'],
];
const part = (id, name, tier, size, position, color) => ({ id, name, tier, size, position, color });
const green = 0x237468;
const blue = 0x295a91;
export const PRO_PARTS = [
  part('battery', 'Pin LiPo 2S có bảo vệ', 0, [34, 17, 43], [0, 24, 0], 0x397cc0),
  ...[-1, 1].flatMap(x => [-1, 1].flatMap(z => [
    part(`motor-${x}-${z}`, 'N20 6 V · encoder A/B', 0, [36, 13, 13], [23 * x, 24, PRO_SHELL.wb * z], 0x9faab6),
    part(`edge-${x}-${z}`, 'QRE1113 · phát hiện mép sàn', 0, [15, 6, 10], [30 * x, 9.5, PRO_SHELL.wb * z], green),
  ])),
  part('driver-left', 'DRV8833 · hai motor trái', 0, [16, 6, 19], [-29, 18.5, 0], blue),
  part('driver-right', 'DRV8833 · hai motor phải', 0, [16, 6, 19], [29, 18.5, 0], blue),
  part('devkit', 'ESP32-S3 DevKitC-1 N16R8', 1, [63, 13, 27], [0, 46, -27], green),
  part('rp2040', 'RP2040-Zero · encoder và cảm biến gầm', 1, [24, 7, 19], [-22, 43, 0], 0x663a8d),
  part('mux', 'TCA9548A · chia kênh I²C', 1, [30, 6, 20], [17, 42.5, 0], blue),
  part('motor-power', 'Buck-boost 6 V cho motor', 1, [38, 13, 24], [-18, 46, 26], blue),
  part('logic-power', 'Nguồn 5 V cho điện tử', 1, [22, 9, 17], [16, 44, 26], green),
  part('current', 'INA226 · áp và dòng pin', 2, [24, 8, 14], [19, 64.5, 6], green),
  part('fuse', 'Cầu chì DC', 2, [14, 7, 10], [-24, 64, 29], 0x9a4f28),
  part('ai', 'XIAO ESP32S3 Sense · micro PDM', 2, [22, 12, 20], [0, 66.5, 27], green),
  part('camera', 'Camera Sense', 2, [10, 7, 4], faceCenter('camera', 4), 0x1a222a),
  part('lcd', 'LCD IPS ST7789 · 1,47 inch', 2, [38.5, 22, 3], faceCenter('lcd', 3), 0x102948),
  part('speaker', 'Loa 2030 · 8 Ω', 2, [30, 5.5, 20], [18, 63.25, -20], 0x302f36),
  part('amp', 'MAX98357A · I²S', 2, [19, 6, 18], [-23, 63.5, -20], blue),
  part('imu', 'MPU6050 · nghiêng và rung', 2, [21, 5, 16], [-24, 63, 7], blue),
  part('touch', 'TTP223 · chạm trên nóc', 2, [15, 3, 11], [0, 74.2, -36], green),
  part('tof-front', 'VL53L0X · trước', 2, [25, 12, 3], faceCenter('tof-front', 3), blue),
  part('tof-rear', 'VL53L0X · sau', 2, [25, 12, 3], [0, PRO_SHELL.sensorY, -PRO_SHELL.len / 2 + 4], blue),
  part('tof-left', 'VL53L0X · trái', 2, [3, 12, 25], [-39.55, PRO_SHELL.sensorY, 0], blue),
  part('tof-right', 'VL53L0X · phải', 2, [3, 12, 25], [39.55, PRO_SHELL.sensorY, 0], blue),
];
export const PRO_BUSES = [
  ['devkit', 'ai', 'UART', 0xffc34a],
  ['devkit', 'rp2040', 'I²C', 0x66e8e0],
  ['devkit', 'mux', 'I²C', 0x66e8e0],
  ...['front', 'rear', 'left', 'right'].map(side => ['mux', 'tof-' + side, 'I²C', 0x66e8e0]),
  ['devkit', 'imu', 'I²C', 0x66e8e0],
  ['devkit', 'current', 'I²C', 0x66e8e0],
  ['ai', 'amp', 'I²S', 0xdd9dff],
  ['ai', 'lcd', 'SPI', 0xdd9dff],
  ['ai', 'camera', 'Cáp camera', 0xdd9dff],
  ['devkit', 'driver-left', 'PWM', 0xffc34a],
  ['devkit', 'driver-right', 'PWM', 0xffc34a],
  ...PRO_PARTS.filter(p => /^(motor|edge)--?1-/.test(p.id) || p.id === 'touch')
    .map(p => ['rp2040', p.id, 'GPIO', 0xffc34a]),
];
export function envelopeOverlaps(a, b, clearance = 0) {
  return a.position.every((value, axis) =>
    Math.abs(value - b.position[axis]) < (a.size[axis] + b.size[axis]) / 2 + clearance);
}

export const proParts = new Map(PRO_PARTS.map(p => [p.id, p]));
export const proLinks = [
  ...PRO_BUSES,
  ['amp', 'speaker', 'SPK ±', 0x9a47ba],
  ...PRO_PARTS.filter(p => p.id.startsWith('motor-')).map(p =>
    [p.position[0] < 0 ? 'driver-left' : 'driver-right', p.id, 'Motor ±', 0xda7122]),
  ...[
    ['battery', 'fuse', '2S'], ['fuse', 'current', '2S'],
    ['current', 'motor-power', '2S'], ['current', 'logic-power', '2S'],
    ['motor-power', 'driver-left', '6 V'], ['motor-power', 'driver-right', '6 V'],
    ...['devkit', 'rp2040', 'ai', 'amp'].map(id => ['logic-power', id, '5 V']),
  ].map(([a,b,label]) => [a,b,label,0xde3841]),
];
