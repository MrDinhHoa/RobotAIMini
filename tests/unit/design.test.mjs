import test from 'node:test';
import assert from 'node:assert/strict';
import {designKit, validate, inspect, envelope, points, length, sizeOf, shapes, outline, endpoint} from '../../src/designModel.js';
import routes from '../../src/wireRoutes.json' with {type:'json'};

for(const pro of [false,true]){
  const kit=designKit(pro);
  const original=kit.initial;
  test(original.model+' · dữ liệu, dây và khối bao',()=>{
    assert.equal(original.wires.length,pro?118:62);
    assert.deepEqual(inspect(kit,original),[]);
    assert.deepEqual(validate(kit,JSON.parse(JSON.stringify(original))),original);
    for(const [i,wire] of original.wires.entries()){
      const path=points(kit,original,wire);
      assert.ok(Number.isFinite(length(path))&&length(path)>0);
      if(!pro)assert.deepEqual(path.map(p=>p.map(n=>+n.toFixed(2))),routes[i].pts);
    }
    const state=structuredClone(original);
    const [w,h,l]=envelope(kit,state);
    assert.ok(w<=state.frame.w&&h<=state.frame.h&&l<=state.frame.l);
    state.frame.w=20;
    assert.ok(inspect(kit,state).some(issue=>issue.ids.length===1));
    const [a,b]=Object.keys(state.poses);
    state.poses[a].p=state.poses[b].p;
    assert.ok(inspect(kit,state).some(issue=>issue.ids.includes(a)&&issue.ids.includes(b)));
  });
  test(original.model+' · đầu dây theo linh kiện, điểm uốn giữ nguyên',()=>{
    const state=structuredClone(original);
    const wire=state.wires[0],ref=wire.from,id=ref.split('.')[0],pose=state.poses[id];
    wire.via=[[5,6,7]];
    const [x,y,z]=kit.pads[ref];
    pose.p=[10,20,30];pose.turn=1;
    assert.deepEqual(endpoint(kit,state,ref),[10-z,20+y,30+x]);
    assert.deepEqual(points(kit,state,wire)[1],[5,6,7]);
    assert.deepEqual(sizeOf(kit.parts[id],pose),kit.parts[id].size.slice().reverse());
    assert.throws(()=>validate(designKit(!pro),state));
    wire.via=[[NaN,0,0]];assert.throws(()=>validate(kit,state));
    wire.via=[];wire.from='unknown';assert.throws(()=>validate(kit,state));
  });
}
test('các dạng khung tạo biên khép kín với kích thước danh định',()=>{
  for(const shape of Object.keys(shapes)){
    const poly=outline({w:60,l:100,r:8,shape});
    for(const [axis,half] of [30,50].entries()){
      const vs=poly.map(p=>p[axis]);
      assert.equal(Math.max(...vs),half);
      assert.equal(Math.min(...vs),-half);
    }
  }
});

import { crosses, routingIssues, fitFrame, shellGeometry, exportShell } from '../../src/designShell.js';

test('dây xuyên hộp, song song và chỉ chạm bề mặt',()=>{
  const hits=(a,b)=>crosses(a,b,[0,0,0],[1,1,1]);
  assert.ok(hits([-3,0,0],[3,0,0]));
  assert.ok(!hits([-3,1,0],[3,1,0]));
  assert.ok(!hits([0,0,2],[0,0,4]));
  const k=designKit(false),s=structuredClone(k.initial);
  s.wires[0].via=[[200,40,0]];
  assert.match(routingIssues(k,s).find(o=>o.wire===0).msg,/vượt lòng vỏ/);
  s.frame.wall=4;
  assert.throws(()=>validate(k,s));
});

