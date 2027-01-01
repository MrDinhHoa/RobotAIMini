import { SHEET } from './schematic.js';
import { ART, drawPart } from './partArt.js';

// Logical terminals. Identical rail names denote a shared net, not a daisy chain.
export const terminals = {
  battery: 'LiPo 2S + BMS', fuse: 'Cầu chì', sw: 'Công tắc', current: 'INA226',
  'motor-power': 'Buck-boost 6 V', 'logic-power': 'Buck 5 V',
  devkit: 'DevKitC-1 S3', rp2040: 'RP2040-Zero', ai: 'XIAO S3 Sense',
  'driver-left': 'DRV8833 trái', 'driver-right': 'DRV8833 phải',
  mux: 'TCA9548A', imu: 'MPU6050', touch: 'TTP223',
  lcd: 'LCD ST7789', amp: 'MAX98357A', speaker: 'Loa 8 Ω', camera: 'Camera + mic',
};
const art = { sw:'sw', lcd:'lcd', amp:'amp', speaker:'spk', ai:'xiao', 'driver-left':'drvL', 'driver-right':'drvR' };
const colors = { AI3:'#9c6206', GND:'#263442', '2S':'#c52934', '6V':'#cf470a', '5V':'#b71b65', '3V3':'#b8790c',
  SDA:'#087762', SCL:'#1d56b2', PWM:'#a2450e', SPI:'#066489', I2S:'#772ba5', UART:'#b02877', GPIO:'#215dad' };
export const connections = [];
const panels = [
  ['Nguồn và bảo vệ','Bộ pin có BMS · đo dòng qua shunt trước hai nhánh nguồn'],
  ['Điều khiển bốn bánh','Mỗi DRV8833 lái hai motor · xác nhận chân nSLEEP của module'],
  ['Encoder và cảm biến gầm','RP2040 đọc tín hiệu 3,3 V · xác nhận mức logic của encoder'],
  ['Cảm biến I²C','Bus chính dùng chung SDA và SCL · chọn một kênh TCA mỗi lần'],
  ['XIAO Sense và giao tiếp','Camera và mic PDM trên bo Sense · kiểm tra BLK theo bản LCD'],
  ['Phân phối nguồn và mát','Các nhãn trùng tên cùng một mạng · kiểm tra dòng tải từng nhánh'],
].map(([title, note]) => ({title,note,groups:[]}));

function group(panel, a, b, pairs) {
  const ids = pairs.map(([pin, target, label, net = label]) => {
    const id = connections.length;
    const color = colors[net] || colors[net.slice(0,3)] || colors.GPIO;
    const source = panel === 5 && net === 'GND' ? 'GND' : a;
    connections.push({a:source,b,pin,target,label,net,color,id});
    return id;
  });
  panels[panel].groups.push({a,b,ids});
}

group(0,'battery','fuse',[['P+','IN','2S','2S']]);
group(0,'fuse','sw',[['OUT','1','2S sau cầu chì','2S']]);
group(0,'sw','current',[['2','IN+','Đo dòng','2S']]);
for (const id of ['motor-power','logic-power']) {
  group(0,'current',id,[['IN−','IN+','2S qua shunt','2S']]);
}
group(0,'motor-power','6V',[['OUT+','+','6 V','6V'],['OUT−','GND','GND']]);
group(0,'logic-power','5V',[['OUT+','+','5 V','5V'],['OUT−','GND','GND']]);
group(0,'devkit','3V3',[['3V3','+','3,3 V','3V3']]);

