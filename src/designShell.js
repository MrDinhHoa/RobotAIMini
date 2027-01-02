import * as T from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { outline, points, sizeOf, envelope } from './designModel.js';

export const floorY=12;
export const thickness=f=>f.wall??1.6;
const eps=1e-5;

// Offset every supporting line of the convex footprint. Intersections with
// neighbouring lines give matching outside/inside vertices for the rim.
export function profile(frame){
  const t=thickness(frame);
  const r=Math.min(frame.r,frame.w/2,frame.l/2);
  const raw=outline({...frame,r});
  const outer=raw.filter(([x,z],i)=>{
    const [u,v]=raw[(i+1)%raw.length];
    return Math.hypot(x-u,z-v)>eps;
  });
  const normals=outer.map(([x,z],i)=>{
    const [u,v]=outer[(i+1)%outer.length],len=Math.hypot(x-u,z-v);
    return [(v-z)/len,(x-u)/len];
  });
  const inner=outer.map(([x,z],i)=>{
    const [a,b]=normals.at(i-1),[c,d]=normals[i],k=t/(1+a*c+b*d);
    return [x-k*(a+c),z-k*(b+d)];
  });
  // A sharp or very small radius can disappear after offsetting. Clip the
  // inner polygon in that case, then triangulate the top rim separately.
  const regular=inner.every(([x,z],i)=>{
    const [u,v]=inner[(i+1)%inner.length],[a,b]=normals[i];
    return (v-z)*a-(u-x)*b>eps;
  });
  let cavity=inner;
  if(!regular){
    cavity=outer;
    normals.forEach(([a,b],i)=>{
      const dist=([x,z])=>(x-outer[i][0])*a+(z-outer[i][1])*b+t;
      const result=[];
      cavity.forEach((p,j)=>{
        const q=cavity[(j+1)%cavity.length],d=dist(p),e=dist(q);
        if(d<=eps)result.push(p);
        if((d>eps&&e< -eps)||(d< -eps&&e>eps))result.push(p.map((n,k)=>n+(q[k]-n)*d/(d-e)));
      });
      cavity=result;
    });
  }
  return {outer,inner:cavity,normals,regular,t,top:frame.h-t,base:floorY+t};
}

export function fitFrame(kit,state){
  const [w,h,l]=envelope(kit,state),wall=thickness(state.frame);
  const fit=n=>Math.min(400,Math.max(20,Math.ceil(n)));
  return {shape:'rect',r:0,wall,w:fit(w+2*(wall+1)),l:fit(l+2*(wall+1)),h:fit(h+wall+1)};
}

// Intersect a cable centreline with the open interior of an axis-aligned box.
export function crosses(a,b,centre,half){
  let lo=0,hi=1;
  for(let k=0;k<3;k++){
    const d=b[k]-a[k],x=centre[k]-a[k],r=half[k]-eps;
    if(Math.abs(d)<eps){if(Math.abs(x)>=r)return false;continue;}
    const t=(x-r)/d,u=(x+r)/d;
    lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
    if(lo>=hi)return false;
  }
  return true;
}
export function routingIssues(kit,state){
  const {outer,normals,t,top,base}=profile(state.frame);
  const outside=([x,y,z],w=0,h=0,l=0)=>y-h<base-eps||y+h>top+eps||normals.some(([a,b],i)=>
    (x-outer[i][0])*a+(z-outer[i][1])*b+Math.abs(a)*w+Math.abs(b)*l+t>eps);
  const issues=[],boxes=[];
  for(const [id,part] of Object.entries(kit.parts)){
    if(part.virtual)continue;
    const pose=state.poses[id],half=sizeOf(part,pose).map(n=>n/2);
    boxes.push({id,p:pose.p,half});
    if(!part.wheel&&outside(pose.p,...half))issues.push({ids:[id],msg:'Kiểm tra khoảng hở vỏ'});
  }
  state.wires.forEach((w,wire)=>{
    const path=points(kit,state,w),ids=[w.from.split('.')[0],w.to.split('.')[0]];
    const hits=boxes.filter(box=>path.slice(1).some((p,i)=>{
      if((i===0&&box.id===ids[0])||(i===path.length-2&&box.id===ids[1]))return false;
      return crosses(path[i],p,box.p,box.half);
    }));
    const out=path.some(p=>outside(p));
    if(out||hits.length)issues.push({wire,ids:hits.map(b=>b.id),msg:'Dây '+(wire+1)+(out?' vượt lòng vỏ':'')+(hits.length?' cắt khối bao':'')});
  });
  return issues;
}

