// Run in an isolated headless Chromium profile. All outputs stay in /tmp.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const base=path.join(__dirname,'..'),out=fs.mkdtempSync('/tmp/shot-palette-');
// Execute only the generated JSX in a test double for the documented AE API.
// These tests check API use and data encoding. They cannot validate native AE.
function checkAE(zip,missing=false){
 const payload=JSON.parse(execFileSync('python3',['-c',`
import sys, json, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 print(json.dumps([json.loads(z.read('palette.json')),z.read('导入色组.jsx').decode(),z.namelist()]))
`,zip],{encoding:'utf8'}));
 const [info,jsx,names]=payload;
 const root='file:///Users/test/shot%201',count=info.to-info.from+1,seconds=count/info.fps;
 const stack=[],imports=[],events=[],alerts=[],seen=[];
 const items=new Set(names.filter(n=>n.endsWith('.png')));
 if(missing)items.delete([...items].at(-1));
 const mock={
   $:{fileName:'script.jsx'},ImportAsType:{FOOTAGE:5},AlphaMode:{STRAIGHT:6},PropertyValueType:{COLOR:7},
   alert:m=>alerts.push(m),
   File:function(value){
     if(value==='script.jsx'){this.parent={absoluteURI:root};return;}
     assert(value.startsWith(root+'/'));
     this.name=decodeURIComponent(value.slice(root.length+1));
     this.exists=items.has(this.name);seen.push(this.name);
   },
   ImportOptions:function(file){this.file=file;},
   app:{
     beginUndoGroup(){events.push('begin');},endUndoGroup(){events.push('end');},
     project:{
       items:{addComp(name,w,h,pixelAspect,duration,fps){
         assert.equal(name,info.project+' · 上色');assert.equal(w,info.width);assert.equal(h,info.height);
         assert.equal(pixelAspect,1);assert.equal(duration,seconds);assert.equal(fps,info.fps);
         events.push('comp');
         return {openInViewer(){events.push('view');},layers:{add(item){
           if(count>1)assert.equal(item.mainSource.conformFrameRate,info.fps);
           else assert(!('conformFrameRate' in item.mainSource));
           assert.equal(item.mainSource.alphaMode,6);
           const layer={
             moveToBeginning(){stack.unshift(layer);},
             property(group){
               assert.equal(group,'ADBE Effect Parade');
               return {addProperty(match){
                 assert.equal(match,'ADBE Fill');assert(!layer.color);
                 return {numProperties:3,property:i=>({
                   propertyValueType:i===2?7:0,
                   setValue:color=>{assert.equal(i,2);layer.color=Array.from(color);}
                 })};
               }};
             }
           };
           return layer;
         }}};
       }},
       importFile(options){
         assert.equal(options.importAs,5);
         assert.equal(options.sequence,count>1);
         if(count>1)assert.equal(options.forceAlphabetical,false);
         imports.push(options.file.name);
         return {mainSource:{hasAlpha:true,isStill:count===1},duration:seconds};
       }
     }
   }
 };
 assert(!/\beval\s*\(|\bevalFile\s*\(|\b(?:execute|write|remove|save|newProject|callSystem)\s*\(|#include/.test(jsx));
 require('node:vm').runInNewContext(jsx,mock,{timeout:1500,contextCodeGeneration:{strings:false,wasm:false}});
 if(missing){
   assert.deepEqual(events,[]);assert.deepEqual(imports,[]);assert.match(alerts[0],/缺少/);return;
 }
 assert.deepEqual(alerts,[]);
 assert.deepEqual(events,['begin','comp','view','end']);
 assert.equal(seen.length,items.size);assert.deepEqual(new Set(seen),items);
 assert.deepEqual(imports,info.layers.map(l=>l.first).reverse());
 assert.deepEqual(stack.map(l=>l.name),info.layers.map(l=>l.name));
 stack.forEach((l,i)=>{
   const color=info.layers[i].color;
   if(color)assert.deepEqual(l.color,[1,3,5].map(n=>parseInt(color.slice(n,n+2),16)/255).concat(1));
   else assert.equal(l.color,undefined);
   assert.equal(l.startTime,0);assert.equal(l.inPoint,0);assert.equal(l.outPoint,seconds);
 });
 return info;
}
async function test(){
 const browser=await chromium.launch({executablePath:process.env.BROWSER,headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[],click=s=>p.locator(s).click(),put=async(s,value)=>{await p.fill(s,value);await p.press(s,'Enter');};
 const download=async(selector,name)=>{
   const [d]=await Promise.all([p.waitForEvent('download',{timeout:20000}),click(selector)]);
   await d.saveAs(path.join(out,name));return path.join(out,name);
 };
 p.setDefaultTimeout(5000);
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 const open=async()=>{await click('#exportBtn');await click('#outPalette');};
 await p.goto(pathToFileURL(process.env.STUDIO_FILE||path.join(base,'perspective-studio.html')).href);
 await p.setInputFiles('#file',process.env.STUDIO_EXAMPLE||path.join(base,'examples/自习教室.json'));
 await p.waitForFunction(()=>state.name==='自习教室');
 await open();await put('#palName','桌面');await put('#palHex','#d68649');
 await p.selectOption('#palType','table');await click('#palAll');assert.equal(await p.textContent('#palCount'),'已勾选 20 / 93');
 await click('#palAssign');await click('#palAdd');await put('#palName','座椅');await put('#palHex','68a8bc');
 await p.selectOption('#palType','seat');await click('#palAll');await click('#palAssign');
 await p.selectOption('#palType','');await p.fill('#palSearch','教室地面');assert.equal(await p.locator('[data-palitem]').count(),1);
 await click('[data-palitem="0"]');await click('#palClear');await p.fill('#palSearch','');
 await click('#palMembers');assert.equal(await p.textContent('#palCount'),'已勾选 20 / 93');await click('#palClear');
 await click('[data-mode="group"]');await click('[data-mode="line"]');await click('[data-mode="all"]');
 await p.locator('#dialog').screenshot({path:path.join(out,'preview.png')});
 for(const [width,height] of [[1280,720],[850,620],[1440,900]]){
   await p.setViewportSize({width,height});
   const [dw,sw]=await p.evaluate(()=>[$('dialog').clientWidth,$('dialog').scrollWidth]);
   assert.equal(dw,sw);
 }
 await click('#palSave');
 const saved=await download('#save','saved.json'),before=JSON.parse(fs.readFileSync(saved));
 assert.deepEqual(before.palette.map(g=>g.name),['桌面','座椅']);
 assert.equal(before.objects.filter(o=>o.paletteId).length,40);
 await click('#undo');assert.equal(await p.evaluate(()=>state.objects.some(o=>o.paletteId)),false);
 await p.setInputFiles('#file',saved);await p.waitForFunction(()=>state.palette?.length===2);
 await open();await put('#from','4');await put('#to','6');await put('#width','640');await put('#height','360');
 assert.equal(await p.textContent('#palTotal'),'4 个序列 × 3 帧 · 12 张 PNG');
 const archive=await download('#palExport','color.zip');await click('#doneExport');
 const files=JSON.parse(execFileSync('python3',['-c',`
import json, sys, base64, zipfile, struct
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None and len(z.namelist())==15
 info=json.loads(z.read('palette.json'))
 assert [l['role'] for l in info['layers']]==['ink','flat','flat','white']
 assert [len(l['objects']) for l in info['layers']]==[0,20,20,53]
 for l in info['layers']:
  for f in range(4,7):
   name=l['folder']+'/'+l['prefix']+('%04d.png'%f)
   assert struct.unpack('>II', z.read(name)[16:24])==(640,360)
 print(json.dumps([base64.b64encode(z.read(l['first'])).decode() for l in info['layers']]))
`,archive],{encoding:'utf8'}));
 const pixels=await p.evaluate(async files=>{
   const c=document.createElement('canvas');c.width=640;c.height=360;
   const g=c.getContext('2d',{willReadFrequently:true}),seen=new Set(),stats=[];
   for(const [index,bytes] of files.entries()){
     const img=new Image();img.src='data:image/png;base64,'+bytes;await img.decode();
     g.clearRect(0,0,640,360);g.drawImage(img,0,0);
     const data=g.getImageData(0,0,640,360).data,colors=new Set();
     let count=0,overlap=0,soft=0;
     for(let i=0;i<data.length;i+=4){
       if(!data[i+3])continue;
       count++;
       if(data[i+3]<255)soft++;
       if(index){
         if(seen.has(i))overlap++;
         seen.add(i);
         colors.add((data[i]<<16)+(data[i+1]<<8)+data[i+2]);
       }
     }
     stats.push({count,soft,overlap,colors:[...colors]});
   }
   return stats;
 },files);
 assert(pixels.every(s=>s.count>0&&s.overlap===0));
 assert(pixels.slice(1).every(s=>s.soft===0));
 assert.deepEqual(pixels.map(s=>s.colors),[[],[0xd68649],[0x68a8bc],[0xffffff]]);
 checkAE(archive);checkAE(archive,true);
 await open();
 const custom='字幕" ;alert(88);// \\ %2F #include \u2028 ◇';
 await put('#palName',custom);await put('#from','6');await put('#to','6');
 const still=await download('#palExport','one.zip');await click('#doneExport');
 const single=checkAE(still);assert.equal(single.layers[1].name,custom);assert.equal(single.from,single.to);
 await open();await click('#palAuto');await click('#palExport');await click('#cancelExport');await p.waitForSelector('#paletteRetry');
 await click('#paletteRetry');assert.equal(await p.isVisible('#palCanvas'),true);
 assert.deepEqual(errors,[]);
 console.log('Palette checks passed',out,pixels);
 }finally{await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1});
