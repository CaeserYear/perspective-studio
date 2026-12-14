function keyActions(e){
 if($('dialog').open||$('director').open||e.isComposing)return;
 const editing=e.target.matches('input:not([type="range"]):not([type="checkbox"]),textarea,[contenteditable="true"]');
 if(editing||e.target.tagName==='SELECT'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.key))return;
 const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
 if(mod){
   const action={s:saveProject,z:()=>historyMove(e.shiftKey),d:duplicateObject,o:()=>$('file').click(),y:()=>historyMove(true)}[k];
   if(action){e.preventDefault();action();}return;
 }
 if(k==='escape'){
   if(focus)toggleFocus();
   else if(anchor||pin){clearGesture();refresh();}
   else{useTool('select');selectObject(-1);}
   return;
 }
 if(k==='f'){e.preventDefault();toggleFocus();return;}
 if(k===' '){e.preventDefault();if(!e.repeat)togglePlay();return;}
 if(k==='arrowleft'||k==='arrowright'){e.preventDefault();seek(state.frame+(k==='arrowleft'?-1:1)*(e.shiftKey?10:1));return;}
 if(focus||drag)return;
 const t=Object.keys(toolInfo).find(t=>toolInfo[t][1].toLowerCase()===k);
 if(t){e.preventDefault();useTool(t);return;}
 const action={c:()=>Director.show(),g:()=>$('guides').click(),k:()=>$('key').click(),delete:deleteObject,backspace:deleteObject,'?':showHelp}[k];
 if(action){e.preventDefault();action();}
}
function start(){
 let restored=false;
 try{const local=localStorage.getItem(storageKey);if(local){state=readProject(JSON.parse(local));restored=true;}}
 catch{}
 if(!restored)state=initial('streetArt');
 initUI();initStage();initTimeline();initFiles();refresh();
 new ResizeObserver(()=>{draw();timelineSync();}).observe($('workspace'));
 window.addEventListener('resize',()=>{draw();timelineSync();});
 window.addEventListener('keydown',keyActions);
 window.addEventListener('pagehide',storeLocal);
}
start();
