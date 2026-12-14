const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),base=read('original.html');
const section=(a,b)=>base.slice(base.indexOf(a),base.indexOf(b,base.indexOf(a)));
const source=['const R=Math.PI/180;',section('const add=', 'let state,'),section('function basis(', 'function tinted('),read('src/models.js'),read('src/motion.js'),read('src/shotmap.js')].join('\n');
(async()=>{
 const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER||(fs.existsSync(chrome)?chrome:undefined)});
 try{
 const page=await browser.newPage({viewport:{width:1080,height:740},deviceScaleFactor:2}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.setContent('<style>body{margin:0;background:#30343c}canvas{width:375px;height:240px;display:block}</style><canvas id="map"></canvas>');
 await page.addScriptTag({content:source});
 await page.evaluate(room=>{
   const canvas=document.getElementById('map');
   const data=window.S={...room,points:[{name:'窗边',p:[-2,.5,-1]}]};
   const ctx=canvas.getContext('2d'),arc=ctx.arc.bind(ctx);
   ctx.arc=(x,y,r,...rest)=>{
     if(r===12)window.eyePx=[ctx.getTransform().e/2,ctx.getTransform().f/2];
     if(r===8)window.targetPx=[x,y];
     return arc(x,y,r,...rest);
   };
   window.mode='move';window.logs=[];
   window.M=ShotMap.create(canvas,{mode:()=>mode,begin:()=>logs.push('begin'),edit:(act,p)=>{
      logs.push([act,p]);let E=Motion.eye(data.cam),T=[data.cam.tx,data.cam.ty,data.cam.tz];
      if(act==='both')T=add(T,sub(p,E));
      data.cam=Motion.look(act==='target'?E:p,act==='target'?p:T,data.cam.fov,data.cam);
      M.draw(data);
   },end:()=>logs.push('end'),seek:i=>logs.push('seek '+i)});
   M.draw(data);
 },JSON.parse(read('examples/自习教室.json')));
 const run=s=>page.evaluate(s);
 const snap=async name=>{if(process.env.SHOTS)await page.locator('#map').screenshot({path:'/tmp/shotmap-'+name+'.png',scale:'css'});};
 await snap('room');await run('M.side(true)');await snap('side');
 await run('M.side(false); {const [cam,os,g,i,last]=scenes.streetArt(); Object.assign(S,{objects:os,cam,keys:[{cam,frame:1},{cam:last,frame:72}]}); M.fit(S);}');
 await snap('street');assert.deepEqual(await run('[map.width,map.height]'),[750,480]);
 const station=await run('(()=>{const E=Motion.eye(S.cam),P=Motion.eye(S.keys[1].cam),scale=(eyePx[1]-targetPx[1])/(E[2]-S.cam.tz);return [eyePx[0]+(P[0]-E[0])*scale,eyePx[1]+(P[2]-E[2])*scale]})()');
 await page.mouse.click(...station);assert.deepEqual(await run('logs'),['seek 72']);await run('logs=[]');
 const drag=async(name,x,y)=>{
   const [u,v]=await run(name);await page.mouse.move(u,v);await page.mouse.down();await page.mouse.move(u+x,v+y,{steps:4});await page.mouse.up();
 };
 await drag('eyePx',18,-4);assert.deepEqual(await run('[logs[0],logs[1][0],logs.at(-1)]'),['begin','eye','end']);
 await run('logs=[]; M.side(true)');await drag('targetPx',-4,-15);
 assert.equal(await run('logs[1][0]'),'target');assert((await run('logs[1][1][1]'))>1.1);
 await run('logs=[]');await page.keyboard.down('Shift');await drag('eyePx',12,0);await page.keyboard.up('Shift');assert.equal(await run('logs[1][0]'),'both');
 await run('logs=[];mode="eye"');await page.mouse.click(100,90);await page.mouse.move(100,90);await page.mouse.wheel(0,-160);await page.waitForTimeout(100);await page.mouse.click(100,90);
 assert(await run('Math.hypot(...sub(logs[1][1],logs[4][1]))<1e-6'));
 await run('logs=[];mode="move";map.style.width="280px";map.style.height="155px";M.side(false);M.fit(S)');await snap('small');
 await run('map.style.width="700px";map.style.height="460px";M.fit(S)');await snap('large');
 await run('logs=[];M.destroy()');await page.mouse.click(100,120);assert.deepEqual(await run('logs'),[]);
 assert.deepEqual(errors,[]);console.log('ShotMap checks passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
