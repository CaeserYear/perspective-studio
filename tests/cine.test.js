// node --test tests/cine.test.js — exercise the editor track without any UI.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const original=read('original.html');
function section(a,b){
  const start=original.indexOf(a),end=original.indexOf(b,start);
  assert(start>=0&&end>start);
  return original.slice(start,end);
}
const source=[
  "'use strict'; const R=Math.PI/180;",
  section('const add=', 'const kinds='),
  section('const cameraFields=', 'const gridFields='),
  section('function basis(', 'function clipNear('),
  read('src/project.js').match(/const wrapAngle=.*?;/)[0],
  read('src/timeline.js').match(/const EASE\s*=.*?;/)[0],
  read('src/motion.js'),read('src/cine.js'),
  'return {Cine,Motion,EASE};'
].join('\n');
const {Cine,Motion,EASE}=new Function(source)();
const rad=Math.PI/180;
const close=(a,b,e=1e-8)=>assert(Math.abs(a-b)<e, a+' vs '+b);
const point=(a,b)=>a.forEach((v,i)=>close(v,b[i]));
const plus=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k);
const cam=Object.freeze({yaw:173,pitch:-21,dist:12,tx:7,ty:5,tz:-4,fov:65});
const even=[1/3,1/3,2/3,2/3];
const blank=(length=96,frame=1,fps=24)=>({length,frame,fps,cam:{...cam},keys:[]});
const frames=S=>S.keys.map(k=>k.frame);
const target=c=>[c.tx,c.ty,c.tz];
// Reconstruct coordinates independently of Cine.shift and the app's basis().
const forward=c=>[-Math.sin(c.yaw*rad)*Math.cos(c.pitch*rad),-Math.sin(c.pitch*rad),-Math.cos(c.yaw*rad)*Math.cos(c.pitch*rad)];
const right=c=>[Math.cos(c.yaw*rad),0,-Math.sin(c.yaw*rad)];
const eye=c=>plus(target(c),forward(c),-c.dist);
const halfWidth=c=>c.dist*Math.tan(c.fov*rad/2);
function track(frame=25){
  const S=blank();
  S.keys=[1,25,49,73].map((f,i)=>({
    frame:f,cam:{...cam,tx:cam.tx+i*2},name:'机位 '+(i+1),
    path:['legacy','line','aim','cut'][i],curve:[.16,.31,.74,.9],
    ...(i===1?{hold:4}:i===2?{hold:3}:{})
  }));
  Cine.sample(S,frame);
  return S;
}
function verify(S){
  assert(Number.isInteger(S.length)&&S.length>=2&&S.length<=3600);
  assert(S.frame>=1&&S.frame<=S.length);
  S.keys.forEach((k,i)=>{
    assert(Number.isInteger(k.frame)&&k.frame>=1&&k.frame<=S.length);
    if(i)assert(k.frame>S.keys[i-1].frame);
    if(k.hold!=null)assert(Number.isInteger(k.hold)&&k.hold>=0&&k.hold<S.keys[i+1].frame-k.frame);
    assert(Cine.valid(k.cam));
  });
  assert.deepEqual(S.cam,Motion.sample(S.keys,S.frame,S.cam));
}
test('Empty shots, late first key, exact updates, private copies and segment selection',()=>{
  const S=blank(48,12),end={...cam,ty:1};
  assert.equal(Cine.segment(S),null);
  const k=Cine.addKey(S,end);
  assert.deepEqual(frames(S),[1,12]);
  assert.deepEqual(S.keys[0].cam,cam);
  assert.notEqual(S.keys[0].cam,S.cam);
  assert.notEqual(k.cam,end);
  k.name='手动';k.path='aim';k.curve=[.2,.5,.8,1];
  Cine.addKey(S,{...cam,tx:11});
  assert.deepEqual(frames(S),[1,12]);assert.equal(k.cam.tx,11);
  assert.deepEqual([k.name,k.path,k.curve],['手动','aim',[.2,.5,.8,1]]);
  Cine.sample(S,-20);assert.equal(S.frame,1);Cine.sample(S,999);assert.equal(S.frame,48);verify(S);
  const main=track(),copy=Cine.copy(main);
  Cine.sample(copy,12.6);assert.equal(copy.frame,13);
  Cine.addKey(copy);assert.deepEqual(frames(copy),[1,13,25,49,73]);
  const leftCurve=[...copy.keys[0].curve];
  copy.keys[1].curve[0]=.6;
  assert.deepEqual(copy.keys[0].curve,leftCurve);
  assert.deepEqual(main,track());
  assert.deepEqual(Cine.segment(main,1).map(k=>k.frame),[1,25]);
  assert.deepEqual(Cine.segment(main,25).map(k=>k.frame),[25,49]);
  assert.deepEqual(Cine.segment(main,96).map(k=>k.frame),[49,73]);
});

