const EASE = [.42, 0, .58, 1];
let playing = false;
const { timelineSync, stopPlay, togglePlay, seek, setKey, initTimeline } = (() => {
  const ruler = $('ruler'), plot = $('plot'), amber = '#ffb451';
  const presets = [
    ['启停缓动', EASE], ['匀速', [1/3, 1/3, 2/3, 2/3]],
    ['慢入', [.42, 0, 1, 1]], ['慢出', [0, 0, .58, 1]], ['快速起步',[.12,.82,.26,1]], ['自定义', null]
  ];
  let raf = 0, drag = null;

  // A key owns the interval after it. At the last frame keep the last
  // interval editable, including when there is a hold after the final key.
  const segment = () => Cine.segment(state);
  const hold = (a,b) => clamp(a.hold || 0,0,b.frame-a.frame-1);
  const canEase = pair => !!pair && pair[0].path !== 'cut' &&
    pair[1].frame-pair[0].frame-hold(...pair)>1;
  const pathName = k => Cine.paths[k.path] || Cine.paths.legacy;
  function setKey() {
    const { keys, cam, frame } = state;
    const i = keys.findIndex(k => k.frame >= frame);
    if (keys[i]?.frame === frame) { keys[i].cam = { ...cam }; return; }
    // Old projects used untyped orbit keys. Do not turn those into linear
    // moves simply by recording another frame on the main timeline.
    const before = keys[(i<0 ? keys.length : i)-1];
    if (before?.path || before?.hold) Cine.addKey(state,cam,frame);
    else keys.splice(i < 0 ? keys.length : i, 0, { frame, cam: { ...cam }, curve: [...EASE] });
  }
  function resample() {
    state.cam = Motion.sample(state.keys, state.frame, state.cam);
  }
  function showFrame(n) {
    state.frame = clamp(Math.round(n), 1, state.length);
    resample();
    frameChanged();
  }
  function seek(n) {
    stopPlay();
    if (Number.isFinite(n)) showFrame(n);
    persist();
  }
  function playIcon() {
    const name = playing ? 'pause' : 'play';
    if ($('play').dataset.mode !== name) {
      $('play').innerHTML = icon(name);
      $('play').dataset.mode = name;
      $('play').setAttribute('aria-label', playing ? '暂停' : '播放');
    }
  }
  function stopPlay() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(raf);
    playIcon();
    showTip(); draw();
    persist();
  }
  function togglePlay() {
    if (playing) { stopPlay(); frameChanged(); return; }
    playing = true;
    const from = state.frame === state.length ? 1 : state.frame, start = performance.now();
    showFrame(from);
    function tick(now) {
      if (!playing) return;
      const n = from + Math.floor(Math.max(0, now - start) * state.fps / 1000);
      if (n >= state.length && !state.loop) {
        stopPlay();
        showFrame(state.length);
        persist();
        return;
      }
      const frame = (n - 1) % state.length + 1;
      if (frame !== state.frame) showFrame(frame);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  }
  function resizeLength(n) {
    const {keys, frame, length} = state;
    const size = clamp(Math.round(n), Math.max(2, keys.length), 3600);
    if (n < keys.length) msg('要保留全部关键帧，至少需要 ' + keys.length + ' 帧。');
    if (size === length) { timelineSync(); return; }
    checkpoint();
    const map = f => 1 + Math.round((f-1) * (size-1) / (length-1));
    const atKey = keys.find(k => k.frame === frame);
    const holds = keys.map((k,i)=>k.hold&&keys[i+1]?hold(k,keys[i+1])/(keys[i+1].frame-k.frame):0);
    let prev = 0;
    keys.forEach((k,i) => {
      // Leave one slot for each remaining key if the rounded positions collide.
      k.frame = clamp(map(k.frame), prev + 1, size - keys.length + i + 1);
      prev = k.frame;
    });
    keys.forEach((k,i)=>{
      if(holds[i]) k.hold=Math.round(holds[i]*(keys[i+1].frame-k.frame));
    });
    Cine.clipHolds(state);
    state.frame = atKey ? atKey.frame : map(frame);
    state.length = size;
    resample();
    refresh();
  }

  function surface(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    const d = Math.min(3, window.devicePixelRatio || 1);
    const pw = Math.round(w*d), ph = Math.round(h*d);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw; canvas.height = ph;
    }
    const g = canvas.getContext('2d');
    g.setTransform(pw/w, 0, 0, ph/h, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    return { g, w, h };
  }
  function lane() {
    const w = ruler.clientWidth, h = ruler.clientHeight;
    const pad = state.length >= 1000 ? 21 : 16, dx = Math.max(1, w-2*pad) / (state.length-1);
    const y = Math.round((h+24)/2);
    return { dx, y, x: f => pad+(f-1)*dx, frame: x => clamp(1+Math.round((x-pad)/dx),1,state.length) };
  }
  function drawRuler(seg) {
    const s = surface(ruler);
    if (!s) return;
    const { g,w,h } = s, { x, y, dx } = lane(), { keys, length, frame } = state;
    const rect = (c, l,t,w,h) => { g.fillStyle = c; g.fillRect(l,t,w,h); };
    rect('#202229', 0,0,w,30);
    rect('#353840', 0,30,w,1);
    rect('#282b32', 0,y-15,w,30);
    if (seg) {
      const first=x(keys[0].frame), last=x(keys[keys.length-1].frame);
      rect('#ffb45113', first,y-15,last-first,30);
      rect('#ffb4510f', x(seg[0].frame),y-15,x(seg[1].frame)-x(seg[0].frame),30);
      rect('#ffb45166', first,y,last-first,1);
    }
    // Keep labels legible for both a few frames and a full 3600-frame shot.
    const intervals = [1,2,3,4,5,6,8,10,12,15,20,24,30,40,48,60,80,100,120,150,200,240,300,400,480,600,900,1200,1800,3600];
    const major = intervals.find(n => n*dx >= 48 && n*dx <= 90 &&
      (state.fps % n === 0 || n % state.fps === 0)) ||
      intervals.find(n => n*dx >= 48) || length;
    const minor = [6,5,4,3,2,1].find(n => major%n===0 && major*dx/n >= 7) || 1;
    const step = major/minor;
    for (let f = step; f <= length; f += step) {
      if (f === 1 || f === length) continue;
      const px = Math.round(x(f)), big = f % major === 0;
      rect(big ? '#727885' : '#464a54',px, big ? 21 : 25,1,big ? 9 : 5);
      if (big) {
        rect('#ffffff0c',px,31,1,h-31);
        if (px-x(1) > 27 && x(length)-px > 34) {
          g.fillStyle = '#a2a9b5'; g.fillText(f,px,12);
        }
      }
    }
    for (const f of [1,length]) {
      g.fillStyle = '#a2a9b5'; g.fillText(f,x(f),12);
      rect('#727885',Math.round(x(f)),21,1,9);
    }
    for (let i=0;i+1<keys.length;i++) {
      const a=keys[i],b=keys[i+1],l=x(a.frame),r=x(b.frame),span=r-l;
      const cut=a.path==='cut',wait=hold(a,b),color=cut?'#ff8879':'#5dd7c9';
      if(cut){
        g.beginPath();g.moveTo(l,y);g.lineTo(r,y);g.strokeStyle=color;
        g.lineWidth=2;g.setLineDash([4,4]);g.stroke();g.setLineDash([]);
        if(span>25){
          const mid=(l+r)/2;
          g.beginPath();
          for(const d of [-2,2]){g.moveTo(mid+d-2,y+4);g.lineTo(mid+d+2,y-4);}
          g.stroke();
        }
      }else if(wait){
        const end=x(a.frame+wait);
        rect(color,l,y-1.5,end-l,3);rect(color,end-1,y-5,2,10);
      }
      if(h-y<28||span<42)continue;
      const parts=[a.name,wait&&!cut?'停 '+wait+' 帧':'',a.path?pathName(a):''].filter(Boolean);
      if(!parts.length)continue;
      let label=parts.join(' · ');
      if(g.measureText(label).width>span-10)label=cut?'切镜':wait?'停 '+wait+' 帧':parts[0];
      if(g.measureText(label).width<=span-10){
        g.fillStyle=wait||cut?color:'#b9bfca';g.fillText(label,(l+r)/2,y+21);
      }
    }
    const px = Math.round(x(frame));
    rect(amber,px,23,1,h-23);
    g.fillStyle = amber;
    g.beginPath(); g.moveTo(px-5,19); g.lineTo(px+6,19); g.lineTo(px+6,25);
    g.lineTo(px+.5,30); g.lineTo(px-5,25); g.closePath(); g.fill();
    const diamond = (f,active) => {
      const r = active ? 7 : 5.8, p = x(f);
      g.fillStyle = active ? '#ffdfaa' : amber;
      g.strokeStyle = '#29252a'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(p,y-r); g.lineTo(p+r,y); g.lineTo(p,y+r);
      g.lineTo(p-r,y); g.closePath(); g.fill(); g.stroke();
    };
    for (const k of keys) if (k.frame !== frame) diamond(k.frame,false);
    if (keys.some(k => k.frame === frame)) diamond(frame,true);
  }

  function graph() {
    const w = plot.clientWidth-22, h = plot.clientHeight-20;
    return { w,h, X: t => 11+t*w, Y: p => 10+(1-p)*h };
  }
  function drawPlot(seg) {
    const s = surface(plot);
    if (!s) return;
    const { g } = s, { w,h,X,Y } = graph();
    g.fillStyle = '#ffffff12';
    for (let i=0;i<=8;i++) g.fillRect(Math.round(X(i/8)),10,1,h+1);
    for (let i=0;i<=4;i++) g.fillRect(11,Math.round(Y(i/4)),w,1);
    if (!seg) {
      g.fillStyle = '#a2a9b5';
      g.fillText(state.keys.length ? '在另一帧记录机位' : '添加两个关键帧后调整',s.w/2,s.h/2);
      return;
    }
    const [a,b] = seg, c = a.curve || EASE, cut=a.path==='cut',wait=hold(a,b);
    function dot(x,y,r,fill,stroke) {
      g.beginPath(); g.arc(x,y,r,0,Math.PI*2);
      g.fillStyle=fill; g.fill(); g.strokeStyle=stroke; g.lineWidth=1.4; g.stroke();
    }
    if(!canEase(seg)){
      const color=cut?'#ff8879':amber;
      g.beginPath();g.moveTo(X(0),Y(0));g.lineTo(X(1),Y(0));g.lineTo(X(1),Y(1));
      g.lineWidth=2;g.strokeStyle=color;g.stroke();
      g.fillStyle=color;g.fillText(cut?'直接切镜':'仅 1 帧过渡',X(.5),Y(.56));
      const t=clamp((state.frame-a.frame)/(b.frame-a.frame),0,1);
      dot(X(t),Y(t===1?1:0),3.7,'#fff','#2b2d31');
      return;
    }
    if(wait){
      g.fillStyle='#5dd7c9';g.textAlign='left';g.fillText('先停 '+wait+' 帧',X(0)+3,Y(1)+8);g.textAlign='center';
    }
    g.beginPath();
    for (const i of [0,1]) {
      g.moveTo(X(i),Y(i)); g.lineTo(X(c[i*2]),Y(c[i*2+1]));
    }
    g.lineWidth=1.1; g.strokeStyle='#ad8754'; g.stroke();
    g.beginPath(); g.moveTo(X(0),Y(0));
    g.bezierCurveTo(X(c[0]),Y(c[1]),X(c[2]),Y(c[3]),X(1),Y(1));
    g.lineWidth=2; g.strokeStyle=amber; g.stroke();
    const t = (state.frame-a.frame-wait)/(b.frame-a.frame-wait);
    if (t>0 && t<1) {
      g.fillStyle='#ffffff44'; g.fillRect(Math.round(X(t)),10,1,h);
      dot(X(t),Y(Motion.ease(t,c)),3.7,'#fff','#2b2d31');
    }
    for (const i of [0,1]) dot(X(i),Y(i),2.4,amber,amber);
    for (const i of [0,2]) dot(X(c[i]),Y(c[i+1]),4.1,'#28282a',amber);
    if(wait&&t<=0&&state.frame>=a.frame)dot(X(0),Y(0),3.7,'#5dd7c9','#2b2d31');
  }
  function timelineSync() {
    const {frame,length,fps,keys,loop} = state, seg = segment();
    playIcon();
    const exact = keys.some(k => k.frame===frame);
    $('loop').classList.toggle('on',loop);
    $('loop').setAttribute('aria-pressed',String(loop));
    $('removeKey').disabled = !exact;
    const key = $('key');
    if (key.dataset.exact !== String(exact)) {
      key.dataset.exact = String(exact);
      key.classList.toggle('on',exact);
      key.innerHTML = icon('key') + (exact ? '更新机位' : '加关键帧');
    }
    $('frame').max = length;
    $('frame').value = frame;
    $('length').value = length;
    if (![...$('fps').options].some(o => +o.value===fps)) $('fps').add(new Option(fps+' fps',fps));
    $('fps').value = fps;
    $('seconds').textContent = (length/fps).toFixed(2) + ' 秒';
    const cut=seg?.[0].path==='cut';
    $('segment').textContent = seg ? (seg[0].frame+(cut?0:hold(...seg)))+'–'+seg[1].frame : '';
    $('ease').disabled = !canEase(seg);
    plot.title=!seg?'添加两个关键帧后调整':cut?'直接切镜，在后一机位所在帧切换画面':
      !canEase(seg)?'当前过渡只有一帧。拉开机位或减少停留帧后可调整曲线。':
      pathName(seg[0])+' · 横轴为运动时间，不计停留。纵轴为进度。拖动圆点调整缓动。';
    plot.setAttribute('aria-label',plot.title);
    if(!drag)plot.style.cursor=canEase(seg)?'crosshair':'default';
    const c = seg?.[0].curve || EASE;
    const index = c[0]===c[1] && c[2]===c[3] ? 1 :
      presets.findIndex(([,v]) => !v || v.every((n,i) => n===c[i]));
    $('ease').selectedIndex = index;
    drawRuler(seg); drawPlot(seg);
  }

  function hit(canvas,x,y) {
    if (canvas===ruler) {
      const l=lane();
      if (Math.abs(l.y-y)>11) return null;
      let best=10, k=null;
      for (const a of state.keys) {
        const d=Math.abs(l.x(a.frame)-x);
        if (d<best) { best=d; k=a; }
      }
      return k;
    }
    const seg=segment();
    if (!canEase(seg)) return null;
    const a=seg[0];
    const {X,Y}=graph(), c=a.curve || EASE;
    const dist=i=>Math.hypot(x-X(c[i]),y-Y(c[i+1]));
    const i=dist(0)<=dist(2)?0:2;
    return dist(i)<13 ? {a,i} : null;
  }
  function bindCanvas(canvas) {
    const point = e => {
      const r=canvas.getBoundingClientRect();
      return [e.clientX-r.left,e.clientY-r.top];
    };
    canvas.onpointerdown = e => {
      if (e.button!==0 || drag) return;
      const [x,y]=point(e), target=hit(canvas,x,y);
      if (canvas===plot && !target) return;
      stopPlay();
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,canvas,target,x,frame:target?.frame,dirty:false,
        holds:canvas===ruler&&target?state.keys.map(k=>k.hold):null};
      if (canvas===ruler) showFrame(target?.frame ?? lane().frame(x));
      canvas.style.cursor = target ? 'grabbing' : 'ew-resize';
    };
    canvas.onpointermove = e => {
      const [x,y]=point(e);
      if (!drag) {
        const over=hit(canvas,x,y);
        canvas.style.cursor=over ? 'grab' : (canvas===plot ? 'default':'ew-resize');
        if(canvas===ruler)ruler.title=over?[over.name,'第 '+over.frame+' 帧',
          over===state.keys.at(-1)?'结束机位':pathName(over),
          over.path!=='cut'&&over.hold?'停留 '+over.hold+' 帧':''].filter(Boolean).join(' · '):
          '点击跳帧，拖动菱形调整时间。青色表示停留，红色虚线表示切镜。';
        return;
      }
      if (drag.id!==e.pointerId || drag.canvas!==canvas) return;
      const {target}=drag;
      if (canvas===ruler) {
        const l=lane();
        if (!target) {
          const n=l.frame(x);
          if (n!==state.frame) showFrame(n);
          return;
        }
        const ks=state.keys, i=ks.indexOf(target);
        if (i<0) return;
        const n=clamp(drag.frame+Math.round((x-drag.x)/l.dx),
          (ks[i-1]?.frame ?? 0)+1, (ks[i+1]?.frame ?? state.length+1)-1);
        if (target.frame===n) return;
        if (!drag.dirty) checkpoint();
        drag.dirty=true;
        target.frame=n;
        // Shortening then lengthening an interval in the same drag should
        // restore its original hold instead of losing frames permanently.
        for(const j of [i-1,i])if(j>=0&&drag.holds[j]!=null)ks[j].hold=drag.holds[j];
        Cine.clipHolds(state);
        showFrame(n);
      } else {
        const {a,i}=target;
        if (!state.keys.includes(a)||!canEase(segment())||segment()[0]!==a) return;
        const {w,h}=graph();
        if (!drag.dirty) checkpoint();
        drag.dirty=true;
        a.curve=[...(a.curve || EASE)];
        a.curve[i]=clamp((x-11)/w,0,1);
        a.curve[i+1]=clamp(1-(y-10)/h,0,1);
        showFrame(state.frame);
      }
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if (!drag || drag.id!==e.pointerId || drag.canvas!==canvas) return;
      const {dirty}=drag; drag=null;
      canvas.style.cursor='crosshair';
      if (dirty) refresh();
      persist();
    };
  }

  function initTimeline() {
    for (const fps of [8,10,12,15,18,20,24,25,30,48,50,60]) $('fps').add(new Option(fps+' fps',fps));
    presets.forEach(([label],i)=>$('ease').add(new Option(label,i)));
    $('play').onclick=togglePlay;
    $('first').onclick=()=>seek(1);
    $('last').onclick=()=>seek(state.length);
    $('back').onclick=()=>seek(state.frame-1);
    $('next').onclick=()=>seek(state.frame+1);
    $('loop').onclick=()=>{ state.loop=!state.loop; timelineSync(); persist(); };
    $('fps').onchange=()=>{ checkpoint(); state.fps=+$('fps').value; refresh(); };
    for (const id of ['frame','length']) {
      const input=$(id);
      input.onfocus=stopPlay;
      input.onkeydown=e=>{
        if (e.key==='Escape') input.value=state[id];
        if (e.key==='Enter' || e.key==='Escape') input.blur();
      };
      input.onchange=()=>{
        const n=input.valueAsNumber;
        if (!Number.isFinite(n)) timelineSync();
        else if (id==='frame') seek(n);
        else resizeLength(n);
      };
    }
    $('key').onclick=()=>{
      const key=state.keys.find(k=>k.frame===state.frame);
      if (key && Object.keys(state.cam).every(k=>state.cam[k]===key.cam[k])) {
        stopPlay();
        msg('第 ' + state.frame + ' 帧已记录。调整相机时，机位会自动更新。');
        return;
      }
      checkpoint(); setKey(); refresh();
      msg('已记录第 ' + state.frame + ' 帧的机位。');
    };
    $('removeKey').onclick=()=>{
      const i=state.keys.findIndex(k=>k.frame===state.frame);
      if (i===-1) return;
      checkpoint(); state.keys.splice(i,1); Cine.clipHolds(state); resample(); refresh();
    };
    $('ease').onmousedown=stopPlay;
    $('ease').onchange=()=>{
      const seg=segment(), c=presets[$('ease').selectedIndex][1];
      if (!canEase(seg)) return;
      if (!c) { msg('拖动曲线上的两个圆点，调整镜头的快慢。'); return; }
      checkpoint();
      seg[0].curve=[...c];
      resample(); refresh();
    };
    bindCanvas(ruler); bindCanvas(plot);
  }
  return { timelineSync, stopPlay, togglePlay, seek, setKey, initTimeline };
})();
