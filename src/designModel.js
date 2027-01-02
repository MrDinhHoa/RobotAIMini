import { pinLibrary } from './designPins.js';
import { computeCompactLayout, padMap } from './compactSpecs.js';
import { PART_DATA } from './partArt.js';
import { layerOf } from './layers.js';
import { WIRES, NETS } from './wiring.js';
import routes from './wireRoutes.json' with { type:'json' };
import { PRO_PARTS, PRO_SHELL } from './proLayout.js';
import { connections, terminals } from './proSchematic.js';

export const shapes = { rect:'Chữ nhật', round:'Bo góc', bevel:'Vát góc', oval:'Elip', taper:'Thu đầu xe' };
export const tiers = ['Đáy','Giữa','Nóc'];
export const colors = ['#126c74','#3154ab','#843c98'];
export const axes = ['x','y','z'];
export const plus = (a,b)=>a.map((n,i)=>n+b[i]);
export const diff = (a,b)=>a.map((n,i)=>n-b[i]);
export const distance = (a,b)=>Math.hypot(...diff(a,b));
export const sizeOf = (part,pose)=>pose.turn%2 ? [...part.size].reverse() : part.size;
export function designKit(pro) {
  const parts={}, pads={}, poses={};
  const layout=computeCompactLayout(), d=layout.dims;
  function add(id,name,size,p,tier,wheel=false,virtual=false) {
    parts[id]={name,size,wheel,virtual};
    poses[id]={p,tier,turn:0};
  }
  let wires;
  if(pro) {
    for(const {id,name,size,position,tier} of PRO_PARTS)
      add(id,terminals[id] || name,size,position,tier);
    add('sw','Công tắc (ước tính)',[13,9,12],[-20,22,-49],0);
    // Distribution nodes are movable routing references, not physical boards.
    const nodes={'6V':[-10,47,12],'5V':[12,47,12],'3V3':[22,47,-12],AI3:[0,68,39],GND:[0,34,0]};
    for(const [id,p] of Object.entries(nodes)) add(id,terminals[id]+' · nút dây',[3,1,3],p,1,false,true);
    wires=connections.map(c=>({from:c.a+'.'+c.pin,to:c.b+'.'+c.target,color:c.color,via:[]}));
  } else {
    const mapping={bat:'battery',bms:'bms',sw:'rearSwitch',jack:'rearCharge',xiao:'s3',s3zero:'esp32',drvR:'driver1',drvL:'driver2',buck:'buck',amp:'amp',spk:'speaker',mic:'inmp441',lcd:'oled',tof:'tof'};
    for(const [id,key] of Object.entries(mapping)){
      const {x,y,z,bbox:{w,h,l}}=layout[key];
      add(id,PART_DATA[id][0]+(id.startsWith('drv')?' · '+PART_DATA[id][1]:''),[w,h,l],[x,y,z],['base','deck','top'].indexOf(layerOf(id)));
    }
    add('ant','Ăng-ten',[34,.3,7],[0,54.4,-22],2);
    for(const [k,m] of Object.entries(layout.motors)){
      const id='m'+k[0].toUpperCase()+(m.x<0?'R':'L');
      add(id,'N20 · '+PART_DATA[id][0],[m.bbox.w,m.bbox.h,m.bbox.l],[m.x,m.y,m.z],0);
    }
    for(const [ref,{p}] of Object.entries(padMap())) pads[ref]=diff(p,poses[ref.split('.')[0]].p);
    wires=WIRES.map(({id,from,to,net})=>({from,to,color:NETS[net][1],via:routes.find(r=>r.id===id).pts.slice(1,-1)}));
  }
  for(const x of [-1,1]) for(const z of [-1,1])
    add('wheel'+x+'_'+z,'Bánh '+(z>0?'trước':'sau')+' · X'+(x>0?'+':'−'),[pro?25:d.wheelW,48,48],[x*(pro?56:d.tw),24,z*(pro?PRO_SHELL.wb:d.wb)],0,true);
  const frame={w:pro?PRO_SHELL.bodyW:d.bodyW,l:pro?PRO_SHELL.len:d.len,h:pro?PRO_SHELL.roofY:d.roofY,shape:'round',r:4};
  const info=pinLibrary(pro,parts,pads,pro?null:padMap());
  return {pro,parts,pads,info,initial:{version:1,model:pro?'pro':'mini',frame,poses,wires}};
}

export function endpoint(kit,state,ref) {
  const {p,turn}=state.poses[ref.split('.')[0]];
  let [x,y,z]=state.calibration?.[ref]?.p??kit.pads[ref];
  for(let i=0;i<turn;i++) [x,z]=[-z,x];
  return plus(p,[x,y,z]);
}
export function points(kit,state,wire){
  return [endpoint(kit,state,wire.from),...wire.via,endpoint(kit,state,wire.to)];
}
export const length = pts=>pts.slice(1).reduce((sum,p,i)=>sum+distance(p,pts[i]),0);

