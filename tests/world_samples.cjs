// Reproducible, editable examples and live exports, generated in an isolated profile.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const out=process.env.STUDIO_OUTPUT||fs.mkdtempSync('/tmp/shot-samples-');
fs.mkdirSync(out,{recursive:true});
async function build(){
 const browser=await chromium.launch({executablePath:process.env.BROWSER,headless:true,args:['--disable-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[],click=s=>p.locator(s).click();
 const dl=async(selector,file)=>{
   const [d]=await Promise.all([p.waitForEvent('download',{timeout:95000}),click(selector)]);
   await d.saveAs(path.join(out,file));console.log(file,fs.statSync(path.join(out,file)).size);
 };
 const load=async file=>{
   await click('#newScene');await p.setInputFiles('#file',path.join(out,file));await p.waitForFunction(()=>state.objects.length>0);
 };
 const preview=async file=>{await click('#exportBtn');await click('#outFrame');await dl('#startExport',file);await click('#doneExport')};
 p.setDefaultTimeout(8500);
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 await p.goto(pathToFileURL(process.env.STUDIO_FILE||path.join(__dirname,'../perspective-studio.html')).href);
 await p.evaluate(()=>{
   const s=initial('tinyRoom');
   s.name='窗边工作台';s.length=48;s.keys.at(-1).frame=48;s.res=[1280,720];
   s.view.guides=false;s.view.points=false;
   s.palette=[['木质家具','#e4b083',['table','shelf','cabinet']],['窗帘与座椅','#81b8b0',['curtain','seat']],['电脑与挂画','#6d849f',['miniPC','frame']],['台灯','#ed8e57',['lamp']],['地板','#efe1c5',['地板']],['窗外楼房','#d1e1ed',['building']],['绿植','#8eac76',['plant']]].map(([name,color,keys],i)=>{
     const id='g'+(i+1);
     for(const o of s.objects)if(keys.includes(o.k)||keys.includes(o.name))o.paletteId=id;
     return {id,name,color};
   });
   for(const o of s.objects)if(['table','miniPC','lamp','plant'].includes(o.k))o.foreground=true;
   s.layerOptions={individual:false,depth:false,guide:false,keep:true};
   s.point=0;s.points=[{name:'桌面右侧',p:[.17,.76,-.975]},{name:'台灯底座',p:[-1.025,.76,-1.26]},{name:'柜顶',p:[1.323,1.91,-1.434]}];
   replaceScene(readProject(s));
 });
 await dl('#save','窗边工作台.json');await load('窗边工作台.json');await preview('窗边工作台.png');
 await click('#exportBtn');await click('#outPalette');await p.mouse.move(15,15);await p.locator('#dialog').screenshot({path:path.join(out,'批量上色.png')});
 await p.locator('#palCanvas').screenshot({path:path.join(out,'工作台配色.png')});
 if(!process.env.SKIP_ZIP){await dl('#palExport','窗边工作台_AE色组.zip');await click('#doneExport');}else await click('#close');
 await p.evaluate(()=>{
   const s=initial('blank');s.name='林地与旧墙';s.view.grid=s.view.points=s.view.guides=false;s.grid.step=.25;s.length=72;s.res=[1280,720];
   const part=(k,name,x,z,y,a,w,h,d,extra={})=>{
     const o={...obj(k,x,z,y,a),w,h,d,name,...extra};if(Terrain.supports(o))Terrain.clean(o,o);s.objects.push(o);return o;
   };
   const floor=part('forestFloor','林地 · 砸坑和起伏',0,-1,-1.13,0,18,1.2,21,{relief:.18,detail:.99,seed:93,cuts:[
     {type:'impact',shape:'rough',u:1.15,v:2,w:2.68,h:2.11,depth:.64,rough:.8,seed:124},
     {type:'bump',shape:'oval',u:-2.9,v:1.5,w:2.9,h:2.35,depth:.48,seed:241},
     {type:'dent',shape:'oval',u:4.41,v:.6,w:2.9,h:3.4,depth:.44,seed:34}
   ]});
   const at=(x,z)=>Terrain.height(floor,x,z)??0;
   part('wall','旧墙 · 破洞和单侧凹陷',.1,-2.15,-.22,0,8.6,3.9,.37,{cuts:[
     {type:'through',shape:'rough',u:.13,v:.04,w:3.32,h:2.91,rough:.94,seed:29},
     {type:'burst',shape:'rough',u:-2.89,v:.47,w:1.48,h:1.21,depth:.23,rough:.84,seed:106}
   ]});
   for(const x of [-4.16,4.34]){
     part('wall','墙柱',x,-2.17,-.23,0,.44,4.17,.64);
     part('box','压顶',x,-2.17,3.94,0,.54,.13,.74);
   }
   part('wall','墙顶收边',.1,-2.15,3.68,0,8.37,.15,.47);
   for(const [x,z,k,h] of [[-5.6,-1.8,'tree',7.8],[5.35,-3.6,'pine',7.8],[-2.1,-8.45,'pine',5.7],[3.1,-10.6,'tree',6.8],[-4.4,-8.7,'tree',7.2],[5.9,1.5,'tree',8.3],[.51,-7.6,'pine',4.27],[-3.2,.56,'bush',1.13],[-2.17,.46,'bush',.71],[3.8,-1.5,'bush',1.24],[4.8,-.51,'bush',.84],[-4.2,3.5,'bush',.61],[2.84,3.53,'bush',.83]]){
     const w=k==='bush'?h*1.41:h*(k==='pine'?.44:.57);
     part(k,kinds[k][0],x,z,at(x,z),0,w,h,w);
   }
   for(let i=0;i<18;i++){
     const x=-3.8+i*.442,z=-1.47+.29*Math.sin(15*i);
     part('grass','墙边细草',x,z,at(x,z),i*8,.42,.2+.09*Math.cos(i*11),.36);
   }
   part('mountain','远山',-9,-40,-5,0,86,15,20);
   const camera=(x,y,z,a,pitch,dist,fov)=>{
     const d=dist*Math.cos(pitch*R);
     return cam(a,pitch,dist,x-d*Math.sin(a*R),y-dist*Math.sin(pitch*R),z-d*Math.cos(a*R),fov);
   };
   s.cam=camera(2.61,2.14,6.48,19,7,7.39,75);
   s.keys=[s.cam,camera(.44,1.45,2.88,4,0,5,65)].map((c,i)=>({cam:c,frame:i?72:1,curve:[...EASE]}));
   s.point=0;s.points=[{name:'草坡顶',p:[-2.9,at(-2.9,.5),.5]},{name:'前景坑底',p:[1.15,at(1.15,1),1]},{name:'穿墙洞口',p:[.23,1.77,-1.965]}];
   replaceScene(readProject(s));
 });
 await dl('#save','林地与旧墙.json');await load('林地与旧墙.json');await preview('林地与旧墙.png');
 await p.evaluate(()=>seek(72));await preview('旧墙末帧.png');
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
build().catch(e=>{console.error(e);process.exit(1)});
