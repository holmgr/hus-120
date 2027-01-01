import {objectAt} from './objects.js';
import * as T from 'three';
import {M,material,cloth,ceramic,wood,rng} from './materials.js';
import {group,patch,turn,disc,rod,box,ball,ring,curve,shade} from './geometry.js';
import {plant} from './decor.js';
import {PI} from './site.js';
import {stitched} from './textiles.js';

export function parasol(g,closed,offset=false){
  const shaft=wood('#987453',true,'teak');
  if(offset){
    // A separate weighted stand slips under the end of the metal table.
    // The support folds back against the post when the canopy is shut.
    const metal=M.blackMetal;
    box(g,metal,.641,.019,0,.416,.038,.508,.014,3);
    box(g,metal,.641,.043,0,.398,.018,.49,.008);
    rod(g,metal,[.673,.044,0],[.673,.53,0],.037);
    curve(g,metal,[[.673,.51,0],[.68,.599,0],[.754,.629,0],[.858,.632,0],[.903,.69,0],[.903,.863,0]],.03,20,16);
    disc(g,metal,.903,1.262,0,.029,.87,20);
    const x=closed?.903:.104;
    if(!closed){
      curve(g,metal,[[.903,1.59,0],[.903,1.74,0],[.8,1.806,0],[.31,1.812,0],[x,1.861,0]],.028,20,16);
      rod(g,metal,[.903,1.498,0],[.403,1.811,0],.014);
    }
    for(const y of [1.035,1.51,1.643])disc(g,M.brass,.903,y,0,.035,.022,20);
    g=group(g,x,0,0);
    disc(g,metal,0,closed?2.104:2.182,0,.024,closed?.885:.744);
  }else{
    disc(g,shaft,0,1.277,0,.023,2.54);
    turn(g,M.blackMetal,0,.006,0,[[0,0],[.264,0],[.262,.027],[.249,.034],[.049,.057],[.042,.112],[.029,.118]],36);
    disc(g,M.brushed,0,.779,0,.045,.009);
    for(const [h,r] of [[.565,.026],[1.030,.025],[1.713,.027],[2.484,.034]])disc(g,M.brass,0,h,0,r,.028);
  }
  const canopy=material('canopy',{map:cloth('#ede0cb').map,color:'#f7edda',side:T.DoubleSide,
    roughness:.946,emissive:'#ffe7c0',emissiveIntensity:.132});
  canopy.userData.custom='parasol';
  const binding=cloth('#d8c6a9');
  const q=group(g,0,2.382,0);
  turn(q,shaft,0,.171,0,[[.036,0],[.039,.014],[.037,.028],[.047,.042],[.045,.061],[.041,.068],[.029,.074],[0,.076]]);
  if(closed){
    const sheet=(u,v)=>{
      const theta=2*PI*u;
      const pinched=Math.exp(-((v-.414)**2)*113);
      const pleat=Math.sin(10*theta+.251*Math.cos(v*9+theta))+.49*Math.cos(20*theta-v*3);
      const radius=.035+.155*(1-v**1.65)-.066*pinched+(.031-.026*pinched)*(1-.791*v)*pleat;
      return [Math.sin(theta)*radius,-.953+v*1.127+.068*Math.cos(10*theta)*(1-v)**6,Math.cos(theta)*radius];
    };
    patch(q,canopy,124,36,sheet,[6.1,3.8]);
    curve(q,binding,Array.from({length:120},(_,i)=>sheet(i/120,0)),.003,139,5,true);
    disc(q,binding,0,-.485,0,.102,.069,40);
    box(q,M.brass,0,-.485,.103,.025,.037,.005,.002);
    return;
  }
  const n=10;
  turn(q,shaft,0,-.505,0,[[.028,-.051],[.033,-.045],[.035,.007],[.061,.026],[.064,.041],[.043,.056],[.026,.061]]);
  disc(q,M.brass,0,-.541,0,.036,.012);
  disc(q,shaft,0,.104,0,.062,.049);
  for(let i=0;i<n;i++){
    const a=2*PI*i/n,sa=Math.sin(a),ca=Math.cos(a);
    // Each seam follows a rib. The panel sags between the radial braces.
    const sector=(u,v,cap=false)=>{
      const theta=(i+u)*2*PI/n,mid=Math.sin(u*PI),r=v*(cap?.312:1.291)*(1-.043*mid);
      const seam=.003*Math.cos(2*u*PI*4)*mid*v**2;
      const y=cap?.178-.08*v+.008*mid*v:.134-.417*v-.035*v*(1-v)-.031*mid*v+.026*mid*v**10;
      return [Math.sin(theta)*r,y+seam,Math.cos(theta)*r];
    };
    const {geometry}=patch(q,canopy,13,13,sector,[2.12,3.57],true);
    stitched(geometry,13,13,(u,v)=>.955+.039*Math.sin(u*PI)-.12*v**15-.15*Math.exp(-86*(v-.225)**2));
    patch(q,canopy,8,4,(u,v)=>sector(u,v,true),[.47,.84],true);
    curve(q,binding,Array.from({length:12},(_,k)=>sector(k/11,1)),.0043,13,5);
    curve(q,binding,Array.from({length:8},(_,k)=>sector(k/7,1,true)),.0032,8,5);
    curve(q,binding,Array.from({length:8},(_,k)=>sector(0,k/7)),.0041,12,5);
    const rib=Array.from({length:6},(_,k)=>{const [x,y,z]=sector(0,.026+.974*k/5);return [x,y-.012,z]});
    curve(q,shaft,rib,.01,9,6);
    rod(q,shaft,[sa*.049,-.468,ca*.049],rib[2],.009,.008,7);
    ball(q,M.brass,...rib[2],.015,.014,.015,8);
    ball(q,shaft,...rib[5],.015,.014,.015,8);
  }
  curve(q,binding,[[.006,-.476,.052],[.023,-.62,.075],[.029,-.774,.059],[.032,-.791,.03],[.031,-.74,.026],[.018,-.507,.04]],.0033,16,5);
}

