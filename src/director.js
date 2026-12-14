// Isolated camera workspace. Scene geometry is shared, camera keys are copied.
const Director=(()=>{
 const target=Cine.target;
 const sentences={
   look:'拖动转头 · 双击对准 · 滚轮推拉 · ⌥ 滚轮变焦',
   pan:'拖动画面平移相机 · 滚轮前后移动 · 右键环绕',
   orbit:'拖动围绕目标转动 · 双击选择新目标 · 滚轮推拉',
   stand:'点画面里的地面，保持视高换站位 · 取消「看向目标」可保持朝向',
   point:'点击可见表面，将这一点对准画面中心',
   box:'拖框选择要放大的区域 · 机位不动，只改变朝向和视角'
 };
 const notes={
   line:'眼睛在两点间走直线，适合推拉和横移。',
   aim:'机位走直线，视线跟随目标。两端选同一个主体就能持续看向它。',
   smooth:'连续机位间平滑穿行。配合匀速进度，中途不必停车。',
   legacy:'围绕共同目标转动。沿用旧工程的角度、距离和目标插值。',
   dolly:'变焦配合推拉，补偿焦点处的画面大小。',
   cut:'保持起点画面，到达下一机位时直接切换。'
 };
 function show(){
   const root=$('director');if(root.open||$('dialog').open)return;
   stopPlay();clearGesture();draw();
   const S={...state,keys:Cine.copy(state.keys),cam:{...state.cam}};
   let tab='pose',gesture='look',mode='move',recipe='push',movie=null,raf=0,trial=null,compare=false,drag=null;
   let dirty=false,timer=0,nextGroup=0,group='',destroyed=false;
   const d=id=>$('dc'+id),on=(id,fn)=>d(id).onclick=fn;
   const val=id=>d(id).valueAsNumber;
   const paintButton=(id,selected)=>{d(id).classList.toggle('on',!!selected);d(id).setAttribute('aria-pressed',String(!!selected));};
   const all=s=>root.querySelectorAll(s);
   const snapshot=()=>JSON.stringify({keys:S.keys,cam:S.cam,length:S.length,frame:S.frame});
   const back=[],forward=[];
   const baseline=JSON.stringify({keys:S.keys,length:S.length});
   const keyAt=(f=S.frame)=>S.keys.find(k=>k.frame===f);
   function flash(text,duration=2350){
     clearTimeout(timer);d('Flash').textContent=text;d('Flash').hidden=!text;
     if(text)timer=setTimeout(()=>{if(!destroyed)d('Flash').hidden=true;},duration);
   }
   function stop(redraw=true){
     if(!movie&&!trial)return;
     cancelAnimationFrame(raf);movie=null;trial=null;
     root.classList.remove('trial');
     if(redraw)sync();
   }
   function begin(tag=''){
     stop(false);
     if(!tag||group!==tag||performance.now()>nextGroup){
       const json=snapshot();if(back.at(-1)!==json)back.push(json);
       if(back.length>55)back.shift();
     }
     group=tag;nextGroup=performance.now()+400;forward.length=0;
   }
   function history(redo){
     stop(false);group='';
     const from=redo?forward:back,to=redo?back:forward;
     if(!from.length){sync();return;}
     to.push(snapshot());Object.assign(S,JSON.parse(from.pop()));sync();
   }
   function finish(commit,exportAfter=false){
     stop(false);destroyed=true;clearTimeout(timer);resize.disconnect();strip.destroy();map.destroy();unbind();
     window.removeEventListener('keydown',keyDown,true);
     root.close();root.className='';root.oncancel=root.onpointerdown=null;
     root.replaceChildren();
     if(commit){
       if(dirty)checkpoint();
       state.keys=S.keys;state.cam={...S.cam};state.length=S.length;state.frame=S.frame;
       clearGesture();tool='select';tabAfter();
       if(exportAfter)showExport();else msg('已应用镜头 · '+S.keys.length+' 个机位 · '+S.length+' 帧。'+(dirty?'可按 ⌘ Z 撤销。':''));
     }
   }
   function tabAfter(){changeTab('camera');refresh();}
   function popup(exit=false){
     stop();if(exit&&!dirty){finish(false);return;}
     for(const p of all('.dcHead,.dcPanels,.dcBottom'))p.inert=true;
     d('Veil').hidden=false;d('Discard').hidden=!exit;
     d('PopupTitle').textContent=exit?'放弃这次试拍？':'镜头台 · 操作提示';
     d('PopupBody').innerHTML=exit?'返回后会恢复进入镜头台之前的镜头。想保留修改，请继续编辑并点「应用镜头」。':
       '<p><b>摆机位</b>　在右图拖橙色相机和青色目标，切到侧视调高度。按住 Shift 拖动可整体平移。滚轮缩放地图。</p><p><b>取景</b>　用「点站位」点地面换位置。画面上拖动原地转头，双击对准物件。右键环绕，Shift 拖动平移。框取可在原地改构图。W A S D 移动，Q E 升降。</p><p><b>做一段运镜</b>　记录起点，点「追加机位」再摆终点。也可以在「自动运镜」先试播，再加入。点击两张卡片之间的箭头，按秒调整间隔、停留和速度曲线。</p><p><b>调整顺序</b>　卡片拖到另一张可交换画面，拖时间轴上的菱形可改时间。空格播放，左右键逐帧，方括号切换机位，F 看大画面。</p><p><b>保留结果</b>　摆动镜头只在试拍时间轴记入当前帧。点「应用镜头」后再保存 JSON。按住「对比」查看原片。</p>';
     d('Resume').focus();
   }
   function setCamera(c){
     if(!Cine.valid(c)){sync();flash('机位已到边界，请换个方向。');return false;}
     Cine.addKey(S,c);S.cam={...c};sync();return true;
   }
   function setPose(which,P,c=S.cam){
     const e=Motion.eye(c),t=target(c);
     const both=which==='both'||(which==='eye'&&!d('KeepAim').checked);
     if(!both&&Math.hypot(...sub(P,which==='eye'?t:e))<.12){sync();flash('相机和目标要留出一点距离。');return;}
     const next=both?Cine.shift(c,sub(P,e)):Motion.look(which==='eye'?P:e,which==='target'?P:t,c.fov,c);
     setCamera(next);
   }
   function seek(f){stop(false);group='';Cine.sample(S,f);sync();}
   function record(){begin();Cine.addKey(S);sync();flash('已记录第 '+S.frame+' 帧。点「追加机位」设置下一幅画面。');}
   function remove(){
     if(!keyAt())return;
     begin();S.keys=S.keys.filter(k=>k.frame!==S.frame);Cine.clipHolds(S);Cine.sample(S,S.frame);sync();
   }
   function append(){
     if(!S.keys.length){record();return;}
     const last=S.keys.at(-1),end=Math.min(3600,last.frame+S.fps);
     if(end===last.frame){flash('已到 3600 帧上限。');return;}
     begin();Cine.sample(S,last.frame);Cine.insert(S,end-last.frame,S.cam,'line',EASE);
     switchTab('pose');flash('已复制最后一个机位。直接拖动相机或画面，设定新构图。');
   }
   function swap(f,g){
     const a=keyAt(f),b=keyAt(g);if(!a||!b||a===b)return;
     begin();[a.cam,b.cam]=[b.cam,a.cam];[a.name,b.name]=[b.name,a.name];
     if(!a.name)delete a.name;if(!b.name)delete b.name;
     Cine.sample(S,g);sync();flash('已交换两个画面，时间和转场保持原位。');
   }
   function switchTab(t){
     stop(false);tab=t;group='';
     for(const btn of all('[data-dctab]'))btn.classList.toggle('on',btn.dataset.dctab===tab);
     d('Pose').hidden=tab!=='pose';d('Auto').hidden=tab!=='auto';d('Timing').hidden=tab!=='timing';
     root.querySelector('.dcSettings').scrollTop=0;sync();
   }
   function play(start,end,preview=null,once=false,resume=start){
     stop(false);group='';trial=preview;
     root.classList.toggle('trial',!!trial);
     const A=trial||S,rate=Number(d('Speed').value),loop=!once&&d('Loop').classList.contains('on');
     movie={start,end};flash('');
     Cine.sample(A,resume);sync();
     const time=performance.now(),span=end-start+1;
     function tick(now){
       if(!movie||destroyed)return;
       const n=resume-start+Math.floor(Math.max(0,now-time)*A.fps*rate/1000);
       if(!loop&&n>=span){
         const trying=!!trial;Cine.sample(A,end);stop();if(trying)flash('试播结束。点「加入运镜」保留这一段。');return;
       }
       const f=start+n%span;
       if(f!==A.frame){Cine.sample(A,f);sync();}
       raf=requestAnimationFrame(tick);
     }
     raf=requestAnimationFrame(tick);
   }
   function playback(partOnly=false){
     if(movie){stop();return;}
     const pair=(partOnly||d('Range').value==='part')&&Cine.segment(S);
     if(pair)play(pair[0].frame,pair[1].frame,null,partOnly);
     else{
       const from=S.frame>=(S.keys.at(-1)?.frame??S.length)?1:S.frame;
       play(1,S.length,null,false,from);
     }
   }
   function motion(trying){
     if(trial){stop();return;}
     stop(false);
     const n=Math.round(val('Seconds')*S.fps),amount=val('Amount');
     try{
       if(!Number.isInteger(n)||n<1||n>3599)throw Error('时长至少为 1 帧，镜头最多 3600 帧。');
       if(recipe!=='stay'&&(!Number.isFinite(amount)||!amount||Math.abs(amount)>(Cine.moves[recipe][1]==='°'?179:500)))throw Error('请填写非零幅度，旋转不超过 179°。');
       const next=Cine.motion(S.cam,recipe,amount),curve=Cine.eases[d('AutoEase').value][1];
       const data={...S,cam:{...S.cam},keys:Cine.copy(S.keys)};
       const start=S.frame;
       Cine.insert(data,n,next.cam,next.path,curve,recipe==='stay'?'定镜结束':Cine.moves[recipe][0],d('InsertMode').value==='replace');
       if(trying){play(start,start+n,data,true);return;}
       begin();Object.assign(S,data);sync();flash('已加入 '+n+' 帧间隔，停在终点。可继续接下一段。');
     }catch(e){sync();flash(e.message);}
   }
   function changeTime(id){
     const pair=Cine.segment(S);if(!pair)return;
     const [a,b]=pair;
     const n=id==='Duration'?Math.round(val(id)*S.fps):val(id);
     if(!Number.isInteger(n)||n<1||S.length+n-(b.frame-a.frame)>3600){sync();flash('请使用至少 1 帧的间隔，镜头总长不能超过 3600 帧。');return;}
     begin();Cine.retime(S,pair,n);sync();
   }
   function adjust(fn){
     const pair=Cine.segment(S);if(!pair)return;
     begin();fn(...pair);Cine.sample(S,S.frame);sync();
   }
   function subject(frame){
     const v=d('Subject').value;if(!v){flash('先在列表选一个物件或参考点。');return;}
     const o=v[0]==='m'?S.objects[+v.slice(1)]:null;
     const P=o?[o.x,o.y+o.h*.5,o.z]:S.points[+v].p;
     const c=S.cam,e=Motion.eye(c);
     if(frame&&!o){begin();setPose('eye',P);map.fit(S);return;}
     if(Math.hypot(...sub(P,e))<.12){flash('相机与目标过近，先移动机位。');return;}
     let next=Motion.look(e,P,c.fov,c);
     if(frame&&o){
       const B=basis(next,...S.res);
       let need=0;
       for(const x of [-.5,.5])for(const y of [0,1])for(const z of [-.5,.5]){
         const q=B.toCam(transform(o,[x,y,z]));
         need=Math.max(need,next.dist-q[2]+B.f*Math.max(Math.abs(q[0])/(B.w*.4),Math.abs(q[1])/(B.h*.4)),next.dist-q[2]+.13);
       }
       next.dist=clamp(need,.12,500);
     }
     begin();setCamera(next);map.fit(S);if(o)flash((frame?'已按物件范围取景 · ':'已对准 · ')+(o.name||kinds[o.k][0]));
   }
   function setMode(value){
     mode=value;
     for(const b of all('[data-map]'))b.classList.toggle('on',b.dataset.map===mode);
     d('MapHint').textContent=mode==='move'?'拖动两点调整机位':mode==='eye'?'点图摆放相机':'点图设置目标';
     map.draw(S);
   }
   function big(){
     root.classList.toggle('cleanView');
     resizeView();
   }
   function resizeView(){
     if(destroyed)return;
     const box=d('View'),canvas=d('Canvas'),[w,h]=S.res;
     const pad=root.classList.contains('cleanView')?0:12;
     const k=Math.min((box.clientWidth-2*pad)/w,(box.clientHeight-2*pad)/h);
     if(k<=0)return;
     d('FrameBox').style.width=w*k+'px';d('FrameBox').style.height=h*k+'px';
     const r=Math.min(2400/Math.max(w,h),k*Math.max(1.4,window.devicePixelRatio||1));
     for(const c of [canvas,d('Overlay')]){
       const W=Math.round(w*r),H=Math.round(h*r);
       if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
     }
     sync();
   }
   function overlay(A,B){
     const o=d('Overlay'),g=o.getContext('2d'),W=B.w,H=B.h,guide=d('Guides').value;
     g.clearRect(0,0,W,H);
     if(compare||root.classList.contains('cleanView'))return;
     if(guide==='persp')Guide.paint(g,B,{...A,view:{...A.view,guides:true,grid:false,vertical:false}});
     else if(guide!=='clean'){
       g.save();g.beginPath();g.lineWidth=Math.max(1,W/960);g.strokeStyle='#1168a6ab';g.setLineDash([W/128,W/255]);
       if(guide==='safe'){for(const z of [.05,.1])g.rect(z*W,z*H,(1-2*z)*W,(1-2*z)*H);}
       else for(const z of guide==='thirds'?[1/3,2/3]:[.5]){g.moveTo(z*W,0);g.lineTo(z*W,H);g.moveTo(0,z*H);g.lineTo(W,z*H);}
       g.stroke();g.restore();
     }
     if(drag?.act==='box'&&drag.rect){
       const [x,y,w,h]=drag.rect;
       g.save();g.beginPath();g.rect(0,0,W,H);g.rect(x,y,w,h);g.fillStyle='#0b162b66';g.fill('evenodd');
       g.lineWidth=3;g.strokeStyle='#ff9325';g.strokeRect(x,y,w,h);g.restore();
     }
   }
   function finder(A){
     const c=d('Canvas'),g=c.getContext('2d');
     const cam=compare?Motion.sample(state.keys,Math.min(A.frame,state.length),state.cam):A.cam;
     const B=basis(cam,c.width,c.height);
     g.fillStyle='#fff';g.fillRect(0,0,B.w,B.h);
     Renderer.paint(g,B,A.objects,{style:A.view.style,width:A.view.width});
     overlay(A,B);
     d('Badge').hidden=!compare&&!trial;d('Badge').textContent=compare?'原构图':'试播 · 未加入';
     d('Hint').textContent=movie?'空格暂停　← → 逐帧　F 放大':sentences[gesture];
     d('Lens').textContent='高 '+B.eye[1].toFixed(2)+' m　'+cam.fov.toFixed(1)+'°　'+((A.frame-1)/A.fps).toFixed(2)+' s';
   }

   function setInput(id,n){
     const input=d(id),str=String(n);
     if(input.value!==str)input.value=str;
   }
   function autoInfo(){
     const n=Math.round(val('Seconds')*S.fps),next=S.keys.find(k=>k.frame>S.frame);
     d('InsertMode').disabled=!next;if(!next)d('InsertMode').value='insert';
     const to=S.frame+n;
     const note=!next?'起点和终点将自动记录。':d('InsertMode').value==='replace'?'替换第 '+next.frame+' 帧的机位。':'原第 '+next.frame+' 帧移到第 '+(next.frame+n)+' 帧。';
     d('MoveHint').textContent=n>0?'第 '+S.frame+' → '+to+' 帧 · '+n+' 帧间隔。'+note+(recipe==='stay'?'':' 幅度填负数可反向。'):'时长至少为 1 帧。';
   }
   function sync(){
     if(destroyed)return;
     const A=trial||S,c=A.cam,key=A.keys.find(k=>k.frame===A.frame);
     if(!movie)dirty=JSON.stringify({keys:S.keys,length:S.length})!==baseline;
     d('Draft').textContent=trial?'试播中':dirty?'试拍 · 未应用':'试拍模式';
     d('Draft').classList.toggle('changed',dirty);
     d('Undo').disabled=!back.length;d('Redo').disabled=!forward.length;
     for(const id of ['Apply','Export','Make','Record','Delete','Restart'])d(id).disabled=!!trial||(id==='Delete'&&!key);
     if(d('Play').dataset.state!==String(!!movie)){
       d('Play').innerHTML=icon(movie?'pause':'play',16);
       d('Play').dataset.state=String(!!movie);
     }
     if(d('Try').dataset.state!==String(!!trial)){
       d('Try').innerHTML=icon(trial?'pause':'play',16)+(trial?'停止试播':'试播');
       d('Try').dataset.state=String(!!trial);
     }
     d('Frame').max=A.length;setInput('Frame',A.frame);
     d('Length').textContent=A.length;
     d('Trim').disabled=!!trial||A.length<=Math.max(2,A.keys.at(-1)?.frame||A.length);
     finder(A);map.draw(A);strip.draw(A);
     CineCanvas.ruler(d('Ruler'),A);
     if(tab==='pose'){
       d('KeyNo').textContent='第 '+A.frame+' 帧';
       setInput('Name',key?.name||'');
       for(const [id,P] of [['Eye',Motion.eye(c)],['Aim',target(c)]])
         P.forEach((v,i)=>setInput(id+'XYZ'[i],snapNum(v)));
       setInput('FovBar',c.fov);setInput('Fov',snapNum(c.fov,2));
     }else if(tab==='auto')autoInfo();
     else{
       const pair=Cine.segment(A);
       d('NoSegment').hidden=!!pair;d('TimingBody').hidden=!pair;
       if(pair){
         const [a,b]=pair,path=a.path||'legacy',n=b.frame-a.frame;
         d('Span').textContent='第 '+a.frame+' → '+b.frame+' 帧';
         setInput('Path',path);setInput('Gap',n);setInput('Duration',snapNum(n/A.fps,3));
         d('Hold').max=n-1;setInput('Hold',a.hold||0);
         setInput('Ease',Cine.easeName(a.curve));
         d('Hold').disabled=path==='cut'||n===1;
         d('Ease').disabled=path==='cut'||n-(a.hold||0)<=1;
         d('Curve').style.pointerEvents=d('Ease').disabled?'none':'';
         d('CurveHint').textContent=notes[path]+(path==='cut'?'':d('Ease').disabled?' 多留几帧才能缓动。':' 拖圆点调节快慢。');
         CineCanvas.curve(d('Curve'),A);
       }
     }
   }
   function selectMove(name){
     recipe=name;
     for(const b of all('[data-recipe]'))b.classList.toggle('on',b.dataset.recipe===name);
     const [,unit,amount]=Cine.moves[name];
     d('Unit').textContent=unit;
     setInput('Amount',name==='dolly'?snapNum(Math.min(1,S.cam.dist*.2),2):amount);
     d('Amount').disabled=d('AutoEase').disabled=name==='stay';autoInfo();
   }
   function handleCamera(){
     const c=d('Canvas');
     const point=e=>{
       const r=c.getBoundingClientRect();
       return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];
     };
     function aim(p,B,cam,fraction=0){
       const hit=!fraction&&Renderer.surface(B,S.objects,p);
       const ray=add(mul(B.fwd,B.f),add(mul(B.rt,p[0]-B.w/2),mul(B.up,B.h/2-p[1])));
       const P=hit?.P||add(B.eye,mul(unit(ray),cam.dist));
       const fov=fraction?clamp(2*Math.atan(fraction*Math.tan(cam.fov*R/2))/R,20,115):cam.fov;
       begin();setCamera(Motion.look(B.eye,P,fov,cam));
     }
     c.oncontextmenu=e=>e.preventDefault();
     c.onpointerdown=e=>{
       if(drag||e.button>2||trial||root.classList.contains('cleanView'))return;
       stop();c.focus();c.setPointerCapture(e.pointerId);
       const act=e.button===2?'orbit':e.shiftKey||e.button===1?'pan':gesture;
       drag={id:e.pointerId,p:point(e),cam:{...S.cam},B:basis(S.cam,c.width,c.height),act};
     };
     c.onpointermove=e=>{
       if(!drag||drag.id!==e.pointerId)return;
       const {p,act,cam,B}=drag,q=point(e);
       const dx=q[0]-p[0],dy=q[1]-p[1];
       if(!drag.moved&&Math.hypot(dx,dy)<3*c.width/c.clientWidth)return;
       if(!drag.moved&&!['box','point','stand'].includes(act))begin();
       drag.moved=true;
       if(act==='box'){
         drag.rect=[Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.abs(dx),Math.abs(dy)];
         overlay(S,B);
       }else if(act==='pan')setCamera(Cine.shift(cam,add(mul(B.rt,-dx*cam.dist/B.f),mul(B.up,dy*cam.dist/B.f))));
       else if(act!=='point'&&act!=='stand'){
         const s=act==='orbit'?-1:1;
         setCamera(Cine.rotate(cam,cam.yaw+s*dx/B.f/R,cam.pitch-s*dy/B.f/R,act==='orbit'));
       }
     };
     function release(e){
       if(!drag||drag.id!==e.pointerId)return;
       const {p,cam,B,rect,act}=drag;drag=null;
       if(e.type==='pointerup'){
         if(act==='point')aim(point(e),B,cam);
         if(act==='stand'){
           const q=point(e),hit=Renderer.surface(B,S.objects,q),object=hit&&S.objects[hit.index];
           const floor=object&&(Terrain.kinds.includes(object.k)||['slab','road','crossing'].includes(object.k));
           const P=floor?hit.P:groundAt(B,q,S.grid.y);
           if(!P||Math.abs(P[0])>500||Math.abs(P[2])>500){
             flash('请点近处的地面，或在右图用「放相机」。');return;
           }
           const current=floor?Terrain.height(object,B.eye[0],B.eye[2]):null;
           const height=B.eye[1]-(current??S.grid.y);
           begin();setPose('eye',[P[0],height+P[1],P[2]],cam);map.fit(S);
           root.querySelector('[data-gesture=look]').click();
         }
         if(act==='box'&&rect&&Math.min(rect[2],rect[3])>4){
           const [x,y,w,h]=rect;
           aim([x+w*.5,y+h*.5],B,cam,Math.max(w/B.w,h/B.h));
         }
       }
       if(act==='box')overlay(S,B);
     }
     for(const name of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(name,release);
     c.ondblclick=e=>{
       if(gesture==='point'||gesture==='stand'||root.classList.contains('cleanView'))return;
       stop();aim(point(e),basis(S.cam,c.width,c.height),S.cam);
     };
     c.addEventListener('wheel',e=>{
       e.preventDefault();if(drag||trial||root.classList.contains('cleanView'))return;
       const v=clamp(e.deltaY*(e.deltaMode?15:1),-200,200);if(!v)return;
       begin('wheel');
       const a=S.cam;
       setCamera(e.altKey?{...a,fov:clamp(a.fov+v*.04,20,115)}:{...a,dist:clamp(a.dist*Math.exp(v*.0016),.12,500)});
     },{passive:false});
   }
   function travel(k,fast){
     const c=S.cam,B=basis(c,1920,1080);
     const f=unit([B.fwd[0],0,B.fwd[2]]);
     const v={w:f,s:mul(f,-1),a:mul(B.rt,-1),d:B.rt,q:[0,-1,0],e:[0,1,0]}[k];
     begin('walk');setCamera(Cine.shift(c,mul(v,fast ? .5 : .1)));
   }
   function jump(next){
     const k=next?S.keys.find(k=>k.frame>S.frame):S.keys.findLast(k=>k.frame<S.frame);
     seek(k?.frame??(next?S.length:1));
   }
   function escape(){
     if(!d('Veil').hidden)resume();
     else if(movie)stop();
     else if(root.classList.contains('cleanView'))big();
     else popup(true);
   }
   root.innerHTML=shotLayout(S);root.showModal();
   let mapOrigin;
   const map=ShotMap.create(d('Map'),{mode:()=>mode,begin:()=>{begin();mapOrigin={...S.cam};},
     edit:(which,p)=>setPose(which,p,mapOrigin),end:()=>{setMode('move');sync();},seek});
   const strip=ShotStrip.create(d('Strip'),{seek,segment:f=>{seek(f);switchTab('timing');},append,record,swap});
   const unbind=CineCanvas.bind(d('Ruler'),d('Curve'),{state:()=>S,seek,begin:()=>begin(),change:f=>{Cine.sample(S,f);sync();},end:()=>sync()});
   const resize=new ResizeObserver(resizeView);resize.observe(d('View'));resize.observe(d('Map').parentElement);
   on('Apply',()=>finish(true));on('Export',()=>finish(true,true));on('Exit',()=>popup(true));
   on('Undo',()=>history(false));on('Redo',()=>history(true));
   on('Help',()=>popup());on('Discard',()=>finish(false));on('Resume',resume);
   function resume(){
     for(const p of all('.dcHead,.dcPanels,.dcBottom'))p.inert=false;
     d('Veil').hidden=true;d('Canvas').focus();
   }
   on('Big',big);on('Small',big);on('Play',()=>playback());on('SegmentPlay',()=>playback(true));
   on('Record',record);on('Delete',remove);on('First',()=>seek(1));on('Last',()=>seek(S.length));
   on('Prev',()=>jump(false));on('Next',()=>jump(true));
   on('Loop',()=>{stop();paintButton('Loop',!d('Loop').classList.contains('on'));});
   d('Speed').onchange=d('Range').onchange=()=>stop();
   d('Frame').onchange=()=>seek(Number.isFinite(val('Frame'))?val('Frame'):S.frame);
   on('Restart',()=>{
     const cam={...S.cam},name=keyAt()?.name||'起点';
     begin();S.frame=1;S.length=2;S.keys=[{frame:1,cam,curve:[...EASE],path:'line',name}];
     sync();map.fit(S);flash('已把当前画面设为新起点。追加机位或加入运镜会自动延长时间轴。可撤销。',3600);
   });
   on('Trim',()=>{
     const last=S.keys.at(-1);if(!last)return;
     begin();S.length=Math.max(2,last.frame);Cine.sample(S,S.frame);sync();flash('已将片尾对齐最后机位。');
   });
   d('Guides').onchange=()=>finder(trial||S);
   d('Compare').onpointerdown=e=>{
     e.currentTarget.setPointerCapture(e.pointerId);compare=true;finder(trial||S);
   };
   d('Compare').onlostpointercapture=()=>{compare=false;if(!destroyed)finder(trial||S);};
   for(const b of all('[data-gesture]'))b.onclick=()=>{
     gesture=b.dataset.gesture;
     for(const v of all('[data-gesture]'))v.classList.toggle('on',v===b);
     d('Canvas').style.cursor=['point','box','stand'].includes(gesture)?'crosshair':'grab';finder(trial||S);
   };
   for(const b of all('[data-map]'))b.onclick=()=>{stop();setMode(mode===b.dataset.map?'move':b.dataset.map);};
   function mapSide(side){
     paintButton('Side',side);paintButton('Top',!side);map.side(side);
   }
   on('Top',()=>mapSide(false));on('Side',()=>mapSide(true));on('Fit',()=>map.fit(trial||S));
   on('ZoomIn',()=>map.zoom(1.35));on('ZoomOut',()=>map.zoom(1/1.35));
   on('MapLarge',()=>{
     const large=root.classList.toggle('enlarged');
     paintButton('MapLarge',large);d('MapLarge').innerHTML=icon(large?'collapse':'expand',16);
     d('MapLarge').title=large?'恢复机位图':'扩大机位图';resizeView();map.fit(trial||S);
   });
   for(const b of all('[data-dctab]'))b.onclick=()=>switchTab(b.dataset.dctab);
   for(const b of all('[data-eyeheight]'))b.onclick=()=>{
     const e=Motion.eye(S.cam);e[1]=S.grid.y+Number(b.dataset.eyeheight);
     begin();setPose('eye',e);
   };
   on('Level',()=>{begin();setCamera(Cine.rotate(S.cam,S.cam.yaw,0));});
   d('Subject').onchange=()=>{
     const ref=/^\d+$/.test(d('Subject').value),btn=d('FrameSubject');
     btn.textContent=ref?'移到点':'取全景';
     btn.title=ref?'将相机移到参考点':'按物件范围调整距离，让它完整入画';
     btn.setAttribute('aria-label',btn.title);
   };
   if(S.active>=0&&S.objects[S.active]?.visible!==false)d('Subject').value='m'+S.active;
   on('Aim',()=>subject(false));on('FrameSubject',()=>subject(true));
   d('Name').onchange=()=>{
     const name=textSafe(d('Name').value);
     if((keyAt()?.name||'')===name)return;
     begin();const k=Cine.addKey(S);if(name)k.name=name;else delete k.name;sync();
   };
   for(const id of ['Eye','Aim'])for(const [i,a] of [...'XYZ'].entries())d(id+a).onchange=()=>{
     const v=val(id+a),eye=id==='Eye',P=eye?Motion.eye(S.cam):target(S.cam);
     if(!Number.isFinite(v)){sync();return;}
     P[i]=v;begin();setPose(eye?'eye':'target',P);sync();
   };
   d('FovBar').oninput=()=>{begin('fov');setCamera({...S.cam,fov:val('FovBar')});};
   d('Fov').onchange=()=>{
     if(!Number.isFinite(val('Fov'))){sync();return;}
     begin();setCamera({...S.cam,fov:clamp(val('Fov'),20,115)});
   };
   for(const b of all('[data-recipe]'))b.onclick=()=>{stop();selectMove(b.dataset.recipe);};
   d('InsertMode').onchange=d('Seconds').oninput=autoInfo;
   on('Try',()=>motion(true));on('Make',()=>motion(false));
   for(const id of ['Duration','Gap'])d(id).onchange=()=>changeTime(id);
   d('Hold').onchange=()=>adjust((a,b)=>{
     const n=integer(val('Hold'),0,0,b.frame-a.frame-1);if(n)a.hold=n;else delete a.hold;
   });
   d('Path').onchange=()=>adjust(a=>{
     a.path=d('Path').value;
     if(a.path==='cut')delete a.hold;
     if(a.path==='smooth')a.curve=[...Cine.eases.even[1]];
   });
   d('Ease').onchange=()=>{
     const curve=Cine.eases[d('Ease').value][1];
     if(curve)adjust(a=>a.curve=[...curve]);else flash('拖动下方曲线的圆点，自定义快慢。');
   };
   on('Flow',()=>adjust(()=>{
     for(let i=0;i<S.keys.length-1;i++){
       const a=S.keys[i],b=S.keys[i+1];
       if(['cut','dolly'].includes(a.path)||cameraFields.every(([k])=>Math.abs(a.cam[k]-b.cam[k])<1e-8))continue;
       a.path='smooth';a.curve=[...Cine.eases.even[1]];
     }
     flash('已平滑相连的运动，保留切镜、定镜、推拉变焦和停留。');
   }));
   handleCamera();
   root.oncancel=e=>{e.preventDefault();escape();};
   function keyDown(e){
     e.stopPropagation();
     const k=e.key.toLowerCase(),cmd=e.metaKey||e.ctrlKey;
     if(k==='escape'){e.preventDefault();escape();return;}
     if(!d('Veil').hidden)return;
     if(e.isComposing)return;
     if(e.target.matches?.('input:not([type=range],[type=checkbox])')){
       if(k==='enter'){e.preventDefault();e.target.blur();d('Canvas').focus();}
       return;
     }
     if(e.target.tagName==='SELECT'&&['arrowup','arrowdown','arrowleft','arrowright','enter'].includes(k))return;
     if(cmd&&k==='z'){e.preventDefault();history(e.shiftKey);return;}
     if(cmd&&k==='s'){e.preventDefault();if(!trial){finish(true);saveProject();}return;}
     if(e.altKey||cmd)return;
     const playKeys={' ':()=>playback(),f:big,'?':()=>popup(),arrowleft:()=>seek(S.frame-(e.shiftKey?10:1)),arrowright:()=>seek(S.frame+(e.shiftKey?10:1)),'[':()=>jump(false),']':()=>jump(true)};
     const action=Object.hasOwn(playKeys,k)?playKeys[k]:null;
     if(action){e.preventDefault();if(!e.repeat||k.startsWith('arrow'))action();return;}
     if(trial||root.classList.contains('cleanView'))return;
     if(k==='k'){e.preventDefault();if(!e.repeat)record();}
     else if(/^[wasdqe]$/.test(k)){e.preventDefault();travel(k,e.shiftKey);}
   };
   window.addEventListener('keydown',keyDown,true);
   root.onpointerdown=e=>{
     if(movie&&!e.target.closest('#dcPlay,#dcTry,#dcSmall,#dcBig,#dcCompare,#dcSegmentPlay,button:disabled'))stop();
   };
   paintButton('Loop',false);selectMove(recipe);resizeView();map.fit(S);
   d('Canvas').focus();
 }
 return {show};
})();

