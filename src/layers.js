// The same plan drives the composite preview, sequential PNG jobs and XFL stack.
// Membership lives on objects, so deleting or duplicating an item cannot shift the others.
const LayerExport=(()=>{
 const settings=(raw={})=>({
   individual:raw.individual===true, keep:raw.keep!==false, depth:raw.depth===true, guide:raw.guide===true
 });
 const label=(o,i)=>o.name||kinds[o.k][0]+' '+String(i+1).padStart(2,'0');
 const allIds=S=>S.objects.flatMap((o,i)=>o.visible===false?[]:[i]);
 const pad=n=>String(n).padStart(4,'0');
 const isDesk=o=>['table','seat'].includes(o.k)||/课桌|课本|书桌|讲桌|讲义|椅子|座椅/.test(o.name||'');
 function plan(S,chosen,opts,start){
   const B=basis(Motion.sample(S.keys,start,S.cam),...S.res);
   const ids=allIds(S),membership=S.objects.map(()=>-1),layers=[];
   const front=ids.filter(i=>chosen.has(i)),others=ids.filter(i=>!chosen.has(i));
   const depth=i=>{const o=S.objects[i];return B.toCam([o.x,o.y+o.h/2,o.z])[2];};
   const add=(role,name,items,folder)=>{
     const idx=layers.length;
     items.forEach(i=>membership[i]=idx);
     layers.push({role,name,items,folder:String(idx+1).padStart(3,'0')+'_'+folder,files:[]});
   };
   if(opts.guide)add('guide','透视辅助线',[],'guides');
   if(opts.individual){
     front.sort((a,b)=>depth(a)-depth(b)||a-b);
     for(const i of front)add('front',label(S.objects[i],i)+' · '+pad(i+1),[i],'item_'+pad(i+1));
   }else if(front.length)add('front','前景',front,'foreground');
   add('draw','角色绘画',[],'drawing');
   if(opts.keep&&others.length)add('back','背景',others,'background');
   return {layers,membership};
 }
 function framePainter(S,P,opts,frame,w,h){
   const C=Motion.sample(S.keys,frame,S.cam),B=basis(C,w,h);
   const opt={style:opts.style,width:S.view.width,selected:-1};
   let split;
   return (g,index)=>{
     const layer=P.layers[index];
     if(layer.role==='draw')return;
     if(layer.role==='guide'){
       const v={...S.view};
       if(!v.grid&&!v.vertical&&!v.guides)v.guides=true;
       Guide.paint(g,B,{...S,cam:C,view:v});
     }else if(opts.depth){
       if(!split)split=Renderer.separate(B,S.objects,opt,P.membership);
       split(g,index);
     }else{
       Renderer.paint(g,B,layer.items.map(i=>S.objects[i]),opt);
     }
   };
 }
 function jobs(S,opts,start,end,c){
   const chosen=new Set(allIds(S).filter(i=>S.objects[i].foreground));
   if(!chosen.size)throw Error('请先选择至少一个前景物件。');
   const P=plan(S,chosen,opts,start),{layers}=P;
   const n=(end-start+1)*(layers.length-1);
   if(n+3>=65535)throw Error('图片数量过多，请缩短帧段或合并前景。');
   const [width,height]=S.res,g=c.getContext('2d'),entries=[];
   let painted=0,paint;
   for(let f=start;f<=end;f++){
     layers.forEach((layer,i)=>{
       if(layer.role==='draw')return;
       const name='LIBRARY/'+layer.folder+'/L'+String(i+1).padStart(3,'0')+'_'+pad(f)+'.png';
       layer.files.push(name);
       entries.push({name,data:()=>{
         if(painted!==f){paint=null;paint=framePainter(S,P,opts,f,width,height);painted=f;}
         g.clearRect(0,0,width,height);
         paint(g,i);
         return c;
       }});
     });
   }
   const tracks=layers.map((l,i)=>{
     if(l.role==='draw')return (i+1)+'　角色绘画（空白，直接在这里画角色）';
     const names=l.items.map(j=>label(S.objects[j],j)).join('、');
     return (i+1)+'　'+l.name+'　LIBRARY/'+l.folder+(names?'\n　　'+names:'');
   });
   const info=['镜头草稿台　'+S.name,width+' × '+height+' px　'+S.fps+' fps　共 '+(end-start+1)+' 帧',
     '完整解压后用 Animate 打开 Shot.xfl，保留同目录的 DOMDocument.xml 和 LIBRARY。需要单个文件时可另存为 FLA。',
     'PNG 的编号保留原片第 '+start+' 至 '+end+' 帧，Animate 工程从第 1 帧开始。',
     '请在「角色绘画」层插入空白关键帧作画。蓝色试位人形仅在草稿台里显示。',
     opts.depth?'各物件仅包含摄影机看得到的区域。':'各层完整绘制，前景位于角色层上方。',
     opts.style==='lines'?'当前是纯线条图层，物件内部透明。要挡住角色，请导出黑线白面。':'物件以外的区域透明。',
     '','图层顺序（从上到下）',...tracks,'','手动导入时，为每个序列新建一个图层，选第 1 帧，用「导入到舞台」打开对应文件夹的第一张 PNG，确认导入整组。'].join('\n');
   const files=AnimateXFL.files({width,height,fps:S.fps,start,end,layers});
   entries.push(...files,{name:'图层说明.txt',data:()=>info});
   return {entries,count:n,layers:layers.length-1,comment:'Shot.xfl | Frames '+start+'-'+end+', '+S.fps+' fps'};
 }
 async function download(opts,start,end){
   if(exporting)return;
   const S=JSON.parse(JSON.stringify(state)),c=document.createElement('canvas');
   [c.width,c.height]=S.res;
   const controller=new AbortController();exporting=controller;
   const filename='layers_'+pad(start)+'-'+pad(end)+'.zip';
   modal('导出分层序列','<b id="progressText">正在准备图层…</b><progress id="exportProgress" class="wide" value="0"></progress><p id="layerProgress" class="muted"></p><button class="ctrl" id="cancelExport">取消导出</button>');
   $('cancelExport').onclick=()=>controller.abort();
   try{
     const job=jobs(S,opts,start,end,c);
     const blob=await Motion.archive({...job,signal:controller.signal,progress:(i,n,bytes)=>{
       $('exportProgress').max=n;$('exportProgress').value=i;
       $('progressText').textContent=i<=job.count?'正在绘制第 '+(start+Math.floor((i-1)/job.layers))+' 帧　·　图层 '+((i-1)%job.layers+1)+' / '+job.layers:'正在写入 Animate 工程…';
       $('layerProgress').textContent=Math.min(job.count,i)+' / '+job.count+' 张 PNG　·　'+(bytes/1048576).toFixed(1)+' MB';
     }});
     if(controller.signal.aborted)throw new DOMException('取消','AbortError');
     dl(blob,filename);
     modal('分层序列已生成',`<b>${filename}</b>${hint(job.count+' 张 PNG　·　'+job.layers+' 个序列　·　'+S.fps+' fps　·　'+(blob.size/1048576).toFixed(1)+' MB')}<p>完整解压后，用 Animate 打开 <b class="gold">Shot.xfl</b>，在「角色绘画」层画角色。可另存为 FLA。</p>${hint('每层的 PNG 帧序列都在 LIBRARY 里。请保留解压后的文件夹结构。')}<div class="row"><button class="ctrl" id="retryDownload">重新下载</button><div class="fill"></div><button class="primary" id="doneExport">完成</button></div>`);
     $('retryDownload').onclick=()=>dl(blob,filename);$('doneExport').onclick=closeModal;
   }catch(e){
     const aborted=e.name==='AbortError';
     modal(aborted?'已取消导出':'未完成导出',hint(aborted?'已停止生成，不会下载不完整的文件。':escapeHtml(e.message))+'<button id="retryLayers" class="ctrl">返回分层设置</button>');
     $('retryLayers').onclick=()=>show({from:start,to:end,style:opts.style});
   }finally{exporting=null;c.width=c.height=1;}
 }
 // Preview-only stand-in. No drawing or selection marks enter framePainter.
 function drawActor(g,x,y,size){
   g.save();g.translate(x,y-size);g.scale(size/100,size/100);
   g.fillStyle='#2476c7';g.strokeStyle='#1a5eac';g.lineWidth=1.2;g.lineJoin='round';
   const body=new Path2D('M-4 16 Q-11 18 -12 22 L-16 41 -17 52 Q-16 56 -13 54 L-9 40 -7 31 -7 45 -10 54 -8 73 -9 93 -13 97 Q-14 100 -5 99 L-2 95 0 74 1 57 4 74 6 96 9 99 16 99 Q17 97 12 94 L11 73 10 53 8 44 7 31 10 40 14 54 Q17 55 18 51 L16 39 12 23 Q11 19 4 16 L3 11 -3 11 Z');
   g.fill(body);g.stroke(body);
   g.beginPath();g.ellipse(0,8,7,8.5,0,0,Math.PI*2);g.fill();g.stroke();
   g.restore();
 }
 const checked=v=>v?'checked':'';
 const box=(id,name,v)=>`<label class="check"><input type="checkbox" id="${id}" ${checked(v)}>${name}</label>`;
 function show(preset={}){
   const opt=settings(state.layerOptions),ids=allIds(state);
   const chosen=new Set(ids.filter(i=>state.objects[i].foreground));
   if(!state.layerOptions&&!chosen.size&&ids.includes(state.active))chosen.add(state.active);
   const desks=ids.filter(i=>isDesk(state.objects[i]));
   if(preset.guide)opt.guide=true;
   const style=preset.style||state.view.style;
   const from=integer(preset.from,1,1,state.length),to=integer(preset.to,state.length,1,state.length);
   const field=(id,label,min,max,value)=>`<label class="unit">${label}<input type="number" id="${id}" min="${min}" max="${max}" value="${value}"></label>`;
   modal('分层序列 · Animate',`<div class="layerLayout">
    <div class="layerLeft">
     <div class="row">
       <div class="segments" id="layerViews"><button data-view="mixed" class="on">合成预览</button><button data-view="front">前景</button><button data-view="back">背景</button></div>
       <div class="fill"></div>${box('actor','试放角色',true)}
     </div>
     <div id="layerMat"><canvas id="layerPreview" aria-label="点击选择前景，拖动人形试遮挡"></canvas></div>
     <div id="layerScrub" class="row"><span>第 <b class="gold" id="layerNow"></b> 帧</span><input id="layerFrame" class="fill" aria-label="预览帧" type="range" min="1" max="${state.length}" value="${state.frame}"><small>${state.length} 帧</small></div>
     <div class="row"><small id="pickHint" class="fill"></small><button id="resetActor" class="ctrl">重置人形</button></div>
     <div class="layerStack">
      <div id="stackFront" class="row">${icon('layers',16)}<b>前景</b><span id="frontDescription"></span></div>
      <div class="row actorRow">${icon('pen',16)}<b>角色绘画</b><span>空白图层，打开工程后可直接画</span></div>
      <div class="row" id="stackBack">${icon('layers',16)}<b>背景</b><span id="backDescription"></span></div>
     </div>
    </div>
    <div class="layerRight">
      <div class="row"><b>选择挡住角色的物件</b><div class="fill"></div><span class="gold" id="selectedCount"></span></div>
      <div class="row"><input id="layerSearch" class="fill" type="search" autocomplete="off" placeholder="搜索名称或类型" aria-label="搜索物件"><button class="ctrl" id="onlyChosen">只看已选</button></div>
      <div class="row layerQuick">
        <button id="checkMatches">全选</button><button id="removeMatches">清空</button>
        ${desks.length?'<button id="chooseDesks" class="tint">选桌椅</button>':''}
        <div class="fill"></div><small id="matchCount"></small>
      </div>
      <div id="layerList"></div>
      <div class="segments"><button id="joinLayers">选中合为前景</button><button id="splitLayers">每件一层</button></div>
      <div class="row wrap">${box('keepRest','其余合为背景',opt.keep)}${box('byDepth','按三维遮挡裁切',opt.depth)}</div>
      <div class="row"><select id="layerStyle" class="fill" aria-label="分层风格">${optionList({ink:'黑线白面',color:'彩色体块',lines:'仅黑线'},style)}</select>${box('layerGuide','辅助线单独成层',opt.guide)}</div>
      <small id="depthTip"></small>
    </div>
   </div>
   <div class="layerSpecs">
    ${field('from','起始帧',1,state.length,from)}${field('to','结束帧',1,state.length,to)}
    <span class="muted">${state.fps} fps</span><div class="divider"></div>
    ${field('width','宽',320,4096,integer(preset.width,state.res[0],320,4096))}${field('height','高',240,4096,integer(preset.height,state.res[1],240,4096))}<small>px</small>
   </div>
   <div class="row layerFoot"><div class="fill"><b id="layerSummary"></b><div class="muted" id="layerNote"></div></div><button class="ctrl" id="keepLayers">记住分层</button><button class="primary" id="exportLayers">${icon('export')}导出分层 ZIP</button></div>`);
   $('dialog').classList.add('layered');
   const canvas=$('layerPreview'),g=canvas.getContext('2d');
   let view='mixed',only=false,matched=[],moving=null,currentBasis,focusId=-1;
   const defaultActor={x:.54,y:.67,h:.37},actor={...defaultActor};
   function opts(){
     return {individual:opt.individual,keep:$('keepRest').checked,depth:$('byDepth').checked,
             guide:$('layerGuide').checked,style:$('layerStyle').value};
   }
   function startFrame(){return integer($('from').valueAsNumber,1,1,state.length);}
   function paint(){
     const config=opts(),frame=+$('layerFrame').value;
     const w=integer($('width').valueAsNumber,state.res[0],320,4096),h=integer($('height').valueAsNumber,state.res[1],240,4096);
     const s=Math.min(1248/w,730/h),W=Math.round(w*s),H=Math.round(h*s);
     if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
     g.clearRect(0,0,W,H);
     if(view==='mixed'){g.fillStyle='white';g.fillRect(0,0,W,H);}
     currentBasis=basis(Motion.sample(state.keys,frame,state.cam),W,H);
     // For a depth-aware preview the visible contributions of all selected
     // objects may be drawn as one pass, even for a large per-item export.
     const P=plan(state,chosen,{...config,individual:config.individual&&!config.depth},startFrame());
     const draw=framePainter(state,P,config,frame,W,H);
     for(let i=P.layers.length-1;i>=0;i--){
       const l=P.layers[i];if(view!=='mixed'&&view!==l.role)continue;
       if(l.role==='draw'){
         if($('actor').checked)drawActor(g,W*actor.x,H*actor.y,H*actor.h);
       }else draw(g,i);
     }
     if(focusId>=0&&ids.includes(focusId)){
       g.save();g.globalAlpha=.9;
       Renderer.paint(g,currentBasis,[state.objects[focusId]],{style:'lines',width:3.8,selected:0,accent:'#e87c10'});
       g.restore();
     }
     $('layerNow').textContent=frame;
   }
   function refreshList(){
     const q=$('layerSearch').value.trim().toLowerCase();
     const list=$('layerList'),scroll=list.scrollTop;
     const terms=q.split(/\s+/).filter(Boolean);
     matched=ids.filter(i=>{
       const o=state.objects[i],hay=(label(o,i)+' '+kinds[o.k][0]+' '+o.k).toLowerCase();
       return (!only||chosen.has(i))&&terms.every(t=>hay.includes(t));
     });
     $('matchCount').textContent=matched.length+' 项';
     $('checkMatches').textContent=q||only?'全选结果':'全选';
     $('removeMatches').textContent=q||only?'取消勾选':'清空';
     $('onlyChosen').classList.toggle('on',only);
     list.innerHTML=matched.map(i=>{
       const o=state.objects[i],name=escapeHtml(label(o,i));
       return `<label class="layerItem" title="${name}"><input data-layer-item="${i}" type="checkbox" ${checked(chosen.has(i))}>${icon(paths[o.k]?o.k:'box',15)}<span class="fill">${name}</span><small>${pad(i+1)}</small></label>`;
     }).join('')||hint(ids.length?'没有匹配的物件。':'请先回到场景添加或显示物件。');
     list.scrollTop=scroll;
   }
   function update(){
     const o=opts(),n=chosen.size,rest=o.keep?ids.length-n:0;
     const layers=(o.individual?n:Number(n>0))+Number(rest>0)+Number(o.guide);
     const a=$('from').valueAsNumber,b=$('to').valueAsNumber;
     const valid=[a,b].every(Number.isInteger)&&a>=1&&b>=a&&b<=state.length;
     const frames=valid?b-a+1:0;
     $('selectedCount').textContent=n+' / '+ids.length;
     $('joinLayers').classList.toggle('on',!o.individual);
     $('splitLayers').classList.toggle('on',o.individual);
     $('frontDescription').textContent=n?n+' 件物件'+(o.individual?' · '+n+' 层':' · 合为 1 层'):'在画面或右边列表勾选物件';
     $('stackFront').classList.toggle('empty',!n);
     $('backDescription').textContent=rest?rest+' 件物件 · 合为 1 层':o.keep?'没有剩余物件':'不导出其余物件';
     $('stackBack').classList.toggle('empty',!rest);
     $('depthTip').textContent=o.style==='lines'?'仅导出轮廓，内部透明。要遮住角色，请改用黑线白面。':
       o.depth?'只保留每帧实际可见的部分。适合物件交错，移层可能露空。':'每层独立绘制。前景始终挡住角色和背景。';
     $('depthTip').classList.toggle('gold',o.style==='lines');
     $('layerSummary').textContent=valid?layers+' 个序列 × '+frames+' 帧 · '+(frames*layers).toLocaleString('zh-CN')+' 张 PNG':'帧范围无效';
     $('layerNote').textContent='包含 Shot.xfl 和空白角色层'+(o.guide?' · 辅助线在最上方':'')+(ids.length<state.objects.length?' · 跳过 '+(state.objects.length-ids.length)+' 件隐藏物件':'');
     $('pickHint').textContent=view==='mixed'&&$('actor').checked?'点物件切换前景。蓝色人形可拖动，⌥ 滚动缩放，不导出。':'点击画面或勾选列表中的物件，切换前景。';
     $('resetActor').disabled=view!=='mixed'||!$('actor').checked;
     $('actor').disabled=view!=='mixed';
     $('layerViews').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.view===view));
     const reason=!n?'选择要单独导出的物件，或点「全选」。':!valid?'起止帧应在 1 到 '+state.length+' 之间，且起始帧不晚于结束帧。':frames*layers+3>=65535?'图片数量过多，请缩短帧段或合并前景。':'';
     $('exportLayers').disabled=!!reason;
     $('error').textContent=reason;
     paint();
   }
   function mark(items,on){
     items.forEach(i=>on?chosen.add(i):chosen.delete(i));
     focusId=-1;refreshList();update();
   }
   function toggle(i){
     if(i<0)return;
     mark([i],!chosen.has(i));
   }
   $('layerList').onchange=e=>{
     if(e.target.matches('[data-layer-item]'))mark([+e.target.dataset.layerItem],e.target.checked);
   };
   $('layerList').onpointermove=e=>{
     const id=e.target.closest('.layerItem')?.querySelector('input').dataset.layerItem;
     if(id!=null&&+id!==focusId){focusId=+id;paint();}
   };
   $('layerList').onpointerleave=()=>{if(focusId!==-1){focusId=-1;paint();}};
   $('layerSearch').oninput=refreshList;
   $('onlyChosen').onclick=()=>{only=!only;refreshList();};
   $('checkMatches').onclick=()=>mark(matched,true);
   $('removeMatches').onclick=()=>mark(matched,false);
   if($('chooseDesks'))$('chooseDesks').onclick=()=>mark(desks,true);
   for(const id of ['joinLayers','splitLayers'])$(id).onclick=()=>{
     const val=id==='splitLayers';
     if(opt.individual!==val){opt.individual=val;$('byDepth').checked=val;}
     update();
   };
   for(const id of ['keepRest','layerGuide','byDepth','layerStyle','actor'])$(id).onchange=update;
   for(const id of ['from','to','width','height'])$(id).oninput=update;
   $('layerFrame').oninput=paint;
   $('layerViews').onclick=e=>{const v=e.target.closest('button')?.dataset.view;if(v){view=v;update();}};
   $('resetActor').onclick=()=>{Object.assign(actor,defaultActor);paint();};
   const point=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];};
   canvas.onpointerdown=e=>{
     if(e.button!==0)return;
     const [x,y]=point(e);
     moving={id:e.pointerId,x,y,dragging:false};canvas.setPointerCapture(e.pointerId);
   };
   canvas.onpointermove=e=>{
     if(!moving||e.pointerId!==moving.id||!$('actor').checked||view!=='mixed')return;
     const [x,y]=point(e);
     if(!moving.dragging&&Math.hypot(x-moving.x,y-moving.y)<.008)return;
     if(!moving.dragging){
       const dx=(moving.x-actor.x)*canvas.width/canvas.height,dy=actor.y-moving.y;
       const hit=Math.abs(dx)<actor.h*.2&&dy>=0&&dy<actor.h;
       moving.offsetX=hit?actor.x-moving.x:0;moving.offsetY=hit?dy:actor.h*.5;
       moving.dragging=true;
     }
     actor.x=clamp(x+moving.offsetX,0,1);actor.y=clamp(y+moving.offsetY,.05,1.4);paint();
   };
   canvas.onpointerup=e=>{
     if(!moving||e.pointerId!==moving.id)return;
     if(!moving.dragging){
       const [x,y]=point(e),p=[x*canvas.width,y*canvas.height];
       // A complete foreground is drawn over the background regardless of depth.
       const pickGroup=front=>Renderer.pick(currentBasis,state.objects.map((o,i)=>chosen.has(i)===front?o:null),p);
       const keep=$('keepRest').checked;
       let hit=-1;
       if(keep&&$('byDepth').checked){
         hit=Renderer.pick(currentBasis,state.objects,p);
         if(view!=='mixed'&&(view==='front')!==chosen.has(hit))hit=-1;
       }
       else{
         if(view!=='back')hit=pickGroup(true);
         if(hit<0&&view!=='front'&&keep)hit=pickGroup(false);
       }
       toggle(hit);
       if(hit>=0)$('layerList').querySelector('[data-layer-item="'+hit+'"]')?.scrollIntoView({block:'nearest'});
     }
     moving=null;
   };
   canvas.onlostpointercapture=canvas.onpointercancel=()=>{moving=null;};
   canvas.addEventListener('wheel',e=>{
     if(!$('actor').checked||view!=='mixed'||!e.altKey)return;
     e.preventDefault();actor.h=clamp(actor.h*Math.exp(-e.deltaY*.003),.12,1.25);paint();
   },{passive:false});
   function commit(resize){
     const options=settings(opts());
     const changed=JSON.stringify(options)!==JSON.stringify(state.layerOptions)||
        ids.some(i=>chosen.has(i)!==!!state.objects[i].foreground)||resize&&resize.join()!==state.res.join();
     if(!changed)return;
     checkpoint();
     state.layerOptions=options;
     for(const i of ids){if(chosen.has(i))state.objects[i].foreground=true;else delete state.objects[i].foreground;}
     if(resize)state.res=resize;
     refresh();
   }
   $('keepLayers').onclick=()=>{commit();closeModal();msg('分层已记住。保存 JSON 工程后可在下次继续使用。');};
   $('exportLayers').onclick=()=>{
     const res=[$('width').valueAsNumber,$('height').valueAsNumber];
     if(!res.every(Number.isInteger)||res[0]<320||res[0]>4096||res[1]<240||res[1]>4096){
       $('error').textContent='宽度需为 320–4096，高度需为 240–4096。';return;
     }
     const start=$('from').valueAsNumber,end=$('to').valueAsNumber,options=opts();
     commit(res);download(options,start,end);
   };
   refreshList();update();
   if(chosen.size)$('layerList').querySelector('input:checked')?.scrollIntoView({block:'nearest'});
 }
 return {show,settings};
})();