export function pad(p,tint){
  const m=cloth(tint);
  const cushion=turn(p,m,0,.471,0,[[0,-.006],[.16,-.006],[.183,.002],[.19,.011],[.189,.023],[.183,.03],[.163,.035],[.094,.035],[.055,.03],[0,.028]],32);
  cushion.scale.z=.965;
  ring(p,m,0,.491,0,.19,.0025,false,36).scale.y=.965;
  for(const x of [-.094,.094])curve(p,m,[[x,.483,-.139],[x,.49,-.201],[x+.009,.476,-.222],[x+.021,.445,-.228]],.0043,9,4);
}

function coffeeCup(p,mat,angle){
  const c=group(p,.127,.0006,.036,angle);
  const glaze=ceramic('#f6f1e4');
  turn(c,glaze,0,0,0,[[0,0],[.061,0],[.076,.007],[.076,.01],[.072,.011],[.038,.006],[0,.005]]);
  turn(c,mat,0,.005,0,[[0,0],[.031,0],[.032,.006],[.039,.025],[.043,.071],[.041,.077],[.039,.077],[.038,.063],[.032,.014],[0,.009]],30);
  curve(c,mat,[[.04,.066,0],[.06,.062,0],[.065,.044,0],[.054,.027,0],[.038,.023,0]],.005,14,7);
  disc(c,ceramic('#472e1c'),0,.067,0,.038,.002,26);
  ring(c,'#b17f54',0,.0681,0,.0364,.0014);
  shade(c,0,0,.163,.161,.001,.55);
}