function verifySTL(data){
  const count=data.getUint32(80,true);
  assert.equal(data.byteLength,84+count*50);
  const edges=new Map();
  let volume=0,minZ=Infinity;
  for(let i=0;i<count;i++){
    const p=[0,1,2].map(j=>[0,1,2].map(k=>data.getFloat32(96+i*50+j*12+k*4,true)));
    const [a,b,c]=p;
    volume+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
    for(let j=0;j<3;j++){
      minZ=Math.min(minZ,p[j][2]);
      const u=p[j].join(','),v=p[(j+1)%3].join(',');
      assert.notEqual(u,v);
      const key=u+' '+v;
      assert.ok(!edges.has(key),'cạnh bị trùng');
      edges.set(key,true);
    }
  }
  assert.ok(volume>0);
  assert.ok(Math.abs(minZ)<.001);
  for(const e of edges.keys())assert.ok(edges.has(e.split(' ').reverse().join(' ')),'cạnh hở '+e);
}

for(const pro of [false,true]){
  const k=designKit(pro);
  test(k.initial.model+' · thân và nắp STL kín, đúng chiều sau khi đổi khung',()=>{
    const s=structuredClone(k.initial);
    const initial=shellGeometry(k,s);
    assert.ok(initial.opened.includes('lcd'));
    assert.deepEqual(initial.missing,[]);
    s.poses.lcd.p[1]=s.frame.h;
    assert.ok(shellGeometry(k,s).missing.includes('lcd'));
    s.frame=fitFrame(k,s);
    assert.ok(s.frame.h>=s.poses.lcd.p[1]+11);
    for(const shape of Object.keys(shapes)){
      s.frame={...k.initial.frame,shape};
      for(const key of ['tray','lid'])verifySTL(exportShell(k,s,key));
    }
  });
}

import { electricalIssues } from '../../src/designPins.js';
import { exitVector } from '../../src/designModel.js';

for(const pro of [false,true]){
  const kit=designKit(pro);
  test(kit.initial.model+' · kiểm tra đường điện và chân hiệu chỉnh',()=>{
    const state=structuredClone(kit.initial);
    const id=pro?'devkit':'xiao',source=id+'.5V',signal=pro?'devkit.IO4':'xiao.D2';
    assert.deepEqual(electricalIssues(kit,state.wires),[]);
    const check=(from,to)=>electricalIssues(kit,[{from,to}]);
    assert.match(check(source,id+'.GND')[0].msg,/chập/);
    assert.match(check(source,id+'.3V3')[0].msg,/điện áp/);
    assert.ok(check(source,signal).length);
    assert.ok(check(source,'amp.VIN').length===0);
    assert.ok(electricalIssues(kit,[{from:source,to:signal},{from:signal,to:id+'.GND'}]).every(o=>o.msg.includes('chập')));
    for(const ref of Object.keys(kit.pads)){
      assert.ok(kit.info[ref].source);
      assert.ok(Math.abs(Math.hypot(...exitVector(kit,state,ref))-1)<.001);
      assert.ok(endpoint(kit,state,ref).every(Number.isFinite));
    }
    state.calibration={[source]:{p:[1,2,3],n:[1,0,0]}};
    state.poses[id]={turn:1,p:[10,20,30],tier:1};
    assert.deepEqual(endpoint(kit,state,source),[7,22,31]);
    assert.deepEqual(exitVector(kit,state,source).map(n=>n||0),[0,0,1]);
    validate(kit,state);
    state.calibration[source].n=[1,1,0];
    assert.throws(()=>validate(kit,state));
  });
}

test('Pro giữ vị trí trống trong hàng J1 và ba cạnh RP2040-Zero',()=>{
  const {pads,info}=designKit(true);
  assert.equal(info['devkit.IO4'].kind,'J1 · 4');
  assert.equal(info['devkit.5V'].kind,'J1 · 21');
  assert.ok(Math.abs(pads['devkit.IO9'][0]-pads['devkit.IO8'][0]+3*2.54)<1e-6);
  assert.equal(pads['rp2040.GP0'][2],pads['rp2040.GP8'][2]);
  assert.equal(pads['rp2040.GP9'][0],pads['rp2040.GP13'][0]);
  assert.equal(info['rp2040.3V3'].role,'power');
});
