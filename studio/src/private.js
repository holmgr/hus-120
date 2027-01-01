import {delta,planFor} from './survey.js';
import {objectAt} from './objects.js';
import {stitches} from './tailoring.js';
import {creases,stitched,coverShape} from './textiles.js';
import {keyboard,accessories} from './worktop.js';
import {cyclingRoom,smallRoom} from './ride-room.js';
import {workstations} from './seats.js';
import * as T from 'three';
import {mirror} from './reflections.js';
import {M,cloth,sateen,material,paint,ceramic,glow,wood,rng,picture} from './materials.js';
import {group,mesh,memo,box,block,cyl,disc,rod,ring,curve,ball,shade,turn,patch,seam,legs,V,plane} from './geometry.js';
import {PI,rad,clamp,W,H} from './site.js';
import {swatchKey,palette,color} from './design.js';
import {plant,bouquet,votive,vase,fruit,books,slats,art,planter,rug,hangPanels,paperLamp} from './decor.js';
import {softbox,pillow,blanket} from './seating.js';

function sconce(g,x,y,z){
  const q=group(g,x,y,z);
  disc(q,M.blackMetal,0,0,.026,.057,.058).rotation.x=PI/2;
  rod(q,M.blackMetal,[0,.012,.044],[0,.055,.175],.009);
  const a=group(q,0,.01,.16,0);a.rotation.x=-.57;a.rotation.z=x<0?.59:-.59;
  cyl(a,M.blackMetal,0,0,0,.041,.067,.135);
  disc(a,M.bulb,0,-.071,0,.049,.004).userData.socket=x<0?18:19;
}
export function quilt(g,w,d,tint,tucked=false,linen=false){
  const fabric=linen?material('washed'+tint,{color:tint,map:cloth(tint).map,roughness:.982,side:T.DoubleSide}):sateen(tint);
  const {width,length,path}=coverShape(w,d,tucked,linen);
  function sheet(n,m,sampler,height,shade){
    const {geometry}=patch(g,fabric,n,m,sampler,[width/.48,height/.48],true);
    if(shade)stitched(geometry,n,m,shade);
    // Keep the subtle alternating warp of the satin horizontal, even
    // around the foot of the bed.
    const uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      uv.setXY(i,v+.012*Math.sin(7*u+v)+.007*Math.cos(v*10+3*u),u);
    }
  }
  sheet(184,143,path,length,(u,v)=>1-.12*Math.exp(-1500*(v-.115-.024*Math.sin(9*u))**2)-.14*Math.exp(-35*v));
  const piping=cloth(tint);
  for(const end of [0,1])for(const axis of [0,1]){
    const hem=(u,v)=>{
      const a=axis?u:end,b=axis?end:u,round=Math.sin(v*PI)*.012*(2*end-1);
      const [x,y,z]=path(a,b,.039*v);
      return [x+(axis?0:round),tucked?y+(.559-y)*v:y,z+(axis?round:0)];
    };
    const {geometry}=patch(g,fabric,140,6,hem,[(axis?width:length)/.48,.133]);
    stitched(geometry,140,6,(u,v)=>1-.34*v);
    curve(g,piping,Array.from({length:121},(_,i)=>hem(i/120,.38)),.0029,138,4);
  }
  // An uneven turn-back, rolled under at both edges. Follow the actual
  // surface so the little fold does not float over the two side drops.
  const fold=(u,v)=>{
    const depth=.111+.019*Math.sin(u*10+.4)+.007*Math.sin(u*19-1);
    const lift=.002+(.026+.007*Math.cos(31*u+v*6)+.005*Math.sin(48*u-v))*Math.pow(Math.sin(v*PI),.56);
    const [x,y,z]=path(u,depth*v,-lift);
    return [x,y,z-.016*Math.sin(v*2*PI)];
  };
  sheet(150,21,fold,.12*length,(u,v)=>1-.17*v**7);
  curve(g,piping,Array.from({length:137},(_,i)=>fold(i/136,.966)),.0026,150,5);
  stitches(g,piping,Array.from({length:158},(_,i)=>fold(i/157,.913)),[0,1,0],.0066,.00071);
  return path;
}
export {readingLights} from './lighting.js';
import {readingLights} from './lighting.js';
export function bed(g,p,c){
  const {w,d}=p,tint=p.guest?color(c,'guestLinen'):color(c,'bedlinen'),base=cloth('#e2d9cf');
  const malm=p.sku==='malm';
  shade(g,0,0,w*1.33,d*1.26,.023,.264);
  if(malm){
    const oak=wood('#d7c6a9');
    box(g,oak,0,.50,-d/2+.033,w,1,.066,.005);
    box(g,oak,0,.19,d/2-.022,w,.38,.044,.004);
    for(const i of [-1,1])box(g,oak,i*(w/2-.037),.302,0,.074,.182,d-.028,.005);
  }else{
    legs(g,M.ash,w-.162,d-.175,.007,.176,.041,.026);
    box(g,base,0,.255,.019,w,.295,d-.065,.058,3);
    seam(g,base,0,.277,.019,w+.005,d-.061,.056,.003);
  }
  box(g,cloth('#f2efe9'),0,.473,.034,w-.024,.202,d-.095,.072,3);
  seam(g,cloth('#d8c7ae'),0,.539,.034,w-.029,d-.109,.089,.005);
  if(!malm)softbox(g,base,0,.663,-d/2+.077,w+.024,1.128,.134,.054,.011,true);
  const lights=readingLights(p,c);
  if(!malm)for(let i=0;i<3;i++)for(let j=0;j<9;j++){
    const X=(j-4+(i%2?.5:0))*(w+.024)/9;
    if(Math.abs(X)>w*.456)continue;
    ball(g,cloth('#ad9b89'),X,.566+i*.298,-d/2+.132,.013,.013,.013,12);
  }
  const linen=!p.guest&&!!c.bedCover;
  for(const i of [-1,1]){
    const x=w*.236*i,z=-d/2;
    const a=pillow(g,x,.806,z+.331,w*.472,.528,'#fffdf9',-.22,i*.045,false,.112);
    const mid=pillow(g,x,.774,z+.456,w*.421,.474,linen?tint:sateen(tint),-.293,-i*.066,false,.097);
    const b=pillow(g,x*.93,.786,z+.63,w*.352,.407,linen?cloth(tint):sateen(tint),-.29,i*.061,false,.119);
    a.rotation.y=i*.081;mid.rotation.y=-i*.054;b.rotation.y=i*.118;
    if(lights)sconce(g,lights.x*i,1.178,lights.z);
  }
  const path=quilt(g,w,d,tint,false,linen);
  if(!p.guest&&c.bedCover===2)footBlanket(g,path,w,tint);
}
export function bedside(g,p,c){
  const {w,d}=p;
  legs(g,M.trim,w-.046,d-.049,.009,.489,.019,0,true);
  box(g,M.trim,0,.096,0,w-.044,.038,d-.042,.004);
  box(g,'#e1ded5',0,.466,0,w,.149,d,.005);
  box(g,M.trim,0,.478,d/2+.005,w-.035,.115,.023,.005);
  disc(g,M.brass,0,.479,d/2+.031,.014,.026).rotation.x=PI/2;
  box(g,M.trim,0,.561,0,w+.011,.041,d+.01,.004);
  if(p.id==='nightL'){votive(g,-w*.16,.582,0,1.09);votive(g,.054,.583,.04,.725)}
  else objectAt(g,'porcelain',0,.5815,0,.221,103);
  shade(g,0,0,w*1.25,d*1.25);
}
export function daybed(g,p,c){
  const {w,d}=p;
  const tint=color(c,'guestLinen');
  shade(g,0,0,w*1.25,d*1.43,.026,.47);
  box(g,M.oak,0,.208,0,w,.344,d,.031);
  box(g,M.pale,0,.559,-d/2+.048,w,.539,.092,.032);
  softbox(g,cloth('#f2eade'),0,.436,.027,w-.079,.201,d-.088,.071,.011);
  for(const i of [-1,1]){
    box(g,M.pale,i*(w/2-.035),.484,0,.072,.536,d,.017);
    box(g,M.pale,i*w/4,.219,d/2,w/2-.032,.25,.021,.004);
    ball(g,M.black,i*w/4,.242,d/2+.023,.022,.021,.019);
    pillow(g,i*w*.30,.745,-.202,.593,.498,tint,-.255,i*.044,false,.121);
  }
  pillow(g,.052,.708,-.164,.42,.405,'#c89e84',-.19,-.12,true,.108);
  blanket(g,-.43,.555,-.048,.62,.56,.272,tint);
}
function chairAtDesk(g,x,z,a){
  const p=group(g,x,0,z,a);
  const ivory=cloth('#e2d9c7',true);
  for(let i=0;i<5;i++){
    const a=PI*2*i/5,X=Math.sin(a)*.281,Z=Math.cos(a)*.281;
    const foot=group(p,X,0,Z,i*72+27);
    const spoke=group(p,0,.097,0,i*72);
    box(spoke,M.trim,0,0,.146,.044,.035,.28,.014,3).rotation.x=.132;
    disc(foot,M.brushed,0,.062,0,.012,.029,15);
    disc(foot,M.base,0,.044,0,.022,.021,17);
    for(const s of [-1,1]){
      const axle=s*.014;
      disc(foot,'#52514d',axle,.032,.011,.029,.017,23).rotation.z=PI/2;
      disc(foot,M.trim,axle+s*.008,.032,.011,.024,.004,23).rotation.z=PI/2;
      disc(foot,M.brushed,axle+s*.012,.032,.011,.006,.003,14).rotation.z=PI/2;
    }
    shade(foot,0,.011,.089,.092,.002,.469);
  }
  disc(p,M.trim,0,.126,0,.057,.058);
  cyl(p,M.chrome,0,.277,0,.021,.031,.336,14);
  cyl(p,M.trim,0,.331,0,.038,.049,.153,18);
  box(p,M.base,0,.416,0,.311,.043,.202,.014);
  rod(p,M.brushed,[.083,.41,-.062],[.211,.398,-.104],.009);
  box(p,M.trim,.217,.398,-.105,.056,.021,.042,.009);
  softbox(p,ivory,0,.478,0,.48,.115,.455,.072,.016);
  const spine=softbox(p,ivory,0,.775,.217,.437,.565,.133,.066,.028);
  spine.rotation.x=.126;
  const edge=cloth('#bfb39f');
  seam(p,edge,0,.481,0,.482,.456,.067,.0028);
  const border=group(p,0,.775,.217);border.rotation.x=.126+PI/2;
  seam(border,edge,0,0,0,.442,.565,.066,.0027);
  for(const s of [-1,1])rod(p,M.base,[s*.136,.418,.058],[s*.136,.589,.215],.017);
  for(const s of [-1,1]){
    curve(p,M.trim,[[s*.184,.433,0],[s*.276,.466,.016],[s*.27,.644,.001],[s*.244,.657,-.037]],.016,10,6);
    box(p,M.base,s*.256,.662,0,.065,.044,.232,.021,2);
  }
  shade(p,0,0,.76,.76,.012,.23);
}
function monitor(g,x,y,z,laptop=false){
  const p=group(g,x,y,z);
  if(!laptop){
    disc(p,M.black,0,.009,0,.124,.018);
    disc(p,M.blackMetal,0,.021,0,.118,.008);
    disc(p,M.blackMetal,0,.209,-.017,.018,.413);
    box(p,M.black,0,.377,.026,.659,.389,.036,.012,2);
    box(p,M.tv,0,.38,.046,.64,.362,.008,.003);
    box(p,'#e3cfb6',.256,.191,.043,.009,.003,.006);
    mirror(p,0,.38,.0506,.638,.36,'tv');
    curve(p,M.black,[[-.062,.279,-.006],[-.045,.144,-.027],[-.079,.024,-.062],[-.125,.003,-.147],[-.2,.003,-.22]],.003);
    ring(p,M.blackMetal,-.2,.001,-.216,.026,.004);
    disc(p,'#1d1b19',-.2,.0007,-.216,.026,.0014);
  }else{
    box(p,M.brushed,0,.079,.095,.34,.018,.221,.008);
    keyboard(p,0,.088,.061,.295,.105,false,true);
    box(p,'#777876',0,.0883,.156,.138,.0008,.076,.00034);
    box(p,M.brushed,0,.0888,.156,.136,.00065,.074,.0003);
    for(const side of [-1,1]){
      const x=side*.16;
      box(p,'#626565',x,.0886,.067,.008,.0014,.095,.00044);
      box(p,M.blackMetal,side*.17,.08,.019,.001,.004,.014);
    }
    curve(p,'#dcdcd7',[[-.168,.08,.028],[-.203,.08,.028],[-.24,.037,-.031],[-.227,.004,-.114],[-.146,.004,-.187]],.0024,18,6);
    ring(p,M.brushed,-.146,.001,-.187,.023,.003);
    disc(p,'#39362d',-.146,.0007,-.187,.023,.0014);
    const lid=group(p,0,.084,-.007);lid.rotation.x=-.219;
    box(lid,M.brushed,0,.11,0,.34,.223,.014,.006);
    box(lid,M.tv,0,.11,.008,.326,.208,.006);
    mirror(lid,0,.11,.0117,.325,.206,'tv');
    disc(lid,M.black,0,.218,.008,.002,.001,8).rotation.x=PI/2;
    for(const i of [-1,1]){
      rod(p,M.steel,[i*.116,.009,.153],[i*.116,.074,.02],.012);
      box(p,M.brushed,i*.116,.005,.066,.048,.01,.217,.004);
      box(p,M.brushed,i*.116,.065,.09,.027,.012,.19,.004);
    }
  }
}
function shelves(g,w,y,seed=8){
  const h=.695,d=.251;
  const p=group(g,0,y,0);
  const n=w>1.7?3:2;
  for(let i=0;i<n;i++){
    const x=(i/(n-1)-.5)*(w-.055);
    for(let j=0;j<10;j++)rod(p,M.black,[x,h*j/9,.01],[x,h*j/9,d],.0032,.0032,6);
    for(const z of [.01,d])rod(p,M.black,[x,0,z],[x,h,z],.005);
  }
  for(const yy of [.121,.592])box(p,M.black,0,yy,.13,w,.023,d,.006);
  const usable=w-.068;
  books(p,-usable/2+.031,.133,.123,usable*.235,.256,seed);
  const label=picture('storage card',(g,w,h)=>{
    g.fillStyle='#ded9ca';g.fillRect(0,0,w,h);g.fillStyle='#4a4442';
    g.textAlign='center';g.font='41px Georgia';g.fillText('A R K I V',w*.5,h*.71);
  },260,82);
  for(let i=0;i<(n===3?4:2);i++){
    const x=(i-(n===3?1.5:.5))*.337;
    const bin=group(p,x,.604,.129,(i%3-1)*1.39);
    const cover=cloth(i%2?'#55554c':'#353734');
    box(bin,cover,0,.098,0,.291,.194,.218,.004);
    box(bin,cover,0,.19,0,.296,.026,.223,.003);
    box(bin,M.brushed,0,.095,.111,.077,.031,.006,.002);
    plane(bin,label,0,.095,.1148,.067,.022);
    for(const s of [-1,1])ball(bin,M.chrome,s*.035,.094,.115,.0022,.0023,.0012,7);
    shade(bin,0,0,.362,.247,.001,.31);
  }
  // Two-piece printer with a paper tray and a recessed opening.
  const printer=group(p,w*.273,.133,.142);
  box(printer,M.base,0,.073,0,.312,.144,.247,.014,3);
  box(printer,M.black,0,.078,.12,.258,.073,.021,.004);
  box(printer,'#151616',0,.088,.129,.247,.039,.008,.003);
  box(printer,'#c7c7c2',0,.029,.125,.253,.023,.013,.003);
  box(printer,M.smoked,0,.144,0,.30,.008,.239,.002);
  box(printer,M.trim,0,.16,.001,.31,.026,.242,.007,3);
  box(printer,'#525655',-.08,.127,.125,.104,.018,.006,.002);
  for(let i=0;i<3;i++)disc(printer,M.brushed,-.114+i*.013,.127,.13,.0034,.002,10).rotation.x=PI/2;
  box(printer,'#eee9df',0,.055,.139,.223,.004,.089,.001);
  box(printer,M.trim,0,.0575,.143,.21,.002,.085,.0006).rotation.y=.03;
  plant(p,-.107,.133,.119,.243,'pale','ficus',98);
}
export function desk(g,h,p,c){
  const compact=p.sku==='linnmon',alex=p.sku==='lagkapten',oak=p.sku==='mittzon';
  const {w,d}=p,top=alex||compact?M.base:wood(oak?'#c5a070':color(c,'deskTop')),n=p.k==='pair'?2:1,depth=alex||compact?.60:oak?.80:Math.min(d*.574,.795);
  if(compact||alex)g.scale.y=(compact?.74:.73)/.7725;
  const z=-d/2;
  box(g,top,0,.749,z+depth/2,w,.047,depth,.006);
  if(compact){
    for(const z0 of [.073,.519])for(const side of [-1,1])disc(g,M.base,side*(w/2-.063),.36,z+z0,.023,.724,18);
  }else if(alex){
    const x=-w*.5+.192;
    box(g,'#d7d4cf',x,.368,z+.302,.36,.723,.565,.003);
    for(let i=0;i<5;i++){
      const y=.099+.14*i;
      box(g,M.base,x,y,z+.591,.359,.136,.017,.003);
      box(g,'#6d6c68',x,y+.055,z+.598,.089,.015,.006,.003);
    }
    for(const at of [.067,.531])disc(g,M.base,w/2-.064,.36,z+at,.023,.722,18);
  }else for(const i of [-1,1]){
    box(g,M.blackMetal,i*(w/2-.079),.382,z+depth*.51,.056,.692,.066,.011);
    box(g,M.blackMetal,i*(w/2-.079),.039,z+depth*.494,.079,.053,depth*.888,.011);
  }
  if(n===2){
    box(g,'#292929',0,.359,z+.403,.326,.709,.55,.009);
    for(let i=0;i<5;i++){
      box(g,'#393938',0,.119+i*.129,z+.688,.326,.119,.022,.004);
      box(g,M.black,0,.16+i*.129,z+.706,.117,.017,.008,.004);
    }
    const pc=group(g,-w/2+.247,0,z+.389);
    box(pc,M.black,0,.254,0,.221,.481,.467,.012);
    for(let i=0;i<8;i++)box(pc,M.walnut,-.084+.024*i,.245,.242,.014,.407,.013,.002);
    shade(pc,0,0,.32,.56);
  }
  for(const [index,station] of workstations(p).entries()){
    const {x,laptop:lap}=station;
    monitor(g,x,.7726,station.screen,lap);
    accessories(g,x,.7726,z,depth,w/n,lap);
    const lx=x+(lap?1:-1)*Math.min(.398,w/n*.347);
    disc(g,M.trim,lx,.786,z+.197,.063,.026);
    shade(g,lx,z+.197,.185,.182,.7733,.45);
    curve(g,'#d7d2ca',[[lx,.778,z+.145],[lx-.04,.777,z+.086],[lx-.012,.775,z+.046],[lx+.06,.774,z+.024],[lx+.06,.744,z+.01]],.0024,18,5);
    disc(g,M.brushed,lx-.038,.801,z+.215,.008,.005,14);
    rod(g,M.base,[lx,.78,z+.194],[lx,1.128,z+.157],.013);
    rod(g,M.trim,[lx,1.128,z+.157],[lx+.032,1.335,z+.34],.012);
    const hood=group(g,lx+.032,1.332,z+.377);hood.rotation.x=-.682;
    turn(hood,M.trim,0,0,0,[[.079,-.042],[.083,-.042],[.082,-.034],[.049,.037],[.035,.045],[.011,.045],[0,.044]],32);
    turn(hood,M.base,0,0,0,[[0,.041],[.031,.041],[.046,.035],[.079,-.04],[.079,-.042]],32);
    ball(hood,M.bulb,0,-.013,0,.026,.032,.026,16);
    const socket=g.userData.sockets?.[index]??-1;
    hood.userData.socket=socket;
    hood.userData.lights=[{at:V(0,-.043,0),axis:V(0,-1,0),power:-1,socket}];
    disc(hood,M.brushed,0,.044,0,.019,.012);
    chairAtDesk(g,x,station.z,station.angle);
  }
  const alongWall=p.id==='mainDesk'&&Math.abs(p.a-90)<.5&&p.x-d/2<.15;
  if(c.storage&&p.id==='mainDesk'&&c.cycleRoom===1&&p.a%360===0&&Math.abs(p.z-d/2-8.7+delta(c,'guest'))<.153){
    const rack=group(h,0,0,8.743-delta(c,'guest')-p.z);
    shelves(rack,w*.869,1.425);
  }
  if(c.storage&&alongWall){
    const rack=group(h,0,0,-p.x+.028);
    shelves(rack,w*.869,1.425);
  }
  if(p.id==='secondDesk'||n===1)plant(g,w*.371,.775,z+.16,.257,'pale','ficus',85);
}
export function otherPiece(g,h,p,c){
  const {w,d,k}=p;
  if(k==='bed')return bed(g,p,c);
  if(k==='bedside')return bedside(g,p,c);
  if(k==='single')return daybed(g,p,c);
  if(k==='pair'||k==='desk')return desk(g,h,p,c);
  if(k==='pouf'){
    cyl(g,cloth('#b5957d'),0,.219,0,w*.5,w*.487,.424);
    disc(g,cloth('#c49d7d'),0,.425,0,w*.495,.052);
    ring(g,'#9b795a',0,.409,0,w*.50,.005);
    shade(g,0,0,w*1.54,d*1.51);
  }
  if(k==='sideboard'){
    legs(g,M.black,w-.116,d-.064,.009,.325,.013,.012);
    box(g,M.walnut,0,.519,0,w,.443,d,.01);
    for(let i=0;i<3;i++){
      const x=w*(i-1)/3;box(g,wood(i===1?'#ab7351':'#a66c43'),x,.519,d/2,w/3-.01,.392,.022,.003);
      ball(g,M.black,x+w*.116,.52,d/2+.02,.011);
    }
    bouquet(g,-w*.298,.747,.017,.403,false);plant(g,w*.289,.749,0,.288,'pale','ficus');
    shade(g,0,0,w*1.35,d*1.69);
  }
  if(k==='bench'){
    const outside=p.x>W||p.z<0||p.z>10.9;
    const oak=outside?M.teak:M.ash;
    legs(g,oak,w-.098,d-.083,.007,.431,.031,.007,true);
    for(let i=0;i<5;i++)box(g,oak,0,.428,(i-2)*d/5,w,.041,d/5-.007,.003);
    if(!outside){
      for(let i=0;i<4;i++)box(g,oak,0,.126,(i-1.5)*d/4,w-.103,.026,d/4-.018,.004);
      softbox(g,cloth('#aea092'),0,.484,0,w-.03,.079,d-.009,.021,.006);
    }
    shade(g,0,0,w*1.3,d*1.46);
  }
}