const corners = ['trước trái','sau trái','trước phải','sau phải'];
const signalPair = (from,to,label,net) => [0,1].map(i => [from[i],to[i],label[i],net]);
for (const [i,side] of ['left','right'].entries()) {
  group(1,'devkit','driver-'+side,Array.from({length:4},(_,j) =>
    ['IO'+(4+4*i+j),'IN'+(j+1),'PWM '+(4*i+j+1),'PWM']));
}
corners.forEach((corner,i) => {
  const suffix = (i<2 ? '-1' : '1')+'-'+(i%2 ? '-1' : '1');
  const motor = 'motor-'+suffix;
  const edge = 'edge-'+suffix;
  terminals[motor] = 'N20 '+corner;
  terminals[edge] = 'QRE '+corner;
  const driver = i<2 ? 'driver-left' : 'driver-right';
  const first = 1+2*(i%2);
  group(1,driver,motor,signalPair(['OUT'+first,'OUT'+(first+1)],['M1','M2'],['Motor A','Motor B'],'PWM'));
  group(2,'rp2040',motor,signalPair(['GP'+2*i,'GP'+(2*i+1)],['A','B'],['Encoder A','Encoder B'],'GPIO'));
  group(2,'rp2040',edge,[['GP'+(8+i),'DO','Mép sàn','GPIO']]);
});
group(2,'rp2040','touch',[['GP12','OUT','Chạm','GPIO']]);
const bus = (pins,channel='') => ['SDA','SCL'].map((net,i) => [pins[i],net,net+channel,net+channel]);
for (const id of ['rp2040','mux','imu','current']) {
  const pins = bus(['IO12','IO13']);
  if (id==='rp2040') {
    pins[0][1]='GP14';
    pins[1][1]='GP15';
  }
  group(3,'devkit',id,pins);
}
['front','rear','left','right'].forEach((side,i) => {
  const id = 'tof-'+side;
  terminals[id] = 'ToF '+['trước','sau','trái','phải'][i];
  art[id]='tof';
  group(3,'mux',id,bus(['SD'+i,'SC'+i],String(i)));
});
group(4,'devkit','ai',signalPair(['IO17 TX','IO18 RX'],['D7 RX','D6 TX'],['TX → RX','RX ← TX'],'UART'));
group(4,'ai','lcd',[
  ['D4','SDA','MOSI','SPI'],['D5','SCL','SCK','SPI'],['D2','DC','D/C','SPI'],
  ['D3','CS','CS','SPI'],['D1','RES','RESET','SPI'],
]);
group(4,'ai','amp',[['D8','LRC','WS','I2S'],['D9','BCLK','BCLK','I2S'],['D10','DIN','DATA','I2S']]);
group(4,'amp','speaker',signalPair(['SPK+','SPK−'],['+','−'],['Loa +','Loa −'],'I2S'));
group(4,'ai','camera',[['B2B','B2B','Bo Sense','GPIO']]);

Object.assign(terminals,{'6V':'Motor 6 V','5V':'Logic 5 V','3V3':'DevKit 3V3','AI3':'XIAO 3V3', GND:'Mát chung'});
group(0,'battery','GND',[['P−','GND','GND']]);
group(0,'ai','AI3',[['3V3','+','3,3 V AI','AI3']]);
for (const id of ['motor-power','logic-power']) group(0,'GND',id,[['GND','IN−','GND']]);
const feeds = {
  '6V': ['driver-left','driver-right'],
  '5V': ['devkit','rp2040','ai','amp'],
  AI3:['lcd'],
  '3V3':['imu','mux','current','touch', ...Object.keys(terminals).filter(id => /^(tof-|edge-|motor--?1-)/.test(id))],
};
const supplyPins = {devkit:'5V',rp2040:'5V',ai:'5V',amp:'VIN',current:'VCC',imu:'VCC',mux:'VCC'};
for (const [rail,ids] of Object.entries(feeds)) {
  for (const id of ids) {
    const pin = supplyPins[id] || (rail==='6V' ? 'VM' : id.startsWith('tof-') ? 'VIN' : id.startsWith('motor-') ? 'V enc' : 'VCC');
    group(5,rail,id,[['+',pin,rail,rail],['GND',id.startsWith('motor-') ? 'G enc' : 'GND','GND']]);
  }
}

