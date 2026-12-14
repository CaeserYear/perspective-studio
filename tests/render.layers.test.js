// Browser pixel checks for Renderer.separate. Run with Node and Playwright.
// BROWSER may point to a locally installed Chromium-compatible executable.
const { chromium }=require('playwright');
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
  read('src/renderer.js')
].join('\n');

(async function test() {
  const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const executablePath=process.env.BROWSER||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({headless:true,executablePath});
  try {
    const page=await browser.newPage();
    await page.addScriptTag({content:code});
    const report=await page.evaluate(()=>{
      const surface=B=>{
        const canvas=document.createElement('canvas');
        canvas.width=B.w; canvas.height=B.h;
        return canvas.getContext('2d',{willReadFrequently:true});
      };
      const check=(test,why)=>{if(!test) throw Error(why);};
      const sample=(g,x,y)=>Array.from(g.getImageData(x,y,1,1).data);
      const B=basis(cam(0,0,5,0,.5,0,90),1000,1000);
      const tile=surface(B);
      function layer(draw,id) {
        tile.clearRect(0,0,B.w,B.h);
        draw(tile,id);
        return (x=500,y=500)=>sample(tile,x,y);
      }
      const red={...obj('wall',0,0,0,35),d:.1,h:1,c:'#ff0000'};
      const blue={...red,a:-35,c:'#0000ff'};
      for (const style of ['ink','color','lines']) {
        for(const ids of [[0,1],[1,0]]) {
          const cut=Renderer.separate(B,[red,blue],{style,width:3},ids);
          let pixel=layer(cut,ids[0]);
          const opaque=style==='lines'?0:255;
          check(pixel(450,500)[3]===opaque && pixel(550,500)[3]===0,'red half occlusion '+style);
          if(style==='color') check(pixel(450,500)[0]>0&&pixel(450,500)[2]===0,'red fill');
          if(style==='ink') check(pixel(450,500).every(v=>v===255),'ink fill is opaque white');
          pixel=layer(cut,ids[1]);
          check(pixel(550,500)[3]===opaque && pixel(450,500)[3]===0,'blue half occlusion '+style);
          if(style==='color') check(pixel(550,500)[2]>0&&pixel(550,500)[0]===0,'blue fill');
          const corner=layer(cut,0)(500,500);
          check(corner[3]>0 && corner[0]<180,'crease must be visible');
          check(layer(cut,99)()[3]===0,'unknown layer stays clear');
        }
      }
      const behind={...obj('wall',0,-1),h:1,d:.1};
      const frame=obj('doorway',0,0);
      const door=Renderer.separate(B,[frame,behind],{style:'ink'},[0,1]);
      let pixel=layer(door,0);
      check(pixel()[3]===0&&pixel(400,500)[3]===255,'door hole not filled');
      pixel=layer(door,1);
      check(pixel()[3]===255&&pixel(400,500)[3]===0,'occlusion through doorway');
      for (const [item,id] of [[frame,-1],[{...frame,visible:false},0]]) {
        const render=Renderer.separate(B,[item,behind],{},[id,1]);
        check(layer(render,1)(400,500)[3]===255,'excluded object should not occlude');
        check(layer(render,id)(400,500)[3]===0,'hidden group is empty');
      }
      const wire=(z,y=.5)=>({...obj('box',0,0),k:'segment',p:[-3,y,z],q:[3,y,z]});
      const under=Renderer.separate(B,[obj('box',0,0),wire(-1)],{style:'lines',width:6},[0,1]);
      pixel=layer(under,1);
      check(pixel()[3]===0&&pixel(400,500)[3]>0,'hidden line pieces removed');
      const over=Renderer.separate(B,[obj('box',0,0),wire(1)],{style:'ink',width:6},[0,1]);
      check(layer(over,0)()[3]===0,'upper mask yields to a physically closer lower wire');
      const ink=layer(over,1)();
      check(ink[0]<80&&ink[3]===255,'foreground line survives on lower layer');
      const same=Renderer.separate(B,[frame,behind],{},[3,3]);
      check(layer(same,3)()[3]===255&&layer(same,3)(400,500)[3]===255,'same group merged');
      check(layer(door,0)()[3]===0,'older callback stays valid after later frames');

      // Compare composited cuts to the regular full render on white paper.
      const rows=[];
      function compare(name,view,objects,style,ids) {
        const src=surface(view),dest=surface(view),piece=surface(view);
        for (const ctx of [src,dest]) { ctx.fillStyle='#fff'; ctx.fillRect(0,0,view.w,view.h); }
        const opts={style,width:2.5};
        Renderer.paint(src,view,objects,opts);
        const start=performance.now();
        const render=Renderer.separate(view,objects,opts,ids);
        const prepareMs=performance.now()-start;
        for (const id of Array.from(new Set(ids)).sort((a,b)=>b-a)) {
          piece.clearRect(0,0,view.w,view.h);
          render(piece,id);
          dest.drawImage(piece.canvas,0,0);
        }
        const a=src.getImageData(0,0,view.w,view.h).data,b=dest.getImageData(0,0,view.w,view.h).data;
        let bad=0,total=0,max=0;
        for (let i=0;i<a.length;i+=4) {
          const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
          if(d>12)++bad;
          max=Math.max(max,d);total+=d;
        }
        rows.push({name,style,groups:new Set(ids).size,prepareMs:Math.round(prepareMs),bad,max,mean:+(total*4/a.length).toFixed(4)});
      }
      for(const style of ['ink','color','lines']) {
        compare('corner',B,[red,blue,wire(2),wire(-2,.3)],style,[1,0,2,3]);
        const [camera,objects]=scenes.streetArt();
        compare('street',basis(camera,1280,720),objects,style,objects.map((_,i)=>i));
        const [c,o]=scenes.room();
        compare('room',basis(c,1280,720),o,style,o.map((_,i)=>i%4));
      }
      // Exercise 4K without a 4K canvas for every layer.
      const large=basis(cam(0,0,5,0,.5,0,90),4096,4096),g=surface(large);
      const draw=Renderer.separate(large,[red,blue],{style:'ink'},[1,0]);
      draw(g,1);
      check(sample(g,1800,2048)[3]===255&&sample(g,2250,2048)[3]===0,'large depth mask');
      return rows;
    });
    console.table(report);
    for(const row of report) {
      assert(row.mean<.12,JSON.stringify(row));
      if (row.name==='corner') assert(row.bad<40,JSON.stringify(row));
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
