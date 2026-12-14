// node tests/render.test.js — standalone geometry and occlusion checks.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const original=read('original.html');
function section(start,end) {
  const a=original.indexOf(start),b=original.indexOf(end,a);
  assert(a>=0&&b>a);
  return original.slice(a,b);
}
const code=[
  'const R=Math.PI/180;',
  section('const add=', 'let state,'),
  section('function basis(', 'function tinted('),
  section('function transform(', 'const faceIndices'),
  read('src/models.js').replace('function extraGeometry(', 'function extras('),
  'function extraGeometry(o,b,l,f){if(o.k==="segment"){l(o.p,o.q);return true;}return extras(o,b,l,f);}',
  read('src/renderer.js'),
  'return {Renderer,basis,obj,cam,scenes,kinds};'
].join('\n');
const document={createElement() {
  return {getContext() {
    return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
      putImageData:img=>{this.img=img;}
    };
  }};
}};
const {Renderer,basis,obj,cam,scenes,kinds}=new Function('document',code)(document);
function capture(B,objects,style='lines',selected=-1) {
  const g={
    lines:[], fills:0, pixels:[],
    save(){}, restore(){}, closePath(){}, beginPath(){this.segments=[];},
    moveTo(x,y){this.at=[x,y];},
    lineTo(x,y){assert([x,y,...this.at].every(Number.isFinite));this.segments.push([...this.at,x,y]);this.at=[x,y];},
    fill(){this.fills++;},
    stroke(){this.lines.push(...this.segments.map(p=>({xy:p,ink:this.strokeStyle})));},
    drawImage(canvas,x,y,w,h,u,v) {
      if (v<=B.h/2 && v+h>B.h/2) {
        for (const px of [450,550]) {
          const offset=((B.h/2-v)*w+px)*4;
          this.pixels.push(Array.from(canvas.img.data.slice(offset,offset+4)));
        }
      }
    }
  };
  Renderer.paint(g,B,objects,{style,selected,accent:'#ff0000'});
  return g;
}
const front=basis(cam(0,0,5,0,.5,0,90),1000,1000);
const cube=obj('box',0,0);
const segment=(p,q)=>({...obj('box',0,0),k:'segment',p,q});
const behind=segment([-2,.5,-1],[2,.5,-1]);
const mid=objs=>capture(front,objs).lines.filter(({xy:p})=>Math.abs(p[1]-500)<1e-5 && Math.abs(p[3]-500)<1e-5).map(v=>v.xy);
const near=(a,b)=>assert(Math.abs(a-b)<.01,a+' ≠ '+b);

// Both sides of the hidden line survive with exact intersections.
const gaps=mid([cube,behind]);
assert.equal(gaps.length,2);
near(gaps[0][2],500-250/4.5);
near(gaps[1][0],500+250/4.5);
assert.deepEqual(gaps,mid([behind,cube]));
assert.equal(mid([cube,segment([-.4,.5,.5],[.4,.5,.5])]).length,1,'coplanar detail');
const crossing=mid([cube,segment([-.4,.5,1],[.4,.5,0])]);
assert.equal(crossing.length,1);
near(crossing[0][2],500); // depth order flips halfway across the face
assert.equal(capture(front,[cube]).fills,0);
assert.equal(capture(front,[cube],'ink').fills,1);
assert.equal(capture(front,[cube]).lines.length,4);
assert.equal(capture(front,[cube,behind],'ink',1).lines.filter(v=>v.ink==='#ff0000').length,2);
assert.equal(capture(front,[obj('box',0,7)]).lines.length,0);
assert.equal(capture(front,[{...cube,visible:false}]).lines.length,0);
assert.equal(Renderer.pick(front,[cube,behind],[500,500]),0);
assert.equal(Renderer.pick(front,[cube,behind],[360,500]),1);
assert.equal(Renderer.pick(front,[cube],[200,200]),-1);
cube.x=2;
assert.equal(Renderer.pick(front,[cube,behind],[500,500]),1,'update cache after editing');

// Two intersecting walls. Their frontmost color and pick index must switch at x=500.
const red={...obj('wall',0,0,0,35),d:.1,h:1,c:'#ff0000'};
const blue={...red,a:-35,c:'#0000ff'};
for (const pair of [[red,blue],[blue,red]]) {
  assert(capture(front,pair).lines.some(({xy:[x,y,u,v]})=>
    Math.abs(x-500)<.01 && Math.abs(u-500)<.01 && Math.abs(v-y)>99),
    'intersecting wall faces have a visible corner');
  assert.equal(pair[Renderer.pick(front,pair,[450,500])],red);
  assert.equal(pair[Renderer.pick(front,pair,[550,500])],blue);
  const [l,r]=capture(front,pair,'color').pixels;
  assert(l[0]>0&&l[2]===0&&l[3]===255);
  assert(r[0]===0&&r[2]>0&&r[3]===255);
}
const frame=obj('door',0,0);
assert.equal(Renderer.pick(front,[frame],[500,500]),-1,'actual gap in door frame');
assert.equal(Renderer.pick(front,[frame],[428,500]),0);
const wall=obj('doorway',0,0);
assert.equal(Renderer.pick(front,[wall],[500,500]),-1);
assert.equal(Renderer.pick(front,[wall],[420,500]),0);
const clipping=segment([0,.5,0],[.5,.5,6]);
assert.equal(capture(front,[clipping]).lines.length,1,'near-clipped edge');
for (const build of Object.values(scenes)) {
  const [cam,objects]=build();
  const view=basis(cam,1280,720);
  assert(capture(view,objects,'ink').lines.length>=10);
}
for (const kind of Object.keys(kinds)) {
  const o=obj(kind,0,0);
  const view=basis(cam(17,18,Math.max(o.w,o.h,o.d)*1.8,0,o.h/2,0,60),1280,720);
  assert(capture(view,[o]).lines.length>=3,kind);
}
console.log('Renderer tests passed: '+Object.keys(kinds).length+' models, occlusion, picking, near clip, color depth and legacy presets.');