// One convex footprint for drawing, extrusion and clearance tests.
export function outline({w,l,shape,r}) {
  const a=w/2,b=l/2,t=Math.min(a,b,r);
  if(shape==='oval') return Array.from({length:96},(_,i)=>[a*Math.cos(i*Math.PI/48),b*Math.sin(i*Math.PI/48)]);
  if(shape==='taper') return [[-a,-b],[a,-b],[a-t,b],[t-a,b]];
  if(shape==='rect'||!t) return [[-a,-b],[a,-b],[a,b],[-a,b]];
  const n=shape==='bevel'?1:10;
  return [[a-t,b-t],[t-a,b-t],[t-a,t-b],[a-t,t-b]].flatMap(([x,z],j)=>
    Array.from({length:n+1},(_,i)=>[x+t*Math.cos((j+i/n)*Math.PI/2),z+t*Math.sin((j+i/n)*Math.PI/2)]));
}
export function inspect(kit,state) {
  const ids=Object.keys(kit.parts).filter(id=>!kit.parts[id].virtual);
  const shape=outline(state.frame), issues=[];
  const boxes=ids.map(id=>{
    const pose=state.poses[id];
    const half=sizeOf(kit.parts[id],pose).map(v=>v/2);
    const [x,y,z]=pose.p,[w,h,l]=half;
    if(!kit.parts[id].wheel && (y+h>state.frame.h+.001 || y<h || shape.some(([a,b],i)=>{
      const [c,d]=shape[(i+1)%shape.length];
      return (c-a)*(z-b)-(d-b)*(x-a)<Math.abs(c-a)*l+Math.abs(d-b)*w-.001;
    }))) issues.push({ids:[id],msg:'Vượt khung'});
    return {id,p:pose.p,half};
  });
  boxes.forEach(({id,p,half},i)=>{
    for(const b of boxes.slice(i+1)) if(diff(p,b.p).every((v,k)=>Math.abs(v)<half[k]+b.half[k]-.001))
      issues.push({ids:[id,b.id],msg:'Chồng lấn'});
  });
  return issues;
}
export function validate(kit,s) {
  const inRange=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  const check=ok=>{if(!ok)throw Error('Tệp không hợp lệ hoặc khác phiên bản xe.');};
  const validPoint=p=>Array.isArray(p)&&p.length===3&&p.every(n=>inRange(n,-500,500));
  check(s?.model===kit.initial.model && s.version===1 && s.frame && s.poses && Array.isArray(s.wires));
  const f=s.frame;
  check(f.wall===undefined || inRange(f.wall,0.8,3));
  check(typeof f.shape==='string'&&Object.hasOwn(shapes,f.shape)&&['w','l','h'].every(k=>inRange(f[k],20,400))&&inRange(f.r,0,200));
  check(Object.keys(s.poses).length===Object.keys(kit.parts).length);
  for(const id of Object.keys(kit.parts)){
    const o=s.poses[id];
    check(o&&validPoint(o.p)&&[0,1,2,3].includes(o.turn)&&[0,1,2].includes(o.tier));
  }
  if(s.calibration!==undefined){
    check(s.calibration&&typeof s.calibration==='object'&&!Array.isArray(s.calibration));
    for(const [ref,value] of Object.entries(s.calibration))
      check(Object.hasOwn(kit.pads,ref)&&validPoint(value?.p)&&validPoint(value.n)&&Math.abs(Math.hypot(...value.n)-1)<.001);
  }
  check(s.wires.length<=500);
  for(const w of s.wires) check(w&&[w.from,w.to].every(r=>typeof r==='string'&&Object.hasOwn(kit.pads,r))&&w.from!==w.to&&
    typeof w.color==='string'&&/^#[0-9a-f]{6}$/i.test(w.color)&&Array.isArray(w.via)&&w.via.length<=100&&w.via.every(validPoint));
  return s;
}

// Rectangular envelope about the chassis origin. Keep room for each side independently.
export function envelope(kit,state) {
  const dims=[0,0,0];
  for(const [id,part] of Object.entries(kit.parts)){
    if(part.virtual||part.wheel)continue;
    const pose=state.poses[id],size=sizeOf(part,pose);
    for(let k=0;k<3;k++){
      const extent=k===1?pose.p[k]+size[k]/2:2*Math.abs(pose.p[k])+size[k];
      dims[k]=Math.max(dims[k],Math.ceil((extent-1e-8)*10)/10);
    }
  }
  return dims;
}

export function exitVector(kit,state,ref){
  let [x,y,z]=state.calibration?.[ref]?.n??kit.info[ref].n;
  for(let i=0;i<state.poses[ref.split('.')[0]].turn;i++) [x,z]=[-z,x];
  return [x,y,z];
}
