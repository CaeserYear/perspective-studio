const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=path.join(__dirname,'..'),out=process.env.STUDIO_OUTPUT||fs.mkdtempSync('/tmp/shot-world-');
fs.mkdirSync(out,{recursive:true});
async function test(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER,args:['--disable-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[],click=s=>p.locator(s).first().click(),run=s=>p.evaluate(s);
 const shot=async(name,sel='#dialog')=>{await p.mouse.move(10,10);await p.waitForTimeout(270);await p.locator(sel).screenshot({path:path.join(out,name+'.png')})};
 const set=async(s,v)=>{await p.fill(s,String(v));await p.press(s,'Tab');};
 const save=async(name)=>{
   const [d]=await Promise.all([p.waitForEvent('download'),click('#save')]);
   const file=path.join(out,name+'.json');await d.saveAs(file);return file;
 };
 const screen=async point=>{
   const [x,y]=await p.evaluate(P=>{
     const B=basisNow(),q=objectPoint(B,P),r=cv.getBoundingClientRect();
     return [r.left+q[0]/B.w*r.width,r.top+q[1]/B.h*r.height];
   },point);
   return [x,y];
 };
 const insert=async key=>{
   await click('#libraryBtn');await p.fill('#modelSearch',key);
   await click('[data-part="'+key+'"]');await click('#insertPreset');await click('#atCenter');
 };
 p.setDefaultTimeout(5500);
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await p.goto(pathToFileURL(process.env.STUDIO_FILE||path.join(base,'perspective-studio.html')).href);
 await click('#newScene');await click('#libraryBtn');await shot('家具模型');
 await click('[data-category="整套空间"]');assert.equal(await p.locator('[data-part]').count(),10);await shot('整套空间');
 await click('[data-category="地形与路面"]');await shot('地形库');
 await p.fill('#modelSearch','台灯');assert.equal(await p.locator('[data-part]').count(),1);
 await click('[data-category="全部模型"]');assert.equal(await p.locator('[data-part]').count(),Object.keys(await run('kinds')).length);
 await click('#close');
 await insert('table');assert.equal(await run('activeObj().k'),'table');
 await click('[data-tool="point"]');await click('#dropSurface');
 await p.mouse.click(...await screen([-.37,.76,.02]));
 await p.waitForFunction(()=>state.points?.length===1);
 const point=await run('Position.current().p');
 assert(Math.abs(point[1]-.76)<1e-4&&Math.abs(point[0]+.37)<.035);
 await set('#pointName','书桌左侧');await click('#pointLibrary');await click('[data-part="lamp"]');await click('#insertPreset');
 assert.equal(await run('activeObj().k'),'lamp');
 assert.deepEqual(await run('Position.current().p'),await run('[activeObj().x,activeObj().y,activeObj().z]'));
 await click('#pointTools');await p.selectOption('#anchorChoice','lf');await click('#movePoint');
 assert(await run('Math.hypot(...sub(transform(activeObj(),[-.5,0,.5]),Position.current().p))<.0001'));
 await p.selectOption('#anchorChoice','foot');await click('#movePoint');await click('#dropPlane');
 await click('#originPoint');await set('#pointX','1.25');await set('#pointZ','-1.15');
 assert.deepEqual(await run('Position.current().p'),[1.25,0,-1.15]);await click('#removePoint');
 await click('#pointPlane');assert.equal(await run('state.grid.y'),.76);
 await click('#markPoint');await p.mouse.click(...await screen([1.16,.76,1.18]));assert.deepEqual(await run('Position.current().p'),[1,.76,1]);
 const file=await save('position');await click('#newScene');await p.setInputFiles('#file',file);
 await p.waitForFunction(()=>state.points?.length===2);assert.equal(await run('state.points[0].name'),'书桌左侧');
 console.log('Exact table hit, named point, corner alignment, grid snapping, save and reload passed.');
 await click('#newScene');await insert('panel');await set('#oa','37');await click('#sculpt');await click('[data-cut="dent"]');await click('#addAtCenter');
 await click('#reverseFace');await click('#applySculpt');
 assert(await run('activeObj().reverseFace && activeObj().cuts[0].type==="dent"'));
 const faceTest=side=>p.evaluate(side=>{
    const o=activeObj(),B=basis(cam(o.a+side,0,4,o.x,o.y+o.h*.5,o.z),400,400);
    const hit=Renderer.surface(B,[o],[200,200]);return hit?Math.hypot(...sub(hit.P,[o.x,o.y+o.h*.5,o.z])):null;
 },side);
 assert(Math.abs(await faceTest(0)-.04)<.0001&&await faceTest(180)<.03);
 await click('#sculpt');await click('[data-cut="through"]');await p.selectOption('#cutShape','rect');
 await set('#cutWidth',.86);await set('#cutLength',1.2);await shot('板材贯穿');
 await click('#applySculpt');assert.equal(await faceTest(0),null);assert.equal(await faceTest(180),null);
 await set('#ow','.1');assert.equal(await run('activeObj().w'),2.4);
 await click('#undo');assert.equal(await run('activeObj().cuts[0].type'),'dent');
 await click('#redo');assert.equal(await faceTest(180),null);
 await click('#sculpt');await click('#deleteCut');await click('#cancelSculpt');assert.equal(await faceTest(180),null);
 console.log('Rotated panel, reverse side, through geometry, invalid resize, undo and cancel passed.');
 await click('#newScene');await insert('turf');await click('#sculpt');await click('[data-cut="burst"]');
 await click('#addAtCenter');await click('#newCut');await click('[data-cut="through"]');await click('#addAtCenter');
 assert.match(await p.innerText('#cutStatus'),/重叠/);
 await set('#cutU',-4.4);await set('#cutWidth',3.3);await click('#addAtCenter');await shot('地形与坑洞');
 await click('#newCut');await click('[data-cut="bump"]');await set('#cutDepth',1);
 await click('#sculptModes [data-mode="plan"]');
 const mat=await p.locator('#surfaceCanvas').boundingBox();await p.mouse.click(mat.x+.726*mat.width,mat.y+.6*mat.height);
 assert.equal(await p.inputValue('#cutList'),'2');
 await click('#turnOver');await click('#resetOrbit');await click('#sculptModes [data-mode="stage"]');await click('#applySculpt');
 assert.equal(await run('activeObj().cuts.length'),3);
 const C=await run('activeObj().cuts[2]');assert(C.u>1.5);
 const ground=await save('terrain');await click('#newScene');await p.setInputFiles('#file',ground);
 await p.waitForFunction(()=>state.objects[0]?.cuts?.length===3);
 assert.equal(await run('Terrain.height(activeObj(),-4.4,0)'),null);
 await click('#libraryBtn');await p.fill('#modelSearch','灌木');await click('#insertPreset');
 const aim=await run('(()=>{const m=state.objects[0],c=m.cuts[2];return [c.u,Terrain.height(m,c.u,c.v),c.v]})()');
 await p.mouse.click(...await screen(aim));
 assert.equal(await run('activeObj().k'),'bush');
 assert(await run('Math.abs(activeObj().y-Terrain.height(state.objects[0],activeObj().x,activeObj().z))<1e-4'));
 console.log('Multiple edits, overlap protection, click placement and terrain following passed.');
 await click('#project');await click('[data-scene="labHall"]');await click('#guides');await shot('实验室走廊','body');
 await click('#libraryBtn');await click('[data-category="整套空间"]');await click('[data-part="dataCenter"]');await click('#openPreset');
 assert.equal(await run('state.slot'),'dataCenter');
 await click('#newScene');await click('#libraryBtn');await click('[data-category="整套空间"]');await click('[data-part="tinyRoom"]');await click('#insertPreset');await click('#atCenter');
 assert.equal(await run('state.slot'),'blank');assert.equal(await run('state.objects.length'),await run('scenes.tinyRoom()[1].length'));
 await click('#undo');assert.equal(await run('state.objects.length'),0);
 for(const key of ['plank','road','slab','wall']){
   await insert(key);await click('#sculpt');await click('[data-cut="impact"]');await click('#addAtCenter');
   await click('#applySculpt');assert.equal(await run('activeObj().cuts[0].type'),'impact');
   await click('#delete');
 }
 for(const [width,height] of [[1280,720],[920,640],[810,580]]){
   await p.setViewportSize({width,height});await click('#libraryBtn');
   assert(await run('$("dialog").scrollWidth===$("dialog").clientWidth'));await click('#close');
   await insert('panel');await click('#sculpt');await click('#addAtCenter');await click('[data-cut="impact"]');
   assert(await run('$("dialog").scrollWidth===$("dialog").clientWidth'));
   await click('#applySculpt');await click('#delete');
 }
 assert.deepEqual(errors,[]);
 console.log('Assembled/inserted room, road, slab, wall and sizing tests passed.');
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exit(1)});
