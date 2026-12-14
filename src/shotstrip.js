// A filmstrip is a view of the sorted camera keys. The editor owns all edits.
const ShotStrip=(()=>{
  const paths={legacy:'环绕',line:'直线',aim:'对准',smooth:'平滑',cut:'切镜',dolly:'推拉变焦'};
  const button=(cls,title,content)=>'<button type="button" class="'+cls+'" title="'+title+'" aria-label="'+title+'">'+content+'</button>';
  const addIcon='<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.65"><path d="M10 3v14M3 10h14"/></svg>';
  const arrow='<svg viewBox="0 0 12 18" width="11" height="16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"><path d="m3 3 6 6-6 6"/></svg>';
  const activeIndex=(keys,t)=>{
    let l=0,r=keys.length;
    while(l<r){const m=(l+r)>>1;if(keys[m].frame>t)r=m;else l=m+1;}
    return Math.max(0,l-1);
  };
  function create(container,hooks){
    const root=container,events=new AbortController();
    const on=(el,key,fn,settings={})=>el.addEventListener(key,fn,{...settings,signal:events.signal});
    root.classList.add('shotStrip');
    root.innerHTML='<div class="ss-view" role="region" aria-label="机位与运镜段"><div class="ss-track">'+
      button('ss-add','在末尾追加机位',addIcon+'追加机位')+'</div></div>'+
      button('ss-nav ss-prev','向左滚动机位',arrow)+button('ss-nav ss-next','向右滚动机位',arrow)+
      '<div class="ss-empty" hidden><span>还没有机位</span>'+button('ss-record','记录第一个机位',addIcon+'记录第一个机位')+'</div>'+
      '<span class="ss-drag-note" hidden></span>';
    const get=cls=>root.querySelector('.ss-'+cls);
    const view=get('view'),track=get('track'),append=get('add'),prev=get('prev'),next=get('next');
    const empty=get('empty'),note=get('drag-note');
    const slots=new Map();
    let S=null,keys=[],active=-1,dead=false,job=0,panJob=0,gesture=null,ignoreClick=false;
    let scene='',revision=0,step=0,card=0,between=0,inset=0,total=0,thumbW=0,thumbH=0;
    let previousFrame=-1,previousCount=-1,deferredReveal=false;

    // Keep only the visible nodes and a one-card margin. No new DOM or
    // canvas work for a playback tick inside an already drawn interval.
    function makeSlot(index){
      const node=document.createElement('div');
      node.className='ss-cell';node.dataset.idx=index;
      node.innerHTML='<button type="button" class="ss-card"><span class="ss-mat"><canvas aria-hidden="true"></canvas></span>'+
        '<span class="ss-footer"><span class="ss-no"></span><span class="ss-name"></span></span></button>'+
        '<button type="button" class="ss-link"><span class="ss-mode"></span><span class="ss-arrow"></span><span class="ss-duration"></span></button>';
      const el=c=>node.querySelector('.ss-'+c);
      const slot={node,card:el('card'),no:el('no'),name:el('name'),link:el('link'),mode:el('mode'),
        time:el('duration'),canvas:node.querySelector('canvas'),pending:false,tag:'',caption:''};
      // Keep keyboard focus order equal to screen order after scrolling back.
      let following=Infinity;
      for(const j of slots.keys())if(j>index&&j<following)following=j;
      track.insertBefore(node,slots.get(following)?.node||append);
      slots.set(index,slot);return slot;
    }
    function render(){
      job=0;if(dead||!S||!view.clientWidth)return;
      const start=performance.now();
      const work=Array.from(slots.entries()).filter(([,s])=>s.pending)
        .sort(([a],[b])=>Math.abs(active-a)-Math.abs(active-b));
      for(const [i,s] of work){
        const key=keys[i];
        if(!key)continue;
        const c=s.canvas;
        c.width=thumbW;c.height=thumbH;
        const ctx=c.getContext('2d');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
        const B=basis(key.cam,c.width,c.height);
        Renderer.paint(ctx,B,S.objects,{style:S.view?.style==='color'?'color':'ink',width:Math.max(5.4,S.view?.width||2),selected:-1});
        s.pending=false;
        if(performance.now()-start>=7)break;
      }
      if(work.some(([,s])=>s.pending))job=requestAnimationFrame(render);
    }
    function syncSlot(i,left){
      const s=slots.get(i)||makeSlot(i);
      const k=keys[i],to=keys[i+1],hot=i===active;
      if(s.left!==left){s.left=left;s.node.style.left=left+'px';}
      const tag=revision+':'+JSON.stringify(k.cam);
      if(tag!==s.tag){s.tag=tag;s.pending=true;}
      const caption=JSON.stringify([k.frame,k.name,k.path,k.hold,to?.frame,S.fps]);
      if(s.caption!==caption){
        s.caption=caption;
        const n=String(i+1).padStart(2,'0'),name=String(k.name||'').trim()||'机位 '+n;
        s.name.textContent=name;s.no.textContent='F'+String(k.frame).padStart(3,'0');
        s.node.dataset.frame=k.frame;
        const label=name+' · 第 '+k.frame+' 帧';
        s.card.title=label+'\n点击跳转，拖到另一个机位可交换画面';
        s.card.setAttribute('aria-label',label);
        s.link.hidden=!to;
        if(to){
          const fps=Math.max(1,S.fps||24),length=to.frame-k.frame;
          const mode=Object.hasOwn(paths,k.path)?paths[k.path]:paths.legacy;
          const sec=(length/fps).toFixed(2).replace(/0$/,'');
          const hold=Math.min(length,Math.max(0,Math.round(Number(k.hold)||0)));
          s.mode.textContent=mode;s.time.textContent=sec+' s';
          s.link.title='第 '+k.frame+' → '+to.frame+' 帧 · '+mode+' · '+length+' 帧'+(hold?' · 起始停留 '+hold+' 帧':'')+'\n点击编辑这段运镜';
          s.link.setAttribute('aria-label',s.link.title);
          s.link.classList.toggle('ss-cut',mode==='切镜');
        }
      }
      if(hot!==s.hot){
        s.hot=hot;s.node.classList.toggle('ss-current',hot);
        if(hot)s.card.setAttribute('aria-current','true');else s.card.removeAttribute('aria-current');
      }
      if(hot&&to){
        const t=Math.max(0,Math.min(1,(S.frame-k.frame)/(to.frame-k.frame)));
        s.link.style.setProperty('--ss-progress',(100*t).toFixed(1)+'%');
      }
      if(s.pending&&!job)job=requestAnimationFrame(render);
    }
    function visible(){
      if(dead||!S||!keys.length||!step||!view.clientWidth)return;
      const x=view.scrollLeft,w=view.clientWidth;
      const a=Math.max(0,Math.floor((x-inset)/step)-1);
      const b=Math.min(keys.length-1,Math.floor((x+w-inset)/step)+1);
      for(const [i,s] of slots)if(i<a||i>b){s.node.remove();slots.delete(i);}
      for(let i=a;i<=b;i++)syncSlot(i,inset+i*step);
      prev.hidden=x<=1;next.hidden=total<=x+w+1;
    }
    function reveal(i){
      const x=inset+i*step,left=view.scrollLeft;
      if(x<left+inset-1)view.scrollLeft=Math.max(0,x-inset);
      else if(x+card>left+view.clientWidth-inset+1)
        view.scrollLeft=Math.min(total-view.clientWidth,x+card+inset-view.clientWidth);
    }
    function layout(follow){
      if(dead||!S)return;
      const n=keys.length,w=view.clientWidth,h=root.clientHeight;
      empty.hidden=n>0;track.hidden=!n;
      if(!n){
        prev.hidden=next.hidden=true;
        for(const s of slots.values())s.node.remove();
        slots.clear();return;
      }
      if(!w||!h){deferredReveal=deferredReveal||follow;return;}
      const oldStep=step;
      card=Math.round(Math.min(171,Math.max(101,(h-37)*16/9+4)));
      between=h<98?66:83;step=card+between;
      const tail=h<98?98:113,body=(n-1)*step+card+15+tail;
      inset=body+24>w?28:12;total=body+inset*2;
      if(oldStep!==step||track.style.width!==total+'px'){
        root.style.setProperty('--ss-card',card+'px');
        root.style.setProperty('--ss-link',between+'px');
        root.classList.toggle('ss-compact',h<98);
        track.style.width=total+'px';append.style.left=(body+inset-tail)+'px';
        append.style.width=tail+'px';
        if(oldStep&&oldStep!==step)view.scrollLeft*=step/oldStep;
      }
      if((follow||deferredReveal)&&!gesture)reveal(active);
      deferredReveal=false;
      visible();
    }
    function draw(state){
      if(dead)return;
      S=state;keys=state.keys||[];
      const [w,h]=S.res||[1920,1080];
      const id=JSON.stringify([w,h,S.view?.style,S.view?.width,S.objects]);
      if(id!==scene){
        scene=id;revision++;
        const scale=Math.min(352/w,216/h);
        thumbW=Math.max(1,Math.round(w*scale));thumbH=Math.max(1,Math.round(h*scale));
      }
      const current=keys.length?activeIndex(keys,S.frame):-1;
      const follow=previousCount<0||previousCount!==keys.length||current!==active&&previousFrame!==S.frame;
      previousCount=keys.length;previousFrame=S.frame;active=current;
      layout(follow);
    }
    function scrollByPage(sign){
      const count=Math.max(1,Math.floor((view.clientWidth-2*inset)/step)-1);
      view.scrollLeft+=sign*count*step;visible();
    }
    on(view,'scroll',visible,{passive:true});
    on(view,'wheel',e=>{
      if(e.ctrlKey||e.metaKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||total<=view.clientWidth||!keys.length)return;
      e.preventDefault();view.scrollLeft+=e.deltaY*(e.deltaMode===1?19:e.deltaMode===2?view.clientWidth:1);
    },{passive:false});
    on(root,'click',e=>{
      if(ignoreClick&&e.detail!==0){e.preventDefault();return;}
      const b=e.target.closest('button');
      if(!b)return;
      if(b===append)hooks.append();
      else if(b===prev||b===next)scrollByPage(b===prev?-1:1);
      else if(b.classList.contains('ss-record'))hooks.record();
      else{
        const f=Number(b.closest('.ss-cell')?.dataset.frame);
        if(Number.isFinite(f))(b.classList.contains('ss-card')?hooks.seek:hooks.segment)(f);
      }
    });
    on(root,'keydown',e=>{
      const cell=e.target.closest('.ss-cell');
      if(!cell||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      const i=Number(cell.dataset.idx),n=keys.length;
      const index=e.key==='Home'?0:e.key==='End'?n-1:Math.max(0,Math.min(n-1,i+(e.key==='ArrowLeft'?-1:1)));
      reveal(index);visible();slots.get(index)?.card.focus({preventScroll:true});
    });
    on(window,'keydown',e=>{
      if(e.key==='Escape'&&gesture){e.preventDefault();e.stopPropagation();finish(false);}
    },{capture:true});

    // The source frame is stable even when the source tile scrolls out of view.
    // A drop must land on another picture, never a connecting segment or gap.
    function updateDrag(){
      const g=gesture;
      if(!g?.dragging)return;
      const rect=root.getBoundingClientRect();
      const target=document.elementFromPoint(g.x,g.y)?.closest('.ss-card');
      const cell=target&&root.contains(target)?target.closest('.ss-cell'):null;
      const to=Number(cell?.dataset.frame);
      g.to=Number.isFinite(to)&&to!==g.from?to:null;
      for(const s of slots.values()){
        const f=Number(s.node.dataset.frame);
        s.card.classList.toggle('ss-source',f===g.from);
        s.card.classList.toggle('ss-target',f===g.to);
      }
      note.textContent=g.to?'交换 F'+g.from+' ⇄ F'+g.to:'拖到另一张机位卡片';
      note.style.left=Math.min(Math.max(5,g.x-rect.left-63),rect.width-155)+'px';
      note.style.top=Math.max(3,Math.min(rect.height-26,g.y-rect.top+12))+'px';
      const near=g.x-rect.left,far=rect.right-g.x;
      if(g.y>=rect.top&&g.y<=rect.bottom&&near>=0&&far>=0&&(near<34||far<34)&&!panJob){
        const inc=near<34?-10:10;
        if(inc<0?view.scrollLeft>0:view.scrollLeft+view.clientWidth<total-1){
          panJob=requestAnimationFrame(()=>{
            panJob=0;if(!gesture?.dragging)return;
            view.scrollLeft+=inc;visible();updateDrag();
          });
        }
      }
    }
    function finish(drop){
      const g=gesture;if(!g)return;
      gesture=null;cancelAnimationFrame(panJob);panJob=0;
      if(view.hasPointerCapture(g.id))view.releasePointerCapture(g.id);
      root.classList.remove('ss-dragging');note.hidden=true;
      for(const s of slots.values())s.card.classList.remove('ss-target','ss-source');
      if(drop&&g.dragging&&g.to!=null&&keys.some(k=>k.frame===g.from)&&keys.some(k=>k.frame===g.to))hooks.swap(g.from,g.to);
    }
    on(root,'pointerdown',e=>{
      if(gesture||e.button!==0||!e.isPrimary)return;
      ignoreClick=false;
      const card=e.target.closest('.ss-card');
      if(!card||keys.length<2||!hooks.swap||e.pointerType==='touch')return;
      gesture={id:e.pointerId,x0:e.clientX,y0:e.clientY,from:Number(card.parentElement.dataset.frame)};
    });
    on(window,'pointermove',e=>{
      const g=gesture;if(!g||e.pointerId!==g.id)return;
      g.x=e.clientX;g.y=e.clientY;
      if(!g.dragging){
        if(Math.hypot(g.x-g.x0,g.y-g.y0)<7)return;
        g.dragging=true;ignoreClick=true;root.classList.add('ss-dragging');note.hidden=false;
        view.setPointerCapture(g.id);
      }
      updateDrag();
    });
    on(window,'pointerup',e=>{
      if(!gesture||e.pointerId!==gesture.id)return;
      gesture.x=e.clientX;gesture.y=e.clientY;updateDrag();finish(true);
    });
    on(window,'pointercancel',()=>finish(false));on(window,'blur',()=>finish(false));
    const resize=new ResizeObserver(()=>layout(false));resize.observe(root);
    function destroy(){
      dead=true;finish(false);events.abort();resize.disconnect();cancelAnimationFrame(job);
      slots.clear();root.replaceChildren();root.classList.remove('shotStrip','ss-compact','ss-dragging');
      for(const p of ['--ss-card','--ss-link'])root.style.removeProperty(p);
      keys=[];S=null;
    }
    return {draw,destroy};
  }
  return {create};
})();
