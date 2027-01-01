import * as T from 'three';
import {mirror} from './reflections.js';
import {M,wood,paint,ceramic,material,glow,picture} from './materials.js';
import {group,mesh,batch,box,block,plane,floor,disc,rod,cyl,ball,ring,shade,curve} from './geometry.js';
import {spots,windows,glazing,PI,W,D,mid,rad,clamp} from './site.js';
import {doorMount} from './movement.js';
import {casing,windowFrame} from './profile.js';
const head=2.13, sill=.60, cut=.92;
function opening(g,u,v,room,H){
  const {sill:base,head:top,outer,inset}=casing;
  const hh=top-base,centre=(base+top)/2;
  const limestone=material('grey limestone',{map:M.render.map,color:'#cecac1',bumpMap:M.render.map,bumpScale:.0018,roughness:.58},[.48,.46]);
  box(g,M.wall,0,sill/2,0,v,sill,.331);
  box(g,M.trim,0,.048,.17,v,.082,.022,.003);
  box(g,limestone,0,sill+.006,.081,v+.066,.031,.286,.003,2);
  box(g,'#b3afa7',0,sill-.003,.223,v+.063,.009,.005,.002);
  box(u,M.wall,0,(H+head)/2,0,v,H-head,.331);
  const flashing=material('coated-aluminium',{color:'#707c6b',metalness:.22,roughness:.432});
  const stop=material('frame channel',{color:'#4d544c',metalness:.134,roughness:.652});
  const glassback=material('edge of glass',{color:'#424642',metalness:.384,roughness:.487});
  const black='#242928',half=v/2;
  const {fixed,width:ff,bottom,upper}=windowFrame(room);
  for(const s of [-1,1]){
    // The full-depth return is visible from inside. A narrow, dark
    // aluminium rebate separates the outer skin from the light lining.
    const x=s*(half-ff/2);
    box(u,M.trim,x,centre,-.054,ff,hh,.123,.004);
    box(u,'#d7d9d4',s*(half-ff-.004),centre,.005,.013,hh,.019);
    box(u,M.trim,s*(half+.029),1.375,.173,.062,1.56,.022,.003);
    box(u,M.fascia,s*(half+outer*.5),centre,-.194,outer+.005,hh+.14,.079,.003);
    box(u,stop,s*(half-.009),centre,-.164,.018,hh,.111,.0015);
    box(u,flashing,x,centre,-.123,ff-.009,hh,.028,.002);
    box(u,glassback,s*(half-ff),centre,-.112,.011,hh-.075,.047);
    box(u,black,s*(half-ff-.004),centre,-.103,.005,hh-.085,.012);
    box(u,'#c7c7c3',s*(half-ff+.004),centre,-.033,.013,hh-.176,.023,.002);
    if(!fixed)box(u,stop,s*(half-inset*.5),centre,-.138,.005,hh-.048,.003);
  }
  for(const [y,s,where] of [[bottom,-1,g],[upper,1,u]]){
    box(where,M.trim,0,y+.045*s,-.056,v-ff*2+.004,.092,.121,.005);
    box(where,'#dbdbd8',0,y+.004*s,.001,v-ff*2,.015,.022);
    box(where,flashing,0,y+.036*s,-.121,v-ff*2,.073,.03,.002);
    box(where,glassback,0,y,-.114,v-ff*2,.01,.042);
    box(where,black,0,y,-.103,v-ff*2,.006,.012);
    if(!fixed)box(where,stop,0,y+.048*s,-.137,v-ff*2,.005,.003);
  }
  box(u,M.trim,0,2.159,.172,v+.12,.063,.023,.003);
  box(u,M.fascia,0,top+.035,-.194,v+.109,.068,.078,.002);
  box(u,flashing,0,top+.063,-.218,v+.141,.009,.085,.001);
  box(g,M.fascia,0,base-.037,-.194,v+.103,.073,.078,.002);
  // Bent sheet-metal drip, with turned ends and a short return at the lip.
  box(g,flashing,0,base+.009,-.187,v+.019,.011,.165,.002).rotation.x=-.19;
  box(g,stop,0,base-.018,-.267,v+.024,.032,.011,.002);
  for(const s of [-1,1]){
    box(g,flashing,s*(half+.011),base+.015,-.189,.007,.033,.151,.001).rotation.x=-.19;
    box(g,'#282e2a',s*(half-.152),base+.045,-.138,.023,.007,.004,.001);
    box(g,flashing,s*(half-.152),base+.05,-.141,.03,.004,.01,.001);
  }
  const span=v-ff*2-.006,tall=upper-bottom,mid=(upper+bottom)*.5;
  plane(u,M.exteriorGlass,0,mid,-.09,span,tall);
  mirror(u,0,mid,-.097,span,tall,'window');
  mirror(u,0,mid,-.074,span,tall,'innerPane');
  if(fixed)return;
  const x=half-ff*.56;
  box(u,M.brushed,x,1.25,.019,.027,.067,.028,.004);
  rod(u,M.chrome,[x,1.27,.063],[x,1.145,.063],.009);
  rod(u,M.chrome,[x,1.27,.063],[x,1.27,.014],.009);
  for(const y of [.743,1.984])disc(u,M.trim,-half+.057,y,.011,.008,.075,9);
}
export function shell(low,high,cap,roof,{H,doors,walls,roomRects},floorTone=0) {
  // Wood continuous across the open space. Separate, dimensioned stone fields.
  block(low,M.render,-.16,-.334,8.624,11.232,-.255,-.012);
  const oak=floorTone?M.floor.clone():M.floor;
  if(floorTone)oak.color.set(floorTone===1?'#f2cea7':'#aa856d');
  block(low,oak,0,0,W,D,-.012,0).userData.pick='f:floorTone';
  floor(low,M.tile_entry,roomRects.study.X+.099,8.614,4.496,D,.004);
  floor(low,M.tile_norr,1.507,3.196,2.41,4.987,.004);
  floor(low,M.tile_norr,0,5.1,2.406,7.54,.004);
  floor(low,M.tile_mosaic,0,6.736,.8,7.536,.008);
  block(roof,M.ceiling,-.155,-.334,8.624,11.232,H,H+.154);
  for(const [i,w] of walls.entries()){
    const {x,z,X,Z}=w;
    block(low,M.wall,x,z,X,Z,0,cut);
    block(high,M.wall,x,z,X,Z,cut,H+.002);
    block(cap,'#777369',x-.004,z-.004,X+.004,Z+.004,cut-.005,cut+.009);
    // small reveals caused by the trim are visible in low, grazing light
    block(low,M.trim,x-.013,z-.014,X+.013,Z+.014,.008,.085,.003);
    block(low,'#e1dbd1',x-.012,z-.012,X+.012,Z+.012,.001,.012);
  }
  for(const [i,o] of windows.entries()){
    const w=glazing[i],{x,z,X,Z}=w, v=o.end-o.start;
    const g=group(low,(x+X)/2,0,(z+Z)/2,o.at==='south'?-90:o.at==='west'?180:0);
    const u=group(high,g.position.x,0,g.position.z,o.at==='south'?-90:o.at==='west'?180:0);
    opening(g,u,v,o.room,H);
  }
  for(const d of doors){
    const {x,z,X,Z,horiz,width:w,exterior}=d;
    const t=horiz?Z-z:X-x,a=horiz?0:90;
    const u=group(high,(x+X)/2,0,(z+Z)/2,a),l=group(low,(x+X)/2,0,(z+Z)/2,a);
    box(u,M.wall,0,(H+head)/2,0,w,H-head,t);
    box(l,exterior?M.brushed:M.pale,0,.012,0,w,.024,t+.023,.003);
    for(const j of [-1,1]){
      const X=j*(w/2-.021);
      box(u,M.trim,X,(head+cut)/2,0,.042,head-cut,t+.006);
      box(l,M.trim,X,cut/2,0,.042,cut,t+.006);
      for(const k of [-1,1]){
        const trimMat=exterior&&((d.id==='terrace'&&k<0)||(d.id==='front'&&k>0))?M.fascia:M.trim;
        box(u,trimMat,X+j*.036,(head+cut)/2,k*(t/2+.012),.072,head-cut,.026,.004);
        box(l,trimMat,X+j*.036,cut/2,k*(t/2+.012),.072,cut,.026,.004);
      }
    }
    if(d.id==='front'){
      box(l,M.brushed,0,.026,t/2+.011,w,.014,.067,.002);
      for(let j=0;j<4;j++)box(l,M.steel,0,.034,t/2-.015+j*.011,w-.01,.003,.005);
      box(u,M.brushed,w/2+.034,1.304,t/2+.094,.048,.095,.023,.005);
      disc(u,M.blackMetal,w/2+.034,1.296,t/2+.109,.016,.009,20).rotation.x=PI/2;
      disc(u,M.trim,w/2+.034,1.296,t/2+.115,.011,.004,20).rotation.x=PI/2;
    }
    box(u,M.trim,0,head-.02,0,w,.042,t+.016);
    for(const j of [-1,1])box(u,M.trim,0,head+.031,j*(t/2+.012),w+.102,.073,.026,.003);
  }
  // Tiled bathroom as ordered, and only a skirting of tile in the separate WC.
  const bath=doors.find(d=>d.id==='bath');
  for(const [x,z,width,a] of [[1.201,5.104,2.405,0],[1.201,7.531,2.405,180],[.004,6.32,2.436,90],[2.397,(5.101+bath.z)/2,bath.z-5.100,-90],[2.397,(bath.Z+7.536)/2,7.537-bath.Z,-90]]){
    plane(low,M.tile_wall,x,cut/2,z,width,cut,0,a);
    const panel=plane(high,M.tile_wall,x,(cut+H)/2,z,width,H-cut,0,a);
    offsetUV(panel,cut/1.8);
  }
  plane(high,M.tile_wall,2.397,(2.175+H)/2,(bath.z+bath.Z)/2,bath.width+.007,H-2.175,0,-90);
  box(low,M.tile_norr,1.518,.08,4.10,.027,.15,1.78);
  for(const z of [3.212,4.971])box(low,M.tile_norr,1.95,.08,z,.887,.15,.03);
  // Ceiling spots from the order, five by the galley, three in each of entry and bath.
  for(const [index,[x,z]] of spots.entries()){
    disc(roof,M.trim,x,H-.003,z,.054,.007);
    disc(roof,'#c7c6c2',x,H-.006,z,.040,.004);
    ring(roof,M.brushed,x,H-.007,z,.036,.0025);
    disc(roof,M.light,x,H-.008,z,.033,.005).userData.socket=index;
  }
  for(const [x,z] of [[.83,4.14],[1.96,4.08]]){
    disc(roof,M.base,x,H-.047,z,.16,.082);disc(roof,M.light,x,H-.09,z,.145,.028).userData.socket=x<1?11:12;
  }
  box(roof,'#e0dfd9',3.09,H-.009,5.51,.71,.023,1.06);
  box(roof,M.trim,3.09,H-.026,5.51,.672,.017,1.025);
  for(const [x,z,a] of [[3.87,8.587,180],[1.85,7.651,0],[4.609,7.34,90],[4.61,8.94,90],[4.481,9.12,-90],[2.52,6.98,90],[1.81,3.083,180]]){
    const p=group(high,x,0,z,a);
    box(p,M.trim,0,1.095,0,.091,.091,.016,.004);
    box(p,'#ededea',0,1.095,.01,.067,.061,.008,.002);
  }
}
function offsetUV(o,t){
  const g=o.geometry=o.geometry.clone(),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)+t);
}
function frontLeaf(p,w){
  const center=.510*w,bottom=.747,top=1.905,hw=.069;
  const outline=new T.Shape();
  outline.moveTo(.002,.023);outline.lineTo(w-.002,.023);
  outline.lineTo(w-.002,2.083);outline.lineTo(.002,2.083);outline.closePath();
  const hole=new T.Path();
  hole.moveTo(center-hw,bottom);hole.lineTo(center-hw,top);
  hole.lineTo(center+hw,top);hole.lineTo(center+hw,bottom);hole.closePath();
  outline.holes.push(hole);
  const slab=new T.ExtrudeGeometry(outline,{depth:.074,bevelSegments:2,bevelThickness:.002,bevelSize:.002});
  mesh(p,slab,ceramic('#f6f7f5'),0,0,-.037);
  const middle=(top+bottom)/2,v=top-bottom;
  const strip=material('glaze-entry',{color:'#b8d2d7',opacity:.21,transparent:true,side:T.DoubleSide,roughness:.228,metalness:.245,depthWrite:false});
  plane(p,strip,center,middle,0,hw*2,v);
  const pane=mirror(p,center,middle,.021,hw*2-.005,v-.012,'window');pane.rotation.y=0;
  mirror(p,center,middle,-.021,hw*2-.005,v-.012,'innerPane').rotation.y=PI;
  for(const s of [-1,1]){
    for(const a of [-1,1]){
      box(p,M.trim,center+a*(hw+.006),middle,s*.039,.016,v+.027,.014,.0025);
      box(p,'#494c4a',center+a*(hw-.003),middle,s*.025,.006,v-.002,.01);
      box(p,M.trim,center,middle+a*(v*.5+.006),s*.039,hw*2,.014,.014,.002);
    }
    box(p,M.brushed,w/2,.081,s*.04,w-.017,.116,.005,.002);
    for(const a of [-1,1])disc(p,M.steel,w/2+a*(w*.5-.028),.113,s*.043,.003,.0015,8).rotation.x=PI/2;
  }
}
function handle(p,d,w){
  for(const k of [-1,1]){
    const zz=k*(d.exterior?.042:.023);
    const q=group(p,w-.069,1.014,zz);
    const rose=d.exterior?M.brushed:M.chrome;
    for(const y of [0,-.084]){
      disc(q,M.blackMetal,0,y,0,.0275,.0025,26).rotation.x=PI/2;
      disc(q,rose,0,y,k*.004,.027,.008,26).rotation.x=PI/2;
      ring(q,M.chrome,0,y,k*.008,.0245,.0013,true,26);
      for(const s of [-1,1])disc(q,M.blackMetal,s*.02,y,k*.008,.0018,.0016,7).rotation.x=PI/2;
    }
    const end=k*.061;
    disc(q,M.brushed,0,0,k*.013,.016,.018,22).rotation.x=PI/2;
    curve(q,rose,[[0,0,.012*k],[0,0,.043*k],[-.003,0,.054*k],[-.014,0,end],[-.029,0,end],[-.103,0,end],[-.124,0,.058*k]],.0104,19,10);
    ball(q,rose,-.124,0,.058*k,.009,.0102,.0102,12);
    if(k<0&&d.id==='front'||k===1&&['wc','bath'].includes(d.id)){
      disc(q,M.chrome,0,-.084,k*.011,.014,.013,24).rotation.x=PI/2;
      box(q,rose,0,-.084,k*.024,.012,.042,.022,.005).rotation.z=.182;
    }else{
      disc(q,M.brushed,0,-.084,k*.009,.011,.007,18).rotation.x=PI/2;
      disc(q,M.black,0,-.08,k*.013,.004,.002,10).rotation.x=PI/2;
      box(q,M.black,0,-.086,k*.013,.0035,.013,.002);
    }
    for(const y of [.301,1.058,1.796])if(k===1||d.exterior){
      disc(p,rose,.002,y,zz,.008,.087,12);
      for(const h of [-.018,.018])ring(p,M.blackMetal,.002,y+h,zz,.008,.00085,false,12);
    }
  }
  box(p,M.brushed,w,1.0,0,.004,.194,d.exterior?.035:.024,.001);
  box(p,M.chrome,w+.004,1.014,0,.009,.024,.016,.003);
}
export function hinged(root,doors){
  return doors.map(d=>{
    const {px,pz,w,start:degrees,arc:angle,midX,midZ}=doorMount(d);
    const start=rad(degrees),arc=rad(angle);
    const p=group(root,px,0,pz);
    p.userData.openId=d.id;
    const material=M.trim;
    if(d.id==='terrace'){
      for(const x of [.054,w-.054])box(p,material,x,1.054,0,.108,2.062,.081,.006);
      for(const y of [.11,2.02])box(p,material,w/2,y,0,w-.2,y===.11?.18:.128,.081,.004);
      // The reference door has a low horizontal rail at sill height.
      box(p,material,w/2,.619,0,w-.199,.056,.076,.003);
      for(const y of [.584,.653])box(p,'#3a403b',w/2,y,0,w-.219,.009,.027,.001);
      plane(p,M.glass,w/2,1.08,-.012,w-.2,1.776);
      const patio=mirror(p,w/2,1.08,.002,w-.218,1.762,'window');
      patio.rotation.y=0;
      mirror(p,w/2,1.08,-.021,w-.218,1.762,'innerPane').rotation.y=PI;
    }else if(d.id==='front')frontLeaf(p,w);
    else box(p,material,w/2,1.053,0,w,2.064,.041,.004);
    handle(p,d,w);
    batch(p);p.rotation.y=start+arc;
    return {p,start,arc,midX,midZ,open:1,...d};
  });
}
export function moveDoors(entries,cam,dt,force=false,manual=null){
  let dirty=false;
  for(const d of entries){
    if(manual?.kind==='doors'&&manual.get(d.id))continue;
    const dist=Math.hypot(d.midX-cam.x,d.midZ-cam.z);
    const target=manual?.kind==='bike'&&d.id==='front'?1:manual?.kind==='wardrobes'&&d.id==='bed'?(dist<.587?1:0):d.exterior?(dist<1.54?1:0):d.id==='closet'?(dist<1.05||cam.x<1.35&&cam.z>3.1&&cam.z<5?1:0):1;
    const next=force?target:d.open+clamp(target-d.open,-dt*2,dt*2);
    if(Math.abs(d.open-next)>.00001||force){
      d.open=next;d.p.rotation.y=d.start+d.arc*next*next*(3-2*next);dirty=true;
    }
  }
  return dirty;
}

