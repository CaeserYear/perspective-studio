const overlay=$('overlay'),over=overlay.getContext('2d');
const basisNow=()=>basis(state.cam,cv.width,cv.height);
const placement=()=>['line','wall','room','box','point'].includes(tool);
const fromEvent=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height];};
const objectPoint=(B,P)=>{const c=B.toCam(P);return c[2]>=B.near?B.screen(c):null;};
const inBounds=P=>P&&P.every(x=>Number.isFinite(x)&&Math.abs(x)<=500);
const snapped=x=>state.view.snap?snapNum(Math.round(x/state.grid.step)*state.grid.step,6):x;
function sizeStage(){
 const [w,h]=state.res,box=$('workspace'),pad=focus?0:Math.min(24,Math.floor(box.clientWidth*.021));
 const scale=Math.min((box.clientWidth-pad*2)/w,(box.clientHeight-pad*2)/h);
 if(scale<=0)return;
 $('mat').style.width=w*scale+'px';$('mat').style.height=h*scale+'px';
 const s=Math.min(2880/Math.max(w,h),scale*Math.max(window.devicePixelRatio||1,1.5));
 for(const c of [cv,overlay]){
   const W=Math.round(w*s),H=Math.round(h*s);
   if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
 }
}
function draw(){
 sizeStage();const B=basisNow();
 ctx.clearRect(0,0,B.w,B.h);
 Renderer.paint(ctx,B,state.objects,{style:state.view.style,width:state.view.width,selected:playing||focus?-1:state.active,accent:'#e4761d'});
 paintOverlay(B);
}
function wallBetween(P,Q,k='wall'){
 const d=sub(Q,P),w=Math.hypot(d[0],d[2]),mid=mul(add(Q,P),.5);
 return {...obj(k,mid[0],mid[2],mid[1],wrapAngle(Math.atan2(-d[2],d[0])/R)),w,h:state.build.height,d:state.build.thick};
}
function roomBetween(P,Q,B){
 const x=Math.min(P[0],Q[0]),z=Math.min(P[2],Q[2]),X=Math.max(P[0],Q[0]),Z=Math.max(P[2],Q[2]),y=P[1];
 const w=X-x,d=Z-z,cx=(x+X)/2,cz=(z+Z)/2,T=state.build.thick;
 const cfg=state.build,H=cfg.height,parts=[];
 const floor=(bottom)=>({...obj('slab',cx,cz,bottom),w:w+T,d:d+T,h:T});
 if(cfg.floor)parts.push({...floor(y-T),name:'房间 · 地板'});
 if(cfg.roof)parts.push({...floor(y+H),name:'房间 · 顶面'});
 const dx=B.eye[0]-cx,dz=B.eye[2]-cz;
 const open=cfg.closed?-1:Math.abs(dx)>Math.abs(dz)?(dx>0?1:3):(dz>0?2:0);
 const corners=[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]];
 for(let i=0;i<4;i++){
   if(i===open)continue;
   const wall=wallBetween(corners[i],corners[(i+1)%4]);
   wall.w+=i%2===0?T:-T;
   if(i%2&&open%2===0){wall.w+=T;wall.z+=open===0?-T*.5:T*.5;}
   parts.push({...wall,name:'房间 · '+['后墙','右墙','前墙','左墙'][i]});
 }
 return parts;
}
function chooseLine(B,p){
 const opt=state.build.axis;
 const {line}=Guide.nearest(shownLines,p,opt==='free'?'auto':opt);
 if(!line)return null;
 const point=groundAt(B,Guide.onLine(p,line.L),state.grid.y);
 if(!inBounds(point))return null;
 return {P:point,a:line.a};
}
function atPlane(B,p,start=null){
 const y=state.grid.y;
 let a=state.build.axis,base=pin?.P||start,q=p;
 const lock=tool==='wall'&&base&&(pin||a!=='free');
 if(lock){
   if(pin)a=pin.a;
   if(a==='auto'){
     const candidates=['x','z'].map(a=>({a,L:Guide.through(B,base,a),top:0,bottom:B.h}));
     a=Guide.nearest(candidates,p).line?.a||'x';
   }
   q=Guide.onLine(p,Guide.through(B,base,a));
 }
 const P=groundAt(B,q,y);
 if(!inBounds(P))return null;
 P[0]=lock&&a==='z'?base[0]:snapped(P[0]);P[2]=lock&&a==='x'?base[2]:snapped(P[2]);P[1]=y;
 // Avoid a rounded point behind the camera, near the horizon or past the work area.
 return objectPoint(B,P)&&inBounds(P)?P:null;
}
function preview(B,p){
 if(tool==='line')return chooseLine(B,p);
 if(tool==='box'||tool==='point'){
   const data=Position.locate(B,p);if(!data)return null;
   if(tool==='box')data.parts=Catalogue.pieces(kind,data.P);
   return data;
 }
 const P=atPlane(B,p,anchor);
 if(!P)return null;
 if(!anchor)return {P};
 const [w,,d]=sub(anchor,P).map(Math.abs);
 if(tool==='room'){
   if(Math.min(w,d)<=state.build.thick+.04||Math.max(w,d)+state.build.thick>500)return {P};
   return {P,parts:roomBetween(anchor,P,B),label:snapNum(w,2)+' × '+snapNum(d,2)+' m'};
 }
 const length=Math.hypot(w,d);
 if(length<.05||length>500)return {P};
 return {P,parts:[wallBetween(anchor,P,state.build.wall)],label:snapNum(length,2)+' m'};
}
function paintOverlay(B=basisNow()){
 const g=over,k=B.w/1920;g.clearRect(0,0,B.w,B.h);$('measure').textContent='';
 if(focus||playing){shownLines=[];return;}
 shownLines=Guide.paint(g,B,state,tool==='line');
 Position.mark(B,g);
 if(!placement())return;
 const drawLine=(seg,color,width=2.5)=>{
   if(!seg)return;
   g.strokeStyle=color;g.lineWidth=k*width;g.beginPath();g.moveTo(...seg[0]);g.lineTo(...seg[1]);g.stroke();
 };
 const guideLine=(P,a,color)=>drawLine(Guide.clip(B,Guide.through(B,P,a)),color);
 const mark=(P,c)=>{
   const q=objectPoint(B,P);if(!q)return;
   g.beginPath();g.arc(...q,k*7,0,2*Math.PI);g.strokeStyle='white';g.lineWidth=2*k;g.fillStyle=c;g.fill();g.stroke();
 };
 const data=hover?preview(B,hover):null;
 if(pin||tool==='line'&&data){
   const t=pin||data;guideLine(t.P,t.a,'#f18b25');
 }
 const P=anchor||data?.P;
 if(P&&['room','wall'].includes(tool)&&!pin){
   for(const a of ['x','z'])if(tool==='room'||state.build.axis===a||state.build.axis==='auto')guideLine(P,a,Guide.cols[a]+'c2');
 }
 if(anchor)mark(anchor,'#e88712');
 if(!data)return;
 if(data.parts){
   g.save();g.globalAlpha=.73;
   Renderer.paint(g,B,data.parts,{style:'lines',width:3.5,selected:0,accent:'#ed7d17'});g.restore();
   if(tool==='room'){
     const a=anchor,b=data.P,c=[b[0],a[1],a[2]],d=[a[0],a[1],b[2]];
     const pts=[a,c,b,d].map(v=>objectPoint(B,v));
     if(pts.every(Boolean)){g.beginPath();for(const v of pts)g.lineTo(...v);g.closePath();g.fillStyle='#ffaa2d32';g.fill();}
   }
 }
 mark(data.P,'#f08018');
 if(data.label){
   const el=$('measure'),r=cv.getBoundingClientRect();
   el.textContent=data.label;
   el.style.left=clamp(hover[0]/B.w*r.width+12,0,r.width-el.offsetWidth)+'px';
   el.style.top=clamp(hover[1]/B.h*r.height-32,0,r.height-el.offsetHeight)+'px';
 }
}
function stageClick(p){
 const B=basisNow();
 if(!placement()){
   const i=Renderer.pick(B,state.objects,p);
   if(tool==='move'){state.active=i;refresh();}
   else if(tool==='select')selectObject(i);
   return;
 }
 const data=preview(B,p);
 if(!data){msg('请点在工作面内。平视时，试试视平线下方。');return;}
 if(tool==='point'){Position.click(data);return;}
 if(tool==='box'){Catalogue.put(data.P);return;}
 if(tool==='line'){
   pin=data;tool='wall';hover=null;refresh();msg('已锁定 '+pin.a.toUpperCase()+' 向透视线。沿橙线点两次画墙。');return;
 }
 if(!anchor&&tool!=='box'){
   anchor=data.P;showTip();paintOverlay(B);return;
 }
 if(!data.parts){msg('两个落点太近或跨度过大。请换个终点，或减小格距。');return;}
 if(pushObjects(data.parts))msg(data.parts.length>1?'房间已建好。点击任意墙面可改成门洞或窗。':'已放置。可在右侧调整尺寸。');
}
function recordCameraStart(){
 checkpoint();
 if(state.frame>1&&!state.keys.length)state.keys.push({frame:1,cam:{...state.cam},curve:[...EASE]});
}
function cameraChanged(){
 setKey();updateTop();syncFields();timelineSync();draw();persist();
}
function navigate(dx,dy,pan){
 const c=state.cam;
 if(pan){
   const B=basisNow(),k=c.dist/B.f*B.w/cv.getBoundingClientRect().width;
   const P=add(mul(B.rt,-dx*k),mul(B.up,dy*k));
   ['tx','ty','tz'].forEach((key,i)=>c[key]=clamp(c[key]+P[i],i===1?-100:-500,500));
 }else{
   c.yaw=wrapAngle(c.yaw-dx*.28);c.pitch=clamp(c.pitch+dy*.24,-87,87);
 }
 cameraChanged();
}
function toggleFocus(){
 focus=!focus;document.body.classList.toggle('focus',focus);$('exitClean').hidden=!focus;
 draw();timelineSync();
}
function initStage(){
 cv.oncontextmenu=e=>e.preventDefault();
 cv.onpointerdown=e=>{
   if(focus||drag||e.button>2)return;
   e.preventDefault();cv.focus({preventScroll:true});stopPlay();draw();
   const x=e.clientX,y=e.clientY,p=fromEvent(e),B=basisNow();
   let act=e.shiftKey||e.button===1?'pan':e.button===2||tool==='orbit'?'orbit':placement()?'draw':tool==='move'?'move':'select';
   const hit=act==='move'||act==='select'?Renderer.pick(B,state.objects,p):-1;
   if(act==='move'&&hit<0)act=state.active>=0?'move':'orbit';
   const objIndex=hit>=0?hit:state.active;
   const o=state.objects[objIndex];
   drag={id:e.pointerId,x,y,sx:x,sy:y,p,moved:false,act,hit,objIndex,alt:e.altKey,start:o?{...o}:null,base:o?objectPoint(B,[o.x,o.y,o.z]):null};
   cv.setPointerCapture(e.pointerId);
 };
 cv.onpointermove=e=>{
   if(focus)return;
   const p=fromEvent(e);
   if(!drag){
     if(placement()&&!playing){hover=p;paintOverlay();}
     return;
   }
   const d=drag;if(d.id!==e.pointerId)return;
   const x=e.clientX,y=e.clientY;
   if(!d.moved){
     if(Math.hypot(x-d.sx,y-d.sy)<3)return;
     d.moved=true;
     if(state.view.lockView&&['select','pan','orbit'].includes(d.act)){d.act='locked';return;}
     if(d.act==='select')d.act='orbit';
     if(d.act==='pan'||d.act==='orbit')recordCameraStart();
     else if(d.act==='move'){checkpoint();state.active=d.objIndex;renderPanel();}
     else if(!anchor&&['wall','room'].includes(tool)){
       anchor=atPlane(basisNow(),d.p);d.invalid=!anchor;
     }
     showTip();
   }
   if(d.act==='orbit'||d.act==='pan')navigate(x-d.x,y-d.y,d.act==='pan');
   else if(d.act==='move'&&d.start){
     const B=basisNow(),o=activeObj();
     // Use the object's foot as the screen handle. A cursor on the
     // horizon has no finite ray intersection with the ground.
     const dep=Math.max(B.near,B.toCam([d.start.x,d.start.y,d.start.z])[2]);
     const k=dep/B.f*B.w/cv.getBoundingClientRect().width;
     if(d.alt){
       o.y=clamp(snapped(d.start.y-(y-d.sy)*k),-100,500);
     }else{
       // Use a local derivative instead of ray-casting across the
       // horizon during a drag. A straight stroke stays monotone.
       const delta=sub(p,d.p),t=1/Math.max(1,Math.hypot(...delta));
       const handle=d.base&&add(d.base,mul(delta,t));
       const q=handle&&groundAt(B,handle,d.start.y);
       const rel=unit([B.fwd[0],0,B.fwd[2]]);
       const fallback=add(mul(B.rt,(x-d.sx)*k),mul(rel,-(y-d.sy)*k));
       let dx=fallback[0],dz=fallback[2];
       if(q&&B.toCam(q)[2]>B.near){
          const ux=(q[0]-d.start.x)/t,uz=(q[2]-d.start.z)/t;
          const ratio=Math.hypot(ux,uz)/Math.max(1e-7,Math.hypot(...fallback));
          const weight=clamp((12-ratio)/6,0,1);
          dx+=(ux-dx)*weight;dz+=(uz-dz)*weight;
       }
       o.x=clamp(snapped(d.start.x+dx),-500,500);o.z=clamp(snapped(d.start.z+dz),-500,500);
     }
     if(!d.alt){
       const target=state.view.snap&&Position.near(B,p);
       if(target){
         const moved=Position.align({...o},target.P);
         if(inBounds([moved.x,moved.y,moved.z])&&moved.y>=-100)Object.assign(o,moved);
       }else{
         o.y=d.start.y;
         if(state.view.follow&&!Terrain.kinds.includes(o.k)&&!['slab','road','mountain'].includes(o.k)){
           const ys=state.objects.filter(t=>t.visible!==false&&Terrain.kinds.includes(t.k)).map(t=>Terrain.height(t,o.x,o.z)).filter(y=>y!=null);
           if(ys.length)o.y=clamp(snapNum(Math.max(...ys),5),-100,500);
         }
       }
     }
     syncFields();draw();persist();
   }else if(d.act==='draw'){hover=p;paintOverlay();}
   d.x=x;d.y=y;
 };
 cv.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const d=drag;drag=null;
   if(d.invalid)msg('起点无法落在工作面，请从地面开始。');
   else if(d.act==='draw'||(!d.moved&&e.button===0&&!e.shiftKey&&['select','move'].includes(d.act)))stageClick(fromEvent(e));
   showTip();persist();
 };
 cv.onlostpointercapture=cv.onpointercancel=()=>{drag=null;showTip();};
 cv.onpointerleave=()=>{if(!drag&&hover){hover=null;paintOverlay();}};
 let lastWheel=-1000,wheelFrame=null,wheelCam=null,wheelFov=false,pinch=0;
 cv.addEventListener('wheel',e=>{
   e.preventDefault();if(pinch||focus||drag||state.view.lockView)return;
   const now=performance.now();
   if(now-lastWheel>320||playing||wheelFrame!==state.frame||wheelCam!==state.cam||wheelFov!==e.altKey)recordCameraStart();
   wheelFrame=state.frame;wheelCam=state.cam;wheelFov=e.altKey;
   lastWheel=now;
   const z=Math.exp(clamp(e.deltaY*(e.deltaMode===1?.028:.0025),-.35,.35));
   const c=state.cam;
   if(e.altKey)c.fov=clamp(c.fov*z,20,115);
   else c.dist=clamp(c.dist*z,.12,500);
   cameraChanged();
 },{passive:false});
 cv.addEventListener('gesturestart',e=>{e.preventDefault();if(!focus&&!state.view.lockView){recordCameraStart();pinch=state.cam.dist;}},{passive:false});
 cv.addEventListener('gesturechange',e=>{e.preventDefault();if(pinch&&e.scale>0){state.cam.dist=clamp(pinch/e.scale,.12,500);cameraChanged();}},{passive:false});
 cv.addEventListener('gestureend',e=>{e.preventDefault();pinch=0;},{passive:false});
}
