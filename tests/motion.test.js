// Run with node --test tests/motion.test.js from shot-studio. No npm dependencies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/motion.js'), 'utf8');
const { ease, sample, eye, look, pathTypes, sequence, archive } = new Function(source + '\nreturn Motion;')();
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' vs ' + b);

test('Cubic timing inverts x, obeys endpoints and handles flat tangents', () => {
  close(ease(.5, [.42, 0, 1, 1]), .31535681257253945);
  close(ease(.5, [0, 0, .58, 1]), .6846431874274605);
  close(ease(.5, [1, 0, 0, 1]), .5);
  close(ease(.125, [0, 1, 0, 1]), .875);
  close(ease(-10, [1, 1, 1, 1]), 0);
  close(ease(10, [0, 0, 0, 0]), 1);
  close(ease(.25), .25);
  for (const handles of [[0, 0, 1, 1], [1, 0, 0, 1], [0, 1, 1, 0], [.22, .44, .33, .98]]) {
    let last = -1;
    for (let i = 0; i <= 100; i++) {
      const n = ease(i / 100, handles);
      assert.ok(n >= last && n >= 0 && n <= 1);
      last = n;
    }
  }
});

test('Camera keys hold endpoints, interpolate shortest yaw and use outgoing curves', () => {
  const cam = Object.freeze({ yaw: 170, pitch: 0, dist: 10, tx: 1, ty: 2, tz: 3, fov: 50 });
  const keys = [
    { frame: 1, cam, curve: [0, 0, 1, 1] },
    { frame: 11, cam: { ...cam, yaw: -170, dist: 20, tx: -1 }, curve: [0, 1, 0, 1] },
    { frame: 19, cam: { ...cam, yaw: 170, dist: 28 } }
  ];
  assert.deepEqual(sample([], 6, cam), cam);
  assert.notEqual(sample([], 6, cam), cam);
  for (const key of keys) {
    assert.deepEqual(sample(keys, key.frame, cam), key.cam);
    assert.notEqual(sample(keys, key.frame, cam), key.cam);
  }
  assert.deepEqual(sample(keys, -3, cam), keys[0].cam);
  assert.deepEqual(sample(keys, 24, cam), keys[2].cam);
  assert.deepEqual(sample(keys, 3.5, cam), { ...cam, yaw: 175, tx: .5, dist: 12.5 });
  assert.deepEqual(sample(keys, 8.5, cam), { ...cam, yaw: -175, tx: -.5, dist: 17.5 });
  close(sample(keys, 12, cam).dist, 27);
  close(sample(keys, 12, cam).yaw, 172.5);
  assert.deepEqual(sample(keys.slice(0, 1), 6, cam), cam);
});

const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const canvas = { width: 1, height: 1, toBlob(cb, mime) {
  assert.equal(mime, 'image/png');
  setImmediate(() => cb(new Blob([pixel], { type: 'image/png' })));
} };
const args = { start: 9, end: 11, fps: 24, render: () => canvas };

test('Python zipfile verifies CRC, bytes, frame ordering, UTF-8 and zero padding', async () => {
  const logs = [], calls = [];
  const zip = await sequence({
    ...args, prefix: '画室/推镜头',
    render: async frame => { calls.push(frame); return canvas; },
    progress: (...values) => logs.push(values)
  });
  assert.equal(zip.type, 'application/zip');
  assert.deepEqual(calls, [9, 10, 11]);
  assert.deepEqual(logs.map(a => a.slice(0, 2)), [[1, 3], [2, 3], [3, 3]]);
  assert.equal(logs.at(-1)[2], zip.size);
  assert.ok(logs[0][2] < logs[1][2] && logs[1][2] < logs[2][2]);
  execFileSync('python3', ['-c', `
import base64, io, sys, zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    assert z.testzip() is None
    assert z.namelist() == [f"画室_推镜头_{i:04d}.png" for i in range(9,12)]
    assert all(z.read(name) == base64.b64decode(sys.argv[1]) for name in z.namelist())
    assert b"24 fps" in z.comment
`, pixel.toString('base64')], {input: Buffer.from(await zip.arrayBuffer())});
});

