function shotLayout(S){
 const btn=(id,i,text,title,cls='')=>`<button id="dc${id}" class="${cls}" aria-label="${title}" title="${title}">${i?icon(i,16):''}${text}</button>`;
 const opt=rows=>optionList(Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v[0]])));
 const num=(id,aria,v,step=1,min=1,max=3600)=>`<input type="number" id="dc${id}" aria-label="${aria}" title="${aria}" step="${step}" min="${min}" max="${max}" value="${v}">`;
 const triplet=(what,label)=>`<div class="dcXYZ"><b>${label}</b>${['X','Y','Z'].map(a=>`<label>${a}${num(what+a,label+a,0,.05,a==='Y'?-100:-500,500)}</label>`).join('')}</div>`;
 const options=(arr,fn)=>arr.map((item,i)=>`<option value="${i}">${escapeHtml(fn(item,i))}</option>`).join('');
 const objects=S.objects.map((o,i)=>o.visible===false?'':`<option value="m${i}">${escapeHtml(o.name||kinds[o.k][0]+' '+(i+1))}</option>`).join('');
 return `<div class="dcHead row">
   <span class="dcBrand">${icon('camera',21)}镜头台</span><span class="divider"></span><span class="dcProject">${escapeHtml(S.name)}</span><span class="muted dcDims">${S.res.join(' × ')}　${S.fps} fps</span>
   <span class="fill"></span><span id="dcDraft">试拍模式</span>
   ${btn('Restart','','从这里重拍','以当前取景作为第一帧，清除试拍里的其他机位，可撤销','ctrl')}
   ${btn('Undo','undo','','撤销 ⌘ Z')}${btn('Redo','redo','','重做 ⇧ ⌘ Z')}${btn('Help','help','','镜头操作说明 ?')}<span class="divider"></span>
   ${btn('Exit','','返回','放弃本次试拍并返回')}${btn('Export','export','应用并导出','应用当前镜头并打开导出设置','ctrl')}${btn('Apply','','应用镜头','把镜头应用到当前工程','primary')}
 </div>
 <div class="dcPanels">
  <section class="dcFinder">
   <div class="row dcTools">
    <div class="segments" id="dcGestures">
      <button class="on" data-gesture="look" title="拖画面，原地转动镜头">转头</button><button data-gesture="pan" title="平移相机，或按住 Shift 拖动">平移</button><button data-gesture="orbit" title="以目标为中心旋转，或右键拖动">环绕</button>
      <button data-gesture="point" title="点选画面中的位置，令它成为镜头中心">${icon('point',14)}对准</button><button data-gesture="box" title="拖框将这部分放大到取景框">框取</button><button data-gesture="stand" title="点画面中的地面，保留视高移动机位">点站位</button>
    </div>
    <div class="fill"></div>
    <select id="dcGuides" aria-label="构图辅助"><option value="clean">净画面</option><option value="thirds">三分线</option><option value="safe">安全框</option><option value="cross">十字线</option><option value="persp">透视线</option></select>
    ${btn('Compare','','按住对比','按住查看修改前同一帧的构图') }
    ${btn('Big','expand','','大画面预览 F')}
   </div>
   <div class="dcStage" id="dcView">
    <div id="dcFrameBox"><canvas id="dcCanvas" tabindex="0" aria-label="镜头实时取景"></canvas><canvas id="dcOverlay"></canvas></div>
    <span id="dcFlash" role="status" hidden></span><span class="dcBadge" id="dcBadge" hidden></span>
    ${btn('Small','collapse','退出大画面','退出大画面 F / Esc','ctrl')}
   </div>
   <div class="row dcInfo"><span id="dcHint" class="fill"></span><span id="dcLens"></span></div>
  </section>
  <section class="dcControl">
   <div class="row dcMapBar">
     <div class="segments"><button id="dcTop" class="on">俯视</button><button id="dcSide">侧视</button></div>
     <div class="fill"></div>
     ${btn('ZoomOut','','−','缩小地图')}${btn('ZoomIn','','＋','放大地图')}${btn('Fit','point','','显示整条运镜路径')}${btn('MapLarge','expand','','扩大机位图')}
   </div>
   <div class="dcMapArea"><canvas id="dcMap" aria-label="拖动相机和目标的位置"></canvas></div>
   <div class="row dcMapActions">
     <button data-map="eye" title="在图上点一下放置相机"><i></i>放相机</button><button data-map="target" title="在图上点一下设置注视目标"><i></i>放目标</button><small class="fill" id="dcMapHint">拖动两点调整机位</small>
   </div>
   <div class="dcTabs row"><button data-dctab="pose" class="on">机位</button><button data-dctab="auto">自动运镜</button><button data-dctab="timing">节奏与转场</button></div>
   <div class="dcSettings">
    <div id="dcPose" class="dcPane">
      <div class="row"><span class="dcKeyNo" id="dcKeyNo"></span><input type="text" id="dcName" class="fill" placeholder="给机位起名" maxlength="32" aria-label="机位名称">${btn('Level','','摆正','保持机位，镜头恢复水平','ctrl')}</div>
      ${triplet('Eye','相机')}${triplet('Aim','目标')}
      <div class="row">
        <select id="dcSubject" class="fill" aria-label="物件或参考点"><option value="">选物件或参考点</option>
        ${S.points?.length?'<optgroup label="参考点">'+options(S.points,t=>'◇ '+t.name)+'</optgroup>':''}
        <optgroup label="场景物件">${objects}</optgroup></select>
        ${btn('Aim','point','对准','保持机位，对准选定主体','ctrl')}${btn('FrameSubject','','取全景','尽量让物件完整入画，必要时后移相机','ctrl')}
      </div>
      <div class="row dcHeight"><small>视高</small><button data-eyeheight=".35">低机位</button><button data-eyeheight="1.6">平视</button><button data-eyeheight="3">高机位</button><label class="check"><input id="dcKeepAim" type="checkbox" checked>看向目标</label></div>
      <label class="dcSlider">视角<input type="range" id="dcFovBar" min="20" max="115" step=".5">${num('Fov','水平视角',60,.5,20,115)}°</label>
      <div class="dcNote">拖动机位或修改参数，会在试拍时间轴记录当前帧。W A S D 移动，Q 降低，E 升高。</div>
    </div>
    <div id="dcAuto" class="dcPane" hidden>
     <div class="dcRecipes">${Object.entries(Cine.moves).map(([id,[name]])=>`<button class="ctrl ${id==='push'?'on':''}" data-recipe="${id}">${name}</button>`).join('')}</div>
     <div class="row dcMotionNumbers"><label class="unit">幅度${num('Amount','移动距离或角度',1.5,.1,-500,500)}<span id="dcUnit">m</span></label><label class="unit">时长${num('Seconds','运镜时长（秒）',1,.25,.01,3600)}秒</label></div>
     <div class="row"><select id="dcAutoEase" aria-label="自动运镜缓动" class="fill">${opt(Object.fromEntries(Object.entries(Cine.eases).filter(([k])=>k!=='custom')))}</select><select id="dcInsertMode" class="fill" aria-label="插入方式"><option value="insert">后续机位顺延</option><option value="replace">改写下一机位</option></select></div>
     <div class="dcNote" id="dcMoveHint"></div>
     <div class="row">${btn('Try','play','试播','只试播这一步，不写入时间轴','ctrl fill')}${btn('Make','','加入运镜','从当前帧开始添加一段运镜','tint fill')}</div>
    </div>
    <div id="dcTiming" class="dcPane" hidden>
     <div id="dcNoSegment" class="dcNote">至少需要两个机位。先记录起点，再点「追加机位」设置终点，也可以用自动运镜生成一段。</div>
     <div id="dcTimingBody" class="dcPane">
      <div class="row"><b id="dcSpan"></b><div class="fill"></div><select id="dcPath" aria-label="空间路径">${optionList(Cine.paths,'line')}</select></div>
      <div class="row dcTimingValues"><label class="unit">间隔${num('Gap','间隔帧数',24)}帧</label><label class="unit">${num('Duration','间隔秒数',1,.1,.001,3600)}秒</label><label class="unit">先停${num('Hold','额外静止帧',0,1,0)}帧</label></div>
      <div class="row"><select id="dcEase" aria-label="运动节奏" class="fill">${opt(Cine.eases)}</select>${btn('SegmentPlay','play','播放这段','本段从头试播','ctrl')}${btn('Flow','','全程平滑','把非切镜、非定镜的相连区间设为平滑路径和匀速进度','tint')}</div>
      <canvas id="dcCurve" aria-label="拖动手柄修改速度曲线"></canvas><small id="dcCurveHint" class="dcNote"></small>
     </div>
    </div>
   </div>
  </section>
 </div>
 <section class="dcBottom">
   <div class="row dcTransport">
    ${btn('First','first','','回到开头') }${btn('Prev','back','','上个机位 [') }${btn('Play','play','','播放或暂停 空格') }${btn('Next','next','','下个机位 ]') }${btn('Last','last','','跳到结尾') }
    ${num('Frame','当前帧',S.frame)}<small>/ <span id="dcLength"></span> 帧</small>${btn('Trim','','收尾','把片尾对齐最后一个机位，去掉末尾多余的静止帧')}
    <div class="fill" id="dcScrub"><canvas id="dcRuler" aria-label="拖动预览，拖菱形改机位时间"></canvas></div>
    <select id="dcSpeed" aria-label="试看倍率"><option value=".25">¼ 倍</option><option value=".5">½ 倍</option><option value="1" selected>1 倍</option><option value="2">2 倍</option></select>
    <select id="dcRange" aria-label="播放范围"><option value="whole">全片</option><option value="part">本段</option></select>
    ${btn('Loop','loop','','循环播放') }<div class="divider"></div>${btn('Record','key','记录机位','记录当前构图 K','tint')}${btn('Delete','trash','','删除当前机位','ctrl')}
   </div>
   <div id="dcStrip"></div>
 </section>
 <div id="dcVeil" hidden><div class="dcPopup"><h2 id="dcPopupTitle"></h2><div id="dcPopupBody"></div><div class="row"><div class="fill"></div>${btn('Discard','','放弃修改','关闭且不应用','ctrl')}${btn('Resume','','继续编辑','返回镜头台','primary')}</div></div></div>`;
}
