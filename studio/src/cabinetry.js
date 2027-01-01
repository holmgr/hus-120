import {planFor} from './survey.js';
import {group,box,disc,ring,turn,rod,curve,ball,shade} from './geometry.js';
import {M,cloth,ceramic,material} from './materials.js';
import {PI} from './site.js';
import {wardrobes} from './movement.js';
import {hanging,storageBin,trainers} from './private.js';

export function movingPart(g,rig,id,x,y,z,apply){
  const pivot=group(g,x,y,z);
  pivot.userData.articulated=true;
  pivot.userData.openId=id;
  rig.attach(id,t=>apply(pivot,t));
  return group(pivot,-x,-y,-z);
}
export function assembly(parent,rig,id){
  if(!rig)return parent;
  const {axis,left,y,z,x1,x2,travel,sign}=rig.get(id).spec;
  if(axis==='down')return movingPart(parent,rig,id,0,y,z-.012,(p,t)=>p.rotation.x=t*PI*.5);
  if(axis==='rail')return movingPart(parent,rig,id,0,0,0,(p,t)=>p.position.x=t*travel*sign);
  if(axis==='slide')return movingPart(parent,rig,id,0,0,0,(p,t)=>p.position.z=t*travel);
  return movingPart(parent,rig,id,left?x1+.005:x2-.005,0,z,(p,t)=>p.rotation.y=(left?-1:1)*t*PI*.5);
}
const sides=[-1,1];
function carcass(g,m,x1,x2,y,top,depth){
  const x=(x1+x2)/2,w=x2-x1;
  box(g,m,x,(y+top)/2,.016,w,top-y,.02);
  for(const a of [x1+.006,x2-.006])box(g,m,a,(y+top)*.5,depth*.5,.012,top-y,depth,.0015);
  for(const a of [y+.009,top-.009])box(g,m,x,a,depth*.5,w-.02,.017,depth-.004,.0015);
}
function cup(g,x,y,z,tint){
  const m=ceramic(tint),c=group(g,x,y,z,18);
  turn(c,m,0,0,0,[[0,0],[.029,0],[.034,.006],[.041,.018],[.042,.087],[.041,.091],[.038,.091],[.037,.018],[.032,.011],[0,.01]],22);
  curve(c,m,[[.039,.074,0],[.062,.07,0],[.066,.051,0],[.054,.031,0],[.039,.025,0]],.0048,13);
}
function plates(g,x,y,z,w=1,n=5,deep=false){
  const ceramicBody=ceramic(deep?'#aab8ad':'#f1ede5');
  for(let i=0;i<n;i++){
    const p=group(g,x,y+i*(deep?.019:.016),z);
    p.scale.set(w,deep?2:1,w);
    turn(p,ceramicBody,0,0,0,[[0,0],[.064,0],[.065,.004],[.088,.009],[.117,.027],[.12,.03],[.119,.032],[.114,.033],[.09,.016],[.071,.011],[0,.011]],22);
  }
}
function jars(g,x,y,z,d=3,h=.116){
  for(let j=0;j<d;j++){
    const o=group(g,x+(j-(d-1)*.5)*.084,y,z);
    const top=h*(.86+.069*((j+2)%3));
    const tint=['#c09467','#977a60','#b7ae8d','#a69075'][j%4];
    disc(o,ceramic(tint),0,top*.5,0,.036,top,19);
    disc(o,M.porcelain,0,top*.54,0,.0365,top*.312,21);
    disc(o,M.walnut,0,top+.006,0,.038,.012,20);
    ring(o,M.brushed,0,top,0,.036,.0018,false,19);
  }
}
function cutlery(g,w){
  box(g,M.ash,0,.01,0,w,.018,.449,.004);
  for(let i=0;i<5;i++)box(g,M.pale,(i/4-.5)*(w-.006),.034,.075,.007,.047,.284,.002);
  for(const z of [-.221,-.067,.219])box(g,M.pale,0,.037,z,w-.003,.046,.008,.002);
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const p=group(g,((i+.5)/4-.5)*w+.015*(j-1),.029+.0035*j,.073,j*1.52-2);
    box(p,M.brushed,0,0,.039,.012,.003,.138,.0013);
    if(i===1){
      box(p,M.brushed,0,0,-.045,.022,.003,.034,.0012);
      for(let n=0;n<4;n++)box(p,M.steel,.006*(n-1.5),0,-.081,.0027,.002,.049);
    }else if(i===2)box(p,M.steel,0,0,-.071,.016,.002,.092,.001);
    else ball(p,M.brushed,0,.003,-.056,.017,.007,i?.026:.033,10);
  }
  for(const s of sides)rod(g,M.oak,[s*.132,.031,-.138],[s*.011,.031,-.13],.008,.007,8);
}
function saucepan(g,x,y,z,r){
  const body=material('ceramic nonstick',{color:'#464444',roughness:.425,metalness:.517});
  turn(g,body,x,y,z,[[0,0],[r*.75,0],[r,.024],[r,.084],[r*.94,.084],[r*.94,.029],[r*.75,.009],[0,.009]],28);
  ring(g,M.brushed,x,y+.084,z,r*.975,.0024);
  rod(g,M.steel,[x,y+.067,z+r-.009],[x,y+.077,z+r+.043],.011,.009);
  rod(g,M.blackMetal,[x,y+.077,z+r+.03],[x,y+.091,z+r+.145],.013,.018);
}
export function drawer(g,spec){
  const {id,x1,x2,y,top,z}=spec,x=(x1+x2)/2,w=x2-x1-.057;
  const under=id==='drawer11',depth=under?.372:.499;
  const tray=group(g,x,y+.041,z-.024-depth*.5),high=under?.069:(top-y)*.57;
  box(tray,M.base,0,-.008,0,w,.016,depth,.003);
  for(const s of sides){
    box(tray,M.brushed,s*(w*.5-.006),high*.5,0,.014,high,depth,.003);
    box(tray,M.steel,s*(w*.5+.003),.011,0,.009,.023,depth-.024,.003);
    rod(tray,M.chrome,[s*(w*.5-.005),high,-depth*.5],[s*(w*.5-.005),high,depth*.5],.0042,.0042,8);
  }
  box(tray,M.trim,0,high*.5,-depth*.5+.009,w-.023,high,.017,.002);
  if(id==='drawer22')cutlery(tray,w-.038);
  else if(id==='drawer10'){
    for(const s of sides){
      const size=w*.43,c=s*w*.234;
      box(tray,s>0?'#697565':'#aaa599',c,.143,0,size,.28,.414,.018,2);
      box(tray,'#313633',c,.284,0,size-.022,.003,.384,.002);
    }
  }else if(id==='drawer11'){
    for(const s of sides)for(let i=0;i<3;i++)box(tray,cloth(s>0?'#b9baaa':'#d7c6ad'),s*.153,.018+.035*i,.021,.23,.034,.267,.015,2);
  }else if(id==='drawer21'||id==='drawer20'){
    plates(tray,0,.004,-.064,1.15,7,id==='drawer20');
    plates(tray,.054,.005,.146,.592,4,true);
  }else if(id==='drawer30'||id==='drawer31')saucepan(tray,0,.006,-.086,id==='drawer31'?.101:.135);
  else if(id==='drawer32'){
    for(let i=-2;i<=2;i++){
      const m=i<0?M.oak:M.walnut;
      rod(tray,m,[i*.059,.026,.162],[i*.054,.029,-.121],.008,.011);
      ball(tray,m,i*.054,.032,-.137,.025,.01,.049,12);
    }
  }else for(let i=-1;i<=1;i++)jars(tray,0,.003,i*.126,4,id==='drawer52'?.082:.156);
}
export function lowerBody(g,x1,x2,slot){
  carcass(g,M.base,x1,x2,.125,slot===1?.676:.873,.575);
  for(const y of slot===1?[.155,.548]:[.154,.45,.731]){
    for(const x of [x1+.016,x2-.016])box(g,M.steel,x,y,.297,.013,.024,.522,.003);
  }
}
export function cupboard(g,spec,i){
  const {x1,x2,y,top,z}=spec,x=(x1+x2)*.5,w=x2-x1,depth=z-.032;
  const count=i>=7?1:i===0?2:3;
  carcass(g,M.base,x1,x2,y,top,depth);
  for(let j=0;j<count;j++){
    const h=y+j*(top-y)/count;
    if(j)box(g,M.trim,x,h+.009,depth*.5,w-.028,.018,depth-.009,.002);
    const p=group(g,x,h+.019,depth-.132);
    if(i>=7){
      storageBin(p,cloth('#ad9b7f'),0,.129,-.143,.493,.244,.453,0);
    }else if(i===1||i===0||i===2){
      const n=i?3:4;
      for(let s=0;s<n;s++){
        const mx=(s-(n-1)*.5)*.111;
        const tint=['#e6e2d3','#aeb6a7','#a37d64','#d3c7b1'][(s+j)%4];
        if(i===2)turn(p,ceramic('#a9c2c3'),mx,0,.017,[[0,0],[.026,0],[.036,.123],[.032,.123],[.023,.008],[0,.008]],18);
        else cup(p,mx,0,.033,tint);
      }
    }else if(i===6||i===5&&j===2)jars(p,0,0,.027,i===5?5:3,.163);
    else if(i===5)box(p,'#bbbcb6',0,.141,-.063,.284,.305,.217,.024);
    else plates(p,0,0,0,.961,5,j%2===0);
    shade(p,0,0,w*.883,.224,.002,.48);
  }
  for(const h of [y+.083,top-.111])box(g,M.brushed,spec.left?x1+.029:x2-.029,h,depth-.04,.033,.062,.07,.004);
}

