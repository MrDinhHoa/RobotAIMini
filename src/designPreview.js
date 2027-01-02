import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { outline, points, sizeOf, colors } from './designModel.js';

export function preview(host,kit) {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1,1,3000);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  host.append(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);
  const render=()=>renderer.render(scene,camera);
  controls.addEventListener('change',render);
  const light=new T.DirectionalLight(0xffffff,2);
  light.position.set(3,6,4);
  scene.add(light,new T.HemisphereLight(0xffffff,0xcad3ed,2));
  const model=new T.Group();
  scene.add(model);
  function clear(){
    model.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
    model.clear();
  }
  let fit=0;
  function resize(){
    if(!host.clientWidth||!host.clientHeight)return;
    camera.aspect=host.clientWidth/host.clientHeight;
    renderer.setSize(host.clientWidth,host.clientHeight);
    camera.updateProjectionMatrix();
    render();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  return {
    draw(state,ids,links,bad,selected,index){
      clear(); resize();
      const {w,l,h}=state.frame;
      const shape=new T.Shape(outline(state.frame).map(([x,z])=>new T.Vector2(x,-z)));
      shape.closePath();
      const shell=new T.ExtrudeGeometry(shape,{depth:h-12,bevelEnabled:false});
      shell.rotateX(-Math.PI/2); shell.translate(0,12,0);
      const wall=new T.Mesh(shell,new T.MeshBasicMaterial({color:0x50a8b1,transparent:true,opacity:.09,depthWrite:false,side:T.DoubleSide}));
      model.add(wall,new T.LineSegments(new T.EdgesGeometry(shell,20),new T.LineBasicMaterial({color:0x39747e})));
      for(const id of ids){
        const part=kit.parts[id],pose=state.poses[id];
        const [a,b,c]=sizeOf(part,pose);
        const geo=part.wheel?new T.CylinderGeometry(24,24,part.size[0],32):new T.BoxGeometry(a,b,c);
        if(part.wheel)geo.rotateZ(Math.PI/2).rotateY(-pose.turn*Math.PI/2);
        const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:bad.has(id)?'#ce3846':id===selected?'#f78027':part.wheel?'#263649':colors[pose.tier]}));
        mesh.position.set(...pose.p);
        mesh.add(new T.LineSegments(new T.EdgesGeometry(geo,20),new T.LineBasicMaterial({color:0x152334})));
        model.add(mesh);
      }
      for(const i of links){
        const wire=state.wires[i], path=points(kit,state,wire).map(p=>new T.Vector3(...p));
        model.add(new T.Line(new T.BufferGeometry().setFromPoints(path),new T.LineBasicMaterial({color:i===index?'#ef5200':wire.color})));
      }
      const extent=Math.max(w+55,l,h);
      if(fit!==extent){
        fit=extent;
        controls.target.set(0,h/2,0);
        camera.position.set(.85,1.35,1).multiplyScalar(extent*1.25/Math.min(1,camera.aspect)).add(controls.target);
        controls.update();
      }
      render();
    },
    dispose(){observer.disconnect();clear();renderer.dispose();controls.dispose();renderer.domElement.remove();}
  };
}