test('Cancelled before start, during render, during encoding or at progress', async () => {
  const aborted = { name: 'AbortError' };
  const before = new AbortController();
  before.abort();
  await assert.rejects(sequence({ ...args, signal: before.signal, render: () => assert.fail() }), aborted);
  const mid = new AbortController();
  const hanging = sequence({ ...args, signal: mid.signal, render: () => new Promise(() => {}) });
  mid.abort();
  await assert.rejects(hanging, aborted);
  const encoding = new AbortController();
  const interrupted = sequence({ ...args, signal: encoding.signal, render: () => ({
    ...canvas, toBlob() { setImmediate(() => encoding.abort()); }
  }) });
  await assert.rejects(interrupted, aborted);
  const done = new AbortController();
  let n = 0;
  await assert.rejects(sequence({ ...args, signal: done.signal, progress() { n++; done.abort(); } }), aborted);
  assert.equal(n, 1);
});

test('Invalid ranges, failed canvas and large exports give actionable errors', async () => {
  await assert.rejects(sequence({ ...args, end: 8 }), /起止帧/);
  await assert.rejects(sequence({ ...args, end: 70000 }), /分段导出/);
  await assert.rejects(sequence({ ...args, render: () => ({ ...canvas, toBlob: cb => cb(null) }) }), /PNG/);
  await assert.rejects(sequence({ ...args, render: () => ({ ...canvas, toBlob: cb => cb({size: 2 ** 31}) }) }), /2 GB/);
});
test('原地摇镜保持机位，包含跨越 ±180°', () => {
  for (const [a,b] of [[30,120],[170,-145]]) {
    const at=yaw=>({yaw,pitch:0,dist:11,tx:4-11*Math.sin(yaw*Math.PI/180),ty:2,tz:-3-11*Math.cos(yaw*Math.PI/180),fov:60});
    const keys=[{frame:1,cam:at(a),curve:[.42,0,.58,1]},{frame:97,cam:at(b)}];
    for(let i=1;i<=97;i++){
      const c=sample(keys,i);close(c.tx,at(c.yaw).tx);close(c.tz,at(c.yaw).tz);
    }
  }
});

test('Layer archive encodes a shared canvas sequentially and preserves all file types', async () => {
  const events = [], logs = [];
  let current;
  const shared = { width: 1, height: 1, toBlob(cb) {
    setImmediate(() => {
      events.push('encoded ' + current);
      cb(new Blob([pixel]));
    });
  }};
  const layer = (name, frame) => ({ name, data: async () => {
    events.push('render ' + frame);
    current = frame;
    return shared;
  }});
  const zip = await archive({
    entries: [
      layer('01 前景/窗 🪟/窗_0001.png', 1),
      layer('01 前景/窗 🪟/窗_0002.png', 2),
      { name: '02 远景/墙_0001.png', data: () => new Blob([pixel]) },
      { name: 'README.txt', data: async () => '24 帧/秒\n' },
      { name: 'empty.dat', data: () => new Uint8Array() },
      { name: 'slice.dat', data: () => new Uint8Array([3, 0, 255, 1]).subarray(1, 3) }
    ],
    comment: '分层序列 · 24 fps',
    progress: (...args) => logs.push(args)
  });
  assert.equal(zip.type, 'application/zip');
  assert.deepEqual(events, ['render 1', 'encoded 1', 'render 2', 'encoded 2']);
  assert.equal(logs.length, 6);
  logs.forEach(([done, total, bytes], i) => {
    assert.equal(done, i + 1);
    assert.equal(total, 6);
    assert.ok(bytes > (i ? logs[i - 1][2] : 0));
  });
  assert.equal(logs.at(-1)[2], zip.size);
  execFileSync('python3', ['-c', `
import base64, io, sys, zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    assert z.testzip() is None
    assert z.comment.decode() == '分层序列 · 24 fps'
    assert z.namelist() == ['01 前景/窗 🪟/窗_0001.png', '01 前景/窗 🪟/窗_0002.png',
                            '02 远景/墙_0001.png', 'README.txt', 'empty.dat', 'slice.dat']
    assert all(z.read(name) == base64.b64decode(sys.argv[1]) for name in z.namelist()[:3])
    assert z.read('README.txt').decode() == '24 帧/秒' + chr(10)
    assert z.read('empty.dat') == b''
    assert z.read('slice.dat') == bytes([0, 255])
`, pixel.toString('base64')], {input: Buffer.from(await zip.arrayBuffer())});
});

