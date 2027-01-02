import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCompactRobot } from './compactBuilder.js';
import { buildProModel } from './proView.js';
import { pinOverlay, showPorts } from './pinOverlay.js';
import { points } from './designModel.js';
import { shellGeometry } from './designShell.js';

const V=T.Vector3;
const material=color=>new T.MeshStandardMaterial({color,roughness:.62});
function dispose(root){
  root.traverse(o=>{
    o.geometry?.dispose();
    for(const m of [o.material].flat())if(m){
      m.map?.dispose();m.dispose();
    }
  });
  root.clear();
}

// The source models use different origins (board base, tilted face, centre).
// Place each under a pivot at its layout centre so rotations match the pad math.
function boardMark(group,name,w,h,l){
  const surface=document.createElement('canvas');
  surface.width=320;surface.height=96;
  const ctx=surface.getContext('2d');
  ctx.fillStyle='#17212f';ctx.fillRect(0,0,320,96);
  ctx.font='bold 33px Arial';ctx.fillStyle='#e6edf3';
  ctx.textAlign='center';ctx.fillText(name,160,61,303);
  const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
  const width=Math.min(w*.54,l*1.48);
  const label=new T.Mesh(new T.PlaneGeometry(width,width*.3),new T.MeshBasicMaterial({map}));
  label.rotation.x=-Math.PI/2;label.position.y=h/2+.04;
  group.add(label);
}
function components(kit){
  const robot=kit.pro?buildProModel():buildCompactRobot();
  robot.updateOLED('happy',kit.pro?'MINI PRO':'MINI',false,0);
  const modules=new Map();
  for(const layer of [robot.gDrive,robot.gDeck1,robot.gDeck2,robot.gHead]){
    for(const o of layer.children)modules.set(o.userData.mod,o);
  }
  const groups={},alias={bat:'battery',sw:'switch',ant:'antenna',spk:'speaker'};
  for(const [id,part] of Object.entries(kit.parts)){
    const p=kit.initial.poses[id].p;
    const corner=(p[2]>0?'f':'r')+(p[0]<0?'l':'r');
    let mesh=part.wheel?robot.wheels[corner]:kit.pro?robot.meshes.get(id):
      modules.get(/^m[FR][LR]$/.test(id)?'motor_'+corner:alias[id]??id);
    if(!mesh){
      mesh=new T.Mesh(new T.BoxGeometry(...part.size),material(part.virtual?0xf2af39:0x202433));
      mesh.position.set(...p);
      if(id==='sw'){
        const rocker=new T.Mesh(new T.BoxGeometry(10,6,3),material(0xe44326));
        rocker.position.z=-6;mesh.add(rocker);
      }
    }
    const group=groups[id]=new T.Group();
    group.userData.id=id;
    group.add(mesh);
    mesh.position.sub(new V(...p));
    if(id==='ant')mesh.position.set(0,0,0);
    if(kit.pro&&!part.virtual&&!part.wheel&&!/^(motor--?1|tof-|edge-|lcd|camera|speaker|sw|fuse|touch)/.test(id)){
      const [w,h,l]=part.size;
      boardMark(group,part.name,w,h,l);
      if(['devkit','rp2040','ai'].includes(id)){
        const socket=new T.Mesh(new T.BoxGeometry(4.8,3.1,8),material(0xb9c4ce));
        socket.position.set(2.4-w/2,3-h/2,0);group.add(socket);
      }
    }
    if(kit.pro&&/^motor--?1-/.test(id)){
      const axle=new T.Mesh(new T.CylinderGeometry(1.5,1.5,11,16),material(0xa9b6be));
      axle.rotation.z=Math.PI/2;
      axle.position.x=Math.sign(p[0])*23;
      group.add(axle);
    }
  }
  dispose(robot.root);
  return groups;
}

