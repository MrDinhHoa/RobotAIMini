import './designer.css';
import { electricalIssues, pinColors } from './designPins.js';
import { endpoint, exitVector, designKit, validate, inspect, envelope, outline, sizeOf, points, length, shapes, tiers, colors, diff } from './designModel.js';
import { ART, drawPart } from './partArt.js';
import { illustration } from './proSchematic.js';
import { exportShell, fitFrame, routingIssues, thickness, shellGeometry } from './designShell.js';
import { preview } from './designPreview.js';

const round=n=>Math.round(n*100)/100;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const btn=(key,title,attrs='')=>`<button data-do="${key}" ${attrs}>${title}</button>`;
const opts=(rows,value)=>rows.map(([id,name])=>`<option value="${id}" ${String(id)===String(value)?'selected':''}>${name}</option>`).join('');
const select=(key,rows,value)=>`<select aria-label="${key}" data-key="${key}">${opts(rows,value)}</select>`;
const num=(key,label,value,min=-500,max=500)=>`<label>${label}<input type="number" step="any" data-key="${key}" min="${min}" max="${max}" value="${round(value)}"></label>`;
const xyz=p=>`<div class="ed-row">${['X · ngang','Y · cao','Z · dọc'].map((n,i)=>num('pos'+i,n,p[i])).join('')}</div>`;
const tabs=['Linh kiện','Đi dây','Khung'];
const layerOptions=tiers.map((t,i)=>[i,t]);
const title=pro=>pro?'Mini Pro':'Mini';

