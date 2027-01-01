import {leafyCore} from './canopy.js';
import {M,picture,rng,wood,material} from './materials.js';
import {group,box,cyl,rod,plane,block,patch,ring,disc,shade} from './geometry.js';
import {profile,roofRuns,roofHeight} from './profile.js';
import {homes,loop,island,sharedLot,northLot,treeIslands,parkingRows,northParking,paths,boundaries,stores,existing,approach,perimeterPaths} from './neighbourhood.js';
import {polygonSlab} from './geometry.js';
import {mirror} from './reflections.js';

// Small scale cues for the context buildings. The silhouettes follow the
// illustrative setting. These windows don't describe real interiors.
function behindWindow(style){
  const k=style%5;
  const m=picture('context-pane'+k,(g,w,h)=>{
    const rand=rng(182+k*43);
    const back=g.createLinearGradient(0,0,w*.35,h);
    back.addColorStop(0,'#2d383d');back.addColorStop(.64,'#586266');back.addColorStop(1,'#414544');
    g.fillStyle=back;g.fillRect(0,0,w,h);
    // Folds of linen and different heights of roller blind.
    if(k===0||k===4){
      g.fillStyle='#babcb6';
      g.fillRect(w*.62,h*.231,w*.29,h*.57);
      g.fillStyle='#434a4b';g.fillRect(w*.747,h*.231,5,h*.57);
    }
    for(const s of [-1,1]){
      const width=w*(.061+rand()*.235);
      for(let x=0;x<width;x++){
        const a=rand()*.093+.26+.5*Math.sin(x*.17)**2;
        g.fillStyle='rgba(190,181,163,'+a+')';
        g.fillRect(s<0?x:w-1-x,0,1,h);
      }
    }
    // A few panes catch the outline of a plant, a shade or a pendant.
    if(k===1||k===4){
      g.strokeStyle='#312f2c';g.lineWidth=2;g.beginPath();g.moveTo(.49*w,0);g.lineTo(.49*w,.451*h);g.stroke();
      g.fillStyle='#efe2c9';g.beginPath();g.arc(.49*w,.451*h,.153*w,Math.PI,0);g.fill();
    }else{
      for(let j=0;j<20;j++){
        const a=rand()*3.04,H=h*(.02+.184*rand());
        g.fillStyle=rand()<.52?'#28322d':'#394038';
        g.beginPath();g.ellipse(.62*w+H*Math.cos(a),.90*h-H*Math.sin(a),w*.047,h*.092,1.57-a,0,Math.PI*2);g.fill();
      }
    }
    const drop=h*[.067,.43,.22,.71,.12][k];
    g.fillStyle='#9c9b8f';g.fillRect(0,0,w,drop);
    g.fillStyle='#302c27';g.fillRect(0,drop,w,3);
    const shade=g.createLinearGradient(0,0,.24*w,h*.804);
    shade.addColorStop(0,'#1c201fc8');shade.addColorStop(.43,'#29424731');shade.addColorStop(1,'#23393b79');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
  },192,256);
  m.userData.custom=k===1||k===4?'occupiedGlass':'quietGlass';
  return m;
}
export function otherWindow(f,x,y,z,w,h,style,near=false,painted=false){
  const p=group(f,x,y,z);
  const a=near?.079:.064;
  const frame=near?M.fascia:painted?'#f0ede1':style%5===3?'#5e6462':'#edece5';
  box(p,'#383d39',0,0,.013,w+.015,h+.019,.04);
  plane(p,behindWindow(style),0,0,.036,w-.038,h-.044);
  for(const sign of [-1,1]){
    box(p,frame,sign*(w-a)/2,0,.069,a,h,.103);
    box(p,frame,0,sign*(h-a)/2,.069,w-2*a,a,.103);
  }
  box(p,M.render,0,-h/2-.022,.106,w+.061,.043,.228).rotation.x=.045;
  if(painted&&!near)return;
  if(!near){
    if(style%4===2||style%5===3)box(p,frame,-.109,0,.066,.044,h-.072,.055);
    if(style%3===0)box(p,'#d7d4ca',0,.159,.059,w-.123,.036,.052);
    return;
  }
  for(const sign of [-1,1]){
    box(p,'#555f54',sign*(w/2-a-.009),0,.05,.024,h-2*a,.029);
    box(p,'#555f54',0,sign*(h/2-a-.009),.05,w-2*a,.025,.03);
  }
  const glass=mirror(p,0,0,.046,w-.162,h-.163,'next');
  glass.rotation.y=0;
}

