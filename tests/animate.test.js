// Run with node --test tests/animate.test.js. XML assertions use Python's stdlib.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/animate.js'),'utf8');
const {files}=new Function(source+'\nreturn AnimateXFL;')();
function fixture(){
  return {width:1280,height:720,start:7,end:9,fps:15,layers:[
    {name:'高墙 & "窗户" <立面> 🎬',files:[7,8,9].map(i=>'LIBRARY/01_front/wall_000'+i+'.png')},
    {name:'角色绘画',files:[]},
    {name:"背景'楼群",files:[7,8,9].map(i=>'LIBRARY/02_back/b_000'+i+'.png')}
  ]};
}

test('XFL project has relative references, preserved layer stack and a full-length drawing layer',()=>{
  const entries=files(fixture());
  assert.deepEqual(entries.map(e=>e.name),['Shot.xfl','DOMDocument.xml']);
  assert.equal(entries[0].data(),'PROXY-CS5');
  execFileSync('python3',['-c',`
import xml.etree.ElementTree as ET,sys
doc=ET.fromstring(sys.stdin.buffer.read())
ns='{http://ns.adobe.com/xfl/2008/}'
assert doc.tag==ns+'DOMDocument'
for node in doc.iter():node.tag=node.tag.removeprefix(ns)
assert [doc.get(k) for k in ['width','height','frameRate']]==['1280','720','15']
folders=doc.findall('./folders/DOMFolderItem')
items=doc.findall('./media/DOMBitmapItem')
assert [f.get('name') for f in folders]==['01_front','02_back']
assert len(items)==6 and len({f.get('itemID') for f in items+folders})==8
names=[e.get('name') for e in items]
for f in items:
  assert f.get('name')==f.get('href')
  assert f.get('frameRight')=='25600' and f.get('frameBottom')=='14400'
  assert 'sourceExternalFilepath' not in f.attrib and 'bitmapDataHRef' not in f.attrib
layers=doc.findall('.//DOMLayer')
assert [e.get('name') for e in layers]==['高墙 & "窗户" <立面> 🎬','角色绘画',"背景'楼群"]
assert layers[1].get('current')==layers[1].get('isSelected')=='true'
assert layers[1].get('locked')!='true'
drawing=layers[1].findall('./frames/DOMFrame')
assert len(drawing)==1 and drawing[0].get('duration')=='3' and not list(drawing[0].find('elements'))
for i,layer in enumerate([layers[0],layers[2]]):
  assert layer.get('locked')=='true'
  frames=layer.findall('./frames/DOMFrame')
  assert [f.get('index') for f in frames]==['0','1','2']
  assert [f.find('./elements/DOMBitmapInstance').get('libraryItemName') for f in frames]==names[3*i:3*i+3]
`],{input:entries[1].data()});
});
test('Hostile and duplicate labels remain ordinary distinct XML text',()=>{
  const S=fixture();
  S.layers[2].name=S.layers[0].name='a\x01\ud800\ufffe" /><foreign/>';
  const xml=files(S)[1].data();
  assert.ok(!xml.includes('<foreign'));
  assert.ok(xml.includes('a   &quot; /&gt;&lt;foreign/&gt; (2)'));
  assert.ok(!/[\x01\ud800\ufffe]/.test(xml));
});
test('Reject mismatched duration, duplicate paths and non-library paths',()=>{
  const S=fixture();
  for(const path of ['LIBRARY/../escape.png','../unsafe.png','LIBRARY/01_front/wall_0008.png','LIBRARY/file.svg']){
    S.layers[0].files[0]=path; assert.throws(()=>files(S),/文件名/);
  }
  S.layers[0].files.pop();
  assert.throws(()=>files(S),/帧数/);
});