export function dishwasher(g,p){
  const x=.342,mat=material('dish interior',{color:'#707570',metalness:.61,roughness:.48});
  carcass(g,mat,.042,.642,.125,.869,.54);
  for(const s of sides)box(g,M.steel,x+.284*s,.486,.547,.022,.721,.038,.002);
  box(p,M.steel,x,.493,.568,.563,.697,.028,.008);
  box(p,M.brushed,x,.465,.553,.49,.508,.013,.008);
  box(p,M.base,.223,.702,.54,.201,.094,.02,.006);
  disc(p,'#afb4ae',.269,.702,.528,.032,.011).rotation.x=PI/2;
  for(let i=0;i<6;i++)box(p,'#8e928a',.19,.67+.011*i,.53,.071,.003,.004);
  for(const j of [0,1]){
    const basket=group(g,x,j?.545:.194,.289);
    for(let i=0;i<16;i++){
      const delta=(i-7.5)*.032;
      rod(basket,M.brushed,[delta,.002,-.224],[delta,.002,.224],.0024,.0024,6);
      if(i%2===0)rod(basket,M.brushed,[-.241,0,delta],[.241,0,delta],.0024,.0024,6);
      for(const s of sides)rod(basket,M.brushed,[delta,0,s*.224],[delta,.113,s*.224],.0023,.0023,6);
    }
    for(const s of sides)for(const h of [.043,.113]){
      rod(basket,M.brushed,[-.241,h,.224*s],[.241,h,.224*s],.003,.003,6);
      rod(basket,M.brushed,[.241*s,h,-.224],[.241*s,h,.224],.003,.003,6);
    }
    if(j){
      for(let k=0;k<4;k++){
        const c=group(basket,(k-1.5)*.113,.092,.146);c.rotation.x=PI;
        cup(c,0,0,0,k%2?'#adc0ab':'#b27955');
      }
    }else{
      for(let k=0;k<7;k++){
        const c=group(basket,(k-3)*.052,.137,.071);c.rotation.z=1.44;
        plates(c,0,0,0,1.08,1);
      }
    }
  }
}
export function coldStorage(g,door,x,frozen){
  const liner=material('cool white',{color:'#ecefeb',emissive:'#cce3ef',emissiveIntensity:.146});
  const rim=ceramic('#b2bab7');
  carcass(g,liner,x-.299,x+.299,.111,2.018,.547);
  const p=group(g,x,.155,.01);
  box(p,M.light,0,1.832,.269,.363,.014,.143,.004);
  for(const s of sides){
    box(p,M.base,s*.267,.925,.271,.039,1.847,.49,.017);
    box(p,M.brushed,s*.277,.925,.529,.03,1.847,.029,.004);
  }
  for(let i=0;i<7;i++){
    const y=.011+i*.261;
    const bin=frozen||i<2;
    box(p,liner,0,y,.248,.497,.015,.418,.004);
    box(p,rim,0,y,.461,.495,.019,.016,.004);
    if(bin){
      box(p,ceramic('#cfdcd9'),0,y+.112,.257,.47,.194,.414,.016);
      box(p,rim,0,y+.191,.468,.444,.025,.013,.004);
    }else if(i===2){
      for(let j=0;j<11;j++){
        const r=(j%3)*.096;
        ball(p,j%3===0?'#ab583d':'#94a354',.167-Math.floor(j/3)*.094,y+.05,r+.185,.044,.043,.043,12);
      }
    }else if(i===3||i===5)jars(p,-.012,y+.008,.331,5,.173);
    else if(i===4){
      plates(p,.087,y+.008,.261,.943,3,true);jars(p,-.13,y+.008,.33,1,.131);
    }
  }
  const b=group(door,x,.11,.552);
  box(b,liner,0,.953,-.003,.517,1.81,.023,.011);
  for(const y of [.209,.579,1.042,1.411]){
    box(b,liner,0,y,-.066,.478,.018,.101,.006);
    box(b,rim,0,y+.044,-.111,.468,.071,.01,.004);
    if(!frozen)jars(b,0,y+.009,-.062,4,.146);
  }
}
export function ovenInterior(g,oven){
  const m=material('oven enamel',{color:'#323432',metalness:.185,roughness:.317});
  carcass(g,m,oven-.298,oven+.298,.177,.76,.565);
  for(const [y,h] of [[.155,.07],[.813,.135]])box(g,M.steel,oven,y,.589,.596,h,.057,.006);
  const p=group(g,oven,.465,.017);
  box(p,M.smoked,0,0,.013,.545,.493,.029,.007);
  disc(p,M.steel,0,0,.033,.128,.018,29).rotation.x=PI/2;
  for(let j=1;j<=6;j++)ring(p,M.black,0,0,.044,.017*j,.004,true,33);
  for(const s of sides){
    box(p,M.steel,s*.28,0,.553,.034,.548,.019,.004);
    for(let i=0;i<5;i++){
      const y=(i-2)*.079;
      rod(p,M.brushed,[s*.25,y,.052],[s*.25,y,.515],.004,.004,9);
    }
    box(p,M.light,s*.231,.192,.432,.034,.024,.067,.009);
  }
  for(const y of [-.068,.09]){
    for(let k=-8;k<=8;k++)rod(p,M.steel,[.029*k,y,.071],[.029*k,y,.508],.0023,.0023,7);
    for(const z of [.075,.507])rod(p,M.brushed,[-.253,y,z],[.253,y,z],.005,.005,10);
  }
  box(p,m,0,-.14,.258,.491,.024,.415,.004);
}
export function microwaveInterior(u){
  const m=ceramic('#90918b');
  carcass(u,m,.053,.51,1.488,1.862,.342);
  box(u,M.steel,.566,1.676,.333,.132,.402,.067,.002);
  for(const y of [1.493,1.859])box(u,M.steel,.286,y,.335,.47,.034,.055,.003);
  disc(u,M.base,.281,1.529,.176,.144,.012,32);
  ring(u,M.brushed,.281,1.537,.176,.135,.0028);
}