// The rest of the north row uses the same asymmetric roof, reveals
// and mirrored plan, with simpler construction at street distances.
export function northPair(g,x,grade,shrub){
  const n=group(g,x,0,0),shell=x< -30?wood('#858e73',true):wood('#747f66',true);
  n.scale.x=17.55/17.4;
  block(n,shell,-8.7,-.334,8.7,11.232,grade,profile.wallTop);
  block(n,M.render,-8.732,-.357,8.732,11.25,grade-.01,.012);
  const mid=(profile.left+profile.right)*.5;
  for(const {eave,sign,span,tilt,depth,height} of roofRuns){
    const base=group(n,mid,(profile.top+height)*.5,profile.ridge+sign*span*.5);
    base.rotation.x=tilt;
    box(base,M.roof,0,-.021,0,18.085,.095,depth+.025);
    box(base,M.fascia,0,-.112,sign*depth*.5,18.1,.176,.122);
    rod(base,'#969895',[-9.04,-.092,sign*(depth*.5+.074)],[9.04,-.092,sign*(depth*.5+.074)],.061,.061,7);
    for(const dir of [-1,1]){
      box(base,M.fascia,dir*8.985,-.056,0,.105,.208,depth+.059);
      box(base,'#969996',dir*9.041,.039,0,.037,.089,depth+.087);
      for(const h of [.059,.139]){
        const x=dir*4.48,z=sign*(depth*.5-.46);
        rod(base,M.blackMetal,[x-4.128,h,z],[x+4.128,h,z],.017,.017,5);
      }
      for(let j=0;j<10;j++)box(base,'#777c7d',dir*(.354+j*.914),.086,sign*(depth*.5-.46),.036,.176,.078);
      const z=sign===1?11.23:-.334;
      // The gable meets the underside of each pitched run.
      patch(n,shell,1,1,(u,v)=>{
        const Z=profile.ridge+(z-profile.ridge)*u;
        return [dir*8.694,profile.wallTop-.025+(roofHeight(Z)-profile.wallTop)*v,Z];
      },[4.73,2.4],dir*sign>0);
    }
    const front=sign>0,z=front?11.234:-.336;
    const f=group(n,0,0,z,front?0:180),high=roofHeight(z)-.037;
    if(high>profile.wallTop)box(f,shell,0,(high+profile.wallTop)/2,-.051,17.4,high-profile.wallTop+.006,.098);
    for(let i=0;i<118;i++)box(f,M.fascia,(i-58.5)*.147,high/2,.008,.024,high,.024);
    for(const dir of [-1,1]){
      const door=group(f,(front?3.14:7.09)*dir,0,.035);
      box(door,M.fascia,0,1.083,.005,1.092,2.202,.09);
      box(door,M.trim,0,1.052,.045,.975,2.116,.065);
      plane(door,behindWindow(front?3:2),0,1.179,.081,front?.091:.826,front?1.13:1.689);
      box(door,'#726f65',dir*.39,1.042,.112,.12,.026,.067);
      box(door,M.blackMetal,dir*.851,1.9,.127,.136,.293,.156);
      box(door,M.bulb,dir*.851,1.753,.127,.103,.015,.122);
      if(front){
        box(door,'#979c98',0,2.401,.43,1.698,.069,.874);
        for(const s of [-1,1])rod(door,M.steel,[.73*s,2.727,.05],[.73*s,2.417,.764],.017,.017,6);
        box(door,M.render,0,-.114,.355,1.64,.177,.71);
        box(f,M.asphalt,dir*5.58,grade-.007,3.443,3.23,.03,5.067);
        box(f,M.render,dir*3.108,grade+.003,2.995,1.68,.041,5.986);
        box(f,M.render,dir*5.555,grade+.003,.46,3.226,.044,.912);
      }
      for(const [wx,width] of (front?[[1.212,1.19],[7.141,1.59]]:[[3.14,1.19],[5.501,1.59]])){
        const key=Math.floor(wx*17+x*x+dir);
        box(f,M.fascia,dir*wx,1.356,.033,width+.117,1.649,.067);
        otherWindow(f,dir*wx,1.356,.065,width,1.53,key);
      }
      for(const X of [8.616,.091]){
        const x=dir*X;
        rod(f,'#9b9e9a',[x,-.018,.123],[x,height-.586,.123],.047,.047,7);
        rod(f,'#9b9e9a',[x,height-.586,.123],[x,height-.144,.594],.047,.047,7);
      }
    }
  }
  block(n,M.screen,-9.52,-3.33,9.52,-.334,grade,-.049);
  for(const side of [-1,1]){
    doorstep(n,side*1.903,11.35,grade,-side,Math.abs(Math.floor(x))+side,shrub);
    otherWindow(group(n,side*8.705,0,6.052,side*90),0,1.358,0,1.402,1.521,Math.abs(Math.round(x))+side);
    const vent=group(n,side*4.467,profile.top-.287,4.904);
    box(vent,'#555455',0,.274,0,.389,.451,.469);
    box(vent,'#777673',0,.522,0,.452,.065,.536);
  }
  for(let i=0;i<23;i++)box(n,M.screen,0,.011+i*.075,-1.826,.056,.053,2.964);
}