export function hanging(g,x,y,z,tint,length,wide=.42){
  const p=group(g,x,y,z);
  curve(p,M.chrome,[[-.032,-.04,0],[-.018,.019,0],[.022,.025,0],[.036,-.02,0],[0,-.074,0]],.004,10);
  rod(p,M.oak,[0,-.07,0],[-wide/2,-.149,0],.011);
  rod(p,M.oak,[0,-.07,0],[wide/2,-.149,0],.011);
  const m=material('coat'+tint,{color:tint,map:cloth(tint).map,side:T.DoubleSide});
  const seed=Math.floor(x*1340+y*310+z*28),angle=Math.sin(seed)*.067;
  const random=rng(seed);
  p.rotation.y=angle;
  const wrinkles=creases(wide,length,seed+7,[[11,.24,.029,.010,1.44]]);
  const sleeve=length*.583,phase=7*random();
  const surface=(u,v,s)=>{
    const lateral=2*u-1,span=.97+.06*Math.cos(v*6+phase*.21);
    const fold=(.012*Math.sin(21*u+v+phase)+.005*Math.sin(34*u-4*v))*(1-v**4);
    return [.5*lateral*wide*span*(1-.12*v**5),
      -length+(length-.102)*v-.064*Math.abs(lateral)**1.17*v**4+.011*Math.sin(u*11)*(1-v),
      s*(.034+fold+wrinkles(u,v))*(1-.37*lateral**4)];
  };
  for(const s of [-1,1]){
    patch(p,m,24,17,(u,v)=>surface(u,v,s),[wide/.29,length/.29],s<0);
    const arm=(u,v)=>{
      const theta=u*PI*2,r=(.067-.018*v)*(1+.075*Math.cos(16*v+theta*2+phase));
      return [s*(wide*(.38+.137*v)+.017*Math.sin(4*v))+r*Math.cos(theta),
        -.165-sleeve*v-.033*Math.cos(theta)*s*(1-v)**5,
        .007+.012*Math.sin(6*v+phase)+.81*r*Math.sin(theta)];
    };
    patch(p,m,12,15,arm,[1.12,2.1]);
    curve(p,m,Array.from({length:14},(_,j)=>arm(j/14,.966)),.0037,16,4,true);
    const lapel=(u,v)=>{
      const [a,b,c]=surface(.5+s*(.162*u+.05)*(1-v),.995-.281*v,1);
      return [a,b,c+.004+.013*Math.sin(u*PI)];
    };
    patch(p,m,6,9,lapel,[.3,.7]);
    curve(p,m,Array.from({length:21},(_,j)=>surface(j/20,0,s)),.0025,22,4);
  }
  if(random()>.42)for(let i=0;i<5;i++){
    const [X,Y,Z]=surface(.503,.19+i*.134,1);
    disc(p,M.walnut,X,Y,Z+.002,.008,.003,9).rotation.x=PI/2;
  }
  curve(p,m,Array.from({length:21},(_,j)=>surface(.492,j/20,1)),.0034,23,4);
}
// Fabric boxes. The lid, piping and loop share the selected linen finish.
export function storageBin(parent,bins,x,y,z,w,h,d,angle){
  const g=group(parent,x,y,z,angle);
  const lip=Math.min(.042,h*.14),top=h/2-lip;
  box(g,bins,0,-lip*.43,0,w,h-lip,d,.011,2);
  box(g,bins,0,(h-lip)/2,0,w+.011,lip-.002,d+.011,.007,2);
  seam(g,bins,0,top+.006,0,w+.01,d+.01,.013,.0024);
  seam(g,bins,0,-h/2+.011,0,w,d,.012,.0017);
  const strap=material('leather pull',{color:'#8b5636',roughness:.52});
  const edge=d*.5;
  patch(g,strap,14,2,(u,v)=>[(u-.5)*.136,.008+(v-.5)*.026-.008*Math.sin(u*PI),edge+.002+.023*Math.sin(u*PI)**2],[1,1]);
  for(const s of [-1,1]){
    ball(g,M.brass,.06*s,.008,edge+.004,.004,.004,.003,8);
    rod(g,bins,[s*(w*.5-.004),top,edge-.002],[s*(w*.5-.004),-h/2+.008,edge-.002],.0023);
  }
  shade(g,0,0,w*1.35,d*1.35,-h/2+.002,.28);
}
function closet(l,h,c){
  const use=c.closetUse,bins=cloth(color(c,'closetBins'));
  for(const z of [3.341,3.966,4.658]){
    box(h,M.trim,.021,1.261,z,.032,2.321,.036);
    rod(h,M.brushed,[.015,2.031,z],[.519,2.031,z],.007);
  }
  for(const y of [2.064, ...(use===1?[.38,.784,1.18,1.62]:[])]){
    for(let i=0;i<14;i++)rod(h,M.base,[.04+.033*i,y,3.284],[.04+.033*i,y,4.91],.006);
    rod(h,M.brushed,[.504,y+.022,3.286],[.504,y+.022,4.91],.014);
    for(let i=0;i<3;i++){
      const z=3.569+i*.527;
      storageBin(h,bins,.247,y+.154,z,.447,.291,.418,90);
    }
  }
  if(use!==1){
    rod(h,M.chrome,[.268,1.883,3.277],[.268,1.883,4.868],.018);
    const colors=['#30343a','#78736a','#efe6cf','#b8a18e','#936742','#34463b','#e2d9c8'];
    const p=group(h,.268,0,4.8,90);
    for(let i=0;i<10;i++)hanging(p,.17+i*.125,1.879,0,colors[i%colors.length],.893+i%4*.113);
  }
  if(use===2){
    for(let i=0;i<3;i++){
      storageBin(l,bins,.262,.185,3.522+.489*i,.396,.349,.417,90);
    }
  }
  for(const y of [.66,1.11,1.58]){
    box(h,M.trim,.917,y,4.825,.823,.029,.306);
    storageBin(h,bins,.947,y+.127,4.81,.514,.221,.275,180);
  }
}
function wallPlate(parent,x,z,a,rocker=false){
  const p=group(parent,x,rocker?1.008:.267,z,a);
  const width=rocker?.086:.148;
  box(p,'#d0cdc5',0,0,.005,width,.085,.011,.005);
  box(p,M.trim,0,0,.011,width,.083,.012,.005);
  if(rocker){
    box(p,M.base,0,0,.017,.063,.064,.005,.002);
    box(p,M.trim,0,0,.021,.058,.06,.008,.003).rotation.x=.075;
  }else for(const s of [-1,1]){
    disc(p,'#dfddd6',s*.032,0,.017,.020,.002,24).rotation.x=PI/2;
    ring(p,M.trim,s*.032,0,.019,.022,.0031,true);
    for(const r of [-1,1])disc(p,'#524d43',s*.032+r*.009,0,.0185,.0025,.001,8).rotation.x=PI/2;
  }
}
// A stack of shaped rings follows the sole, then sweeps up over the
// instep to a recessed heel. Use the same surface to place the laces.
export function trainers(rack,index){
  const pair=index>>1,side=index%2?1:-1;
  const g=group(rack,(pair-.5)*.303+.069*side,.114,.009+[.005,0,-.013,.002][index],[-5,3,-2,6][index]);
  if(pair)g.scale.setScalar(.91);
  const suede=cloth(pair?'#b8a487':'#3e4041'),rubber=pair?'#e3d6c1':'#e9e5db',tie=pair?'#f0e2d0':'#95938c';
  const loop=(t,[z,w,l,y,slope=0,bow=0])=>{
    const f=Math.cos(t),r=Math.sin(t);
    const depth=Math.sign(f)*Math.abs(f)**.78;
    return [
      w*(1+.11*depth)*Math.sign(r)*Math.abs(r)**.81+side*.004*(1-depth*depth),
      y+f*slope+Math.max(f,0)**5*bow,z+l*depth
    ];
  };
  const bands=(m,rows)=>patch(g,m,20,rows.length-1,(u,v)=>loop(2*PI*u,rows[Math.round(v*(rows.length-1))]),[.95,.36]);
  const lip=[0,.049,.138,.027,-.004,.012];
  bands(rubber,[[0,0,0,.002],[0,.047,.135,.001,0,.015],[0,.052,.141,.006,0,.014],
    [0,.052,.141,.022,-.003,.013],lip]);
  const rows=[lip,[0,.048,.137,.04,-.006,.002],[-.006,.046,.128,.057,-.012],[-.023,.041,.09,.078,-.019],
    [-.038,.036,.068,.096,-.009],[-.056,.032,.053,.105,.009],[-.063,.026,.047,.106,.007]];
  bands(suede,rows);
  bands(pair?'#66503c':'#26232a',[rows[6],[-.063,.024,.044,.099,.006],[-.063,.022,.04,.063],[-.063,0,0,.062]]);
  const edge=(row,col,w)=>curve(g,col,Array.from({length:20},(_,i)=>loop(2*PI*i/20,row)),w,34,5,true);
  edge([0,.052,.141,.017,-.002,.013],pair?'#b7a792':'#96958c',.0011);
  edge(rows[6],suede,.0027);
  for(let k=0;k<4;k++){
    const pts=[];
    for(const a of [-.48,0,.48]){
      const f=2.9+k*.47+a*.275,lo=Math.floor(f),p=loop(a,rows[lo]),q=loop(a,rows[lo+1]);
      pts.push(p.map((v,i)=>v+(q[i]-v)*(f-lo)+(i===1?.0023:0)));
    }
    curve(g,tie,pts,.0022,6,5);
  }
  shade(g,0,0,.156,.35,.0016,.56);
}
function hall(l,h,c){
  wallPlate(h,2.50+delta(c,'study'),8.805,90,true);
  wallPlate(l,2.50+delta(c,'study'),9.273,90);
  slats(h,swatchKey(c,'hallPanel'),4.49,9.811-delta(c,'guest')/2,-90,2.137+delta(c,'guest'));
  if(c.mirror){
    const g=group(h,4.44,1.517,9.365,-90);
    disc(g,M.black,0,0,.007,.356,.023,56).rotation.x=PI/2;
    mirror(g,0,0,.036,.673,.673,'round');
    disc(g,material('hallMirror',{color:'#d2d7d2',roughness:.137,metalness:.655}),0,0,.026,.338,.018,56).rotation.x=PI/2;
  }
  const rack=group(h,4.43,0,10.48,-90);
  for(let i=0;i<4;i++)rod(rack,M.brushed,[-.354,1.816,.066+i*.076],[.354,1.816,.066+i*.076],.014);
  for(const i of [-1,1]){
    box(rack,M.brushed,i*.374,1.829,.159,.036,.059,.329,.009);
    box(rack,M.brushed,i*.374,1.704,.014,.026,.263,.034,.006);
    rod(rack,M.brushed,[i*.374,1.611,.026],[i*.374,1.816,.291],.009);
  }
  rod(rack,M.brushed,[-.356,1.529,.177],[.354,1.529,.177],.014);
  hanging(rack,-.139,1.52,.184,'#746555',.84,.305);
  hanging(rack,.128,1.52,.209,'#25282b',.721,.305);
  const shoe=group(l,4.265,0,10.486,-90);
  for(const y of [.101,.31])for(let i=0;i<5;i++)box(shoe,M.trim,0,y,.051*i-.107,.709,.026,.038,.003);
  for(const x of [-.316,.316])for(const z of [-.132,.132])box(shoe,M.trim,x,.163,z,.032,.31,.033);
  for(let i=0;i<4;i++)trainers(shoe,i);
  art(h,2.516+delta(c,'study'),1.557,9.82,90,.52,.695,3);
  art(h,2.519,1.55,5.206,90,.43,.603,2,M.oak);
  box(h,M.trim,4.136,1.006,8.589-delta(c,'guest'),.514,1.488,.038,.009);
}
function mountainPrint(g,x,y,z,a){
  const b=group(g,x,y,z,a);
  box(b,M.ash,0,0,.017,.962,.653,.03,.004);
  box(b,M.trim,0,0,.034,.935,.626,.005);
  const print=picture('col switchbacks',(q,w,h)=>{
    const rand=rng(399);
    q.fillStyle='#efe5cf';q.fillRect(0,0,w,h);
    q.fillStyle='#cb683d';q.beginPath();q.arc(625,148,91,0,PI*2);q.fill();
    for(let i=0;i<5;i++){
      q.fillStyle=['#a9b5b2','#768985','#4e6458','#263f3a','#202d29'][i];
      q.beginPath();q.moveTo(0,h);
      for(let j=0;j<=w;j+=3){
        const ridge=Math.abs((j+i*191)%361-181);
        const yy=93+74*i+ridge*(i<2?.654:.358)+Math.sin(j*.031+i*4)*14+(rand()-.5)*8;
        q.lineTo(j,yy);
      }
      q.lineTo(w,h);q.fill();
    }
    q.strokeStyle='#e3ba86';q.lineWidth=7;q.beginPath();q.moveTo(175,529);
    q.bezierCurveTo(295,446,723,529,583,464);q.bezierCurveTo(451,410,343,456,293,411);
    q.bezierCurveTo(252,374,629,398,513,335);q.bezierCurveTo(451,302,361,342,409,285);q.stroke();
    q.fillStyle='#f8edd6';q.font='600 23px Helvetica, sans-serif';q.fillText('A L P E   D ’ H U E Z',606,498);
    for(let j=0;j<32000;j++){q.fillStyle=j%2?'#faedd519':'#40352513';q.fillRect(w*rand(),h*rand(),1.4,1.4)}
  },864,523);
  plane(b,print,0,0,.037,.862,.521);
}
function workAndRide(r,h,c){
  const br2=r==='study',ride=cyclingRoom(c)===r;
  const finish=swatchKey(c,br2?'studyWall':'guestPanel');
  if(br2){
    slats(h,finish,.004,9.242,90,3.14);
    hangPanels(h,5,c);
  }else{
    slats(h,finish,6.936,8.707-delta(c,'guest'),0,2.683);
    hangPanels(h,4,c);
  }
  if(ride){
    const x=br2?1.203:6.5,z=br2?9.274:9.78;
    const ledge=br2?.904:7.516;
    plant(h,ledge,.623,10.994,.237,'pale','ficus',63);
    disc(h,M.trim,x,2.665,z,.195,.057,36);
    disc(h,M.light,x,2.631,z,.185,.021,36).userData.socket=br2?14:15;
    h.userData.lights=[{at:V(x,2.59,z),slot:br2?14:15}];
    if(br2)mountainPrint(h,.045,1.613,9.305,90);
    else mountainPrint(h,6.691,1.606,8.748-delta(c,'guest'),0);
  }else{
    if(c.bikeOffice===1&&c.storage){
      const rack=br2?group(h,.059,0,8.931,90):group(h,6.87,0,8.759-delta(c,'guest'),0);
      shelves(rack,br2?1.58:2.06,1.158);
    }
    if(br2){
      art(h,2.392+delta(c,'study'),1.605,9.354,-90,.597,.72,1);
      paperLamp(h,1.377,9.255,2.235,.17,true,14);
    }else{
      art(h,5.336,1.64,10.891,180,.588,.728,3,M.ash);
      paperLamp(h,6.568,9.834,2.235,.17,true,15);
    }
  }
}
export function privateDetail(r,l,h,c,pieces){
  if(c.cycleRoom&&smallRoom(r))return workAndRide(r,h,c);
  const key=k=>swatchKey(c,k);
  switch(r){
    case 'bed':{
      wallPlate(h,planFor(c).doors.find(d=>d.id==='bed').x-.167,3.096,180,true);
      const side=c.bedWall===0;
      if(side)slats(h,key('head'),.005,1.547,90,3.072,c.slatHeight?1.365:2.68);
      else slats(h,key('head'),1.254,.006,0,2.491,c.slatHeight?1.365:2.68);
      hangPanels(h,0,c);
      paperLamp(h,2.116,1.584,2.166,.275,false,13);
      if(!side) art(h,.006,1.549,1.45,90,.56,.77,2);
      if(side)art(h,1.807,1.581,.006,0,.526,.653,1,M.oak);
      break;
    }
    case 'study':
      if(c.desks===1)slats(h,key('studyWall'),.004,9.26,90,3.183);
      else slats(h,key('studyWall'),.004,9.242,90,3.14);
      hangPanels(h,5,c);
      paperLamp(h,1.377,9.255,2.235,.17,true,14);
      if(c.desks===1&&c.storage){const rack=group(h,.059,0,8.931,90);shelves(rack,1.58,1.158)}
      art(h,2.392+delta(c,'study'),1.605,9.354,-90,.597,.72,1);
      plant(l,1.537,.625,11.0,.38,'terra','palm');
      break;
    case 'guest':
      slats(h,key('guestPanel'),6.936,8.707-delta(c,'guest'),0,2.683);
      if(c.guestUse===0){
        art(h,7.056,1.514,8.744-delta(c,'guest'),0,.623,.793,1);
        art(h,6.411,1.584,8.746-delta(c,'guest'),0,.428,.622,0,M.ash);
      }else if(!pieces.some(p=>p.k==='stringshelf'&&p.id==='guestBooks'))art(h,6.719,1.792,8.744-delta(c,'guest'),0,.695,.732,0);
      hangPanels(h,4,c);
      paperLamp(h,6.568,9.834,2.152,.219,false,15);
      art(h,5.336,1.64,10.891,180,.588,.728,3,M.ash);
      break;
    case 'hall':return hall(l,h,c);
    case 'wc':break;
    case 'closet':return closet(l,h,c);
  }
}


