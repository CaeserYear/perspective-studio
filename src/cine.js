// Camera edits use a private track until Apply. All renderers still sample Motion.
const Cine=(()=>{
 const paths={line:'直线移动',aim:'跟随目标',smooth:'平滑经过',legacy:'环绕插值',dolly:'推拉变焦',cut:'直接切镜'};
 const eases={ease:['平滑启停',[.42,0,.58,1]],even:['匀速',[1/3,1/3,2/3,2/3]],slow:['缓入',[.42,0,1,1]],stop:['缓出',[0,0,.58,1]],fast:['快速起步',[.12,.82,.26,1]],custom:['自定义',null]};
 const moves={push:['推进','m',1.5],pull:['拉远','m',1.5],left:['左移','m',1],right:['右移','m',1],up:['升起','m',.6],down:['下降','m',.6],pan:['原地摇镜','°',24],tilt:['抬头 / 俯拍','°',12],orbit:['绕主体','°',35],zoom:['变焦','°',18],dolly:['推拉变焦','m',1],stay:['定镜','帧',0]};
 const copy=val=>JSON.parse(JSON.stringify(val));
 const target=c=>[c.tx,c.ty,c.tz];
 const shift=(c,v)=>({...c,tx:c.tx+v[0],ty:c.ty+v[1],tz:c.tz+v[2]});
 const valid=c=>cameraFields.every(([k,l,u,min,max])=>Number.isFinite(c[k])&&c[k]>=min-1e-7&&c[k]<=max+1e-7);
 function rotate(c,yaw,pitch,orbit=false){
   const r={...c,yaw:wrapAngle(yaw),pitch:clamp(pitch,-87,87)};
   return orbit?r:shift(r,sub(Motion.eye(c),Motion.eye(r)));
 }
 function motion(c,type,amount){
   const B=basis(c,1920,1080),a=amount;
   let b={...c},path='line';
   if(type==='push'||type==='pull'||type==='dolly'){
     const travel=type==='pull'?-a:a;
     if(type==='dolly'){
       const dist=c.dist-travel,fov=2*Math.atan(c.dist*Math.tan(c.fov*R/2)/dist)/R;
       if(dist<.12||dist>500||fov>115||fov<20)throw Error('推拉变焦超出视角范围，请减小距离或重新对准主体。');
       b={...c,dist,fov};path='dolly';
     }else if(c.dist-travel>=.12&&c.dist-travel<=500)b.dist=c.dist-travel;
     else b=shift(c,mul(B.fwd,travel));
   }else if(type==='left'||type==='right')b=shift(c,mul(B.rt,type==='right'?a:-a));
   else if(type==='up'||type==='down')b=shift(c,[0,type==='up'?a:-a,0]);
   else if(type==='orbit'){b=rotate(c,c.yaw+a,c.pitch,true);path='legacy';}
   else if(type==='pan')b=rotate(c,c.yaw+a,c.pitch);
   else if(type==='tilt')b=rotate(c,c.yaw,c.pitch-a);
   else if(type==='zoom')b.fov=clamp(c.fov-a,20,115);
   else if(type==='stay')path='cut';
   else throw Error('请选择运镜方式。');
   if(!valid(b))throw Error('机位超出场景范围，请减小幅度。');
   if(type!=='stay'&&cameraFields.every(([k])=>Math.abs(c[k]-b[k])<1e-7))throw Error('已经到达边界，请换一个方向。');
   return {cam:b,path};
 }
 function segment(S,f=S.frame){
   const keys=S.keys;if(keys.length<2)return null;
   let i=0;while(i<keys.length-2&&f>=keys[i+1].frame)i++;
   return [keys[i],keys[i+1]];
 }
 function sample(S,f){
   S.frame=clamp(Math.round(f),1,S.length);
   S.cam=Motion.sample(S.keys,S.frame,S.cam);
 }
 // Clip the original timing curve at elapsed time t. The same Bézier
 // parameter must split the time and progress coordinates.
 function splitCurve(curve,t){
   const [x1,y1,x2,y2]=curve;
   if(x1===y1&&x2===y2)return [[...curve],[...curve]];
   let lo=0,hi=1,u;
   for(let i=0;i<48;i++){
     u=(lo+hi)/2;
     const v=1-u,x=u*(3*v*(v*x1+u*x2)+u*u);
     if(x===t)break;
     if(x<t)lo=u;else hi=u;
   }
   // de Casteljau, normalized to a fresh [0,1] interval. Evaluate the
   // right-hand side in reverse to avoid dividing two cancellation errors.
   function half(a,b,s){
     const v=1-s,p=s*a,q=v*a+s*b,r=v*b+s;
     const d=v*p+s*q,e=v*q+s*r,end=v*d+s*e;
     return [clamp(p/end,0,1),clamp(d/end,0,1)];
   }
   const x=half(x1,x2,u),y=half(y1,y2,u);
   const rx=half(1-x2,1-x1,1-u),ry=half(1-y2,1-y1,1-u);
   return [[x[0],y[0],x[1],y[1]],[1-rx[1],1-ry[1],1-rx[0],1-ry[0]]];
 }
 function addKey(S,c=S.cam,frame=S.frame){
   const keys=S.keys;
   let i=keys.findIndex(k=>k.frame>=frame);if(i<0)i=keys.length;
   if(keys[i]?.frame===frame){keys[i].cam={...c};return keys[i];}
   if(!keys.length&&frame>1){keys.push({frame:1,cam:{...S.cam},curve:[...EASE],path:'line'});i=1;}
   const prev=keys[i-1],next=keys[i];
   const key={frame,cam:{...c},curve:[...EASE],path:'line'};
   if(prev&&next){
     key.path=prev.path||'legacy';key.curve=[...(prev.curve||eases.even[1])];
     const start=prev.frame+(prev.hold||0);
     if(frame<=start){
       prev.hold=frame-prev.frame-1;
       if(!prev.hold)delete prev.hold;
       if(start>frame)key.hold=start-frame;
     }else if(key.path!=='cut'){
       [prev.curve,key.curve]=splitCurve(key.curve,(frame-start)/(next.frame-start));
     }
   }
   keys.splice(i,0,key);return key;
 }
 function clipHolds(S){
   S.keys.forEach((k,i)=>{
     if(k.hold!=null){
       k.hold=Math.min(k.hold,Math.max(0,(S.keys[i+1]?.frame??k.frame+1)-k.frame-1));
       if(!k.hold)delete k.hold;
     }
   });
 }
 function retime(S,pair,n){
   const [a,b]=pair,old=b.frame,delta=n-(old-a.frame);
   if(!Number.isInteger(n)||n<1||S.length+delta>3600)throw Error('请至少保留 1 帧，镜头总长不超过 3600 帧。');
   let frame=S.frame;
   if(frame>=old)frame+=delta;
   else if(frame>a.frame)frame=a.frame+Math.round((frame-a.frame)*n/(old-a.frame));
   for(const k of S.keys)if(k.frame>=old)k.frame+=delta;
   S.length+=delta;clipHolds(S);sample(S,frame);
 }
 function insert(S,n,c,path,curve,name='',replace=false){
   if(!Number.isInteger(n)||n<1)throw Error('时长至少为 1 帧。');
   const start=S.frame,to=start+n,next=S.keys.find(k=>k.frame>start);
   // Insert keeps every later shot, including its duration. If replacing a
   // destination, ripple the difference instead. Never silently drop a key.
   const delta=next?(replace?to-next.frame:n):Math.max(0,to-S.length);
   if(S.length+delta>3600)throw Error('总长度超过 3600 帧，请缩短时长。');
   const a=addKey(S);
   for(const k of S.keys)if(k!==a&&k.frame>start)k.frame+=delta;
   S.length+=delta;
   // The new destination inherits the outgoing transition cut off at the
   // start. Replacing an existing destination keeps its own outgoing shot.
   let b;
   if(replace&&next){
     b=next;b.cam={...c};
   }else{
     b={frame:to,cam:{...c},path:'line',curve:[...EASE]};
     if(next){
       b.path=a.path||'legacy';b.curve=[...(a.curve||eases.even[1])];
       if(a.hold>0)b.hold=a.hold;
     }
     S.keys.splice(S.keys.indexOf(a)+1,0,b);
   }
   a.path=path;a.curve=[...curve];delete a.hold;
   if(name)b.name=name;
   clipHolds(S);sample(S,to);return b;
 }
 function easeName(curve){
   if(curve[0]===curve[1]&&curve[2]===curve[3])return 'even';
   return Object.keys(eases).find(k=>eases[k][1]?.every((x,i)=>Math.abs(x-curve[i])<1e-6))||'custom';
 }
 return {paths,eases,moves,copy,target,shift,valid,rotate,motion,segment,sample,addKey,clipHolds,retime,insert,easeName};
})();
