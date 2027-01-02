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