// Each panel is triangulated once, including any rectangular apertures.
// The same triangles are used in the preview and the printable STL.
function panel(out,loop,holes,normal){
  const axis=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));
  const project=p=>new T.Vector2(p[(axis+1)%3],p[(axis+2)%3]);
  const vertices=[...loop,...holes.flat()];
  const triangles=T.ShapeUtils.triangulateShape(loop.map(project),holes.map(h=>h.map(project)));
  for(const indices of triangles){
    const [a,b,c]=indices.map(i=>vertices[i]);
    out.push(...a,...(normal[axis]>0?b:c),...(normal[axis]>0?c:b));
  }
}
const ring=(poly,y)=>poly.map(([x,z])=>[x,y,z]);
function portsFor(kit,state){
  const ports=[];
  for(const [id,pose] of Object.entries(state.poses)){
    const [x,y,z]=pose.p;
    if(/^motor--?1-|^m[FR][LR]$/.test(id)){
      const axis=pose.turn%2?2:0;
      const dir=(Math.sign(kit.initial.poses[id].p[0])||1)*(pose.turn>=2?-1:1);
      ports.push({id,axis,dir,u:axis===0?z:x,y,w:7,h:7});
      continue;
    }
    if(!['lcd','camera','tof','sw','jack'].includes(id)&&!id.startsWith('tof-'))continue;
    const initial=['sw','jack','tof-rear'].includes(id)?2:id==='tof-left'?1:id==='tof-right'?3:0;
    const face=(initial+pose.turn)%4,axis=face%2?0:2;
    const dims=sizeOf(kit.parts[id],pose);
    const [w,h]=id==='lcd'?[34,18]:id==='camera'?[8,8]:id.startsWith('tof')?[10,6]:[dims[2-axis]+.6,dims[1]+.6];
    ports.push({id,axis,dir:[1,-1,-1,1][face],u:axis===0?z:x,y,w,h});
  }
  return ports;
}

export function shellGeometry(kit,state){
  const {outer,inner,regular,normals,top,base,t}=profile(state.frame);
  const tray=[],lid=[],ports=portsFor(kit,state),opened=[];
  const up=[0,1,0],down=[0,-1,0];
  panel(tray,ring(outer,floorY),[],down);
  panel(tray,ring(inner,base),[],up);
  panel(tray,ring(outer,top),[ring(inner,top)],up);
  panel(lid,ring(outer,top),[],down);
  panel(lid,ring(outer,top+t),[],up);
  const side=(poly,i,y,h)=>ring([poly[i],poly[(i+1)%poly.length]],y).concat(ring([poly[(i+1)%poly.length],poly[i]],h));
  outer.forEach((p,i)=>{
    const [a,b]=normals[i],normal=[a,0,b];
    panel(lid,side(outer,i,top,top+t),[],normal);
    const cut=[],back=[];
    if(regular&&(Math.abs(a)<eps||Math.abs(b)<eps)){
      const axis=Math.abs(a)>.9?0:2;
      const face=side(outer,i,floorY,top),inside=side(inner,i,base,top);
      const edges=[...face,...inside].map(v=>v[2-axis]);
      const min=Math.max(Math.min(...edges.slice(0,4)),Math.min(...edges.slice(4)));
      const max=Math.min(Math.max(...edges.slice(0,4)),Math.max(...edges.slice(4)));
      const used=[];
      for(const port of ports){
        const {id,dir,u,y,w,h}=port;
        if(port.axis!==axis||dir!==normal[axis]||u-w/2<min+.5||u+w/2>max-.5||y-h/2<base+.5||y+h/2>top-.5)continue;
        if(used.some(o=>Math.abs(o.u-u)<(o.w+w)/2+.5&&Math.abs(o.y-y)<(o.h+h)/2+.5))continue;
        used.push(port);opened.push(id);
        const hole=d=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,v])=>{
          const pt=[d,y+v*h/2,d];pt[2-axis]=u+s*w/2;return pt;
        });
        const front=hole(face[0][axis]),rear=hole(inside[0][axis]);
        cut.push(front);back.push(rear);
        for(let j=0;j<4;j++){
          const k=(j+1)%4,n=[0,0,0];
          n[j%2?2-axis:1]=j===0||j===3?1:-1;
          panel(tray,[front[j],front[k],rear[k],rear[j]],[],n);
        }
      }
    }
    panel(tray,side(outer,i,floorY,top),cut,normal);
    if(regular)panel(tray,side(inner,i,base,top),back,normal.map(n=>-n));
  });
  if(!regular)inner.forEach(([x,z],i)=>{
    const [u,v]=inner[(i+1)%inner.length];
    panel(tray,side(inner,i,base,top),[],[z-v,0,u-x]);
  });
  const geometry=data=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(data,3));
    g.computeVertexNormals();
    return g;
  };
  return {tray:geometry(tray),lid:geometry(lid),opened,missing:ports.map(p=>p.id).filter(id=>!opened.includes(id))};
}
export function exportShell(kit,state,which){
  const g=shellGeometry(kit,state);
  const mesh=new T.Mesh(g[which]);
  mesh.rotation.x=Math.PI/2;
  mesh.position.z=which==='tray'?-floorY:-state.frame.h+thickness(state.frame);
  mesh.updateMatrixWorld();
  const data=new STLExporter().parse(mesh,{binary:true});
  g.tray.dispose();g.lid.dispose();mesh.material.dispose();
  return data;
}
