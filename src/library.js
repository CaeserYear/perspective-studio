// Standalone drafting models. +Z is the front; dimensions are in metres.
const Library=(()=>{
  Object.assign(kinds,{
    panel:['竖直板材',2.4,1.8,.08,'#ac9378'],
    plank:['水平板材',2.4,.08,1.2,'#b79672'],
    lamp:['台灯',.37,.54,.37,'#ce9d6c'],
    sofa:['双人沙发',2.12,.92,.93,'#9baeb5'],
    cabinet:['双门柜',1.06,1.91,.5,'#ad8c73'],
    coffeeTable:['茶几',1.1,.43,.63,'#bf976c'],
    television:['电视机',1.34,.83,.28,'#748395'],
    ceilingLight:['吸顶灯',1.43,.113,.35,'#e1e3dc'],
    frame:['挂画',1.05,.79,.064,'#a0816c'],
    curtain:['窗帘',.59,2.36,.145,'#9bb6c8'],
    slidingWindow:['推拉窗',2.16,1.35,.15,'#98adb3'],
    houseDoor:['入户门',1.04,2.21,.143,'#a88873'],
    panelDoor:['双开设备门',1.72,2.38,.16,'#88a0ae'],
    hatch:['密室舱门',2.56,2.61,.36,'#808c97'],
    monitor:['显示器',.63,.481,.23,'#657483'],
    miniPC:['小型台式电脑',.84,.5,.54,'#8496ac'],
    laptop:['笔记本电脑',.327,.232,.235,'#8993a6'],
    server:['机架式服务器',.482,.089,.69,'#8292a2'],
    rack:['服务器机柜',.664,2.04,1.02,'#788b9a'],
    vent:['通风机组',1.42,1.12,1.1,'#889eac'],
    tank:['水塔',2.75,3.82,2.75,'#829ca8'],
    tower:['摩天楼',13,49,12,'#8ca5b5'],
    sedan:['轿车',1.81,1.455,4.57,'#b8806b'],
    van:['厢式车',2.02,2.23,5.1,'#95a7b7'],
    tree:['阔叶树',4.4,6.4,4.4,'#819d73'],
    pine:['松树',3.4,7.1,3.4,'#638a7a'],
    bush:['灌木',1.48,.91,1.15,'#7f9f6b'],
    grass:['草丛',.75,.55,.65,'#9cb269'],
    plant:['盆栽',.67,.92,.67,'#7fa574']
  });
  const groups={
    '墙体与门窗':['wall','roomWall','doorway','houseDoor','panelDoor','hatch','slidingWindow','curtain','window','door','stairs','rail'],
    '家具与电器':['lamp','table','seat','bed','shelf','sofa','coffeeTable','television','cabinet','frame','plant','ceilingLight'],
    '电脑与机房':['miniPC','laptop','monitor','server','rack','vent','tank'],
    '楼房与街景':['tower','building','apartment','shop','gable','pole','wire','vending','crossing'],
    '车辆与列车':['sedan','van','car','train','interior'],
    '树木与草丛':['tree','pine','bush','grass'],
    '基础与比例':['box','panel','plank','stick']
  };
  function geometry(o,box,line,face){
    const pair=[-1,1],both=f=>pair.forEach(f),body=(m=1)=>box(-.5,.5,0,1,-.5,.5,m);
    const path=(points,w=.78)=>{for(let i=1;i<points.length;i++)line(points[i-1],points[i],w);};
    const rect=(x,y,r,t,z=.5,w=.78)=>path([[x,y,z],[r,y,z],[r,t,z],[x,t,z],[x,y,z]],w);
    const ring=(y,r,n=8,x=0,z=0,angle=0)=>Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n+angle;return [x+r*Math.cos(a),y,z+r*Math.sin(a)];
    });
    const bridge=(a,b,m=1)=>a.forEach((p,i)=>{
      const j=(i+1)%a.length;
      face([p,a[j],b[j],b[i]],m);
    });
    const lathe=(a,b,r,t=r,n=8,m=1,x=0,z=0)=>{
      const A=ring(a,r,n,x,z),B=ring(b,t,n,x,z);
      face(A,m);bridge(A,B,m);face(B.reverse(),m);
    };
    const screen=(x,y,w,h,z,d)=>{
      box(x-w/2,x+w/2,y+h*.19,y+h,z-d*.16,z+d*.16);
      rect(x-w*.459,y+h*.248,x+w*.459,y+h*.95,z+d*.16);
      box(x-w*.059,x+w*.059,y+h*.08,y+h*.2,z-d*.12,z+d*.12,.8);
      box(x-w*.251,x+w*.251,y,y+h*.08,z-d*.5,z+d*.5,.85);
    };
    const louver=(x,r,y,t,n,z=.5)=>{
      for(let i=0;i<n;i++){
        const h=y+(t-y)*(i+.5)/n;
        line([x,h,z],[r,h,z],.63);
      }
    };
    const module=(y,h)=>{
      rect(-.424,y,.424,y+h);
      rect(-.394,y+.19*h,-.2,y+.79*h,.5,.58);
      for(let i=0;i<4;i++){
        const x=-.167+.127*i;
        line([x,y+h*.176,.5],[x,y+h*.825,.5],.7);
      }
      line([.299,y+h*.52,.5],[.388,y+h*.52,.5],1.12);
    };
    const crown=(x,y,z,r,h,n=6,offset=0)=>{
      const mid=ring(y+h*.43,r,n,x,z,offset);
      const top=ring(y+h*.81,r*.69,n,x+.047*r,z-.19*r,offset);
      const apex=[x-r*.073,y+h,z+r*.17],foot=[x,y,z];
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        face([foot,mid[j],mid[i]],.9);
        face([mid[i],mid[j],top[j],top[i]],1);
        face([top[i],top[j],apex],1.08);
      }
    };
    switch(o.k){
      case 'panel':case 'plank':body();break;
      case 'lamp':
        lathe(0,.067,.328,.277,10,.83);
        box(-.04,.04,.067,.6,-.04,.04,.76);
        lathe(.527,.969,.5,.284,10,1.12);
        lathe(.969,1,.062,.055,6,.8);break;
      case 'sofa':
        box(-.496,.496,.083,.305,-.475,.464,.81);
        both(s=>{
          box(.397*s,.496*s,.305,.696,-.475,.463);
          box(.003*s,.397*s,.305,.519,-.235,.5,1.08);
          box(.003*s,.397*s,.305,1,-.5,-.235);
          both(t=>box(.41*s,.454*s,0,.083,t*.36,t*.423,.75));
        });break;
      case 'cabinet':
        box(-.5,.5,0,1,-.5,.433);
        both(s=>{box(s*.008,s*.481,.051,.979,.433,.463,1.05);box(.045*s,.072*s,.436,.54,.463,.5,.69);});break;
      case 'coffeeTable':
        box(-.5,.5,.88,1,-.5,.5);box(-.421,.421,.194,.254,-.404,.404,.9);
        both(s=>both(t=>box(.421*s,.47*s,0,.88,.364*t,.452*t,.8)));break;
      case 'television': case 'monitor':screen(0,0,1,1,0,1);break;
      case 'ceilingLight':
        box(-.5,.5,.57,1,-.5,.5,.85);box(-.465,.465,0,.57,-.419,.419,1.12);break;
      case 'frame':body();rect(-.461,.047,.461,.953);rect(-.376,.145,.376,.855,.5,.59);break;
      case 'curtain':
        for(let i=0;i<9;i++){
          const x=-.5+i/9;
          box(x,x+1/9,0,1,-.49,i%2?.5:.015,i%2?1.05:.89);
        }break;
      case 'slidingWindow':
        both(s=>box(s*.474,s*.5,0,1,-.5,.5));
        for(const y of [0,.951])box(-.474,.474,y,y+.049,-.5,.5);
        box(-.474,.474,.741,.775,-.4,.4);
        for(const x of [-.025,.009])box(x,x+.016,.049,.741,x<0?.05:-.42,x<0?.42:-.05);
        box(-.01,.01,.775,.951,-.24,.24);break;
      case 'houseDoor':
        body();rect(-.441,0,.441,.971);rect(-.362,.117,.362,.912,.5,.64);
        line([.218,.472,.5],[.389,.472,.5],2);
        rect(-.115,.704,.115,.743);break;
      case 'panelDoor':
        body();rect(-.466,0,.466,.972);line([0,0,.5],[0,.972,.5]);
        both(s=>{rect(.114*s,.556,.365*s,.832);rect(.072*s,.327,.092*s,.52);louver(.117*s,.347*s,.096,.179,4);});break;
      case 'hatch':{
        box(-.5,.5,0,1,-.5,-.12,.8);
        const rim=(r,z)=>[[-.72,.99],[.72,.99],[1,.73],[1,-.73],[.72,-.99],[-.72,-.99],[-1,-.73],[-1,.73]].map(([x,y])=>[x*r,.5+y*r,z]);
        bridge(rim(.489,-.12),rim(.452,.317));bridge(rim(.452,.317),rim(.39,.317),1.08);bridge(rim(.39,.317),rim(.349,0),.8);
        face(rim(.349,0),.9);
        path([[0,.845,0],[0,.639,0],[-.068,.571,0],[-.068,.418,0],[0,.35,0],[0,.155,0]],1.08);
        rect(.059,.411,.145,.582,0);louver(.081,.121,.45,.552,4,0);
        both(s=>box(.4*s,.49*s,.431,.563,.318,.5,.8));break;
      }
      case 'miniPC':
        screen(-.108,0,.776,1,-.23,.54);
        box(.31,.5,0,.691,-.5,.26,.88);
        rect(.334,.434,.475,.507,.26);louver(.334,.466,.098,.261,5,.26);
        box(-.363,.162,0,.059,.191,.484,.84);
        for(let j=0;j<4;j++)line([-.343,.059,.232+j*.061],[.14,.059,.232+j*.061],.61);
        box(.212,.29,0,.069,.245,.435);break;
      case 'laptop':
        box(-.5,.5,0,.078,-.5,.5);
        box(-.5,.5,.078,1,-.5,-.458);
        rect(-.458,.145,.458,.944,-.458);
        for(let i=0;i<5;i++)line([-.447,.078,-.383+i*.097],[.447,.078,-.383+i*.097],.69);
        path([[-.142,.078,.141],[.142,.078,.141],[.142,.078,.413],[-.142,.078,.413],[-.142,.078,.141]]);break;
      case 'server':body();module(.055,.89);break;
      case 'rack':
        body(.85);rect(-.452,.052,.452,.953);rect(-.401,.882,.406,.93);
        for(let i=0;i<10;i++)module(.072+i*.079,.066);
        both(s=>{line([s*.5,.034,-.426],[s*.5,.969,-.426],.66);line([s*.5,.034,.41],[s*.5,.969,.41],.66);});
        break;
      case 'vent':body();rect(-.435,.117,.434,.884);louver(-.393,.393,.152,.849,12);break;
      case 'tank':
        both(s=>both(t=>box(.233*s,.306*s,0,.365,.233*t,.306*t,.79)));
        lathe(.358,.91,.493,.493,12);lathe(.91,1,.493,.224,12,1.07);break;
      case 'tower':{
        const section=(r,b,t,w,h)=>{
          box(-r,r,b,t,-r,r);
          both(s=>{
            for(let i=1;i<w;i++){
              const x=r*(2*i/w-1);
              line([x,b,s*r],[x,t,s*r],.62);line([s*r,b,x],[s*r,t,x],.62);
            }
            for(let j=1;j<h;j++){
              const y=b+j*(t-b)/h;
              line([-r,y,s*r],[r,y,s*r],.67);line([s*r,y,-r],[s*r,y,r],.67);
            }
          });
        };
        section(.5,0,.71,6,13);section(.394,.71,.904,5,4);
        box(-.274,.274,.904,.952,-.274,.274,.86);box(-.016,.016,.952,1,-.016,.016);break;
      }
      case 'sedan':case 'van':{
        const van=o.k==='van',level=(r,y,z,t)=>[[-r,y,z],[r,y,z],[r,y,t],[-r,y,t]];
        const a=level(.439,.138,-.491,.5),b=level(.462,.492,-.5,.493),c=level(.445,.542,-.479,van?.387:.289),d=level(.386,.944,van?-.469:-.24,van?.27:.136),e=level(.336,1,van?-.45:-.205,van?.25:.114);
        face(a);bridge(a,b);bridge(b,c,1.04);bridge(c,d,.84);bridge(d,e);face(e);
        both(s=>{
          for(const z of (van?[-.294,-.09,.105]:[-.066,.009]))line([s*.445,.542,z],[s*.386,.944,z],1);
          rect(.212*s,.312,.422*s,.443,.498);
          for(const z of [-.314,.31]){
            const wheel=(x,r)=>ring(x,r,12).map(([u,v,w])=>[v,(van?.169:.217)+u*(van?.169:.217),z+w*.071]);
            const A=wheel(s*.386,1),B=wheel(s*.5,1);
            bridge(A,B,.57);face(B,.66);const hub=wheel(s*.5,.535);path([...hub,hub[0]]);
          }
        });
        box(-.179,.179,.24,.399,.494,.502,.79);break;
      }
      case 'tree':
        lathe(0,.583,.072,.045,6,.72);
        both(s=>line([0,.27,0],[s*.204,.537,.026],1.59));
        crown(-.189,.383,.048,.296,.41,6,.02);crown(.193,.398,-.038,.296,.449,6,.34);crown(0,.546,.043,.329,.454,7,.22);break;
      case 'pine':
        lathe(0,.639,.068,.037,5,.65);
        for(let j=0;j<3;j++){
          const y=.191+.19*j,r=.5-.101*j;
          const row=ring(y,r,8,0,0,j*.28);
          face(row,.76);row.forEach((p,i)=>face([p,row[(i+1)%8],[0,y+.429,0]],.93+j*.077));
        }break;
      case 'bush':
        crown(-.189,0,.054,.311,.834);crown(.186,0,-.078,.296,.764);crown(0,.087,.034,.285,.913,5);break;
      case 'plant':
        lathe(0,.282,.234,.31,8,.83);lathe(.282,.336,.331,.331,8,.92);
        // fall through to the leaf cluster
      case 'grass':{
        const p=o.k==='plant',b=p?.336:0;
        for(let i=0;i<11;i++){
          const a=i*2.4,r=.22+.21*Math.sin(i*.71),x=Math.cos(a),z=Math.sin(a);
          const v=[r*x,b+(1-b)*(1-r*.817),r*z],h=p?.125:.072;
          face([[-z*h,b,x*h],[z*h,b,-x*h],v],.85+(i%3)*.12);
        }break;
      }
      default:return false;
    }
    return true;
  }
  const templates={
    tinyRoom:'小房间',bedroom:'卧室',livingRoom:'客厅',hallway:'普通走廊',residence:'居民楼走廊',
    labHall:'实验室走廊',vaultHall:'密室走廊',dataCenter:'服务器机房',rooftop:'城市天台',forest:'林间小径'
  };
  const shot=([x,y,z,yaw,pitch,d,fov])=>{
    const t=d*Math.cos(pitch*R);
    return cam(yaw,pitch,d,x-t*Math.sin(yaw*R),y-d*Math.sin(pitch*R),z-t*Math.cos(yaw*R),fov);
  };
  function make(slot){
    const objects=[];
    function put(k,x,z,y=0,a=0,w,h,d,name){
      const p=obj(k,x,z,y,a);
      if(w)p.w=w;if(h)p.h=h;if(d)p.d=d;
      p.name=name||kinds[k][0]+' '+(objects.length+1);
      objects.push(p);return p;
    }
    const block=(name,x,z,y,w,h,d,a=0)=>put('box',x,z,y,a,w,h,d,name);
    const scene=(a,b,step=.5)=>[shot(a),objects,{extent:120,step,coarse:5,y:0},-1,shot(b)];
    const floor=(w,d,h=3)=>{
      put('slab',0,0,-.16,0,w+.16,.16,d+.16,'地板');
      if(h)put('slab',0,0,h,0,w+.16,.12,d+.16,'天花板');
    };
    const sides=[-1,1];
    if(['tinyRoom','bedroom','livingRoom'].includes(slot)){
      const small=slot==='tinyRoom',living=slot==='livingRoom',w=small?3.74:6.36,d=small?3.65:5.35;
      floor(w,d);
      const x=w/2,z=-d/2;
      put('roomWall',0,z,0,0,w+.16,3,.16,'采光窗墙');
      for(const s of sides){
        put(s===-1&&!living?'doorway':'wall',s*x,0,0,-90*s,d-.16,3,.16,s<0&&!living?'入口墙':'侧墙');
        put('curtain',s*w*.347,z+.208,.21,0,w*.092,2.48,.154);
        put('building',s*5,-20,-8,0,7,11+s*1.8,6);
      }
      put('ceilingLight',0,0,2.887,90);
      if(small){
        put('table',-.437,z+.62);put('seat',-.308,z+1.37,0,158,.475,.903,.49);
        put('miniPC',-.36,z+.583,.76);put('lamp',-1.025,z+.565,.76);
        put('cabinet',1.323,z+.391,0,0,.745);
        put('shelf',x-.305,.211,0,-90,1.52,1.41);
        put('plant',.206,z+.571,.76,0,.262,.375,.262,'桌面绿植');
        put('frame',x-.124,-.161,1.717,-90,.713,.491);
        return scene([-.874,1.35,1.77,-16,6.8,3,81],[.153,1.23,1.426,7,5,2.5,73],.25);
      }
      if(living){
        put('frame',-3.059,-.593,1.285,90,1.092,.792);
        put('sofa',-2.421,-.278,0,90,2.76);put('coffeeTable',-.977,-.343,.032,90,1.354);
        put('slab',-.461,-.331,0,0,2.967,.032,2.79,'地毯');
        put('cabinet',2.731,-.376,0,-90,2.73,.513,.529,'电视矮柜');
        put('television',2.686,-.374,.513,-90,1.708,1.022);
        put('plant',2.716,.733,.513,-90,.415,.6,.415);
        put('plant',1.66,-1.884,0,11,1.093,1.56,1.093);
        put('shelf',-2.064,-2.293,0,0,1.282,1.22);
        put('lamp',-2.079,-2.269,1.22);
        put('laptop',-.97,-.387,.462,-104);
        put('frame',3.059,1.531,1.255,-90,.839,1.098);
        return scene([.368,1.47,2.682,5,7,4.1,97],[-1.136,1.316,2.013,-27,6,3.79,84]);
      }
      put('bed',1.843,z+1.363,0,0,1.953,1.156,2.324,'双人床');
      put('cabinet',.466,z+.633,0,0,.647,.569,.524,'床头柜');
      put('lamp',.464,z+.648,.569);
      put('frame',x-.127,-.927,1.367,-90,1.255,.944);
      put('table',-1.288,z+.677);
      put('laptop',-1.292,z+.714,.76,-11);
      put('plant',-1.862,z+.602,.76,0,.343,.475,.343);
      put('seat',-1.266,z+1.472,0,167,.538,.864,.521);
      put('shelf',-2.788,-1.616,0,90,1.681,1.846);
      put('cabinet',2.802,1.408,0,-90,1.536,2.145);
      put('slab',.051,.221,0,0,2.11,.031,1.96,'地毯');
      return scene([-1.941,1.508,2.55,-25,7.1,4.42,81],[.397,1.264,2.056,6.3,4.5,3.72,76]);
    }
    if(['hallway','residence','labHall','vaultHall'].includes(slot)){
      const open=slot==='residence',lab=slot==='labHall',vault=slot==='vaultHall',x=vault?1.861:1.655;
      floor(x*2,20,3.236);
      put('wall',0,-10,0,0,x*2+.16,3.236,.16,'走廊尽头');
      put(vault?'hatch':lab?'panelDoor':'houseDoor',0,-9.724);
      for(const s of sides){
        if(open&&s===1){
          put('wall',x,0,0,-90,20,.423,.187,'走廊矮墙');
          put('rail',x,0,.423,90,20,.777,.09);
          for(let j=0;j<5;j++)put('apartment',9.76,-17+j*8,-4.15,-90,7.3,11.923,4.521);
        }else if(!vault&&s===1){
          for(let j=0;j<5;j++)put('roomWall',x,-8+j*4,0,-90,4,3.236,.16);
          if(lab){
            put('wall',5.675,0,0,-90,20,3.236,.166);
            put('slab',3.612,0,-.12,0,4.162,.12,20,'实验室地面');
            for(let j=0;j<5;j++){
              put('table',3.129,-8+j*4,0,-90,2.65,.899,.91);
              put('miniPC',3.127,-8+j*4,.899,-90);
              put('cabinet',5.39,-8+j*4,0,-90);
            }
          }else{
            put('tower',11.875,-18,-20,-90);put('building',12.56,-5.49,-6,-90,8,12);
          }
        }else{
          put('wall',x*s,0,0,-s*90,20,3.236,.16);
          if(!vault)for(let j=0;j<5;j++){
            const z=-8+j*4;
            put(lab?'panelDoor':'houseDoor',s*(x-.165),z,0,-s*90);
            block(lab?'识别面板':'门牌',s*(x-.15),z+1.076,1.328,.123,.211,.167);
            if(open)put('plant',s*(x-.419),z-1.147,0,-s*90,.53,.84,.53);
          }
        }
        const n=vault?9:5;
        for(let j=0;j<n;j++){
          const z=-10+j*20/n;
          block('立柱',s*(x-.083),z,0,vault?.623:.277,3.236,.254);
          if(vault){
            block('门楣',0,z,2.85,x*2-.16,.383,.254);
            put('vent',s*(x-.136),z+10/n,.308,-s*90,1.043,.511,.112);
            block('墙面嵌板',s*(x-.136),z+10/n,1.267,.122,1.221,1.403);
          }
        }
        block('踢脚线',s*(x-.101),0,0,.042,.128,20);
        if(vault||lab)block('线槽',s*(x-.282),0,2.638,.197,.159,20);
      }
      for(let j=0;j<6;j++)put('ceilingLight',0,-8+j*3.17,3.123,lab?90:0);
      if(lab)put('rack',-.915,-8.901,0,11);
      if(open)put('plant',-.938,-9.335);
      return scene([-.531,1.472,5.544,-5.65,vault?-1.46:2.13,10,77],[.257,1.311,.776,2.55,-.578,8,69]);
    }
    if(slot==='dataCenter'){
      floor(7.56,11,3.55);
      put('wall',0,-5.5,0,0,7.72,3.55,.16);
      for(const s of sides){
        put('wall',s*3.78,0,0,-s*90,10.84,3.55,.16);
        for(let j=0;j<11;j++)put('rack',s*1.956,-3.066+j*.718,0,-s*90,.69,2.298,1.105,(s<0?'左列':'右列')+'机柜 '+(j+1));
        block('机柜上方桥架',s*1.886,.372,2.593,.648,.14,8.93);
        for(let j=0;j<5;j++){
          block('吊杆',s*1.886,-3.484+j*1.91,2.733,.048,.817,.048);
          put('ceilingLight',s*.624,-4.032+j*1.889,3.437,90);
        }
        put('vent',s*1.955,-5.096,0,0,1.063,2.34,.62);
      }
      put('table',0,-4.91,0,0,1.943);
      put('miniPC',.381,-4.858,.76);put('monitor',-.456,-4.978,.76,11);
      put('server',-.472,-4.871,0);put('seat',.165,-4.108,0,167,.52,.93,.52);
      return scene([-.318,1.499,3.901,-3,2.64,7.4,76],[.365,1.316,-.369,5,4.625,4.28,68]);
    }
    if(slot==='rooftop'){
      floor(17,13,0);
      for(const s of sides){
        put('wall',s*8.375,0,0,90,13,.604,.24);
        put('rail',s*8.375,0,.604,90,13,.761);
      }
      put('wall',0,-6.386,0,0,16.52,.604,.24);put('rail',0,-6.386,.604,0,16.52,.761);
      block('楼梯间',-4.635,-3.886,0,4.352,3.126,3.256);
      block('楼梯间顶盖',-4.635,-3.886,3.126,4.685,.218,3.524);
      put('panelDoor',-3.964,-2.176);put('vent',-5.87,-2.151,1.59,0,.988,.635,.209);
      put('tank',5.342,-4.139);
      put('vent',5.74,-1.329);put('vent',4.203,-1.329);
      block('天线杆',-5.66,-3.119,3.344,.067,2.678,.067);
      for(let i=0;i<3;i++)block('天线横杆',-5.66,-3.119,4.963+i*.441,2.534-.556*i,.041,.041);
      for(let j=0;j<11;j++){
        const k=j%3===0?'tower':'building';
        put(k,-42+8.75*j,-29-5*(j%3),-18,0,7.85,19+((j*11)%17),7.42);
      }
      put('mountain',-29,-138,-29,0,145,46,43);put('mountain',68,-125,-29,0,132,45,39);
      return scene([2.74,1.589,5.944,16.354,-3.15,9,79],[-1.464,1.216,3.536,-9,-5.446,7,73],1);
    }
    // Seeded vegetation: re-opening a preset never changes the placement.
    let seed=529;
    const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const land=typeof Terrain!=='undefined' && kinds.forestFloor;
    const ground=put(land?'forestFloor':'slab',0,-8,-.65,0,47,.65,45,'林地');
    if(land)Terrain.clean(ground,{relief:.44,detail:.9,seed:686});
    ground.c='#9eae79';
    for(const s of sides){
      for(let j=0;j<13;j++){
        const z=5-j*2.4, offset=1.447*Math.sin(z*.274);
        const x=s*(3.675+rng()*1.392)+offset;
        const h=5.377+rng()*3.781;
        put((j+(s<0?1:0))%3?'pine':'tree',x,z,0,Math.floor(180*rng()),3.24+rng(),h,3.633);
        put('pine',x+s*(3.264+1.716*rng()),z+.714,0,0,4.485,h*1.575,4.357);
        if(j<9){
          put('bush',x*.8,z-.43,0,Math.floor(180*rng()),1.583,rng()*.563+.661,1.012);
          put('grass',s*(1.161+1.621*rng())+offset,z+.228,0,rng()*179,.932,.491+rng()*.346,.726);
          put('grass',s*(1.367+.34*Math.cos(j*5))+offset,z-.633,0,j*13,.821,.187+Math.abs(Math.cos(j))*.159,.646);
        }
      }
    }
    for(let j=0;j<7;j++)put('pine',-11+j*3.56,-26,0,0,5.741,11+rng()*6,5.741);
    if(land)for(const o of objects.slice(1))o.y=Terrain.height(ground,o.x,o.z)??0;
    put('mountain',-13,-68,-6,0,98,28,28);
    return scene([.668,1.529,6.437,9,-6.3,11,76],[-.39,1.258,1.733,3,-4.26,9,67],1);
  }
  for(const slot of Object.keys(templates))scenes[slot]=()=>make(slot);
  return {geometry,groups,templates};
})();
