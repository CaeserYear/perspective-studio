// node --test tests/library.test.js
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('original.html');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const src=['const R=Math.PI/180;',part('const add=','let state,active'),part('const cameraFields=','function inputFields'),
  part('function basis','function tinted'),part('function transform(','const faceIndices'),
  read('src/models.js'),'const legacy=new Set(Object.keys(kinds));',
  ...['library','terrain','renderer','motion','position'].map(n=>read('src/'+n+'.js')),
  'const EASE=[.34,0,.66,1];',read('src/project.js'),
  'return {Library,Terrain,legacy,kinds,obj,scenes,initial,readProject,Motion,basis,dot,cross,sub};'].join('\n');
const {Library,Terrain,legacy,kinds,obj,scenes,initial,readProject,Motion,basis,dot,cross,sub}=new Function(src)();
const members=Object.values(Library.groups).flat();
test('Every non-terrain item belongs to exactly one category',()=>{
  assert.equal(new Set(members).size,members.length);
  const ground=new Set(['slab','road','mountain',...Terrain.kinds]);
  assert.deepEqual([...members].sort(),Object.keys(kinds).filter(k=>!ground.has(k)).sort());
  assert.ok(Object.keys(Library.templates).length>=10);
});
test('All library parts generate valid geometry and leave existing models alone',()=>{
  for(const k of members){
    let shapeCount=0;
    const point=p=>{assert.equal(p.length,3);assert.ok(p.every(Number.isFinite),k);};
    const box=(a,b,c,d,e,f)=>{shapeCount++;point([a,c,e]);point([b,d,f]);assert.ok((a-b)*(c-d)*(e-f)!==0,k);};
    const line=(a,b)=>{shapeCount++;point(a);point(b);assert.notDeepEqual(a,b,k);};
    const polygon=p=>{
      shapeCount++;p.forEach(point);
      const n=cross(sub(p[1],p[0]),sub(p[2],p[0]));
      assert.ok(dot(n,n)>1e-16,k+' has a degenerate face');
      p.forEach(v=>assert.ok(Math.abs(dot(n,sub(v,p[0])))<1e-9,k+' has a non-planar face'));
    };
    assert.equal(Library.geometry(obj(k,0,0),box,line,polygon),!legacy.has(k),k);
    assert.equal(shapeCount>0,!legacy.has(k),k);
  }
});
test('Presets are reproducible independent copies, survive project import and have valid moving cameras',()=>{
  for(const k of Object.keys(Library.templates)){
    const s=initial(k),copy=initial(k);
    assert.deepEqual(s,copy,k);
    assert.notEqual(s.objects[0],copy.objects[0],k);
    assert.ok(s.objects.length>5&&s.objects.every(o=>o.name),k);
    const restored=readProject(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(restored.objects,s.objects,k);
    for(let f=1;f<=s.length;f++){
      const b=basis(Motion.sample(s.keys,f),1920,1080);
      assert.ok([...b.eye,...b.fwd,b.f].every(Number.isFinite),k);
    }
  }
});
test('Trees, shrubs and grass are anchored to the sampled forest floor',()=>{
  const [ground,...rest]=scenes.forest()[1];
  assert.equal(ground.k,'forestFloor');
  for(const o of rest.filter(o=>o.k!=='mountain'))assert.equal(o.y,Terrain.height(ground,o.x,o.z));
});
