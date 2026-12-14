// Object membership follows the object through edits. The palette is independent
// of the viewport's block colors and is only used for post-production passes.
const Palette = (() => {
  const colors=['#e4a680','#8cb8ce','#96bba3','#ebce87','#b1a0c8','#dd9197','#7ba9a8','#93a2bd','#d0bb96'];
  const pad=n=>String(n).padStart(4,'0');
  const label=(o,i)=>o.name||kinds[o.k][0]+' '+pad(i+1);
  function settings(raw) {
    const result=[],seen=new Set();
    if(Array.isArray(raw)) for(const g of raw){
      if(!g||typeof g.id!=='string'||!/^g\d{1,6}$/.test(g.id)||seen.has(g.id))continue;
      seen.add(g.id);
      result.push({id:g.id,name:textSafe(g.name,'色组 '+(result.length+1)),
        color:typeof g.color==='string'&&/^#[0-9a-f]{6}$/i.test(g.color)?g.color:colors[result.length%colors.length]});
      if(result.length>=LIMIT)break;
    }
    return result;
  }
  function plan(objects,groups,assigned){
    const bins=new Map(groups.map(g=>[g.id,[]])),rest=[];
    objects.forEach((o,i)=>{if(o.visible!==false)(bins.get(assigned[i])||rest).push(i);});
    const layers=[{role:'ink',name:'线稿',color:null,items:[]}];
    for(const group of groups){
      const items=bins.get(group.id);
      if(items.length)layers.push({...group,role:'flat',items});
    }
    if(rest.length)layers.push({role:'white',name:'未分组白面',color:'#ffffff',items:rest});
    const membership=objects.map(()=>-1);
    layers.forEach((l,index)=>l.items.forEach(i=>membership[i]=index));
    const models=objects.map((o,i)=>({...o,c:layers[membership[i]]?.color||'#ffffff'}));
    return {models,membership,layers};
  }
  function painter(S,P,B){
    let split;
    return (ctx,index)=>{
      if(index===0)Renderer.paint(ctx,B,P.models,{style:'lines',width:S.view.width,selected:-1});
      else {
        // The depth pass sees all models together, even when only one color
        // is being previewed or exported.
        if(!split)split=Renderer.separate(B,P.models,{style:'flat',width:S.view.width},P.membership);
        split(ctx,index);
      }
    };
  }
  // Keep JSX compatible with the ES3 ExtendScript engine. All path components
  // are generated locally. User-provided names are only data in quoted strings.
  // https://ae-scripting.docsforadobe.dev/other/importoptions/
  // https://ae-scripting.docsforadobe.dev/sources/footagesource/
  // https://ae-scripting.docsforadobe.dev/matchnames/effects/firstparty/
  // https://ae-scripting.docsforadobe.dev/property/property/
  function aeScript(manifest){
    const {project,width,height,fps,from,to,layers}=manifest;
    const tracks=layers.map(l=>({
      name:l.name,
      path:encodeURIComponent(l.folder)+'/'+l.prefix,
      rgba:l.color?[1,3,5].map(i=>parseInt(l.color.slice(i,i+2),16)/255).concat(1):null
    }));
    const escapeUnit=c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0');
    // JSON.stringify handles quotes, backslashes and control characters.
    // Also escape directive delimiters, separators and every non-ASCII unit.
    const payload=JSON.stringify({project,width,height,fps,from,to,tracks})
      .replace(/[#<>&'\x7f-\uffff]/g,escapeUnit);
    return `// Shot Studio. Run from the extracted folder using File > Scripts > Run Script File.
// Adds a new composition and new footage only. PNGs remain linked in this folder.
(function () {
  var shot = ${payload};
  var undo = false;
  function applyFill(layer, color) {
    var effect, i, prop;
    try {
      effect = layer.property("ADBE Effect Parade").addProperty("ADBE Fill");
      for (i = 1; i <= effect.numProperties; i++) {
        prop = effect.property(i);
        if (prop.propertyValueType === PropertyValueType.COLOR) {
          prop.setValue(color);
          return true;
        }
      }
    } catch (ignored) {}
    if (effect) effect.enabled = false;
    return false;
  }
  try {
    var project = app.project;
    if (!project) throw new Error("请先在 After Effects 中打开或新建工程。");
    var root = new File($.fileName).parent.absoluteURI + "/";
    var count = shot.to - shot.from + 1, duration = count / shot.fps;
    var files = [], i, f, track, file, options, item, layer, skipped = [];
    // Check every requested PNG before making any changes to the project.
    for (i = 0; i < shot.tracks.length; i++) {
      track = shot.tracks[i];
      for (f = shot.from; f <= shot.to; f++) {
        file = new File(root + track.path + ("0000" + f).slice(-4) + ".png");
        if (!file.exists) throw new Error("缺少第 " + f + " 帧，请完整解压后再导入。图层 " + track.name);
        if (f === shot.from) files[i] = file;
      }
    }
    app.beginUndoGroup("导入镜头草稿台色组");
    undo = true;
    var comp = project.items.addComp(shot.project + " · 上色", shot.width, shot.height, 1, duration, shot.fps);
    for (i = shot.tracks.length - 1; i >= 0; i--) {
      track = shot.tracks[i];
      options = new ImportOptions(files[i]);
      options.importAs = ImportAsType.FOOTAGE;
      options.sequence = count > 1;
      if (options.sequence) options.forceAlphabetical = false;
      item = project.importFile(options);
      if (item.mainSource.hasAlpha) item.mainSource.alphaMode = AlphaMode.STRAIGHT;
      if (count > 1) {
        if (item.mainSource.isStill) throw new Error("未识别为序列。图层 " + track.name);
        item.mainSource.conformFrameRate = shot.fps;
        if (Math.round(item.duration * shot.fps) !== count)
          throw new Error("识别到的帧数与导出范围不符，请解压到空文件夹。图层 " + track.name);
      }
      layer = comp.layers.add(item);
      layer.moveToBeginning();
      layer.name = track.name;
      layer.startTime = 0;
      layer.inPoint = 0;
      layer.outPoint = duration;
      if (track.rgba && !applyFill(layer, track.rgba)) skipped.push(track.name);
    }
    comp.openInViewer();
    if (skipped.length) alert("以下图层保留原始颜色，请手动添加填充效果。" + skipped.join("、"));
  } catch (err) {
    alert("色组导入未完成。" + err.toString() + (undo ? " 可在 AE 中撤销本次导入。" : ""));
  } finally {
    if (undo) app.endUndoGroup();
  }
}());
`.replace(/[\x7f-\uffff]/g,escapeUnit);
  }
  function jobs(S,from,to,canvas){
    const P=plan(S.objects,S.palette,S.objects.map(o=>o.paletteId)),{layers}=P;
    const [w,h]=S.res,ctx=canvas.getContext('2d');
    const count=(to-from+1)*layers.length;
    if(count+3>=65535)throw Error('图片数量过多，请缩短帧段或合并色组。');
    const entries=[];
    const specs=layers.map((l,i)=>{
      const num=String(i+1).padStart(3,'0');
      const safe=Array.from(l.name.replace(/[\\/%#:*?"<>|\x00-\x1f\x7f\ud800-\udfff]/gu,'_')).slice(0,40).join('').replace(/[. ]+$/,'');
      const folder=num+'_'+(l.role==='ink'?'ink':l.role==='white'?'white':safe||'color');
      const prefix='L'+num+'_';
      return {name:l.name,role:l.role,color:l.color,folder,prefix,first:folder+'/'+prefix+pad(from)+'.png',
        objects:l.items.map(index=>({index:index+1,name:label(S.objects[index],index),kind:S.objects[index].k}))};
    });
    let paint;
    for(let f=from;f<=to;f++)specs.forEach((l,i)=>{
      entries.push({name:l.folder+'/'+l.prefix+pad(f)+'.png',data:()=>{
        if(i===0)paint=painter(S,P,basis(Motion.sample(S.keys,f,S.cam),w,h));
        ctx.clearRect(0,0,w,h);paint(ctx,i);
        return canvas;
      }});
    });
    const manifest={project:S.name,width:w,height:h,fps:S.fps,from,to,order:'top-to-bottom',layers:specs};
    const note=['镜头草稿台　'+S.name,w+' × '+h+' px　'+S.fps+' fps　第 '+from+' 至 '+to+' 帧',
      '选用 AE 自动导入',
      '完整解压到独立文件夹，在 AE 的「文件 → 脚本 → 运行脚本文件」中选择本目录的「导入色组.jsx」。',
      '脚本会在当前工程中新增合成和素材，第一张图排在合成开头。选择色组图层，在「效果控件」里改「填充」颜色即可。',
      '保留解压目录，素材会继续链接到其中的 PNG。脚本不会保存工程。如脚本不可用，可按下方步骤手动导入。','',
      '在 AE 或其他合成软件中手动导入',
      '1. 完整解压。分别选择各文件夹中的第一张 PNG，按图像序列导入。只有一帧时直接导入 PNG。',
      '2. 将序列和合成的帧率统一为 '+S.fps+' fps。所有图层从同一时间开始，保持原尺寸并对齐。',
      '3. 线稿在最上方。每个色组独占一层，在需要调色的层添加「填充」效果并保留透明度，即可一起更改同组物件的颜色。',
      '4. 图层仅含镜头可见区域。改变位置或隐藏色组会露出透明区域。所有背景之外的像素透明，可在底部加纯色或另画天空。',
      '5. 只有线条、没有实体面的物件只在线稿层出现。隐藏的物件和空色组已跳过。','图层从上到下',
      ...specs.map(l=>l.folder+'　'+l.name+(l.color?'　'+l.color.toUpperCase():'')+'　'+l.objects.map(o=>o.name).join('、')),
      'palette.json 包含色值、物件清单、帧率和每层首帧位置。'].join('\n');
    entries.push({name:'导入色组.jsx',data:()=>aeScript(manifest)},{name:'palette.json',data:()=>JSON.stringify(manifest,null,2)},{name:'导入说明.txt',data:()=>note});
    return {entries,count,total:layers.length,comment:'Palette | Frames '+from+'-'+to+', '+S.fps+' fps'};
  }

  async function download(from,to){
    if(exporting)return;
    const S=JSON.parse(JSON.stringify(state)),canvas=document.createElement('canvas');
    [canvas.width,canvas.height]=S.res;
    const controller=new AbortController(),filename='palette_'+pad(from)+'-'+pad(to)+'.zip';
    exporting=controller;
    modal('导出后期上色素材','<b id="progressText">正在准备色组…</b><progress class="wide" id="exportProgress" value="0"></progress><small id="paletteBytes"></small><button id="cancelExport" class="ctrl">取消导出</button>');
    $('cancelExport').onclick=()=>controller.abort();
    try{
      const job=jobs(S,from,to,canvas);
      const blob=await Motion.archive({...job,signal:controller.signal,progress:(done,total,bytes)=>{
        $('exportProgress').max=total;$('exportProgress').value=done;
        $('progressText').textContent=done<=job.count?'第 '+(from+Math.floor((done-1)/job.total))+' 帧　·　图层 '+((done-1)%job.total+1)+' / '+job.total:'正在写入颜色表…';
        $('paletteBytes').textContent=Math.min(job.count,done)+' / '+job.count+' 张 PNG　·　'+(bytes/1048576).toFixed(1)+' MB';
      }});
      if(controller.signal.aborted)throw new DOMException('取消','AbortError');
      dl(blob,filename);
      modal('上色素材已生成','<b>'+filename+'</b>'+hint(job.total+' 个序列　·　'+job.count+' 张 PNG　·　'+S.fps+' fps　·　'+(blob.size/1048576).toFixed(1)+' MB')+
        '<p>完整解压。在 AE 中选「文件 → 脚本 → 运行脚本文件」，打开 <b class="gold">导入色组.jsx</b>。可在新合成里修改各色组的「填充」颜色。</p>'+
        hint('也可以手动导入 PNG 序列。请保留解压目录，内附导入说明和 palette.json 色标表。')+'<div class="row"><button class="ctrl" id="retryDownload">重新下载</button><div class="fill"></div><button class="primary" id="doneExport">完成</button></div>');
      $('retryDownload').onclick=()=>dl(blob,filename);$('doneExport').onclick=closeModal;
    }catch(e){
      const aborted=e.name==='AbortError';
      modal(aborted?'已取消导出':'导出未完成',hint(aborted?'色组已记住，没有下载不完整的文件。':escapeHtml(e.message))+'<button class="ctrl" id="paletteRetry">返回上色设置</button>');
      $('paletteRetry').onclick=()=>show({from,to});
    }finally{exporting=null;canvas.width=canvas.height=1;}
  }

  function show(preset={}){
    const objects=state.objects,ids=objects.flatMap((o,i)=>o.visible===false?[]:[i]);
    const groups=settings(state.palette),chosen=new Set();
    const assigned=objects.map(o=>groups.some(g=>g.id===o.paletteId)?o.paletteId:null);
    let selected=assigned[state.active]||groups[0]?.id,mode='all',matches=[],B,prepared;
    function addGroup(name){
      let n=1;while(groups.some(g=>g.id==='g'+n))n++;
      const g={id:'g'+n,name:name||'色组 '+n,color:colors[groups.length%colors.length]};
      groups.push(g);selected=g.id;return g;
    }
    if(!groups.length)addGroup();
    const current=()=>groups.find(g=>g.id===selected);
    const field=(id,label,min,max,v)=>`<label class="unit">${label}<input type="number" id="${id}" min="${min}" max="${max}" value="${v}"></label>`;
    const types=Object.fromEntries([...new Set(ids.map(i=>objects[i].k))].map(k=>[k,kinds[k][0]]));
    modal('后期上色 · AE 与其他合成软件',`<div class="palCols">
    <section class="palStudio">
      <div class="row"><div class="segments" id="palModes"><button class="on" data-mode="all">合成预览</button><button data-mode="group">仅当前色组</button><button data-mode="line">线稿</button></div><div class="fill"></div><small>点画面勾选物件</small></div>
      <div id="palMat"><canvas id="palCanvas" aria-label="色组预览，点击画面选择物件"></canvas></div>
      <div class="row"><span>第 <b class="gold" id="palNow"></b> 帧</span><input id="palFrame" aria-label="预览帧" class="fill" type="range" min="1" max="${state.length}" value="${state.frame}"><small>${state.length} 帧</small></div>
      <div class="row"><b>色组</b><div class="fill"></div><button class="ctrl" id="palAuto" title="对还没有色组的可见物件按类型分组">未分组按类型配色</button><button class="tint" id="palAdd">${icon('plus',15)}新建色组</button></div>
      <div id="palGroups"></div>
      <div class="row"><input type="color" id="palColor" aria-label="当前组颜色"><input id="palHex" aria-label="十六进制颜色" maxlength="7"><input class="fill" id="palName" maxlength="60" aria-label="色组名称" placeholder="色组名称"><button class="ctrl" id="palDelete" title="删除此组，组内物件恢复白面">删除组</button></div>
    </section>
    <section class="palObjects">
      <div class="row"><b>批量选择</b><div class="fill"></div><span id="palCount" class="gold"></span></div>
      <div class="row"><input class="fill" type="search" id="palSearch" aria-label="搜索物件" placeholder="搜索名称或类型"><select id="palType" aria-label="物件类型">${optionList({'':'全部类型',...types},'')}</select></div>
      <div class="row"><button id="palAll" class="ctrl">全选结果</button><button id="palMembers" class="ctrl">选本组</button><button id="palClear" class="ctrl">清空勾选</button><div class="fill"></div><small id="palHits"></small></div>
      <div id="palList"></div>
      <div class="row"><button class="primary fill" id="palAssign"></button><button class="ctrl" id="palWhite">移回白面</button></div>
      <small id="palInfo"></small>
    </section>
    </div>
    <div class="layerSpecs">${field('from','起始帧',1,state.length,integer(preset.from,1,1,state.length))}${field('to','结束帧',1,state.length,integer(preset.to,state.length,1,state.length))}
     <small>${state.fps} fps</small><div class="divider"></div>${field('width','宽',320,4096,integer(preset.width,state.res[0],320,4096))}${field('height','高',240,4096,integer(preset.height,state.res[1],240,4096))}<small>px</small></div>
    <div class="row"><div class="fill"><b id="palTotal"></b><div class="muted">线稿置顶，每色组一层。仅导出可见区域，保留透明背景。</div></div><button id="palSave" class="ctrl">记住色组</button><button class="primary" id="palExport">${icon('export')}导出上色 ZIP</button></div>`);
    $('dialog').classList.add('paletteDialog');
    const canvas=$('palCanvas'),ctx=canvas.getContext('2d');
    const val=id=>$(id).valueAsNumber;
    function paint(){
      const frame=+$('palFrame').value;
      const w=integer(val('width'),state.res[0],320,4096),h=integer(val('height'),state.res[1],240,4096),k=Math.min(1248/w,700/h);
      const W=Math.round(w*k),H=Math.round(h*k);
      if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
      else ctx.clearRect(0,0,W,H);
      B=basis(Motion.sample(state.keys,frame,state.cam),canvas.width,canvas.height);
      // Keep geometry cached across camera scrubs, including sculpted terrain.
      const P=prepared??=plan(objects,groups,assigned),render=painter(state,P,B);
      if(mode==='all'){
        ctx.fillStyle='#fff';ctx.fillRect(0,0,B.w,B.h);
        for(let i=P.layers.length-1;i>=0;i--)render(ctx,i);
      }else if(mode==='line')render(ctx,0);
      else {
        const i=P.layers.findIndex(l=>l.id===selected);
        if(i>0)render(ctx,i);
      }
      $('palNow').textContent=frame;
    }
    function groupsUI(){
      const count=new Map();
      for(const i of ids)count.set(assigned[i],(count.get(assigned[i])||0)+1);
      const el=$('palGroups'),top=el.scrollTop;
      el.innerHTML=groups.map(g=>`<button data-palgroup="${g.id}" class="${g.id===selected?'on':'ctrl'}" title="${escapeHtml(g.name)}"><i style="background:${g.color}"></i><span>${escapeHtml(g.name)}</span><small>${count.get(g.id)||0}</small></button>`).join('');
      el.scrollTop=top;
      $('palAdd').disabled=groups.length>=LIMIT;
      $('palDelete').disabled=groups.length===1&&!assigned.includes(selected);
      $('palAuto').disabled=!count.get(null)||groups.length>=LIMIT;
      $('palName').value=current().name;$('palColor').value=current().color;$('palHex').value=current().color.toUpperCase();
      const hidden=objects.length-ids.length;
      $('palInfo').dataset.info='未分组 '+(count.get(null)||0)+' 件留白。'+(hidden?'跳过隐藏物件 '+hidden+' 件。':'')+'空组不导出，纯线条只在线稿层显示。';
    }
    function list(){
      const q=$('palSearch').value.trim().toLowerCase().split(/\s+/),t=$('palType').value;
      const byId=new Map(groups.map(g=>[g.id,g]));
      matches=ids.filter(i=>{
        const o=objects[i],name=(label(o,i)+' '+o.k+' '+kinds[o.k][0]+' '+pad(i+1)).toLowerCase();
        return (!t||t===o.k)&&q.every(s=>name.includes(s));
      });
      const el=$('palList'),top=el.scrollTop;
      el.innerHTML=matches.map(i=>{
        const o=objects[i],g=byId.get(assigned[i]),name=escapeHtml(label(o,i)),color=g?g.color:'#fff',group=g?escapeHtml(g.name):'未分组';
        return `<label title="${name} · ${group}"><input type="checkbox" data-palitem="${i}" ${chosen.has(i)?'checked':''}><span class="fill">${name}</span><i style="background:${color}"></i><small>${group}</small></label>`;
      }).join('')||hint(ids.length?'没有匹配的物件。':'请先添加或显示物件。');
      el.scrollTop=top;$('palHits').textContent=matches.length+' 件';
      $('palAll').disabled=!matches.length;
      $('palCount').textContent='已勾选 '+chosen.size+' / '+ids.length;
      $('palAssign').textContent='归入「'+current().name+'」';
      $('palAssign').title=$('palAssign').textContent;
      $('palClear').disabled=$('palWhite').disabled=$('palAssign').disabled=!chosen.size;
      $('palInfo').textContent=chosen.size?'点「归入」应用当前色组，或移回白面。只勾选不会改变颜色。':$('palInfo').dataset.info;
    }
    function validate(){
      const a=val('from'),b=val('to'),w=val('width'),h=val('height');
      const n=1+new Set(ids.map(i=>assigned[i])).size;
      const error=!ids.length?'场景没有可见物件。':
        ![a,b].every(Number.isInteger)||a<1||b<a||b>state.length?'请检查起始帧和结束帧。':
        ![w,h].every(Number.isInteger)||w<320||w>4096||h<240||h>4096?'宽度需为 320–4096，高度需为 240–4096。':
        n*(b-a+1)+3>=65535?'图片数量过多，请缩短帧段或合并色组。':'';
      $('error').textContent=error;$('palExport').disabled=!!error;
      $('palTotal').textContent=error?'请调整导出设置':n+' 个序列 × '+(b-a+1)+' 帧 · '+(n*(b-a+1)).toLocaleString('zh-CN')+' 张 PNG';
      return !error;
    }
    function refreshAll(){prepared=null;groupsUI();list();validate();paint();}
    function assign(id){for(const i of chosen)assigned[i]=id;chosen.clear();refreshAll();}
    function reveal(){document.querySelector('[data-palgroup="'+selected+'"]')?.scrollIntoView({block:'nearest'});}
    $('palList').onchange=e=>{
      if(e.target.dataset.palitem==null)return;
      const i=+e.target.dataset.palitem;e.target.checked?chosen.add(i):chosen.delete(i);list();
    };
    $('palSearch').oninput=$('palType').onchange=list;
    $('palAll').onclick=()=>{matches.forEach(i=>chosen.add(i));list();};
    $('palClear').onclick=()=>{chosen.clear();list();};
    $('palMembers').onclick=()=>{
      chosen.clear();ids.filter(i=>assigned[i]===selected).forEach(i=>chosen.add(i));
      $('palSearch').value=$('palType').value='';list();
    };
    $('palAssign').onclick=()=>assign(selected);
    $('palWhite').onclick=()=>assign(null);
    $('palGroups').onclick=e=>{
      const id=e.target.closest('button')?.dataset.palgroup;
      if(id){selected=id;refreshAll();}
    };
    $('palAdd').onclick=()=>{addGroup();refreshAll();reveal();$('palName').select();};
    $('palDelete').onclick=()=>{
      for(let i=0;i<assigned.length;i++)if(assigned[i]===selected)assigned[i]=null;
      groups.splice(groups.indexOf(current()),1);if(!groups.length)addGroup();
      selected=groups[0].id;refreshAll();reveal();
    };
    $('palAuto').onclick=()=>{
      const mapping=new Map();
      for(const i of ids)if(!assigned[i]){
        const k=objects[i].k;
        if(!mapping.has(k)){
          if(groups.length>=LIMIT)break;
          mapping.set(k,addGroup(kinds[k][0]).id);
        }
        assigned[i]=mapping.get(k);
      }
      chosen.clear();selected=mapping.values().next().value||selected;refreshAll();reveal();
    };
    $('palName').onchange=e=>{current().name=textSafe(e.target.value,current().name);groupsUI();list();};
    $('palColor').oninput=e=>{
      prepared=null;
      current().color=e.target.value;$('palHex').value=e.target.value.toUpperCase();
      document.querySelector('[data-palgroup="'+selected+'"] i').style.background=e.target.value;list();paint();
    };
    $('palHex').onchange=e=>{
      const hex=e.target.value.trim().replace(/^#/,'');
      if(/^[\da-f]{6}$/i.test(hex))current().color='#'+hex;
      refreshAll();
    };
    for(const id of ['palName','palHex'])$(id).onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
    $('palModes').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;mode=b.dataset.mode;
      $('palModes').querySelectorAll('button').forEach(el=>el.classList.toggle('on',el===b));paint();
    };
    canvas.onclick=e=>{
      const r=canvas.getBoundingClientRect(),point=[(e.clientX-r.left)*B.w/r.width,(e.clientY-r.top)*B.h/r.height];
      const i=Renderer.pick(B,objects,point);
      if(i<0||mode==='group'&&assigned[i]!==selected)return;
      chosen.has(i)?chosen.delete(i):chosen.add(i);
      $('palSearch').value=$('palType').value='';list();
      $('palList').querySelector('[data-palitem="'+i+'"]')?.scrollIntoView({block:'nearest'});
    };
    $('palFrame').oninput=paint;
    for(const id of ['from','to','width','height'])$(id).oninput=()=>{validate();if(id==='width'||id==='height')paint();};
    function commit(res){
      const next=settings(groups);
      if(JSON.stringify(next)===JSON.stringify(state.palette)&&assigned.every((v,i)=>v===(objects[i].paletteId||null))&&(!res||res.join()===state.res.join()))return;
      checkpoint();state.palette=next;
      objects.forEach((o,i)=>{if(assigned[i])o.paletteId=assigned[i];else delete o.paletteId;});
      if(res)state.res=res;
      refresh();
    }
    $('palSave').onclick=()=>{commit();closeModal();msg('已记住色组，保存工程 JSON 后可继续调色。');};
    $('palExport').onclick=()=>{
      if(!validate())return;
      const from=val('from'),to=val('to');
      commit([val('width'),val('height')]);download(from,to);
    };
    refreshAll();reveal();
  }
  return {show,settings};
})();
