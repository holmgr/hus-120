import {box,disc,ring,turn,curve,shade,group,rod} from './geometry.js';
import {M,material,wood} from './materials.js';
import {diningLayout} from './seats.js';
import {parasol,setTable} from './terrace.js';
import {PI,rad} from './site.js';
import {votive} from './decor.js';

// Product studies use the catalogue's outside dimensions. Slat curvature,
// feet, hardware and small styling props are approximations, in metres.
const graphite=()=>material('anthracite-enamel',{color:'#464a49',roughness:.43,metalness:.28});
function palissade(g){
  const metal=graphite();
  const rails=[[.312,.382],[.297,.433],[.224,.443],[.077,.426],[-.074,.412],[-.16,.428],[-.207,.486],[-.233,.57],[-.267,.684],[-.283,.769]];
  // Continuous pressed blades turn from the seat up the back.
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.064;
    for(let j=1;j<rails.length;j++){
      const [a,y]=rails[j-1],[b,Y]=rails[j];
      box(g,metal,x,(y+Y)/2,(a+b)/2,.049,.009,Math.hypot(a-b,Y-y)+.003,.003,2).rotation.x=Math.atan2(Y-y,a-b);
    }
  }
  for(const s of [-1,1]){
    const x=s*.295;
    const frame=[[x,.018,.294],[x,.367,.258],[x,.616,.228],[x,.646,.197],[x,.649,.097],[x,.64,-.15],
      [x,.639,-.233],[x,.594,-.26],[x,.019,-.306]];
    for(let j=1;j<frame.length;j++)rod(g,metal,frame[j-1],frame[j],.014,.014,14);
    curve(g,metal,[[s*.276,.423,.301],[s*.276,.394,.045],[s*.276,.39,-.176],[s*.276,.51,-.244],
      [s*.276,.74,-.298],[s*.245,.784,-.305],[s*.135,.784,-.305],[0,.784,-.305]],.014,32,12);
    for(const z of [.294,-.306]){
      disc(g,M.black,x,.011,z,.016,.02,16);
      shade(g,x,z,.091,.092,.002,.57);
    }
  }
  for(const [z,y] of [[.301,.411],[-.166,.404],[-.267,.618],[-.29,.768]])
    rod(g,metal,[-.296,y,z],[.296,y,z],.0125,.0125,13);
  shade(g,0,0,.865,.907,.009,.31);
}
function dining(g,p,c){
  const steel=graphite(),{W,D,seats}=diningLayout(p);
  for(let i=0;i<18;i++)box(g,steel,(i-8.5)*.092,.742,0,.078,.016,D-.021,.006,2);
  for(const side of [-1,1]){
    const x=side*.833;
    rod(g,steel,[x,.724,-.429],[x,.724,.429],.015,.015,18);
    rod(g,steel,[-.835,.725,side*.433],[.835,.725,side*.433],.016,.016,16);
    for(const sign of [-1,1]){
      const z=sign*.388;
      curve(g,steel,[[x,.014,z],[x,.57,z],[x,.678,z],[x,.724,z*.87],[x,.724,z*.2]],.015,28,14);
      disc(g,M.black,x,.009,z,.016,.018,12);
    }
  }
  for(const seat of seats)palissade(group(g,seat.x,0,seat.z,seat.a));
  if(c.shade!==2&&!c.pergola)parasol(g,c.shade===1,true);
  setTable(g,W,D,.723,seats,c.patioSetting);
}
function roundTable(g){
  const timber=wood('#cfaa74'),edge=wood('#b79567',true);
  turn(g,timber,0,.352,0,[[.448,0],[.481,0],[.485,.005],[.485,.022],[.482,.028],[.465,.028],[.462,.022],[.462,.012],[.448,.01],[.448,0]],80);
  disc(g,M.glass,0,.373,0,.462,.011,80);
  ring(g,'#b2c5bd',0,.373,0,.461,.0025,false,76);
  for(const i of [0,1,2,3]){
    const f=group(g,0,0,0,i*90+45);
    box(f,edge,.441,.176,0,.049,.352,.059,.009,2);
    box(f,timber,.218,.088,0,.441,.039,.043,.005);
    shade(f,.441,0,.14,.123,.006,.56);
  }
  shade(g,0,0,1.22,1.22,.005,.23);
  votive(g,.17,.379,.042,.82);
}
function bench(g){
  const timber=wood('#b0835e',false,'teak');
  for(let j=0;j<5;j++)box(g,timber,0,.436,(j-2)*.081,1.2,.028,.075,.005);
  for(const s of [-1,1]){
    box(g,timber,.526*s,.394,0,.055,.057,.379,.003);
    for(const k of [-1,1]){
      box(g,timber,.523*s,.207,k*.151,.066,.414,.057,.005);
      shade(g,.523*s,k*.151,.182,.164,.004,.52);
    }
    box(g,timber,0,.378,s*.141,1.046,.072,.036,.006);
  }
}
function sunbed(g,c){
  const m=wood('#ad7d54',false,'teak'),slope=rad([0,24,39][c.sunrest]);
  const support=group(g,0,.284,-.195);
  support.rotation.x=slope;
  for(const sign of [-1,1]){
    box(g,m,sign*.305,.228,0,.057,.083,1.93,.005);
    for(const z of [-.815,.815]){
      box(g,m,sign*.305,.111,z,.059,.222,.065,.005);
      shade(g,sign*.305,z,.164,.153,.005,.41);
    }
    box(support,m,sign*.264,-.037,-.369,.044,.049,.732,.004);
    rod(g,M.brushed,[sign*.237,.206,-.681],[sign*.237,.284+.46*Math.sin(slope),-.195-.46*Math.cos(slope)],.009);
  }
  for(let i=0;i<20;i++){
    const back=i<8;
    box(back?support:g,m,0,back?0:.284,back?-.047-i*.095:-.145+(i-8)*.096,.666,.032,.089,.004);
  }
  shade(g,0,0,.902,2.371,.008,.28);
}
export function shopModel(g,p,c){
  switch(p.sku){
    case 'stockholm':roundTable(g);return true;
    case 'gardenBench':bench(g);return true;
    case 'palChair':palissade(g);return true;
    case 'palDining':dining(g,p,c);return true;
    case 'nammaro':sunbed(g,c);return true;
    default:return false;
  }
}
