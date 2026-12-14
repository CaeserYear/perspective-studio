// Classic script. Geometry is cached in world space. Projection, picking and ink
// share the same clipped polygons and the same reciprocal-depth equations.
const Renderer = (() => {
  const cache = new WeakMap();
  const boxFaces = [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]];
  const light = unit([-.5,1,.7]);

  function classic(o, box, line, face) {
    if (o.k === 'stick') {
      const v = (x,y) => [x,y,0];
      const chain = (...points) => {
        for (let j=1; j<points.length; ++j) line(points[j-1],points[j],1.55);
      };
      chain(v(0,.78),v(0,.44),v(-.24,0));
      chain(v(0,.44),v(.27,0));
      chain(v(-.35,.54),v(-.25,.75),v(.25,.75),v(.38,.53));
      chain(...Array.from({length:29},(_,i) => v(.22*Math.cos(Math.PI*i/14),.9+.095*Math.sin(Math.PI*i/14))));
    } else if (o.k === 'mountain') {
      const [a,b,c,d] = [[-.5,0,.5],[.5,0,.5],[.5,0,-.5],[-.5,0,-.5]];
      const [l,m,r] = [[-.25,.62,-.04],[-.04,1,-.15],[.21,.69,-.07]];
      // The original ridge is non-planar. Triangulate without tracing the diagonals.
      for (const [i,j,k,n,s] of [[a,b,r,l,1.08],[c,d,l,r,.87]]) {
        face([i,j,m],s,false);
        face([j,k,m],s,false);
        face([m,n,i],s,false);
        line(i,j);
      }
      face([b,c,r],.94);
      face([d,a,l],.93);
      line(l,m); line(m,r);
    } else if (o.k === 'door' || o.k === 'window') {
      box(-.5,-.395,0,1,-.5,.5);
      box(.395,.5,0,1,-.5,.5);
      box(-.395,.395,.86,1,-.5,.5,.96);
      if (o.k === 'window') {
        box(-.395,.395,0,.11,-.5,.5);
        box(-.032,.032,.11,.86,-.35,.35);
      }
    } else if (o.k === 'car') {
      box(-.5,.5,.13,.5,-.5,.5);
      box(-.39,.39,.5,.96,-.22,.24,1.13);
      for (const z of [-.325,.3]) for (const x of [-.5,.36])
        box(x,x+.14,0,.25,z-.09,z+.09,.42);
    } else if (o.k === 'train') {
      box(-.45,.45,.08,.21,-.47,.47,.59);
      box(-.5,.5,.21,.48,-.5,.5);
      box(-.48,.48,.85,1,-.5,.5,1.12);
      for (const x of [-.5,.43]) for (const z of [-.5,-.29,-.08,.13,.34,.44])
        box(x,x+.07,.48,.85,z,Math.min(z+.055,.5),.9);
      box(-.49,.49,.48,.85,-.5,-.469,.92);
      box(-.49,.49,.48,.85,.469,.5,.92);
    } else if (o.k === 'interior') {
      box(-.5,.5,0,.045,-.5,.5,.73);
      box(-.5,-.45,.045,1,-.5,.5,.88);
      box(.45,.5,.045,.43,-.5,.5,.88);
      box(-.45,.45,.045,1,-.5,-.47,1.04);
      for (const z of [-.33,-.13,.07,.27]) for (const x of [-.42,.21]) {
        box(x,x+.21,.075,.2,z-.045,z+.045,.85);
        box(x,x+.21,.20,.42,z-.045,z-.008,.92);
      }
    } else if (o.k === 'seat') {
      box(-.45,.45,.39,.56,-.48,.45);
      box(-.45,.45,.56,1,-.48,-.32,1.1);
      for (const x of [-.38,.25]) for (const z of [-.36,.26])
        box(x,x+.12,0,.39,z,z+.12,.67);
    } else box(-.5,.5,0,1,-.5,.5);
  }

  function model(o) {
    const signature = JSON.stringify(o);
    const saved = cache.get(o);
    if (saved && saved.signature === signature) return saved;
    const vertices = [], ids = new Map(), faces = [], lines = [];
    function vertex(p) {
      const key = p.join(',');
      if (ids.has(key)) return ids.get(key);
      ids.set(key, vertices.length);
      return vertices.push(transform(o,p))-1;
    }
    function polygon(indices,m,double,outline) {
      const p = vertices[indices[0]], edge = sub(vertices[indices[1]],p);
      let normal;
      for (let j=2; j<indices.length; j++) {
        normal = cross(edge, sub(vertices[indices[j]],p));
        if (dot(normal,normal) > 1e-24) break;
      }
      if (!normal || dot(normal,normal) <= 1e-24) return;
      normal = unit(normal);
      const shade = clamp(.84+.18*dot(normal,light),.68,1.07)*m;
      const rgb = parseInt((o.c || '#879ca9').slice(1),16);
      const color = [rgb>>16,(rgb>>8)&255,rgb&255].map(v => clamp(Math.round(v*shade),0,255));
      faces.push({indices,normal,plane:dot(normal,p),double,outline,color});
    }
    function box(a,b,c,d,e,f,m=1,outline=true) {
      if (a>b) [a,b]=[b,a];
      if (c>d) [c,d]=[d,c];
      if (e>f) [e,f]=[f,e];
      const v = [[a,c,e],[b,c,e],[b,c,f],[a,c,f],[a,d,e],[b,d,e],[b,d,f],[a,d,f]].map(vertex);
      for (const side of boxFaces) polygon(side.map(j => v[j]),m,false,outline);
    }
    const line = (p,q,weight=1) => { lines.push([vertex(p),vertex(q),weight]); };
    const face = (points,m=1,outline=true) => polygon(points.map(vertex),m,true,outline);
    const handled=(typeof Terrain!=='undefined' && Terrain.geometry(o,box,line,face)) ||
                  (typeof Library!=='undefined' && Library.geometry(o,box,line,face)) ||
                  extraGeometry(o,box,line,face);
    if (!handled) classic(o,box,line,face);
    const compiled = {signature,vertices,faces,lines};
    cache.set(o,compiled);
    return compiled;
  }

  // Clipping is done on the original 3D edges separately, so the near
  // plane never draws a spurious line through a wall or room.
  function projectedPolygon(points,index,color,B,pad) {
    let x0=Infinity, y0=Infinity, x1=-Infinity, y1=-Infinity, qmax=0, qmin=Infinity;
    for (const p of points) {
      x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]);
      y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); qmax=Math.max(qmax,p[2]); qmin=Math.min(qmin,p[2]);
    }
    if (x1 < -pad || y1 < -pad || x0 > B.w+pad || y0 > B.h+pad) return;
    // q=1/z varies affinely across a projected plane. Choose the triangle
    // of largest area in the fan to be stable at grazing angles.
    const [x,y,q] = points[0];
    let area=0, A=0, D=0;
    for (let i=2; i<points.length; ++i) {
      const u=points[i-1], v=points[i];
      const dx=u[0]-x, dy=u[1]-y, ex=v[0]-x, ey=v[1]-y;
      const det=dx*ey-dy*ex;
      if (Math.abs(det) <= Math.abs(area)) continue;
      area=det;
      A=((u[2]-q)*ey-(v[2]-q)*dy)/area;
      D=((v[2]-q)*dx-(u[2]-q)*ex)/area;
    }
    if (Math.abs(area)<1e-9) return;
    if (area<0) points.reverse();
    const sides=[];
    let prev=points[points.length-1];
    for (const p of points) {
      const nx=prev[1]-p[1], ny=p[0]-prev[0];
      const length=Math.hypot(nx,ny);
      if (length>1e-9) sides.push(nx,ny,-nx*p[0]-ny*p[1]+1e-7*length);
      prev=p;
    }
    return {points,index,color,x0,x1,y0,y1,qmin,qmax,A,D,C:q-A*x-D*y,sides,stamp:0};
  }

  function project(B,objects,pad) {
    const faces=[], edges=[];
    function screen(p) {
      const xy=B.screen(p);
      return [xy[0],xy[1],1/p[2]];
    }
    objects.forEach((o,index) => {
      if (!o || o.visible===false) return;
      const m=model(o), V=m.vertices.map(v=>B.toCam(v));
      const P=V.map(v=>v[2]>=B.near ? screen(v) : null);
      if (!P.some(Boolean)) return;
      const edgeIds=new Map();
      function edge(a,b,weight,isBox) {
        let p=P[a], q=P[b];
        if (!p && !q) return;
        const key=Math.min(a,b)*V.length+Math.max(a,b);
        if (edgeIds.has(key)) {
          // Shared edges are a little lighter than the silhouette.
          const shared=edgeIds.get(key);
          if (isBox) shared.weight=.88;
          return;
        }
        if (!p || !q) {
          const clip=clipNear([V[a],V[b]],B.near,false);
          if (clip.length!==2) return;
          p=screen(clip[0]); q=screen(clip[1]);
        }
        const x0=Math.min(p[0],q[0]), x1=Math.max(p[0],q[0]);
        const y0=Math.min(p[1],q[1]), y1=Math.max(p[1],q[1]);
        if (x1 < -pad || x0 > B.w+pad || y1 < -pad || y0 > B.h+pad) return;
        const e={p,q,x0,x1,y0,y1,index,weight};
        edges.push(e);
        edgeIds.set(key,e);
      }
      // Outline a terrain ridge only where neighboring facets turn away
      // from one another in this view. Internal mesh edges stay invisible.
      const ridge=new Map();
      for (const f of m.faces) {
        if (!f.double && dot(f.normal,B.eye) <= f.plane+1e-9) continue;
        const indices=f.indices;
        if (f.outline==='ridge') {
          const facing=dot(f.normal,B.eye)>f.plane;
          for (let j=indices.length-1,k=0; k<indices.length; j=k++) {
            const a=indices[j], b=indices[k], key=Math.min(a,b)*V.length+Math.max(a,b);
            if (ridge.has(key) && ridge.get(key)!==facing) edge(a,b,1,false);
            ridge.set(key,facing);
          }
        }
        let points=indices.map(j=>P[j]);
        if (points.includes(null)) {
          points=clipNear(indices.map(j=>V[j]),B.near).map(screen);
          if (points.length<3) continue;
        }
        const projected=projectedPolygon(points,index,f.color,B,pad);
        if (!projected) continue;
        faces.push(projected);
        if (f.outline===true) for (let i=0, j=indices.length-1; i<indices.length; j=i++)
          edge(indices[j],indices[i],1,true);
      }
      for (const ln of m.lines) edge(ln[0],ln[1],ln[2],false);
    });
    return {faces,edges};
  }

  // Subtract one convex face's occluded interval from a segment. In screen
  // parameter t all the tests (including the change of depth order) are linear.
  function hide(f,e,parts) {
    if (e.x0>f.x1 || e.x1<f.x0 || e.y0>f.y1 || e.y1<f.y0) return;
    const p=e.p, q=e.q;
    if (f.qmax<=Math.min(p[2],q[2])) return;
    const x=p[0], y=p[1], u=q[0], v=q[1];
    // A small relative bias leaves coplanar decorations on the wall.
    const a=f.A*x+f.D*y+f.C-p[2]*1.0000001;
    const b=f.A*u+f.D*v+f.C-q[2]*1.0000001;
    if (a<=0 && b<=0) return;
    let lo=a<0 ? a/(a-b) : 0, hi=b<0 ? a/(a-b) : 1;
    const sides=f.sides;
    for (let i=0; i<sides.length; i+=3) {
      const first=sides[i]*x+sides[i+1]*y+sides[i+2];
      const last=sides[i]*u+sides[i+1]*v+sides[i+2];
      if (first<0) {
        if (last<0) return;
        lo=Math.max(lo,first/(first-last));
      } else if (last<0) hi=Math.min(hi,first/(first-last));
      if (lo>=hi) return;
    }
    for (let k=parts.length-2; k>=0; k-=2) {
      const l=parts[k], r=parts[k+1];
      if (lo>=r || hi<=l) continue;
      if (lo<=l) {
        if (hi>=r) parts.splice(k,2);
        else parts[k]=hi;
      } else if (hi>=r) parts[k+1]=lo;
      else parts.splice(k+1,0,lo,hi);
    }
  }

  // Two walls may overlap at a corner. Neither wall then owns the edge
  // of the inside corner. Trace the equal-depth line inside both faces.
  function crease(f,g,edges) {
    if (f.index===g.index || f.qmax<g.qmin || g.qmax<f.qmin) return;
    const l=Math.max(f.x0,g.x0), r=Math.min(f.x1,g.x1);
    const t=Math.max(f.y0,g.y0), b=Math.min(f.y1,g.y1);
    if (l>=r || t>=b) return;
    const nx=f.A-g.A, ny=f.D-g.D, mx=(l+r)/2, my=(t+b)/2;
    const d=nx*mx+ny*my+f.C-g.C;
    const span=Math.abs(nx)*(r-l)+Math.abs(ny)*(b-t);
    if (span<1e-9 || 2*Math.abs(d)>span) return;
    const len=Math.hypot(nx,ny), dx=-ny/len, dy=nx/len;
    const x=mx-dy*(d/len), y=my+dx*(d/len);
    let lo=-Infinity, hi=Infinity;
    for (const sides of [f.sides,g.sides]) for (let i=0; i<sides.length; i+=3) {
      const u=sides[i], v=sides[i+1];
      const dist=u*x+v*y+sides[i+2]-1e-5*Math.hypot(u,v);
      const speed=u*dx+v*dy;
      if (Math.abs(speed)<1e-12) {
        if (dist<0) return;
      } else if (speed>0) lo=Math.max(lo,-dist/speed);
      else hi=Math.min(hi,-dist/speed);
      if (hi-lo<.03) return;
    }
    const endpoint=k=>[x+dx*k,y+dy*k,f.A*(x+dx*k)+f.D*(y+dy*k)+f.C];
    const p=endpoint(lo), q=endpoint(hi);
    edges.push({p,q,x0:Math.min(p[0],q[0]),x1:Math.max(p[0],q[0]),y0:Math.min(p[1],q[1]),
      y1:Math.max(p[1],q[1]),index:f.index,other:g.index,weight:.88});
  }

  // Each face appears only once per edge test, even if it spans many cells.
  function visible(B,{faces,edges},emit,withCreases=false) {
    const scale=Math.max(B.w,B.h)/24;
    const cols=Math.ceil(B.w/scale), rows=Math.ceil(B.h/scale);
    const grid=Array.from({length:cols*rows},()=>[]);
    const col=x=>clamp(Math.floor(x/scale),0,cols-1);
    const row=y=>clamp(Math.floor(y/scale),0,rows-1);
    let pair=0;
    for (const f of faces) {
      const l=col(f.x0), r=col(f.x1), t=row(f.y0), b=row(f.y1);
      --pair;
      for (let j=t; j<=b; ++j) for (let i=l; i<=r; ++i) {
        const cell=grid[j*cols+i];
        if (withCreases) for (const g of cell) {
          if (g.stamp===pair) continue;
          g.stamp=pair;
          crease(f,g,edges);
        }
        cell.push(f);
      }
    }
    const parts=[];
    let stamp=0;
    for (const e of edges) {
      const l=col(e.x0), r=col(e.x1), t=row(e.y0), b=row(e.y1);
      ++stamp; parts.length=2; parts[0]=0; parts[1]=1;
      cells: for (let j=t; j<=b; ++j) for (let i=l; i<=r; ++i) {
        for (const f of grid[j*cols+i]) {
          if (f.stamp===stamp) continue;
          f.stamp=stamp;
          hide(f,e,parts);
          if (!parts.length) break cells;
        }
      }
      if (!parts.length) continue;
      const x=e.p[0], y=e.p[1], dx=e.q[0]-x, dy=e.q[1]-y;
      const extent=Math.max(Math.abs(dx),Math.abs(dy));
      for (let i=0; i<parts.length; i+=2) {
        const a=parts[i], b=parts[i+1];
        if ((b-a)*extent>.005) emit(e,x+a*dx,y+a*dy,x+b*dx,y+b*dy,a,b);
      }
    }
  }

  // Resolve the closest face at pixel centers. Both the color preview and
  // layer cutouts use these exact spans, including the depth-order tie break.
  const bands=128;
  function raster(B,faces,y,end,z,ids) {
    const width=B.w;
    z.fill(0); ids.fill(0);
    for (let j=0; j<faces.length; ++j) {
      const f=faces[j];
      const from=Math.max(y,Math.ceil(f.y0-.5)), to=Math.min(end,Math.ceil(f.y1-.5));
      const poly=f.points;
      for (let row=from; row<to; ++row) {
        const v=row+.5;
        let l=Infinity,r=-Infinity,p=poly[poly.length-1];
        for (const q of poly) {
          if ((p[1]>v)!==(q[1]>v)) {
            const x=p[0]+(q[0]-p[0])*(v-p[1])/(q[1]-p[1]);
            l=Math.min(l,x); r=Math.max(r,x);
          }
          p=q;
        }
        const left=Math.max(0,Math.ceil(l-.5)), right=Math.min(width,Math.ceil(r-.5));
        let depth=f.A*(left+.5)+f.D*v+f.C;
        for (let x=left, i=(row-y)*width+left; x<right; x++,i++,depth+=f.A) {
          if (z[i]>depth) continue;
          z[i]=depth;
          ids[i]=j+1;
        }
      }
    }
  }

  // Keep scratch space bounded even for a 4096² export.
  let strip;
  function scratch(width) {
    if (!strip || strip.canvas.width!==width) {
      const canvas=document.createElement('canvas');
      canvas.width=width; canvas.height=bands;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      strip={canvas,ctx,img:ctx.createImageData(width,bands),z:new Float64Array(width*bands),ids:new Uint32Array(width*bands)};
    }
    return strip;
  }
  function colorFill(g,B,faces) {
    const width=B.w, {canvas,ctx,img,z,ids}=scratch(width), data=img.data;
    for (let y=0; y<B.h; y+=bands) {
      const end=Math.min(y+bands,B.h);
      raster(B,faces,y,end,z,ids);
      data.fill(0);
      for (let i=0; i<(end-y)*width; ++i) {
        if (!ids[i]) continue;
        const rgb=faces[ids[i]-1].color;
        data[i*4]=rgb[0]; data[i*4+1]=rgb[1]; data[i*4+2]=rgb[2]; data[i*4+3]=255;
      }
      ctx.putImageData(img,0,0);
      g.drawImage(canvas,0,0,width,end-y,0,y,width,end-y);
    }
  }

  function addStroke(batch,weight,ink,x,y,u,v,index) {
    // Keep independent object paths even when the widths coincide. Canvas
    // antialiases one compound path differently from two stacked strokes.
    const key=weight+'|'+ink+'|'+index;
    if (!batch.has(key)) batch.set(key,{weight,ink,segments:[]});
    batch.get(key).segments.push(x,y,u,v);
  }
  function inkFor(style,o) {
    return style==='color' ? (o.k==='stick' ? o.c : '#27394b') : '#111315';
  }
  function strokeBatch(g,batch) {
    g.lineCap='round'; g.lineJoin='round';
    for (const {weight,ink,segments} of batch.values()) {
      g.strokeStyle=ink;
      g.lineWidth=weight;
      g.beginPath();
      for (let i=0; i<segments.length; i+=4) {
        g.moveTo(segments[i],segments[i+1]);
        g.lineTo(segments[i+2],segments[i+3]);
      }
      g.stroke();
    }
  }

  function paint(g,B,objects,{style='ink',width=2,selected=-1,accent='#d47741'}={}) {
    const pixels=width*B.w/1920;
    const scene=project(B,objects,Math.max(2,2*pixels));
    g.save();
    if (style==='ink' && scene.faces.length) {
      // Same winding throughout. Nonzero fill makes one continuous white mask.
      g.fillStyle='#ffffff';
      g.beginPath();
      for (const f of scene.faces) {
        g.moveTo(f.points[0][0],f.points[0][1]);
        for (let j=1; j<f.points.length; j++) g.lineTo(f.points[j][0],f.points[j][1]);
        g.closePath();
      }
      g.fill();
    } else if (style==='color' && scene.faces.length) colorFill(g,B,scene.faces);
    const batches=[new Map(),new Map()];
    visible(B,scene,(e,x,y,u,v) => {
      const hi=e.index===selected || e.other===selected ? 1 : 0;
      const batch=batches[hi];
      const weight=Math.max(.36,e.weight*pixels)+(hi ? Math.max(.85,pixels*.45) : 0);
      addStroke(batch,weight,hi ? accent : inkFor(style,objects[e.index]),x,y,u,v,e.index);
    },true);
    for (const batch of batches) strokeBatch(g,batch);
    g.restore();
  }

  // PNG group 0 is on top. A line on a layer farther down the stack may
  // actually be in front of an upper layer's face (e.g. a wire over a wall).
  // Move the substrate of just those ink pixels down with the line. This
  // preserves its full antialiased footprint without double-stroking it or
  // punching a transparent seam. All other surface pixels keep their owner.
  function preserveInk(ctx,B,y,end,layer,owner) {
    const left=Math.max(0,layer.left), right=Math.min(B.w,layer.right);
    const top=Math.max(y,layer.top), bottom=Math.min(end,layer.bottom);
    if (left>=right || top>=bottom) return;
    const w=right-left,h=bottom-top;
    ctx.clearRect(left,top-y,w,h);
    ctx.save();
    ctx.translate(0,-y);
    strokeBatch(ctx,layer.strokes);
    ctx.restore();
    const mask=ctx.getImageData(left,top-y,w,h).data;
    for (let v=top,k=3; v<bottom; ++v) {
      let offset=(v-y)*B.w+left;
      for (let u=left; u<right; ++u,++offset,k+=4) {
        if (mask[k] && owner[offset]>=0 && owner[offset]<layer.id) owner[offset]=layer.id;
      }
    }
  }

  function splitFill(B,faces,groups,membership,style,objects) {
    const {ctx,z,ids,img}=scratch(B.w);
    // Reuse the color preview's scratch image as an ownership strip.
    const owner=new Int32Array(img.data.buffer);
    const labels=faces.map(f=>membership[f.index]);
    const colors=faces.map(f=>style==='flat'?objects[f.index].c:style==='ink' ? '#ffffff' : 'rgb('+f.color.join(',')+')');
    for (let y=0; y<B.h; y+=bands) {
      const end=Math.min(y+bands,B.h);
      raster(B,faces,y,end,z,ids);
      let top=Infinity;
      for (let i=0; i<(end-y)*B.w; ++i) {
        owner[i]=ids[i] ? labels[ids[i]-1] : -1;
        if (owner[i]>=0 && owner[i]<top) top=owner[i];
      }
      if (top===Infinity) continue;
      for (const layer of groups.values())
        if (layer.id>top) preserveInk(ctx,B,y,end,layer,owner);
      // Store integer, nonoverlapping spans, not one full canvas per group.
      for (let row=y; row<end; ++row) {
        const start=(row-y)*B.w;
        for (let i=start; i<start+B.w;) {
          if (owner[i]<0) { ++i; continue; }
          const left=i,id=owner[i],color=colors[ids[i]-1];
          do ++i; while (i<start+B.w && owner[i]===id && colors[ids[i]-1]===color);
          const fills=groups.get(id).fills;
          if (!fills.has(color)) fills.set(color,[]);
          fills.get(color).push(left-start,row,i-left);
        }
      }
    }
  }

  // Prepare one camera frame, then paint each requested cutout to a cleared
  // canvas. Negative membership removes the object *before* occlusion.
  function separate(B,objects,{style='ink',width=2}={},membership) {
    const groups=new Map(), pixels=width*B.w/1920;
    const included=objects.map((o,i)=>{
      const id=membership[i];
      if (!Number.isInteger(id) || id<0 || !o || o.visible===false) return null;
      if (!groups.has(id)) groups.set(id,{
        id,strokes:new Map(),fills:new Map(),left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity
      });
      return o;
    });
    const scene=project(B,included,Math.max(2,2*pixels));
    if(style!=='flat')visible(B,scene,(e,x,y,u,v)=>{
      const id=e.other==null ? membership[e.index] : Math.min(membership[e.index],membership[e.other]);
      const layer=groups.get(id),weight=Math.max(.36,e.weight*pixels),pad=weight/2+1;
      addStroke(layer.strokes,weight,inkFor(style,objects[e.index]),x,y,u,v,e.index);
      layer.left=Math.min(layer.left,Math.floor(Math.min(x,u)-pad));
      layer.right=Math.max(layer.right,Math.ceil(Math.max(x,u)+pad));
      layer.top=Math.min(layer.top,Math.floor(Math.min(y,v)-pad));
      layer.bottom=Math.max(layer.bottom,Math.ceil(Math.max(y,v)+pad));
    },true);
    if (style!=='lines' && scene.faces.length) splitFill(B,scene.faces,groups,membership,style,objects);
    return (g,id)=>{
      const layer=groups.get(id);
      if (!layer) return;
      g.save();
      for (const [color,spans] of layer.fills) {
        g.fillStyle=color;
        for (let i=0; i<spans.length; i+=3) g.fillRect(spans[i],spans[i+1],spans[i+2],1);
      }
      strokeBatch(g,layer.strokes);
      g.restore();
    };
  }

  function pick(B,objects,[x,y]) {
    const radius=Math.max(4,B.w/240);
    const scene=project(B,objects,radius);
    let depth=0, hit=-1;
    faces: for (const f of scene.faces) {
      if (x<f.x0 || x>f.x1 || y<f.y0 || y>f.y1) continue;
      const d=f.A*x+f.D*y+f.C;
      if (d<depth) continue;
      for (let i=0; i<f.sides.length; i+=3)
        if (f.sides[i]*x+f.sides[i+1]*y+f.sides[i+2]<0) continue faces;
      depth=d; hit=f.index;
    }
    // A wire, figure or edge should also be clickable on top of a floor.
    scene.edges=scene.edges.filter(e => x>=e.x0-radius && x<=e.x1+radius && y>=e.y0-radius && y<=e.y1+radius);
    let best=radius*radius;
    visible(B,scene,(e,l,t,r,b,a,c) => {
      const dx=r-l, dy=b-t;
      const k=clamp(((x-l)*dx+(y-t)*dy)/(dx*dx+dy*dy),0,1);
      const dist=(x-l-k*dx)**2+(y-t-k*dy)**2;
      const q=e.p[2]+(a+k*(c-a))*(e.q[2]-e.p[2]);
      if (dist<=best && q>=depth*.999999) { best=dist; hit=e.index; }
    });
    return hit;
  }
  // A construction point belongs on the actual intersected face. Avoid
  // selecting a nearby decorative ink stroke or a model's bounding box.
  function surface(B,objects,[x,y]){
    let q=0,index=-1;
    for(const f of project(B,objects,0).faces){
      if(x<f.x0||x>f.x1||y<f.y0||y>f.y1)continue;
      const d=f.A*x+f.D*y+f.C;
      if(d<=q)continue;
      let ok=true;
      for(let i=0;i<f.sides.length;i+=3)if(f.sides[i]*x+f.sides[i+1]*y+f.sides[i+2]<0){ok=false;break;}
      if(ok){q=d;index=f.index;}
    }
    if(index<0)return null;
    const dir=add(B.fwd,add(mul(B.rt,(x-B.w/2)/B.f),mul(B.up,(B.h/2-y)/B.f)));
    return {index,P:add(B.eye,mul(dir,1/q))};
  }
  return {paint,pick,separate,surface};
})();