test('Insert at a key ripples later cameras without changing their data or tail length',()=>{
  const S=track(),old=structuredClone(S),to={...cam,ty:8},curve=[.12,.82,.26,1];
  const b=Cine.insert(S,12,to,'smooth',curve,'升起');
  assert.deepEqual(frames(S),[1,25,37,61,85]);assert.equal(S.length,108);
  assert.deepEqual(S.keys[0],old.keys[0]);
  assert.deepEqual(S.keys[1],{frame:25,name:'机位 2',cam:old.cam,path:'smooth',curve});
  assert.deepEqual(S.keys.slice(3),old.keys.slice(2).map(k=>({...k,frame:k.frame+12})));
  assert.equal(b,S.keys[2]);assert.equal(b.name,'升起');assert.deepEqual(b.cam,to);
  assert.equal(S.frame,37);assert.deepEqual(S.cam,to);
  curve[0]=0;to.ty=99;assert.equal(S.keys[1].curve[0],.12);assert.equal(S.cam.ty,8);verify(S);
});

test('Replace reuses exactly one destination and preserves its outgoing keys and holds',()=>{
  for(const interval of [1,8,24,48]){
    const S=track(),old=structuredClone(S),dest={...cam,tx:9,ty:7};
    const b=Cine.insert(S,interval,dest,'aim',even,'新机位',true);
    const diff=interval-24;
    assert.deepEqual(frames(S),[1,25,49+diff,73+diff]);
    assert.equal(S.length,96+diff);assert.equal(S.frame,25+interval);
    assert.deepEqual(b,{...old.keys[2],frame:49+diff,name:'新机位',cam:dest});
    assert.deepEqual(S.keys[3],{...old.keys[3],frame:73+diff});
    assert.deepEqual(S.keys[0],old.keys[0]);assert.equal(S.keys[1].hold,undefined);
    verify(S);
  }
});

test('Insertion inside a shot anchors its sampled camera, including during a hold',()=>{
  for(const at of [12,27,40])for(const replace of [false,true]){
    const S=track(at),snapshot=structuredClone(S.cam),old=structuredClone(S);
    const {cam:end,path}=Cine.motion(S.cam,'right',.75);
    Cine.insert(S,9,end,path,even,'横移',replace);
    const start=S.keys.find(k=>k.frame===at),next=old.keys.find(k=>k.frame>at);
    assert.deepEqual(start.cam,snapshot);
    assert.equal(S.frame,at+9);assert.deepEqual(S.cam,end);
    const shift=replace?at+9-next.frame:9;
    for (const k of old.keys.filter(k=>replace?k.frame>next.frame:k.frame>=next.frame)) {
      assert.deepEqual(S.keys.find(x=>x.frame===k.frame+shift),{...k,frame:k.frame+shift});
    }
    assert.equal(S.length,old.length+shift);verify(S);
  }
});

test('No following key uses blank tail first, extends only when needed, keeps frame 1',()=>{
  for(const replace of [false,true])for(const n of [12,15,40]){
    const S=blank(48,33);
    const end={...cam,tx:16};
    Cine.insert(S,n,end,'line',even,'',replace);
    assert.deepEqual(frames(S),[1,33,33+n]);
    assert.equal(S.length,Math.max(48,33+n));
    assert.deepEqual(S.keys[0].cam,cam);assert.deepEqual(S.keys[1].cam,cam);verify(S);
  }
});

test('Seconds convert to frame intervals, with no inclusive-count off-by-one',()=>{
  for(const [fps,seconds,interval] of [[24,1,24],[12,.5,6],[25,1.5,38],[30,.1,3],[60,1.25,75]]){
    const S=blank(2,1,fps);
    const n=Math.round(seconds*fps);
    Cine.insert(S,n,{...cam,ty:10},'line',even);
    assert.equal(S.frame,1+interval);assert.equal(S.length,1+interval);
    assert.deepEqual(frames(S),[1,1+interval]);verify(S);
    Cine.retime(S,Cine.segment(S),Math.round(2*fps));
    assert.deepEqual(frames(S),[1,1+2*fps]);assert.equal(S.frame,1+2*fps);
    Cine.sample(S,1+fps);close(S.cam.ty,7.5);verify(S);
  }
});

