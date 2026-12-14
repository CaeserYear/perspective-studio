// node tests/terrain.test.js — review actual surface hits, not just bounding boxes.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const original=read('original.html');
const section=(a,b)=>original.slice(original.indexOf(a),original.indexOf(b,original.indexOf(a)));
const source=['const R=Math.PI/180;',section('const add=', 'let state,'),section('function basis(', 'function tinted('),
 section('function transform(', 'const faceIndices'),read('src/models.js'),read('src/terrain.js'),read('src/renderer.js')].join('\n');
const {obj,cam,basis,Renderer,Terrain,transform}=new Function(source+'\nreturn {obj,cam,basis,Renderer,Terrain,transform};')();
const near=(a,b,e=1e-6)=>assert(Number.isFinite(a)&&Math.abs(a-b)<e,a+' ≠ '+b);
const center=[500,500];
const view=(yaw=0,pitch=0,y=1,z=0)=>basis(cam(yaw,pitch,9,0,y,z,60),1000,1000);
const hit=(B,os)=>Renderer.surface(B,os,center);
function edited(k,cuts,props={}){
  const o={...obj(k,0,0),...props};
  Terrain.clean(o,{...props,cuts});return o;
}
const wall=type=>edited('wall',[{type,w:1.2,h:1.2,shape:'round',depth:.2}],{w:4,h:2,d:.6});
const rear=obj('box',0,-2),front=obj('box',0,2);
rear.y=front.y=.5;
for(const [yaw,other] of [[0,rear],[180,front]]){
  const B=view(yaw);
  const through=wall('through');
  assert.equal(hit(B,[through]),null);
  assert.equal(hit(B,[through,other]).index,1);
  assert.equal(Renderer.pick(B,[through,other],center),1);
  for(const type of ['pit','impact','burst','dent','bump']){
    const solid=wall(type),r=hit(B,[solid,other]);
    assert.equal(r.index,0,type);
    near(r.P[2],yaw===180?-.3:type==='bump'?.5:.1);
  }
}
for(const k of [...Terrain.kinds,'slab','box','road']){
  const o=edited(k,[{type:'through',w:2,u:-3},{type:'pit',w:2,u:0,depth:999},{type:'bump',w:2,u:3,depth:1.3}],
    {x:2,y:-1,z:5,w:12,d:8,h:2,a:37});
  const world=(u,v)=>transform(o,[u/o.w,0,v/o.d]);
  const at=(u,v)=>{const p=world(u,v);return Terrain.height(o,p[0],p[2]);};
  assert.equal(at(-3,0),null,k+' through');
  assert.equal(at(6.1,0),null,k+' outside');
  assert(at(0,0)>-1&&at(0,0)<1,k+' solid bottom');
  const copy={...o,cuts:[]};
  const p=world(3,0);
  assert(at(3,0)>Terrain.height(copy,p[0],p[2])+.8);
  // Triangular patches cover the whole surface up to their hole.
  for(let i=0;i<30;i++)for(let j=0;j<25;j++){
    const u=-5.81+i*.4,v=-3.82+j*.314,dist=Math.hypot(u+3,v);
    if(dist>1.01)assert(Number.isFinite(at(u,v)),k+' unexpected gap '+[u,v]);
    if(dist<.96)assert.equal(at(u,v),null,k+' blocked aperture');
  }
  // Find an actual world ray hit at multiple non-grid surface points.
  for(const [u,v] of [[1.65,.24],[-4.51,2.17],[.44,.27],[3.48,.12]]){
    const p=world(u,v);p[1]=at(u,v);
    const B=basis(cam(28,87,10,...p,49),1000,1000);
    const intersection=hit(B,[o]);
    near(intersection.P[1],p[1],1e-4);
  }
  let strokes=0,faces=0;
  const validate=a=>assert(a.length===3&&a.every(Number.isFinite));
  assert(Terrain.geometry(o,null,(a,b)=>{validate(a);validate(b);strokes++;},(pts,m,outline)=>{
    pts.forEach(validate);assert(outline===false||outline==='ridge');faces++;
  }));
  assert(faces>100&&strokes>60,k+' missing detail');
}
for(const shape of ['round','oval','rough','rect']){
 const o=edited('slab',[{type:'through',shape,w:1,h:2,rough:.5}],{w:6,d:4,h:.6});
 for(const pitch of [-87,87])assert.equal(hit(view(0,pitch,.3),[o]),null,shape+' offset through');
 assert.equal(Terrain.height(o,0,0),null);
 o.cuts[0].type='pit';assert(Terrain.height(o,0,0)>0);
}
assert.throws(()=>edited('slab',[{type:'through',w:2},{type:'pit',w:1}]),/重叠/);
assert.throws(()=>edited('wall',[{type:'through',w:20}]),/超出/);
assert.throws(()=>edited('ground',[{type:'unknown'}]),/类型/);
assert.throws(()=>edited('box',Array(13).fill({})),/12/);
assert.equal(Terrain.geometry(obj('slab',0,0)),false);
console.log('Terrain: all 7 presets, slab/box/road/wall, disjoint edits, back-face visibility, real depth hits and validation passed.');
