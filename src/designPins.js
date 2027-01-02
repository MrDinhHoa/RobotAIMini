import { BOARDS, LCD, lcdPadUp } from './compactSpecs.js';
import { WIRES } from './wiring.js';
import { connections } from './proSchematic.js';

export const pinColors={power:'#cb3038',ground:'#243448',signal:'#00787a'};
const up=[0,1,0];
const join=(id,key)=>id+'.'+key;
const roles={
  GND:'Mát', 'CELL-':'Âm pin trước BMS', CELLM:'Giữa pin 2S', 'CELL+':'Dương pin trước BMS',
  VPACK:'Pin sau BMS', VBAT:'Pin sau công tắc', '2S':'Pin 2S', '5V':'5 V', '6V':'6 V',
  '3V3_AI':'3,3 V XIAO','3V3_DRV':'3,3 V Zero','3V3':'3,3 V DevKit', AI3:'3,3 V XIAO',RP3:'3,3 V RP2040'
};

function electrical(pro){
  const nets={};
  if(!pro){
    for(const {from,to,net} of WIRES)nets[from]=nets[to]=net;
  }else{
    nets['rp2040.3V3']='RP3';
    for(const c of connections){
      const ref=join(c.a,c.pin),dest=join(c.b,c.target);
      let net=c.net;
      if(c.label.startsWith('Motor')||c.label.startsWith('Loa'))net=ref;
      // Split the battery path around protection, switch and shunt.
      if(net==='2S')net=ref;
      nets[ref]=nets[dest]=net;
    }
  }
  return nets;
}

function roleOf(net,ref){
  const battery=/^(battery\.P|fuse\.OUT|sw\.2|current\.IN)/.test(net);
  if(net==='GND'||net==='CELL-')return ['ground',roles[net]];
  if(roles[net]||battery)return ['power',roles[net]||'Pin 2S'];
  if(/^(SPK[+-]|amp\.SPK)/.test(net))return ['signal','Loa vi sai'];
  if(/^([FR][RL]_|driver-.*\.OUT)/.test(net))return ['signal','Động cơ'];
  if(net==='ANT'||ref.endsWith('.B2B'))return ['signal','Đầu nối riêng'];
  return ['signal','Tín hiệu'];
}