test('Retime preserves surrounding shots, scales the playhead and clips holds',()=>{
  for(const at of [1,25,37,49,55,96])for(const n of [1,3,12,45]){
    const S=track(at),before=structuredClone(S);
    Cine.retime(S,Cine.segment(S,25),n);
    assert.deepEqual(frames(S),[1,25,25+n,49+n]);
    assert.equal(S.frame,at<=25?at:at>=49?at+n-24:25+Math.round((at-25)*n/24));
    assert.equal(S.keys[1].hold||0,Math.min(4,n-1));
    assert.deepEqual(S.keys[2],{...before.keys[2],frame:25+n});
    assert.equal(S.length,72+n);verify(S);
  }
  const held=track(27);
  Cine.addKey(held);Cine.clipHolds(held);
  assert.equal(held.keys[1].hold,1);assert.equal(held.keys[2].hold,2);
  for(let f=25;f<=29;f++)assert.deepEqual(Motion.sample(held.keys,f),held.cam);
});

test('Invalid intervals reject atomically and exactly 3600 frames are legal',()=>{
  for(const interval of [0,-2,.5,NaN,Infinity,3600]){
    const S=track(),before=structuredClone(S);
    assert.throws(()=>Cine.retime(S,Cine.segment(S),interval));assert.deepEqual(S,before);
    for(const replace of [false,true]){
      assert.throws(()=>Cine.insert(S,interval,cam,'line',even,'',replace));
      assert.deepEqual(S,before);
    }
  }
  const S=blank(2);Cine.insert(S,3599,cam,'cut',even);
  assert.equal(S.length,3600);assert.equal(S.frame,3600);verify(S);
});

test('Six translations follow camera axes or world up and work beyond the aim point',()=>{
  const axes={push:forward(cam),pull:forward(cam).map(x=>-x),right:right(cam),
    left:right(cam).map(x=>-x),up:[0,1,0],down:[0,-1,0]};
  for(const [type,dir] of Object.entries(axes))for(const a of [1.5,15]){
    const move=Cine.motion(cam,type,a);
    assert.equal(move.path,'line');assert(Cine.valid(move.cam));
    point(eye(move.cam),plus(eye(cam),dir,a));close(move.cam.yaw,cam.yaw);close(move.cam.pitch,cam.pitch);
    const S=blank();Cine.insert(S,24,move.cam,move.path,even);
    for(const f of [1,3,13,21,25])point(eye(Motion.sample(S.keys,f)),plus(eye(cam),dir,a*(f-1)/24));
  }
});

test('Pan and tilt hold the eye; orbit holds the target; zoom holds eye and orientation',()=>{
  for(const type of ['pan','tilt','orbit','zoom','stay']){
    const m=Cine.motion(cam,type,22),S=blank();
    assert.equal(m.path,type==='orbit'?'legacy':type==='stay'?'cut':'line');
    Cine.insert(S,24,m.cam,m.path,even);
    for(let f=1;f<=25;f++){
      const pose=Motion.sample(S.keys,f),a=22*(f-1)/24;
      if(type==='orbit'){point(target(pose),target(cam));close(pose.dist,cam.dist);}
      else point(eye(pose),eye(cam));
      const yaw=cam.yaw+(type==='pan'||type==='orbit'?a:0);
      close(Math.sin(pose.yaw*rad),Math.sin(yaw*rad));close(Math.cos(pose.yaw*rad),Math.cos(yaw*rad));
      close(pose.pitch,cam.pitch-(type==='tilt'?a:0));
      close(pose.fov,cam.fov-(type==='zoom'?a:0));
      if(type==='stay')assert.deepEqual(pose,cam);
    }
  }
});

test('Dolly preset remains a dolly when inserted between existing keys',()=>{
  for(const replace of [false,true])for(const amount of [-4,3]){
    const S=track(),origin=structuredClone(S.cam);
    const m=Cine.motion(origin,'dolly',amount);
    assert.equal(m.path,'dolly');close(m.cam.dist,origin.dist-amount);
    Cine.insert(S,24,m.cam,m.path,EASE,'推拉变焦',replace);
    assert.equal(S.keys[1].path,'dolly');assert.equal(S.frame,49);
    for(let f=25;f<=49;f+=.25){
      const c=Motion.sample(S.keys,f);
      point(target(c),target(origin));close(halfWidth(c),halfWidth(origin));
    }
    verify(S);
  }
});

test('The preset catalogue covers all paths and clamps or rejects invalid motion',()=>{
  assert.deepEqual(Object.keys(Cine.paths).sort(),[...Motion.pathTypes].sort());
  for(const [id,[,,amount]] of Object.entries(Cine.moves))assert(Cine.valid(Cine.motion(cam,id,amount).cam));
  for(const [id,[,curve]] of Object.entries(Cine.eases))if(curve)assert.equal(Cine.easeName(curve),id);
  assert.equal(Cine.easeName([.18,.2,.42,.41]),'custom');
  assert.equal(Cine.motion(cam,'zoom',90).cam.fov,20);
  assert.equal(Cine.motion(cam,'tilt',120).cam.pitch,-87);
  assert.throws(()=>Cine.motion(cam,'dolly',12));
  assert.throws(()=>Cine.motion(cam,'dolly',-400));
  assert.throws(()=>Cine.motion(cam,'zoom',0));
  assert.throws(()=>Cine.motion(cam,'unknown',8));
  assert.throws(()=>Cine.motion({...cam,ty:499},'up',2));
  assert.equal(Cine.valid({...cam,tx:Infinity}),false);
});

