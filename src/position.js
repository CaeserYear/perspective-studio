// Named world points stay fixed when the camera or an object moves.
const Position=(()=>{
 const anchors={auto:'自动接地',foot:'底面中心',top:'顶面中心',middle:'几何中心',lf:'左前底角',rf:'右前底角',lb:'左后底角',rb:'右后底角',back:'背面中心',front:'正面中心'};
 const max=80;
 const at=(o,key=state.attach||'auto')=>{
   if(key==='auto')key=Terrain.kinds.includes(o.k)||['road','slab'].includes(o.k)?'top':'foot';
   const p=({foot:[0,0,0],top:[0,1,0],middle:[0,.5,0],lf:[-.5,0,.5],rf:[.5,0,.5],lb:[-.5,0,-.5],rb:[.5,0,-.5],back:[0,.5,-.5],front:[0,.5,.5]})[key]||[0,0,0];
   const P=transform(o,p);
   if(key==='top'&&Terrain.supports(o)&&!Terrain.wall(o))P[1]=Terrain.height(o,P[0],P[2])??P[1];
   return P;
 };
 const current=()=>state.points?.[state.point];
 const round=p=>p.map(n=>snapNum(n,5));
 function align(o,P,key){
   const from=at(o,key),p=round(add([o.x,o.y,o.z],sub(P,from)));
   [o.x,o.y,o.z]=p;return o;
 }
 function load(S,d){
   if(Array.isArray(d.points))S.points=d.points.slice(0,max).filter(t=>Array.isArray(t?.p)&&t.p.length===3&&inBounds(t.p)&&t.p[1]>=-100)
     .map((t,i)=>({name:textSafe(t.name,'点 '+(i+1)),p:round(t.p)}));
   if(S.points?.length)S.point=integer(d.point,0,0,S.points.length-1);
   if(Object.hasOwn(anchors,d.attach))S.attach=d.attach;
 }
 function addPoint(P,name){
   if((state.points||[]).length>=max){msg('最多保存 '+max+' 个参考点。');return;}
   if(!inBounds(P)||P[1]<-100){msg('超出参考点范围。');return;}
   checkpoint();state.points??=[];state.point=state.points.length;
   state.points.push({name:name||'点 '+String(state.points.length+1).padStart(2,'0'),p:round(P)});
   state.view.points=true;tab='position';hover=null;refresh();
   $('panel').scrollTop=0;msg('已记录「'+current().name+'」。选模型后可直接放到这里。');
 }
 function near(B,p){
   if(!state.view.points||!state.points?.length)return;
   let best,dist=13*B.w/Math.max(cv.clientWidth,1);
   (state.points||[]).forEach((t,i)=>{
     const q=objectPoint(B,t.p);if(!q)return;
     const d=Math.hypot(...sub(p,q));if(d>dist)return;
     dist=d;best={P:[...t.p],id:i,label:t.name};
   });
   return best;
 }
 function mark(B,g){
   if(!state.view.points)return;
   const k=B.w/Math.max(1,cv.clientWidth);
   g.save();g.font='600 '+(11*k)+'px -apple-system,sans-serif';g.textBaseline='middle';
   for(const [i,t] of (state.points||[]).entries()){
     const q=objectPoint(B,t.p);if(!q)continue;
     const [x,y]=q,active=i===state.point;
     const color=active?'#d45713':'#067e87';
     g.fillStyle=color;g.strokeStyle='#fff';g.lineWidth=1.4*k;g.beginPath();
     for(const [u,v] of [[0,-7],[7,0],[0,7],[-7,0]])g.lineTo(x+u*k,y+v*k);
     g.closePath();g.fill();g.stroke();
     const text=t.name.slice(0,14),len=g.measureText(text).width+10*k;
     const px=x+len+10*k>B.w?x-len-9*k:x+9*k;
     g.fillRect(px,y-9*k,len,18*k);g.fillStyle='white';g.fillText(text,px+5*k,y+.5*k);
   }
   g.restore();
 }
 function locate(B,p){
   const existing=near(B,p);
   if(existing&&(tool==='point'||state.view.snap))return existing;
   const surface=state.view.onSurface;
   const land=tool==='box'&&!Catalogue.isTemplate(kind)&&!Terrain.kinds.includes(kind)&&!['road','slab','mountain'].includes(kind);
   if(surface||land&&state.view.follow){
     const hit=Renderer.surface(B,surface?state.objects:state.objects.map(o=>Terrain.kinds.includes(o.k)?o:null),p);
     if(hit&&inBounds(hit.P)){
       const o=state.objects[hit.index],P=round(hit.P);
       if(!surface){
         const x=snapped(P[0]),z=snapped(P[2]),y=Terrain.height(o,x,z);
         if(y!=null)return {P:[x,y,z],label:'贴地 · '+snapNum(y,2)+' m'};
       }
       return {P,label:(o.name||kinds[o.k][0])+' · '+snapNum(P[1],2)+' m'};
     }
   }
   const P=atPlane(B,p);return P&&{P,label:'X '+snapNum(P[0],2)+'  Z '+snapNum(P[2],2)};
 }
 function click(data){
   if(data.id!=null){state.point=data.id;tab='position';refresh();return;}
   addPoint(data.P);
 }
 const pointMenu=()=>`<select class="fill" id="pointChoice" aria-label="当前参考点">${(state.points||[]).map((t,i)=>`<option value="${i}" ${i===state.point?'selected':''}>${escapeHtml(t.name)}</option>`).join('')}</select>`;
 const attachMenu=()=>`<label class="unit">对齐位置<select id="anchorChoice">${optionList(anchors,state.attach||'auto')}</select></label>`;
 const modes=()=>`<div class="segments"><button id="dropPlane" class="${!state.view.onSurface?'on':''}">工作面</button><button id="dropSurface" class="${state.view.onSurface?'on':''}">物件表面</button></div>`;
 function placePanel(){
   return modes()+(state.view.onSurface?hint('点真实表面放置，优先贴面，不取整。'):placeSettings()+`<div class="row">${check('view','snap','吸附格点')}${check('view','follow','跟随地形')}</div>`)
     +(Catalogue.isTemplate(kind)?'':attachMenu())+
     (current()?`<div class="row">${pointMenu()}<button class="tint" id="placePoint">放到此点</button></div>`:'');
 }
 function panel(){
   const t=current(),o=activeObj();
   let s=group(heading('参考点',check('view','points','显示'))+modes()+
     `<div class="pair"><button class="${tool==='point'?'on':'ctrl'}" id="markPoint">${icon('point')}点选位置</button><button class="ctrl" id="originPoint">输入坐标</button></div>`+
     hint(state.view.onSurface?'点桌面、墙面等可见表面记录真实坐标。点上已有标记即可选中。':'点画面记录网格位置。可先改底高和格距，或关闭吸附自由取点。')+
     placeSettings()+`<div class="row">${check('view','grid','显示网格')}${check('view','snap','吸附格点')}</div>`);
   if(t){
     s+=group(heading('当前参考点'+` <small>${state.point+1} / ${state.points.length}</small>`,iconButton('removePoint','trash','删除当前点'))+
     pointMenu()+`<input type="text" id="pointName" value="${escapeHtml(t.name)}" maxlength="40" placeholder="参考点名称"><div class="trio">${['X','Y','Z'].map((a,i)=>`<label class="unit">${a}<input type="number" step=".01" id="point${a}" data-point-axis="${i}" value="${t.p[i]}"></label>`).join('')}</div><div class="pair"><button class="tint" id="pointLibrary">放置模型</button><button class="ctrl" id="pointPlane">设为底高</button></div>`);
   }
   if(o)s+=group(heading('定位 · '+escapeHtml((o.name||kinds[o.k][0]).slice(0,12)))+attachMenu()+
     `<button class="ctrl" id="readAnchor">记录这个位置</button>${t?'<button class="tint" id="movePoint">移动所选物件到当前点</button>':''}`);
   return s+group(hint('参考点保存在工程中，跟随机位投影，不会进入成片。角点以物件自身的正面和朝向为准。'));
 }
 function actions(id){
   const o=activeObj(),t=current();
   switch(id){
    case 'pointTools':tab='position';renderPanel();$('panel').scrollTop=0;break;
    case 'dropPlane':case 'dropSurface':state.view.onSurface=id==='dropSurface';refresh();break;
    case 'markPoint':useTool('point');break;
    case 'originPoint':addPoint([0,state.grid.y,0]);$('pointX')?.focus();break;
    case 'pointLibrary':Catalogue.show('models',true);break;
    case 'readAnchor':if(o)addPoint(at(o),(o.name||kinds[o.k][0])+' · '+anchors[state.attach||'auto']);break;
    case 'removePoint':checkpoint();state.points.splice(state.point,1);state.point=Math.max(0,Math.min(state.points.length-1,state.point));refresh();break;
    case 'pointPlane':checkpoint();state.grid.y=t.p[1];state.view.onSurface=false;state.view.follow=false;state.view.grid=true;refresh();msg('工作面高度 '+state.grid.y+' m');break;
    case 'movePoint':{
      const next=align({...o},t.p);
      if(!inBounds([next.x,next.y,next.z])||next.y< -100){msg('位置超出范围');break;}
      checkpoint();Object.assign(o,next);refresh();msg('已对齐「'+t.name+'」');break;
    }
    case 'placePoint':Catalogue.put(t.p);break;
    default:return false;
   }
   return true;
 }
 function change(el){
   if(el.id==='pointChoice'){state.point=+el.value;refresh();}
   else if(el.id==='anchorChoice'){state.attach=el.value;hover=null;refresh();}
   else if(el.id==='pointName'){checkpoint();current().name=textSafe(el.value,'参考点');refresh();}
   else if(el.dataset.pointAxis!=null){
     const i=+el.dataset.pointAxis;
     if(Number.isFinite(el.valueAsNumber)){checkpoint();current().p[i]=clamp(el.valueAsNumber,i===1?-100:-500,500);}
     refresh();
   }else return false;
   return true;
 }
 return {anchors,panel,load,mark,near,locate,align,click,actions,change,placePanel,current};
})();
