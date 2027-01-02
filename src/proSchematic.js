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
function group(a, b, pairs) {
  pairs.forEach(([pin, target, label, net = label]) => {
    const id = connections.length;
    const color = colors[net] || colors[net.slice(0,3)] || colors.GPIO;
    const source = pin === 'GND' ? 'GND' : a;
    connections.push({a:source,b:pin==='OUT−'?'GND':b,pin,target,label,net,color,id});
  });
}

group('battery','fuse',[['P+','IN','2S','2S']]);
group('fuse','sw',[['OUT','1','2S sau cầu chì','2S']]);
group('sw','current',[['2','IN+','Đo dòng','2S']]);
for (const id of ['motor-power','logic-power']) {
  group('current',id,[['IN−','IN+','2S qua shunt','2S']]);
}
group('motor-power','6V',[['OUT+','+','6 V','6V'],['OUT−','GND','GND']]);
group('logic-power','5V',[['OUT+','+','5 V','5V'],['OUT−','GND','GND']]);
group('devkit','3V3',[['3V3','+','3,3 V','3V3']]);

const corners = ['trước trái','sau trái','trước phải','sau phải'];
const signalPair = (from,to,label,net) => [0,1].map(i => [from[i],to[i],label[i],net]);
for (const [i,side] of ['left','right'].entries()) {
  group('devkit','driver-'+side,Array.from({length:4},(_,j) =>
    ['IO'+(4+4*i+j),'IN'+(j+1),'PWM '+(4*i+j+1),'PWM']));
}
corners.forEach((corner,i) => {
  const suffix = (i<2 ? '-1' : '1')+'-'+(i%2 ? '-1' : '1');
  const motor = 'motor-'+suffix;
  const edge = 'edge-'+suffix;
  art[motor] = ['mFL','mRL','mFR','mRR'][i];
  terminals[motor] = 'N20 '+corner;
  terminals[edge] = 'QRE '+corner;
  const driver = i<2 ? 'driver-left' : 'driver-right';
  const first = 1+2*(i%2);
  group(driver,motor,signalPair(['OUT'+first,'OUT'+(first+1)],['M1','M2'],['Motor A','Motor B'],'PWM'));
  group('rp2040',motor,signalPair(['GP'+2*i,'GP'+(2*i+1)],['A','B'],['Encoder A','Encoder B'],'GPIO'));
  group('rp2040',edge,[['GP'+(8+i),'DO','Mép sàn','GPIO']]);
});
group('rp2040','touch',[['GP12','OUT','Chạm','GPIO']]);
const bus = (pins,channel='') => ['SDA','SCL'].map((net,i) => [pins[i],net,net+channel,net+channel]);
for (const id of ['rp2040','mux','imu','current']) {
  const pins = bus(['IO12','IO13']);
  if (id==='rp2040') {
    pins[0][1]='GP14';
    pins[1][1]='GP15';
  }
  group('devkit',id,pins);
}
['front','rear','left','right'].forEach((side,i) => {
  const id = 'tof-'+side;
  terminals[id] = 'ToF '+['trước','sau','trái','phải'][i];
  art[id]='tof';
  group('mux',id,bus(['SD'+i,'SC'+i],String(i)));
});
group('devkit','ai',signalPair(['IO17 TX','IO18 RX'],['D7 RX','D6 TX'],['TX → RX','RX ← TX'],'UART'));
group('ai','lcd',[
  ['D4','SDA','MOSI','SPI'],['D5','SCL','SCK','SPI'],['D2','DC','D/C','SPI'],
  ['D3','CS','CS','SPI'],['D1','RES','RESET','SPI'],
]);
group('ai','amp',[['D8','LRC','WS','I2S'],['D9','BCLK','BCLK','I2S'],['D10','DIN','DATA','I2S']]);
group('amp','speaker',signalPair(['SPK+','SPK−'],['+','−'],['Loa +','Loa −'],'I2S'));
group('ai','camera',[['B2B','B2B','Bo Sense','GPIO']]);

