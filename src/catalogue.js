// The cards are live projections of the actual models, with a shared framing rule.
const Catalogue=(()=>{
 const land='地形与路面',spaces='整套空间',all='全部模型';
 const isTemplate=k=>Object.hasOwn(Library.templates,k);
 const groundKeys=()=>[...Terrain.kinds,'slab','road','mountain'];
 const groups=()=>({[spaces]:Object.keys(Library.templates),[land]:groundKeys(),...Library.groups});
 const terms={lamp:'桌灯 灯具',rack:'服务器计算机 机架',miniPC:'小型电脑 主机 台式机 计算机',tower:'高楼 大厦',hallway:'普通走廊 过道',vaultHall:'密室走廊',table:'桌子 办公桌',sedan:'车辆 汽车',slidingWindow:'房间窗户 玻璃',roomWall:'房间窗户',forestFloor:'森林地面 草木',tree:'树木 森林',pine:'树木 森林',grass:'森林草木',turf:'草地',field:'原野',box:'板材',slab:'楼板 地板 室内'};
 function name(k){return isTemplate(k)?Library.templates[k]:kinds[k][0];}
 function pieces(k,P,key){
   if(isTemplate(k))return scenes[k]()[1].map(o=>({...o,x:o.x+P[0],y:o.y+P[1],z:o.z+P[2]}));
   const o=obj(k,0,0);
   if(Terrain.kinds.includes(k))Terrain.clean(o,o);
   return [Position.align(o,P,key)];
 }
 function put(P,key){
   const items=pieces(kind,P,key);
   if(!pushObjects(items)){
     if($('dialog').open)$('error').textContent=$('toast').textContent;
     return false;
   }
   if(isTemplate(kind))selectObject(-1);
   msg('已放置「'+name(kind)+'」'+(items.length>1?' · '+items.length+' 件，可逐件调整':''));return true;
 }
 function shot(c,objects,camera,width=3.4){
   const g=c.getContext('2d'),B=basis(camera,c.width,c.height);
   g.fillStyle='#f5f4f0';g.fillRect(0,0,B.w,B.h);
   Renderer.paint(g,B,objects,{style:'ink',width});
 }
 function fit(o,yaw,pitch,w,h,zoom=1){
   const c=cam(yaw,pitch,1,o.x,o.y+o.h*.5,o.z,36),B=basis(c,w,h);
   let dist=0;
   for(const u of [-.5,.5])for(const v of [0,1])for(const z of [-.5,.5]){
     const p=B.toCam(transform(o,[u,v,z]));
     dist=Math.max(dist,1-p[2]+B.f*Math.max(Math.abs(p[0])/(w*.433),Math.abs(p[1])/(h*.421)));
   }
   c.dist=Math.max(.1,dist/zoom);return c;
 }
 function preview(c,k){
   if(isTemplate(k)){const [camera,items]=scenes[k]();shot(c,items,camera,3.1);return;}
   const o=obj(k,0,0);
   if(Terrain.kinds.includes(k))Terrain.clean(o,o);
   const tilt=groundKeys().includes(k)?26:o.h>o.w*2?10:19;
   shot(c,[o],fit(o,['sedan','van','car','train','road'].includes(k)?52:28,tilt,c.width,c.height),5.4);
 }
 function show(mode='models',direct=false){
   const sceneMode=mode==='scenes',G=groups();
   const point=direct&&Position.current();
   let group=mode==='ground'?land:sceneMode?spaces:'家具与电器';
   const keys=[...new Set(Object.values(G).flat())],models=keys.filter(k=>!isTemplate(k));
   const row=k=>`<button class="libTab" data-category="${k}"><span>${k}</span><small>${G[k]?.length||models.length}</small></button>`;
   const picName=k=>sceneMode?titles[k]:name(k);
   modal(sceneMode?'切换场景':'模型库',`<div class="row libTop">${sceneMode?'工程名<input type="text" id="name" class="fill" maxlength="60" value="'+escapeHtml(state.name)+'">':'<input class="fill" id="modelSearch" type="search" placeholder="搜索台灯、走廊、地面…" aria-label="搜索模型或空间"><small>'+models.length+' 个单件 · '+G[spaces].length+' 套空间</small>'}</div>
   <div class="libMain ${sceneMode?'onlyScenes':''}">
     ${sceneMode?'':'<div id="libTabs">'+[spaces,land,...Object.keys(Library.groups),all].map(row).join('')+'</div>'}
     <section class="libContent"><div id="cards"></div></section>
   </div><div class="row libBottom"><span class="fill muted" id="catalogueTip"></span>${sceneMode?'':'<select id="directAnchor" aria-label="新模型对齐位置" hidden>'+optionList(Position.anchors,'auto')+'</select><button id="openPreset" class="ctrl" hidden>按预设机位打开</button><button class="primary" id="insertPreset"></button>'}</div>`);
   $('dialog').classList.add('catalogue');
   const cards=$('cards'),root=cards.parentElement;
   let chosen='',observer;
   const open=k=>{checkpoint();replaceScene(initial(k));closeModal();};
   function select(k){
     chosen=k;
     if(sceneMode)return;
     const tpl=isTemplate(k);
     for(const card of cards.querySelectorAll('button'))card.classList.toggle('chosen',card.dataset.part===k);
     $('directAnchor').hidden=!point||tpl;
     $('openPreset').hidden=!tpl;
     $('insertPreset').disabled=!k;
     $('insertPreset').textContent=point?'放到「'+point.name.slice(0,10)+'」':tpl?'整套放入当前场景':'在画面中放置';
     $('catalogueTip').textContent=!k?'没有匹配项。试试「电脑」或「草地」。':
         name(k)+'　'+(tpl?'打开将切换场景，可撤销。整套放入会保留原机位。':kinds[k].slice(1,4).join(' × ')+' m'+(Terrain.kinds.includes(k)||['slab','road','wall','plank','panel','box'].includes(k)?'　放置后可编辑表面':''));
   }
   function insert(){
     if(!chosen)return;
     const k=chosen;
     if(point){kind=k;if(put(point.p,$('directAnchor').value))closeModal();return;}
     closeModal();useTool('box',k);
   }
   function drawCards(){
     const q=($('modelSearch')?.value||'').trim().toLowerCase(),query=q.split(/\s+/);
     const list=sceneMode?Object.keys(titles):q?keys.filter(k=>{
       const available=[k,name(k),terms[k]||'',...Object.keys(G).filter(n=>G[n].includes(k))].join(' ').toLowerCase();
       return query.every(word=>available.includes(word));
     }):group===all?models:G[group];
     if(observer)observer.disconnect();
     for(const t of document.querySelectorAll('.libTab'))t.classList.toggle('on',!q&&t.dataset.category===group);
     cards.innerHTML=list.map(k=>`<button class="modelCard" ${sceneMode?'data-scene':'data-part'}="${k}"><canvas width="352" height="212" aria-hidden="true"></canvas><span>${picName(k)}${!sceneMode&&isTemplate(k)?'<small>套装</small>':''}</span></button>`).join('');
     root.scrollTop=0;
     observer=new IntersectionObserver(entries=>{
       for(const en of entries){
         const b=en.target;if(!b.isConnected||!en.isIntersecting)continue;
         observer.unobserve(b);
         const k=b.dataset.scene||b.dataset.part,c=b.firstElementChild;
         if(sceneMode){
           const [C,O]=scenes[k]();
           if(k==='blank'){const g=c.getContext('2d');g.fillStyle='#f4f5f6';g.fillRect(0,0,c.width,c.height);g.fillStyle='#8090a0';g.font='52px sans-serif';g.fillText('＋',148,125);}
           else shot(c,O,C,3.25);
         }else preview(c,k);
       }
     },{root,rootMargin:'150px'});
     for(const b of cards.children)observer.observe(b);
     if(sceneMode)$('catalogueTip').textContent='点击场景可切换，可撤销。要在现有镜头中添加整套空间，请到「模型库」。';
     else select(list.includes(chosen)?chosen:list[0]||'');
   }
   $('dialog').addEventListener('close',()=>observer?.disconnect(),{once:true});
   cards.onclick=e=>{
     const b=e.target.closest('button');if(!b)return;
     if(sceneMode)open(b.dataset.scene);else select(b.dataset.part);
   };
   if(sceneMode)$('name').onchange=e=>{checkpoint();state.name=textSafe(e.target.value,state.name);updateTop();persist();};
   else{
     $('libTabs').onclick=e=>{const b=e.target.closest('button');if(b){group=b.dataset.category;$('modelSearch').value='';drawCards();}};
     $('modelSearch').oninput=drawCards;$('modelSearch').onkeydown=e=>{if(e.key==='Enter')insert();};
     cards.ondblclick=e=>{if(e.target.closest('button'))insert();};
     $('openPreset').onclick=()=>open(chosen);
     $('insertPreset').onclick=insert;
   }
   drawCards();
 }
 return {show,preview,fit,isTemplate,pieces,put,name};
})();
