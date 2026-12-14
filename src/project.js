const titles={blank:'空白场景',afterSchool:'放学后 · 运镜示例',streetArt:'街角巷道',room:'窗边卧室',corridor:'高墙长阶',roof:'天台横拍',door:'门框俯拍',train:'车厢内部',street:'汽车与列车',...Library.templates};
scenes.afterSchool=()=>[structuredClone(directorSample.cam),structuredClone(directorSample.objects),{...directorSample.grid},-1];
scenes.blank=()=>[cam(30,19,11,0,1,0,65),[],{extent:120,step:.5,y:0,coarse:5},-1];
const defaultView={onSurface:false,points:true,follow:true,lockView:false,guides:true,grid:false,vertical:false,snap:true,x:true,z:true,y:false,horizon:true,marks:true,opacity:34,count:8,style:'ink',width:2.25};
const defaultBuild={height:3.2,thick:.16,axis:'auto',wall:'wall',closed:false,floor:true,roof:false};
const LIMIT=500;
let state,tool='select',tab='build',kind='building',focus=false,anchor=null,pin=null,hover=null,drag=null,shownLines=[],toastTimer,saveTimer;
const undoStack=[],redoStack=[];
const snapNum=(n,d=3)=>Number(n.toFixed(d));
const wrapAngle=n=>((n+180)%360+360)%360-180;
const num=(n,d,min,max)=>clamp(typeof n==='number'&&isFinite(n)?n:d,min,max);
const integer=(n,d,min,max)=>Math.round(num(n,d,min,max));
const textSafe=(s,d='')=>typeof s==='string'?s.trim().slice(0,60)||d:d;
const escapeHtml=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const activeObj=()=>state.objects[state.active];
function initial(slot){
 if(slot==='afterSchool')return structuredClone(directorSample);
 const [c,objects,grid,active,end]=scenes[slot]();
 const keys=end?[{frame:1,cam:{...c},curve:[...EASE]},{frame:96,cam:end,curve:[...EASE]}]:[];
 return {version:2,slot,name:titles[slot],cam:c,objects,grid,active:-1,view:{...defaultView,grid:slot==='blank'},build:{...defaultBuild},res:[1920,1080],frame:1,length:96,fps:24,loop:true,keys};
}
function readObjects(raw){
 if(!Array.isArray(raw)||raw.length>LIMIT)throw Error('模型列表格式有误或超过 '+LIMIT+' 个物件。');
 return raw.map((o,i)=>{
   if(!o||typeof o.k!=='string'||!Object.hasOwn(kinds,o.k))throw Error('第 '+(i+1)+' 个物件的类型无法识别。');
   const out=obj(o.k,0,0);
   for(const [k,l,u,min,max] of objectFields){
     if(o[k]!==undefined&&(!Number.isFinite(o[k])||o[k]<min-1e-6||o[k]>max+1e-6))throw Error('第 '+(i+1)+' 个物件的 '+k+' 应在 '+min+' 到 '+max+' 之间。');
     out[k]=num(o[k],out[k],min,max);
   }
   out.visible=o.visible!==false;
   if(typeof o.paletteId==='string'&&/^g[0-9]{1,6}$/.test(o.paletteId))out.paletteId=o.paletteId;
   if(o.foreground===true)out.foreground=true;
   if(/^#[0-9a-f]{6}$/i.test(o.c))out.c=o.c;
   if(textSafe(o.name))out.name=textSafe(o.name);
   if(o.floors!=null)out.floors=integer(o.floors,3,1,20);
   if(o.cols!=null)out.cols=integer(o.cols,3,1,12);
   if(Terrain.supports(out))Terrain.clean(out,o);
   return out;
 });
}
function readProject(data){
 if(!data||![1,2].includes(data.version)||!data.cam||!data.grid||!Array.isArray(data.objects))throw Error('请打开镜头草稿台的 JSON 工程。模型片段请用「导入模型」。');
 const take=(fields,raw,def)=>Object.fromEntries(fields.map(([k,l,u,min,max])=>[k,num(raw[k],def[k],min,max)]));
 const slot=Object.hasOwn(titles,data.slot)?data.slot:'blank';
 const S=initial(slot),D=data.view||{},C=data.build||{};
 S.name=textSafe(data.name,S.name);S.cam=take(cameraFields,data.cam,S.cam);S.grid=take(gridFields,data.grid,S.grid);
 Position.load(S,data);
 if(data.palette)S.palette=Palette.settings(data.palette);
 if(data.layerOptions)S.layerOptions=LayerExport.settings(data.layerOptions);
 S.objects=readObjects(data.objects);S.active=integer(data.active,-1,-1,S.objects.length-1);
 S.view={...defaultView};
 for(const k of Object.keys(defaultView))if(typeof defaultView[k]==='boolean'&&typeof D[k]==='boolean')S.view[k]=D[k];
 S.view.count=integer(D.count,8,3,32);S.view.opacity=integer(D.opacity,34,5,100);S.view.width=num(D.width,2.25,.5,8);
 S.view.style=D.style==='color'||data.version===1?'color':'ink';
 if(data.version===1){S.view.guides=false;S.view.grid=D.grid!==false;S.grid.y=num(D.placeY,S.grid.y,-100,500);}
 S.build={height:num(C.height,3.2,.1,500),thick:num(C.thick,.16,.03,10),axis:['x','z','free'].includes(C.axis)?C.axis:'auto',wall:['roomWall','doorway'].includes(C.wall)?C.wall:'wall',closed:!!C.closed,floor:C.floor!==false,roof:!!C.roof};
 S.res=[integer(data.res?.[0],1920,320,4096),integer(data.res?.[1],1080,240,4096)];
 S.length=integer(data.length,96,2,3600);S.frame=integer(data.frame,1,1,S.length);
 S.fps=integer(data.fps,24,1,120);S.loop=data.loop!==false;
 const seen=new Set();
 S.keys=(Array.isArray(data.keys)?data.keys:[]).map(k=>{
   if(!k?.cam||!Number.isInteger(k.frame)||k.frame<1||k.frame>S.length||seen.has(k.frame))throw Error('关键帧缺失、重复或超出时间轴。');
   seen.add(k.frame);const curve=EASE.map((v,i)=>num(k.curve?.[i],v,0,1));
   const key={frame:k.frame,cam:take(cameraFields,k.cam,S.cam),curve};
   if(Motion.pathTypes.includes(k.path))key.path=k.path;
   if(k.hold>0)key.hold=integer(k.hold,0,0,3599);
   if(textSafe(k.name))key.name=textSafe(k.name).slice(0,32);
   return key;
 }).sort((a,b)=>a.frame-b.frame);
 S.keys.forEach((k,i)=>{
   if(k.hold){k.hold=Math.min(k.hold,(S.keys[i+1]?.frame??k.frame+1)-k.frame-1);if(!k.hold)delete k.hold;}
 });
 S.cam=Motion.sample(S.keys,S.frame,S.cam);return S;
}
function msg(s){
 $('toast').textContent=s;$('toast').hidden=!s;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').hidden=true,3200);
}
const storageKey='canyang.shot-studio.project.2';
function storeLocal(){
 clearTimeout(saveTimer);
 try{localStorage.setItem(storageKey,JSON.stringify(state));$('saved').textContent='已暂存至本机';}
 catch{$('saved').textContent='请保存工程';}
}
function persist(){clearTimeout(saveTimer);saveTimer=setTimeout(storeLocal,400);}
function checkpoint(){
 stopPlay();
 const snapshot=JSON.stringify(state);
 if(undoStack.at(-1)!==snapshot)undoStack.push(snapshot);
 if(undoStack.length>75)undoStack.shift();
 redoStack.length=0;syncHistory();persist();
}
function syncHistory(){$('undo').disabled=!undoStack.length;$('redo').disabled=!redoStack.length;}
function clearGesture(){anchor=null;pin=null;hover=null;drag=null;$('measure').textContent='';}
function replaceScene(S){
 state=S;tool='select';tab='build';clearGesture();refresh();$('panel').scrollTop=0;persist();
}
function historyMove(isRedo){
 stopPlay();
 const from=isRedo?redoStack:undoStack,to=isRedo?undoStack:redoStack;
 if(!from.length)return;
 to.push(JSON.stringify(state));state=JSON.parse(from.pop());
 clearGesture();refresh();persist();
}
function pushObjects(list,finish=true){
 if(!list.length||list.length+state.objects.length>LIMIT){msg('每个场景可容纳 '+LIMIT+' 个物件。');return false;}
 try{list=readObjects(list);}catch(e){msg(e.message);return false;}
 checkpoint();state.objects.push(...list);state.active=state.objects.length-1;
 clearGesture();tab='build';if(finish)tool='select';refresh();$('panel').scrollTop=0;return true;
}
function selectObject(i){
 state.active=i;tab='build';tool='select';clearGesture();refresh();$('panel').scrollTop=0;
}
function deleteObject(){
 if(!activeObj())return;
 checkpoint();state.objects.splice(state.active,1);selectObject(-1);
}
function duplicateObject(){
 const o=activeObj();if(!o)return;
 const x=o.x+state.grid.step*(o.x<480?1:-1);
 pushObjects([{...o,x}]);
}
function saveProject(){
 dl(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),state.name+'-镜头.json');
 msg('已生成工程文件。请把下载的 JSON 和分镜一起保管。');
}
