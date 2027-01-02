import * as T from 'three';
import { endpoint, exitVector } from './designModel.js';

// Label positions are in CSS pixels. Both the label and the tip are handles.
export function pinOverlay(host,kit,camera,edit){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.classList.add('ed-pin-layer');
  host.append(svg);
  let rows=[],drag=null;
  function draw(props){
    const pin=props?.pin;
    if(!pin){rows=[];svg.replaceChildren();return;}
    const W=host.clientWidth,H=host.clientHeight;
    const project=p=>{
      const v=new T.Vector3(...p).project(camera);
      return [(v.x+1)*W/2,(1-v.y)*H/2];
    };
    rows=[];
    const paths=[],labels=[];
    pin.boards.forEach((id,side)=>{
      const refs=Object.keys(kit.pads).filter(r=>r.startsWith(id+'.'));
      const list=refs.map(ref=>{
        const [x,y]=project(endpoint(kit,props.state,ref));
        return {ref,x,y};
      }).sort((a,b)=>a.y-b.y);
      const right=side===1;
      const bw=Math.min(91,W*.225),bx=right?W-bw-5:5;
      const space=Math.min(30,(H-52)/Math.max(1,list.length));
      const bh=Math.max(9,space-2),font=Math.min(12,bh*.68);
      const top=38+Math.max(0,(H-48-list.length*space)/2);
      const name=kit.parts[id].name.split(' · ')[0];
      labels.push(`<text x="${bx+bw/2}" y="${top-6}" font-size="11" font-weight="bold" text-anchor="middle" style="fill:#112d41;stroke:white;stroke-width:3px;paint-order:stroke">${name}</text>`);
      list.forEach(({ref,x,y},i)=>{
        const meta=kit.info[ref],key=ref.split('.')[1],color=meta.color;
        const cy=top+(i+.5)*space,edge=right?bx:bx+bw;
        const selected=pin.refs.includes(ref);
        rows.push({ref,x,y,bx,bw,cy,bh});
        paths.push(`<path d="M${edge} ${cy}L${x} ${y}" stroke="${color}" stroke-opacity=".63" stroke-width="${selected?2:1}" fill="none"/>`);
        labels.push(`<g data-pin="${ref}"><title>${name} · ${key} · ${meta.label} · ${meta.kind}</title>
          <circle cx="${x}" cy="${y}" r="4.5" fill="${color}" stroke="white" stroke-width="1.5"/>
          <rect x="${bx}" y="${cy-bh/2}" rx="5" width="${bw}" height="${bh}" fill="${color}" stroke="${selected?'#ff9d33':'white'}" stroke-width="${selected?2.5:1}"/>
          <text x="${bx+bw/2}" y="${cy+font*.34}" font-weight="bold" font-size="${font}" style="fill:white" text-anchor="middle">${key}</text></g>`);
      });
    });
    svg.innerHTML=paths.join('')+labels.join('')+'<path class="ed-trace" fill="none" stroke="#f4760f" stroke-width="4" stroke-linecap="round"/>';
  }
  const local=e=>{const r=svg.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
  function closest(x,y){
    const label=rows.find(r=>x>=r.bx-2&&x<=r.bx+r.bw+2&&Math.abs(r.cy-y)<=r.bh/2+1);
    if(label)return label;
    let best=13,hit;
    for(const row of rows){
      const d=Math.hypot(x-row.x,y-row.y);
      if(d<best){best=d;hit=row;}
    }
    return hit;
  }
  svg.onpointerdown=e=>{
    const node=e.target.closest('[data-pin]');
    if(!node||drag||e.button!==0)return;
    const [x,y]=local(e);
    const row=rows.find(r=>r.ref===node.dataset.pin);
    drag={id:e.pointerId,row,x,y};
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  svg.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const [x,y]=local(e),dest=closest(x,y);
    const trace=svg.querySelector('.ed-trace');
    if(trace)trace.setAttribute('d',`M${drag.row.x} ${drag.row.y}L${x} ${y}`);
    for(const node of svg.querySelectorAll('[data-pin]'))node.classList.toggle('ed-target',node.dataset.pin===dest?.ref);
  };
  svg.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const [x,y]=local(e),dest=closest(x,y),start=drag;
    drag=null;
    if(Math.hypot(x-start.x,y-start.y)<5)edit({ref:start.row.ref});
    else if(dest&&dest.ref!==start.row.ref)edit({link:[start.row.ref,dest.ref]});
    else edit({cancelPin:true});
  };
  svg.onpointercancel=svg.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId){drag=null;edit({cancelPin:true});}
  };
  return {draw,dispose:()=>svg.remove()};
}

export function showPorts(group,kit,state,pin){
  for(const [ref,meta] of Object.entries(kit.info)){
    if(!pin.boards.includes(ref.split('.')[0]))continue;
    const n=new T.Vector3(...exitVector(kit,state,ref));
    const port=new T.Group();
    port.position.set(...endpoint(kit,state,ref));
    port.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),n);
    const add=(geometry,color,y)=>{
      const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color}));
      m.position.y=y;port.add(m);
    };
    const socket=/Giắc|Cọc/.test(meta.kind);
    if(socket)add(new T.BoxGeometry(2.28,1.8,2.28),0x283e52,.9);
    add(new T.TorusGeometry(.77,.22,8,18).rotateX(Math.PI/2),0xf7bf38,socket?1.8:.14);
    add(new T.CylinderGeometry(.55,.55,.24,14),0x131a22,socket?1.8:.12);
    add(new T.CylinderGeometry(.18,.18,2.4,8),meta.color,(socket?1.8:0)+1.2);
    add(new T.ConeGeometry(.52,1.2,8),meta.color,(socket?1.8:0)+3);
    group.add(port);
  }
}
