import {canopyPlan} from './outdoors.js';
import {M,material,wood,cloth,ceramic} from './materials.js';
import {box,group,disc,ring,turn,rod,shade,curve} from './geometry.js';
import {PI,rad} from './site.js';
import {color} from './design.js';
import {softbox} from './seating.js';
import {fruit,votive,plant} from './decor.js';

export function pergola(l,h,c){
  const plan=canopyPlan(c);
  if(!plan)return;
  const {x,X,z,Z,top,bottom,angle,size}=plan;
  const timber=c.pergola===1;
  const graphite=material('powder-coated aluminium',{color:'#464847',metalness:.49,roughness:.378});
  const edge=timber?wood('#bf9569'):graphite,blade=timber?wood('#d3af87'):material('aluminium blade',{color:'#656965',metalness:.384,roughness:.348});
  const post=timber?wood('#bc956c',true):graphite;
  const w=X-x,d=Z-z,cx=(X+x)*.5,cz=(Z+z)*.5;
  for(const a of [x,X]){
    const s=a===x?1:-1;
    for(const b of [z,Z]){
      const t=b===z?1:-1;
      box(l,M.blackMetal,a,-.037,b,size+.014,.013,size+.014,.003);
      box(l,post,a,(bottom-.031)*.5,b,size,bottom+.031,size,.005,2);
      box(l,timber?M.brushed:graphite,a,.016,b,size+.006,.091,size+.006,.002);
      for(const q of [-1,1])for(const axis of [0,1]){
        const stud=disc(l,M.brushed,a+q*(axis?size*.51:0),.026,b+q*(axis?0:size*.51),.006,.009,8);
        if(axis)stud.rotation.z=PI/2;else stud.rotation.x=PI/2;
      }
      shade(l,a,b,.34,.34,-.042,.53);
      if(timber){
        // Housed diagonal knee braces and paired bolt heads.
        const strut=group(h,a+s*.184,bottom-.179,b);
        strut.rotation.z=-s*PI/4;
        box(strut,post,0,0,0,.081,.47,.074,.004);
        for(const v of [-1,1])for(const f of [-1,1]){
          disc(strut,M.blackMetal,0,.168*v,.037*f,.01,.004,9).rotation.x=PI/2;
        }
        const cross=group(h,a,bottom-.179,b+t*.184);
        cross.rotation.x=t*PI/4;
        box(cross,post,0,0,0,.069,.468,.084,.004);
      }
    }
    const beam=group(h,a,(bottom+top)*.5,cz,90);
    box(beam,edge,0,0,0,d-size,top-bottom,size,.004);
    box(beam,M.blackMetal,0,-.013,.051*s,d-size,.047,.012,.002);
  }
  for(const b of [z,Z])box(h,edge,cx,(bottom+top)*.5,b,w+size,top-bottom,size,.005);
  const number=17,span=(d-size)/number;
  for(let i=0;i<number;i++){
    const at=z+size/2+span*(i+.5);
    const pivot=group(h,cx,top-.073,at);
    pivot.rotation.x=rad(-angle);
    const len=w-size-.024;
    box(pivot,blade,0,0,0,len,timber?.031:.024,span-.005,.005,2);
    if(!timber)for(const e of [-1,1])box(pivot,graphite,0,e*.015,e*(span*.5-.007),len,.014,.009,.002);
    for(const s of [-1,1])disc(pivot,M.blackMetal,s*(len*.5+.006),0,0,.013,.024,10).rotation.z=PI/2;
  }
}