test('Unsafe, duplicate and conflicting archive paths are rejected before rendering', async () => {
  let calls = 0;
  const entry = name => ({ name, data: () => { calls++; return canvas; } });
  for (const name of ['', '/absolute', '../parent', 'a/b/../x', 'a/./x', 'a/.. ', 'a/', 'a//x',
                      'C:/root/x', 'C:root/x', 'a\\x', 'a/\u0000x', '界'.repeat(21846)]) {
    await assert.rejects(archive({ entries: [entry('ok'), entry(name)] }), /路径/);
  }
  for (const names of [['one/x.png', 'one/x.png'], ['One/x.png', 'one/X.PNG'],
                       ['é/x', 'e\u0301/x'], ['file', 'file/sub'], ['dir/sub', 'dir']]) {
    await assert.rejects(archive({ entries: names.map(entry) }), /重复|冲突/);
  }
  await assert.rejects(archive({entries: []}), /选择/);
  await assert.rejects(archive({entries: new Array(65535)}), /分段导出/);
  await assert.rejects(archive({entries: [entry('a')], comment: '界'.repeat(21846)}), /注释/);
  await assert.rejects(archive({entries: [entry('a'), {name: 'b'}]}), /缺少/);
  assert.equal(calls, 0);
});

test('A stopped or failed archive never calls later renderers', async () => {
  let called = false;
  const later = { name: 'late', data: () => { called = true; return 'late'; } };
  const controller = new AbortController();
  const pending = archive({ entries: [{ name: 'a', data: () => new Promise(() => {}) }, later],
    signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  const atProgress = new AbortController();
  await assert.rejects(archive({ entries: [{ name: 'a', data: () => 'first' }, later],
    signal: atProgress.signal, progress: () => atProgress.abort() }), { name: 'AbortError' });
  await assert.rejects(archive({ entries: [{ name: 'a', data: () => null }, later] }), /画布/);
  await assert.rejects(archive({ entries: [{ name: 'a', data: async () => { throw Error('render failed'); } }, later] }), /render failed/);
  assert.equal(called, false);
});

test('Archive checksums stay valid across chunks', async () => {
  const bytes = new Uint8Array(2 * 1024 * 1024 + 7).fill(37);
  const zip = await archive({entries: [{ name: 'large.bin', data: () => bytes }]});
  execFileSync('python3', ['-c', `
import io, sys, zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    assert z.testzip() is None
    assert z.read('large.bin') == bytes([37]) * (2 * 1024 * 1024 + 7)
`], {input: Buffer.from(await zip.arrayBuffer())});
});

const vectorClose = (a,b) => a.forEach((v,i) => close(v,b[i]));
const focus = c => [c.tx,c.ty,c.tz];
const shot = ([x,y,z], yaw=0, pitch=0, dist=10, fov=60) => {
  const r = Math.PI / 180, h = dist * Math.cos(pitch*r);
  return { yaw,pitch,dist,fov,tx:x-h*Math.sin(yaw*r),ty:y-dist*Math.sin(pitch*r),tz:z-h*Math.cos(yaw*r) };
};
const limitCheck = c => {
  for (const [field,lo,hi] of [['yaw',-180,180],['pitch',-87,87],['dist',.12,500],['fov',20,115],
                              ['tx',-500,500],['ty',-100,500],['tz',-500,500]]) {
    assert.ok(Number.isFinite(c[field]) && c[field]>=lo && c[field]<=hi,field+' = '+c[field]);
  }
};

test('Camera eye and look round-trip, including zero-length and vertical directions', () => {
  assert.deepEqual(pathTypes,['legacy','line','aim','smooth','cut','dolly']);
  for (const [yaw,pitch] of [[0,0],[90,-40],[-139,85],[177,-82],[-179,1]]) {
    const c=shot([13,4,-17],yaw,pitch,8,69);
    vectorClose(eye(c),[13,4,-17]);
    const reconstructed=look(eye(c),focus(c),c.fov);
    for (const k in c) close(reconstructed[k],c[k]);
  }
  const ref=shot([5,8,7],-128,18);
  const coincident=look([5,8,7],[5,8,7],10,ref);
  limitCheck(coincident); vectorClose(eye(coincident),[5,8,7]);
  close(coincident.yaw,-128);close(coincident.pitch,18);close(coincident.fov,20);
  for (const dx of [0,-1e-10,1e-10]) {
    const above=look([5,8,7],[5+dx,-7,7],180,ref);
    close(above.yaw,-128);close(above.pitch,87);close(above.fov,115);
    vectorClose(eye(above),[5,8,7]);limitCheck(above);
  }
  const long=look([0,0,0],[0,0,-800]);
  close(long.dist,500);close(long.fov,60);vectorClose(eye(long),[0,0,0]);
  for (const c of [look([0,0,0],[0,0,0]),look([1e6,-2e6,3e6],[9,8,7]),
    look([Infinity,NaN,0],[],NaN,null),look([0,0,0],[0,500,0])]) limitCheck(c);
});

test('Legacy orbits, line translates the eye, aim tracks a target independently', () => {
  const a=shot([0,0,10]),b={...a,yaw:90};
  const original=[{frame:1,cam:a},{frame:11,cam:b}];
  const at=(path,f)=>sample([{...original[0],path},original[1]],f);
  assert.deepEqual(sample(original,6),at('legacy',6));
  assert.deepEqual(sample(original,6),at('unknown',6));
  vectorClose(eye(at('legacy',6)),[Math.sqrt(50),0,Math.sqrt(50)]);
  for (const path of ['line','aim','smooth']) {
    const cam=at(path,3.5);
    vectorClose(eye(cam),[2.5,0,7.5]);
    if (path==='aim') {
      vectorClose(focus(cam),[0,0,0]);
      close(cam.yaw, Math.atan2(2.5,7.5)*180/Math.PI);
    } else {
      close(cam.yaw,22.5);close(cam.dist,10);
    }
  }
  const moving=[{frame:1,path:'aim',cam:shot([1,2,3],30,10,5,70)},
                {frame:7,cam:shot([-5,8,4],80,-25,11,44)}];
  const c=sample(moving,4);
  vectorClose(eye(c),[-2,5,3.5]);
  vectorClose(focus(c),focus(moving[0].cam).map((v,i)=>(v+focus(moving[1].cam)[i])/2));
  close(c.fov,57);
});

test('Hold precedes easing, cut holds until the next key, endpoints are exact copies', () => {
  const a=shot([0,0,10],170),b=shot([10,4,10],-170),curve=[.42,0,1,1];
  for (const path of pathTypes) {
    const keys=[{frame:1,path,hold:3,cam:a,curve},{frame:11,cam:b}];
    for (const f of [0,1,2,3,4]) {
      assert.deepEqual(sample(keys,f),a);assert.notEqual(sample(keys,f),a);
    }
    assert.deepEqual(sample(keys,11),b);assert.notEqual(sample(keys,11),b);
    const progress=ease(.5,curve);
    if (path==='line') {
      vectorClose(eye(sample(keys,7.5)),[progress*10,progress*4,10]);
      close(sample(keys,7.5).yaw,170+progress*20);
    }
    if (path==='cut') assert.deepEqual(sample(keys,10.9999),a);
    else assert.notDeepEqual(sample(keys,7.5),a);
    keys[0].hold=1000;
    assert.deepEqual(sample(keys,10),a);assert.deepEqual(sample(keys,11),b);
  }
});

test('Uneven smooth intervals have continuous velocity, no overshoot and reversible yaw wrapping', () => {
  const ks=[
    [1,[0,0,8],170,5,7,40],[5,[2,5,9],179,9,8,56],
    [22,[8,5.2,4],-170,20,15,87],[31,[7,5.6,4],-174,25,12,78]
  ].map(([frame,p,yaw,pitch,d,f])=>({frame,path:'smooth',cam:shot(p,yaw,pitch,d,f),curve:[0,0,1,1]}));
  const reverse=ks.slice().reverse().map(k=>({...k,frame:32-k.frame}));
  const pose=c=>[...eye(c),c.yaw<0?c.yaw+360:c.yaw,c.pitch,c.dist,c.fov];
  for (const key of ks) assert.deepEqual(sample(ks,key.frame),key.cam);
  for(let i=0;i<ks.length-1;i++){
    const a=ks[i],b=ks[i+1],A=pose(a.cam),B=pose(b.cam);
    for(let f=a.frame;f<=b.frame;f+=.125){
      const p=pose(sample(ks,f));
      vectorClose(p,pose(sample(reverse,32-f)));
      p.forEach((v,j)=>assert(v>=Math.min(A[j],B[j])-1e-9 && v<=Math.max(A[j],B[j])+1e-9));
    }
  }
  for (const f of [5,22]) {
    const h=1e-5,a=pose(sample(ks,f-h)),b=pose(sample(ks,f)),c=pose(sample(ks,f+h));
    b.forEach((v,j)=>assert(Math.abs((v-a[j])/h-(c[j]-v)/h)<1e-4));
  }
  const constant=[1,3,30,100].map(frame=>({frame,path:'smooth',cam:shot([frame,0,0])}));
  for(let f=1;f<=100;f+=.5)close(eye(sample(constant,f))[0],f);
});

test('Smooth trajectories stop for holds and never borrow a tangent across a cut', () => {
  const keys=[0,4,10,18,21].map((x,i)=>({frame:1+10*i,path:'smooth',cam:shot([x,1,2])}));
  const x=f=>eye(sample(keys,f))[0];
  keys[1].hold=4;
  close(x(11),4);close(x(15),4);
  assert(Math.abs(x(11-1e-5)-4)<1e-9);
  assert(Math.abs(x(15+1e-5)-4)<1e-9);
  for(let i=10;i<=21;i++)assert(x(i+1)>=x(i));
  keys[2].path='cut';
  const before=x(18),after=x(36);
  close(x(30.99),10);close(x(31),18);
  keys[3].cam=shot([-50,1,2]);close(x(18),before);
  keys[3].cam=shot([18,1,2]);keys[2].cam=shot([99,1,2]);close(x(36),after);
  const opposing=[{frame:1,path:'aim',cam:shot([0,0,10])},{frame:11,cam:shot([0,0,-10],180)}];
  const coincident=sample(opposing,6);
  limitCheck(coincident);vectorClose(eye(coincident),[0,0,0]);close(coincident.yaw,90);
});

test('Dolly zoom interpolates focus-plane width and preserves a centered subject across eased frames', () => {
  const width = c=>c.dist*Math.tan(c.fov*Math.PI/360);
  const a=shot([0,0,12],0,0,12,48);
  const b=shot([0,0,6],0,0,6,360/Math.PI*Math.atan(width(a)/6));
  const keys=[{frame:1,path:'dolly',hold:3,cam:a,curve:[.4,0,.55,1]},{frame:51,cam:b}];
  for (let f=1;f<=51;f+=.25) {
    const c=sample(keys,f),t=ease((f-4)/47,keys[0].curve);
    vectorClose(eye(c),[0,0,12-6*t]);vectorClose(focus(c),[0,0,0]);
    close(width(c),width(a));limitCheck(c);
  }
  keys[1].cam={...b,fov:65};
  for (let f=1;f<=51;f++) {
    const t=ease((f-4)/47,keys[0].curve);
    close(width(sample(keys,f)),width(a)+(width(keys[1].cam)-width(a))*t);
  }
  assert.deepEqual(sample(keys,51),keys[1].cam);
});