function bun(p,phase){
  const dough=material('bun',{map:M.ash.map,color:'#e6ab61',roughness:.571});
  const crust=material('baked crust',{color:'#ac5723',map:M.ash.map,roughness:.419});
  const syrup=ceramic('#8a4224');
  const centre=group(p,-.067,.008,.004,phase);
  const stripe=(t,off)=>{
    const a=t*16.6,r=.007+.037*t;
    return [Math.cos(a)*r,.019+.009*(1-t*t)+off,Math.sin(a)*r];
  };
  turn(centre,dough,0,0,0,[[0,0],[.036,0],[.048,.007],[.054,.016],[.053,.022],[.044,.03],[0,.033]],26);
  curve(centre,crust,Array.from({length:45},(_,i)=>stripe(i/44,.006)),.009,52,6);
  curve(centre,syrup,Array.from({length:45},(_,i)=>stripe(i/44,.013)),.0023,49,5);
  const rand=rng(774);
  for(let i=0;i<27;i++){
    const [x,y,z]=stripe(rand(),.015);
    box(centre,'#fff6dc',x,y,z,.004,.0028,.0032).rotation.y=i*2.39;
  }
  shade(centre,0,0,.151,.156,.001,.548);
}

function dinnerPlace(p,mat){
  const r=.124;
  const glaze=ceramic('#e7decf');
  turn(p,mat,0,.0007,0,[[0,0],[r*.71,0],[r*.921,.014],[r,.019],[r,.025],[r*.979,.026],[r*.887,.021],[r*.704,.008],[0,.008]],32);
  ring(p,glaze,0,.028,0,r*.986,.00158);
  const napkin=group(p,.003,.009,0,-9);
  box(napkin,cloth('#c6b89f'),0,.008,0,.095,.013,.191,.005);
  box(napkin,cloth('#d2c3a9'),.006,.018,.002,.082,.009,.189,.003);
  const band=ring(napkin,M.brass,0,.021,-.013,.028,.0027,true,24);
  band.scale.set(1.69,.526,1);
  for(const s of [-1,1]){
    const x=s*.153;
    box(p,M.brushed,x,.0043,.046,.013,.006,.123,.002);
    shade(p,x,0,.034,.316,.001,.51);
    if(s===1)box(p,M.brushed,x,.005,-.052,.016,.005,.095,.002);
    else{
      box(p,M.brushed,x,.006,-.023,.024,.004,.029,.001);
      for(let j=0;j<4;j++)rod(p,M.steel,[x-.009+j*.006,.006,-.035],[x-.009+j*.006,.012,-.081],.00193,.00109,5);
    }
  }
  const glass=group(p,.185,.0009,-.141);
  const crystal=material('tumbler',{color:'#b8cacf',roughness:.093,transparent:true,opacity:.11,side:T.DoubleSide,depthWrite:false});
  crystal.userData.custom='crystal';
  turn(glass,crystal,0,0,0,[[0,0],[.028,0],[.031,.006],[.038,.119],[.036,.12],[.033,.013],[0,.01]],24);
  ring(glass,crystal,0,.119,0,.037,.00175);
  ring(glass,crystal,0,.007,0,.029,.0036);
  shade(glass,0,0,.102,.115,.002,.33);
}

export function setTable(g,W,D,h,seats,setting){
  if(!setting)return;
  const top=group(g,0,h+.027,0),dinner=setting===2;
  const stone=ceramic('#e5dfce'),glaze=ceramic('#697566');
  const spots=dinner?seats:[seats[0],seats[1]];
  for(const [i,seat] of spots.entries()){
    const s=Math.sign(seat.z),x=seat.x;
    const place=group(top,x,0,s*(D*.5-.209),s>0?0:180);
    const mat=dinner?stone:i?glaze:ceramic('#c4aa8b');
    if(dinner)dinnerPlace(place,mat);
    else{
      const dish=turn(place,stone,-.067,.0007,0,[[0,0],[.076,0],[.093,.012],[.093,.016],[.089,.017],[.073,.007],[0,.006]],28);
      dish.rotation.y=.28;
      coffeeCup(place,mat,i?33:-22);
      if(i)bun(place,i*133);
      else objectAt(place,'pastry',-.067,.008,0,.052,-21);
    }
    shade(place,dinner?0:-.067,0,dinner?.31:.235,dinner?.31:.235,.00063,.552);
  }
  plant(top,W*.225,.002,0,.258,'terra','ficus');
}

