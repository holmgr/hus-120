import {objectAt} from './objects.js';
import * as T from 'three';
import {M,material,wood,ceramic,glow} from './materials.js';
import {group,box,ball,shade,cyl,disc,rod,ring,turn,curve,patch} from './geometry.js';
import {books,plant,vase} from './decor.js';
import {color} from './design.js';
import {PI} from './site.js';

function folios(g,x,y,z,n=3,seed=0){
  const covers=['#52493e','#f3e8ce','#b67851','#3e5852','#d7c6ac','#462e26'];
  for(let j=0;j<n;j++){
    const a=group(g,x+.006*Math.cos(j+seed),y+j*.031,z,Math.sin(j*3.48+seed)*4.8);
    const w=.238-j*.006,d=.181-j*.002,tone=covers[(seed+j)%covers.length];
    box(a,'#dfd3b9',0,.015,0,w-.008,.026,d-.009);
    for(const h of [.001,.029])box(a,tone,0,h,0,w,.0028,d,.001);
    box(a,tone,0,.015,d/2-.002,w,.03,.004,.002);
    box(a,'#eadfbf',0,.015,d/2+.0004,.097,.003,.001);
  }
  return y+n*.031;
}
function bowl(g,x,y,z,s,tone){
  const b=group(g,x,y,z);b.scale.setScalar(s);
  turn(b,ceramic(tone),0,0,0,[[0,0],[.045,0],[.046,.01],[.074,.022],[.093,.045],[.1,.068],[.096,.069],[.087,.047],[.068,.028],[.044,.021],[0,.02]],36);
  shade(b,0,0,.217,.217,.001,.34);
}
function display(g,w,right){
  const X=w/2-.027;
  if(right){
    books(g,-X,.137,.005,w*.52,.272,69);
    folios(g,X-.117,.137,.023,4,2);
    vase(g,-X+.113,.487,-.029,.894,'#9b7955');
    bowl(g,-X+.229,.487,.024,.72,'#e1d7bc');
    books(g,X-w*.331,.487,.005,w*.334,.235,44);
    books(g,-X,.837,.013,w*.413,.28,381);
    objectAt(g,'succulent',X-.142,.837,.001,.268,42);
    const y=folios(g,-X+.151,1.187,.014,2,4);
    bowl(g,-X+.148,y,.028,.76,'#535450');
    vase(g,X-.111,1.187,-.019,.72,'#535a48');
    books(g,X-w*.483,1.537,.006,w*.462,.231,601);
    bowl(g,-X+.122,1.537,.014,.936,'#c7ae8f');
  }else{
    folios(g,-X+.139,.137,.008,5,0);
    books(g,X-w*.463,.137,.018,w*.461,.252,284);
    books(g,-X,.487,.016,w*.646,.275,28);
    objectAt(g,'earthen',X-.097,.487,.016,.246,-26);
    objectAt(g,'burl',-X+.117,.837,-.012,.104,32);
    const y=folios(g,X-.13,.837,.011,4,2);
    ball(g,M.brass,X-.159,y+.039,.015,.039);
    objectAt(g,'succulent',-X+.132,1.187,.004,.259,-29);
    books(g,X-w*.476,1.187,.014,w*.478,.275,981);
    books(g,-X,1.537,.023,w*.421,.238,775);
    folios(g,X-.127,1.537,0,2,3);
  }
}
// Floor panels with 50 mm wire spacing. Adjacent bays share an upright.
export function stringShelves(g,p,c){
  const frame=M.blackMetal,finish=c.shelfFinish===3?M.base:wood(color(c,'shelfFinish'));
  const bays=p.w>1?2:1,span=(p.w-.022)/bays;
  for(let j=0;j<=bays;j++){
    const x=(j-bays/2)*span;
    for(const z of [-.141,.141]){
      rod(g,frame,[x,.025,z],[x,1.974,z],.005,.005,9);
      disc(g,frame,x,.018,z,.009,.033,12);
      shade(g,x,z,.066,.059,.009,.36);
    }
    curve(g,frame,[[x,1.948,.141],[x,1.988,.132],[x,1.995,.098],[x,1.995,-.106],[x,1.987,-.14],[x,1.939,-.141]],.005,14,7);
    for(let i=0;i<39;i++)rod(g,frame,[x,.065+i*.05,-.141],[x,.065+i*.05,.141],.0024,.0024,6);
    for(const y of [.342,1.913]){
      box(g,frame,x,y,-.145,.021,.036,.009,.002);
      disc(g,M.brushed,x,y,-.14,.004,.004,10).rotation.x=PI/2;
    }
  }
  for(let i=0;i<bays;i++){
    const b=group(g,(i-(bays-1)/2)*span,0,0);
    for(let j=0;j<6;j++){
      const y=.126+.35*j;
      box(b,finish,0,y,0,span-.012,.021,.294,.0025);
      for(const s of [-1,1])for(const z of [-.111,.111])box(b,frame,s*(span*.5-.007),y-.01,z,.024,.004,.017,.001);
    }
    display(b,span-.014,i===1);
    if(i===1){
      vase(b,-.072,1.887,-.031,.754,'#c9b998');
      vase(b,.068,1.887,.031,.507,'#eedfc5');
    }else{
      plant(b,-span*.198,1.887,-.008,.335,'pale','ficus',128);
      bowl(b,span*.216,1.887,.021,.935,'#836846');
    }
  }
  shade(g,0,0,p.w*1.16,.411,.011,.31);
}

