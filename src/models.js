// Model coordinates: floor at y=0; width and depth run from −.5 to +.5.
// Each model is self-contained, so copies, saved files and export use identical geometry.
Object.assign(kinds,{
  shop:['街边商铺',6.8,6.2,6,'#c19474'],
  apartment:['阳台公寓',8,12.5,6.2,'#9ba9bf'],
  gable:['坡顶小屋',6,5.6,5,'#b39486'],
  roomWall:['带窗墙',6,3,.18,'#b2b7bf'],
  doorway:['带门洞墙',4,3,.18,'#a8b3c0'],
  stairs:['楼梯',2,2.4,4.2,'#a7b3b9'],
  rail:['栏杆',4,.94,.08,'#758699'],
  pole:['电线杆',1.7,6.6,.22,'#8594a4'],
  wire:['架空线',12,1.05,.9,'#5b6579'],
  road:['路面',6,.08,36,'#999ea4'],
  crossing:['斑马线',5.6,.03,2.5,'#eceff1'],
  vending:['自动售货机',1.24,1.84,.724,'#9b9fb6'],
  table:['书桌',1.6,.76,.72,'#c29a77'],
  shelf:['书架',1.6,1.95,.36,'#be9c81'],
  bed:['单人床',1.16,.83,2.1,'#9eaec4']
});