// The later-phase land across the street stays open. Use low planting
// and a small screened refuse point at the shared parking entrance.
export function collectionPoint(g,grade){
  const n=group(g,17.528,grade,11.947,4.405);
  box(n,M.render,0,.016,0,1.97,.052,1.018);
  for(let i=0;i<3;i++){
    const p=group(n,(i-1)*.612,0,0);
    box(p,'#3f5046',0,.519,.012,.535,.913,.657,.041);
    box(p,i===1?'#716350':'#303931',0,.985,.013,.559,.059,.701,.018);
    box(p,'#374439',0,.902,-.342,.363,.067,.067);
    for(const s of [-1,1])disc(p,M.black,s*.198,.123,.241,.093,.052,9).rotation.z=Math.PI/2;
  }
  const cedar=wood('#948a73');
  for(const s of [-1,1])for(const t of [-1,1])box(n,'#54584c',s*.948,.636,t*.441,.069,1.229,.067);
  for(let i=0;i<12;i++){
    box(n,cedar,0,.147+i*.092,.473,1.963,.073,.031);
    for(const s of [-1,1])box(n,cedar,s*.978,.147+i*.092,0,.031,.073,.945);
  }
  shade(n,0,0,3.418,1.88,.063,.416);
}

// Beyond the south verge the diagram supplies footprints only.
function distantHouse(g,x,z,w,d,a,colour,grade,shrub,far){
  const seed=Math.floor(Math.abs(53*x+17*z)),rand=rng(seed);
  const p=group(g,x,grade-.023,z,a),siding=wood(colour,true);
  p.scale.set(w/10.43,.74+.234*rand(),d/6.55);
  const trim=seed%3===1?'#5c5b55':'#e6dfd1',gable='#494944';
  const felt=seed%4===0?'#6c4a3c':M.roof;
  box(p,siding,0,2.526,0,10.43,5.052,6.55);
  box(p,'#949791',0,.154,0,10.49,.308,6.59);
  box(p,gable,0,5.044,0,10.74,.147,6.96);
  box(p,'#5d6162',-2.95,6.31,.284,.522,.791,.575);
  box(p,'#4e4d49',-2.95,6.767,.284,.681,.095,.747);
  shade(p,0,0,19.561,12.871,.031,.517);
  for(const s of [-1,1]){
    const pitch=.39*s,roof=group(p,0,5.69,1.725*s);
    roof.rotation.x=pitch;
    box(roof,felt,0,0,0,11.156,.136,3.985);
    box(roof,gable,0,-.116,1.968*s,11.238,.177,.125);
    rod(roof,'#6e706e',[-5.583,-.089,2.071*s],[5.583,-.089,2.071*s],.078,.078,6);
    for(const dir of [-1,1]){
      box(roof,trim,dir*5.536,-.086,0,.117,.211,4.027);
      box(roof,gable,dir*5.555,.041,0,.138,.083,4.037);
      patch(p,siding,1,1,(u,v)=>[dir*5.209,5.012+(1.337-1.305*u)*v,s*u*3.277],[1.68,1.21],dir*s>0);
    }
    const e=group(p,5.22*s,0,0,s*90);
    if(far){
      plane(e,behindWindow(seed%4),0,3.692,.016,1.246,1.275);
      const f=group(p,0,0,s*3.276,s<0?180:0);
      for(const x of [-3.35,-.154,3.172])for(const y of [1.476,3.756]){
        box(f,trim,x,y,.038,1.562,1.507,.093);
        plane(f,behindWindow((seed+Math.floor(x+4))%4),x,y,.089,1.406,1.342);
      }
      continue;
    }
    otherWindow(e,1.127,3.786,0,1.067,1.345,seed+7);
    if(seed%3===1)otherWindow(e,-1.69,1.528,0,1.444,1.384,seed);
    const f=group(p,0,0,s*3.276,s<0?180:0);
    box(f,trim,0,2.75,.013,10.447,.074,.061);
    for(const dir of [-1,1]){
      rod(f,'#74736d',[dir*4.932,.044,.096],[dir*4.932,5.01,.096],.057,.057,7);
      box(f,trim,dir*5.193,2.639,.035,.119,4.72,.125);
    }
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      const at=2.572*(i-1.5);
      if(!j&&i===1){
        box(f,trim,at,1.247,.039,1.191,2.241,.105);
        box(f,seed%2?'#535c56':'#754e3c',at,1.265,.087,1.023,2.137,.109);
        plane(f,behindWindow(2),at,1.648,.148,.615,.711);
        box(f,'#505350',at,2.508,.407,1.739,.108,.899);
        box(f,M.render,at,.117,.412,1.649,.231,.837);
        box(f,M.render,at,.012,1.431,1.453,.029,1.203);
        box(f,M.blackMetal,at+.77,1.779,.082,.141,.35,.152);
        box(f,M.bulb,at+.77,1.595,.082,.126,.024,.138);
      }else otherWindow(f,at,1.55+2.246*j,.001,1.067+.19*((i+j+seed)%3),1.416,seed+3*i+j);
    }
    if(seed%2===0&&s===1){
      box(f,trim,2.591,2.802,.623,3.915,.129,1.252);
      box(f,trim,2.591,3.687,1.195,3.911,.071,.074);
      for(let j=0;j<17;j++)box(f,trim,.714+.233*j,3.227,1.195,.044,.917,.044);
      for(const edge of [.717,4.463])box(f,trim,edge,1.475,1.148,.111,2.93,.107);
    }
    // A non-uniform planted edge and an occasional short screen.
    for(let j=0;j<8;j++){
      const X=j<5?j*.951+.054:-4.41+(j-5)*.906;
      shrub(f,X,0,.693+.42*rand(),1.42+.32*rand(),.604+.731*rand(),rand,null,true);
    }
    if(seed%3!==0){
      const fence=group(f,4.874,0,1.57,90);
      for(let j=0;j<3;j++)box(fence,M.screen,(j-1)*1.369,.728,.006,.094,1.43,.094);
      for(let j=0;j<10;j++)box(fence,M.screen,0,.145+j*.131,0,2.79,.099,.063);
    }
  }
  p.traverse(o=>{if(o.isMesh)o.castShadow=false});
}