// The three steps of the SINNERLIG shade are continuous. Individual flat
// strips cross one another with a slight radial offset at each junction.
// Openings between them reveal the bulb from a seated or standing eye.
const profile=[
  [.958,.071],[.961,.084],[.966,.09],[.975,.093],[1.004,.093],[1.012,.09],
  [1.021,.092],[1.024,.112],[1.032,.126],[1.045,.133],[1.061,.135],
  [1.144,.135],[1.16,.133],[1.173,.126],[1.18,.111],[1.183,.092],
  [1.19,.09],[1.199,.093],[1.226,.093],[1.237,.091],[1.244,.086],[1.249,.075]
];
function radiusAt(y){
  for(let j=1;j<profile.length;j++){
    const [a,r]=profile[j-1],[b,s]=profile[j];
    if(y<=b)return r+(s-r)*((y-a)/(b-a));
  }
  return profile.at(-1)[1];
}
function bambooWeave(g){
  const cane=['#efd499','#dfb974','#eaca8c','#dbb16e','#f4d899'].map(tint=>{
    const m=material('reed '+tint,{color:tint,emissive:'#ffb150',emissiveIntensity:.144,side:T.DoubleSide,roughness:.71});
    m.userData.custom='luminaire';
    return m;
  });
  const n=52,step=2*PI/n;
  for(const s of [-1,1])for(let i=0;i<n;i++){
    const strip=cane[(i*3+(s>0?1:0))%cane.length];
    patch(g,strip,1,65,(u,v)=>{
      const y=.958+.291*v,R=radiusAt(y),t=v*15;
      const a=step*(i+s*t)+(u-.5)*.00385/R;
      const r=R+s*.00088*Math.cos(t*PI*2)+.00031*Math.sin(i*1.8+v*5.);
      return [Math.sin(a)*r,y,Math.cos(a)*r];
    });
  }
  for(const [y,n] of [[.963,4],[1.019,4],[1.028,3],[1.177,3],[1.185,4],[1.244,4]]){
    for(let i=0;i<n;i++){
      const h=y+(i-(n-1)*.5)*.00186;
      ring(g,cane[(i+2)%5],0,h,0,radiusAt(h)+.0006,.00123,false,56);
    }
  }
  for(const y of [.97,1.02,1.105,1.181,1.237])ring(g,M.blackMetal,0,y,0,radiusAt(y)-.003,.00165,false,52);
  for(let j=0;j<6;j++){
    const f=group(g,0,0,0,j*60);
    curve(f,M.blackMetal,profile.map(([y,r])=>[0,y,r-.003]),.0015,28,5);
    rod(f,M.blackMetal,[0,.961,.076],[0,.961,.018],.002);
  }
}
export function sinnerlig(g){
  const frame=M.blackMetal;
  for(let j=0;j<3;j++){
    const l=group(g,0,0,0,120*j+14);
    rod(l,frame,[0,.018,.251],[0,.866,.051],.0053,.0051,12);
    curve(l,frame,[[0,.864,.0514],[0,.876,.049],[0,.91,.049],[0,.964,.049]],.0052,8,8);
    disc(l,frame,0,.014,.251,.0088,.023,14);
    shade(l,0,.251,.092,.079,.011,.37);
  }
  ring(g,frame,0,.903,0,.049,.004);
  disc(g,frame,0,.955,0,.054,.013);
  disc(g,frame,0,.992,0,.022,.07);
  disc(g,M.brass,0,1.023,0,.019,.018);
  cyl(g,glow('#ffe3b0',.87),0,1.048,0,.026,.015,.039);
  ball(g,glow('#fff2d6',1.57),0,1.103,0,.062,.064,.062,24);
  bambooWeave(g);
  curve(g,frame,[[-.043,1.243,0],[-.042,1.265,0],[-.028,1.268,0],[.028,1.268,0],[.042,1.265,0],[.043,1.243,0]],.00195,18,8);
  curve(g,M.black,[[0,.949,0],[.01,.537,.024],[-.007,.142,.058],[.019,.033,.081],[.056,.009,.113],[.145,.01,.141],[.193,.009,.208],[.153,.008,.25]],.00232,34);
  disc(g,M.black,.155,.018,.246,.024,.019,20);
  disc(g,frame,.155,.028,.246,.017,.006,20);
  shade(g,0,0,.54,.49,.01,.118);
}
