// Surface coordinates are in metres. U/V span the face; T runs from
// the back (zero) to the front, or from the bottom to the top.
const Terrain=(()=>{
 const presets={
   ground:['平整地面',14,.4,12,'#b6afa1',0,0],
   soil:['泥土地',14,1,12,'#ab8968',.26,.7],
   turf:['草地',14,.65,12,'#90a46b',.18,.7],
   hill:['山坡',18,5,16,'#9caa7d',.94,.5],
   field:['原野',32,2.1,26,'#b7b477',.35,.7],
   forestFloor:['林地',22,1.2,18,'#859369',.36,.8],
   plateau:['高原',26,6,21,'#ba986d',.87,.55]
 };
 const keys=Object.keys(presets);
 for(const k of keys)kinds[k]=presets[k].slice(0,5);
 const supports=o=>!!o&&(keys.includes(o.k)||['wall','slab','road','box','panel','plank'].includes(o.k));
 const wall=o=>o?.k==='wall'||o?.k==='panel';
 const reversible=o=>wall(o)||['plank','slab','box'].includes(o.k);
 const size=o=>wall(o)?[o.w,o.h,o.d]:[o.w,o.d,o.h];
 const defaults=o=>({relief:presets[o.k]?.[5]??0,detail:presets[o.k]?.[6]??0,seed:1});
 const limit=(x,d,a,b)=>Number.isFinite(x)?clamp(x,a,b):d;
 const seed=x=>Math.round(limit(x,1,0,2147483647));
 const types=['bump','dent','pit','impact','burst','through'];
 const shapes=['round','oval','rect','rough'];
 function cut(o,raw={}){
   if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('地形修改项格式有误。');
   const [W,H,T]=size(o),type=raw.type??'pit';
   const roughType=['pit','impact','burst'].includes(type),shape=raw.shape??(roughType?'rough':'round');
   if(!types.includes(type)||!shapes.includes(shape))throw Error('无法识别地表修改类型或轮廓。');
   const w=limit(raw.w,Math.min(W,H)*.32,.005,500);
   return {type,shape,u:limit(raw.u,0,-500,500),v:limit(raw.v,0,-500,500),
      w,h:shape==='round'?w:limit(raw.h,w,.005,500),depth:limit(raw.depth,T*.54,.001,500),
      rough:limit(raw.rough,roughType?.48:0,0,1),seed:seed(raw.seed)};
 }
 function validate(o){
   if(!o?.cuts?.length)return '';
   if(!supports(o))return '这种物件不支持表面修改。';
   if(!Array.isArray(o.cuts)||o.cuts.length>12)return '每个表面最多放置 12 处修改。';
   const [W,H]=size(o);
   for(let j=0;j<o.cuts.length;j++){
     const c=o.cuts[j];
     if(!c||!types.includes(c.type)||!shapes.includes(c.shape)||
       ![c.u,c.v,c.w,c.h,c.depth,c.rough].every(Number.isFinite)||c.w<=0||c.h<=0||c.depth<=0)
       return '第 '+(j+1)+' 处修改的参数无效。';
     if(2*Math.abs(c.u)+c.w>W+1e-8||2*Math.abs(c.v)+c.h>H+1e-8)
       return '第 '+(j+1)+' 处超出表面，请缩小范围或移向中心。';
     for(let i=0;i<j;i++){
       const b=o.cuts[i];
       if(Math.abs(b.u-c.u)*2<b.w+c.w-1e-8 && Math.abs(b.v-c.v)*2<b.h+c.h-1e-8)
         return '第 '+(i+1)+'、'+(j+1)+' 处范围重叠，请缩小或拉开距离。';
     }
   }
   return '';
 }
 function clean(o,raw=o){
   if(!supports(o))return o;
   const d=defaults(o);
   if(keys.includes(o.k)||raw.relief!=null||raw.detail!=null||raw.seed!=null){
     o.relief=wall(o)?0:limit(raw.relief,d.relief,0,1);
     o.detail=limit(raw.detail,d.detail,0,1);o.seed=seed(raw.seed);
   }
   if(reversible(o)&&raw.reverseFace===true)o.reverseFace=true;
   if(raw.cuts!=null){
     if(!Array.isArray(raw.cuts)||raw.cuts.length>12)throw Error('地表修改列表无效或超过 12 项。');
     o.cuts=raw.cuts.map(c=>cut(o,c));
     const error=validate(o);if(error)throw Error(error);
   }
   return o;
 }
 function random(s){
   let state=(s+124147)>>>0;
   return ()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
 }
 const cache=new WeakMap();
 const mix=(a,b,t)=>a+(b-a)*t;
 const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const flat=o=>!keys.includes(o.k)&&!o.cuts?.length&&!o.relief&&!o.detail;
 function surface(o){
   const [W,H,T]=size(o),d=defaults(o),s=seed(o.seed);
   const relief=wall(o)?0:limit(o.relief,d.relief,0,1),detail=limit(o.detail,d.detail,0,1);
   const signature=JSON.stringify([o.k,W,H,T,relief,detail,s,o.cuts]);
   const old=cache.get(o);if(old?.signature===signature)return old;
   const cuts=(o.cuts||[]).map(c=>cut(o,c));
   const error=validate({...o,cuts});if(error)throw Error(error);
   const rand=random(s),phase=rand()*6,top=[],faces=[],lines=[];
   const edge=(a,b,weight=1)=>lines.push([a,b,weight]);
   function tri(a,b,c,m=1,upper=true){
     const det=area(a,b,c);
     if(upper&&Math.abs(det)>1e-12){
       top.push([a,b,c,det]);
       if((det>0)!==wall(o))[b,c]=[c,b];
     }
     faces.push([[a,b,c],m,upper&&Math.abs(det)>1e-12]);
   }
   function quad(a,b,c,e,m=1,upper=true){
     tri(a,b,c,m,upper);tri(a,c,e,m,upper);
   }
   function sample(u,v){
     if(Math.abs(u)>W*.5+1e-8||Math.abs(v)>H*.5+1e-8)return null;
     const p=[u,v];
     for(const [a,b,c,det] of top){
       const x=area(p,b,c)/det;if(x< -1e-7||x>1.0000001)continue;
       const y=area(a,p,c)/det;if(y< -1e-7||x+y>1.0000001)continue;
       return x*a[2]+y*b[2]+(1-x-y)*c[2];
     }
     return null;
   }
   function base(u,v){
     if(!relief)return T;
     const x=2*u/W,z=2*v/H;
     const wave=.5+.21*Math.sin(5*x+phase)*Math.cos(4*z-.6*phase)+.135*Math.sin(8*z+3*x+phase)+.09*Math.cos(11*x-7*z);
     let value=wave;
     if(o.k==='hill')value=.045+.92*Math.exp(-2.55*((x+.23*z-.08)**2+(.84*z+.14)**2))+.08*(wave-.5);
     if(o.k==='plateau'){
       const r=Math.hypot(.93*x,1.14*z)+.13*(wave-.5)+.05*Math.sin(6*x+phase);
       const a=clamp((.91-r)/.29,0,1);
       value=.075+.9*a*a*(3-2*a)+.06*(wave-.5);
     }
     return T*(1-relief*(1-clamp(value,.025,1)));
   }
   // Grid lines contain every patch boundary. Cut rectangles are left out
   // entirely and get their own annular geometry, never a white overlay.
   const N=relief?(['hill','plateau'].includes(o.k)?16:10):1;
   function ticks(length,key,dim){
     const ticks=Array.from({length:N+1},(_,i)=>(i/N-.5)*length);
     for(const c of cuts)ticks.push(c[key]-c[dim]/2,c[key]+c[dim]/2);
     return ticks.sort((a,b)=>a-b).filter((a,i,t)=>!i||a-t[i-1]>1e-9);
   }
   const U=ticks(W,'u','w'),V=ticks(H,'v','h');
   const point=(u,v)=>[u,v,base(u,v)],back=p=>[p[0],p[1],0];
   const inPatch=(u,v)=>cuts.some(c=>Math.abs(u-c.u)<c.w/2&&Math.abs(v-c.v)<c.h/2);
   function side(a,b){
     quad(a,b,back(b),back(a),.9,false);edge(a,b);edge(back(a),back(b),.9);
   }
   for(let i=1;i<U.length;i++)for(let j=1;j<V.length;j++){
     const l=U[i-1],r=U[i],a=V[j-1],b=V[j];
     const p=point(l,a),q=point(r,a),m=point(r,b),n=point(l,b);
     if(!inPatch((l+r)/2,(a+b)/2)){
       quad(p,q,m,n);
       faces.push([[back(p),back(q),back(m),back(n)],.84]);
     }
     if(i===1)side(n,p);if(i===U.length-1)side(q,m);
     if(j===1)side(p,q);if(j===V.length-1)side(m,n);
   }
   for(const x of [-W/2,W/2])for(const z of [-H/2,H/2]){
     const p=point(x,z);edge(p,back(p));
   }
   const patches=[];
   for(const c of cuts){
     const rnd=random(c.seed),rx=c.w/2,rz=c.h/2,through=c.type==='through';
     const chipped=c.type==='impact'||c.type==='burst',up=c.type==='bump';
     const angles=Array.from({length:32},(_,i)=>i*Math.PI/16);
     const addAngle=(x,z)=>angles.push((Math.atan2(z,x)+2*Math.PI)%(2*Math.PI));
     for(const x of U)if(Math.abs(x-c.u)<rx)for(const z of [-1,1])addAngle((x-c.u)/rx,z);
     for(const z of V)if(Math.abs(z-c.v)<rz)for(const x of [-1,1])addAngle(x,(z-c.v)/rz);
     function along(ticks,a,f){
       let i=1;while(i<ticks.length-1&&ticks[i]<a)i++;
       const l=ticks[i-1],r=ticks[i];return mix(f(l),f(r),(a-l)/(r-l));
     }
     const rays=angles.sort((a,b)=>a-b).filter((t,i,A)=>!i||t-A[i-1]>1e-7).map(t=>{
       const dx=Math.cos(t),dz=Math.sin(t),scale=1/Math.max(Math.abs(dx),Math.abs(dz));
       const u=c.u+rx*scale*dx,v=c.v+rz*scale*dz;
       const h=Math.abs(dx)>Math.abs(dz)?along(V,v,z=>base(u,z)):along(U,u,x=>base(x,v));
       const noise=.5+.24*Math.sin(7*t+c.seed)+.15*Math.sin(13*t+.52*c.seed)+.11*Math.cos(5*t+2*c.seed);
       const jag=c.shape==='rough'?Math.max(.27,c.rough):c.rough;
       const radius=(c.shape==='rect'?scale:1)*(1-jag*.27*noise);
       const at=r=>[c.u+dx*rx*radius*r,c.v+dz*rz*radius*r];
       const [x,z]=at(1),surface=mix(base(x,z),h,clamp((radius/scale-.7)/.3,0,1));
       return {t,rim:[x,z,surface],outer:[u,v,h],at,noise};
     });
     const rim=rays.map(r=>r.rim),outer=rays.map(r=>r.outer);
     const each=fn=>rays.forEach((r,i)=>fn(i,(i+1)%rays.length,r));
     const outline=(ring,weight,skip=()=>false)=>each((i,j)=>{if(!skip(i))edge(ring[i],ring[j],weight);});
     const join=(a,b,m=1,upper=true)=>each((i,j)=>quad(a[i],a[j],b[j],b[i],m,upper));
     join(outer,rim);
     const center=base(c.u,c.v),depth=up?c.depth:Math.min(c.depth,.95*center,...rim.map(p=>p[2]*.95));
     const rise=Math.min(depth*.18,Math.min(rx,rz)*.13);
     const inner=(r,h)=>rays.map(ray=>[...ray.at(r),h(ray)]);
     const shoulder=through?inner(1-c.rough*.16,r=>r.rim[2]*(1-.13*c.rough)):
       inner(chipped?.84:.73,r=>r.rim[2]+(chipped?rise*(1+r.noise):up?depth*.37:-depth*(c.type==='dent'?.34:.56)));
     const floor=through?inner(1-c.rough*.16,()=>0):
       inner(c.type==='pit'?.46:chipped?.39:.33,r=>mix(r.rim[2],center,.75)+(up?.88:-.91)*depth);
     join(rim,shoulder,chipped?1.06:1);join(shoulder,floor,up?1:.84);
     if(through){
       join(outer.map(back),floor,.86,false);
       outline(floor,.87);
     }else{
       const middle=[c.u,c.v,center+(up?depth:-depth)];
       each((i,j)=>tri(floor[i],floor[j],middle,up?1.04:.9));
       const l=c.u-rx,r=c.u+rx,a=c.v-rz,b=c.v+rz;
       faces.push([[[l,a,0],[r,a,0],[r,b,0],[l,b,0]],.86]);
     }
     outline(rim,through||chipped?1.15:.86);
     if(chipped||through&&c.rough>.05)outline(shoulder,.82,i=>i%9===4);
     if(!through)outline(floor,.68,i=>i%11>=7);
     each((i,j,r)=>{
       if(up||c.type==='dent'){
         // Sparse strokes remain fixed in model space during a camera move.
         // Reverse the shaded side for a raised versus recessed surface.
         const shade=(Math.cos(r.t)+(wall(o)?-1:1)*Math.sin(r.t))*(up?1:-1);
         if(shade>.73){
           edge(shoulder[i],lerp(shoulder[i],rim[i],.55*shade),.62);
           edge(shoulder[i],lerp(shoulder[i],floor[i],.38*shade),.59);
         }
         if(shade>1.17)edge(shoulder[i],shoulder[j],.65);
       }
       if((chipped||c.type==='pit'||through&&c.rough>.05)&&i%4===1)
         edge(shoulder[i],lerp(shoulder[i],floor[i],.45+.5*rnd()),.72);
       if(through&&c.shape==='rect'&&Math.abs(Math.abs(Math.sin(r.t))-Math.SQRT1_2)<1e-5)edge(shoulder[i],floor[i],.9);
     });
     patches.push({c,rays,rim,rnd});
   }

   // Cut surface marks at each triangle boundary. Their depth follows
   // the actual facets, including on a slope, and no mark bridges a hole.
   function trace(a,b,weight){
     if(!a||!b)return;
     for(const [p,q,r,det] of top){
       if(Math.max(a[0],b[0])<Math.min(p[0],q[0],r[0])||Math.min(a[0],b[0])>Math.max(p[0],q[0],r[0])||
          Math.max(a[1],b[1])<Math.min(p[1],q[1],r[1])||Math.min(a[1],b[1])>Math.max(p[1],q[1],r[1]))continue;
       const ax=area(a,q,r)/det,ay=area(p,a,r)/det,bx=area(b,q,r)/det,by=area(p,b,r)/det;
       let lo=0,hi=1;
       for(const [f,l] of [[ax,bx],[ay,by],[1-ax-ay,1-bx-by]]){
         if(f<0&&l<0){hi=0;break;}
         if(f<0)lo=Math.max(lo,f/(f-l));else if(l<0)hi=Math.min(hi,f/(f-l));
       }
       if(hi-lo<1e-6)continue;
       const at=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t),
         r[2]+mix(ax,bx,t)*(p[2]-r[2])+mix(ay,by,t)*(q[2]-r[2])];
       edge(at(lo),at(hi),weight);
     }
   }
   for(const {c,rays,rim,rnd} of patches){
     const burst=c.type==='burst';
     if(!burst&&c.type!=='impact'&&!(c.type==='through'&&c.rough>.27))continue;
     const count=(burst?8:4)+Math.floor(c.rough*5);
     for(let j=0;j<count;j++){
       const i=Math.floor((j+rnd()*.52)*rays.length/count),r=rays[i];
       const radius=Math.min(c.w,c.h)*(burst?.5:.26)*(.42+.72*rnd());
       const at=(d,w)=>[rim[i][0]+radius*(d*Math.cos(r.t)-w*Math.sin(r.t)),
                        rim[i][1]+radius*(d*Math.sin(r.t)+w*Math.cos(r.t))];
       const a=at(.28,rnd()*.25-.08),b=at(.54,rnd()*.25-.16);
       trace(rim[i],a,.92);trace(a,b,.75);trace(b,at(1,rnd()*.33-.19),.56);
       if(j%2===1)trace(a,at(.62,.32),.55);
     }
   }
   if(o.k==='road'){
     const stripe=(x,z,u,v)=>trace([x*W,z*H],[u*W,v*H],.73);
     for(const x of [-.451,.451])for(const dx of [-.005,.005])stripe(x+dx,-.5,x+dx,.5);
     const count=clamp(Math.round(H/5.2),1,45);
     for(let i=0;i<count;i++){
       const z=-.5+(i+.33)/count,b=z+.37/count;
       stripe(-.012,z,.012,z);stripe(-.012,b,.012,b);
       for(const x of [-.012,.012])stripe(x,z,x,b);
     }
   }
   if(relief&&['hill','plateau'].includes(o.k)){
     const plateau=o.k==='plateau';
     for(const level of (plateau?[.2,.68,.89]:[.19,.45,.7,.88])){
       const t=T*(1-relief*(1-level));
       for(const [a,b,c] of top){
         const u=(a[0]+b[0]+c[0])/3,v=(a[1]+b[1]+c[1])/3;
         if(inPatch(u,v)||(!plateau||level<.8)&&Math.sin(16*u/W+12*v/H+level*11+phase)<-.25)continue;
         const pts=[];
         for(const [p,q] of [[a,b],[b,c],[c,a]])if((p[2]>t)!==(q[2]>t))
           pts.push(lerp(p,q,(t-p[2])/(q[2]-p[2])));
         if(pts.length===2)edge(pts[0],pts[1],plateau&&level>.8?1:.63);
       }
     }
   }
   if(detail>0&&!wall(o)){
     const count=Math.round(detail*clamp(Math.sqrt(W*H)*6.5,12,145));
     const grass=['turf','field','forestFloor','hill'].includes(o.k);
     for(let j=0;j<count;j++){
       const x=(rand()-.5)*W*.96,z=(rand()-.5)*H*.96;
       if(inPatch(x,z))continue;
       const h=sample(x,z);if(h==null)continue;
       const scale=Math.min(.26,W*.05,H*.05)*(.27+.8*rand());
       const v=(u,b,t)=>[x+scale*u,z+scale*b,h+scale*t];
       if(grass&&(j%4!==0)&&(o.k!=='forestFloor'||j%2)){
         const origin=[x,z,h],lean=o.k==='field'?.36:0;
         for(const n of [-1,0,1]){
           const tip=v(n*.56+lean,(rand()-.5)*.6,(n===0?1:.67)*(.65+.5*rand()));
           edge(origin,tip,.71);if(n===0&&j%3===1)edge(tip,add(tip,[scale*.2,0,-scale*.13]),.55);
         }
       }else if(j%3===0||o.k==='forestFloor'){
         const a=v(-.58,0,0),b=v(-.15,-.34,0),m=v(.63,.03,0),n=v(.27,.28,0);
         trace(a,b,.68);trace(b,m,.7);trace(m,n,.72);trace(n,a,.6);
         if(o.k==='forestFloor')trace(a,m,.49);
       }else{
         const a=v(-.7,0,0),b=v(.06,.13,0),m=v(.91,-.11,0);
         trace(a,b,.71);trace(b,m,.68);trace(v(-.1,.42,0),v(.45,.39,0),.56);
       }
     }
   }
   const result={signature,faces,lines,sample};
   cache.set(o,result);return result;
 }
 function geometry(o,box,line,face){
   if(!supports(o)||flat(o))return false;
   const scene=surface(o);
   const depth=t=>o.reverseFace?1-t:t;
   const local=wall(o)?([u,v,t])=>[u/o.w,.5+v/o.h,depth(t/o.d)-.5]:([u,v,t])=>[u/o.w,depth(t/o.h),v/o.d];
   for(const [points,m,ridge] of scene.faces)face(points.map(local),m,ridge?'ridge':false);
   for(const [a,b,w] of scene.lines)line(local(a),local(b),w);
   return true;
 }
 function height(o,x,z){
   if(!supports(o)||wall(o)||!Number.isFinite(x)||!Number.isFinite(z))return null;
   const a=o.a*R,dx=x-o.x,dz=z-o.z;
   const u=dx*Math.cos(a)-dz*Math.sin(a),v=dx*Math.sin(a)+dz*Math.cos(a);
   if(Math.abs(u)>o.w/2+1e-8||Math.abs(v)>o.d/2+1e-8)return null;
   const t=flat(o)?o.h:surface(o).sample(u,v);
   return t==null?null:o.y+(o.reverseFace?o.h:t);
 }
 return {kinds:keys,supports,wall,reversible,size,defaults,cut,clean,validate,geometry,height};
})();