function extraGeometry(o,box,line,face){
  const seg=(p,q,s=.76)=>line(p,q,s);
  const rect=(a,b,c,d,s=.76)=>{seg(a,b,s);seg(b,c,s);seg(c,d,s);seg(d,a,s);};
  // All four facades are usable in a moving shot, with the main entry facing +Z.
  const wallPoint=(side,x,y)=>[
    [x,y,.5],[.5,y,-x],[-x,y,-.5],[-.5,y,x]
  ][side];
  const windowPane=(side,x0,x1,y0,y1,mullion=false,lw=.76)=>{
    const p=(x,y)=>wallPoint(side,x,y);
    rect(p(x0,y0),p(x1,y0),p(x1,y1),p(x0,y1),lw);
    if(mullion)seg(p((x0+x1)/2,y0),p((x0+x1)/2,y1),.62);
  };
  const solid=(top=1)=>box(-.5,.5,0,top,-.5,.5);
  const count=(value,guess,limit)=>clamp(Math.round(number(value,guess)),1,limit);
  switch(o.k){
    case 'building':
    case 'apartment': {
      const balcony=o.k==='apartment';
      const floors=count(o.floors,Math.round(o.h/3.2),20);
      const cols=count(o.cols,Math.round(o.w/2.65),12);
      solid(.96);
      box(-.51,.51,.96,1,-.51,.51,1.07);
      if(balcony)box(.08,.38,1,1+.45/floors,-.37,-.03,.92);
      for(let side=0;side<4;side++){
        const n=side%2===0?cols:Math.max(1,Math.min(cols,Math.round(o.d/3.5)));
        const dx=.84/n,dy=.92/floors;
        for(let j=0;j<floors;j++){
          const y=.012+j*dy;
          for(let i=0;i<n;i++){
            const x=-.42+i*dx, entry=side===0&&j===0&&i===Math.floor(n/2);
            const a=side%2?.19:.11;
            windowPane(side,x+dx*a,x+dx*(1-a),entry?0:y+dy*(balcony?.1:.29),y+dy*.83,entry||(side===0&&n<4&&floors<5));
          }
          if(side===0&&j>0&&balcony){
            box(-.475,.475,y,y+.055*dy,.5,.635,1.06);
            for(const yy of [.34,.38])seg([-.47,y+yy*dy,.63],[.47,y+yy*dy,.63]);
            const bars=n*3;
            for(let k=0;k<=bars;k++){
              const x=-.47+.94*k/bars;
              seg([x,y+.055*dy,.63],[x,y+.38*dy,.63],k%3?.57:.95);
            }
            for(const x of [-.47,.47])seg([x,y+.38*dy,.63],[x,y+.38*dy,.5]);
          }
        }
      }
      return true;
    }
    case 'shop': {
      solid(.975);
      box(-.51,.51,.975,1,-.51,.51);
      for(const s of [0,1,2,3]){
        for(const x of [-.42,-.11,.2])windowPane(s,x,x+.22,.65,.89,true);
        if(s)windowPane(s,-.3,.3,.21,.4,true);
        seg(wallPoint(s,-.5,.56),wallPoint(s,.5,.56),.86);
      }
      windowPane(0,-.442,-.222,0,.395);
      windowPane(0,-.417,-.247,.095,.36);
      windowPane(0,-.188,.438,.088,.395);
      for(const x of [-.044,.123,.29])seg([x,.088,.5],[x,.395,.5]);
      seg([-.188,.319,.5],[.438,.319,.5]);
      // A sloped canvas awning and its little valance.
      const ledge=x=>[x,.425,.67], ridge=x=>[x,.536,.5], tip=x=>[x,.386,.67];
      face([ledge(-.467),ledge(.467),ridge(.467),ridge(-.467)],1.08);
      face([ledge(-.467),tip(-.467),tip(.467),ledge(.467)],.92);
      for(const x of [-.467,.467])face([ledge(x),ridge(x),[x,.425,.5]],.85);
      for(let i=1;i<12;i++){
        const x=-.467+.934*i/12;
        seg(ridge(x),ledge(x),.61);seg(ledge(x),tip(x),.61);
      }
      box(.426,.466,.57,.887,.52,.695,1.04);
      for(const x of [.426,.466]){
        rect([x,.584,.534],[x,.872,.534],[x,.872,.681],[x,.584,.681],.66);
      }
      for(const y of [.6,.836])seg([.445,y,.5],[.445,y,.52],1.4);
      box(-.44,.44,.616,.634,.5,.544,.89);
      return true;
    }
    case 'gable': {
      solid(.72);
      for(const s of [-1,1]){
        const slope=(x,z)=>[x,.72+.28*(1-Math.abs(x)/.5),z];
        face([slope(.5,.5*s),slope(-.5,.5*s),slope(0,.5*s)]);
        face([slope(0,-.56),slope(.57*s,-.56),slope(.57*s,.56),slope(0,.56)],.86);
        seg(slope(0,.54*s),slope(.57,.54*s));
        seg(slope(0,.54*s),slope(-.57,.54*s));
      }
      for(const side of [0,1,2,3]){
        for(const x of [-.402,.095]){
          windowPane(side,x,x+.31,.446,.647,true);
          if(!side&&x>0){windowPane(0,.118,.333,0,.339);windowPane(0,.151,.3,.155,.31);}
          else windowPane(side,x,x+.31,.121,.321,true);
        }
      }
      box(-.448,.448,.366,.386,.5,.595,.85);
      return true;
    }
    case 'roomWall':
    case 'doorway': {
      const door=o.k==='doorway', x=door?.148:.368, y=door?0:.276, t=door?.772:.865;
      // Keep the aperture open. Trace the masonry as one piece, omitting
      // artificial joints at the ends of the header and under the sill.
      box(-.5,-x,0,1,-.5,.5,1,false);
      box(x,.5,0,1,-.5,.5,1,false);
      box(-x,x,t,1,-.5,.5,1,false);
      for(const s of [-1,1]){
        for(const h of [0,1])line([s*.5,h,-.5],[s*.5,h,.5]);
        for(const h of [y,t])line([s*x,h,-.5],[s*x,h,.5]);
      }
      for(const z of [-.5,.5]){
        line([-.5,1,z],[.5,1,z]);
        line([-x,t,z],[x,t,z]);
        for(const s of [-1,1]){
          line([s*.5,0,z],[s*.5,1,z]);
          line([s*x,y,z],[s*x,t,z]);
          if(door)line([s*.5,0,z],[s*x,0,z]);
        }
        if(!door){
          line([-.5,0,z],[.5,0,z]);
          line([-x,y,z],[x,y,z]);
        }
      }
      if(!door){
        box(-x,x,0,y,-.5,.5,1,false);
        box(-x-.018,x+.018,y-.021,y,-.58,.93,1.06);
        for(const j of [-1,0,1]){
          const u=j*x/2;
          box(u-.004,u+.004,y,t,-.18,.18,.84);
        }
        box(-x,x,t-.123,t-.11,-.17,.17,.84);
      }
      for(const z of [-.5,.5]){
        if(!door)seg([-.5,.04,z],[.5,.04,z]);
        else{
          seg([-.5,.04,z],[-x,.04,z]);seg([x,.04,z],[.5,.04,z]);
          for(const s of [-1,1])seg([s*(x+.016),0,z],[s*(x+.016),t+.021,z]);
          seg([-x-.016,t+.021,z],[x+.016,t+.021,z]);
        }
      }
      return true;
    }
    case 'stairs': {
      const n=clamp(Math.round(o.h/.18),2,32);
      for(let j=0;j<n;j++){
        const a=.5-j/n,b=.5-(j+1)/n,t=(j+1)/n;
        face([[-.5,t,a],[.5,t,a],[.5,t,b],[-.5,t,b]],1.08);
        face([[-.5,t,a],[.5,t,a],[.5,j/n,a],[-.5,j/n,a]],.86);
        for(const x of [-.5,.5])face([[x,t,a],[x,t,b],[x,0,b],[x,0,a]],.95);
      }
      face([[-.5,0,-.5],[.5,0,-.5],[.5,1,-.5],[-.5,1,-.5]]);
      face([[-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5]]);
      return true;
    }
    case 'rail': {
      const n=clamp(Math.ceil(o.w/1.42),1,36);
      box(-.5,.5,.944,1,-.5,.5);
      for(let j=0;j<=n;j++){
        const x=-.494+.988*j/n;
        const d=Math.min(.012,.025/o.w);
        box(x-d,x+d,0,.944,-.36,.36,.88);
      }
      for(const y of [.386,.424])seg([-.494,y,0],[.494,y,0],.88);
      return true;
    }
    case 'pole': {
      box(-.055,.055,0,1,-.45,.45);
      for(const y of [.79,.933]){
        box(-.5,.5,y-.016,y,.04,.41,.9);
        for(const x of [-.4,-.19,.19,.4])seg([x,y,.21],[x,y+.026,.21],1.48);
        for(const x of [-.33,.33])seg([x,y-.016,.24],[0,y-.108,.24]);
      }
      box(.055,.207,.565,.693,-.37,.48,1.07);
      for(const y of [.23,.406,.527])seg([-.055,y,.45],[.055,y,.45],1.04);
      return true;
    }
    case 'wire': {
      for(const z of [-.4,0,.4]){
        const p=t=>[t-.5,1-4*t*(1-t)*(1-Math.abs(z)*.21),z];
        for(let i=0;i<14;i++)seg(p(i/14),p((i+1)/14),.84);
      }
      return true;
    }
    case 'road': {
      solid();
      for(const x of [-.451,.451])for(const dx of [-.005,.005])seg([x+dx,1,-.5],[x+dx,1,.5],.75);
      const n=clamp(Math.round(o.d/5.2),1,45);
      for(let i=0;i<n;i++){
        const z=-.5+(i+.33)/n,b=z+.37/n;
        rect([-.012,1,z],[.012,1,z],[.012,1,b],[-.012,1,b],.68);
      }
      return true;
    }
    case 'crossing': {
      for(let j=0;j<8;j++){
        const x=-.5+j*.128;
        face([[x,1,-.5],[x+.104,1,-.5],[x+.104,1,.5],[x,1,.5]],1.14);
      }
      return true;
    }
    case 'vending': {
      box(-.487,.487,.054,1,-.5,.5);
      for(const x of [-.397,.397])box(x-.071,x+.071,0,.054,-.388,.383,.77);
      windowPane(0,-.43,.43,.534,.933);
      windowPane(0,-.34,.34,.094,.201);
      windowPane(0,.138,.434,.308,.492);
      for(const y of [.372,.424])seg([.181,y,.5],[.388,y,.5]);
      for(let row=0;row<3;row++){
        const y=.555+row*.127;
        for(let j=0;j<6;j++){
          const x=-.401+.137*j;
          const h=j%3===1?.074:.093;
          windowPane(0,x,x+.111,y+.013,y+h,false,.62);
        }
        seg([-.43,y,.5],[.43,y,.5],.92);
      }
      return true;
    }
    case 'table': {
      box(-.5,.5,.929,1,-.5,.5);
      for(const x of [-.445,.445])for(const z of [-.405,.405])box(x-.024,x+.024,0,.929,z-.051,z+.051,.87);
      box(-.411,-.136,.714,.929,-.436,.449,.94);
      seg([-.32,.817,.449],[-.227,.817,.449],1.38);
      return true;
    }
    case 'shelf': {
      box(-.5,-.478,0,1,-.5,.5);box(.478,.5,0,1,-.5,.5);
      box(-.478,.478,0,1,-.5,-.443,.83);
      for(let j=0;j<=4;j++){
        const y=j*.244;
        box(-.478,.478,y,y+.024,-.443,.5,1.06);
        if(j<4){
          for(let k=0;k<3;k++){
            if((j+k)%4===1)continue;
            const x=-.46+k*.316,h=.152+((2*j+k)%3)*.021;
            box(x,x+.258,y+.024,y+h,-.311,.342,.88);
            for(let i=1;i<6;i++)seg([x+.043*i,y+.024,.342],[x+.043*i,y+h,.342],.6);
          }
        }
      }
      return true;
    }
    case 'bed': {
      box(-.48,.48,.087,.386,-.48,.48,.83);
      box(-.5,.5,0,1,-.5,-.455,.93);
      box(-.49,.49,.386,.574,-.455,.5,1.06);
      box(-.364,.364,.574,.702,-.401,-.202,1.13);
      box(-.5,.5,.546,.666,-.102,.49,.94);
      seg([-.5,.666,-.025],[.5,.666,-.025],.88);
      for(const z of [-.433,.442])for(const x of [-.428,.428])box(x-.03,x+.03,0,.087,z-.015,z+.015);
      return true;
    }
  }
  return false;
}