Object.assign(terminals,{'6V':'Motor 6 V','5V':'Logic 5 V','3V3':'DevKit 3V3','AI3':'XIAO 3V3', GND:'Mát chung'});
group('battery','GND',[['P−','GND','GND']]);
group('ai','AI3',[['3V3','+','3,3 V AI','AI3']]);
for (const id of ['motor-power','logic-power']) group('GND',id,[['GND','IN−','GND']]);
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
    group(rail,id,[['+',pin,rail,rail],['GND',id.startsWith('motor-') ? 'G enc' : 'GND','GND']]);
  }
}

// Shared coordinates for the printed sheet and interactive terminals.
const boxes = {};
const pins = {};
function box(id,x,y,w,h,note='') {
  boxes[id] = {x,y,w,h,note};
  pins[id] = {};
}
function pin(id,name,side,pos) {
  const {x,y,w,h} = boxes[id];
  pins[id][name] = {side, x:side==='L'?x:side==='R'?x+w:pos, y:side==='T'?y:side==='B'?y+h:pos};
}
function row(id,side,at,names,step) {
  names.forEach((name,i)=>pin(id,name,side,at+i*step));
}
box('battery',50,180,390,250);
box('fuse',540,180,240,250,'Bảo vệ DC');
box('sw',880,180,245,250,'Bật / tắt');
box('current',1230,180,390,250);
box('motor-power',1780,180,350,250);
box('logic-power',2310,180,350,250);
row('battery','R',285,['P+','P−'],78);
for (const id of ['fuse','sw','current']) {
  pin(id,id==='sw'?'1':id==='fuse'?'IN':'IN+','L',285);
  pin(id,id==='sw'?'2':id==='fuse'?'OUT':'IN−','R',285);
}
row('current','B',1380,['SDA','SCL'],90);
for (const id of ['motor-power','logic-power']) {
  row(id,'L',285,['IN+','IN−'],78);
  row(id,'R',285,['OUT+','OUT−'],78);
}
box('camera',420,650,350,225,'Bo mở rộng Sense');
box('lcd',345,950,425,300,'IPS 1,47″   ·   SPI');
box('amp',390,1330,380,300,'I²S   ·   Class D');
box('speaker',50,1330,240,300,'Loa 2030');
box('ai',910,650,330,980,'ESP32-S3   ·   AI');
box('devkit',1470,650,350,980,'ESP32-S3   ·   N16R8');
box('rp2040',2970,650,340,980,'Đọc encoder và gầm');
for (const c of connections.filter(c=>c.a==='ai' && !['AI3'].includes(c.b))) {
  const y = {camera:770,lcd:1015+['D4','D5','D2','D3','D1'].indexOf(c.pin)*42,amp:1420+['D8','D9','D10'].indexOf(c.pin)*60}[c.b];
  pin('ai',c.pin,'L',y);
  pin(c.b,c.target,'R',y);
}
row('amp','L',1460,['SPK+','SPK−'],60);
row('speaker','R',1460,['+','−'],60);
row('ai','R',1080,['D7 RX','D6 TX'],60);
row('devkit','L',1080,['IO17 TX','IO18 RX'],60);
row('devkit','T',1510,['IO12','IO13'],66);
row('rp2040','T',3010,['GP14','GP15'],67);
row('ai','T',1190,['3V3'],0);
pin('devkit','3V3','B',1645);
for (const [i,side] of ['left','right'].entries()) {
  const driver = 'driver-'+side;
  box(driver,1980,650+i*520,320,460,'Cầu H kép');
  for(let j=0;j<4;j++) {
    const y = 790+520*i+j*65;
    pin(driver,'IN'+(j+1),'L',y);
    pin('devkit','IO'+(4+4*i+j),'R',y);
  }
}
const motors = Object.keys(art).filter(id=>id.startsWith('motor-'));
motors.forEach((id,i)=>{
  const y = 650+260*i;
  box(id,2430,y,390,200,'6 V   ·   Encoder A/B');
  row(id,'L',y+85,['M1','M2'],50);
  row(id,'R',y+85,['A','B'],50);
  const n = 1+i%2*2;
  row(i<2?'driver-left':'driver-right','R',y+85,['OUT'+n,'OUT'+(n+1)],50);
  row('rp2040','L',y+85,['GP'+2*i,'GP'+(2*i+1)],50);
});
box('mux',50,1710,1190,170);
row('mux','R',1770,['SDA','SCL'],50);
box('imu',1310,1950,280,235);
row('imu','T',1420,['SDA','SCL'],65);
['front','rear','left','right'].forEach((side,i)=>{
  const x = 50+i*310;
  box('tof-'+side,x,1950,260,235,'VL53L0X');
  row('tof-'+side,'T',x+94,['SDA','SCL'],72);
  row('mux','B',x+94,['SD'+i,'SC'+i],72);
});
[...motors.map(id=>id.replace('motor','edge')),'touch'].forEach((id,i)=>{
  const x=1670+i*345;
  box(id,x,1950,260,235,i===4?'Cảm ứng':'QRE1113');
  pin(id,i===4?'OUT':'DO','T',x+130);
  pin('rp2040','GP'+(8+i),'B',3010+i*65);
});
for (const [rail,ids] of Object.entries(feeds)) {
  for (const id of ids) {
    const {x,y,w} = boxes[id];
    const power = connections.find(c=>c.a===rail && c.b===id);
    const ground = connections.find(c=>c.net==='GND' && c.b===id);
    const shift = id==='ai'?-50:['devkit','rp2040'].includes(id)?70:0;
    row(id,y>=1700?'B':'T',x+w/2-52+shift,[power.target,ground.target],104);
  }
}
// Mux outputs occupy the bottom edge.
row('mux','T',530,['VCC','GND'],180);
const ink='#162437';
const text = (x,y,str,size=19,color=ink,weight=500,anchor='middle') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${str}</text>`;
const rect = (x,y,w,h,fill,r=4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const dot = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const repeat = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function illustration(id,x,y,w,h) {
  const key=art[id];
  if (key) return drawPart(key,x,y,Math.min(w/ART[key].w,h/ART[key].h));
  const gold='#edbd56', silver='#bcc9d4', chip='#18202c';
  const pad=(x,y)=>dot(x,y,5,gold)+dot(x,y,2.7,chip);
  const pcb=(w,h,c)=>rect(-w/2,-h/2,w,h,c,6)+[-1,1].map(s=>repeat(Math.floor(h/15),i=>pad(s*(w/2-8),8+i*15-h/2))).join('');
  const usb=(x,y)=>rect(x-18,y,36,35,silver)+rect(x-15,y,30,6,chip);
  const ic=(x,y)=>[-1,1].map(s=>repeat(6,i=>rect(x+s*23-5,y-18+i*7,10,4,silver,0))).join('')+rect(x-21,y-22,42,44,chip)+dot(x-15,y-16,2,'#8993a2');
  const parts=repeat(6,i=>rect(-34+i*12,32,7,13,silver,1)+rect(-34+i*12,35,7,7,'#ab906c',1));
  let body;
  if(id==='battery') body=rect(-124,-76,248,152,silver,10)+rect(-124,-65,248,130,'#aab6c4')+rect(-124,-24,248,48,'#f6b43c')+text(0,8,'LiPo 2S · 7,4 V',25,ink,700)+text(0,52,'8,4 V tối đa',18);
  else if(id==='fuse') body=rect(-85,-22,170,44,'#daebee')+rect(-85,-25,40,50,silver)+rect(45,-25,40,50,silver)+'<path d="M-45 0h25l10 -10 20 20 10 -10h25" fill="none" stroke="#73542c" stroke-width="4"/>';
  else if(id==='devkit') body=pcb(154,375,'#182232')+rect(-52,-185,104,45,'#26374c')+rect(-52,-140,104,116,silver)+text(0,-85,'ESP32-S3',17,ink,700)+text(0,-56,'N16R8',13)+ic(0,52)+usb(-32,158)+usb(32,158)+[-1,1].map(s=>rect(42*s-14,109,28,28,silver)+dot(42*s,123,10,chip)).join('')+parts;
  else if(id==='rp2040') body=pcb(144,180,'#235eb3')+usb(0,-95)+ic(0,6)+parts+text(0,70,'RP2040',15,'white',700);
  else if(id==='camera') body=rect(-85,-48,170,96,chip)+rect(-76,-30,75,60,'#da8d30')+dot(-12,0,44,'#59677d')+dot(-12,0,39,'#101725')+dot(-12,0,24,'#223c62')+dot(-18,-8,8,'#a8d9ff')+rect(47,-12,24,24,silver)+dot(59,0,5,ink);
  else if(id==='touch') body=pcb(115,105,'#be3840')+dot(0,0,41,gold)+dot(0,0,37,'#b72f39')+dot(0,0,30,'#e76661');
  else if(id.startsWith('edge-')) body=pcb(134,74,'#493574')+rect(-44,-24,54,48,chip)+dot(-30,0,9,'#8598c9')+dot(-5,0,9,'#434662')+rect(22,-15,23,30,silver);
  else if(id.endsWith('-power')) body=pcb(154,140,'#174d9a')+rect(-49,-54,74,70,chip)+dot(-12,-19,30,'#354355')+text(-12,-13,'100',18,'white')+rect(32,-50,21,89,'#158cde')+dot(42,24,8,gold)+parts;
  else if(id==='current') body=pcb(150,128,'#176a57')+ic(-22,-4)+rect(13,-21,38,42,silver)+rect(13,-14,38,28,chip)+text(32,4,'R',12,'white')+parts;
  else body=pcb(id==='mux'?160:140,120,id==='mux'?'#623494':'#19489f')+ic(0,-8)+parts+[-1,1].map(s=>dot(s*44,-39,9,gold)+dot(s*44,-39,6,ink)).join('');
  const scale=Math.min(1,w/(id==='battery'?250:170),h/(id==='devkit'?395:id==='rp2040'?200:155));
  return `<g class="art" transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
}
function device(id) {
  const {x,y,w,h,note}=boxes[id];
  const cx=x+w/2;
  const low=y>=1900;
  const tall=h>700;
  const titleY=y+(low?60:id==='mux'?48:49);
  const artY=y+h/2+(note?6:20)+(low?6:0);
  const width = w-(id==='battery'?120:id==='lcd'?125:id==='speaker'?65:id.startsWith('motor-')?136:140);
  const height = h-(note?105:86);
  const pic = id==='mux' ? illustration(id,cx,y+84,170,132) :
    illustration(id,cx,artY,width,height);
  const title = id==='mux'?text(x+230,y+77,'TCA9548A',26,ink,700)+text(x+230,y+106,'Chia 4 kênh I²C',20,'#475569'):
    text(cx,titleY,terminals[id],w<285?21:24,ink,700);
  const detail = note?text(cx,y+h-(tall?55:low?34:19),note,18,'#46576a'):'';
  const role = {ai:'Hình ảnh và âm thanh',devkit:'Điều khiển chuyển động',rp2040:'Phản hồi từ bánh xe'};
  return `<g data-device="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" stroke="#263849" stroke-width="2.6" fill="#f8fafc"/>${title}${pic}${detail}
    ${tall?text(cx,y+83,role[id],19,'#526074'):''}</g>`;
}
function terminal(p,name,color) {
  const {x,y,side}=p;
  const dx=side==='L'?12:side==='R'?-12:0;
  return dot(x,y,5,color)+text(x+dx,y+(side==='T'?21:side==='B'?-9:6),name,17,ink,600,dx>0?'start':dx<0?'end':'middle');
}
const path = (d,color,width=3.5)=>`<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" fill="none"/>`;
function wire({a,b,pin:name,target,net,id,color}) {
  const p=pins[a]?.[name], q=pins[b]?.[target];
  let d, mark='';
  if (!p || !q) {
    const {x,y,side}=p||q;
    const vx=side==='L'?-1:side==='R'?1:0, vy=side==='T'?-1:side==='B'?1:0;
    const X=x+vx*46,Y=y+vy*(net==='GND' && vy<0?16:29);
    d=`M${x} ${y}L${X} ${Y}`;
    if(net==='GND') {
      mark=path(`M${X-14} ${Y}h28m-24 6h20m-16 6h12`,color,3);
      if(vy<0) mark=`<g transform="translate(0 ${2*Y}) scale(1 -1)">${mark}</g>`;
    } else {
      mark=path(`M${X-17} ${Y}h34`,color,3)+text(X,Y+(vy===1?22:-7),net,18,color,700);
    }
  } else {
    d=`M${p.x} ${p.y}`;
    if(a==='devkit' && ['SDA','SCL'].includes(net)) {
      const i=Number(net==='SCL'), lane=487+i*36;
      d+='V'+lane;
      if(b==='mux' || b==='imu') {
        const turn=(b==='mux'?1270:1340)+i*30;
        if (b==='imu') mark+=dot(turn,lane,6,color);
        d+=`H${turn}V${b==='mux'?q.y:1860-i*28}H${q.x}V${q.y}`;
      } else d+=`H${q.x}V${q.y}`;
      if(b==='current'||b==='rp2040') mark+=dot(b==='current'?q.x:p.x,lane,6,color);
    } else if (a==='rp2040' && p.side==='B') {
      d+=`V${1690+(Number(name.slice(2))-8)*44}H${q.x}V${q.y}`;
    } else if (b==='logic-power') {
      d+='H1700V131H2240V285H'+q.x;
      mark+=dot(1700,285,6,color);
    } else {
      if (p.x!==q.x && p.y!==q.y) throw new Error('Unrouted '+a+' '+b);
      d+=`L${q.x} ${q.y}`;
    }
  }
  const ends=(p?terminal(p,name,color):'')+(q?terminal(q,target,color):'');
  const width=net==='2S'||net==='GND'?5:3.5;
  return `<g data-wire="${id}">${path(d,'transparent',18)}${path(d,color,width)}${mark}${ends}</g>`;
}
export function proDiagram() {
  const legend=[['2S','Nguồn pin'],['GND','Mát chung'],['SDA','I²C · SDA'],['SCL','I²C · SCL'],['SPI','LCD · SPI'],['I2S','Loa · I²S'],['PWM','Động cơ'],['GPIO','Encoder / GPIO']];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 ${SHEET.w} ${SHEET.h}" font-family="Arial,sans-serif">
    <style>[data-wire],[data-device]{cursor:pointer}.selected [data-wire]:not(.pick){opacity:.16}.pick>path:nth-child(2){stroke-width:8}.pick>rect:first-child{fill:#fff2cb;stroke:#c3540a;stroke-width:5}.pick>text{font-weight:bold}</style>
    ${rect(0,0,SHEET.w,SHEET.h,'white')}
    ${text(50,63,'MINI PRO   /   SƠ ĐỒ NGUYÊN LÝ NỐI DÂY',43,ink,700,'start')}
    ${text(50,103,'Mecanum Ø48    ·    Pin 2S    /    Động cơ 6 V    /    Bo điều khiển 5 V    /    Tín hiệu 3,3 V',24,'#475569',500,'start')}
    ${text(3310,77,'ROBOT AI     /     A3     /     01',27,ink,700,'end')}
    ${path('M50 116H3310M50 2270H3310','#aab6c1',2)}
    ${legend.map(([net,label],i)=>{
      const x=2790+(i%2)*245,y=206+Math.floor(i/2)*60;
      return path(`M${x} ${y}h53`,colors[net],5)+text(x+67,y+7,label,21,ink,500,'start');
    }).join('')}
    ${text(2790,443,'Cùng tên nguồn là cùng một đường cấp.',20,'#46576a',500,'start')}
    ${text(50,706,'GIAO TIẾP',23,ink,700,'start')}
    ${[['UART','XIAO ↔ DevKit'],['SPI','Màn hình'],['I2S','Âm thanh'],['SDA','Bus cảm biến'],['GPIO','Bo Sense']].map(([net,label],i)=>{
      const y=760+i*61;
      return path(`M50 ${y}h51`,colors[net],5)+text(119,y+7,label,20,ink,500,'start');
    }).join('')}
    ${text(50,1090,'UART   ·   TX ↔ RX',20,colors.UART,600,'start')}
    ${text(50,1130,'SPI   ·   MOSI / SCK',20,colors.SPI,600,'start')}
    ${text(50,1170,'I²S   ·   WS / BCLK / DIN',20,colors.I2S,600,'start')}
    ${Object.keys(boxes).map(device).join('')}
    ${connections.map(wire).join('')}
    ${text(50,2310,'IO = GPIO DevKit     ·     GP = RP2040     ·     D = XIAO     ·     3V3 = nguồn DevKit     ·     AI3 = nguồn riêng của XIAO     ·     Chấm tròn đánh dấu điểm nối.',23,ink,600,'start')}
    ${text(50,2349,'Sơ đồ dự kiến. Hình minh họa không theo tỉ lệ. Kiểm tra dòng tải, chân BLK, nSLEEP, mức logic và nguồn USB trên bo thực trước khi cấp điện.',22,'#526074',500,'start')}
  </svg>`;
}