// The high and low panels share a rail and a single driver. Each leaf
// passes only its partner, on a separate track clear of the pull trim.
export function wardrobeUnits(low,high,cap,rig=null,c){
  const faces=planFor(c).fixed;
  for(const [start,end,room] of wardrobes){
    const face=faces[room==='bed'?0:1].x,depth=4.496-face;
    const origin=4.496-.628*depth/.703;
    const p=group(low,origin,0,(start+end)/2,-90),h=group(high,origin,0,(start+end)/2,-90);
    p.scale.z=h.scale.z=depth/.703;
    const w=end-start;
    if(!rig){
      box(p,M.base,0,.462,-.315,w,.9,.623);
      box(h,M.base,0,1.805,-.315,w,1.79,.623);
    }else{
      box(h,M.base,0,1.355,-.614,w,2.69,.019);
      box(h,M.base,0,2.631,-.316,w,.136,.626);
      box(p,M.base,0,.042,-.314,w,.084,.625);
      for(let j=0;j<=4;j++)box(h,M.trim,(j-2)*w/4,1.319,-.312,.022,2.48,.551);
    }
    box(cap,'#c7c1b4',face+depth/2,.927,(start+end)/2,depth,.027,w);
    for(let i=0;i<4;i++){
      const x=-w/2+w/8+i*w/4,z=i%2?.006:.056;
      const id=room+'Bay'+i,edge=x+(i%2?-1:1)*(w/8-.017);
      for(const [root,y,span] of [[p,.488,.87],[h,1.741,1.64]]){
        const g=assembly(root,rig,id);
        box(g,M.trim,x,y,z,w/4-.006,span,.032,.003);
        for(const j of sides)box(g,'#d2d3d0',x+j*(w/8-.012),y,z+.018,.018,span,.008,.002);
        box(g,'#b3b5b2',edge,y,z+.024,.018,span,.008,.002);
        box(g,'#70726e',edge,y,z+.029,.006,span,.002);
        box(g,M.brushed,edge-.005,y,z+.031,.003,span,.004,.001);
      }
      if(!rig)continue;
      const bay=group(h,x,0,-.309);
      for(const y of [.312,2.107])box(bay,M.trim,0,y,0,w/4-.023,.024,.551,.002);
      const palette=['#4a5449','#9b6b56','#ede9dc','#3b3e40','#bea569','#c5b8a6','#a5b6b9'];
      const fabric=cloth(palette[(i+3)%palette.length]);
      for(const s of sides)storageBin(bay,fabric,w*.053*s,2.278,.021,w*.094,.303,.402,0);
      if(room==='hall'?i!==2:i===0||i===2){
        rod(bay,M.brushed,[-w/8,1.921,0],[w/8,1.921,0],.0145,.0145,14);
        for(let j=0;j<7;j++){
          const rail=group(bay,(j-3)*w*.028,0,0,90);
          hanging(rail,0,1.912,0,palette[(j+3*i)%7],room==='hall'?.921+.061*(j%4):.833+.064*(j%3),.417);
        }
        if(room==='hall')for(let j=0;j<4;j++)trainers(group(bay,0,-.031,0),j);
        else storageBin(bay,fabric,0,.193,0,w/4-.116,.192,.426,0);
        storageBin(bay,cloth('#cfc1a6'),0,.481,0,w/4-.116,.29,.439,0);
      }else{
        for(let j=0;j<5;j++){
          const y=.635+j*.304;
          box(bay,M.trim,0,y,0,w/4-.023,.024,.546,.003);
          if(j%2===0)for(const s of sides){
            for(let k=0;k<4;k++){
              const stack=box(bay,cloth(palette[(k+i+(s+1)*j)%7],true),s*w*.054+.007*Math.sin(k*3),y+.038+k*.048,.018,.242,.051,.365,.022,2);
              stack.rotation.y=.048*Math.cos(k*10);
            }
          }else storageBin(bay,cloth('#d2c8ae'),0,y+.142,0,w/4-.165,.237,.421,0);
        }
        storageBin(bay,fabric,0,.203,0,w/4-.118,.192,.43,0);
      }
    }
    box(p,M.brushed,0,.035,.021,w,.042,.098);
    for(const offset of [.006,.056])box(p,'#5e615a',0,.055,offset,w,.005,.01);
    box(h,M.trim,0,2.602,.021,w,.055,.113);
  }
}
