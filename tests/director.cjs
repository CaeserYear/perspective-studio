
// Browser actions only edit a private headless page. Check the real JSON boundary.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=path.join(__dirname,'..'),out=process.env.STUDIO_OUTPUT||fs.mkdtempSync('/tmp/shot-director-');
async function test(){
 const browser=await chromium.launch({executablePath:process.env.BROWSER,headless:true,args:['--disable-gpu']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[],click=s=>page.locator(s).click(),run=s=>page.evaluate(s);
 const key=k=>page.keyboard.press(k),fill=async(s,x)=>{await page.fill(s,String(x));await page.press(s,'Enter');};
 const val=s=>page.locator(s).inputValue(),num=async s=>Number(await val('#dc'+s));
 const box=s=>page.locator(s).boundingBox(),wait=n=>page.waitForTimeout(n);
 const move=async(s,x,y,u,v,button='left')=>{
   const r=await box(s),p=(i,j)=>[r.x+i*r.width,r.y+j*r.height];
   await page.mouse.move(...p(x,y));await page.mouse.down({button});await page.mouse.move(...p(u,v),{steps:5});await page.mouse.up({button});
 };
 const eye=()=>Promise.all(['X','Y','Z'].map(k=>num('Eye'+k))),aim=()=>Promise.all(['X','Y','Z'].map(k=>num('Aim'+k)));
 const count=()=>page.locator('#dcStrip .ss-card').count(),saved=()=>run('JSON.stringify(state)');
 const choose=(id,k)=>page.selectOption('#dc'+id,k),tab=n=>click('[data-dctab='+n+']');
 page.setDefaultTimeout(4800);
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto(pathToFileURL(process.env.STUDIO_FILE||path.join(base,'perspective-studio.html')).href);
 const before=await saved();
 await key('c');await wait(100);
 assert.equal(await count(),2);
 const start=await eye(),goal=await aim();
 await click('[data-gesture=stand]');const finder=await box('#dcCanvas');
 await page.mouse.click(finder.x+finder.width*.5,finder.y+finder.height*.86);
 assert.notDeepEqual(await eye(),start);assert.deepEqual(await aim(),goal);
 await click('#dcUndo');assert.deepEqual(await eye(),start);
 await move('#dcCanvas',.4,.5,.55,.48);
 assert.deepEqual(await eye(),start);assert.notDeepEqual(await aim(),goal);
 await click('#dcUndo');assert.deepEqual(await aim(),goal);
 await click('#dcRedo');assert.notDeepEqual(await aim(),goal);await click('#dcUndo');
 await move('#dcCanvas',.4,.45,.53,.50,'right');assert.deepEqual(await aim(),goal);assert.notDeepEqual(await eye(),start);
 await click('#dcUndo');await click('[data-gesture=box]');const fov=await num('Fov');
 await move('#dcCanvas',.25,.3,.75,.7);
 assert.deepEqual(await eye(),start);assert.ok(await num('Fov')<fov);
 await click('[data-gesture=point]');const a=await aim(),r=await box('#dcCanvas');
 await page.mouse.click(r.x+.72*r.width,r.y+.5*r.height);
 assert.notDeepEqual(await aim(),a);assert.deepEqual(await eye(),start);
 await click('[data-gesture=pan]');await move('#dcCanvas',.4,.4,.46,.41);
 assert.notDeepEqual(await eye(),start);
 await choose('Guides','persp');await choose('Guides','thirds');await choose('Guides','safe');await choose('Guides','clean');
 await click('#dcMapLarge');await click('#dcMapLarge');await click('#dcSide');await click('[data-map=eye]');
 const r2=await box('#dcMap'),old=await eye();await page.mouse.click(r2.x+r2.width*.65,r2.y+r2.height*.4);
 assert.notDeepEqual(await eye(),old);await click('#dcTop');
 await fill('#dcEyeY',1.25);assert.equal(await num('EyeY'),1.25);
 await click('[data-eyeheight="1.6"]');assert.equal(await num('EyeY'),1.6);
 await choose('Subject','m0');await click('#dcFrameSubject');await click('#dcLevel');
 await key('f');assert.ok(await run('$("director").classList.contains("cleanView")'));
 await key('Escape');assert.ok(await run('$("director").open&&!$("director").classList.contains("cleanView")'));
 await click('#dcExit');await click('#dcResume');await click('#dcExit');await click('#dcDiscard');
 assert.equal(await saved(),before);console.log('Preserved eye, aim, pan, orbit, framing, map, side height, guides, discard');
 await click('#directorBtn');await click('#dcRestart');assert.equal(await count(),1);
 await click('#dcUndo');assert.equal(await count(),2);await click('#dcRedo');
 await fill('#dcName','起点 <一>');await tab('auto');
 assert.equal(await page.locator('[data-recipe]').count(),12);
 await click('[data-recipe=dolly]');await fill('#dcSeconds',2);
 await click('#dcTry');await wait(180);assert.ok(await run('$("director").classList.contains("trial")'));
 assert.equal(await saved(),before);await click('#dcTry');assert.equal(await count(),1);assert.equal(await num('Frame'),1);
 await fill('#dcSeconds',1);await click('#dcMake');assert.equal(await count(),2);assert.equal(await num('Frame'),25);
 await click('[data-recipe=right]');await click('#dcMake');assert.equal(await num('Frame'),49);
 await click('#dcFirst');await click('[data-recipe=pan]');await choose('InsertMode','insert');await click('#dcMake');
 assert.equal(await count(),4);assert.equal(await num('Frame'),25);
 await click('[data-frame="1"] .ss-link');assert.equal(await val('#dcPath'),'line');
 await fill('#dcDuration',1.5);assert.equal(await num('Gap'),36);
 await fill('#dcHold',6);assert.equal(await num('Hold'),6);
 assert.equal(await run('$("dcLength").textContent'),'85');
 const q=await box('#dcCurve');
 await move('#dcCurve',(12+(q.width-24)*.42)/q.width,1-10/q.height,.28,.65);
 assert.equal(await val('#dcEase'),'custom');
 await choose('Path','cut');assert.ok(await page.isDisabled('#dcEase'));assert.equal(await num('Hold'),0);
 await click('#dcUndo');assert.equal(await num('Hold'),6);
 await click('[data-frame="37"] .ss-link');assert.equal(await val('#dcPath'),'dolly');
 await click('[data-frame="61"] .ss-link');await choose('Path','cut');
 await click('#dcFirst');await tab('pose');const p=await eye();
 await fill('#dcFrame',6);assert.deepEqual(await eye(),p);
 await key(']');assert.equal(await num('Frame'),37);
 const ruler=await box('#dcRuler');await move('#dcRuler',(11+36/84*(ruler.width-22))/ruler.width,.59,(11+38/84*(ruler.width-22))/ruler.width,.59);
 assert.equal(await num('Frame'),39);await click('#dcUndo');assert.equal(await num('Frame'),37);
 const one=await box('[data-frame="1"] .ss-card'),two=await box('[data-frame="37"] .ss-card');
 await page.mouse.move(one.x+35,one.y+30);await page.mouse.down();await page.mouse.move(two.x+35,two.y+30,{steps:10});await page.mouse.up();await wait(100);
 assert.equal(await val('#dcName'),'起点 <一>');await click('#dcUndo');assert.equal(await val('#dcName'),'原地摇镜');
 await click('#dcFirst');await key('Space');await wait(200);await key('Space');assert.ok(await num('Frame')>1);
 assert.equal(await saved(),before);await click('#dcApply');
 const keys=await run('state.keys');assert.equal(keys.length,4);assert.equal(keys[0].hold,6);assert.equal(keys[1].path,'dolly');assert.equal(keys[2].path,'cut');
 await click('#undo');assert.equal(await saved(),before);await click('#redo');
 const [file]=await Promise.all([page.waitForEvent('download'),click('#save')]);
 const json=path.join(out,'director.json');await file.saveAs(json);
 await click('#newScene');await page.setInputFiles('#file',json);await page.waitForFunction(()=>document.querySelector('#project').textContent.includes('街角'));
 assert.deepEqual(await run('state.keys'),keys);
 await click('[data-tab="camera"]');await click('#directorPanel');await click('#dcExport');assert.equal(await run('$("to").valueAsNumber'),85);
 await key('Escape');await click('#newScene');await click('#directorBtn');
 assert.equal(await count(),0);await click('.ss-record');await click('.ss-add');
 assert.equal(await num('Frame'),25);await key('w');await click('#dcTrim');
 assert.equal(await run('$("dcLength").textContent'),'25');await click('#dcApply');assert.equal(await run('state.keys.length'),2);
 await run("state.points=[{p:[1,2,3],name:'窗口机位'}];state.point=0;refresh()");
 await click('#directorBtn');await choose('Subject','0');assert.equal(await page.innerText('#dcFrameSubject'),'移到点');
 await click('#dcFrameSubject');assert.deepEqual(await eye(),[1,2,3]);
 await click('#dcExit');await click('#dcDiscard');
 console.log('Presets, private preview, ripple, reordering, hold, cut, duration, curve, main undo, file round trip and trim');
 for(const [width,height] of [[1536,940],[1280,720],[1024,768],[850,620]]){
   await page.setViewportSize({width,height});await click('#directorBtn');
   await click('#dcMapLarge');
   assert.ok(await run('document.querySelector(".dcTools").scrollWidth<=document.querySelector(".dcTools").clientWidth+1'), 'Expanded map toolbar '+width);
   await click('#dcMapLarge');
   for(const name of ['pose','auto','timing']){
     await tab(name);await wait(45);
     const info=await run('["#director",".dcTransport",".dcTools",".dcHead",".dcMapBar",".dcSettings"].map(s=>{const el=document.querySelector(s);return [s,el.scrollWidth-el.clientWidth,el.getBoundingClientRect().right]})');
     for(const [name,over,right] of info){assert.ok(over<=1&&right<=width+1,JSON.stringify([width,name,over,right]));}
   }
   await click('#dcExit');
 }
 assert.deepEqual(errors,[]);console.log('Checked 4 viewports × 3 tabs');
 }finally{await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1});