// Named, ordinary editable pieces. No image backplates or baked perspective.
(()=>{
  const part=(k,x,z,y=0,a=0,values={})=>Object.assign(obj(k,x,z,y,a),values);
  const shot=(x,y,z,yaw,pitch,dist,fov)=>{
    const d=dist*Math.cos(pitch*R);
    return cam(yaw,pitch,dist,x-d*Math.sin(yaw*R),y-dist*Math.sin(pitch*R),z-d*Math.cos(yaw*R),fov);
  };
  const label=(objects,names)=>{
    objects.forEach((o,i)=>{if(names[i])o.name=names[i];});
    return objects;
  };
  const grid=(step=1)=>({extent:100,step,y:0,coarse:5});
  scenes.streetArt=()=>{
    const O=[
      part('road',0,-19.56,-.08,0,{w:6.4,d:64}),
      part('crossing',0,1.75,-.022,0,{w:5.5,d:2.36})
    ];
    const facade=(side,z,width,height,style,values={})=>{
      const depth=values.d||kinds[style][3];
      O.push(part(style,side*(4.86+depth/2),z,.12,-90*side,{w:width,h:height,name:(side<0?'街左 · ':'街右 · ')+kinds[style][0],...values}));
    };
    for(const s of [-1,1])O.push(part('slab',s*4.05,-19.56,-.08,0,{w:1.7,d:64,h:.2}));
    facade(-1,1.48,7.7,6.6,'shop');
    facade(-1,-5.92,6.3,5.6,'gable');
    facade(-1,-13.9,8.1,10.4,'apartment',{floors:3,cols:3});
    facade(-1,-21.8,6,6.6,'building',{floors:2,cols:2});
    facade(-1,-31,9,14,'building',{floors:4,cols:3});
    facade(1,.15,9.7,10,'apartment',{floors:3,cols:3});
    facade(1,-8.6,6.6,5.8,'shop');
    facade(1,-15.5,6.15,5.4,'gable');
    facade(1,-23,7.6,9.3,'building',{floors:3,cols:2});
    facade(1,-32,9.3,13,'building',{floors:4,cols:3});
    // Far buildings are deliberately sparse, for a quiet skyline at the vanishing point.
    for(const [x,z,w,h] of [[-18,-42,10,16],[-11,-49,9,16.5],[10,-47,7,18],[16,-39,8,14],[-1.89,-84,6.7,8.5],[6,-83,8,12]]){
      O.push(part(z< -75?'building':'box',x,z,0,0,{w,h,d:w*.77,name:'远景楼体'}));
      O.push(part('box',x+.56,z,h,0,{w:w*.43,h:1.8,d:w*.36,name:'远景屋顶'}));
    }
    O.push(part('building',-4.19,-46,0,0,{w:5.38,h:10.4,d:5,floors:4,cols:3}));
    O.push(part('building',4.7,-47,0,0,{w:6.2,h:8.2,d:6,floors:3,cols:2}));
    O.push(part('box',-4.225,-45.9,10.4,0,{w:1.73,h:1.25,d:1.79,name:'街尾屋顶'}));
    O.push(part('vending',-4.495,2.1,.12,90));
    O.push(part('rail',-3.34,-.6,.12,90,{w:2.25,h:.84}),part('rail',3.33,-2.23,.12,90,{w:4.65,h:.86}));
    for(const s of [-1,1]){
      const x=s*3.63, start=s<0?1.4:-6.9;
      for(let j=0;j<3;j++){
        const z=start-14.8*j;
        O.push(part('pole',x,z,.12,0,{h:6.44}));
        if(j||s===1)O.push(part('wire',x,z+7.4,5.38,90,{w:14.8,h:.916,d:1.7}));
      }
    }
    // A diagonal connection breaks the parallel lines over the street.
    O.push(part('wire',0,-2.75,4.75,48.83,{w:11.026,h:.63,d:.42}));
    label(O,['街道路面','斑马线','左侧人行道','右侧人行道']);
    return [shot(1.34,1.68,7.92,14,-4.2,12,72),O,grid(),-1,shot(-.34,1.38,3.07,-4,-1.7,10,70)];
  };
  scenes.room=()=>{
    const O=[
      part('slab',0,0,-.16,0,{w:6.18,h:.16,d:5.18}),
      part('slab',0,0,3,0,{w:6.18,h:.12,d:5.18}),
      part('roomWall',0,-2.5,0,0,{w:6.18}),
      part('wall',3,0,0,-90,{w:4.82,h:3,d:.18}),
      part('doorway',-3,0,0,90,{w:4.82}),
      part('shelf',-2.688,-1.554,0,90,{w:1.56}),
      part('table',-.985,-1.946),
      part('seat',-.854,-1.15,0,162,{w:.48,h:.93,d:.55}),
      part('bed',2.16,-1.275,0,0,{w:1.36}),
      part('box',1.05,-2.09,0,0,{w:.596,h:.534,d:.596}),
      part('shelf',2.7,1.03,0,-90,{w:1.8,h:1.16}),
      part('box',-.814,-2.129,.76,-8,{w:.633,h:.388,d:.061}),
      part('box',-.81,-2.127,.76,-8,{w:.351,h:.038,d:.22}),
      part('box',-.805,-1.797,.76,-8,{w:.412,h:.034,d:.15}),
      part('box',-1.558,-2.126,.76,0,{w:.19,h:.29,d:.19}),
      part('box',1.047,-2.096,.534,0,{w:.054,h:.395,d:.054}),
      part('box',1.047,-2.096,.899,0,{w:.307,h:.237,d:.306}),
      part('slab',.24,.054,0,0,{w:2.24,h:.03,d:1.63}),
      part('wall',2.899,-.684,1.217,-90,{w:1.044,h:.755,d:.035}),
      part('wall',2.875,-.684,1.27,-90,{w:.921,h:.65,d:.03}),
      part('building',-3,-19,-6,0,{w:6,h:10,d:7,floors:3,cols:3}),
      part('building',5,-22,-6,0,{w:7,h:12,d:5,floors:4,cols:3})
    ];
    label(O,['卧室地板','天花板','窗边墙','床头侧墙','入户门墙','高书架','窗边书桌','书桌椅','单人床','床头柜','矮书架',
      '显示器','显示器底座','键盘','桌面音箱','床灯支柱','床灯灯罩','地毯','挂画外框','挂画画面','窗外左楼','窗外右楼']);
    return [shot(-1.98,1.524,2.33,-27,6.3,4,79),O,grid(.5),-1,shot(.37,1.33,1.708,4,5.1,3.36,72)];
  };
  scenes.corridor=()=>{
    const O=[
      part('slab',0,-3,-.18,0,{w:5.2,h:.18,d:26}),
      part('stairs',0,-11.105,0,0,{w:4.62,h:2.34,d:5.79}),
      part('slab',0,-15,2.14,0,{w:4.62,h:.2,d:2}),
      part('rail',0,-15.95,2.34,0,{w:4.62}),
      part('building',-.26,-37,-4,0,{w:8,h:12,d:6,floors:4,cols:3}),
      part('building',7.3,-41,-4,0,{w:7,h:16,d:6,floors:5,cols:2}),
      part('building',-7.91,-40,-4,0,{w:7,h:15,d:6,floors:5,cols:2})
    ];
    for(const s of [-1,1]){
      const h=s<0?5.74:4.63;
      O.push(part('wall',s*2.46,-3,0,90,{w:26,h,d:.3}));
      O.push(part('wall',s*2.46,-3,h,90,{w:26,h:.14,d:.51}));
      for(let j=0;j<8;j++)O.push(part('wall',s*2.31,8.4-j*3.46,0,90,{w:.284,h,d:.31}));
      for(const y of [.24,2.643])O.push(part('wall',s*2.31,-3,y,90,{w:26,h:.13,d:.082}));
    }
    label(O,['长廊地面','长阶','上层平台','平台护栏','对面楼','右侧楼','左侧楼']);
    for(const o of O.slice(7)){
      const side=o.x<0?'左侧':'右侧';
      o.name=side+(o.w<1?'墙柱':o.h>1?'高墙':o.y>4?'墙沿':'腰线');
    }
    return [shot(-.826,1.544,6.68,-8,-5.4,12,75),O,grid(),-1,shot(.326,1.13,.32,2,-8.17,10,66)];
  };
})();
