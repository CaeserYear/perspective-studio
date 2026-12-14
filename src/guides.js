// Homogeneous image coordinates keep vanishing directions at infinity usable.
// An image line L satisfies L[0]*x + L[1]*y + L[2] = 0, even off the canvas.
const Guide=(()=>{
 const axes={x:[1,0,0],z:[0,0,1],y:[0,1,0]},cols={x:'#ce614c',z:'#367ec8',y:'#0e9e81'};
 function hom(B,v){
   return [B.f*v[0]+B.w*.5*v[2],B.h*.5*v[2]-B.f*v[1],v[2]];
 }
 const vp=(B,a)=>hom(B,[dot(axes[a],B.rt),dot(axes[a],B.up),dot(axes[a],B.fwd)]);
 const norm=L=>mul(L,1/(Math.hypot(L[0],L[1])||1));
 const through=(B,P,a)=>norm(cross(hom(B,B.toCam(P)),vp(B,a)));
 const onLine=(p,L)=>{const d=p[0]*L[0]+p[1]*L[1]+L[2];return [p[0]-d*L[0],p[1]-d*L[1]];};
 function clip(B,L,top=0,bottom=B.h){
   const [a,b,c]=L;if(Math.hypot(a,b)<.5||bottom<=top)return null;
   let lo=-Infinity,hi=Infinity;
   const p=[-a*c,-b*c],v=[-b,a];
   for(const [i,min,max] of [[0,0,B.w],[1,top,bottom]]){
     if(Math.abs(v[i])<1e-9){if(p[i]<min||p[i]>max)return null;continue;}
     const x=(min-p[i])/v[i],y=(max-p[i])/v[i];
     lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));
   }
   return hi-lo>1e-5?[add(p,mul(v,lo)),add(p,mul(v,hi))]:null;
 }
 function horizon(B){return B.h/2+B.f*B.fwd[1]/B.up[1]}
 function fan(B,a,n){
   const V=vp(B,a),C=[B.w/2,B.h/2],dx=V[0]-C[0]*V[2],dy=V[1]-C[1]*V[2];
   const out=[];
   if(Math.abs(dx)<B.w*.54*Math.abs(V[2])&&Math.abs(dy)<B.h*.54*Math.abs(V[2])){
     const N=Math.max(3,n);
     for(let i=0;i<N;i++){
       const t=(i+.5)*Math.PI/N;
       out.push(norm(cross(V,[Math.cos(t),Math.sin(t),0])));
     }
   }else{
     const u=unit([-dy,dx]),s=Math.abs(u[0])*B.w+Math.abs(u[1])*B.h;
     for(let i=0;i<n;i++)out.push(norm(cross(V,[...add(C,mul(u,((i+.5)/n-.5)*s)),1])));
   }
   return out;
 }
 function paint(g,B,S,force=false){
   const v=S.view,G=S.grid,k=B.w/1920,hy=horizon(B),lines=[];
   const enabled=v.guides||force;
   g.save();
   function draw(L,a,color,width,top=0,bottom=B.h,selectable=false){
     const seg=clip(B,L,top,bottom);if(!seg)return;
     const [p,q]=seg;
     if(selectable)lines.push({L,a,top,bottom});
     g.beginPath();g.moveTo(...p);g.lineTo(...q);g.strokeStyle=color;g.lineWidth=width*k;g.stroke();
   }
   const alpha=v.opacity/100;
   if(v.grid||v.vertical){
     const y=G.y,st=G.step;
     const low=B.eye[1]>y,top=low?Math.max(0,hy):0,bottom=low?B.h:Math.min(B.h,hy);
     const x0=Math.round(S.cam.tx/st)*st,z0=Math.round(S.cam.tz/st)*st;
     for(const a of ['x','z']){
       const p=a==='x'?2:0,center=p===2?z0:x0;
       const gridLine=(val,coarse)=>{
         const P=[x0,y,z0];P[p]=val;
         g.globalAlpha=alpha*(Math.abs(val)<.00001?1.25:coarse?.36:.65);
         if(v.grid)draw(through(B,P,a),a,cols[a],Math.abs(val)<.00001?2.2:1.35,top,bottom,true);
       };
       const r=Math.min(36,Math.ceil(G.extent/st));
       for(let j=-r;j<=r;j++)gridLine(center+j*st,false);
       const far=Math.max(G.coarse,st,Math.ceil(G.extent/40/st)*st);
       for(let j=-Math.floor(G.extent/far);j<=G.extent/far;j++){
         const val=Math.round(center/far)*far+j*far;
         if(Math.abs(val-center)>r*st+.001)gridLine(val,true);
       }
       if(v.vertical){
         g.globalAlpha=alpha*.65;
         for(let j=-9;j<=9;j++){
           const P=[x0,y,z0];P[p]+=j*st;
           draw(through(B,P,'y'),'y',cols.y,1.3);
         }
         for(let j=0;j<=9;j++)draw(through(B,[x0,y+j*st,z0],a),a,cols[a],1.3);
       }
     }
   }
   if(enabled){
     for(const a of ['x','z','y']){
       if(!v[a]&&!(force&&a!=='y'))continue;
       g.globalAlpha=alpha;
       for(const L of fan(B,a,v.count))draw(L,a,cols[a],1.65,0,B.h,a!=='y');
       const V=vp(B,a);
       if(v.marks&&Math.abs(V[2])>1e-7){
         const x=V[0]/V[2],y=V[1]/V[2];
         if(x>=0&&x<=B.w&&y>=0&&y<=B.h){
           g.globalAlpha=.9;g.fillStyle='#fff';g.strokeStyle=cols[a];g.lineWidth=3*k;
           g.beginPath();g.arc(x,y,k*9,0,2*Math.PI);g.fill();g.stroke();
           g.fillStyle=cols[a];g.beginPath();g.arc(x,y,k*3,0,2*Math.PI);g.fill();
         }
       }
     }
     if(v.horizon){
       g.setLineDash([12*k,8*k]);g.globalAlpha=Math.min(1,alpha*1.5);
       draw([0,1,-hy],'','#43607b',2);g.setLineDash([]);
     }
   }
   g.restore();return lines;
 }
 function nearest(lines,p,axis='auto'){
   let best=Infinity,line=null;
   for(const l of lines){
     if(axis!=='auto'&&axis!==l.a||p[1]<l.top||p[1]>l.bottom)continue;
     const d=Math.abs(l.L[0]*p[0]+l.L[1]*p[1]+l.L[2]);
     if(d<best){best=d;line=l;}
   }
   return {line,dist:best};
 }
 return {paint,clip,through,onLine,nearest,horizon,vp,cols};
})();
