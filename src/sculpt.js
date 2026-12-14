// Edits are staged in a copy. Commit takes a single undo snapshot.
const Sculpt=(()=>{
 const types={bump:'自然隆起',dent:'自然凹陷',pit:'土坑',impact:'砸坑',burst:'爆炸坑',through:'贯穿洞'};
 const shapes={round:'圆形',oval:'椭圆',rect:'矩形',rough:'不规则'};
 const value=n=>snapNum(n,4);
 function show(){
   const source=activeObj();if(!Terrain.supports(source))return;
   const original=JSON.parse(JSON.stringify(source)),wall=Terrain.wall(source);
   let o,sel,brush,view='model',B,yaw=wall?22:28,pitch=wall?10:38,zoom=1;
   const [W,H,T]=Terrain.size(source),limit=Math.min(W,H);
   function reset(){
     o={...Terrain.defaults(source),...JSON.parse(JSON.stringify(original)),visible:true};o.cuts??=[];
     sel=o.cuts.length-1;
     brush=Terrain.cut(o,{type:wall?'through':o.k==='road'||o.k==='slab'?'impact':'pit',w:Math.min(limit*.34,3),seed:17});
   }
   reset();
   const home=()=>{yaw=wall?(o.reverseFace?202:22):28;pitch=wall?10:o.reverseFace?-38:38;view='model';zoom=1;};
   home();
   const active=()=>sel<0?brush:o.cuts[sel];
   const baseTypes=[...Terrain.kinds,'slab','road'];
   const base=baseTypes.includes(o.k)?`<select class="fill" id="surfaceType" aria-label="表面类型">${optionList(Object.fromEntries(baseTypes.map(k=>[k,kinds[k][0]])),o.k)}</select>`:`<b>${kinds[o.k][0]}</b>`;
   const setting=(id,key,title,min,max,n,step=.01)=>`<label class="setting">${title}<input type="range" data-sculpt="${key}" min="${min}" max="${max}" step="${step}" value="${n}" aria-label="${title}"><input type="number" data-sculpt="${key}" id="${id}" step="${step}" min="${min}" max="${max}" value="${value(n)}" aria-label="${title}数值"></label>`;
   modal(wall?'墙面开洞与凹陷':'地形与坑洞',`<div class="sculptLayout">
    <section class="sculptLeft">
     <div class="row"><div class="segments" id="sculptModes"><button data-mode="model">三维预览</button><button data-mode="plan">${wall?'正视定位':'俯视定位'}</button><button data-mode="stage">镜头内</button></div><div class="fill"></div><button id="turnOver" class="ctrl">看背面</button></div>
     <div id="surfaceMat"><canvas id="surfaceCanvas" width="1120" height="760" aria-label="单击表面设置位置，拖动环绕"></canvas></div>
     <div class="row"><small id="sculptTip" class="fill"></small><button class="ctrl" id="resetOrbit">重置视角</button></div>
     <div class="row"><small>宽 ${value(W)} × ${value(H)} m　厚 ${value(T)} m</small><div class="fill"></div><small>${wall?'墙面正面朝局部 +Z':'地面朝上'} · 棋盘格表示透明</small></div>
    </section>
    <section class="sculptRight">
     <div class="row">${base}<div class="fill" ${baseTypes.includes(o.k)?'hidden':''}></div><button id="randomBase" class="ctrl" ${wall?'hidden':''}>换纹理</button></div>
     <div id="baseControls"></div>
     <label class="check" id="reverseRow" hidden><input type="checkbox" id="reverseFace">从背面加工本板的全部修改</label>
     <div class="row cutSelect"><select aria-label="当前修改" id="cutList" class="fill"></select><button class="tint" id="newCut">${icon('plus',14)}新增</button><button class="ctrl" id="deleteCut">删除</button></div>
     <div id="cutTools">${Object.entries(types).map(([k,n])=>`<button class="ctrl" data-cut="${k}">${n}</button>`).join('')}</div>
     <div id="cutControls"></div>
     <small id="holeTip"></small>
    </section>
   </div>
   <div class="row sculptActions"><button class="ctrl" id="resetSurface">还原本次修改</button><span id="cutStatus" class="fill"></span><button class="ctrl" id="cancelSculpt">取消</button><button id="applySculpt" class="primary">应用到模型</button></div>`);
   $('dialog').classList.add('sculptor');
   const canvas=$('surfaceCanvas'),g=canvas.getContext('2d');
   function camera(){
     if(view==='stage')return state.cam;
     const az=view==='plan'?(wall&&o.reverseFace?180:0):yaw,el=view==='plan'?(wall?0:o.reverseFace?-89.999:89.999):pitch;
     return Catalogue.fit(o,o.a+az,el,canvas.width,canvas.height,zoom);
   }
   const problem=()=>Terrain.validate(o);
   function report(text='',bad=false){
     $('cutStatus').textContent=text||(sel<0?'点左图添加，或放在中心':'第 '+(sel+1)+' 处 · '+types[active().type]);
     $('cutStatus').className=bad?'fill error':'fill muted';
   }
   function draw(){
     const [w,h]=view==='stage'?state.res:[1120,760],scale=Math.min(1120/w,760/h);
     const ww=Math.round(w*scale),hh=Math.round(h*scale);
     if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh;}
     B=basis(camera(),canvas.width,canvas.height);
     g.clearRect(0,0,B.w,B.h);
     const items=view==='stage'?state.objects.map((item,i)=>i===state.active?o:item):[o];
     Renderer.paint(g,B,items,{style:'ink',width:view==='stage'?state.view.width:3.2});
     if(sel>=0&&view!=='stage'){
       const c=active(),pos=wall?[c.u/W,.5+c.v/H,o.reverseFace?-.5:.5]:[c.u/W,o.reverseFace?0:1,c.v/H];
       const q=transform(o,pos);
       if(!wall&&!o.reverseFace)q[1]=Terrain.height(o,q[0],q[2])??q[1];
       const p=objectPoint(B,q);
       if(p){
         g.lineWidth=2.2;g.strokeStyle='#e9761d';g.beginPath();
         for(const [x,y] of [[1,0],[0,1]]){g.moveTo(p[0]-x*13,p[1]-y*13);g.lineTo(p[0]+x*13,p[1]+y*13);}
         g.stroke();
       }
     }
     $('sculptTip').textContent=(sel<0?'点表面添加':'点表面移位')+(view==='stage'?' · 预览当前场景':view==='plan'?' · 滚动缩放':' · 拖动旋转 · 滚动缩放');
     for(const b of $('sculptModes').children)b.classList.toggle('on',b.dataset.mode===view);
   }
   function rebuild(){
     const c=active(),t=c.type,up=t==='bump',open=t==='through';
     if($('surfaceType'))$('surfaceType').value=o.k;
     $('baseControls').innerHTML=wall?'':setting('relief','relief','起伏',0,1,o.relief)+setting('detail','detail','纹理',0,1,o.detail);
     $('baseControls').hidden=wall;
     $('reverseRow').hidden=!Terrain.reversible(o);
     $('reverseFace').checked=!!o.reverseFace;
     $('cutList').innerHTML='<option value="-1">新建一处 · 点图定位</option>'+o.cuts.map((cut,i)=>`<option value="${i}">${i+1}　${types[cut.type]} · ${shapes[cut.shape]}</option>`).join('');
     $('cutList').value=sel;$('deleteCut').disabled=sel<0;
     $('newCut').disabled=o.cuts.length>=12;
     for(const b of $('cutTools').children)b.classList.toggle('on',b.dataset.cut===t);
     const dim=c.shape==='round'?Math.min(W,H):W;
     const pos=(k,n)=>`<label class="unit">${n}<input type="number" step=".05" id="cut${k.toUpperCase()}" data-sculpt="${k}" value="${value(c[k])}"></label>`;
     $('cutControls').innerHTML=`<div class="row"><select aria-label="坑洞轮廓" class="fill" id="cutShape">${optionList(shapes,c.shape)}</select><button class="ctrl" id="randomCut">换轮廓</button></div>`+
       setting('cutWidth','w',c.shape==='round'?'直径 m':'宽 m',.005,dim,c.w,.005)+
       (c.shape==='round'?'':setting('cutLength','h',wall?'高 m':'长 m',.005,H,c.h,.005))+
       (open?'':setting('cutDepth','depth',up?'隆高 m':'深度 m',.001,up?Math.max(T,limit*.4,c.depth):T,c.depth,.001))+
       setting('cutRough','rough','破碎度',0,1,c.rough)+
       `<div class="pair">${pos('u','左右 m')}${pos('v',wall?'上下 m':'前后 m')}</div>`+
       (sel<0?'<button class="tint" id="addAtCenter">在指定坐标添加</button>':'');
     $('holeTip').textContent=(open?'贯穿正反两面，可看到背后的物件。':up?'隆起高度从原表面算起。':'保留底面，深度最多为局部厚度的 95%。')+' 坐标以面中心为零。';
     report();draw();
   }
   function accept(next){
     const c=Terrain.cut(o,next);
     if(sel<0){brush=c;return true;}
     const prev=o.cuts[sel];o.cuts[sel]=c;
     const issue=problem();if(issue){o.cuts[sel]=prev;report(issue,true);return false;}
     return true;
   }
   function put(u,v){
     const c=Terrain.cut(o,{...active(),u:value(u),v:value(v)});
     if(sel>=0){if(accept(c))rebuild();return;}
     o.cuts.push(c);const why=problem();
     if(why){o.cuts.pop();report(why,true);return;}
     sel=o.cuts.length-1;rebuild();
   }
   function setField(el){
     const k=el.dataset.sculpt;
     if(!k)return;
     let val=el.valueAsNumber;
     if(!Number.isFinite(val)){rebuild();return;}
     if(el.min)val=clamp(val,+el.min,+el.max);
     if(k==='detail'||k==='relief')o[k]=val;
     else{
       const c={...active(),[k]:val};
       if(k==='w')c.w=Math.min(c.w,W-2*Math.abs(c.u),c.shape==='round'?H-2*Math.abs(c.v):W);
       if(k==='h')c.h=Math.min(c.h,H-2*Math.abs(c.v));
       if(!accept(c)){for(const input of document.querySelectorAll('[data-sculpt="'+k+'"]'))input.value=active()[k];return;}
       val=active()[k];
     }
     for(const input of document.querySelectorAll('[data-sculpt="'+k+'"]'))input.value=value(val);
     report();draw();
   }
   document.querySelector('.sculptRight').oninput=e=>{if(e.target.type==='range'&&e.target.dataset.sculpt)setField(e.target);};
   document.querySelector('.sculptRight').onchange=e=>{
     const el=e.target;
     if(el.type==='number'&&el.dataset.sculpt)setField(el);
     if(el.id==='cutShape'){
       const c=active(),shape=el.value;
       const w=shape==='round'?Math.min(c.w,c.h):c.w;
       if(accept({...c,shape,w,rough:shape==='rough'?.56:0}))rebuild();else el.value=c.shape;
     }
   };
   $('cutList').onchange=e=>{sel=+e.target.value;rebuild();};
   $('newCut').onclick=()=>{
     const c=active();brush={...c,u:0,v:0,seed:c.seed+1};sel=-1;rebuild();
   };
   $('deleteCut').onclick=()=>{o.cuts.splice(sel,1);sel=Math.min(sel,o.cuts.length-1);rebuild();};
   $('cutTools').onclick=e=>{
     const type=e.target.closest('button')?.dataset.cut;if(!type)return;
     const c=active(),jag=['burst','pit','impact'].includes(type);
     const rough=type==='through'?c.rough:type==='burst'?.91:type==='impact'?.65:jag?.44:0;
     if(accept({...c,type,shape:jag?'rough':type==='through'?c.shape:'oval',rough,depth:Math.min(c.depth,T)}))rebuild();
   };
   $('cutControls').onclick=e=>{
     if(e.target.id==='randomCut'){
       const c=active();
       if(accept({...c,seed:c.seed+1,rough:c.rough||.4}))rebuild();
     }
     if(e.target.id==='addAtCenter')put(active().u,active().v);
   };
   if($('surfaceType'))$('surfaceType').onchange=e=>{
     o.k=e.target.value;if(!Terrain.reversible(o)){delete o.reverseFace;home();}Object.assign(o,Terrain.defaults(o));o.c=kinds[o.k][4];rebuild();
   };
   $('reverseFace').onchange=e=>{if(e.target.checked)o.reverseFace=true;else delete o.reverseFace;home();rebuild();};
   $('randomBase').onclick=()=>{o.seed=(o.seed+1)%2147483647;draw();};
   $('resetSurface').onclick=()=>{reset();home();rebuild();};
   $('sculptModes').onclick=e=>{const m=e.target.closest('button')?.dataset.mode;if(m){view=m;zoom=1;draw();}};
   $('turnOver').onclick=()=>{view='model';if(wall)yaw+=180;else pitch=-pitch||-35;draw();};
   $('resetOrbit').onclick=()=>{home();draw();};
   const pos=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];};
   let held;
   canvas.onpointerdown=e=>{if(e.button!==0)return;held={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false};canvas.setPointerCapture(e.pointerId);};
   canvas.onpointermove=e=>{
     if(!held||held.id!==e.pointerId)return;
     const dx=e.clientX-held.x,dy=e.clientY-held.y;
     if(Math.hypot(dx,dy)>3)held.moved=true;
     if(view!=='model'||!held.moved)return;
     yaw=held.yaw-.38*dx;pitch=clamp(held.pitch+.38*dy,-89,89);draw();
   };
   canvas.onpointerup=e=>{
     if(!held||held.id!==e.pointerId)return;
     const moved=held.moved;held=null;if(moved)return;
     const p=pos(e),hit=Renderer.surface(B,view==='stage'?state.objects.map((item,i)=>i===state.active?o:item):[o],p);
     if(view==='stage'&&hit&&hit.index!==state.active){report('这里被其他物件挡住，请切换到单独预览。',true);return;}
     const P=hit?.P||Renderer.surface(B,[{...o,k:'box',cuts:[],relief:0,detail:0}],p)?.P;
     if(!P){report('请点在模型表面。',true);return;}
     const a=o.a*R,dx=P[0]-o.x,dz=P[2]-o.z;
     put(dx*Math.cos(a)-dz*Math.sin(a),wall?P[1]-o.y-o.h*.5:dx*Math.sin(a)+dz*Math.cos(a));
   };
   canvas.onlostpointercapture=canvas.onpointercancel=()=>{held=null;};
   canvas.onwheel=e=>{e.preventDefault();if(view!=='stage'){zoom=clamp(zoom*Math.exp(-e.deltaY*.002),.55,5);draw();}};
   $('cancelSculpt').onclick=closeModal;
   $('applySculpt').onclick=()=>{
     const why=problem();if(why){report(why,true);return;}
     const target={...o,visible:source.visible};if(!target.cuts.length)delete target.cuts;
     if(JSON.stringify(target)!==JSON.stringify(original)){checkpoint();state.objects[state.active]=target;refresh();}
     closeModal();msg('已应用到「'+(target.name||kinds[target.k][0])+'」 · '+(target.cuts?.length||0)+' 处修改');
   };
   rebuild();
 }
 return {show};
})();