export function preview(host,kit,edit){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.5,4500);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','Lắp ráp robot 3D');
  host.append(canvas);
  const controls=new OrbitControls(camera,canvas);
  const overlay=pinOverlay(host,kit,camera,edit);
  const render=()=>{renderer.render(scene,camera);overlay.draw(props);};
  controls.addEventListener('change',render);
  const light=new T.DirectionalLight(0xffffff,2.4);
  light.position.set(3,6,4);
  const rim=new T.DirectionalLight(0xd8ebff,1.5);
  rim.position.set(-4,3,-3);
  const grid=new T.GridHelper(400,40,0x578693,0xb8cbd3);
  grid.material.transparent=true;grid.material.opacity=.5;
  const groups=components(kit),shell=new T.Group(),marks=new T.Group(),cables=new T.Group();
  scene.add(light,rim,grid,new T.HemisphereLight(0xffffff,0xb4c7de,1.9),shell,cables,marks,...Object.values(groups));
  const ray=new T.Raycaster();
  const spot=new T.Vector2();
  let pending,props,extent=0,frameKey='',shellInfo,previousView,pairKey='';
  function framePair(pin){
    if(!pin?.pair){
      if(previousView){
        camera.position.copy(previousView.position);
        controls.target.copy(previousView.target);
        controls.update();previousView=null;pairKey='';
      }
      return;
    }
    const key=pin.boards.join('/');
    if(pairKey===key)return;
    pairKey=key;
    previousView??={position:camera.position.clone(),target:controls.target.clone()};
    const bounds=new T.Box3();
    for(const id of pin.boards)bounds.expandByObject(groups[id]);
    bounds.getCenter(controls.target);
    const size=bounds.getSize(new V());
    const span=Math.max(24,size.x/(.51*camera.aspect),size.z+size.y*.5);
    camera.position.set(.09,1,.32).normalize().multiplyScalar(span*1.7).add(controls.target);
    controls.update();
  }
  function resize(){
    if(!host.clientWidth||!host.clientHeight)return;
    camera.aspect=host.clientWidth/host.clientHeight;
    renderer.setSize(host.clientWidth,host.clientHeight);
    camera.updateProjectionMatrix();render();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);resize();
  function fit(){
    const {w,l,h}=props.state.frame;
    extent=Math.max(w+55,l,h);
    controls.target.set(0,h*.46,0);
    camera.position.set(.65,1.05,1).normalize().multiplyScalar(extent*1.99/Math.min(1,camera.aspect)).add(controls.target);
    controls.update();
  }
  function pointer(e){
    const r=canvas.getBoundingClientRect();
    spot.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
    ray.setFromCamera(spot,camera);
  }
  function start(e){
    if(pending){e.stopImmediatePropagation();return;}
    if(e.button!==0||!props||props.mode==='orbit'||props.tab===2)return;
    pointer(e);
    let target;
    if(props.tab===1){
      const handles=marks.children.filter(o=>o.userData.handle);
      // Pick small solder pads by screen distance as well as geometry on touchscreens.
      const hit=ray.intersectObjects(handles,false)[0];
      if(!hit){
        let best=e.pointerType==='touch'?12:6;
        for(const m of handles){
          const screen=m.position.clone().project(camera);
          const d=Math.hypot((screen.x-spot.x)*canvas.clientWidth,(screen.y-spot.y)*canvas.clientHeight)/2;
          if(d<best){best=d;target=m.userData.handle;}
        }
      }
      if(hit)target=hit.object.userData.handle;
      else if(!props.pin&&!target){
        const segment=ray.intersectObjects(cables.children,false)[0];
        if(segment){
          const {index,step,a,b}=segment.object.userData;
          const pt=new T.Line3(a,b).closestPointToPoint(segment.point,true,new V());
          target={index,step,point:pt.toArray()};
        }
      }
    }
    if(!target&&(props.tab===0||props.pin)){
      const hit=ray.intersectObjects(props.ids.map(id=>groups[id]),true)[0];
      if(hit){
        let obj=hit.object;
        while(obj.parent!==scene)obj=obj.parent;
        target={part:obj.userData.id};
      }
    }
    if(!target)return;
    e.stopImmediatePropagation();
    const session=edit(target);
    if(!session)return;
    const centre=new V(...session.p);
    const normal=props.mode==='height'?camera.getWorldDirection(new V()).setY(0).normalize():new V(0,1,0);
    const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,centre);
    const anchor=ray.ray.intersectPlane(plane,new V());
    pending={id:e.pointerId,x:e.clientX,y:e.clientY,plane,anchor,session};
    controls.enabled=false;canvas.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(!pending||e.pointerId!==pending.id)return;
    e.stopImmediatePropagation();
    if(Math.hypot(e.clientX-pending.x,e.clientY-pending.y)<3)return;
    pointer(e);
    const p=ray.ray.intersectPlane(pending.plane,new V());
    if(p&&pending.anchor)pending.session.move(p.sub(pending.anchor).toArray(),e.clientX-pending.x);
  }
  function end(e){
    if(!pending||e.pointerId!==pending.id)return;
    e.stopImmediatePropagation();
    const {session}=pending;pending=null;
    controls.enabled=true;session.finish(e.type==='pointercancel');
  }
  canvas.addEventListener('pointerdown',start,true);
  canvas.addEventListener('pointermove',move,true);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end,true);

  function marker(p,r,color,handle){
    const m=new T.Mesh(new T.SphereGeometry(r,14,10),new T.MeshBasicMaterial({color,depthTest:false,transparent:true}));
    m.position.set(...p);m.renderOrder=8;m.userData.handle=handle;marks.add(m);
  }
  function cable(i){
    const {state,index,via,wireBad,pin}=props;
    const w=state.wires[i],path=points(kit,state,w),active=index===i&&!pin;
    const color=active?0xff6a0a:wireBad.has(i)?0xcb2543:w.color;
    const mat=new T.MeshBasicMaterial({color,depthTest:!active,transparent:active});
    path.forEach((pt,j)=>{
      if(active){
        const end=!j||j===path.length-1;
        marker(pt,end?1.1:via===j-1?2:1.5,end?0x132b41:via===j-1?0x06adbd:0xff9730,end?null:{via:j-1});
      }
      if(!j)return;
      const a=new V(...path[j-1]),b=new V(...pt),len=a.distanceTo(b);
      if(len<.001)return;
      const r=active ? .78 : .43;
      const m=new T.Mesh(new T.CylinderGeometry(r,r,len,8),mat);
      m.position.lerpVectors(a,b,.5);
      m.quaternion.setFromUnitVectors(new V(0,1,0),b.clone().sub(a).normalize());
      m.userData={index:i,step:j-1,a,b};
      m.renderOrder=active?5:1;cables.add(m);
    });
  }
  function draw(next){
    props=next;
    const {state,ids,links,selected,bad,pin,cover}=props;
    const key=JSON.stringify([state.frame,cover,...Object.values(state.poses).map(o=>[o.p,o.turn])]);
    if(key!==frameKey){
      dispose(shell);
      const g=shellGeometry(kit,state);
      shellInfo=g;frameKey=key;
      for(const piece of ['tray','lid']){
        const solid=cover==='closed'||(cover==='open'&&piece==='tray');
        const mat=material(piece==='lid'?0xf49639:0x2c536a);
        if(!solid)Object.assign(mat,{transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide});
        const body=new T.Mesh(g[piece],mat);
        body.visible=cover!=='hidden'&&(piece!=='lid'||cover!=='open');
        body.add(new T.LineSegments(new T.EdgesGeometry(g[piece],24),new T.LineBasicMaterial({color:0x284559,transparent:true,opacity:solid ? .58 : .34})));
        shell.add(body);
      }
    }
    dispose(marks);dispose(cables);
    for(const [id,group] of Object.entries(groups)){
      group.visible=ids.includes(id);
      if(!group.visible)continue;
      const pose=state.poses[id];
      group.position.set(...pose.p);
      group.rotation.y=-pose.turn*Math.PI/2;
      if(id===selected||bad.has(id)){
        const box=new T.Box3().setFromCenterAndSize(group.position,new V(...kit.parts[id].size).addScalar(.55));
        const outline=new T.Box3Helper(box,id===selected?0xff6800:0xd71b37);
        if(pose.turn%2){
          const [w,h,l]=kit.parts[id].size;
          box.setFromCenterAndSize(group.position,new V(l,h,w).addScalar(.55));
        }
        outline.material.depthTest=false;outline.renderOrder=3;marks.add(outline);
      }
    }
    for(const i of links)cable(i);
    if(pin)showPorts(marks,kit,state,pin);
    if(!extent)fit();
    shell.visible=!pin?.pair;
    framePair(pin);
    render();return shellInfo;
  }
  return {draw,fit,dispose(){
    overlay.dispose();observer.disconnect();controls.dispose();dispose(scene);renderer.dispose();canvas.remove();
  }};
}