export function setupDesigner(pro,onOpen){
  const dialog=document.createElement('dialog');
  dialog.id='designer';
  dialog.setAttribute('aria-label','Thiết kế robot');
  document.body.append(dialog);
  const find=s=>dialog.querySelector(s);
  let mode='plane',cover='glass',pinSide='',pinBoard='',prefer3d=true;
  let kit,state,view3d,selected,from,to,wireIndex,via,drag;
  let tab=0,layer=-1,zoom=1,pan=[0,0],snap=1,allWires=false,history=[],future=[];
  const key='robot-design-v1-'+(pro?'pro':'mini');
  const snapshot=()=>JSON.stringify(state);
  const wire=()=>state.wires[wireIndex];
  const owner=ref=>ref.split('.')[0];
  const name=id=>kit.parts[id].name;
  const directions=[[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]];
  const directionNames=['Trên +Y','Dưới −Y','Phải +X','Trái −X','Trước +Z','Sau −Z'];
  const pinName=ref=>name(owner(ref))+' · '+ref.split('.')[1];
  const partList=()=>Object.keys(kit.parts).map(id=>[id,name(id)]);
  const current=()=>tab===0?state.poses[selected].p:wire()?.via[via];
  const message=s=>{find('#ed-status').textContent=s;};
  function save(){
    try {localStorage.setItem(key,snapshot());find('.ed-save').textContent='Đã lưu trên máy';}
    catch {find('.ed-save').textContent='Chưa lưu';message('Không lưu được trên máy. Hãy xuất JSON.');}
  }
  function record(before){
    if(before!==snapshot()){
      history.push(before);
      if(history.length>50)history.shift();
      future=[];
      save();
    }
  }
  function commit(before){
    record(before);
    refresh();
  }
  function focusPart(id){
    selected=id;tab=0;
    if(layer!==-1)layer=state.poses[id].tier;
  }
  function chooseWire(i){
    wireIndex=clamp(i,0,Math.max(0,state.wires.length-1));
    via=-1;
    if(wire()){from=wire().from;to=wire().to;}
  }
  function pinPicker(key,ref){
    const id=owner(ref);
    const meta=kit.info[ref],custom=state.calibration?.[ref];
    const pos=custom?.p??kit.pads[ref],n=custom?.n??meta.n;
    const dir=directions.findIndex(v=>v.every((a,i)=>a===n[i]));
    const options=directionNames.map((t,i)=>[i,t]);
    if(dir<0)options.unshift([-1,'Theo góc bo']);
    return `<div><div class="ed-row">${select(key+'Part',partList().filter(([id])=>Object.keys(kit.pads).some(r=>owner(r)===id)),id)}
    ${select(key,Object.keys(kit.pads).filter(r=>owner(r)===id).map(r=>[r,r.split('.')[1]]),ref)}</div>
    <small class="ed-pin-note"><b style="color:${meta.color}">${key==='from'?'A':'B'} · ${meta.label} · ${meta.kind}</b> · ${custom?'Đã chỉnh tay':meta.source}</small>
    <details class="ed-pin-config"><summary>Vị trí và hướng ra dây</summary>
    <small>Tọa độ mm so với tâm linh kiện ở góc 0°. Số đo thay đổi mọi dây dùng chân này.</small>
    <div class="ed-row">${pos.map((v,i)=>num(key+'Pad'+i,'XYZ'[i],v,-500,500)).join('')}</div>
    ${select(key+'Dir',options,dir)}
    <div class="ed-row">${btn('calibrate'+key,'Áp dụng')}${btn('default'+key,'Mặc định')}</div></details></div>`;
  }
  function tools(){
    const p=state.poses[selected],part=kit.parts[selected],f=state.frame;
    if(tab===0)return `
      ${select('part',partList(),selected)}
      <small>${part.virtual?'Nút phân phối dây, không chiếm chỗ.':sizeOf(part,p).join(' × ')+' mm · ngang × cao × dọc'}</small>
      ${xyz(p.p)}
      <div class="ed-row"><label>Tầng${select('tier',layerOptions,p.tier)}</label>${btn('rotate','Xoay ↻ '+p.turn*90+'°')}</div>
      <small>Đổi tầng sẽ đặt lại độ cao Y. Có thể nhập Y riêng. Đầu dây bám theo linh kiện, các điểm uốn giữ nguyên.</small>
      <div class="ed-row">${btn('related','Dây liên quan')}${btn('restore','Vị trí gốc')}</div>`;
    if(tab===2)return `
      <label>Hình dạng mặt đáy${select('shape',Object.entries(shapes),f.shape)}</label>
      <div class="ed-row">${num('w','Rộng',f.w,20,400)}${num('l','Dài',f.l,20,400)}${num('h','Cao',f.h,20,400)}</div>
      ${['oval','rect'].includes(f.shape)?'':num('r',f.shape==='taper'?'Thu mỗi bên đầu xe':'Kích thước góc',f.r,0,Math.min(f.w,f.l)/2)}
      ${num('wall','Thành, đáy và nắp (mm)',thickness(f),.8,3)}
      <div id="ed-envelope"></div>
      ${btn('autoFrame','Ôm bố cục · chữ nhật + 1 mm')}
      <div id="ed-ports"></div>
      <div class="ed-row">${btn('tray','Tải thân STL','class="primary"')}${btn('lid','Tải nắp STL')}</div>
      <small>Vỏ thử, chưa có trụ gá hoặc chốt giữ nắp. Kiểm tra lỗ, khe hở và cảnh báo trước khi in.</small>
      <small>Đơn vị mm. Chiều cao tính từ mặt đất đến nóc. Giữ nguyên vị trí linh kiện khi đổi khung. Bánh được phép nằm ngoài.</small>
      ${btn('frameReset','Khung gốc')}`;
    const w=wire();
    const linking=pinSide==='link';
    return `
      <div class="ed-legend">${['Nguồn','Mát / âm pin','Tín hiệu'].map((s,i)=>`<span style="background:${Object.values(pinColors)[i]}">${s}</span>`).join('')}</div>
      <div ${linking?'hidden':''} class="ed-route"><small id="ed-wire-warning"></small>
      ${w?select('wire',state.wires.map((v,i)=>[i,(i+1)+'. '+pinName(v.from)+' ↔ '+pinName(v.to)]),wireIndex):'<b>Chưa có dây</b>'}
      ${w?`<div class="ed-row"><b id="ed-length">≈ ${round(length(points(kit,state,w)))} mm</b><input aria-label="Màu dây" type="color" data-key="color" value="${w.color}">${btn('delete','Xóa dây')}</div>
      <div class="ed-row">${btn('bend','+ Điểm uốn')}${btn('straight','Nối thẳng')}</div>
      ${w.via.length?`<div class="ed-row">${select('via',[[-1,'Chọn điểm'],...w.via.map((_,i)=>[i,'Điểm '+(i+1)])],via)}${btn('remove','Bỏ điểm',via<0?'disabled':'')}</div>`:''}
      ${current()?xyz(current()):''}`:''}
      </div>
      ${linking?'':'<b>Hai đầu dây</b>'}
      ${linking?'<small>Kéo giữa hai nhãn để nối. Tắt Kéo dây để xem chiều dài và chỉnh điểm uốn.</small>':view3d?'<small>Chọn hai bo bên dưới rồi bật Kéo dây. Kéo từ tên chân hoặc chấm màu tới chân đích. Chạm Chân A hoặc B để chọn riêng từng đầu.</small>':''}
      ${pinPicker('from',from)}${pinPicker('to',to)}
      <small id="ed-preview-warning"></small>
      <div class="ed-row">${btn('add','+ Tạo dây','class="primary"')}${w&&!linking?btn('replace','Đổi hai đầu'):''}</div>
      <small>${pro?'Pro dùng vị trí chân và nút nguồn minh họa. ':''}Chiều dài theo đường gấp khúc, chưa cộng dây dư. Cảnh báo theo sơ đồ mẫu. Cần kiểm tra điện áp, dòng tải và chức năng chân trước khi cấp điện.</small>
      ${w&&!linking?btn('clear','Xóa toàn bộ dây'):''}`;
  }
  function refresh(){
    const scroller=find('aside'),offset=scroller.scrollTop;
    find('.ed-3d').hidden=!view3d;
    if(tab!==0&&mode==='turn')mode='plane';
    find('[data-key=mode] option[value=turn]').disabled=tab!==0;
    find('[data-key=mode]').value=mode;
    find('[data-key=cover]').value=cover;
    find('[data-key=mode]').hidden=tab===2||pinSide==='link';
    find('[data-key=cover]').hidden=pinSide==='link';
    for(const side of ['link','from','to']){
      const button=find('[data-do=pin'+side+']');
      button.hidden=tab!==1;
      button.setAttribute('aria-pressed',pinSide===side);
    }
    find('nav').innerHTML=tabs.map((t,i)=>btn('tab'+i,t,'aria-pressed="'+(tab===i)+'"')).join('');
    find('section').innerHTML=tools();
    if(pinSide==='link'&&tab===1){
      const box=find('section');
      for(const key of ['toPart','fromPart']){
        const picker=find('[data-key='+key+']').closest('.ed-row').parentElement;
        box.prepend(picker);
      }
      box.prepend(find('.ed-legend'));
    }
    if(pinSide&&pinSide!=='link'&&tab===1){
      const refs=Object.keys(kit.pads).filter(r=>owner(r)===pinBoard);
      const picks=refs.map(ref=>btn('pad',ref.split('.')[1],'data-ref="'+ref+'" style="--pin:'+kit.info[ref].color+'"')).join('');
      find('section').insertAdjacentHTML('afterbegin','<b>'+name(pinBoard)+'</b><div class="ed-pads">'+picks+'</div>');
    }
    find('[data-key=layer]').value=layer;
    find('[data-do=all]').setAttribute('aria-pressed',allWires);
    for(const key of ['in','out'])find('[data-do='+key+']').disabled=!!view3d;
    find('[data-do=three]').textContent=view3d?'Về 2D':'3D';
    find('[data-do=three]').setAttribute('aria-pressed',!!view3d);
    find('[data-do=undo]').disabled=!history.length;
    find('[data-do=redo]').disabled=!future.length;
    draw();
    scroller.scrollTop=offset;
  }
  function partSVG(id,bad){
    const part=kit.parts[id],{p:[x,,z],turn,tier}=state.poses[id];
    const [w,,l]=part.size;
    const active=tab===0&&id===selected;
    const color=bad.has(id)?'#bd2431':active?'#d84908':part.wheel?'#334155':colors[tier];
    const label=part.virtual?id:part.wheel?'Ø48':name(id).split(' · ')[0];
    const size=Math.min(3,l*.42,w/(label.length*.64));
    const art=ART[id];
    let body='';
    if(pro&&!part.wheel&&!part.virtual){
      const sideways=id==='devkit'||id==='rp2040';
      body=sideways?`<g transform="rotate(90)">${illustration(id,0,0,l*.96,w*.96)}</g>`:illustration(id,0,0,w*.96,l*.96);
    } else if(art&&!pro) body=drawPart(id,0,0,Math.min(w/art.w,l/art.h)*.94);
    const labelY=body?l*.5-size*.8:0;
    return `<g data-part="${id}" transform="translate(${x} ${-z}) rotate(${-90*turn})">
      <rect x="${-w/2}" y="${-l/2}" width="${w}" height="${l}" rx="${Math.min(2,l/4)}" fill="${color}" stroke="${active?'#ff9c44':'#fff'}" stroke-width="${active?1.3:.32}"/>
      ${body}${part.wheel?Array.from({length:7},(_,i)=>`<path d="M-10 ${-17+i*5}l20 5" stroke="#65758b" stroke-width="2"/>`).join(''):''}
      <text transform="rotate(${turn>=2?180:0})" y="${labelY+size*.34}" fill="white" font-weight="bold" font-size="${size}" text-anchor="middle" stroke="#10253c" stroke-width="${size*.4}" paint-order="stroke">${label}</text>
      </g>`;
  }
  function lineSVG(i){
    const w=state.wires[i],pts=points(kit,state,w);
    const active=tab===1&&wireIndex===i;
    const path=pts.map(([x,,z])=>x+','+(-z)).join(' ');
    return `<g data-line="${i}" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="${path}" stroke="${active?'white':'#102638'}" stroke-width="${active?1.7:.85}" opacity=".7"/>
      <polyline points="${path}" stroke="${w.color}" stroke-width="${active?1:.54}"/>
      ${active?`<polyline points="${path}" stroke="transparent" stroke-width="4"/>
        ${pts.map(([x,,z],j)=>`<circle ${j&&j<pts.length-1?'data-via="'+(j-1)+'"':''} cx="${x}" cy="${-z}" r="${via===j-1&&j?2:1.25}" fill="${!j||j===pts.length-1?'#192e40':'#eb640d'}" stroke="white" stroke-width=".48"/>`).join('')}`:''}
    </g>`;
  }
  function draw(){
    const f=state.frame,issues=inspect(kit,state);
    if(tab===2){
      const [w,h,l]=envelope(kit,state);
      find('#ed-envelope').innerHTML=`<b>Khối bao linh kiện · ${w} × ${l} × ${h} mm</b><small>Khung chữ nhật cùng tâm, chưa tính bánh, khe hở và thành vỏ.</small>`;
    }
    const checks=[...electricalIssues(kit,state.wires),...routingIssues(kit,state)];
    if(tab===1){
      const problem=electricalIssues(kit,[{from,to}])[0];
      find('#ed-preview-warning').textContent=problem?problem.msg.replace('Dây 1 · ',''):'';
    }
    const wireBad=new Set(checks.filter(o=>o.wire!=null).map(o=>o.wire));
    const bad=new Set(issues.flatMap(o=>o.ids));
    const boards=pinSide==='link'?[...new Set([owner(from),owner(to)])]:[pinBoard];
    const pin=tab===1&&pinSide&&view3d?{id:boards[0],boards,refs:[from,to],pair:pinSide==='link'}:null;
    const active=tab===1?wireIndex:-1;
    const ids=Object.keys(kit.parts).filter(id=>layer===-1||state.poses[id].tier===layer||pin?.boards.includes(id)||
      (tab===1&&wire()&&[owner(wire().from),owner(wire().to)].includes(id)));
    if(tab===0&&ids.includes(selected))ids.push(...ids.splice(ids.indexOf(selected),1));
    const links=state.wires.flatMap((w,i)=>i!==active&&allWires&&(ids.includes(owner(w.from))||ids.includes(owner(w.to)))?[i]:[]);
    if(active>=0&&wire()){
      links.push(active);
      for(const ref of [wire().from,wire().to]){
        const i=ids.indexOf(owner(ref));
        if(i>=0)ids.push(...ids.splice(i,1));
      }
    }
    if(pin?.pair){
      ids.splice(0,ids.length,...boards);
      links.length=0;
      state.wires.forEach((w,i)=>{
        if((allWires&&boards.includes(owner(w.from))&&boards.includes(owner(w.to)))||
           ([w.from,w.to].includes(from)&&[w.from,w.to].includes(to)&&from!==to))links.push(i);
      });
    }
    if(find('#ed-length')&&wire())find('#ed-length').textContent='≈ '+round(length(points(kit,state,wire())))+' mm';
    const svg=find('svg');
    let shell;
    if(view3d) shell=view3d.draw({state,ids,links,bad,selected:pin?.id??(tab===0?selected:null),index:active,via,mode,cover,wireBad,tab,pin});
    else {
      const width=(f.w+80)/zoom,height=(f.l+34)/zoom;
      svg.setAttribute('viewBox',[pan[0]-width/2,pan[1]-height/2,width,height].join(' '));
      svg.innerHTML=`<defs><pattern id="dots" width="5" height="5" patternUnits="userSpaceOnUse"><circle r=".27" cx="2.5" cy="2.5" fill="#96aaba"/></pattern></defs>
        <polygon points="${outline(f).map(([x,z])=>x+','+-z).join(' ')}" stroke="#263e53" stroke-width=".8" fill="#fcfdfe"/>
        <rect x="-1500" y="-1500" width="3000" height="3000" fill="url(#dots)"/>
        <path d="M-500 0H500M0 -500V500" stroke="#a0b6c4" stroke-width=".25" stroke-dasharray="2 2"/>
        <text text-anchor="middle" y="${-f.l/2-5}" font-weight="bold" font-size="3.6" fill="#466078">▲ TRƯỚC · ${f.w} × ${f.l} mm</text>
        ${ids.map(id=>partSVG(id,bad)).join('')}${links.map(lineSVG).join('')}`;
    }
    if(tab===2){
      const g=shell||shellGeometry(kit,state);
      find('#ed-ports').textContent='Lỗ tự tạo trên mặt phẳng · '+g.opened.length+(g.missing.length?' · Thiếu lỗ cho '+g.missing.map(name).join(', '):'');
      if(!shell){g.tray.dispose();g.lid.dispose();}
    }
    const hint=tab===2?'Đổi kích thước, chọn kiểu vỏ và tải STL':
      tab===1?'Chạm dây thêm điểm · Kéo chấm cam để uốn':'Kéo linh kiện để di chuyển';
    const help=pinSide==='link'?'Kéo từ nhãn chân A sang chân B để tạo dây · Đỏ nguồn, đen mát, xanh tín hiệu':pin?'Chọn '+(pinSide==='from'?'đầu A':'đầu B')+' · '+name(pin.id)+' · Chạm tên chân':
      view3d&&mode==='height'&&tab!==2?'Kéo dọc để chỉnh Y · Kéo nền để xoay':
      view3d&&mode==='turn'?'Kéo trái hoặc phải trên linh kiện để xoay từng 90°':
      view3d&&mode==='orbit'?'Kéo xoay góc nhìn · Chụm để thu phóng':
      hint+(view3d?' · Kéo nền để xoay':' · Lưới 5 mm');
    find('footer').textContent=help;
    const warnings=[...issues,...checks];
    const wireWarning=checks.find(o=>o.wire===active);
    const notice=find('#ed-wire-warning');
    if(notice)notice.textContent=wireWarning?describe(wireWarning):'';
    function describe(o){
      return o.msg+(o.ids.length?' · '+o.ids.map(name).join(' / '):'');
    }
    find('#ed-count').hidden=!!pin||!warnings.length;
    find('#ed-count').textContent=warnings.length+' cảnh báo ›';
    const expanded=find('#ed-check details')?.open;
    const check=find('#ed-check');
    const html=`<summary>${issues.length} lỗi bố trí · ${checks.length} cảnh báo vỏ và dây</summary>
      <small>Ước tính theo hộp bao và tâm dây, kể cả vùng rỗng trên bo và vị trí lỗ vỏ. Chưa xét độ nghiêng, bán kính uốn hay chân thực của Pro.</small>
      ${warnings.map(o=>btn('issue',describe(o),'class="ed-alert" '+(o.wire!=null?'data-index="'+o.wire+'"':'data-id="'+o.ids[0]+'"'))).join('')}`;
    if(check.dataset.last!==html){
      check.dataset.last=html;
      check.innerHTML='<details '+(expanded?'open':'')+'>'+html+'</details>';
    }
  }
  // One history entry per gesture. The preview owns the camera and ray tests.
  function edit3d(hit){
    const before=snapshot();
    if(pinSide&&tab===1){
      if(hit.cancelPin){refresh();return;}
      if(hit.link){
        [from,to]=hit.link;
        pinSide='link';refresh();
        action('add');return;
      }
      if(pinSide==='link'){
        if(hit.ref){
          if(owner(hit.ref)===owner(from))from=hit.ref;
          else to=hit.ref;
          message('Đã chọn '+pinName(hit.ref));
        }else if(hit.part&&Object.keys(kit.pads).some(r=>owner(r)===hit.part)){
          to=Object.keys(kit.pads).find(r=>owner(r)===hit.part);
        }
        refresh();return;
      }
      if(hit.ref){
        if(pinSide==='from')from=hit.ref;else to=hit.ref;
        message('Đã chọn '+pinName(hit.ref));
        pinSide='';
      }else if(hit.part){
        if(!Object.keys(kit.pads).some(ref=>owner(ref)===hit.part))return message('Linh kiện này không có chân dây.');
        pinBoard=hit.part;find('aside').scrollTop=0;
      }
      refresh();return;
    }
    if(hit.part)focusPart(hit.part);
    else if(hit.via!=null)via=hit.via;
    else if(hit.index!==wireIndex){chooseWire(hit.index);refresh();return;}
    else {
      if(wire().via.length>=100)return message('Đã đủ 100 điểm uốn.');
      via=hit.step;
      wire().via.splice(via,0,hit.point.map(round));
    }
    const target=current(),p=target.slice(),startTurn=state.poses[selected].turn;
    find('aside').scrollTop=0;
    refresh();
    return {p,move(delta,dx){
      if(mode==='turn'&&tab===0){
        const turn=((startTurn+Math.round(dx/44))%4+4)%4;
        if(state.poses[selected].turn!==turn){state.poses[selected].turn=turn;refresh();}
        return;
      }
      for(const k of mode==='height'?[1]:[0,2]){
        const v=clamp(p[k]+delta[k],-500,500);
        target[k]=round(snap?Math.round(v/snap)*snap:v);
        find('[data-key=pos'+k+']').value=target[k];
      }
      draw();
    },finish(cancel){
      if(cancel){state=JSON.parse(before);via=-1;}
      commit(before);
    }};
  }
  function addBend(i){
    const w=wire(),pts=points(kit,state,w);
    if(w.via.length>=100)return message('Tối đa 100 điểm uốn mỗi dây.');
    via=i;
    w.via.splice(i,0,pts[i].map((v,k)=>round((v+pts[i+1][k])/2)));
  }
  function toggle3d(){
    const svg=find('svg');
    pinSide='';
    if(view3d){view3d.dispose();view3d=null;svg.style.display='';}
    else {
      try{view3d=preview(find('.ed-map'),kit,edit3d);svg.style.display='none';}
      catch(err){console.error(err);message('Không mở được 3D, đang dùng bản 2D.');}
    }
  }
  function resetView(){pan=[0,0];zoom=1;}
  function action(key,el){
    const before=snapshot();
    const p=state.poses[selected];
    message('');
    if(key==='pad'){edit3d({ref:el.dataset.ref});return;}
    if(key.startsWith('calibrate')||key.startsWith('default')){
      const side=key.endsWith('from')?'from':'to',ref=side==='from'?from:to;
      if(key.startsWith('default')){if(state.calibration)delete state.calibration[ref];}
      else {
        const inputs=[0,1,2].map(i=>find('[data-key='+side+'Pad'+i+']'));
        if(inputs.some(e=>!e.value||!e.validity.valid))return message('Nhập đủ ba tọa độ từ −500 đến 500 mm.');
        const dir=Number(find('[data-key='+side+'Dir]').value);
        state.calibration??={};
        state.calibration[ref]={p:inputs.map(e=>Number(e.value)),n:directions[dir]??kit.info[ref].n};
      }
      commit(before);message('Đã cập nhật '+pinName(ref));return;
    }
    if(!key.startsWith('pin')&&!['in','out','fit','all','add','replace'].includes(key))pinSide='';
    if(key.startsWith('tab')){
      tab=Number(key.at(-1));
      if(tab===0&&layer>=0&&p.tier!==layer){
        const first=Object.keys(kit.parts).find(id=>state.poses[id].tier===layer);
        if(first)selected=first;
        else layer=-1;
      }
      find('aside').scrollTop=0;
    }
    switch(key){
      case 'close':dialog.close();return;
      case 'all':allWires=!allWires;break;
      case 'three':toggle3d();prefer3d=!!view3d;break;
      case 'pinlink':
        pinSide=pinSide==='link'?'':'link';mode='plane';find('aside').scrollTop=0;break;
      case 'pinfrom':case 'pinto':{
        const side=key.slice(3);
        pinSide=pinSide===side?'':side;
        pinBoard=owner(side==='from'?from:to);mode='plane';find('aside').scrollTop=0;break;
      }
      case 'tray':case 'lid':{
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([exportShell(kit,state,key)],{type:'model/stl'}));
        a.download=state.model+'-'+(key==='tray'?'than':'nap')+'.stl';
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500);return;
      }
      case 'autoFrame':state.frame=fitFrame(kit,state);resetView();break;
      case 'fit':resetView();view3d?.fit();break;
      case 'in':case 'out':zoom=clamp(zoom*(key==='in'?1.25:.8),.2,10);break;
      case 'rotate':p.turn=(p.turn+1)%4;break;
      case 'warnings':{
        const details=find('#ed-check details');
        details.open=true;
        find('aside').scrollTop+=details.getBoundingClientRect().top-find('nav').getBoundingClientRect().bottom-8;
        return;
      }
      case 'issue':
        if(el.dataset.index!=null){tab=1;chooseWire(Number(el.dataset.index));}
        else focusPart(el.dataset.id);
        resetView();find('aside').scrollTop=0;break;
      case 'restore':state.poses[selected]=structuredClone(kit.initial.poses[selected]);focusPart(selected);break;
      case 'frameReset':state.frame={...kit.initial.frame};resetView();break;
      case 'related':{
        const i=state.wires.findIndex(w=>[owner(w.from),owner(w.to)].includes(selected));
        tab=1;
        if(i>=0)chooseWire(i);
        else {
          const ref=Object.keys(kit.pads).find(r=>owner(r)===selected);
          if(ref)from=ref;
          message('Linh kiện chưa có dây.');
        }
        break;
      }
      case 'add':case 'replace':{
        if(from===to)return message('Hãy chọn hai chân khác nhau.');
        if(state.wires.some((w,i)=>(key==='add'||i!==wireIndex)&&[w.from,w.to].includes(from)&&[w.from,w.to].includes(to)))return message('Hai chân này đã nối.');
        const remaining=state.wires.filter((_,i)=>key==='add'||i!==wireIndex);
        const issues=electricalIssues(kit,[...remaining,{from,to}]);
        const unsafe=issues.find(o=>o.wire===remaining.length);
        if(unsafe){
          message('Chưa nối '+pinName(from)+' ↔ '+pinName(to)+'. '+unsafe.msg.split(' · ').slice(1).join(' · '));
          find('aside').scrollTop=0;return;
        }
        if(key==='add'){
          if(state.wires.length>=500)return message('Đã đủ 500 dây.');
          const via=[from,to].map(ref=>{
            const n=exitVector(kit,state,ref);
            return endpoint(kit,state,ref).map((v,i)=>clamp(round(v+3*n[i]),-500,500));
          });
          state.wires.push({from,to,color:kit.info[from].color,via});
          chooseWire(state.wires.length-1);
        } else Object.assign(wire(),{from,to});
        message('Đã nối '+pinName(from)+' ↔ '+pinName(to));
        find('aside').scrollTop=0;
        break;
      }
      case 'clear':
        if(!confirm('Xóa toàn bộ dây trong thiết kế này? Có thể hoàn tác.'))return;
        state.wires=[];chooseWire(0);break;
      case 'delete':state.wires.splice(wireIndex,1);chooseWire(wireIndex);break;
      case 'straight':wire().via=[];via=-1;break;
      case 'bend':addBend(via<0?wire().via.length:via+1);break;
      case 'remove':wire().via.splice(via,1);via=-1;break;
      case 'undo':case 'redo':{
        const undo=key==='undo',src=undo?history:future;
        if(!src.length)return;
        (undo?future:history).push(before);
        state=JSON.parse(src.pop());chooseWire(wireIndex);
        if(tab===0)focusPart(selected);
        save();refresh();return;
      }
      case 'reset':
        if(!confirm('Khôi phục bố cục và dây gốc của '+title(pro)+'?'))return;
        state=structuredClone(kit.initial);chooseWire(0);resetView();focusPart(pro?'devkit':'s3zero');break;
      case 'export':{
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([before],{type:'application/json'}));
        a.download='robot-'+state.model+'-design.json';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),2000);return;
      }
      case 'import':find('input[type=file]').click();return;
    }
    commit(before);
    if(['autoFrame','frameReset','reset'].includes(key))view3d?.fit();
  }
  function change(el){
    const k=el.dataset.key;
    if(!k||/^(from|to)(Pad|Dir)/.test(k))return;
    const before=snapshot(),p=state.poses[selected],f=state.frame;
    const v=el.value,n=Number(v);
    message('');
    if(el.type==='number'&&(v===''||!el.validity.valid)){
      message('Nhập số từ '+el.min+' đến '+el.max+'.');refresh();return;
    }
    if(k.startsWith('pos')&&current())current()[Number(k.at(-1))]=n;
    if(['w','h','l','r'].includes(k)){f[k]=n;f.r=Math.min(f.r,f.w/2,f.l/2);}
    if(k!=='cover'&&k!=='layer'&&!(pinSide==='link'&&/^(from|to)/.test(k)))pinSide='';
    switch(k){
      case 'mode':mode=v;break;
      case 'cover':cover=v;break;
      case 'wall':f.wall=n;break;
      case 'shape':f.shape=v;break;
      case 'part':focusPart(v);break;
      case 'layer':layer=n;
        if(n!==-1&&p.tier!==n)selected=Object.keys(kit.parts).find(id=>state.poses[id].tier===n)??selected;
        break;
      case 'snap':snap=n;break;
      case 'tier':p.tier=n;p.p[1]=(pro?[15.5,39.5,60.5]:[14,34,49])[n]+kit.parts[selected].size[1]/2;layer=n;break;
      case 'wire':chooseWire(n);break;
      case 'via':via=n;break;
      case 'color':wire().color=v;break;
      case 'from':from=v;break;
      case 'to':to=v;break;
      case 'fromPart':from=Object.keys(kit.pads).find(r=>owner(r)===v);break;
      case 'toPart':to=Object.keys(kit.pads).find(r=>owner(r)===v);break;
    }
    if(el.type==='number'&&before!==snapshot()){
      record(before);draw();if(['w','h','l'].includes(k))view3d?.fit();
      find('[data-do=undo]').disabled=false;
      find('[data-do=redo]').disabled=true;
      const r=find('[data-key=r]');
      if(r){r.max=Math.min(f.w,f.l)/2;r.value=f.r;}
      return;
    }
    commit(before);
  }
  function pointer(e){
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(find('svg').getScreenCTM().inverse());
    return [pt.x,0,-pt.y];
  }
  function start(e){
    if(drag||e.button!==0)return;
    const pt=pointer(e),before=snapshot();
    const {part,line,via:point}=e.target.closest('[data-part],[data-line],[data-via]')?.dataset||{};
    let target;
    if(point!=null){via=Number(point);target=current();}
    else if(line!=null){
      if(tab===1&&wireIndex===Number(line)){
        const pts=points(kit,state,wire());
        let best=Infinity,idx=0,t=0;
        for(let i=0;i<pts.length-1;i++){
          const [x,,z]=diff(pts[i+1],pts[i]),[a,,b]=diff(pt,pts[i]);
          const u=clamp((x*a+z*b)/(x*x+z*z||1),0,1);
          const d=Math.hypot(a-u*x,b-u*z);
          if(d<best){idx=i;best=d;t=u;}
        }
        if(wire().via.length>=100)return message('Đã đủ 100 điểm uốn.');
        addBend(idx);
        target=current();
        target.splice(0,3,...pts[idx].map((a,k)=>round(a+t*(pts[idx+1][k]-a))));
      }else {tab=1;chooseWire(Number(line));}
    } else if(part&&tab===0){focusPart(part);target=current();}
    drag={id:e.pointerId,before,pt,target,original:target?.slice(),pan:!target&&line==null};
    find('svg').setPointerCapture(e.pointerId);
    refresh();
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    const [dx,,dz]=diff(pointer(e),drag.pt);
    if(drag.target){
      for(const [i,delta] of [[0,dx],[2,dz]]){
        const value=clamp(drag.original[i]+delta,-500,500);
        drag.target[i]=round(snap?Math.round(value/snap)*snap:value);
        find('[data-key=pos'+i+']').value=drag.target[i];
      }
    }else if(drag.pan){pan[0]-=dx;pan[1]+=dz;}
    draw();
  }
  function finish(e){
    if(!drag||drag.id!==e.pointerId)return;
    const before=drag.before;drag=null;commit(before);
  }
  dialog.addEventListener('click',e=>{
    const el=e.target.closest('[data-do]');
    if(el)action(el.dataset.do,el);
  });
  dialog.addEventListener('change',async e=>{
    const el=e.target;
    if(el.type!=='file')return change(el);
    const file=el.files[0];el.value='';
    if(!file)return;
    try{
      if(file.size>6000000)throw Error();
      const imported=validate(kit,JSON.parse(await file.text()));
      const before=snapshot();state=imported;chooseWire(0);resetView();focusPart(selected);commit(before);message('Đã nhập thiết kế.');
    }catch{message('Không đọc được tệp. Kiểm tra định dạng JSON và phiên bản xe.');}
  });
  dialog.addEventListener('close',()=>{
    if(view3d)toggle3d();
    if(drag)record(drag.before);
    drag=null;
    const url=new URL(location.href);
    if(url.searchParams.get('xem')==='design'){url.searchParams.delete('xem');window.history.replaceState(null,'',url);}
  });
  document.getElementById('open-design').onclick=()=>{
    onOpen();
    if(!kit){
      kit=designKit(pro);
      state=structuredClone(kit.initial);
      focusPart(pro?'devkit':'s3zero');chooseWire(0);
      dialog.innerHTML=`<header><strong>Thiết kế · ${title(pro)}</strong><span class="ed-save">Lưu tự động</span>
        ${btn('undo','↶','aria-label="Hoàn tác" title="Hoàn tác"')}${btn('redo','↷','aria-label="Làm lại" title="Làm lại"')}${btn('close','Đóng ×')}</header>
        <div class="ed-stage"><div class="ed-bar">${select('layer',[[-1,'Mọi tầng'],...layerOptions],layer)}
        ${btn('three','3D')}${btn('in','+','aria-label="Phóng to"')}${btn('out','−','aria-label="Thu nhỏ"')}${btn('fit','Vừa')}${btn('all','Hiện dây')}</div>
        <div class="ed-3d" hidden>
          ${select('mode',[['plane','Kéo ngang XZ'],['height','Nâng hạ Y'],['turn','Xoay linh kiện'],['orbit','Xoay cảnh']],mode)}
          ${btn('pinlink','Kéo dây')}${btn('pinfrom','Chân A')}${btn('pinto','Chân B')}
          ${select('cover',[['glass','Vỏ trong'],['open','Mở nắp'],['closed','Đóng vỏ'],['hidden','Ẩn vỏ']],cover)}
        </div>
        <div class="ed-map"><svg xmlns="http://www.w3.org/2000/svg" aria-label="Bản vẽ nhìn từ trên"></svg><button id="ed-count" data-do="warnings" hidden></button></div><footer></footer></div>
        <aside><nav></nav><div id="ed-status" role="status"></div><section></section>
        <div id="ed-check"></div>
        <label>Bước kéo${select('snap',[[0,'Tự do'],[.5,'0,5 mm'],[1,'1 mm'],[5,'5 mm']],snap)}</label>
        <div class="ed-row">${btn('export','Xuất JSON')}${btn('import','Nhập JSON')}</div>
        <input hidden type="file" accept=".json,application/json">
        <small>Lưu riêng trên trình duyệt này. Lỗ và vỏ 3D dùng để thử kích thước. Mô phỏng và sơ đồ gốc giữ nguyên.</small>
        ${btn('reset','Khôi phục mẫu gốc')}</aside>`;
      try{
        const saved=localStorage.getItem(key);
        if(saved){state=validate(kit,JSON.parse(saved));focusPart(selected);chooseWire(0);find('.ed-save').textContent='Đã mở bản lưu';}
      }catch{message('Không đọc được bản lưu. Đang dùng mẫu gốc.');}
      const svg=find('svg');
      svg.onpointerdown=start;svg.onpointermove=move;
      svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=finish;
      svg.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.2,10);draw();};
    }
    dialog.showModal();if(prefer3d)toggle3d();refresh();
  };
  return dialog;
}
