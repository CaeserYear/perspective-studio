let exporting=null;
function modal(title,html){
 $('dialog').classList.remove('layered','paletteDialog','catalogue','sculptor');
 stopPlay();showTip();draw();$('dialogTitle').textContent=title;
 $('body').innerHTML=html+'<p id="error" class="error" role="alert"></p>';
 $('dialog').showModal();$('dialog').scrollTop=0;
}
function closeModal(){
 if(exporting){exporting.abort();return;}
 $('dialog').close();
}
function showScenes(){Catalogue.show('scenes');}
function showModels(){Catalogue.show();}
function showModelIn(){
 const example={objects:[{k:'table',x:0,z:0,name:'书桌'},{k:'seat',x:0,z:.84,a:180,w:.48,h:.93,d:.55,name:'木椅'}]};
 const request='请帮我给「镜头草稿台」建模，返回纯 JSON，格式为 {"objects":[{"k":"box","x":0,"y":0,"z":0,"w":1,"h":1,"d":1,"a":0,"name":"方块"}]}。单位为米，x、z 是底面中心，y 是底高。+X 向右，+Y 向上，+Z 朝向正面。w/h/d 是宽高深，a 是绕 Y 轴的角度（-180 到 180，90 度时正面朝 +X）。范围 x,z ±500，y -100 至 500，尺寸 0.03 至 500。建筑可设 floors 1–20 和 cols 1–12。最多 500 个物件。参考点、放置与地形编辑可在场景中调整。需要遮挡角色的物件可以指定 foreground 为 true。可用类型和默认尺寸（宽、高、深）如下。\\n'+Object.entries(kinds).map(([k,v])=>k+'='+v[0]+' '+v.slice(1,4).join('×')).join('，')+'。\\n我要搭建的场景是……';
 modal('导入模型',hint('让 GPT 按本平台的格式搭建场景，然后把模型 JSON 粘贴到这里。仅添加物件，保留当前机位和关键帧。')+`<div class="row"><button class="ctrl" id="copyPrompt">${icon('copy',14)}复制建模提示词</button><button class="ctrl" id="example">填入桌椅示例</button></div><textarea id="modelText" placeholder='{"objects":[{"k":"building","x":0,"z":0,"h":12}]}' spellcheck="false"></textarea><input id="modelFile" type="file" accept=".json,application/json" hidden><div class="row"><button id="modelOpen" class="ctrl">从文件读取</button><div class="fill"></div><button class="primary" id="insert">添加到场景</button></div>`);
 $('copyPrompt').onclick=async()=>{
   const prompt=request.replaceAll('\\n','\n');
   try{await navigator.clipboard.writeText(prompt);$('copyPrompt').textContent='已复制';}
   catch{$('modelText').value=prompt;$('modelText').select();$('error').textContent='请按 ⌘ C 复制已选中的提示词。';}
 };
 $('example').onclick=()=>{$('modelText').value=JSON.stringify(example,null,2);$('error').textContent='';};
 $('modelOpen').onclick=()=>$('modelFile').click();
 $('modelFile').onchange=async e=>{try{$('modelText').value=await readTextFile(e.target.files[0]);}catch(e){$('error').textContent=e.message;}};
 $('insert').onclick=()=>{
   try{
     const s=$('modelText').value.trim().replace(/^\x60{3}(json)?\s*/i,'').replace(/\x60{3}$/,'');
     const raw=JSON.parse(s),items=readObjects(Array.isArray(raw)?raw:raw.objects);
     if(!items.length||items.length+state.objects.length>LIMIT)throw Error('请检查物件数量，当前还可添加 '+(LIMIT-state.objects.length)+' 个。');
     if(pushObjects(items)){closeModal();msg('已加入 '+items.length+' 个可编辑物件。');}
   }catch(e){$('error').textContent=e instanceof SyntaxError?'无法读取 JSON，请检查引号、逗号和括号。':e.message;}
 };
}
function showMotion(){
 const endAt=state.frame===state.length;
 const choices={push:'推进',pull:'后退',left:'向左平移',right:'向右平移',up:'升高',down:'下降',orbit:'环绕',pan:'原地摇镜',zoom:'变焦拉近'};
 const start=endAt?1:state.frame;
 modal('快速运镜',`<label>镜头运动<select id="preset" class="fill">${optionList(choices,'push')}</select></label><div class="pair"><label class="unit"><span id="amountLabel">距离 m</span><input type="number" id="amount" min=".01" max="500" step=".1" value="${snapNum(Math.min(3,state.cam.dist*.4),2)}"></label><label class="unit">终点帧<input type="number" id="toFrame" min="${start+1}" max="${state.length}" value="${state.length}"></label></div>`+hint('从第 '+start+' 帧起，替换到终点帧之间的机位，保留区间之外的关键帧。新镜头默认平滑启停，可拖动右下角曲线手柄修改。')+'<button class="primary" id="makeMove">生成并预览</button>');
 $('preset').onchange=()=>{
   const deg=['pan','orbit','zoom'].includes($('preset').value);
   $('amountLabel').textContent=deg?'角度 °':'距离 m';$('amount').value=deg?20:2;$('amount').min=deg?-179:.01;$('amount').max=deg?179:500;
 };
 $('makeMove').onclick=()=>{
   const dir=$('preset').value,m=$('amount').valueAsNumber,to=$('toFrame').valueAsNumber;
   if(!Number.isFinite(m)||m===0||m<+$('amount').min||m>+$('amount').max||!Number.isInteger(to)||to<=start||to>state.length){$('error').textContent='请检查运动幅度与终点帧。';return;}
   const a=Motion.sample(state.keys,start,state.cam),b={...a},B=basis(a,1920,1080);
   const shift=v=>['tx','ty','tz'].forEach((k,i)=>b[k]+=v[i]);
   if(dir==='orbit'||dir==='pan'){
     b.yaw=wrapAngle(a.yaw+m);
     if(dir==='pan')shift(sub(B.eye,basis(b,1920,1080).eye));
   }else if(dir==='zoom')b.fov=clamp(a.fov-m,20,115);
   else if(dir==='push'||dir==='pull')shift(mul(B.fwd,dir==='push'?m:-m));
   else if(dir==='left'||dir==='right')shift(mul(B.rt,dir==='left'?-m:m));
   else shift([0,dir==='up'?m:-m,0]);
   if(cameraFields.some(([k,l,u,min,max])=>b[k]<min||b[k]>max)||cameraFields.every(([k])=>a[k]===b[k])){$('error').textContent='已到机位边界，请减小幅度或换个方向。';return;}
   checkpoint();
   const fromKey=state.keys.find(k=>k.frame===start),toKey=state.keys.find(k=>k.frame===to);
   state.keys=state.keys.filter(k=>k.frame<start||k.frame>to);
   const first={frame:start,cam:a,curve:[...EASE]};
   if(fromKey?.name)first.name=fromKey.name;
   state.keys.push(first,{frame:to,curve:[...EASE],...toKey,cam:b});
   state.keys.sort((x,y)=>x.frame-y.frame);Cine.clipHolds(state);
   state.frame=start;state.cam={...a};clearGesture();tool='select';closeModal();refresh();togglePlay();
 };
}
function formatFields(){
 const defs={'1920x1080':'全高清 · 16∶9','1280x720':'高清 · 16∶9','3840x2160':'4K · 16∶9','1080x1920':'竖屏 · 9∶16','1440x1080':'标准 · 4∶3','1080x1080':'方形 · 1∶1',custom:'自定义'};
 const key=state.res.join('x');
 return `<label>画幅<select class="fill" id="resolution">${optionList(defs,defs[key]?key:'custom')}</select></label><div class="pair"><label class="unit">宽 px<input type="number" id="width" min="320" max="4096" value="${state.res[0]}"></label><label class="unit">高 px<input type="number" id="height" min="240" max="4096" value="${state.res[1]}"></label></div>`;
}
function bindFormat(){
 $('resolution').onchange=e=>{
   if(e.target.value==='custom')return;
   [$('width').value,$('height').value]=e.target.value.split('x');
 };
 $('width').oninput=$('height').oninput=()=>$('resolution').value='custom';
}
function applyFormat(){
 const res=[$('width').valueAsNumber,$('height').valueAsNumber];
 if(!res.every(Number.isInteger)||res[0]<320||res[0]>4096||res[1]<240||res[1]>4096)throw Error('宽度需为 320–4096，高度需为 240–4096。');
 if(res.join()!==state.res.join()){checkpoint();state.res=res;refresh();}
}
function showFormat(){
 modal('画幅设置',formatFields()+hint('相机使用水平视野。调整宽高比会改变上下取景范围。')+'<button id="applyRes" class="primary">应用画幅</button>');
 bindFormat();$('applyRes').onclick=()=>{try{applyFormat();closeModal();}catch(e){$('error').textContent=e.message;}};
}
function renderOutput(c,S,frame,mode,white,withLines){
 const g=c.getContext('2d'),w=c.width,h=c.height;
 const C=Motion.sample(S.keys,frame,S.cam),B=basis(C,w,h);
 g.clearRect(0,0,w,h);
 if(white){g.fillStyle='#fff';g.fillRect(0,0,w,h);}
 if(mode!=='grid'){
   const items=mode==='single'?[{...S.objects[S.active],visible:true}]:S.objects;
   const style=mode==='single'?S.view.style:mode;
   Renderer.paint(g,B,items,{style,width:S.view.width,selected:-1});
 }
 if(mode==='grid'||withLines){
   const v={...S.view};if(!v.grid&&!v.vertical&&!v.guides)v.guides=true;
   Guide.paint(g,B,{...S,cam:C,view:v});
 }
 return c;
}
function showExport(){
 const hasMotion=state.keys.length>=2;
 const choices={ink:'黑线白面',lines:'仅黑线 · 透明底',color:'彩色体块',grid:'仅辅助线 · 透明底'};
 if(activeObj())choices.single='仅选中物件';
 modal('导出画面与后期素材',`<div class="segments"><button id="outFrame">当前帧 PNG</button><button id="outZip">PNG 序列 ZIP</button><button class="gold" id="outLayers">${icon('layers',15)}分层序列</button></div><div id="range" class="row"><label class="unit fill">起始帧<input id="from" type="number" min="1" max="${state.length}" value="1"></label><label class="unit fill">结束帧<input id="to" type="number" min="1" max="${state.length}" value="${state.length}"></label><small>${state.fps} fps</small></div>${formatFields()}<label>图层<select id="outStyle" class="fill">${optionList(choices,state.view.style)}</select></label><div class="row"><label class="check"><input type="checkbox" id="paper" ${state.view.style==='ink'?'checked':''}>白色背景</label><div class="fill"></div><label class="check"><input type="checkbox" id="includeGrid">叠加透视辅助线</label></div><p id="exportTip" class="hint"></p><button class="primary" id="startExport"></button><button class="ctrl" id="outPalette">${icon('swatch')}后期上色 · AE 色组序列</button>`);
 bindFormat();
 function setSequence(seq){
   $('range').hidden=!seq;$('outFrame').classList.toggle('on',!seq);$('outZip').classList.toggle('on',seq);
   $('startExport').textContent=seq?'导出 PNG 序列':'导出第 '+state.frame+' 帧';
   $('exportTip').textContent=seq?(hasMotion?'':'当前镜头没有多个机位，导出的帧将相同。')+'解压到独立文件夹。在 Animate 把帧频设为 '+state.fps+' fps，选择「文件 → 导入 → 导入到舞台」，选第一张图，再确认导入序列。':'输出使用当前帧的相机。选中高亮、测量标记和时间轴不会出现在成图中。';
 }
 $('outFrame').onclick=()=>setSequence(false);$('outZip').onclick=()=>setSequence(true);setSequence(hasMotion);
 $('outStyle').onchange=e=>{
   const mode=e.target.value,grid=mode==='grid',transparent=mode==='lines'||grid;
   $('paper').disabled=transparent;$('paper').checked=mode==='ink';
   $('includeGrid').disabled=grid;if(grid)$('includeGrid').checked=false;
 };
 $('outLayers').onclick=()=>{
   const mode=$('outStyle').value;
   LayerExport.show({from:$('from').valueAsNumber,to:$('to').valueAsNumber,
      width:$('width').valueAsNumber,height:$('height').valueAsNumber,
      style:mode==='color'||mode==='lines'?mode:'ink',guide:$('includeGrid').checked||mode==='grid'});
 };
 $('outPalette').onclick=()=>Palette.show({from:$('range').hidden?state.frame:$('from').valueAsNumber,to:$('range').hidden?state.frame:$('to').valueAsNumber,width:$('width').valueAsNumber,height:$('height').valueAsNumber});
 $('startExport').onclick=exportNow;
}
async function exportNow(){
 if(exporting)return;
 const seq=!$('range').hidden,mode=$('outStyle').value,white=$('paper').checked,withLines=$('includeGrid').checked;
 const start=seq?$('from').valueAsNumber:state.frame,end=seq?$('to').valueAsNumber:state.frame;
 try{
   if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end>state.length||end<start)throw Error('请检查起止帧，应在 1 到 '+state.length+' 之间。');
   applyFormat();
 }catch(e){$('error').textContent=e.message;return;}
 const S=JSON.parse(JSON.stringify(state)),c=document.createElement('canvas');[c.width,c.height]=S.res;
 const render=frame=>renderOutput(c,S,frame,mode,white,withLines);
 const controller=new AbortController();exporting=controller;
 const prefix=({ink:'background',lines:'ink',grid:'guide',color:'blocks',single:'object'})[mode];
 const name=seq?prefix+'_'+String(start).padStart(4,'0')+'-'+String(end).padStart(4,'0')+'.zip':prefix+'_'+String(start).padStart(4,'0')+'.png';
 $('body').innerHTML=`<p id="progressText">正在准备画面…</p><progress class="wide" max="${end-start+1}" value="0" id="exportProgress"></progress><button id="cancelExport" class="ctrl">取消导出</button>`;
 $('cancelExport').onclick=()=>controller.abort();
 try{
   const blob=seq?await Motion.sequence({start,end,fps:S.fps,render,signal:controller.signal,prefix,progress:(n,N,bytes)=>{
     $('exportProgress').value=n;$('progressText').textContent='已生成 '+n+' / '+N+' 帧　'+(bytes/1048576).toFixed(1)+' MB';
   }}):await new Promise((resolve,reject)=>render(start).toBlob(b=>b?resolve(b):reject(Error('PNG 生成失败，请降低分辨率。')),'image/png'));
   if(controller.signal.aborted)throw new DOMException('取消','AbortError');
   dl(blob,name);
   $('body').innerHTML=`<b>${name}</b>${hint(S.res.join(' × ')+' 像素 · '+(end-start+1)+' 帧 · '+(blob.size/1048576).toFixed(2)+' MB。已请求浏览器下载。')}${seq?hint('解压后，在 Animate 将文档设置为 '+S.fps+' fps。导入到舞台时选择 '+prefix+'_'+String(start).padStart(4,'0')+'.png，并确认导入整个序列。'):''}<div class="row"><button class="ctrl" id="retryDownload">重新下载</button><div class="fill"></div><button id="doneExport" class="primary">完成</button></div>`;
   $('retryDownload').onclick=()=>dl(blob,name);$('doneExport').onclick=closeModal;
 }catch(e){
   if(e.name==='AbortError'){$('dialog').close();msg('已取消，未下载序列。');}
   else{$('body').innerHTML='<p class="error">'+escapeHtml(e.message)+'</p><button class="ctrl" id="retry">调整导出设置</button>';$('retry').onclick=showExport;}
 }finally{exporting=null;c.width=1;c.height=1;}
}
async function readTextFile(f){
 if(!f||f.size>8*1024*1024)throw Error('请选择不超过 8 MB 的 JSON 文件。');
 return (await f.text()).replace(/^\uFEFF/,'');
}
async function openProject(f){
 try{
   const d=JSON.parse(await readTextFile(f)),project=readProject(d);
   checkpoint();replaceScene(project);msg('已打开「'+state.name+'」'+(d.version===1?'，旧版颜色和尺寸已保留。':'。'));
 }catch(e){msg(e instanceof SyntaxError?'请检查 JSON 文件格式。':e.message);}
}
function showHelp(){
 modal('镜头草稿台 · 上手指南',`<h3>从构图到墙面</h3><ol><li>点左上角的场景名，新建空白场景或打开示例。在画面上方选择一点、两点或三点透视。</li><li>点「选线」，在地面一侧选红色 X 线或蓝色 Z 线。沿橙线点两次，墙就立起来了。也可以按 W 直接拖出墙脚。</li><li>按 R 在地面框出房间。选中墙，切换实墙、窗墙或门洞。用「放置」添其他模型。「在顶面搭建」可把工作面移到桌面或楼顶。</li></ol><h3>模型库与参考点</h3><ol><li>左侧「放置」打开模型库，可以搜索单件、成套空间或地形。选中一套空间，按预设机位打开，或整套放入当前镜头。</li><li>按 P 布点。在「定位」选择「物件表面」，点桌面保存位置，再点「放置模型」选台灯。选工作面则按当前底高和格距定位。参考点随工程保存，不会导出。</li><li>选实墙、竖直或水平板材、地面或路面，点「地形与坑洞」或「墙板开洞与凹陷」。先选效果，点图定位，再调尺寸和形状。点「新增」可再加一处。向背面检查贯穿后，点「应用到模型」。</li></ol><h3>镜头台 · C</h3><ol><li>点左上角场景名，选「放学后 · 运镜示例」。按 C 进入镜头台，空格播放，F 看片。点击下面的缩略图可以跳到任一机位。</li><li>在取景画面里「点站位」点地面，双击对准主体。也可以在右图拖动橙色相机和青色目标，侧视可调高度。选参考点后可以让相机看向它或移到它上面。</li><li>从当前构图重新开始，可点「从这里重拍」。点「追加机位」再摆终点，或在「自动运镜」设动作和秒数。先「试播」，喜欢再点「加入运镜」。</li><li>点两张画面中间的箭头，改时间、停留和速度曲线。用「全程平滑」连续经过多个机位，或用「直接切镜」跳到下一个构图。红色虚线表示切镜。</li><li>试拍时自动记录当前帧。点「应用镜头」再保存工程，或选「应用并导出」。返回并放弃修改可恢复原片。</li></ol><h3>主画布上的快速运镜</h3><ol><li>拖动环绕，Shift 拖动平移，滚动推进或后退，Option 滚动变焦。调整机位时自动记入当前帧，几何物件在全片共用。</li><li>在第一帧按 K，点击时间轴另一帧再移动相机。也可以用「快速运镜」。左右拖动菱形调整时间。</li><li>曲线横轴是时间，纵轴是镜头进度，越陡运动越快。选定相邻两帧之间的时间，拖动右下两个圆点。</li><li>导出 PNG 序列并解压。在 Animate 用相同画幅和帧率，选择「文件 → 导入 → 导入到舞台」，选第一张，再确认导入序列。</li></ol><h3>角色在桌子后面</h3><ol><li>点「导出 → 分层序列」，勾选要挡住角色的桌椅。其他物件默认作为背景。蓝色人形可以拖动试遮挡，不会导出。</li><li>「合为前景」用于成组遮挡。「每件一层」让每个选中物件获得自己的 PNG 序列。黑线白面会挡住角色，仅黑线会透出角色。</li><li>完整解压 ZIP，在 Animate 打开 Shot.xfl，在「角色绘画」层添加关键帧作画。可另存为 FLA。保留整个目录，PNG 按图层放在 LIBRARY 内。</li></ol><h3>多件物品一起上色</h3><ol><li>点「导出 → 后期上色」，新建色组，按类型或名字勾选物件，点「归入」。也可以自动按类型配色。记住色组后保存 JSON。</li><li>完整解压上色 ZIP，在 AE 运行「导入色组.jsx」，或手动将每个文件夹里的 PNG 作为一层导入，线稿在上。只需在一层改填充色，就能给整组换色。</li></ol><h3>快捷键</h3>${hint('C 镜头台　V 选择　M 移动　O 环绕　L 选线　W 画墙　R 房间　B 放置　P 布点　G 透视线　F 专注预览　Esc 取消　空格播放　← → 逐帧　⌘ Z 撤销　⌘ D 复制　⌘ S 保存')}${hint('工程与模型均在本机处理。暂存依赖浏览器和打开路径，请用「保存」下载 JSON 工程。需要 GPT 搭建场景时，可在「搭建 → 导入模型」复制格式说明。')}`);
}
function initFiles(){
 $('dialog').oncancel=e=>{e.preventDefault();closeModal();};
 $('dialog').onclose=()=>{$('body').replaceChildren();};
 $('close').onclick=closeModal;
 $('project').onclick=showScenes;$('save').onclick=saveProject;
 $('load').onclick=()=>$('file').click();
 $('file').onchange=async e=>{if(e.target.files[0])await openProject(e.target.files[0]);e.target.value='';};
 $('directorBtn').onclick=()=>Director.show();$('exportBtn').onclick=showExport;$('format').onclick=showFormat;
 $('automove').onclick=showMotion;$('helpBtn').onclick=showHelp;
 window.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
 window.addEventListener('drop',e=>{
   e.preventDefault();
   if(!$('dialog').open&&!$('director').open&&e.dataTransfer.files[0])openProject(e.dataTransfer.files[0]);
 });
}
