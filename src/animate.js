// Uncompressed Animate project. The library paths are the PNG sequence paths:
// all XML paths are relative, so moving the extracted folder keeps the scene intact.
const AnimateXFL=(()=>{
  const clean=s=>String(s).replace(/[\x00-\x1f\uD800-\uDFFF\uFFFE\uFFFF]/gu,' ');
  const xml=s=>clean(s)
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&apos;');
  const colors=['#FF6600','#3399FF','#00A882','#CC6600','#7777CC'];
  const item=i=>'6b100000-'+i.toString(16).padStart(8,'0');
  function files({width,height,fps,start,end,layers}){
    const duration=end-start+1,folders=new Set(),media=[],tracks=[],used=new Set(),names=new Set();
    if(![width,height,start,end].every(Number.isSafeInteger)||!Number.isFinite(fps)||!(width>0&&height>0&&fps>0&&duration>0)||!layers.length)
      throw Error('Animate 工程尺寸、帧率或帧数无效。');
    let selected=false,id=0;
    for(const [i,L] of layers.entries()){
      const blank=!L.files.length;
      if(!blank&&L.files.length!==duration)throw Error('图层帧数与镜头长度不符。');
      const isCurrent=blank&&!selected;
      if(isCurrent)selected=true;
      const frames=[];
      if(blank)frames.push('<DOMFrame index="0" duration="'+duration+'" keyMode="9728"><elements/></DOMFrame>');
      for(const [j,path] of L.files.entries()){
        if(typeof path!=='string'||clean(path)!==path||!/^LIBRARY\/(?:[^/\\]+\/)*[^/\\]+\.png$/i.test(path)||path.split('/').some(part=>part==='..'||part==='.')||used.has(path.toLowerCase()))
          throw Error('Animate 位图文件名无效或重复。');
        used.add(path.toLowerCase());
        const ref=path.slice(8),name=xml(ref),parts=ref.split('/');
        for(let k=1;k<parts.length;k++)folders.add(parts.slice(0,k).join('/'));
        media.push('<DOMBitmapItem name="'+name+'" itemID="'+item(++id)+'" href="'+name+'"'+
          ' allowSmoothing="true" originalCompressionType="lossless" compressionType="lossless" frameRight="'+(width*20)+'" frameBottom="'+(height*20)+'"/>');
        frames.push('<DOMFrame index="'+j+'" keyMode="9728"><elements><DOMBitmapInstance libraryItemName="'+name+'"/></elements></DOMFrame>');
      }
      const base=clean(L.name??'').trim()||(blank?'绘画':'图层 '+(i+1));
      let label=base,suffix=1;
      while(names.has(label))label=base+' ('+(++suffix)+')';
      names.add(label);
      const state=blank?(isCurrent?' current="true" isSelected="true"':''):' locked="true"';
      tracks.push('<DOMLayer name="'+xml(label)+'" color="'+(blank?'#9933CC':colors[i%colors.length])+'"'+state+'><frames>\n'+frames.join('\n')+'\n</frames></DOMLayer>');
    }
    const folderXml=[...folders].map(name=>'<DOMFolderItem name="'+xml(name)+'" itemID="'+item(++id)+'"/>').join('\n');
    const doc='<DOMDocument xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns="http://ns.adobe.com/xfl/2008/" width="'+width+
      '" height="'+height+'" frameRate="'+fps+'" currentTimeline="1" xflVersion="23.0" nextSceneIdentifier="2" filetypeGUID="DD0DDBBF-5BEF-45B2-9F24-A3048D2A676F">\n'+
      (folderXml?'<folders>'+folderXml+'</folders>\n':'')+'<media>\n'+media.join('\n')+
      '\n</media>\n<timelines><DOMTimeline name="场景 1" layerDepthEnabled="true"><layers>\n'+tracks.join('\n')+
      '\n</layers></DOMTimeline></timelines>\n<scripts/><publishHistory/></DOMDocument>';
    return [
      {name:'Shot.xfl',data:()=>'PROXY-CS5'},
      {name:'DOMDocument.xml',data:()=>doc}
    ];
  }
  return {files};
})();