// The two-storey pairs have a kitchen and its two bedrooms facing the
// street. Each carport has a second space in front of it. The upper
// window offsets are scaled from the 102 m² plan, the trim from the
// street illustration. Just the envelope is modelled beyond 120.
function upperHomes(root,b,grade,shrub){
  const n=group(root,b.x,0,b.z,b.a),row=b.ids.length===3;
  const clap=row?'#c4c0af':'#935747',trim=row?'#aca895':'#814839';
  const w=b.w,d=b.d,eave=5.31,rise=2.06,side=wood(clap),fascia=wood(trim);
  block(n,side,-w/2,-d/2,w/2,d/2,grade,eave);
  block(n,M.render,-w/2-.022,-d/2-.025,w/2+.022,d/2+.025,grade-.05,.054);
  const mid=eave+rise,pitch=Math.atan2(rise,d*.5);
  for(const s of [-1,1]){
    const roof=group(n,0,mid,0);
    roof.rotation.x=s*pitch;
    const run=(d*.5+.38)/Math.cos(pitch);
    box(roof,M.roof,0,0,s*run*.5,w+.62,.176,run+.063);
    box(roof,fascia,0,-.116,s*run,w+.71,.224,.12);
    rod(roof,'#646463',[-w*.5-.34,-.143,s*(run+.12)],[w*.5+.34,-.143,s*(run+.12)],.078,.078,6);
    for(const dir of [-1,1]){
      box(roof,fascia,dir*(w+.62)*.5,-.05,s*run*.5,.135,.249,run+.08);
      patch(n,side,1,1,(u,v)=>[dir*w/2,eave-.024+v*(rise*(1-u)+.024),s*u*d/2],[2,1],dir*s>0);
    }
    const gable=group(n,s*w/2,0,0,s*90);
    if(!row)otherWindow(gable,0,4.099,.02,.78,1.31,b.ids[0]+3);
    box(gable,fascia,0,2.733,.023,d,.074,.068);
    const street=s>0,face=group(n,0,0,s*d/2,street?0:180);
    // Thin lower edges of the horizontal cladding, behind the trim.
    for(let j=1;j<34;j++)box(face,side,0,.09+j*.153,.005,w,.019,.02);
    box(face,fascia,0,2.733,.031,w,.081,.068);
    const guard=group(roof,0,.15,s*(run-.489));
    for(const y of [.041,.138])rod(guard,'#7c7c78',[-w*.497,y,0],[w*.497,y,0],.02,.02,6);
    for(let k=0;k<Math.floor(w/.791);k++)box(guard,M.blackMetal,-w*.46+k*.791,.046,0,.039,.185,.092);
    if(street)block(face,M.render,-w*.5+.09,0,w*.5-.09,3.096,grade-.062,grade+.011);
    for(let i=0;i<b.ids.length;i++){
      const sign=row?1:i?1:-1;
      const bay=b.edges[i+1]-b.edges[i],centre=(b.edges[i]+b.edges[i+1])*.5;
      const id=b.ids[i],small=row&&i===1,p=group(face,s*centre,0,0);
      if(street&&i>0){
        const strip=b.edges[i]+.063;
        box(face,fascia,strip,2.669,.034,.116,5.31,.103);
        rod(face,'#8e8377',[strip,grade,.162],[strip,eave-.27,.162],.046,.046,6);
      }
      // Horizontal timber reveals. Recess each window by the depth
      // of the painted board trim. The door canopy stays below the sill.
      const window=(x,y,W,H,key)=>{
        box(p,fascia,x,y,.048,W+.168,H+.145,.087);
        otherWindow(p,x,y,.089,W,H,id+key,false,true);
      };
      if(street){
        window(-sign*(small?1.182:.995),small?1.64:1.296,small?.67:1.83,small?.86:1.489,1);
        window(sign*(small?.931:1.275),4.076,1.208,1.35,3);
        window(-sign*(small?1.182:1.283),4.076,small?.693:1.208,1.35,5);
        const entry=group(p,sign*(small?.933:1.342),0,.03);
        box(entry,fascia,0,1.108,.039,1.191,2.225,.083);
        box(entry,M.trim,0,1.071,.09,1.017,2.138,.108);
        plane(entry,behindWindow(3),.006,1.286,.147,.089,1.163);
        box(entry,M.brushed,sign*.388,1.074,.167,.154,.034,.082);
        box(entry,M.roof,0,2.438,.433,1.65,.094,.934).rotation.x=.075;
        box(entry,M.render,0,-.111,.43,1.63,.213,.878);
        doorstep(p,-sign*(small?.86:1.051),.134,grade,-sign,id,shrub);
        box(entry,M.blackMetal,-sign*.763,1.859,.079,.153,.31,.152);
        box(entry,M.bulb,-sign*.763,1.696,.079,.11,.015,.128);
        box(p,'#60605d',0,mid-.08,-d*.445,.622,1.31,.445);
        box(p,'#797977',0,mid+.594,-d*.445,.68,.069,.506);
      }else{
        window(sign*.877,1.29,small?1.66:2.177,1.393,5);
        window(sign*1.042,4.076,1.235,1.35,6);
        window(-sign*1.121,4.076,1.231,1.35,7);
        box(p,M.trim,-sign*1.207,1.055,.187,1.052,2.147,.071);
        plane(p,behindWindow(2),-sign*1.207,1.163,.226,.863,1.653);
        box(p,M.screen,0,-.103,1.5,bay-.02,.13,2.99);
        if(i>0)for(let k=0;k<12;k++)box(p,M.screen,bay/2,.055+k*.144,1.514,.044,.126,3);
      }
    }
    for(const dir of [-1,1]){
      const x=dir*(w/2-.065);
      box(face,fascia,x,2.64,.027,.123,5.28,.071);
      rod(face,'#74736d',[x,grade,.165],[x,eave-.53,.165],.055,.055,7);
      rod(face,'#74736d',[x,eave-.53,.165],[x,eave-.32,.482],.055,.055,7);
    }
    if(!row){
      const carport=group(n,s*(w*.5+1.516),grade,0);
      box(carport,M.asphalt,0,.006,2.047,3.047,.042,12.14);
      box(carport,fascia,0,2.468,-1.462,3.16,.238,5.671);
      box(carport,M.roof,0,2.605,-1.462,3.236,.051,5.75);
      for(const z of [-4.064,-1.41,1.056])box(carport,fascia,s*1.302,1.208,z,.142,2.435,.166);
      shade(carport,0,-1.44,4.08,8.52,.04,.45);
    }
  }
  shade(n,0,0,w*1.53,d*1.61,grade+.003,.532);
}