function drawing(id,x,y,height) {
  const key = art[id];
  if (!key) return '';
  const {w,h} = ART[key];
  return drawPart(key,x,y,Math.min(76/w,(height-16)/h));
}
function block(id,x,y,h,right) {
  const labelX = right ? 186 : 151;
  const image = drawing(id,right ? 302 : 42,h/2,h);
  return `<g data-device="${id}" transform="translate(${x} ${y})">
    <rect width="344" height="${h}" rx="12" fill="#edf3f7" stroke="#a5b8c8" stroke-width="2"/>
    ${image}<text x="${image ? labelX : right ? 209 : 130}" y="${h/2+8}" font-size="${image ? 18 : 21}" text-anchor="middle" font-weight="bold">${terminals[id]}</text></g>`;
}
function wire(id,y) {
  const {pin,target,label,color} = connections[id];
  return `<g data-wire="${id}" transform="translate(0 ${y})">
    <rect x="250" y="-20" width="550" height="40" fill="transparent"/>
    <path d="M344 0H704" stroke="${color}" stroke-width="5"/>
    <circle cx="344" r="6" fill="${color}"/><circle cx="704" r="6" fill="${color}"/>
    <rect x="425" y="-16" width="198" height="32" rx="9" fill="white"/>
    <text x="524" y="8" text-anchor="middle" fill="${color}">${label}</text>
    <text x="332" y="8" text-anchor="end">${pin}</text><text x="716" y="8">${target}</text></g>`;
}

function powerRows(groups) {
  return groups.map(({b,ids},i) => {
    const x = i<12 ? 0 : 530;
    const y = 91+(i%12)*76;
    return `<g transform="translate(${x} ${y})">
      <g data-device="${b}"><rect x="234" width="284" height="70" rx="8" stroke="#a5b8c8" fill="#edf3f7"/>
      <text x="406" y="42" text-anchor="middle" font-size="21" font-weight="bold">${terminals[b]}</text></g>
      ${ids.map((id,j) => {
        const {color,label,target} = connections[id];
        return `<g data-wire="${id}" transform="translate(0 ${18+j*34})">
          <rect width="316" y="-17" height="34" fill="transparent"/>
          <text x="5" y="8" fill="${color}">${label}</text><path stroke="${color}" stroke-width="5" d="M82 0H234"/>
          <circle cx="234" r="6" fill="${color}"/><text x="244" y="8">${target}</text></g>`;
      }).join('')}</g>`;
  }).join('');
}

export function proDiagram() {
  const sections = panels.map(({title,note,groups},index) => {
    const x = 48+(index%3)*1100;
    const y = 155+Math.floor(index/3)*1060;
    const space = 910/groups.reduce((sum,g) => sum+Math.max(1.5,g.ids.length),0);
    let top = 90;
    const body = index===5 ? powerRows(groups) : groups.map(({a,b,ids}) => {
      const height = Math.max(1.5,ids.length)*space;
      const row = block(a,0,top,height-9,false)+block(b,704,top,height-9,true)
        +ids.map((id,i) => wire(id,top+(i+0.5)*(height-9)/ids.length)).join('');
      top += height;
      return row;
    }).join('');
    return `<g transform="translate(${x} ${y})">
      <rect width="1048" height="72" rx="10" fill="#15394d"/>
      <text x="20" y="48" font-weight="bold" font-size="33" fill="white">${title}</text>
      ${body}<text x="0" y="1027" font-size="22">${note}</text></g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 ${SHEET.w} ${SHEET.h}" font-family="Arial,sans-serif" font-size="22" fill="#183449">
    <style>[data-wire],[data-device]{cursor:pointer}.selected [data-wire]:not(.pick){opacity:.21}.pick path{stroke-width:9}.pick rect:first-child{fill:#ffe1a6}.pick text{font-weight:bold}</style>
    <rect width="100%" height="100%" fill="white"/>
    <text x="48" y="70" font-weight="bold" font-size="49">MINI PRO · Sơ đồ nguyên lý dự kiến</text>
    <text x="48" y="119" font-size="26">IO = GPIO DevKit   ·   GP = RP2040   ·   D = XIAO   ·   3V3 = DevKit   ·   AI3 = XIAO   ·   ToF = VL53L0X   ·   QRE = QRE1113</text>
    ${sections.join('')}
    <text x="48" y="2325" font-size="25">A3  /  Đối chiếu tên chân trên module thực trước khi cấp điện. Kiểm tra tải 3,3 V, chân BLK, nSLEEP và nguồn USB. Ký hiệu bo chỉ minh họa.</text>
  </svg>`;
}
