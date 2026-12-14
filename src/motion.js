// Camera keys store the easing curve for the interval to their right.
const Motion = (() => {
  const bound = n => Math.max(0, Math.min(1, n));
  const cubic = (u, a, b) =>
    u * (3 * (1 - u) * ((1 - u) * a + u * b) + u * u);

  function ease(t, curve) {
    t = bound(t);
    if (t === 0 || t === 1 || !curve || curve.length !== 4 || !curve.every(Number.isFinite)) return t;
    const [x1, y1, x2, y2] = curve.map(bound);
    if (x1 === y1 && x2 === y2) return t;
    // Invert x(u) first. Bisection also works when a handle gives a zero slope.
    let lo = 0, hi = 1;
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2, x = cubic(mid, x1, x2);
      if (x === t) return cubic(mid, y1, y2);
      if (x < t) lo = mid;
      else hi = mid;
    }
    return cubic((lo + hi) / 2, y1, y2);
  }

  const pathTypes = Object.freeze(['legacy', 'line', 'aim', 'smooth', 'cut', 'dolly']);
  const targetFields = ['tx', 'ty', 'tz'];
  const radians = Math.PI / 180;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;
  const mix = (a, b, t) => a + (b - a) * t;
  // Keep the sign of exact 180° ties so playing backwards retraces the turn.
  function wrap(degrees) {
    const a = degrees % 360;
    return a > 180 ? a - 360 : a < -180 ? a + 360 : a;
  }
  function offset(c) {
    const y = c.yaw * Math.PI/180, p = c.pitch * Math.PI/180, h = c.dist*Math.cos(p);
    return [h*Math.sin(y), c.dist*Math.sin(p), h*Math.cos(y)];
  }
  function eye(cam) {
    const d = offset(cam);
    return targetFields.map((k, i) => cam[k] + d[i]);
  }

  // Camera storage uses a target and an orbital offset. Find an admissible
  // target on the viewing ray before sacrificing any of the requested pose.
  function place(cam, position) {
    const dir = offset({ ...cam, dist: 1 });
    let near = .12, far = 500;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(dir[i]) < 1e-12) continue;
      const u = (position[i] - 500) / dir[i], v = (position[i] + (i === 1 ? 100 : 500)) / dir[i];
      near = Math.max(near, Math.min(u,v));
      far = Math.min(far, Math.max(u,v));
    }
    if (near <= far) cam.dist = clamp(cam.dist, near, far);
    const d = offset(cam);
    targetFields.forEach((k,i) => cam[k] = clamp(position[i] - d[i], i === 1 ? -100 : -500, 500));
    return cam;
  }

  function look(position, target, fov = 60, fallbackCam = {}) {
    const fallback = {
      yaw: wrap(finite(fallbackCam?.yaw, 0)), pitch: clamp(finite(fallbackCam?.pitch, 0), -87, 87),
      dist: clamp(finite(fallbackCam?.dist, 10), .12, 500),
      tx: finite(fallbackCam?.tx, 0), ty: finite(fallbackCam?.ty, 0), tz: finite(fallbackCam?.tz, 0)
    };
    const origin = eye(fallback).map((v,i) => finite(position?.[i], v));
    const focus = targetFields.map((k,i) => finite(target?.[i], fallback[k]));
    const [x,y,z] = origin.map((v,i) => v - focus[i]);
    const h = Math.hypot(x,z), dist = Math.hypot(x,y,z);
    const cam = {
      yaw: fallback.yaw, pitch: fallback.pitch, dist: clamp(dist,.12,500),
      fov: clamp(finite(fov,finite(fallbackCam?.fov,60)),20,115)
    };
    if (dist > 1e-9 && Number.isFinite(dist)) {
      const pitch = clamp(Math.atan2(y,h)/radians,-87,87);
      // At a coincident target there is no view direction, and at either pole
      // there is no yaw. Fade to the reference orientation inside these limits.
      const strength = Number.isFinite(fallbackCam?.pitch) ? bound(dist/.12) : 1;
      cam.pitch = mix(fallback.pitch,pitch,strength);
      if (h > 1e-9) {
        const yaw = Math.atan2(x,z) / radians;
        const amount = Number.isFinite(fallbackCam?.yaw)
          ? Math.min(bound(dist/.12), bound(h/(dist*Math.cos(87*radians)))) : 1;
        cam.yaw = wrap(fallback.yaw + amount * wrap(yaw - fallback.yaw));
      }
      if (dist >= .12 && dist <= 500 && Math.abs(Math.atan2(y,h)/radians) <= 87 &&
          focus.every((v,i) => v >= (i === 1 ? -100 : -500) && v <= 500)) {
        targetFields.forEach((k,i) => cam[k] = focus[i]);
        return cam;
      }
    }
    return place(cam,origin);
  }

  const hold = (a,b) => Number.isInteger(a.hold) ? clamp(a.hold,0,b.frame-a.frame-1) : 0;
  // Weighted harmonic mean of neighboring per-frame velocities (PCHIP).
  // End a reversal with zero slope and never overshoot a scalar channel.
  function slope(s0, s1, h0, h1) {
    if (s0 * s1 <= 0) return 0;
    const w0 = 2*h1 + h0, w1 = h1 + 2*h0;
    return (w0+w1)/(w0/s0 + w1/s1);
  }
  function smooth(keys, i, t) {
    const prev = keys[i-1], a = keys[i], b = keys[i+1], next = keys[i+2];
    const wait = hold(a,b), span = b.frame-a.frame-wait;
    const stop = next && (b.path === 'cut' || hold(b,next) > 0);
    const channels = c => [...eye(c), c.yaw, c.pitch, c.dist, c.fov];
    const A = channels(a.cam), B = channels(b.cam);
    // Only smooth runs share tangents. Neither a held pose nor a cut borrows
    // velocity from the shot on the other side.
    const before = !wait && prev?.path === 'smooth' && channels(prev.cam);
    const after = !stop && next && b.path === 'smooth' && channels(next.cam);
    const h0 = before && a.frame-prev.frame-hold(prev,a);
    const h1 = after && next.frame-b.frame;
    const values = A.map((v,j) => {
      const delta = d => j===3 ? wrap(d) : d;
      const change = delta(B[j]-v), velocity = change/span;
      if (change === 0) return v;
      const left = wait ? 0 : before ? slope(delta(v-before[j])/h0, velocity, h0, span) : velocity;
      const right = stop ? 0 : after ? slope(velocity, delta(after[j]-B[j])/h1, span, h1) : velocity;
      const u = 1-t;
      return v + t*t*(3-2*t)*change + span*t*u*(u*left - t*right);
    });
    return place({ ...a.cam, yaw:wrap(values[3]), pitch:clamp(values[4],-87,87),
      dist:clamp(values[5],.12,500), fov:clamp(values[6],20,115) }, values.slice(0,3));
  }

  function sample(keys, frame, fallbackCam) {
    if (!keys.length) return { ...fallbackCam };
    let lo = 0, hi = keys.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (keys[mid].frame <= frame) lo = mid + 1;
      else hi = mid;
    }
    const a = keys[lo - 1], b = keys[lo];
    if (!a) return { ...b.cam };
    if (!b || a.path === 'cut') return { ...a.cam };
    const start = a.frame + hold(a,b);
    if (frame <= start) return { ...a.cam };
    const t = ease((frame - start) / (b.frame - start), a.curve);
    if (a.path === 'smooth') return smooth(keys,lo-1,t);
    const cam = { ...a.cam };
    for (const k of Object.keys(cam)) {
      if (!Number.isFinite(cam[k]) || !Number.isFinite(b.cam[k])) continue;
      const delta = b.cam[k] - cam[k];
      cam[k] += t * (k === 'yaw' ? wrap(delta) : delta);
    }
    if (cam.yaw > 180) cam.yaw -= 360;
    if (cam.yaw < -180) cam.yaw += 360;
    if (a.path === 'line' || a.path === 'aim' || a.path === 'dolly') {
      const end = eye(b.cam), position = eye(a.cam).map((v,i) => mix(v,end[i],t));
      if (a.path === 'aim') return look(position,targetFields.map(k => cam[k]),cam.fov,cam);
      place(cam,position);
      if (a.path === 'dolly') {
        // Interpolate half of the visible width at the focus plane. Equal
        // endpoint widths keep a centered subject at constant screen size.
        const halfWidth = c => c.dist * Math.tan(c.fov*radians/2);
        const scale = mix(halfWidth(a.cam),halfWidth(b.cam),t);
        cam.fov = clamp(2*Math.atan(scale/cam.dist)/radians,20,115);
      }
      return cam;
    }
    // Legacy orbit, including its special case for a stationary pan.
    if (a.cam.yaw !== b.cam.yaw || a.cam.pitch !== b.cam.pitch) {
      const da = offset(a.cam), db = offset(b.cam);
      if (targetFields.every((key,i) => Math.abs((a.cam[key]+da[i])-(b.cam[key]+db[i])) < 1e-7)) {
        const current = offset(cam);
        targetFields.forEach((key,i)=>cam[key]=a.cam[key]+da[i]-current[i]);
      }
    }
    return cam;
  }

  const crcTable = Uint32Array.from({ length: 256 }, (_, v) => {
    for (let j = 0; j < 8; j++) v = (v >>> 1) ^ ((v & 1) ? 0xedb88320 : 0);
    return v;
  });
  async function crc32(blob, signal) {
    // Bound checksum memory and let a cancel click through even on a large file.
    const chunk = 2 * 1024 * 1024;
    let v = 0xffffffff, lastYield = performance.now();
    for (let at = 0; at < blob.size; at += chunk) {
      const part = blob.size <= chunk ? blob : blob.slice(at, at + chunk);
      const bytes = new Uint8Array(await waitFor(() => part.arrayBuffer(), signal));
      for (let i = 0; i < bytes.length; i++) v = (v >>> 8) ^ crcTable[(v ^ bytes[i]) & 255];
      if (performance.now() - lastYield > 16 && at + chunk < blob.size) {
        await waitFor(() => new Promise(resolve => setTimeout(resolve, 0)), signal);
        lastYield = performance.now();
      }
    }
    return (v ^ 0xffffffff) >>> 0;
  }

  // ZIP32, method 0. PNG data is already compressed. Keep frame blobs intact
  // and only read one at a time for its checksum.
  function header(size) {
    const data = new Uint8Array(size), view = new DataView(data.buffer);
    let at = 0;
    return {
      data,
      u16(n) { view.setUint16(at, n, true); at += 2; return this; },
      u32(n) { view.setUint32(at, n, true); at += 4; return this; },
      append(bytes) { data.set(bytes, at); at += bytes.length; return this; }
    };
  }
  function png(canvas) {
    if (!canvas || !canvas.width || !canvas.height) throw Error('画面为空，请检查导出尺寸。');
    if (canvas.convertToBlob) return canvas.convertToBlob({ type: 'image/png' });
    // Chrome can defer toBlob for seconds after scrubbing/dragging. Encode
    // just one PNG here and yield between archive entries for UI/cancellation.
    if (canvas.toDataURL && typeof Uint8Array.fromBase64 === 'function') {
      const data = canvas.toDataURL('image/png');
      if (!data.startsWith('data:image/png;base64,')) throw Error('浏览器无法生成 PNG，请降低画面尺寸再试。');
      return new Blob([Uint8Array.fromBase64(data.slice(data.indexOf(',')+1))], {type:'image/png'});
    }
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob && blob.size) resolve(blob);
        else reject(Error('浏览器无法生成 PNG，请降低画面尺寸再试。'));
      }, 'image/png');
    });
  }
  const cancelled = () => new DOMException('已取消导出。', 'AbortError');
  async function waitFor(action, signal) {
    if (!signal) return action();
    if (signal.aborted) throw cancelled();
    let onAbort;
    const aborted = new Promise((_, reject) => { onAbort = () => reject(cancelled()); });
    signal.addEventListener('abort', onAbort, { once: true });
    try {
      return await Promise.race([aborted, action()]);
    } finally {
      signal.removeEventListener('abort', onAbort);
    }
  }

  async function sequence({ start, end, fps = 24, render, progress, signal, prefix = 'shot' }) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start)
      throw Error('请检查起止帧，结束帧应大于或等于起始帧。');
    const total = end - start + 1;
    if (total >= 65535) throw Error('帧数过多，请分段导出。');
    if (signal?.aborted) throw cancelled();
    const digits = Math.max(4, String(end).length);
    const safe = Array.from(String(prefix).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim()
      .replace(/^\.+|\.+$/g, '')).slice(0, 64).join('') || 'shot';
    const entries = Array.from({ length: total }, (_, i) => ({
      name: safe + '_' + String(start + i).padStart(digits, '0') + '.png',
      data: () => render(start + i)
    }));
    const comment = 'Frames ' + start + '-' + end + ', ' + Number(fps) + ' fps';
    return archive({ entries, comment, progress, signal });
  }

  function validateEntries(entries, enc) {
    if (!Array.isArray(entries) || !entries.length) throw Error('请选择要导出的文件。');
    if (entries.length >= 65535) throw Error('文件过多，请减少图层或分段导出。');
    // Check the entire directory before calling a renderer. A Map represents
    // a directory and true represents a file. Keep the original UTF-8 spelling.
    const root = new Map(), jobs = [];
    for (const entry of entries) {
      const path = entry?.name;
      if (typeof entry?.data !== 'function') throw Error('缺少导出文件的数据。');
      if (typeof path !== 'string' || path.length > 65535 ||
          /[\\:*?"<>|\x00-\x1f\x7f\ud800-\udfff]/u.test(path))
        throw Error('导出路径含有无效字符或过长。');
      const name = enc.encode(path);
      if (name.length > 65535) throw Error('导出路径过长。');
      const parts = path.normalize('NFC').toLowerCase().split('/');
      let dir = root;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i], last = i === parts.length - 1;
        if (!part || /[. ]$/.test(part)) throw Error('导出路径不能包含空目录、相对路径或尾随的点和空格。');
        const child = dir.get(part);
        if (child === true || (last && child)) throw Error('导出路径重复或与文件夹冲突。');
        if (!child) dir.set(part, last ? true : new Map());
        dir = dir.get(part);
      }
      jobs.push({ name, data: entry.data });
    }
    return jobs;
  }

  async function archive({ entries, comment = '', progress, signal }) {
    if (signal?.aborted) throw cancelled();
    const enc = new TextEncoder(), files = [], directory = [];
    const note = enc.encode(comment);
    if (note.length > 65535) throw Error('压缩包注释过长。');
    const jobs = validateEntries(entries, enc), total = jobs.length;
    const now = new Date();
    const date = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
    const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1;
    let offset = 0, dirSize = 0, lastYield = performance.now();
    const footerSize = 22 + note.length;
    for (let i = 0; i < total; i++) {
      const { name, data } = jobs[i];
      // Render and encode one entry before requesting the next. Callers can
      // safely reuse one canvas for all objects, groups and frames.
      const value = await waitFor(data, signal);
      let blob;
      if (value instanceof Blob) blob = value;
      else if (typeof value === 'string' || value instanceof Uint8Array) blob = new Blob([value]);
      else if (value?.toBlob || value?.convertToBlob) blob = await waitFor(() => png(value), signal);
      else throw Error('导出文件需要画布、Blob、字符串或 Uint8Array。');
      const nextOffset = offset + 30 + name.length + blob.size;
      dirSize += 46 + name.length;
      const bytes = nextOffset + dirSize + footerSize;
      if (bytes >= 0x80000000) throw Error('压缩包超过 2 GB，请分段导出或降低分辨率。');
      const crc = await crc32(blob, signal);
      // Common header fields: version, UTF-8, stored, DOS timestamp, CRC,
      // two identical sizes, filename length, no extra fields.
      const fields = h => h.u16(20).u16(0x800).u16(0).u16(time).u16(date)
        .u32(crc).u32(blob.size).u32(blob.size).u16(name.length).u16(0);
      files.push(fields(header(30 + name.length).u32(0x04034b50)).append(name).data, blob);
      directory.push(fields(header(46 + name.length).u32(0x02014b50).u16(20))
        .u16(0).u16(0).u16(0).u32(0).u32(offset).append(name).data);
      offset = nextOffset;
      progress?.(i + 1, total, bytes);
      if (signal?.aborted) throw cancelled();
      if (performance.now() - lastYield > 16) {
        await waitFor(() => new Promise(resolve => setTimeout(resolve, 0)), signal);
        lastYield = performance.now();
      }
    }
    const footer = header(footerSize).u32(0x06054b50).u16(0).u16(0).u16(total).u16(total)
      .u32(dirSize).u32(offset).u16(note.length).append(note).data;
    return new Blob([...files, ...directory, footer], { type: 'application/zip' });
  }
  return { ease, sample, eye, look, pathTypes, sequence, archive };
})();
