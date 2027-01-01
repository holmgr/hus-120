import {foam,stitches,padEdge} from './tailoring.js';
import {creases,gathers,stitched,tuftRelief} from './textiles.js';
import {pad,parasol,setTable} from './terrace.js';
import {diningLayout} from './seats.js';
import * as T from 'three';
import {mirror} from './reflections.js';
import {M,cloth,boucle,material,paint,ceramic,glow,wood,rng} from './materials.js';
import {group,mesh,memo,box,cyl,disc,rod,ring,curve,ball,shade,turn,patch,seam,legs,V,plane} from './geometry.js';
import {PI,rad,clamp} from './site.js';
import {swatchKey,palette,color} from './design.js';
import {plant,bouquet,votive,vase,fruit,books,slats,art} from './decor.js';

// Rounded upholstery with a soft crown on each face. Cushions compress and
// crease around their edges rather than reading as separate wooden blocks.
export function softbox(g,m,x,y,z,w,h,d,r=.075,loft=.012,tuft=false,pad=0){
  const cord=!!m?.userData?.cord;
  const key='soft'+[w,h,d,r,loft,tuft,cord,pad];
  const geo=memo(key,()=>{
    const n=tuft?202:Math.max(29,Math.ceil(w*(pad?56:38))),v=tuft?126:Math.max(14,Math.ceil(h*(pad?61:44)));
    const seed=(w*5409+h*899+d*6407+pad*1523)|0;
    const frontInset=gathers(w,.158,seed),sideInset=gathers(d,.175,seed+21),topInset=gathers(w,.115,seed+54);
    const relax=creases(w,Math.max(d,h),seed+16,[[9,.21,.057,.006],[12,.132,.029,.004]]);
    const inflate=pad?foam(w,h,d,seed):null;
    const geo=new T.BoxGeometry(w,h,d,n,v,Math.max(19,Math.ceil((pad?54:36)*d)));
    const p=geo.attributes.position,uv=geo.attributes.uv;
    const shade=(tuft||pad)?new T.BufferAttribute(new Float32Array(p.count*3).fill(1),3):null;
    const a=V(),b=V();
    r=Math.min(w*.49,h*.49,d*.49,r);
    const round=t=>Math.sin(t*1.47)/.994924;
    const surface=(u,v,t,i=-1)=>{
      a.set(u*w*.5,v*h*.5,t*d*.5);
      b.set(clamp(a.x,r-w/2,w/2-r),clamp(a.y,r-h/2,h/2-r),clamp(a.z,r-d/2,d/2-r));
      const delta=a.sub(b).normalize();
      const U=u*.5+.5,Z=t*.5+.5,Y=v*.5+.5;
      const pinch=Math.pow(Math.abs(u),7)*Math.sin(31*t+7*v)+Math.pow(Math.abs(t),7)*Math.sin(27*u+v*5);
      const seat=delta.y>0&&d>h,back=delta.z>0&&h>d;
      let crimp=0;
      if(!tuft){
        if(seat)crimp+=delta.y*(frontInset(U,(1-Z)*d)+sideInset(Z,Math.min(U,1-U)*w)+relax(U,Z));
        if(back)crimp+=delta.z*(topInset(U,(1-Y)*h)+frontInset(1-U,Y*h)+relax(U,Y));
      }
      const bulge=loft*(1.95-.64*(u*u+v*v+t*t))+.0015*pinch+clamp(crimp,-.011,.011)*(pad?.65:.83);
      b.addScaledVector(delta,r+bulge);
      if(tuft&&t>.985){
        const {offset,light}=tuftRelief(u,v);
        b.z+=offset;
        if(i>=0)shade.setXYZ(i,light,light,light);
      }
      if(inflate){
        const correction=inflate(u,v,t,b,delta);
        if(i>=0)shade.setXYZ(i,correction,correction,correction);
      }
      if(i<0)return b;
      p.setXYZ(i,b.x,b.y,b.z);
      const ax=Math.abs(delta.x),ay=Math.abs(delta.y);
      if(cord){
        // Use the original box face through the rounded edge so a single
        // cord turns down the front of the seat without a rotated patch.
        const nx=Math.abs(geo.attributes.normal.getX(i)),ny=Math.abs(geo.attributes.normal.getY(i));
        const s=(nx>.5?t*d:u*w)*.5/.48,along=(ny>.5?-t*d:v*h)*.5/.48;
        uv.setXY(i,s+.0028*Math.sin(13*along+7*s)+.0036*pinch+.002*pad,along);
      }else uv.setXY(i,(ax>.66?t*d:u*w)/.65,(ay>.66?t*d:v*h)/.65);
    }
    if(pad)geo.userData.surface=surface;
    for(let i=0;i<p.count;i++){
      a.fromBufferAttribute(p,i);
      surface(round(a.x*2/w),round(a.y*2/h),round(a.z*2/d),i);
    }
    if(shade)geo.setAttribute('color',shade);
    geo.computeVertexNormals();return geo;
  });
  const o=mesh(g,geo,m,x,y,z);
  if(pad)padEdge(o,cord?cloth('#'+m.color.getHexString()):m,geo.userData.surface,w,h,d);
  return o;
}
export function pillow(g,x,y,z,w,h,tint,lean=-.18,roll=0,rough=false,depth=.138){
  const p=group(g,x,y-(Math.abs(lean)<.8?.016:0),z);p.rotation.order='ZXY';p.rotation.x=lean;p.rotation.z=roll;
  const flecked=!!tint?.userData?.boucle,linen=tint?.isMaterial&&!flecked;
  const m=tint?.isMaterial?tint:cloth(tint,rough);
  const seed=Math.floor(2123*x+707*z+1137*w+412*h+918*y+g.position.x*414);
  const casual=Math.abs(lean)<.8,slouch=casual?1:.22;
  const gather=(v,x,width)=>Math.exp(-(((v-x)/width)**2));
  const darts=[gathers(w,.169,seed+14),gathers(w,.103,seed+111),gathers(h,.114,seed+104),gathers(h,.111,seed+121)];
  const crumple=creases(w,h,seed+105,[[7,.163,.024,.009],[11,.103,.015,.006]]);
  const bias=Math.sin(seed*1.17);
  const front=(u,v,k)=>{
    const a=2*u-1,b=2*v-1,ew=(.5-Math.abs(a)*.5)*w,eh=(.5-Math.abs(b)*.5)*h;
    const flange=linen?.021:.008;
    const inside=(d,e)=>clamp((d-flange*.7)/(.5*e-flange*.7),0,1);
    const A=1-inside(ew,w),B=1-inside(eh,h);
    const puff=Math.pow(Math.max(0,(1-A*A)*(1-B*B)),linen?.515:.466);
    const folds=darts[0](u,h*v)+darts[1](u,h*(1-v))+darts[2](v,w*u)+darts[3](v,w*(1-u));
    const q=.42*bias,kink=gather(a,q-.11*b*bias,.208+.034*bias)*gather(b,.925,.363)*(.72+.28*Math.sin(seed));
    const pinch=.024*gather(a+.19*b,.13*bias,.29)*gather(b,.76,.35)+.021*gather(a,-.52,.203)*gather(b,-.62,.212);
    const settle=gather(b,-.43,.523),hollow=gather(a,q+.16*b,.277)*gather(b,.685,.507);
    const shape=depth+.014*Math.cos(a*4.3+bias+b*.6)-pinch-slouch*(.019*kink+.022*hollow)+.012*settle;
    const corner=Math.max(0,(Math.abs(a)-.74)*3.846)*Math.max(0,(Math.abs(b)-.72)*3.571);
    const crush=slouch*gather(b,-.73,.201);
    const rolls=.014*(gather(b,-.6+.162*a+.061*Math.cos(8*a),.094)-.56*gather(b,-.714+.11*a,.073));
    const ripples=(linen?1.06:.84)*(folds+crumple(u,v))+.0036*Math.sin((7+bias)*a-5.67*b+2*bias)+slouch*rolls*.73;
    const seam=.022*a*a+.014*Math.cos(a*2+b+bias)+.02*a*b*bias+folds*.24+.015*crush;
    return [a*w*.5*(.936+.06*b*b+.021*crush-.044*corner)+.012*b*bias+folds*.137,
      b*h*.5*(.938+.066*a*a-.052*corner)-(.023+.008*bias)*(1-a*a)*Math.max(0,b)-.037*slouch*kink+.012*slouch*gather(b,-1,.19)+folds*.182,
      k*(.0018+puff*shape+Math.sqrt(puff)*ripples)+seam];
  };
  const scale=linen?.48:flecked?.332:.29;
  const n=linen?96:62,r=linen?61:49;
  for(const k of [-1,1]){
    const {geometry}=patch(p,m,n,r,(u,v)=>front(u,v,k),[w/scale,h/scale],k<0);
    stitched(geometry,n,r,(u,v)=>{
      const edge=Math.min(Math.min(u,1-u)*w,Math.min(v,1-v)*h);
      return (1-.245*(1-v)**6)*(1-.18*Math.exp(-((edge-(linen?.018:.007))**2)*9500));
    });
  }
  const thread=flecked||linen&&m.userData.cord?cloth('#'+m.color.getHexString()):m;
  const outline=(k,distance)=>{
    const points=[];
    for(let i=0;i<4;i++)for(let j=0;j<42;j++){
      const s=j/42,a=distance/w,b=distance/h;
      const [u,v]=[[s,0],[1,s],[1-s,1],[0,1-s]][i];
      points.push(front(a+u*(1-2*a),b+v*(1-2*b),k));
    }
    return points;
  };
  const welt=outline(1,0);
  curve(p,thread,welt,linen?.0032:.0037,165,5,true);
  const join=outline(1,linen?.015:.006);
  stitches(p,m,[...join,join[0]],[0,0,1],.0059,.00065);
  return p;
}
export function blanket(g,x,y,z,w,length,drop,tint,angle=0){
  const mat=cloth(tint,true);
  const m=material('throw'+tint,{color:tint,map:mat.map,roughness:.963,side:T.DoubleSide});
  const p=group(g,x,y,z,angle);
  const random=rng(1905),total=length+drop;
  const wrinkle=creases(w,total,460,[[14,.213,.053,.021,1.22],[17,.139,.029,.009]]);
  const flute=(u,k,r)=>Math.exp(-((u-k)**2)/(r*r));
  const pos=(u,v)=>{
    const a=2*u-1;
    const drift=.016*Math.cos(u*11)+.046*a+.012*Math.sin(16*u+1);
    const l=v*total+drift*v**3-.022*(1-v)**3*Math.sin(u*11);
    const pinch=u+.033*Math.sin(v*7+u*5)+.058*(v-.5)*a;
    const bank=.055*flute(pinch,.178,.073)-.014*flute(pinch,.25,.034)+.036*flute(pinch,.301,.045)
      +.032*flute(pinch,.692,.051)+.049*flute(pinch,.823,.096)+.019*flute(pinch,.925,.039);
    const wave=bank+.008*Math.sin(32*u+v*5+Math.cos(6*u))+.005*Math.cos(53*u-v*2)+wrinkle(u,v);
    const kick=.016*flute(v,.19+u*.14,.12)-.007*flute(v,.32+u*.2,.069);
    const radius=.066,over=Math.max(0,l-length+radius),angle=Math.min(PI/2,over/radius);
    const hang=Math.max(0,over-radius*PI/2),fall=clamp(hang/drop,0,1);
    const lift=.012+Math.max(-.005,wave+kick);
    const Z=Math.min(l,length-radius)+Math.sin(angle)*(radius+lift)+hang*(.074+.094*a*a)+.009*a*a;
    return [a*w/2*(1-.109*Math.sin(v*5.2))+.021*Math.sin(v*5.37)-.019*a*a*v+.026*v,
      Math.cos(angle)*(radius+lift)-radius-hang-.01*fall*a,Z];
  };
  const n=89,r=92;
  const {geometry}=patch(p,m,n,r,pos,[w/.35,total/.35],true);
  stitched(geometry,n,r,(u,v)=>{
    const hem=Math.min(v,1-v)*total;
    return (1-.11*Math.cos(137*u)**16)*(1-.19*Math.exp(-13300*(hem-.023)**2)-.14*Math.exp(-18900*(hem-.036)**2));
  });
  const seam=(pts)=>curve(p,mat,pts,.0033,89,5);
  for(const s of [.003,.997]){
    seam(Array.from({length:87},(_,i)=>pos(s,i/86)));
    seam(Array.from({length:87},(_,i)=>pos(i/86,s)));
    const along=s<.5?.012:.988;
    stitches(p,m,Array.from({length:87},(_,i)=>pos(along,i/86)),[0,.62,.75],.0078,.001);
  }
  for(let i=0;i<55;i++){
    const u=(i+.52)/55;
    const a=pos(u,1),b=[a[0]+(random()-.5)*.009,a[1]-.011,a[2]+.005];
    rod(p,mat,a,b,.0028,.0031,5);
    const hang=.042+random()*.021,tilt=(random()-.5)*.018;
    for(let k=-1;k<=1;k++){
      const c=[b[0]+tilt*.73+k*.0023,b[1]-hang*.52,b[2]-.003+random()*.006];
      const d=[b[0]+tilt+k*.004,b[1]-hang-.011*random(),b[2]-.007+random()*.016];
      rod(p,mat,b,c,.0014,.0016,4);rod(p,mat,c,d,.0016,.00088,4);
    }
  }
  return p;
}
export function sofa(g,p,c,outside=false,chair=false){
  const {w,d,ch=0}=p;
  const tint=outside?color(c,'deckCloth'):p.r==='guest'?color(c,'guestLinen'):color(c,'upholstery');
  const mat=cloth(tint), accent=outside?'#bc735c':color(c,'accents');
  const oak=outside?M.teak:M.ash,frame=outside?M.teak:mat;
  const depth=ch?d*1.675:d;
  const base=.206,h=.48;
  const arm=chair?.096:.116;
  const count=chair?1:w<2.10?2:3,cw=(w-2*arm-.024)/count;
  // The actual splayed feet and matching chaise runners cast the close
  // shadow. Only a faint broad penumbra is needed under the frame.
  shade(g,0,0,w*1.24,d*1.52,.022,.236);
  legs(g,oak,w-.245,d-.203,.002,.211,.03,.046);
  if(outside){
    box(g,oak,0,.235,0,w,.122,d,.021);
    for(let i=0;i<12;i++)box(g,oak,(i/11-.5)*(w-.082),.499,-d/2+.065,.072,.558,.034,.006);
    for(const s of [-1,1]){
      box(g,oak,s*(w/2-arm*.48),.538,0,arm*.91,.06,d,.014);
      for(const q of [-1,1])box(g,oak,s*(w/2-arm*.48),.411,q*(d/2-.078),.051,.28,.05,.004);
    }
    box(g,oak,0,.745,-d/2+.047,w,.116,.061,.012);
  }else{
    box(g,mat,0,.265,0,w-.032,.162,d-.013,.054,3);
    box(g,mat,0,.543,-d/2+.081,w,.57,.165,.058,3);
    for(const s of [-1,1]){
      const ax=s*(w/2-arm/2);
      box(g,mat,ax,.468,.026,arm,.552,d-.024,.042,3);
      seam(g,mat,ax,.711,.024,arm-.021,d-.046,.036,.0021);
      box(g,mat,ax,.427,d/2-.014,arm-.013,.40,.049,.024,2);
    }
  }
  for(let i=0;i<count;i++){
    const x=(i+.5-count/2)*cw;
    const extended=ch&&((i===0&&ch<0)||(i===count-1&&ch>0));
    const extra=extended?depth-d:0,dx=extended?x+ch*arm*.36:x,ww=cw-.008+(extended?arm*.72:0);
    if(extended){
      box(g,mat,dx,.255,d/2+extra*.45,ww-.028,.166,extra+.052,.042,2);
      shade(g,dx,d/2+.18,ww*1.54,extra*2.56,.022,.29);
      for(const j of [-1,1])rod(g,oak,[dx+j*(ww*.425),0,d/2+extra-.113],[dx+j*(ww*.402),.212,d/2+extra-.13],.017,.029);
    }
    const length=d-.137+extra,off=.104+extra/2;
    softbox(g,mat,dx,.408,off,ww,.161,length,.059,.011,false,i+1);
    const s=softbox(g,mat,x,.686,-d/2+.222,cw-.003,.493,.224,.091,.022,false,i+8);
    s.rotation.x=-.195-(i%2)*.034;s.rotation.y=.025*Math.sin(i+3);
    s.rotation.z=.014*Math.cos(4*i+.93);
  }
  if(ch){
    const x=ch*cw;
    blanket(g,x,.506,.445,cw*.84,d*.772,.354,accent,ch*2.5);
  }
  if(chair){
    const pil=pillow(g,.048,.665,.006,w*.54,.39,accent,-.28,-.16,true,.102);
    pil.rotation.y=.12;
  }else{
    for(const s of [-1,1]){
      const a=s*(w/2-.378);
      const wool=outside?accent:boucle(s<0?'#947968':'#a48a74');
      const q=pillow(g,a,.687,-.053,.449,.453,wool,-.277,s*.128,false,.112);
      q.rotation.y=-s*.217;
      const front=pillow(g,s*(w/2-.568),.666,.126,.408,.404,outside?'#d8c29d':s<0?'#57423d':'#483937',-.394,-s*.145,false,.117);
      front.rotation.y=-s*.431;
    }
  }
}
export function coffee(g,p,outside=false){
  const {w,d}=p;
  const t=outside?M.teak:M.pale;
  const h=outside?.40:.433;
  if(outside){
    for(let i=0;i<6;i++)box(g,t,0,h,(i-2.5)*d/6,w,.056,d/6-.009,.005);
    legs(g,t,w-.16,d-.124,0,h-.021,.029,0,true);
  }else{
    const top=turn(g,t,0,h,0,[[0,-.019],[.47,-.019],[.496,-.011],[.5,.001],[.497,.013],[.49,.018],[0,.018]],64);
    top.scale.set(w,1,d);
    for(let i=0;i<3;i++){
      const a=i/3*PI*2,bx=w*.365*Math.cos(a),bz=d*.411*Math.sin(a);
      rod(g,t,[bx,.012,bz],[bx*.82,h-.022,bz*.78],.017,.031,16);
    }
  }
  shade(g,0,0,w*1.18,d*1.53,.022,.126);
  const y=h+(outside?.0284:.01845);
  votive(g,w*.165,y,-.031,1.05);votive(g,w*.232,y,.062,.82);
  if(!outside)fruit(g,-w*.156,y-.00235,-.018,.78);
  else plant(g,-w*.22,y,0,.28,'terra','palm');
}
export function media(g,p){
  const {w,d}=p;
  const h=.483;
  box(g,M.ash,0,.298,0,w,.369,d,.009);
  for(let i=0;i<3;i++){
    const x=w*(i-1)/3;box(g,M.trim,x,.296,.006,w/3-.013,.348,d+.014,.008);
  }
  box(g,M.pale,0,h,0,w+.006,.021,d+.02,.003);
  for(const s of [-1,1])box(g,M.ash,s*(w/2-.008),.297,0,.02,.366,d+.016,.003);
  legs(g,M.base,w-.096,d-.078,.0,.13,.021,.005);
  shade(g,0,0,w*1.21,d*1.99,.013,.43);
  const z=-d/2+.037;
  box(g,'#242528',0,1.244,z,w*.729,.80,.052,.016,2);
  box(g,M.tv,0,1.245,z+.027,w*.716,.777,.013,.006);
  mirror(g,0,1.245,z+.035,w*.712,.774,'tv');
  box(g,M.black,0,.836,z,.14,.012,.024);
  box(g,M.base,0,.835,z+.016,.009,.006,.003);
  rod(g,M.base,[0,.818,z],[0,.492,z],.007);
  for(const i of [-1,1]){
    const x=w*.394+i*.06;
    disc(g,M.brass,x,.506,.055,.036,.02);
    disc(g,M.brass,x,.59+i*.015,.055,.008,.163+i*.034);
    disc(g,M.trim,x,.736+i*.036,.055,.012,.142+i*.021);
  }
  plant(g,-w*.392,.503,0,.324,'pale','ficus',64);
  box(g,M.black,0,.512,.083,.696,.043,.104,.016);
}
export function bookshelf(g,p){
  const {w,d}=p, a=M.ash,h=p.id==='guestBooks'?1.06:1.524;
  const n=h<1.1?3:4;
  for(const s of [-1,1])box(g,a,s*(w/2-.012),h/2,0,.025,h,d,.004);
  box(g,M.pale,0,h*.5,-d/2+.012,w-.04,h,.015);
  for(let i=0;i<=n;i++){
    const y=.051+(h-.062)*i/n;
    box(g,a,0,y,0,w,.024,d,.003);
    if(i>0&&i<n)books(g,-w*.39,y+.012,.018,w*(i%2?.58:.76),.265,555*i);
  }
  box(g,M.base,0,.245,d/2-.012,w-.034,.36,.024,.004);
  vase(g,-.117,h+.003,-.012,.85,'#44403a');
  bouquet(g,.106,h,.03,.343,false);
  shade(g,0,0,w*1.28,d*1.32);
}
export function standingLamp(g){
  disc(g,M.blackMetal,0,.018,0,.167,.034);shade(g,0,0,.42,.42,.025);
  disc(g,M.brass,0,.054,0,.038,.045);
  disc(g,M.blackMetal,0,.805,0,.012,1.51);
  const h=1.583;
  disc(g,M.brass,0,h-.068,0,.052,.148);
  const m=glow('#f7e7c7',.36);
  turn(g,m,0,h,0,[[.207,-.138],[.226,-.107],[.159,.115],[.15,.135],[.143,.133],[.189,-.126]],42);
  ball(g,M.bulb,0,h-.016,0,.067,.085,.067);ring(g,M.brass,0,h+.131,0,.149,.004);
}
export function chair(g,x,y,z,a,tint='#232220',outdoor=false,cushion=null){
  const p=group(g,x,y,z,a),m=outdoor?M.teak:wood(tint);
  const seat=turn(p,m,0,.451,0,[[0,-.024],[.166,-.024],[.185,-.022],[.202,-.015],[.208,-.008],[.21,.003],[.208,.013],[.203,.018],[.19,.021],[.171,.021],[.132,.016],[.071,.011],[0,.009]],40);
  seat.scale.z=.97;
  if(cushion)pad(p,cushion);
  for(const s of [-1,1])for(const q of [-1,1]){
    const x=s*.127,z=q*.121;
    const foot=[x*1.41,.006,z*1.46];
    rod(p,m,foot,[x,.445,z],.0116,.0186,14);
    disc(p,M.black,foot[0],.003,foot[2],.011,.006,12);
    rod(p,m,[x*1.032,.408,z*1.032],[x,.434,z],.0188,.0224,14);
    if(q>0)rod(p,m,[x*1.27,.163,-.154],[x*1.27,.163,.154],.0096,.0096,10);
  }
  rod(p,m,[-.159,.163,0],[.159,.163,0],.0091,.0091,12);
  // A single steam-bent rail. Its high, wide centre supports the back,
  // tapering in height towards the ends where fingers wrap around it.
  const profile=t=>{
    const a=(t-.5)*3.78,bend=Math.cos(a);
    return [.232*Math.sin(a),.745+.068*bend,-.212*bend-.011,a];
  };
  const arc=(t,r)=>{
    const [x,y,z,a]=profile(t);
    const tip=.754+.246*Math.min(1,Math.min(t,1-t)*80)**.42;
    const b=r*PI*2,side=.0157*Math.sin(b)*tip;
    const lift=(.019+.0139*Math.cos(a))*Math.cos(b)*tip;
    return [x+Math.sin(a)*side,y+lift,z-Math.cos(a)*side-lift*.16];
  };
  patch(p,m,56,12,arc,[.846,.145]);
  for(const t of [0,1]){
    const [x,y,z,a]=profile(t);
    ball(p,m,x,y,z,.012,.013,.012,12);
  }
  for(const t of [.014,.165,.288,.395,.5,.605,.712,.835,.986]){
    const [x,y,z]=profile(t);
    const bottom=[x*(t>.08&&t<.92?.707:.814),.449,z*.765];
    const end=[x,y-.006,z];
    const v=V(...end).sub(V(...bottom)),len=v.length();
    const pin=turn(p,m,...bottom,[[.009,0],[.011,.028],[.009,len*.27],[.0076,len*.72],[.0086,len-.016],[.0096,len]],10);
    pin.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());
  }
  shade(p,0,.021,.58,.61,.013,.18);
}
export function dinner(g,p,c){
  const {w,d,k}=p, h=.748;
  const {W,D,sx,sz,seats,round,bench,outdoor:outside}=diningLayout(p);
  const m=outside?M.teak:wood(color(c,'table')),t=outside?'#a77b54':color(c,'chairs');
  if(k==='bistro')g.scale.set(sx,1,sz);
  if(round){
    turn(g,m,0,h,0,[[0,-.021],[W*.476,-.021],[W*.498,-.009],[W*.5,.014],[W*.497,.021],[0,.021]],54);
    const mat=M.blackMetal;
    if(!outside){
      for(const a of [-1,1])for(const b of [-1,1]){
        const x=a*W*.174,z=b*W*.17;
        rod(g,mat,[x*1.085,.024,z*1.085],[x*.5,h-.02,z*.5],.018,.022);
        rod(g,mat,[x*1.085,.029,z*1.085],[-x*1.085,.029,-z*1.085],.0145);
      }
    }else{
      disc(g,mat,0,.022,0,.219,.034);disc(g,mat,0,h/2,0,.034,h-.05);
    }
    for(const seat of seats)chair(g,seat.x,0,seat.z,seat.a,t,outside);
  }else{
    if(outside){
      const boards=['#b2855d','#ab825f','#a07853','#a88159','#b58962','#a87953','#a57852','#b48a63'];
      for(let i=0;i<8;i++)box(g,wood(boards[i],false,'teak'),0,h,(i-3.5)*D/8,W,.05,D/8-.006,.005);
      for(const s of [-1,1]){
        box(g,m,0,h-.061,s*(D*.5-.101),W-.173,.081,.036,.004);
        box(g,m,s*(W*.5-.094),h-.059,0,.043,.075,D-.067,.005);
        for(const z of [-1,1])disc(g,M.brushed,s*(W*.5-.093),.696,z*(D*.5-.081),.007,.014,9).rotation.x=PI/2;
      }
    }
    else box(g,m,0,h,0,W,.046,D,.022,3);
    legs(g,m,W-.194,D-.173,.006,h-.023,.036,.037);
    for(const seat of seats)if(!seat.bench)chair(g,seat.x,0,seat.z,seat.a,t,outside,outside?color(c,'deckCloth'):null);
    if(bench){
      box(g,M.oak,0,.235,-.664,W,.46,.398,.018,2);
      softbox(g,cloth('#aea18d'),0,.504,-.664,W,.086,.402,.035,.01);
      box(g,M.pale,0,.646,-.834,W,.383,.064,.029);
    }
  }
  shade(g,0,0,W*1.35,D*1.62,.015,.29);
  if(c.still&&!outside){
    const y=h+(round?.0214:.0234);
    bouquet(g,.045,y,0,.425);votive(g,-.177,y,-.062,.83);
  }
  if(outside){
    if(k==='alfresco'){
      if(!c.pergola&&c.shade!==2)parasol(g,c.shade===1);
      setTable(g,W,D,h-.002,seats,c.patioSetting);
    }else votive(g,0,h+.023,.04);
  }
}

