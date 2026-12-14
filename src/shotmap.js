// Orthographic camera editor. The side plane freezes its horizontal axis
// when entered, so moving either handle never turns the map under the cursor.
const ShotMap=(()=>{
 const eye=c=>typeof Motion.eye==='function'?Motion.eye(c):basis(c,960,540).eye;
 const target=c=>[c.tx,c.ty,c.tz];
 const amber='#ffb856',aqua='#50dfd3',ink='#12171e',pi=Math.PI;
 const flatTypes=new Set(['ground','soil','turf','hill','field','forestFloor','plateau','slab','road','crossing','mountain']);
 const walls=new Set(['wall','roomWall','doorway','slidingWindow','door','window','rail']);
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function pleasant(n){
   const k=10**Math.floor(Math.log10(n));
   return k*([1,2,5,10].find(m=>k*m>=n)||10);
 }
 function create(canvas,hooks={}){
   const g=canvas.getContext('2d'),events=new AbortController();
   const previous=[canvas.style.touchAction,canvas.style.cursor];
   canvas.style.touchAction='none';
   let S,W=0,H=0,scale=1,center=[0,0],sideView=false,right=[0,0,-1];
   let ready=false,dead=false,held=null,hover=null,stations=[],E,T;
   let pathKey='',track=[],points=[],labels=[],auto=true;
   const mode=()=>hooks.mode?.()||'move';
   const plane=P=>sideView?[P[0]*right[0]+P[2]*right[2],-P[1]]:[P[0],P[2]];
   const pixel=p=>[(p[0]-center[0])*scale+W/2,(p[1]-center[1])*scale+H/2];
   const screen=P=>pixel(plane(P));
   const unproject=p=>[center[0]+(p[0]-W/2)/scale,center[1]+(p[1]-H/2)/scale];
   function lift(p,original){
     const [u,v]=unproject(p),du=u-plane(original)[0];
     return sideView?[original[0]+du*right[0],-v,original[2]+du*right[2]]:[u,original[1],v];
   }
   function refreshPath(){
     const keys=S.keys||[],signature=JSON.stringify(keys);
     if(signature===pathKey)return;
     pathKey=signature;track=[];points=[];
     for(let i=0;i<keys.length;i++){
       const {cam,frame}=keys[i];
       points.push({frame,P:eye(cam)});
       const next=keys[i+1],len=next?next.frame-frame:0;
       const n=next?Math.max(1,Math.min(len,Math.ceil(120/keys.length),32)):1;
       for(let j=0;j<n;j++){
         const t=frame+j*len/n,c=j===0?cam:Motion.sample(keys,t,S.cam);
         track.push({E:eye(c),T:target(c),cut:!j&&keys[i-1]?.path==='cut'});
       }
     }
   }
   function rescale(){
     const w=canvas.clientWidth,h=canvas.clientHeight;
     if(!w||!h)return false;
     const dpr=Math.min(3,window.devicePixelRatio||1);
     if(W&&H&&(W!==w||H!==h)&&!held){
       if(auto)ready=false;else scale*=Math.min(w/W,h/H);
     }
     W=w;H=h;
     const bw=Math.round(W*dpr),bh=Math.round(H*dpr);
     if(canvas.width!==bw)canvas.width=bw;
     if(canvas.height!==bh)canvas.height=bh;
     g.setTransform(bw/W,0,0,bh/H,0,0);
     return true;
   }
   function frameView(){
     const pts=[plane(E),plane(T)];
     for(const t of track)pts.push(plane(t.E),plane(t.T));
     // Frame camera action, not the distant skyline or an oversized floor.
     const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);
     const l=Math.min(...x),r=Math.max(...x),u=Math.min(...y),v=Math.max(...y);
     const span=Math.max(r-l,v-u,Math.min(S.cam.dist*.6,6),1);
     const pad=Math.min(41,Math.max(23,H*.14));
     const dx=Math.max(1.3,r-l+span*.22,span*.67),dy=Math.max(1,v-u+span*.15,span*.46);
     center=[(l+r)/2,(u+v)/2];scale=Math.max(.005,Math.min((W-pad*2)/dx,(H-pad*2)/dy,1200));
     ready=true;
   }
   function path(pts,color,width=1,fill='',close=false,dash=[]){
     if(!pts.length)return;
     g.beginPath();g.moveTo(...pts[0]);
     for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);
     if(close)g.closePath();
     if(fill){g.fillStyle=fill;g.fill();}
     if(color){g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.setLineDash([]);}
   }
   function ring(p,r,color,width,fill=''){
     g.beginPath();g.arc(...p,r,0,2*pi);
     if(fill){g.fillStyle=fill;g.fill();}
     if(color){g.strokeStyle=color;g.lineWidth=width;g.stroke();}
   }
   function badge(text,x,y,col,align='center',bg='#151a22df'){
     const w=g.measureText(text).width+10;
     if(align==='center')x-=w/2;else if(align==='right')x-=w;
     g.beginPath();g.roundRect(x,y-8.5,w,17,4);g.fillStyle=bg;g.fill();
     g.fillStyle=col;g.textAlign='center';g.fillText(text,x+w/2,y+.3);
   }
   function label(text,p,col,offsets,background){
     const w=g.measureText(text).width+10;
     for(const [dx,dy] of offsets){
       const x=p[0]+dx+(dx?Math.sign(dx)*w/2:0),y=p[1]+dy;
       if(x-w/2<3||x+w/2>W-3||y<10||y>H-10)continue;
       if(labels.some(q=>Math.abs(x-q[0])<(q[2]+w)/2+3&&Math.abs(y-q[1])<q[3]+10))continue;
       labels.push([x,y,w,9]);badge(text,x,y,col,'center',background);return;
     }
   }
   function grid(){
     g.fillStyle='#171c24';g.fillRect(0,0,W,H);
     const unit=pleasant(33/scale),spacing=unit*scale,zero=pixel([0,0]);
     for(const [step,col] of [[spacing/4,'#222934'],[spacing,'#303846']]){
       g.beginPath();
       for(let x=zero[0]%step;x<W;x+=step){const p=Math.floor(x)+.5;g.moveTo(p,0);g.lineTo(p,H);}
       for(let y=zero[1]%step;y<H;y+=step){const p=Math.floor(y)+.5;g.moveTo(0,p);g.lineTo(W,p);}
       g.lineWidth=1;g.strokeStyle=col;g.stroke();
     }
     path([[0,zero[1]],[W,zero[1]]],sideView?'#617284':'#925a52',1);
     if(!sideView)path([[zero[0],0],[zero[0],H]],'#42628a',1);
     return unit;
   }
   function model(o,i,names){
     const dim=flatTypes.has(o.k),wall=walls.has(o.k),active=i===S.active;
     const a=(o.a||0)*pi/180,c=Math.cos(a),s=Math.sin(a);
     const at=(x,z,y=0)=>screen([o.x+x*c+z*s,o.y+y,o.z+z*c-x*s]);
     const w=o.w/2,d=o.d/2;
     let pts=[at(-w,-d),at(w,-d),at(w,d),at(-w,d)];
     const l=Math.min(...pts.map(p=>p[0])),r=Math.max(...pts.map(p=>p[0]));
     const t=sideView?at(0,0,o.h)[1]:Math.min(...pts.map(p=>p[1]));
     const b=sideView?at(0,0)[1]:Math.max(...pts.map(p=>p[1]));
     if(r<0||l>W||b<0||t>H||Math.max(r-l,b-t)<1)return;
     const mass=dim||sideView&&wall||((r-l)*(b-t)>W*H*.65&&!wall);
     const stroke=active?'#a8c9e5':dim?'#6578899a':wall?'#8396aa':'#63778c';
     const fill=mass?'':active?'#657e9b7a':wall?'#64788ea3':'#465b7085';
     if(o.k==='wire'){
       path([at(-w,0,o.h),at(0,0),at(w,0,o.h)],'#71829480',1,'',false,[3,5]);return;
     }
     if(sideView)pts=[[l,t],[r,t],[r,b],[l,b]];
     if(!sideView&&['tree','pine','grass'].includes(o.k)){
       ring(at(0,0),Math.min(w,d)*scale,'#607f79',1,'#46655a60');
     }else{
       path(pts,stroke,active?1.6:wall&&!sideView?1.3:1,fill,true,mass&&!sideView?[4,4]:[]);
       if(!sideView&&o.k==='seat')path([at(-w,-d*.75),at(w,-d*.75)],'#8da3b8',1.6);
       if(!sideView&&o.k==='road')path([at(0,-d),at(0,d)],'#8295aa84',1,'',false,[6,5]);
     }
     if(!sideView&&o.k!=='wall')for(const cut of o.cuts||[]){
       const p=at(cut.u,cut.v),x=cut.w*scale/2,y=cut.h*scale/2;
       g.save();g.translate(...p);g.rotate(-a);g.beginPath();
       if(cut.shape==='rect')g.rect(-x,-y,x*2,y*2);else g.ellipse(0,0,x,y,0,0,2*pi);
       g.fillStyle=cut.type==='through'?ink:'#151c2444';g.fill();
       g.strokeStyle=stroke;g.lineWidth=1;g.stroke();g.restore();
     }
     let name=o.name||(typeof kinds!=='undefined'&&kinds[o.k]?.[0]);
     if(name&&W<=500&&name.includes(' · '))name=name.split(' · ').at(-1);
     if(name&&!dim&&(active||r-l>46&&b-t>20)&&l>=-16&&r<=W+16&&t>=-16&&b<=H+16)
       names.push({name:name.slice(0,W>500?9:5),p:[(l+r)/2,(t+b)/2],active,area:(r-l)*(b-t)});
   }
   function cone(e,t){
     const c=S.cam,[w,h]=S.res||[1920,1080],B=basis(c,w,h);
     const half=c.dist*Math.tan(c.fov*pi/360)*(sideView?h/w:1),axis=sideView?B.up:B.rt;
     const point=sign=>screen(T.map((v,i)=>v+sign*axis[i]*half));
     const l=point(-1),r=point(1),length=dist(e,t);
     if(length>.1){
       const gradient=g.createLinearGradient(...e,...t);
       gradient.addColorStop(0,'rgba(255,184,86,.23)');gradient.addColorStop(1,'rgba(255,184,86,.045)');
       path([l,e,r],'#f8b952b5',1.2,gradient);
       path([l,r],'#edb96070',1,'',false,[3,4]);
     }
     path([e,t],ink,2.6);
     path([e,t],'#ffd394',1.25,'',false,[5,4]);
   }
   function handles(e,t){
     const modeNow=mode(),hot=p=>hover&&dist(hover,p)<13;
     ring(t,11,ink,2,'#132529');ring(t,8,aqua,1.8);
     for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]])
       path([[t[0]+5*x,t[1]+5*y],[t[0]+11*x,t[1]+11*y]],aqua,1.4);
     ring(t,2.6,null,0,aqua);
     if(hot(t)||modeNow==='target'||held?.act==='target')ring(t,14,aqua,1);
     g.save();g.translate(...e);g.rotate(Math.atan2(t[1]-e[1],t[0]-e[0]));
     ring([0,0],12,ink,2,amber);
     if(hot(e)||modeNow==='eye'||held?.act==='eye')ring([0,0],15,amber,1.2);
     g.fillStyle=ink;g.beginPath();g.roundRect(-7,-4.5,9.5,9,1.5);g.fill();
     path([[3.5,-2],[7.5,-4.3],[7.5,4.3],[3.5,2]],null,0,ink,true);
     g.restore();
     for(const [name,p,col] of [['机位',e,amber],['目标',t,aqua]]){
       const dir=p[0]>W/2?-1:1;
       label(name,p,col,[[16*dir,0],[-16*dir,0],[0,-24],[0,24]]);
     }
   }
   function paint(){
     const e=screen(E),t=screen(T);
     g.lineJoin='round';g.lineCap='round';g.textBaseline='middle';
     g.font='500 10.5px -apple-system,"PingFang SC",sans-serif';
     const unit=grid(),names=[];
     labels=[[...e,24,13],[...t,22,12],[30,13,60,12],[50,H-13,100,12],[W-62,H-13,124,12]];
     const objects=S.objects||[];
     for(const pass of [true,false])objects.forEach((o,i)=>{
       if(o&&o.visible!==false&&flatTypes.has(o.k)===pass)model(o,i,names);
     });
     cone(e,t);
     if(track.length>=2){
       const eyes=track.map(k=>screen(k.E)),targets=track.map(k=>screen(k.T));
       let start=0;
       for(let end=1;end<=track.length;end++)if(end===track.length||track[end].cut){
         const part=eyes.slice(start,end);
         if(part.length>1){
           path(targets.slice(start,end),'#52dfcb8c',1.25,'',false,[3,4]);
           path(part,'#151b23',3.6);path(part,'#ffb65a',1.8);
           let prev=part[0];
           for(const p of part)if(dist(p,prev)>14){ring(p,1.7,null,0,'#fff2dd');prev=p;}
         }
         if(end<track.length)path([eyes[end-1],eyes[end]],'#ff8879',1.6,'',false,[3,5]);
         start=end;
       }
     }
     stations=points.map(k=>({p:screen(k.P),frame:k.frame})).filter(k=>k.frame!==S.frame);
     const frameNames=[];
     for(const {p,frame} of stations){
       const [x,y]=p;
       if(dist(e,p)<8||dist(t,p)<8||x<0||y<0||x>W||y>H)continue;
       const hot=hover&&dist(p,hover)<9,r=hot?6:4.6;
       path([[x,y-r],[x+r,y],[x,y+r],[x-r,y]],amber,1.6,hot?amber:ink,true);
       if(hot)frameNames.unshift([frame,p]);else if(frameNames.length<6)frameNames.push([frame,p]);
       labels.push([x,y,11,5]);
     }
     const refs=S.points||[];
     for(const point of refs){
       const p=screen(point.p),[x,y]=p;
       if(x<0||x>W||y<0||y>H)continue;
       path([[x,y-4],[x+4,y],[x,y+4],[x-4,y]],ink,1.5,'#adacff',true);
       labels.push([x,y,9,4]);
     }
     handles(e,t);
     for(const [frame,p] of frameNames)label(frame+' 帧',p,'#ffe2af',[[0,-16],[0,16],[9,0],[-9,0]]);
     for(const pt of refs)label((pt.name||'参考点').slice(0,7),screen(pt.p),'#cec7ff',[[8,0],[-8,0],[0,-16]]);
     const seen=new Set();
     for(const n of names.sort((a,b)=>Number(b.active)-Number(a.active)||b.area-a.area)){
       if(seen.size>=(W<430?3:7))break;
       if(seen.has(n.name))continue;
       seen.add(n.name);
       label(n.name,n.p,n.active?'#d5eaff':'#a4b4c4',[[0,0]],'#202733cc');
     }
     badge(sideView?'↑ Y   → 进深':'→ X   ↓ Z',7,14,'#becadb','left');
     const len=scale*unit,by=H-12;
     g.fillStyle='#151a22e6';g.beginPath();g.roundRect(7,H-23,len+56,19,4);g.fill();
     path([[13,by-4],[13,by],[13+len,by],[13+len,by-4]],'#b2becd',1.3);
     g.fillStyle='#c9d1db';g.textAlign='left';g.fillText(Number(unit.toPrecision(3))+' m',19+len,by-1);
     if(hover&&W>300){
       const [u,v]=unproject(hover);
       const info=sideView?'高度 '+(-v).toFixed(2)+' m':'X '+u.toFixed(1)+'   Z '+v.toFixed(1);
       badge(info,W-7,H-14,'#becadb','right');
     }
     cursor();
   }
   function draw(scene=S){
     if(dead||!scene?.cam)return;
     if(sideView&&!S)sideAxis(scene);
     S=scene;E=eye(S.cam);T=target(S.cam);refreshPath();
     if(!rescale())return;
     if(!ready)frameView();
     paint();
   }
   function fit(scene=S){
     if(dead||held)return;
     ready=false;auto=true;draw(scene);
   }
   function sideAxis(scene){
     const yaw=scene.cam.yaw*pi/180;
     right=[-Math.sin(yaw),0,-Math.cos(yaw)];
   }
   function side(value){
     if(dead||held||sideView===!!value)return;
     sideView=!!value;
     if(sideView&&S)sideAxis(S);
     fit();
   }
   function zoom(factor,p=[W/2,H/2]){
     if(dead||held||!ready||!(factor>0)||!Number.isFinite(factor))return;
     const q=unproject(p);scale=Math.min(3200,Math.max(.008,scale*factor));
     center=[q[0]-(p[0]-W/2)/scale,q[1]-(p[1]-H/2)/scale];
     auto=false;paint();
   }
   function eventPoint(e){
     const r=canvas.getBoundingClientRect();
     return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];
   }
   function locate(p){
     const d=dist(screen(E),p),t=dist(screen(T),p);
     const key=stations.filter(k=>dist(k.p,p)<9)
       .sort((a,b)=>dist(a.p,p)-dist(b.p,p)||Number(a.frame<S.frame)-Number(b.frame<S.frame))[0];
     return {handle:Math.min(d,t)<14?(d<t?'eye':'target'):null,key};
   }
   function cursor(){
     if(held){canvas.style.cursor='grabbing';return;}
     if(mode()!=='move'){canvas.style.cursor='crosshair';return;}
     const hit=hover&&locate(hover);
     canvas.style.cursor=hit?.key&&!hit.handle?'pointer':'grab';
   }
   function apply(d,p){
     if(!d.began){d.began=true;hooks.begin?.();}
     const q=d.place?p:[d.base[0]+p[0]-d.p[0],d.base[1]+p[1]-d.p[1]];
     hooks.edit?.(d.act,lift(q,d.original));
   }
   function down(e){
     if(dead||!ready||held||e.button>2)return;
     e.preventDefault();
     const p=eventPoint(e),hit=locate(p),place=e.button===0&&!e.shiftKey&&['eye','target'].includes(mode());
     const act=e.button!==0?'pan':e.shiftKey?'both':place?mode():hit.handle||'pan';
     const original=act==='target'?T:E;
     held={id:e.pointerId,act,place,original:[...original],base:screen(original),p,center:[...center],
       seek:e.button===0&&!place&&!e.shiftKey&&hit.key,moved:false,began:false};
     canvas.setPointerCapture(e.pointerId);cursor();
   }
   function move(e){
     if(dead||!ready)return;
     const p=eventPoint(e);hover=p;
     if(!held){paint();return;}
     const d=held;if(d.id!==e.pointerId)return;
     if(!d.moved&&dist(p,d.p)<2)return;
     d.moved=true;
     if(d.act==='pan'){
       center=[d.center[0]-(p[0]-d.p[0])/scale,d.center[1]-(p[1]-d.p[1])/scale];
       auto=false;paint();
     }else apply(d,p);
   }
   function finish(e,cancel=false){
     const d=held;if(!d||d.id!==e.pointerId)return;
     if(!cancel){
       if(d.place&&!d.moved)apply(d,eventPoint(e));
       else if(!d.moved&&d.seek)hooks.seek?.(d.seek.frame);
     }
     held=null;
     if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id);
     if(d.began)hooks.end?.();
     if(!dead)draw();
   }
   function listen(type,fn){
     canvas.addEventListener(type,fn,{signal:events.signal,passive:false});
   }
   listen('pointerdown',down);listen('pointermove',move);
   listen('pointerup',e=>finish(e));
   for(const ev of ['pointercancel','lostpointercapture'])listen(ev,e=>finish(e,true));
   listen('pointerleave',()=>{if(!held&&ready){hover=null;paint();}});
   listen('contextmenu',e=>e.preventDefault());
   listen('wheel',e=>{
     e.preventDefault();
     const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);
     zoom(Math.exp(Math.min(.5,Math.max(-.5,-d*.002))),eventPoint(e));
   });
   const observer=new ResizeObserver(()=>draw());observer.observe(canvas);
   function destroy(){
     if(dead)return;
     dead=true;events.abort();observer.disconnect();
     if(held)finish({pointerId:held.id},true);
     [canvas.style.touchAction,canvas.style.cursor]=previous;
   }
   return {draw,fit,zoom,side,destroy};
 }
 return {create};
})();