// A doubled wool throw takes its height from the chosen duvet. Carry the
// hems and the fringes over both shoulders so the silhouette survives a
// change between the two mattress widths or a rotation of the bed.
function footBlanket(g,path,w,tint){
  const light=tint==='#d9cfc0'||tint==='#cc9686';
  const colour=light?'#986a56':'#dbceb9',wool=cloth(colour,true);
  const yarn=material('covered wool'+colour,{map:wool.map,color:colour,roughness:.964,side:T.DoubleSide});
  const thread=cloth(light?'#d9b4a1':'#97694c');
  const r=rng(584);
  function drape(u,v,layer){
    const t=.515+v*.283+.020*u+.013*Math.sin(10*u+v)+.018*layer;
    const s=.008+u*.978+(layer?u*.009:0);
    const [x,y,z]=path(s,t);
    const fall=clamp((Math.abs(x)-w/2+.088)/.11,0,1);
    const flute=.019*Math.exp(-((v-.16-.06*Math.sin(u*11))**2)*103)+
      .013*Math.exp(-((u-.35+.056*v)**2)*73)+.007*Math.cos(21*v-6*u)+.0032*Math.cos(28*u+1.9*v);
    const lift=.0056+layer*.009+Math.max(-.003,flute)*Math.min(1,Math.min(v,1-v)*9+.31);
    return [x+Math.sign(x)*lift*fall,y+lift*(1-.59*fall),z];
  }
  for(const layer of [0,1]){
    const {geometry}=patch(g,yarn,148,42,(u,v)=>drape(u,v,layer),[(w+.22)/.43,1.12],true);
    stitched(geometry,148,42,(u,v)=>{
      const d=Math.min(u,1-u);
      return (layer?.994:.806)*(1-.287*Math.exp(-((d-.074)**2)*8700)-.163*Math.exp(-((d-.096)**2)*14000));
    });
    for(const v of [0,1]){
      const hem=Array.from({length:138},(_,i)=>drape(i/137,v,layer));
      curve(g,wool,hem,.0043,158,5);
      if(layer)stitches(g,thread,hem,[0,.9,.16],.008,.00072);
    }
    // A soft rolled selvage joins the two faces, even when seen from
    // below the bed. The edge rests on the duvet between the folds.
    if(layer)for(const edge of [0,1])patch(g,yarn,148,7,(u,v)=>{
      const [x,y,z]=drape(u,edge,0),[X,Y,Z]=drape(u,edge,1);
      return [x+v*(X-x),y+v*(Y-y),z+v*(Z-z)+Math.sin(PI*v)*(edge?.005:-.005)];
    },[(w+.22)/.43,.05],!edge);
    for(const s of [0,1])curve(g,wool,Array.from({length:57},(_,i)=>drape(s,i/56,layer)),.0048,61,6);
  }
  for(const s of [0,1])for(let i=0;i<42;i++){
    const [x,y,z]=drape(s,(i+.5)/42,1);
    const knot=[x+(s?1:-1)*.006,y-.017,z+.004*(r()-.5)];
    rod(g,wool,[x,y,z],knot,.0041,.0032,6);
    for(const q of [-1,0,1]){
      const end=[knot[0]+(s?1:-1)*(.005+r()*.011),y-.056-.026*r(),z+q*.0042+.008*(r()-.5)];
      rod(g,wool,knot,end,.0019,.0011,5);
    }
  }
}