test('Repeated insert, replace, hold and retime edits retain a strictly ordered track',()=>{
  let seed=807482;
  const rand=n=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/4294967296*n);
  };
  const paths=Object.keys(Cine.paths);
  for(let run=0;run<24;run++){
    const S=blank();
    for(let step=0;step<40;step++){
      Cine.sample(S,rand(S.length)+1);
      const choice=rand(4);
      if(choice<2||S.keys.length<2){
        const endpoint={...cam,tx:rand(25),yaw:rand(300)-150};
        Cine.insert(S,rand(20)+1,endpoint,paths[rand(paths.length)],even,'',choice===1);
      }else if(choice===2)Cine.retime(S,Cine.segment(S),rand(25)+1);
      else{
        const [a,b]=Cine.segment(S);
        a.hold=rand(b.frame-a.frame);Cine.sample(S,S.frame);
      }
      verify(S);
    }
  }
});

test('Ripple preserves a later cut, easing and outgoing hold at the original start',()=>{
  for (const path of ['cut','line']){
    const S=track(25);
    S.keys[1].path=path;
    const original=structuredClone(S.keys[1]),movement=Cine.motion(S.cam,'right',2);
    const b=Cine.insert(S,12,movement.cam,movement.path,even);
    assert.equal(b.path,path);assert.deepEqual(b.curve,original.curve);
    if(path==='cut'){
      assert.deepEqual(Motion.sample(S.keys,60),b.cam);
      assert.deepEqual(Motion.sample(S.keys,61),S.keys[3].cam);
    }else{
      assert.equal(b.hold,4);assert.deepEqual(Motion.sample(S.keys,41),b.cam);
    }
  }
});

test('Insertion within an eased motion does not re-ease previous frames',()=>{
  for (const type of ['push','dolly','orbit','pan']) {
    const S=blank(97);
    const move=Cine.motion(S.cam,type,3);
    Cine.insert(S,48,move.cam,move.path,EASE);
    Cine.sample(S,25);const before=structuredClone(S.keys),segment=Cine.motion(S.cam,'up',2);
    Cine.insert(S,12,segment.cam,segment.path,even);
    assert.equal(S.keys[0].path,move.path);
    for(let f=1;f<=25;f+=.25){
      const a=Motion.sample(before,f),b=Motion.sample(S.keys,f);
      point(eye(a),eye(b));point(target(a),target(b));close(a.fov,b.fov);
    }
  }
});

test('Splitting sampled keys preserves both sides of noncentral time curves and held starts',()=>{
  const curves=[EASE,even,[.12,.82,.26,1],[.32,0,.95,.08],[0,0,0,1],[1,0,1,1]];
  for(const curve of curves)for(const at of [2,7,8,12,25,41,48]){
    const S=blank(97),move=Cine.motion(cam,'dolly',2);
    Cine.insert(S,48,move.cam,move.path,curve);
    S.keys[0].hold=6;
    const before=structuredClone(S.keys);
    Cine.sample(S,at);Cine.addKey(S);
    assert.deepEqual(frames(S),[1,at,49]);assert.equal(S.keys[0].path,'dolly');assert.equal(S.keys[1].path,'dolly');
    for (const k of S.keys)assert(k.curve.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    for(let f=1;f<=49;f+=.25) {
      const a=Motion.sample(before,f),b=Motion.sample(S.keys,f);
      point(eye(a),eye(b));point(target(a),target(b));close(a.fov,b.fov);close(a.dist,b.dist);
    }
  }
});

test('A cut split inside its hold remains a cut when a new shot is inserted',()=>{
  const S=track(25);
  S.keys[1].path='cut';S.keys[1].hold=12;
  Cine.sample(S,31);
  const before=structuredClone(S.cam),next=structuredClone(S.keys[2].cam);
  const m=Cine.motion(S.cam,'pull',1);
  const b=Cine.insert(S,8,m.cam,m.path,even);
  assert.equal(S.keys[1].path,'cut');assert.equal(b.path,'cut');assert.equal(b.hold,6);
  assert.deepEqual(Motion.sample(S.keys,30),before);
  assert.deepEqual(Motion.sample(S.keys,56),b.cam);
  assert.deepEqual(Motion.sample(S.keys,57),next);
  verify(S);
});