export function lounger(g,p,c){
  const m=wood('#af7a51',false,'teak'),tint=color(c,'deckCloth'),cushion=cloth(tint);
  const l=group(g);
  l.scale.set(p.w/.747,1,p.d/2.01);
  const pitch=rad([0,31,57][c.sunrest]);
  for(const s of [-1,1]){
    const x=s*.325;
    const frame=group(l,x,.249,0,90);
    box(frame,m,0,0,0,1.937,.092,.057,.011,3);
    box(l,m,x,.123,.861,.056,.245,.061,.006);
    disc(l,M.blackMetal,x,.007,.861,.026,.014,14);
    box(l,m,x,.174,-.838,.05,.185,.061,.005);
    const wheel=group(l,x,.083,-.838);
    disc(wheel,M.blackMetal,s*.011,0,0,.083,.045,34).rotation.z=PI/2;
    disc(wheel,m,s*.035,0,0,.072,.012,32).rotation.z=PI/2;
    disc(wheel,M.brushed,s*.043,0,0,.018,.009,16).rotation.z=PI/2;
    for(const z of [-.838,.861])shade(l,x,z,.26,.23,.004,.52);
    for(const z of [-.81,-.241,.855])disc(l,M.brushed,s*.353,.251,z,.006,.003,8).rotation.z=PI/2;
  }
  shade(l,0,0,.985,2.52,.005,.34);
  for(const s of [-1,1])box(l,m,0,.243,s*.952,.637,.086,.041,.005);
  const hinge=group(l,0,.312,-.233);hinge.rotation.x=pitch;
  for(const s of [-1,1]){
    disc(l,M.blackMetal,s*.306,.306,-.233,.022,.032,17).rotation.z=PI/2;
    box(hinge,m,s*.286,-.027,-.361,.038,.057,.719,.007);
    if(pitch)rod(l,M.brushed,[s*.273,.26,-.856],[s*.273,.306+Math.sin(pitch)*.517,-.233-Math.cos(pitch)*.517],.011,.011,10);
  }
  for(let i=0;i<18;i++){
    const back=i<7;
    box(back?hinge:l,m,0,back?0:.311,back?-.054-i*.104:-.177+(i-7)*.109,.698,.03,.096,.006);
  }
  softbox(l,cushion,0,.371,.36,.671,.09,1.177,.039,.006,false,16);
  softbox(hinge,cushion,0,.059,-.376,.671,.091,.734,.039,.006,false,15);
  const head=cloth(c.deckCloth===1?'#af8066':'#eee5d9',true);
  softbox(hinge,head,0,.144,-.581,.532,.114,.247,.053,.017,false,9);
  for(const side of [-1,1])box(hinge,head,.32*side,.074,-.584,.04,.027,.059,.006);
}

export function trolley(g,p){
  const m=M.teak,ink=M.blackMetal;
  const l=group(g);l.scale.set(p.w/.86,1,p.d/.493);
  shade(l,0,0,1.148,.759,.007,.28);
  for(const s of [-1,1]){
    for(const f of [-1,1]){
      const x=.371*s,z=.196*f;
      box(l,ink,x,.451,z,.029,.715,.029,.004);
      disc(l,ink,x,.056,z,.056,.044,16).rotation.z=PI/2;
      disc(l,M.brushed,x+s*.023,.056,z,.029,.004,14).rotation.z=PI/2;
      disc(l,M.steel,x+s*.026,.056,z,.008,.006,8).rotation.z=PI/2;
      shade(l,x,z,.18,.164,.004,.6);
    }
    curve(l,ink,[[s*.37,.799,-.196],[s*.394,.893,-.196],[s*.397,.911,-.158],[s*.397,.911,.158],[s*.394,.893,.196],[s*.37,.799,.196]],.015,21,8);
    rod(l,m,[s*.397,.911,-.121],[s*.397,.911,.121],.019,.019,16);
    for(const y of [.191,.807])box(l,ink,0,y,.226*s,.78,.062,.015,.006);
  }
  for(const y of [.189,.81])for(let i=0;i<8;i++)box(l,m,0,y,(i-3.5)*.053,.717,.038,.049,.004);
  for(let i=0;i<6;i++)turn(l,ceramic('#ece7dc'),.139,.214+i*.019,.004,[[0,0],[.069,0],[.079,.004],[.116,.027],[.115,.031],[.107,.03],[.067,.01],[0,.01]],26);
  for(const x of [-.202,-.113])for(const z of [-.074,.039]){
    const glaze=ceramic(z<0?'#976146':'#98aaaa');
    turn(l,glaze,x,.212,z,[[0,0],[.031,0],[.04,.01],[.041,.092],[.038,.093],[.034,.009],[0,.009]],20);
    ring(l,glaze,x,.261,z+.042,.021,.005,true,16).rotation.y=PI/2;
  }
  fruit(l,-.148,.829,.007,.825);
  plant(l,.206,.829,-.071,.254,'pale','ficus',839);
  votive(l,.131,.83,.078,.96);
}
