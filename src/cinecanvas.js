// Compact controls for the camera editor. All drawing and picking coordinates
// are CSS pixels; the bitmap is scaled only at the edge of the renderer.
const CineCanvas=(()=>{
 const gold='#ffb451',teal='#5dd7c9',red='#ff8879',dim='#8390a2',dark='#171b22';
 const bound=(n,a,b)=>Math.min(b,Math.max(a,n));
 const easing=k=>k.curve||[.42,0,.58,1];
 const wait=(a,b)=>bound(a.hold||0,0,b.frame-a.frame-1);
 function prepare(c){
   const w=c.clientWidth,h=c.clientHeight,ratio=Math.min(3,window.devicePixelRatio||1);
   if(!w||!h)return null;
   const W=Math.round(w*ratio),H=Math.round(h*ratio);
   if(c.width!==W)c.width=W;if(c.height!==H)c.height=H;
   const g=c.getContext('2d');
   g.setTransform(W/w,0,0,H/h,0,0);g.clearRect(0,0,w,h);
   g.fillStyle=dark;g.fillRect(0,0,w,h);
   g.lineCap='round';g.lineJoin='round';g.font='10px -apple-system,"PingFang SC",sans-serif';
   g.textAlign='center';g.textBaseline='middle';return g;
 }
 function poly(g,p,col,width=1,fill='',dash=[]){
   g.beginPath();g.moveTo(...p[0]);
   for(let i=1;i<p.length;i++)g.lineTo(...p[i]);
   if(fill){g.closePath();g.fillStyle=fill;g.fill();}
   if(col){g.strokeStyle=col;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.setLineDash([]);}
 }
 function dot(g,x,y,r,fill,stroke=dark){
   g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();
   g.strokeStyle=stroke;g.lineWidth=1.5;g.stroke();
 }
 function lane(c,S){
   const w=c.clientWidth,h=c.clientHeight,dx=(w-22)/Math.max(1,S.length-1);
   return {w,h,dx,y:Math.round(h*.59),X:f=>11+(f-1)*dx,F:x=>bound(1+Math.round((x-11)/dx),1,S.length)};
 }
 function ruler(c,S){
   const g=prepare(c);if(!g)return;
   const {w,h,dx,y,X}=lane(c,S),x=X(S.frame),keys=S.keys,fps=S.fps||24;
   const span=fps*dx;
   let major=span>=46?fps:fps*Math.ceil(46/span);
   if(span>130)major=Math.max(1,Math.round(fps/Math.floor(span/66)));
   const step=Math.max(1,Math.round(major/5));
   g.fillStyle='#252d39';g.fillRect(11,y-3,w-22,6);
   g.fillStyle='#ffb45148';g.fillRect(11,y-3,Math.max(0,x-11),6);
   for(let f=1;f<=S.length;f+=major){
     const px=X(f);
     g.fillStyle='#657080';g.fillRect(Math.round(px),y-7,1,4);
     if(h>=34&&px<w-15){
       g.fillStyle='#97a2b4';g.fillText(String(f),Math.max(12,px),7);
     }
     g.fillStyle='#3a4555';
     for(let j=f+step;j<Math.min(f+major,S.length+1);j+=step)
       g.fillRect(Math.round(X(j)),y-6,1,2);
   }
   let active;
   for(let i=0;i<keys.length;i++){
     const a=keys[i],b=keys[i+1],p=X(a.frame);
     if(!b)break;
     const q=X(b.frame),q0=X(a.frame+wait(a,b));
     if(a.path==='cut'){
       poly(g,[[p,y],[q,y]],red,1.8,'',[3,4]);
       if(q-p>22){
         const m=(p+q)/2;
         for(const s of [-2,2])poly(g,[[m+s-1.5,y+4],[m+s+1.5,y-4]],red,1.4);
       }
     }else{
       poly(g,[[p,y],[q,y]],'#b8894b',1.5);
       if(q0>p){
         poly(g,[[p,y],[q0,y]],teal,3);
         poly(g,[[q0,y-3],[q0,y+3]],teal,1.3);
       }
     }
   }
   if(x>11)poly(g,[[11,h-2],[x,h-2]],gold,1.6);
   poly(g,[[x,12],[x,h-2]],gold,1.25);
   poly(g,[[x-4,h-1],[x,h-6],[x+4,h-1]],null,0,gold);
   function diamond(k,current){
     const p=X(k.frame),r=current?6:5,tone=current?gold:k.path==='cut'?red:'#f9d39b';
     poly(g,[[p,y-r],[p+r,y],[p,y+r],[p-r,y]],dark,1.5,tone);
     if(current)dot(g,p,y,1.25,dark);
   }
   for(const k of keys)if(k.frame===S.frame)active=k;else diamond(k,false);
   if(active)diamond(active,true);
 }
 function graph(c){
   const w=c.clientWidth-24,h=c.clientHeight-20;
   return {w,h,X:x=>12+x*w,Y:y=>10+(1-y)*h};
 }
 function curve(c,S){
   const g=prepare(c);if(!g)return;
   const {X,Y}=graph(c),pair=Cine.segment(S);
   for(let i=0;i<=4;i++){
     const x=X(i/4),y=Y(i/4);
     poly(g,[[x,Y(0)],[x,Y(1)]],'#303945');
     poly(g,[[X(0),y],[X(1),y]],'#303945');
   }
   if(!pair){
     g.fillStyle=dim;g.fillText('添加两个机位后调整曲线',X(.5),Y(.5));return;
   }
   const [a,b]=pair,cut=a.path==='cut',v=easing(a);
   const start=a.frame+(cut?0:wait(a,b)),t=bound((S.frame-start)/(b.frame-start),0,1);
   const color=cut?red:gold;
   const line=cut?[[X(0),Y(0)],[X(1),Y(0)],[X(1),Y(1)]]:
     Array.from({length:97},(_,j)=>[X(j/96),Y(Motion.ease(j/96,v))]);
   if(!cut){
     const gradient=g.createLinearGradient(0,Y(1),0,Y(0));
     gradient.addColorStop(0,'#ffb4512f');gradient.addColorStop(1,'#ffb45103');
     poly(g,[...line,[X(1),Y(0)]],null,0,gradient);
     poly(g,[[X(0),Y(0)],[X(1),Y(1)]],'#536071',1,'',[3,4]);
   }else{
     g.fillStyle=red;g.fillText('直接切镜',X(.5),Y(.55));
   }
   const x=X(t),y=Y(cut?Number(t>=1):Motion.ease(t,v));
   poly(g,[[x,Y(0)],[x,y]],'#e3e9f58a',1,'',[2,2]);
   poly(g,line,color,2);
   if(!cut){
     for(const i of [0,2]){
       const u=X(v[i]),z=Y(v[i+1]),k=i/2,col=i?teal:gold;
       poly(g,[[X(k),Y(k)],[u,z]],col,1.2);
       dot(g,u,z,4.65,dark,col);dot(g,u,z,1.8,col,col);
     }
   }
   dot(g,x,y,3.35,'#f8fafc');
 }
 function bind(rulerCanvas,curveCanvas,hooks){
   const events=new AbortController(),restore=[];
   let drag=null,lastControl=2;
   function resolve(c,p,S){
     if(c===rulerCanvas){
       const {X,y}=lane(c,S);if(Math.abs(p[1]-y)>9)return null;
       let best=8,hit=null;
       for(const k of S.keys){
         const d=Math.abs(X(k.frame)-p[0]);
         if(d<best||(d===best&&k.frame===S.frame)){best=d;hit={k};}
       }
       return hit;
     }
     const k=Cine.segment(S)?.[0];if(!k||k.path==='cut')return null;
     const {X,Y}=graph(c),v=easing(k);
     const d=i=>Math.hypot(X(v[i])-p[0],Y(v[i+1])-p[1]);
     const a=d(0),b=d(2);
     return Math.min(a,b)>11?null:{k,i:Math.abs(a-b)<.1?2-lastControl:a<b?0:2};
   }
   function release(){
     if(!drag)return;
     const d=drag;drag=null;
     if(d.c.hasPointerCapture(d.id))d.c.releasePointerCapture(d.id);
     d.c.style.cursor=d.c===rulerCanvas?'ew-resize':'default';
     if(d.dirty)hooks.end();
   }
   for(const c of [rulerCanvas,curveCanvas]){
     const ruler=c===rulerCanvas;
     restore.push([c,c.style.touchAction,c.style.cursor]);c.style.touchAction='none';
     const on=(type,fn)=>c.addEventListener(type,fn,{signal:events.signal});
     const point=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.clientWidth/r.width,(e.clientY-r.top)*c.clientHeight/r.height];};
     on('pointerdown',e=>{
       if(drag||e.button!==0)return;
       const S=hooks.state(),p=point(e),hit=resolve(c,p,S);
       if(!ruler&&!hit)return;
       e.preventDefault();c.setPointerCapture(e.pointerId);c.style.cursor=hit?'grabbing':'ew-resize';
       drag={c,id:e.pointerId,p,hit,frame:hit?.k.frame,dirty:false,curve:!ruler?[...easing(hit.k)]:null,
         holds:ruler&&hit?S.keys.map(k=>k.hold):null};
       if(ruler)hooks.seek(hit?.k.frame??lane(c,S).F(p[0]));else lastControl=hit.i;
     });
     on('pointermove',e=>{
       const S=hooks.state(),p=point(e);
       if(!drag){c.style.cursor=resolve(c,p,S)?'grab':ruler?'ew-resize':'default';return;}
       const d=drag;if(d.c!==c||d.id!==e.pointerId)return;
       if(!d.hit){
         const f=lane(c,S).F(p[0]);if(f!==S.frame)hooks.seek(f);return;
       }
       const {k,i}=d.hit,idx=S.keys.indexOf(k);if(idx<0)return;
       const begin=()=>{if(!d.dirty){d.dirty=true;hooks.begin();}};
       if(ruler){
         const {dx}=lane(c,S);
         const next=bound(d.frame+Math.round((p[0]-d.p[0])/dx),
           (S.keys[idx-1]?.frame??0)+1,(S.keys[idx+1]?.frame??S.length+1)-1);
         if(next===k.frame)return;
         begin();k.frame=next;
         for(const j of [idx-1,idx])if(j>=0&&d.holds[j]!=null){
           const key=S.keys[j],span=(S.keys[j+1]?.frame??key.frame+1)-key.frame-1;
           const h=Math.min(span,d.holds[j]);if(h>0)key.hold=h;else delete key.hold;
         }
         hooks.change(next);
       }else{
         if(k.path==='cut')return;
         const {w,h}=graph(c),v=easing(k);
         const x=bound(d.curve[i]+(p[0]-d.p[0])/w,0,1),y=bound(d.curve[i+1]-(p[1]-d.p[1])/h,0,1);
         if(x===v[i]&&y===v[i+1])return;
         begin();k.curve=[...v];k.curve[i]=x;k.curve[i+1]=y;hooks.change(S.frame);
       }
     });
     for(const t of ['pointerup','pointercancel','lostpointercapture'])
       on(t,e=>{if(drag?.id===e.pointerId&&drag.c===c)release();});
   }
   return ()=>{events.abort();release();for(const [c,t,p] of restore){c.style.touchAction=t;c.style.cursor=p;}};
 }
 return {ruler,curve,bind};
})();