function edging(g,grade,runs,shrub){
  const r=rng(6520);
  for(const [x,z,X,Z,height=.86] of runs){
    const len=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x)*180/Math.PI;
    const f=group(g,(x+X)/2,grade,(z+Z)/2,a);
    leafyCore(f,len,.79,height,Math.floor(2234+Math.abs(x*135+z*193)),true);
    const count=Math.ceil(len/.805);
    for(let i=0;i<count;i++){
      const dx=((i+.5)/count-.5)*len;
      shrub(f,dx,0,(r()-.5)*.109,1.055+r()*.206,height*(.928+.146*r()),r,null,true);
    }
    shade(f,0,0,len*1.53,1.86,.008,.28);
  }
}
function carPark(g,grade){
  polygonSlab(g,M.asphalt,sharedLot,grade-.036,grade+.009);
  for(const {x,z,a,count,depth,edges,covered} of [...parkingRows,...northParking]){
    const grid=group(g,x,grade,z,a);
    for(let i=0;i<=count;i++){
      // Dashed separators and end returns follow both sets of bays.
      for(let j=0;j<7;j++)box(grid,'#e1ddc7',edges[i],.012,depth*(j+.5)/7,.065,.004,Math.abs(depth)*.086);
      if(i<count)box(grid,'#e1ddc7',(edges[i]+edges[i+1])*.5,.012,depth,edges[i+1]-edges[i]-.072,.004,.061);
    }
    if(covered){
      const length=edges.at(-1);
      box(grid,M.roof,length*.5,2.699,depth*.5,length+.22,.092,5.27).rotation.x=.026;
      box(grid,M.clad,length*.5,2.516,depth*.5,length+.185,.257,5.187);
      for(const x of edges)for(const z of [-.205,-4.78])box(grid,M.fascia,x,1.228,z,.137,2.457,.137);
      for(let j=0;j<14;j++)box(grid,M.clad,length*.5,.294+.147*j,-.134,length,.109,.063);
      shade(grid,length*.5,-2.54,16.3,7.99,.018,.49);
    }
  }
  collectionPoint(g,grade);
}
export function quarter(g,back,grade,shrub){
  polygonSlab(g,M.asphalt,loop,grade-.041,grade+.012,[island]);
  polygonSlab(g,M.asphalt,northLot,grade-.045,grade+.009);
  for(const points of treeIslands)polygonSlab(g,M.lawn,points,grade-.04,grade+.065);
  carPark(g,grade);
  for(const b of homes){
    if(b.ids.includes(120))continue;
    if(b.storeys===1)northPair(g,b.x,grade,shrub);else upperHomes(g,b,grade,shrub);
  }
  polygonSlab(back,M.asphalt,approach,grade-.055,grade+.012);
  const path=material('cycle path',{map:M.asphalt.map,color:'#c8c0aa',roughness:.805},[1.69,1.69]);
  for(const p of perimeterPaths)polygonSlab(back,path,p,grade-.041,grade+.009);
  for(const [i,[x,z,w,d,a]] of existing.entries()){
    const rotate=w<d;
    distantHouse(back,x,z,rotate?d:w,rotate?w:d,rotate?a+90:a,i%2?'#d5c8ae':'#9e5944',grade,shrub,i>5);
  }
  // Paved links to the north parking, bin store, shared sheds and
  // pedestrian cut-through between the pairs. No buildings on later land.
  block(g,M.asphalt,-62.14,40.06,-59.04,46.56,grade-.04,grade+.009);
  for(const run of paths)polygonSlab(g,gravel(),run,grade-.062,grade+.018);
  for(const [i,points] of stores.entries())storeHouse(g,points,grade,i===stores.length-1);

  edging(g,grade,boundaries,shrub);
}
function gravel(){
  return material('pebble trail',{map:M.asphalt.map,color:'#e2d5b9',roughness:.921},[1.69,1.69]);
}
function storeHouse(g,points,grade,half){
  const [[x,z],[X,Z],[u,v],[p,q]]=points;
  const w=Math.hypot(X-x,Z-z),d=Math.hypot(p-x,q-z),breadth=half?w*.5:w;
  const base=group(g,(x+u)*.5,grade,(z+v)*.5,Math.atan2(z-Z,X-x)*180/Math.PI);
  const a=group(base,half?-w*.25:0,0,0);
  const t=breadth>3&&d<2?90:0;
  a.rotation.y=t*Math.PI/180;
  const W=t?d:breadth,D=t?breadth:d;
  box(a,M.render,0,.097,0,W,.233,D);
  box(a,M.clad,0,1.33,0,W,2.276,D);
  box(a,M.roof,0,2.492,0,W+.252,.151,D+.255).rotation.z=-.032;
  const n=W>3?2:1,step=W/n;
  for(let i=0;i<n;i++){
    const u=(i+.5)*step-W*.5;
    const wall=group(a,u,0,D*.5);
    box(wall,M.fascia,0,1.245,.033,1.151,2.164,.097);
    box(wall,M.trim,0,1.24,.088,.983,2.066,.054);
    box(wall,M.brushed,.354,1.244,.157,.171,.033,.08);
    for(const s of [-1,1])box(wall,M.fascia,s*step*.496,1.357,.008,.075,2.255,.067);
  }
  shade(a,0,0,W*1.56,D*1.61,.011,.443);
}
// Small cues at walking height from the street illustration. Vary them
// between houses while keeping the doors, carports and paths unobstructed.
function doorstep(n,x,z,grade,dir,id,shrub){
  const p=group(n,x,grade+.027,z),r=rng(id*5983);
  const timber=wood(id%2?'#9c7d5d':'#99765a');
  const X=dir*.83;
  if(id%4!==1){
    const b=group(p,0,0,.4);
    for(const s of [-1,1])for(const t of [-1,1])box(b,M.blackMetal,s*.507,.219,t*.173,.047,.438,.048);
    for(let i=0;i<4;i++)box(b,timber,0,.458,.123*(i-1.5),1.175,.041,.111);
    for(const s of [-1,1])box(b,M.blackMetal,s*.507,.62,-.197,.05,.548,.046);
    for(let j=0;j<3;j++)box(b,timber,0,.6+j*.119,-.18,1.169,.1,.047);
    shade(b,0,0,1.729,.93,.005,.53);
  }
  const pot=id%3===0?M.render:wood('#ab7560');
  cyl(p,pot,X,.214,.377,.235,.159,.403,14);
  disc(p,'#493522',X,.42,.377,.202,.021,14);
  shrub(p,X,.379,.377,.695,.475+r()*.464,r,null,true);
  shade(p,X,.377,.766,.738,.008,.51);
}
