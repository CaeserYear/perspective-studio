const paths={
 point:'M12 1v6M12 17v6M1 12h6M17 12h6M12 4a8 8 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0',
 land:'M2 19l6-12 4 7 4-10 6 15H2M6 12l2 1 2-2M14 10l2 1 2-1',
 swatch:'M4 3h6v15a3 3 0 1 1-6 0zM10 10l6-6 4 4-10 10M15 14h6v6H9M4 9h6M4 14h6',
 book:'M3 4h5v16H3zM8 4h5v16H8zM14 5l4-1 4 15-4 1zM3 9h10',
 cut:'M3 8l5-4 6 1 5-2 3 7-4 5-2 5-5-2-6 2-3-5zM7 12l4-4 5 2-1 5-6 1z',
 lock:'M6 10V8a6 6 0 0 1 12 0v2M4 10h16v11H4zM12 14v3',
 layers:'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
 down:'M7 10l5 5 5-5',undo:'M8 5l-5 5 5 5M3 10h11a6 6 0 0 1 6 6v2',redo:'M16 5l5 5-5 5M21 10H10a6 6 0 0 0-6 6v2',
 help:'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M9 9a3 3 0 1 1 5 2.2c-1.7 1.4-2 1.4-2 2.8M12 17v.4',
 folder:'M2 7V5h7l2 2h9v3M2 7v13h17l3-10H6L2 20',
 save:'M4 3h13l4 4v14H3V3zM7 3v6h9V3M7 21v-7h10v7',export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 persp:'M3 5l18-2v18L3 19zM9 4v16M15 4v16M3 12h18',rays:'M2 5l20 14M2 19 22 5M2 12h20M12 4v16',
 grid:'M7 3 2 21M12 3v18M17 3l5 18M5 6h14M4 11h16M3 17h18',
 magnet:'M5 5v9a7 7 0 0 0 14 0V5h-4v9a3 3 0 0 1-6 0V5zM5 9h4M15 9h4',
 pen:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4M4 16l4 4',
 expand:'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',collapse:'M4 9h5V4M20 9h-5V4M9 20v-5H4M15 20v-5h5',
 first:'M5 5v14M19 5 8 12l11 7z',last:'M19 5v14M5 5l11 7-11 7z',back:'M16 5 9 12l7 7',next:'M8 5l7 7-7 7',play:'M7 4v16l13-8z',pause:'M8 5h2v14H8zM15 5h2v14h-2z',
 loop:'M17 2l3 3-3 3M20 5H7a4 4 0 0 0-4 4v2m4 11-3-3 3-3M4 19h13a4 4 0 0 0 4-4v-2',
 camera:'M3 5h13v14H3zM16 10l6-4v12l-6-4',
 key:'M12 2l10 10-10 10L2 12zM8 12h8M12 8v8',minusKey:'M12 2l10 10-10 10L2 12zM8 12h8',x:'M5 5l14 14M5 19 19 5',
 select:'M5 3l15 10-7 1-4 7z',move:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
 orbit:'M5 11a7 7 0 1 1 14 0M6 15a7 7 0 0 0 12 0M2 9q-2 6 10 6t10-6M9 12l3 3-3 3',
 line:'M4 20 20 4M4 13v7h7M13 4h7v7M3 6l3-3m12 18 3-3',
 wall:'M3 6l14-4 4 2v13l-14 5-4-2zM3 6l4 2 14-4M7 8v14',
 room:'M3 5l9-3 9 3v12l-9 5-9-5zM12 2v11M3 17l9-4 9 4M15 14V8l4 1v7',
 box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',
 building:'M3 21V7l10-4 7 3v15H3M13 3v18M6 10h1m2-1h1m6 0h1M6 13h1m2-1h1m6 0h1M6 16h1m2-1h1m6 0h1M7 21v-3h3v3',
 stairs:'M3 20v-4h4v-4h4V8h4V4h6v16zM15 8h6M11 12h10M7 16h14',
 door:'M3 21h18M6 21V3h12v18M9 21V6h6v15M12.5 13v.6',
 window:'M3 5h18v14H3zM6 8h12v8H6zM12 8v8M6 12h12',
 gable:'M2 12 12 3l10 9M5 10v11h14V10M10 21v-7h4v7',
 rail:'M2 8l20-5M2 13l20-5M4 8v13M20 4v13M12 6v13',
 pole:'M11 22V3h2v19M3 6h18M5 4v4M19 4v4M5 10h14',
 more:'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM16.5 14v5M14 16.5h5',
 plus:'M12 4v16M4 12h16',copy:'M8 8h12v13H8zM4 16V3h12',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
 eye:'M2 12q10-15 20 0-10 15-20 0M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 hide:'M3 3l18 18M8 6q8-3 14 6l-3 4M5 8l-3 4q6 9 14 6',
 sparkle:'M10 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 2v6M16 5h6',
 reset:'M5 7a9 9 0 1 1-1.5 8M4 2v6h6',
 street:'M2 20 10 8M22 20 14 8M3 14V5l5-2v5M16 8V3l5 2v9M12 12v2m0 3v3'
};
function icon(name,size=17){
 return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="${size>19?1.45:1.72}"><path d="${paths[name]||paths.box}"/></svg>`;
}
const toolInfo={
 select:['选择','V','点击物件修改尺寸 · 拖空白处环绕 · ⇧ 拖动平移 · 滚轮推进'],
 move:['移动','M','拖动物件沿地面移动 · ⌥ 拖动升降 · 右键拖动环绕'],
 orbit:['环绕','O','拖动环绕 · ⇧ 拖动平移 · 滚轮推进 · ⌥ 滚轮变焦'],
 line:['选线','L','在地面上点一条透视线，锁定它后开始画墙'],
 wall:['画墙','W','在地面点两次或拖出墙脚 · 右键环绕 · Esc 退出'],
 room:['房间','R','点地面的两个对角，或拖出房间 · 默认留出朝向镜头的一面'],
 box:['放置','B','点画面或参考点放置模型 · 可切换到物件表面 · 右键环绕'],
 point:['布点','P','点击记录参考点 · 在定位面板选择工作面或物件表面']
};
const wallKinds=['wall','roomWall','doorway'];
function showTip(){
 $('tip').textContent=playing?'空格暂停 · 时间轴可拖动':anchor?'点击终点完成'+(tool==='wall'?'墙面':'房间')+' · Esc 取消起点':pin?'已锁定 '+pin.a.toUpperCase()+' 方向 · 沿橙线点墙脚的起点与终点':toolInfo[tool][2];
 cv.style.cursor=drag?.moved?'grabbing':({select:'default',move:'move',orbit:'grab'}[tool]||'crosshair');
}
function useTool(t,k){
 stopPlay();clearGesture();tool=t;if(k)kind=k;
 if(['wall','room','box','line'].includes(t)){tab='build';state.active=-1;}
 if(t==='line'){state.build.axis='auto';}
 if(t==='orbit'){tab='camera';if(state.view.lockView)msg('已锁构图。要拖动镜头，先关闭画布上方的「锁构图」。');}
 if(t==='move')tab='build';
 if(t==='point'){tab='position';state.view.points=true;}
 refresh();$('panel').scrollTop=0;
}
function changeTab(t){
 tab=t;renderPanel();$('panel').scrollTop=0;
}
function iconButton(id,n,title,disabled=false){return `<button id="${id}" data-i="${n}" title="${title}" aria-label="${title}" ${disabled?'disabled':''}>${icon(n,16)}</button>`;}
function optionList(map,value){
 return Object.entries(map).map(([k,v])=>`<option value="${k}" ${value===k?'selected':''}>${v}</option>`).join('');
}
const fieldRoot=p=>({cam:state.cam,grid:state.grid,o:activeObj(),view:state.view,build:state.build})[p];
function numeric(path,label,min,max,step=.1,range=false){
 const [p,key]=path.split('.'),v=snapNum(fieldRoot(p)[key]);
 const props=`data-bind="${path}" value="${v}" min="${min}" max="${max}" step="${step}" aria-label="${label}"`;
 return `<label class="${range?'setting':'unit'}">${label}${range?' <input type="range" '+props+'>':''}<input id="${p+key}" type="number" ${props}></label>`;
}
const check=(p,k,label)=>`<label class="check"><input type="checkbox" data-bind="${p}.${k}" ${fieldRoot(p)[k]?'checked':''}>${label}</label>`;
const group=s=>`<div class="group">${s}</div>`;
const heading=(t,s='')=>`<div class="row title">${t}<div class="fill"></div>${s}</div>`;
const hint=s=>`<p class="hint">${s}</p>`;
function axisOptions(free=true){
 let options={auto:'自动',x:'沿 X',z:'沿 Z'};if(free)options.free='自由';
 return `<div class="segments">${Object.entries(options).map(([k,v])=>`<button data-axis="${k}" class="${state.build.axis===k?'on':''}">${v}</button>`).join('')}</div>`;
}
function placeSettings(){
 return `<div class="pair">${numeric('grid.y','底高',-100,500)}${numeric('grid.step','格距',.1,20)}</div>`;
}
function construction(){
 let html='';
 if(tool==='wall'||tool==='room'||tool==='line'){
   const rm=tool==='room',selectLine=tool==='line';
   html+=heading(rm?'框出房间':selectLine?'选择透视线':'沿线画墙','<small>单位 m</small>');
   if(!rm){
     html+=pin?`<button id="unpin" class="tint">${icon('line')}已锁定 ${pin.a.toUpperCase()} 透视线 · 解除</button>`:axisOptions(!selectLine);
     if(!selectLine)html+=`<select id="wallStyle" aria-label="墙面样式">${optionList({wall:'实墙',roomWall:'带窗墙',doorway:'带门洞墙'},state.build.wall)}</select>`;
   }
   html+=`<div class="pair">${numeric('build.height','墙高',.1,500)}${numeric('build.thick','墙厚',.03,10,.01)}</div>`+placeSettings();
   if(rm)html+=`<div class="row wrap">${check('build','floor','地板')}${check('build','roof','顶面')}${check('build','closed','四面墙')}</div>`;
   html+=hint(selectLine?'在视平线的地面一侧，点击蓝色 Z 线或红色 X 线。随后沿高亮线点两次画墙。':rm?'在地面框选两个对角。每面墙都可以单独修改或开门窗。':'在地面点起点和终点。自动模式沿更接近的透视方向画墙。');
   if(!rm&&!selectLine&&!pin)html+='<button class="ctrl" id="lockLine">先在画面选一条透视线</button>';
 }else if(tool==='box'){
   const map=Object.fromEntries(Object.entries(kinds).map(([k,v])=>[k,v[0]]));
   html=heading('放置模型','<button class="gold" id="libraryBtn">'+icon('book',15)+'模型库</button>')+
        '<select id="kind" aria-label="模型类型">'+optionList({...map,...Library.templates},kind)+'</select>'+
        Position.placePanel()+'<button id="atCenter" class="ctrl">'+icon('plus')+'放到镜头目标处</button>';
 }
 return html?group(html):'';
}
function buildPanel(){
 const o=activeObj();
 let s=construction();
 if(o){
   const n=(k,l)=>{const f=objectFields.find(a=>a[0]===k);return numeric('o.'+k,l,...f.slice(3));};
   let detail=heading(kinds[o.k][0],iconButton('dup','copy','复制 ⌘ D')+iconButton('delete','trash','删除 ⌫')+iconButton('deselect','x','取消选择'));
   detail+=`<input id="objName" type="text" aria-label="物件名称" maxlength="60" placeholder="为物件命名" value="${escapeHtml(o.name||'')}">`;
   if(Terrain.supports(o))detail+='<button id="sculpt" class="tint">'+icon('cut')+(Terrain.wall(o)?'墙板开洞与凹陷':'地形与坑洞')+(o.cuts?.length?' · '+o.cuts.length+' 处':'')+'</button>';
   if(wallKinds.includes(o.k)&&!o.cuts?.length)detail+=`<select id="changeWall" aria-label="修改墙面">${optionList({wall:'实墙',roomWall:'居中开窗',doorway:'居中开门洞'},o.k)}</select>`;
   detail+='<small>位置（m）</small><div class="trio">'+n('x','X')+n('y','Y')+n('z','Z')+'</div><small>尺寸（m）</small><div class="trio">'+n('w','宽')+n('h','高')+n('d','深')+'</div>'+numeric('o.a','旋转 °',-180,180,1,true);
   if(['apartment','building'].includes(o.k)){
     detail+=`<div class="pair"><label class="unit">层数<input type="number" min="1" max="20" data-bind="o.floors" value="${o.floors||clamp(Math.round(o.h/3.2),1,20)}"></label><label class="unit">窗列<input type="number" min="1" max="12" data-bind="o.cols" value="${o.cols||clamp(Math.round(o.w/2.65),1,12)}"></label></div>`;
   }
   detail+=`<div class="row">${check('o','visible','显示')}<div class="fill"></div>${state.view.style==='color'?`<input type="color" data-bind="o.c" value="${o.c}">`:''}<button class="ctrl" id="moveObj">${icon('move',15)}移动</button><button class="ctrl" id="onTop" title="把工作面移到物件上表面，便于堆叠">在顶面搭建</button></div>`;
   detail+='<div class="row">'+check('o','foreground','分层时放在角色前')+'<div class="fill"></div><button id="editLayers" class="gold">'+icon('layers',15)+'分层</button></div>';
   detail+='<div class="pair"><button class="ctrl" id="pointTools">'+icon('point',15)+'参考点定位</button><button class="ctrl" id="colorTools">'+icon('swatch',15)+'批量上色</button></div>';
   s+=group(detail);
 }
 if(tool!=='box')s+=group('<div class="pair"><button class="tint" id="libraryBtn">'+icon('book')+'模型库</button><button class="ctrl" id="terrainBtn">'+icon('land')+'地形与路面</button></div>');
 const tiles=[['wall','画墙'],['room','房间'],['building','楼房'],['box','方块'],['stairs','楼梯'],['rail','栏杆'],['doorway','门洞墙','door'],['roomWall','窗墙','window'],['more','更多','more']];
 s+=group(heading('快速搭建',`<button class="gold" id="modelIn" title="导入 GPT 制作的模型">${icon('sparkle',15)}导入模型</button>`)+`<div class="tiles">${tiles.map(([k,l,i])=>`<button class="tile ${((tool===k&&k!=='box')||(tool==='box'&&kind===k))?'on':''}" data-add="${k}">${icon(i||k,23)}${l}</button>`).join('')}</div>`);
 const list=state.objects.map((v,i)=>`<div class="layer ${i===state.active?'active':''} ${v.visible?'':'hide'}"><button class="fill" data-select="${i}">${icon(paths[v.k]?v.k:'box',15)}<span>${escapeHtml(v.name||kinds[v.k][0]+' '+String(i+1).padStart(2,'0'))}</span>${v.foreground?'<i class="gold" title="前景">'+icon('layers',13)+'</i>':''}</button><button data-toggle="${i}" data-i="eye" title="显示或隐藏">${icon(v.visible?'eye':'hide',15)}</button></div>`).reverse().join('');
 s+=group(heading('场景物件 <small>'+state.objects.length+'</small>',iconButton('layersBtn','layers','分层导出到 Animate')+iconButton('addMore','plus','放置模型'))+(list?'<div class="objList">'+list+'</div>':hint('还没有物件。从画一面墙开始。')));
 return s;
}
function guidePanel(){
 return group(heading('透视延长线',check('view','guides','显示'))+
   `<div class="row wrap"><span class="ax">${check('view','x','X 横向')}</span><span class="az">${check('view','z','Z 纵深')}</span><span class="ay">${check('view','y','Y 竖向')}</span></div><div class="row">${check('view','horizon','视平线')}${check('view','marks','灭点标记')}</div>`+
   numeric('view.count','线数',3,32,1,true)+numeric('view.opacity','强度 %',5,100,1,true)+
   `<button id="lockLine" class="tint">${icon('line')}选透视线画墙</button>`+hint('延长线贯穿画幅。灭点在画外时仍按实际方向延伸。切换机位或视野，线条会跟随。'))+
   group(heading('工作面网格',check('view','grid','显示'))+placeSettings()+
   `<div class="pair">${numeric('grid.extent','范围',2,500,.5)}${numeric('grid.coarse','远格',.5,100,.5)}</div>`+
   check('view','vertical','显示穿过相机目标的竖向网格')+check('view','snap','放置时吸附格点'))+
   group(heading('线稿粗细')+numeric('view.width','线宽 px',.5,8,.25,true)+hint('以 1920 像素宽为基准，随输出画幅缩放。'));
}
function cameraPanel(){
 return group('<button class="primary" id="directorPanel">'+icon('camera')+'进入镜头台</button>'+hint('在俯视或侧视图里摆机位，按画面选起点和终点。试拍满意后再应用。'))+group(heading('相机参数',iconButton('resetCam','reset','恢复预设机位'))+
  numeric('cam.yaw','环绕 °',-180,180,.1,true)+numeric('cam.pitch','俯角 °',-87,87,.1,true)+numeric('cam.fov','视野 °',20,115,.1,true)+
  numeric('cam.dist','距离 m',.12,500,.01)+
  '<small>镜头目标（m）</small><div class="trio">'+numeric('cam.tx','X',-500,500)+numeric('cam.ty','Y',-100,500)+numeric('cam.tz','Z',-500,500)+'</div>'+
  `<button class="tint" id="motionBtn">${icon('camera')}快速运镜</button>`+hint('修改机位会自动记录在当前帧。按住 Shift 拖动画面平移，按住 Option 滚动改变视野。'))+
  group(heading('关键帧',iconButton('panelKey','key','添加关键帧'))+'<div id="keyList" class="objList"></div>'+hint('点击机位跳帧，拖动时间轴上的菱形调整时间。青色表示停留，红色虚线表示切镜。'))+
  group(heading('画面设置')+numeric('view.width','线宽 px',.5,8,.25,true)+`<button class="ctrl" id="camSize">${state.res.join(' × ')} · 更改画幅</button>`);
}
function refreshKeyList(){
 const list=$('keyList');if(!list)return;
 const label=JSON.stringify([state.fps,...state.keys.map(k=>[k.frame,k.name,k.path,k.hold])]);
 if(list.dataset.label!==label){
   list.dataset.label=label;delete list.dataset.current;
   const top=list.scrollTop;
   list.innerHTML=state.keys.map((k,i)=>{
     const next=state.keys[i+1],name=k.name?' · '+escapeHtml(k.name):'';
     const frame='第 '+k.frame+' 帧'+name;
     const path=next?(Cine.paths[k.path]||Cine.paths.legacy):state.keys.length===1?'固定机位':'结束机位';
     const pause=next&&k.path!=='cut'&&k.hold?'停 '+k.hold+' 帧 · ':'';
     const info=pause+path+(next?' · '+(next.frame-k.frame)+' 帧':'');
     const time=((k.frame-1)/state.fps).toFixed(2)+' s';
     return `<div class="layer"><button data-seek="${k.frame}" class="fill" style="height:44px" title="${frame} · ${info}">
       ${icon('key',15)}<span class="fill" style="display:grid;text-align:left"><span>${frame}</span>
       <span style="color:var(--muted);font-size:11px">${info}</span></span><small>${time}</small></button></div>`;
   }).join('')||hint('还没有关键帧。先移动相机设定起始机位。');
   list.scrollTop=top;
 }
 const current=Cine.segment(state)?.[0];
 const frame=state.keys.at(-1)?.frame<=state.frame?state.keys.at(-1).frame:current?.frame;
 if(list.dataset.current===String(frame))return;
 list.dataset.current=String(frame);
 list.querySelector('.active')?.classList.remove('active');
 if(frame!=null)list.querySelector('[data-seek="'+frame+'"]')?.parentElement.classList.add('active');
}
function syncFields(skip){
 for(const el of $('panel').querySelectorAll('[data-bind]')){
   if(el===skip)continue;
   const [p,key]=el.dataset.bind.split('.'),v=fieldRoot(p)?.[key];
   if(v==null)continue;
   if(el.type==='checkbox')el.checked=v;
   else el.value=typeof v==='number'?snapNum(v):v;
 }
 refreshKeyList();
}
function renderPanel(){
 const top=$('panel').scrollTop,listTop=$('panel').querySelector('.objList')?.scrollTop||0;
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',tab===b.dataset.tab));
 $('panel').innerHTML=tab==='build'?buildPanel():tab==='position'?Position.panel():tab==='guide'?guidePanel():cameraPanel();
 refreshKeyList();$('panel').scrollTop=top;
 const ol=$('panel').querySelector('.objList');if(ol)ol.scrollTop=listTop;
}
function wirePanel(){
 const p=$('panel');
 p.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const d=b.dataset;
   if(Position.actions(b.id))return;
   if(d.add){
     if(['wall','room'].includes(d.add))useTool(d.add);
     else if(d.add==='more')showModels();else useTool('box',d.add);
   }else if(d.axis){
      state.build.axis=d.axis;anchor=pin=hover=null;refresh();persist();
   }else if(d.select!=null)selectObject(+d.select);
   else if(d.toggle!=null){checkpoint();const o=state.objects[+d.toggle];o.visible=!o.visible;refresh();}
   else if(d.seek)seek(+d.seek);
   else ({
     lockLine:()=>useTool('line'),unpin:()=>useTool('wall'),moveObj:()=>useTool('move'),dup:duplicateObject,delete:deleteObject,deselect:()=>selectObject(-1),
     layersBtn:()=>LayerExport.show(),editLayers:()=>LayerExport.show(),addMore:showModels,atCenter:()=>Catalogue.put([snapped(state.cam.tx),state.grid.y,snapped(state.cam.tz)]),
     libraryBtn:showModels,terrainBtn:()=>Catalogue.show('ground'),sculpt:()=>Sculpt.show(),colorTools:()=>Palette.show(state.keys.length>=2?{}:{from:state.frame,to:state.frame}),
     onTop:()=>{const o=activeObj();checkpoint();state.grid.y=clamp(Terrain.height(o,o.x,o.z)??o.y+o.h,-100,500);state.view.onSurface=false;state.view.follow=false;state.view.grid=true;changeTab('guide');refresh();msg('工作面已移到物件顶部。');},
     resetCam:()=>{recordCameraStart();state.cam=scenes[state.slot]()[0];setKey();refresh();},
     directorPanel:()=>Director.show(),panelKey:()=>$('key').click(),motionBtn:showMotion,camSize:showFormat,modelIn:showModelIn
   })[b.id]?.();
 };
 p.addEventListener('focusin',e=>{if(playing&&e.target.matches('input,select'))stopPlay();});
 p.oninput=e=>{
   const el=e.target;
   if(el.type!=='range'&&el.type!=='color')return;
   applyField(el);
 };
 p.onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
 function applyField(el){
   const [pre,k]=el.dataset.bind.split('.');
   if(el.type==='number'&&!Number.isFinite(el.valueAsNumber)){syncFields();return;}
   let v=el.type==='checkbox'?el.checked:el.type==='color'?el.value:clamp(el.valueAsNumber,+el.min,+el.max);
   if(['cols','floors','opacity','count'].includes(k))v=Math.round(v);
   if(pre==='o'&&activeObj()?.cuts?.length&&['w','h','d'].includes(k)){
     const reason=Terrain.validate({...activeObj(),[k]:v});
     if(reason){msg(reason);syncFields();return;}
   }
   if(!el.dataset.edit){if(pre==='cam')recordCameraStart();else checkpoint();el.dataset.edit='yes';}
   fieldRoot(pre)[k]=v;
   if(pre==='cam')setKey();
   if(pre==='grid'&&k==='y'){if(pin)pin.P[1]=v;if(anchor)anchor[1]=v;hover=null;}
   if(pre==='view'&&['x','z','y','marks','horizon'].includes(k)&&v)state.view.guides=true;
   syncFields(el);updateTop();timelineSync();draw();persist();
 }
 p.onchange=e=>{
   const el=e.target;
   if(Position.change(el))return;
   if(el.dataset.bind){
     applyField(el);delete el.dataset.edit;syncFields();
     if(el.dataset.bind==='o.foreground'){
       if(!activeObj().foreground)delete activeObj().foreground;
       if(!state.layerOptions)state.layerOptions=LayerExport.settings({});
     }
     if(['o.visible','o.foreground'].includes(el.dataset.bind))renderPanel();
   }else if(el.id==='kind'){kind=el.value;refresh();}
   else if(el.id==='wallStyle'){state.build.wall=el.value;persist();}
   else if(el.id==='changeWall'){checkpoint();activeObj().k=el.value;refresh();}
   else if(el.id==='objName'){
     checkpoint();const o=activeObj();if(textSafe(el.value))o.name=textSafe(el.value);else delete o.name;
     renderPanel();persist();
   }
 };
}
function currentPerspective(){
 const c=state.cam,straight=Math.abs(Math.sin(c.yaw*2*R))<1e-7;
 if(Math.abs(c.pitch)<1e-7)return straight?'one':'two';
 return straight?'free':'three';
}
function changePerspective(t){
 if(t==='free'){changeTab('camera');updateTop();return;}
 recordCameraStart();const c=state.cam,B=basis(c,cv.width,cv.height);
 const yaw=t==='one'?Math.round(c.yaw/90)*90:Math.round((c.yaw-30)/90)*90+30;
 const pitch=t==='three'?14:0;
 // Keep the eye fixed when changing perspective, including inside small rooms.
 const dir=[Math.sin(yaw*R)*Math.cos(pitch*R),Math.sin(pitch*R),Math.cos(yaw*R)*Math.cos(pitch*R)];
 const target=sub(B.eye,mul(dir,c.dist));
 c.yaw=wrapAngle(yaw);c.pitch=pitch;
 ['tx','ty','tz'].forEach((k,i)=>c[k]=clamp(target[i],i===1?-100:-500,500));
 state.view.guides=true;state.view.y=t==='three';state.view.x=state.view.z=true;
 setKey();refresh();
}
function updateTop(){
 $('sceneName').textContent=state.name;$('format').textContent=state.res.join(' × ');
 $('style').value=state.view.style;$('persp').value=currentPerspective();
 for(const id of ['guides','grid','snap','lockView']){
   $(id).classList.toggle('on',state.view[id]);$(id).setAttribute('aria-pressed',state.view[id]);
 }
 document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',tool===b.dataset.tool));
 showTip();
}
function refresh(){
 updateTop();syncHistory();renderPanel();timelineSync();draw();persist();
}
function frameChanged(){syncFields();updateTop();timelineSync();draw();}
function initUI(){
 document.querySelectorAll('[data-i]').forEach(b=>{
   b.innerHTML=icon(b.dataset.i,b.dataset.i==='down'?14:17);
   if(b.title)b.setAttribute('aria-label',b.title);
 });
 $('rail').innerHTML=Object.entries(toolInfo).map(([k,[l,key]])=>(['line','box'].includes(k)?'<div class="divider"></div>':'')+`<button data-tool="${k}" title="${l}  ${key}">${icon(k,21)}${l}</button>`).join('');
 document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>b.dataset.tool==='box'?showModels():useTool(b.dataset.tool));
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>changeTab(b.dataset.tab));
 $('newScene').onclick=()=>{checkpoint();replaceScene(initial('blank'));msg('空白场景已就绪 · 按 W 画墙，按 R 框出房间。');};
 $('undo').onclick=()=>historyMove(false);$('redo').onclick=()=>historyMove(true);
 $('persp').onchange=e=>changePerspective(e.target.value);
 $('style').onchange=e=>{checkpoint();state.view.style=e.target.value;refresh();};
 for(const id of ['guides','grid','snap','lockView'])$(id).onclick=()=>{
    state.view[id]=!state.view[id];if(id==='lockView')msg(state.view.lockView?'构图已锁定。画布拖动和滚轮不再改变机位。':'相机手势已恢复。');updateTop();syncFields();draw();persist();
 };
 $('clean').onclick=$('exitClean').onclick=toggleFocus;
 wirePanel();
}
