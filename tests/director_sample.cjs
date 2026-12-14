
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=path.join(__dirname,'..'),out=process.env.STUDIO_OUTPUT||fs.mkdtempSync('/tmp/shot-sample-');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER,headless:true,args:['--disable-gpu']});
 try{
   const page=await browser.newPage({viewport:{width:1536,height:940},acceptDownloads:true});
   const errors=[],click=s=>page.locator(s).click(),run=s=>page.evaluate(s);
   page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
   const shot=async name=>{await page.waitForTimeout(450);await page.screenshot({path:path.join(out,name+'.png')});};
   const download=async(selector,to)=>{
     const [f]=await Promise.all([page.waitForEvent('download',{timeout:90000}),click(selector)]);
     await f.saveAs(path.join(out,to));console.log('Downloaded',f.suggestedFilename(),fs.statSync(path.join(out,to)).size);
   };
   await page.goto(pathToFileURL(process.env.STUDIO_FILE||path.join(base,'perspective-studio.html')).href);
   await click('#project');await click('[data-scene=afterSchool]');
   const file=process.env.DIRECTOR_SAMPLE||path.join(base,'examples/放学后_窗边的电脑.json');
   const sample=JSON.parse(fs.readFileSync(file));
   assert.deepEqual(await run('state.keys'),sample.keys);
   await click('#directorBtn');await shot('镜头台');
   await click('[data-frame="38"] .ss-link');await shot('节奏与转场');
   await click('#dcFirst');await click('#dcApply');
   await download('#save','demo-save.json');
   await click('#newScene');await page.setInputFiles('#file',file);
   await page.waitForFunction(()=>document.getElementById('project').textContent.includes('放学后'));
   assert.deepEqual(await run('state.keys'),sample.keys);
   assert.deepEqual(await run('state.objects'),sample.objects);
   await page.keyboard.press('c');
   await click('#dcExport');
   assert.equal(await run('$("to").valueAsNumber'),132);
   if(!process.env.NO_ZIP){
     await download('#startExport','demo.zip');await click('#doneExport');await click('#exportBtn');
     await click('#outLayers');await click('#chooseDesks');await page.fill('#layerSearch','窗边 ·');
     await click('#checkMatches');await page.check('#byDepth');
     console.log('Foreground objects',await page.textContent('#selectedCount'));
     await download('#exportLayers','放学后_分层.zip');await click('#doneExport');
     await download('#save','放学后_窗边的电脑.json');
   }
   assert.deepEqual(errors,[]);console.log('Director sample and user export',out);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