// All references are local to each part centre. Y is height. USB faces -X
// on the Pro control boards. See docs/mini-pro.md for footprint sources.
export function pinLibrary(pro,parts,pads,miniPads){
  const info={},nets=electrical(pro);
  function add(id,key,pos,n=up,kind='Lỗ hàn',source='Ước tính'){
    const ref=join(id,key);
    const net=nets[ref]||'signal';
    const [role,label]=roleOf(net,ref);
    pads[ref]=pos;
    info[ref]={role,label,net,n,kind,source,color:pinColors[role]};
  }
  if(!pro){
    for(const [ref,p] of Object.entries(miniPads)){
      const [id,key]=ref.split('.');
      const kind=key==='ANT'||id==='ant'?'Giắc anten':id==='jack'?'Giắc sạc':
        /^(bat|spk|m[FR][RL])$/.test(id)?'Dây ra':'Lỗ hàn';
      add(id,key,pads[ref],p.n,kind,'Bố trí Mini');
    }
    return info;
  }
  const boardY=id=>1.5-parts[id].size[1]/2;
  const pitch=2.54;
  const header=['3V3',null,null,'IO4','IO5','IO6','IO7',null,null,'IO17 TX','IO18 RX','IO8',null,null,'IO9','IO10','IO11','IO12','IO13',null,'5V','GND'];
  header.forEach((pin,i)=>{
    if(pin)add('devkit',pin,[(10.5-i)*pitch,boardY('devkit'),-11.43],up,'J1 · '+(i+1),'DevKitC-1 v1.1 · thứ tự Espressif');
  });
  for(const [name,[x,z]] of Object.entries(BOARDS.xiao.pads)){
    if(name==='ANT')continue;
    const key=({D6:'D6 TX',D7:'D7 RX'})[name]||name;
    add('ai',key,[z,boardY('ai'),-x],up,'Lỗ hàn','XIAO ESP32S3 · hàng chân D0–D10');
  }
  add('ai','B2B',[0,6,0],up,'Giắc Sense');
  add('camera','B2B',[0,0,-2],[0,0,-1],'Giắc Sense');
  const rp=(name,x,z)=>add('rp2040',name,[x*pitch,boardY('rp2040'),z*pitch],up,'Lỗ hàn','RP2040-Zero · mẫu KiCad cộng đồng');
  for(let i=0;i<=8;i++)rp('GP'+i,i-4,-3);
  for(let i=9;i<=13;i++)rp('GP'+i,4,i-11);
  rp('GP14',4,3);rp('GP15',3,3);rp('5V',-4,3);rp('GND',-3,3);rp('3V3',-2,3);
  for(const [key,[x,z]] of Object.entries(BOARDS.amp.pads))
    add('amp',key.replace('-','−'),[x,boardY('amp'),z],up,key.startsWith('SPK')?'Cọc loa':'Lỗ hàn','Mẫu MAX98357A của Mini');
  for(const id of ['driver-left','driver-right']){
    for(const [key,[x,z]] of Object.entries(BOARDS.drvR.pads))
      add(id,key==='VCC'?'VM':key,[x,boardY(id),z],up,'Lỗ hàn','Mẫu DRV8833 của Mini');
  }
  LCD.pins.forEach((key,i)=>add('lcd',key,[LCD.padX,lcdPadUp(i),-1.5],[0,0,-1],'Lỗ hàn','Mẫu ST7789 của Mini'));
  function row(id,names,z,y=boardY(id),step=pitch,kind='Lỗ hàn'){
    names.forEach((name,i)=>{if(name)add(id,name,[(i-(names.length-1)/2)*step,y,z],up,kind);});
  }
  row('imu',['VCC','GND','SCL','SDA',null,null,null,null],-6);
  row('mux',['VCC','GND','SDA','SCL',null,null,null,null,'SD0','SC0','SD1','SC1'],-8);
  row('mux',['SD2','SC2','SD3','SC3',null,null,null,null,null,null,null,null],8);
  row('touch',['OUT','VCC','GND'],-4);
  row('current',['VCC','GND','SCL','SDA'],-5);
  row('current',['IN+','IN−'],4,4,5,'Cọc vít');
  row('sw',['1','2'],5,0,6,'Chân công tắc');
  row('battery',['P+','P−'],20,7,4,'Dây ra');
  row('speaker',['+','−'],9,2,4,'Dây ra');
  row('fuse',['IN','OUT'],0,3.5,11,'Cọc dây');
  for(const [id,{size:[w,h,l],virtual}] of Object.entries(parts)){
    if(virtual)add(id,id==='GND'?'GND':'+',[0,0,0],up,'Nút phân phối','Điểm logic');
    if(id.endsWith('-power')){
      ['IN+','IN−','OUT+','OUT−'].forEach((key,i)=>add(id,key,[(i<2?-1:1)*(w/2-1.5),boardY(id),(i%2?1:-1)*(l/2-2)],up,'Cọc nguồn'));
    }
    if(id.startsWith('edge-'))row(id,['VCC','GND','DO'],3);
    if(/^motor--?1-/.test(id)){
      const sign=id.startsWith('motor--')?1:-1;
      ['M1','V enc','A','B','G enc','M2'].forEach((key,i)=>
        add(id,key,[sign*w/2,(i<3?1:-1)*2.54,(i%3-1)*2.54],[sign,0,0],'Giắc encoder'));
    }
    if(id.startsWith('tof-')){
      const x=id==='tof-left'?1:id==='tof-right'?-1:0;
      const z=id==='tof-front'?-1:id==='tof-rear'?1:0;
      ['VIN','GND','SCL','SDA','GPIO1','XSHUT'].forEach((key,i)=>{
        const a=(i-2.5)*pitch;
        add(id,key,[x*w/2+z*a,-4.4,z*l/2-x*a],[x,0,z],'Lỗ hàn','Mẫu VL53L0X của Mini');
      });
    }
  }
  return info;
}

// Evaluate entire connected components, including wires already in imported files.
export function electricalIssues(kit,wires){
  const groups=new Map();
  for(const {from,to} of wires){
    const a=groups.get(from)||new Set([from]),b=groups.get(to)||new Set([to]);
    if(a!==b)for(const ref of b)a.add(ref);
    for(const ref of a)groups.set(ref,a);
  }
  const problems=new Map();
  for(const group of new Set(groups.values())){
    const pins=[...group].map(ref=>kit.info[ref]);
    const nets=new Set(pins.map(p=>p.net));
    if(nets.size<2)continue;
    const labels=[...new Set(pins.map(p=>p.label))].join(' ↔ ');
    let reason='';
    if(pins.some(p=>p.role==='power')&&pins.some(p=>p.role==='ground'))reason='Nguy cơ chập nguồn';
    else if(pins.some(p=>p.role!=='signal'))reason='Khác đường nguồn hoặc mức điện áp dự kiến';
    else if(pins.some(p=>p.label!=='Tín hiệu'))reason='Sai cặp chân chuyên dụng';
    if(reason)problems.set(group,reason+' · '+labels);
  }
  return wires.flatMap(({from},wire)=>{
    const reason=problems.get(groups.get(from));
    return reason?[{wire,ids:[],msg:'Dây '+(wire+1)+' · '+reason}]:[];
  });
}
