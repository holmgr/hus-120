import {objectAt} from './objects.js';
import {creases,stitched} from './textiles.js';
import * as T from 'three';
import {assembly,drawer,lowerBody,cupboard,coldStorage,dishwasher} from './cabinetry.js';
import {lowerBays,upperBays} from './movement.js';
import {appliances,coffeeCorner,utensils} from './appliances.js';
import {laundryPair} from './laundry.js';
import {mirror} from './reflections.js';
import {M,cloth,material,paint,ceramic,glow,wood,rng,picture} from './materials.js';
import {group,mesh,memo,box,block,cyl,disc,rod,ring,curve,ball,shade,turn,patch,seam,legs,V,plane} from './geometry.js';
import {PI,rad,clamp,W,H} from './site.js';
import {swatchKey,palette,color} from './design.js';
import {plant,bouquet,votive,vase,fruit,books,slats,art,planter,rug} from './decor.js';
import {softbox} from './seating.js';

function pull(g,x,y,z,vertical=false,span=.128,mat=M.chrome){
  const h=span*.5,bend=.0102;
  const point=(u,d)=>vertical?[x,y+u,z+d]:[x+u,y,z+d];
  // Akleja and T1 both have a continuous rounded bend at the post and
  // a slightly wider circular foot at each mounting centre.
  const path=[];
  for(const s of [-1,1]){
    const pos=point(h*s,.0026);
    disc(g,mat,...pos,.0073,.0052,14).rotation.x=PI/2;
    const foot=point(h*s,.0046);
    disc(g,mat,...foot,.0053,.0044,14).rotation.x=PI/2;
  }
  path.push(point(-h,.003),point(-h,.015));
  for(let i=0;i<6;i++)path.push(point(-h+bend*(1-Math.cos(PI*i/10)),.018+bend*Math.sin(PI*i/10)));
  path.push(point(-h*.6,.0282),point(0,.0282),point(h*.6,.0282));
  for(let i=5;i>=0;i--)path.push(point(h-bend*(1-Math.cos(PI*i/10)),.018+bend*Math.sin(PI*i/10)));
  path.push(point(h,.015),point(h,.003));
  curve(g,mat,path,.0048,31,9);
}
function face(g,x1,x2,y1,y2,z,mat=M.dim,a='top',span=.128){
  const width=x2-x1;
  box(g,mat,(x1+x2)/2,(y1+y2)/2,z-.012,width-.006,y2-y1-.005,.024,.0025,1);
  if(a==='top')pull(g,(x1+x2)/2,y2-.059,z,false,span);
  if(a==='left'||a==='right')pull(g,a==='left'?x1+.046:x2-.046,y1+.139,z,true,span);
}
// Sweep a rounded rectangle from the outside edge, over the lip and down
// to the waste. Each ring defines width, depth, corner radius, height and
// an optional shift to leave a ledge behind the bowl for the mixer.
function bowl(g,m,x,z,profile){
  const count=9;
  return patch(g,m,4*count,profile.length-1,(u,v)=>{
    const i=Math.round(u*4*count)%(4*count),corner=Math.floor(i/count);
    const [w,d,r,y,dz=0]=profile[Math.round(v*(profile.length-1))];
    const a=PI*.5*(corner+i%count/(count-1));
    const dx=(corner===0||corner===3?1:-1)*(w*.5-r)+Math.cos(a)*r;
    const depth=(corner<2?1:-1)*(d*.5-r)+Math.sin(a)*r;
    return [x+dx,y,z+depth+dz];
  },[1,1],true);
}
function strainer(g,x,y,z){
  disc(g,M.brushed,x,y,z,.048,.004,40);
  ring(g,M.chrome,x,y+.002,z,.0465,.0021);
  disc(g,M.black,x,y+.002,z,.037,.002);
  disc(g,M.brushed,x,y+.005,z,.033,.004,40);
  for(let i=0;i<12;i++){
    const a=PI*i/6;
    box(g,M.black,x+.024*Math.sin(a),y+.007,z+.024*Math.cos(a),.004,.001,.012,.0004).rotation.y=a;
  }
  disc(g,M.chrome,x,y+.009,z,.012,.004);
}
function spout(g,x,y,z,tall=true){
  const p=group(g,x,y,z);
  if(tall){
    disc(p,M.chrome,0,.022,0,.032,.044);disc(p,M.chrome,0,.099,0,.022,.19);
    curve(p,M.chrome,[[0,.165,0],[0,.292,0],[0,.358,.031],[0,.378,.087],[0,.369,.155],[0,.325,.203],[0,.269,.211]],.013,22,10);
    disc(p,M.chrome,0,.264,.211,.018,.036);
    rod(p,M.chrome,[.014,.078,0],[.056,.078,0],.024);
    rod(p,M.chrome,[.055,.084,.013],[.057,.154,.027],.007);
  }else{
    // A close-fitting chrome lever, separate cartridge ring and aerator.
    turn(p,M.chrome,0,0,0,[[.029,0],[.029,.003],[.027,.006],[.024,.006],[.0225,.01],[.021,.117],[.021,.14],[.019,.143],[.016,.143],[.016,.15],[0,.15]],32);
    ring(p,M.blackMetal,0,.145,0,.018,.00135);
    const arm=group(p,0,.122,.01);arm.rotation.x=-.042;
    box(arm,M.chrome,0,0,.054,.035,.021,.129,.008,3);
    disc(arm,M.chrome,0,-.013,.105,.0138,.011,24);
    disc(arm,M.blackMetal,0,-.0193,.105,.0115,.0026,22);
    const lever=group(p,0,.154,0);lever.rotation.x=-.097;
    disc(lever,M.chrome,0,.001,0,.022,.017,32);
    box(lever,M.chrome,0,.005,.041,.031,.009,.101,.004,3);
    for(const i of [-1,1])ball(lever,i>0?'#344d73':'#b24129',i*.005,-.002,.021,.0021,.0021,.001,10);
  }
}
function soap(g,x,y,z,tint='#8b582d',scale=1){
  const p=group(g,x,y,z);
  p.scale.setScalar(scale);
  cyl(p,ceramic(tint),0,.074,0,.033,.035,.143,18);
  cyl(p,ceramic(tint),0,.151,0,.017,.033,.019,18);
  const label=picture('soap-paper',(g,w,h)=>{
    g.fillStyle='#efe6d2';g.fillRect(0,0,w,h);
    g.strokeStyle='#504337';g.lineWidth=2;g.strokeRect(-2,10,w+4,h-20);
    g.fillStyle='#302c25';g.textAlign='center';g.font='600 29px Georgia, serif';
    g.fillText('T V Å L',w/2,58);g.font='14px system-ui, sans-serif';
    g.fillText('BERGAMOTT',w/2,87);g.fillText('300 ml',w/2,130);
    for(let i=0;i<5;i++)g.fillRect(110,44+10*i,i===4?62:87,2);
  },640,166);
  cyl(p,label,0,.072,0,.03395,.03486,.057,36).rotation.y=PI+.18;
  disc(p,M.black,0,.166,0,.018,.014,24);
  disc(p,M.brushed,0,.177,0,.007,.014,16);
  box(p,M.black,.013,.187,0,.048,.009,.012,.003);
  rod(p,M.black,[.032,.187,0],[.038,.179,0],.0045,.0036,12);
}
export function kitchen(l,h,c,rig=null){
  const g=group(l,W-.005,0,0,-90),u=group(h,W-.005,0,0,-90);
  const base=M.dim;
  // Total 4.564 m between garden wall and return. Local x increases towards
  // the entrance. Refrigerator and freezer occupy the last 1.2 metres.
  box(g,'#686d60',2.274,.064,.253,4.54,.12,.505);
  if(!rig)for(const [a,b,top] of [[.009,.702,.877],[.702,1.44,.658],[1.44,3.329,.877]])
    box(g,'#555b51',(a+b)*.5,(top+.127)*.5,.286,b-a,top-.127,.568);
  for(const x of [.029,3.319,4.531])box(g,base,x,.46,.294,.028,.89,.583);
  const lower=lowerBays;
  for(let i=0;i<lower.length-1;i++){
    const a=lower[i],b=lower[i+1];
    if(i===4)continue;
    if(!rig)box(g,'#41483d',(a+b)*.5,.498,.578,b-a-.002,.747,.008);
    if(i===0){
      const door=assembly(g,rig,'dish');
      face(door,a,b,.124,.872,.607);
      if(rig)dishwasher(g,door);
      continue;
    }
    if(rig)lowerBody(g,a,b,i);
    const ys=i===1?[.125,.525,.873]:[.125,.421,.703,.873];
    for(let j=1;j<ys.length;j++){
      const id='drawer'+i+(j-1),tray=assembly(g,rig,id);
      face(tray,a,b,ys[j-1],ys[j],.607);
      if(rig)drawer(tray,rig.get(id).spec);
    }
  }
  const oven=2.563;
  appliances(g,u,oven,rig);
  // 30 mm composite, with a genuine recessed opening for the under-mounted sink.
  for(const [x,z,X,Z] of [[.004,.003,.708,.641],[1.435,.003,2.5625,.641],[2.5635,.003,3.338,.641],[.708,.003,1.435,.148],[.708,.558,1.435,.641]])
  {
    const slab=block(g,M.stone,x,z,X,Z,.877,.907,.00062);
    slab.userData.grainOffset={x:(x+.038)/3.434,y:(.69-Z)/.734};
  }
  box(g,'#5f574c',1.669,.909,.014,3.33,.004,.014,.001);
  box(g,M.brushed,1.071,.87,.151,.748,.01,.035,.004);
  box(g,M.brushed,1.071,.87,.553,.748,.01,.035,.004);
  for(const [x,w] of [[.854,.292],[1.217,.436]]){
    bowl(g,M.brushed,x,.353,[
      [w,.423,.004,.861],[w,.423,.004,.874],[w-.009,.414,.008,.876],
      [w-.027,.395,.035,.876],[w-.038,.384,.036,.87],
      [w-.062,.354,.058,.745],[w-.071,.343,.061,.731],[w-.097,.324,.066,.72],
      [w-.134,.28,.072,.715],[.096,.096,.048,.704,-.025],[.001,.001,.0005,.703,-.025]
    ]);
    strainer(g,x,.705,.328);
    box(g,M.brushed,x+w*.5-.004,.871,.353,.011,.011,.406,.002);
  }
  spout(g,1.062,.908,.095);
  soap(g,1.415,.907,.092,'#a5733e',1.01);
  plane(u,M.tile_white,1.664,1.186,.009,3.326,.571);
  if(!rig)box(u,'#4e594d',1.66,1.995,.156,3.307,1.077,.312);
  box(u,base,1.66,2.569,.171,3.306,.26,.342);
  box(u,base,1.668,1.454,.17,3.31,.026,.34);
  box(u,M.light,1.65,1.438,.277,3.25,.012,.028).userData.socket=20;
  for(const x of [.03,3.305])box(u,base,x,2.067,.167,.032,1.26,.339);
  const bays=upperBays;
  for(let i=0;i<bays.length-1;i++){
    const a=bays[i],b=bays[i+1];
    const y0=i===0?1.877:1.474;
    if(!rig)box(u,'#4e594d',(a+b)*.5,(2.437+y0)*.5,.33,b-a-.001,2.437-y0,.005);
    const id='shelf'+i;
    if(rig)cupboard(u,rig.get(id).spec,i);
    face(assembly(u,rig,id),a,b,y0,2.437,.357,base,i%2===0?'right':'left');
  }
  box(u,M.brushed,oven,1.427,.273,.59,.049,.46,.007);
  box(u,M.steel,oven,1.431,.501,.589,.041,.048,.006);
  for(let i=0;i<10;i++)box(u,'#646560',oven,1.4,.136+i*.027,.484,.006,.009);
  for(const sign of [-1,1])disc(u,M.light,oven+sign*.204,1.401,.445,.023,.005).userData.socket=29;
  box(u,base,3.939,2.579,.303,1.222,.238,.607);
  for(const side of [-1,1]){
    const x=3.934+side*.30;
    const door=assembly(u,rig,side<0?'fridge':'freezer');
    if(rig)coldStorage(u,door,x,side>0);
    if(!rig)for(const [node,y,hh] of [[g,.501,.777],[u,1.453,1.135]]){
      box(node,'#656960',x,y,.266,.598,hh,.548);
      if(node===g)box(node,M.brushed,x,y,.571,.592,hh+.001,.052);
    }
    box(door,M.steel,x,1.065,.599,.592,1.909,.098,.013,2);
    mirror(door,x,1.065,.6486,.565,1.882,'steel');
    const cap=side<0?7:8;
    if(rig)cupboard(u,rig.get('shelf'+cap).spec,cap);
    face(assembly(u,rig,'shelf'+cap),x-.3,x+.3,2.051,2.457,.626,base,side===1?'left':'right');
    box(u,M.brushed,x,2.029,.56,.597,.034,.141);
    const hx=x-side*.249;
    for(const y of [.931,1.34])rod(door,M.chrome,[hx,y,.638],[hx,y,.694],.012);
    rod(door,M.brushed,[hx,.883,.693],[hx,1.381,.693],.013);
    const logo=picture('steel badge',(g,w,h)=>{
      g.clearRect(0,0,w,h);g.fillStyle='#484a47';g.textAlign='center';g.textBaseline='middle';
      g.font='bold 53px sans-serif';g.fillText('BOSCH',w/2,h*.54);
    },232,72);
    logo.transparent=true;logo.alphaTest=.31;
    plane(door,logo,x,1.833,.649,.084,.025);
  }
  for(const x of [3.328,4.546])box(u,base,x,1.783,.303,.026,1.827,.62);
  for(const x of [1.681,3.114]) {
    box(u,M.trim,x,1.175,.029,.151,.078,.031,.008);
    for(const a of [-1,1]){
      disc(u,'#d7d7d1',x+a*.034,1.176,.05,.024,.008,20).rotation.x=PI/2;
      ring(u,M.trim,x+a*.034,1.176,.054,.0215,.0038,true,17);
      for(const pin of [-1,1])disc(u,M.black,x+a*.034+pin*.0095,1.176,.054,.0025,.0016,7).rotation.x=PI/2;
    }
  }
  // Familiar coffee corner and a few of the apartment's countertop objects.
  coffeeCorner(g);utensils(g);
  if(c.still){
    objectAt(g,'succulent',3.084,.9074,.294,.301,-103);
    shade(g,3.084,.294,.342,.342,.9085,.38);
  }
}
function toilet(p,x,z,a){
  const q=group(p,x,0,z,a);
  // A continuous vitreous body touches the floor at a narrow gasket.
  const profile=[[.101,.006],[.114,.008],[.119,.013],[.122,.023],[.119,.048],[.113,.098],[.111,.16],[.116,.193],[.127,.212],[.154,.248],[.171,.292],[.179,.341],[.179,.386],[.177,.398],[.173,.403],[.16,.405],[.143,.404],[.126,.395],[.11,.353],[0,.318]];
  const base=turn(q,M.porcelain,0,0,.37,profile,52);
  base.scale.z=1.404;
  const foot=ring(q,'#b8b7ae',0,.007,.37,.11,.0045);
  foot.scale.y=1.388;
  box(q,M.porcelain,0,.225,.124,.226,.44,.207,.064,5);
  box(q,M.porcelain,0,.579,.117,.343,.383,.195,.065,5);
  box(q,'#979994',0,.762,.113,.335,.014,.187,.006,2);
  box(q,M.porcelain,0,.784,.116,.351,.042,.207,.02,6);
  ring(q,M.chrome,0,.807,.115,.035,.0033);
  disc(q,M.blackMetal,0,.808,.115,.034,.003);
  disc(q,M.brushed,0,.8103,.115,.031,.003,32);
  box(q,'#565956',.006,.812,.115,.0013,.0009,.059);
  for(const s of [-1,1]){
    disc(q,M.brushed,s*.095,.415,.239,.014,.023,16);
    rod(q,M.chrome,[s*.069,.43,.239],[s*.124,.43,.239],.0096);
    box(q,'#aaa9a1',s*.095,.407,.519,.024,.009,.035,.004);
  }
  // With the lid down there are three distinct edges and two air gaps.
  const seat=turn(q,ceramic('#f3f2ed'),0,.407,.418,[[.117,.005],[.163,.005],[.171,.008],[.173,.015],[.172,.023],[.167,.027],[.12,.025],[.117,.005]],56);
  seat.scale.z=1.197;
  const lid=turn(q,ceramic('#fdfcfa'),0,.437,.418,[[0,0],[.17,0],[.176,.002],[.178,.006],[.178,.012],[.176,.016],[.169,.019],[.11,.023],[0,.025]],56);
  lid.scale.z=1.195;
  shade(q,0,.32,.49,.79);
}
function vanity(g,u,x,z,a,w){
  const p=group(g,x,0,z,a),q=group(u,x,0,z,a);
  // Poem cabinet with two unequal fronts under the thin Hav ceramic rim.
  box(p,M.pale,0,.484,.205,w-.037,.452,.41,.002);
  for(const s of [-1,1])box(p,M.pale,s*(w*.5-.0095),.557,.207,.019,.598,.412,.002);
  box(p,'#775f45',0,.556,.415,w-.014,.599,.008);
  face(p,-w/2,w/2,.258,.59,.439,M.pale,'top',.192);
  face(p,-w/2,w/2,.59,.856,.439,M.pale,'top',.192);
  bowl(p,M.porcelain,0,.225,[
    [w-.004,.44,.009,.855],[w+.009,.452,.012,.856],[w+.014,.454,.012,.862],
    [w+.014,.454,.012,.874],[w+.012,.452,.013,.88],[w+.006,.449,.015,.884],
    [w-.004,.438,.017,.885],[w-.022,.421,.026,.883],[w-.041,.386,.034,.881,.009],
    [w-.068,.311,.044,.88,.036],[w-.083,.297,.049,.876,.036],[w-.093,.285,.054,.865,.036],
    [w-.13,.249,.06,.807,.03],[w-.15,.222,.063,.79,.023],
    [w-.194,.179,.068,.779,.019],[.134,.115,.056,.765,.012],[.056,.056,.028,.76,.006],
    [.001,.001,.0005,.76,.006]
  ]);
  ring(p,M.brushed,0,.762,.231,.028,.0019);
  disc(p,M.chrome,0,.768,.231,.027,.009,36);
  disc(p,M.black,0,.844,.129,.009,.012).rotation.x=PI/2;
  ring(p,M.brushed,0,.844,.135,.009,.0016,true);
  spout(p,0,.883,.07,false);
  soap(p,-w*.317,.885,.061,'#88502d',.79);
  box(q,M.pale,0,1.561,.078,w,.773,.148,.005);
  for(let i=0;i<2;i++)box(q,material('mirror',{color:'#d6e0df',roughness:.105,metalness:.61}),(i-.5)*w/2,1.56,.161,w/2-.005,.742,.018,.002);
  mirror(q,0,1.56,.171,w-.007,.738);
  box(q,'#93968c',0,1.56,.174,.003,.738,.003);
  box(q,M.pale,0,1.953,.11,w+.012,.024,.219,.003);
  box(q,M.brushed,0,1.939,.20,w-.027,.009,.031,.002);
  box(q,M.light,0,1.934,.201,w-.04,.01,.024,.002).userData.socket=a?21:22;
  box(q,M.light,0,1.173,.122,w-.047,.013,.025,.002).userData.socket=a?21:22;
  for(const sign of [-1,1])box(q,M.brushed,sign*(w*.5-.004),1.562,.171,.002,.739,.003);
  shade(p,0,.229,w*1.35,.657,.013,.24);
}
function hangingTowel(g,x,z,a,tint,w=.404,h=.739){
  const p=group(g,x,0,z,a);
  disc(p,M.brushed,0,1.60,.009,.027,.014,24).rotation.x=PI/2;
  rod(p,M.chrome,[0,1.60,0],[0,1.60,.075],.009);
  disc(p,M.chrome,0,1.607,.074,.016,.018,18);
  const m=material('towel'+tint,{color:tint,map:cloth(tint,true).map,side:T.DoubleSide});
  const hanging=creases(w,h,758,[[9,.132,.029,.012,1.36]]);
  const f=(u,v)=>{
    const a=2*u-1,d=1-v;
    const spread=.08+.823*(1-v**1.49);
    const t=u+.029*Math.sin(6*u-3*v)+.023*Math.cos(12*u+4*v);
    const fold=Math.cos(5*PI*t)+.64*Math.sin(9*PI*t+1.6*v)+.22*Math.cos(16*PI*u+2*v);
    const tip=h*d+.067*a*a*v+.037*a*d+.008*Math.cos(u*11)*d;
    return [.5*a*w*spread+.014*Math.sin(t*5+v)*d+.004*a,
      1.606-tip,.085+.014*d+(.006+.021*Math.sqrt(d))*fold+hanging(u,v)];
  };
  const n=68;
  const {geometry}=patch(p,m,n,34,f,[w/.308,h/.308]);
  stitched(geometry,n,34,(u,v)=>1-.21*v**6-.126*(1-v)**21);
  const trim=cloth('#d7c6a9');
  for(const [a,width] of [[.031,.003],[.039,.009],[.06,.002]]){
    patch(p,trim,n,2,(u,v)=>{
      const [x,y,z]=f(u,(a+width*v)/h);return [x,y,z+.0017];
    },[1,.06]);
  }
  const path=(n,point)=>Array.from({length:n+1},(_,i)=>point(i/n));
  curve(p,m,path(n,u=>f(u,.002)),.0038,n,5);
  for(const s of [0,1])curve(p,m,path(25,v=>f(s,v)),.003,28,5);
  curve(p,m,[[-.016,1.592,.079],[0,1.636,.069],[.016,1.597,.097]],.0048,16,6);
}
export function bathroom(l,h,c){
  laundryPair(l);
  box(l,M.trim,.753,.911,5.48,1.492,.042,.753,.007);
  box(h,M.base,.754,1.935,5.285,1.489,.933,.343);
  for(let i=0;i<3;i++)face(h,.011+i*.494,.011+(i+1)*.494,1.471,2.396,5.48,M.trim,i===1?'left':'right');
  // Vent grille, two service panels and a recessed heat pump controller.
  const enamel=ceramic('#f3f5f2');
  box(l,M.base,2,.48,5.396,.602,.935,.575,.006);
  box(h,M.base,2,1.574,5.396,.602,1.275,.575,.006);
  for(const [root,y,span] of [[l,.507,.873],[h,1.179,.466],[h,1.817,.803]]){
    box(root,enamel,2,y,5.707,.594,span,.037,.005);
  }
  box(l,'#777a74',2,.044,5.529,.562,.055,.342,.006);
  box(h,M.brushed,2.0,1.63,5.727,.226,.122,.016,.006);
  box(h,M.smoked,2.0,1.63,5.734,.211,.105,.014,.005);
  const display=picture('heat pump control',(g,w,h)=>{
    g.fillStyle='#192327';g.fillRect(0,0,w,h);
    g.strokeStyle='#557777';g.lineWidth=2;g.strokeRect(1,1,w-2,h-2);
    g.fillStyle='#9fb7b2';g.font='41px Arial, sans-serif';g.fillText('21.0°',23,68);
    g.font='20px Arial';g.fillText('INNE',27,28);g.fillText('VATTEN',156,28);
    g.font='41px Arial';g.fillText('47°',158,68);
  },264,88);
  plane(h,display,1.972,1.634,5.742,.135,.056);
  disc(h,M.brushed,2.068,1.632,5.746,.022,.009,30).rotation.x=PI/2;
  for(let i=0;i<7;i++){
    box(h,'#545a57',2,1.93+i*.023,5.726,.457,.011,.003,.001);
    box(h,enamel,2,1.934+i*.023,5.728,.458,.005,.008,.001);
  }
  vanity(l,h,1.95,7.53,180,.60);toilet(l,1.153,7.528,180);
  const q=group(h,.409,0,7.523,180);
  // 80 by 80 cm Skoga. Wall profiles take the weight, the centre
  // edges meet at a clear magnetic strip. Each finger pull is a hole.
  const clear=material('shower-glass',{color:'#aed0cd',opacity:.032,transparent:true,side:T.DoubleSide,roughness:.093,metalness:.1,depthWrite:false});
  const seal=material('screen-strip',{color:'#a6c1bc',transparent:true,opacity:.43,roughness:.211,metalness:.18,depthWrite:false});
  for(const [x,z,a] of [[.402,6.737,0],[.805,7.136,90]]){
    const p=group(h,x,0,z,a);
    const panel=memo('skoga-drilled',()=>{
      const outline=new T.Shape();
      outline.moveTo(-.363,-.968);outline.lineTo(.381,-.968);outline.lineTo(.381,.968);
      outline.lineTo(-.363,.968);outline.closePath();
      const cut=new T.Path();cut.absarc(.289,.045,.021,0,PI*2,true);outline.holes.push(cut);
      return new T.ExtrudeGeometry(outline,{depth:.006,bevelEnabled:false,curveSegments:18});
    });
    mesh(p,panel,clear,0,.995,-.003);
    const screen=mirror(p,.009,.995,a===0?-.0034:.0034,.744,1.936,'shower');
    if(a===0)screen.rotation.y=PI;
    screen.material.uniforms.grip.value.set(a===0?1:0,1);
    box(p,'#679089',.009,1.963,0,.743,.0017,.006,.0007);
    box(p,M.brushed,-.378,.991,0,.038,1.971,.034,.003);
    box(p,M.chrome,-.357,.993,0,.016,1.953,.029,.006,2);
    for(const y of [.054,.321,1.669,1.932]){
      disc(p,M.chrome,-.356,y,0,.016,.051,20);
      ring(p,M.blackMetal,-.356,y-.026,0,.014,.0014);
    }
    box(p,seal,.387,.994,0,.011,1.944,.011,.002);
    box(p,seal,.01,.021,0,.752,.019,.012,.003);
    ring(p,'#699996',.289,1.04,0,.021,.0017,true,32);
    for(const side of [-1,1])ring(p,seal,.289,1.04,side*.003,.021,.001,true,32);
  }
  disc(l,M.steel,.409,.013,7.365,.087,.009,44);
  ring(l,M.chrome,.409,.017,7.365,.083,.0026);
  for(let i=0;i<5;i++){
    const s=i-2;
    box(l,M.blackMetal,.409+s*.021,.0176,7.365,.009,.003,.121-.009*s*s,.001);
  }
  // Slim chrome handpiece, telescopic riser and two thermostat barrels.
  rod(q,M.chrome,[-.139,.992,.073],[.139,.992,.073],.023,.023,24);
  for(const s of [-1,1]){
    rod(q,M.brushed,[s*.077,.992,0],[s*.077,.992,.062],.015,.014,18);
    disc(q,M.chrome,s*.077,.992,.005,.033,.014,20).rotation.x=PI/2;
    rod(q,M.blackMetal,[s*.101,.992,.073],[s*.11,.992,.073],.022,.022,22);
    rod(q,M.chrome,[s*.105,.992,.073],[s*.158,.992,.073],.024,.024,24);
    rod(q,M.brushed,[s*.158,.992,.073],[s*.16,.992,.073],.018,.018,22);
    box(q,s===1?'#a9614e':'#445360',s*.122,1.015,.073,.016,.005,.009,.002);
  }
  curve(q,M.chrome,[[0,.99,.073],[0,2.139,.073],[0,2.202,.084],[0,2.225,.121],[0,2.225,.343],[0,2.215,.38],[0,2.178,.389]],.011,39,14);
  rod(q,M.chrome,[0,1.759,0],[0,1.759,.073],.01);
  disc(q,M.chrome,0,1.759,.006,.022,.01,18).rotation.x=PI/2;
  disc(q,M.brushed,0,1.502,.073,.019,.045);
  rod(q,M.chrome,[0,1.502,.073],[.06,1.502,.091],.011);
  turn(q,M.chrome,0,2.153,.389,[[0,-.006],[.109,-.006],[.116,-.005],[.116,.001],[.11,.003],[.026,.007],[.019,.011],[.013,.028],[0,.029]],48);
  disc(q,M.brushed,0,2.146,.389,.105,.004,40);
  for(let j=1;j<=4;j++)for(let i=0;i<j*7;i++){
    const a=2*PI*i/(j*7);
    disc(q,'#333838',.023*j*Math.cos(a),2.143,.389+.023*j*Math.sin(a),.0023,.0036,7);
  }
  curve(q,M.chrome,[[0,.981,.076],[-.032,.484,.133],[.072,.317,.113],[.221,.554,.113],[.058,1.433,.09]],.0072,44,8);
  rod(q,M.chrome,[.058,1.429,.088],[.131,1.729,.166],.013,.015,18);
  rod(q,'#767a78',[.103,1.588,.142],[.137,1.718,.178],.007);
  soap(q,-.259,1.087,.064,'#57504b',.89);
  soap(q,-.175,1.087,.074,'#a69b78',.72);
  box(q,M.brushed,-.23,1.077,.076,.228,.015,.139,.002);
  for(const s of [-1,1]){
    box(q,M.chrome,-.23+.085*s,1.092,.014,.028,.045,.018,.004);
    rod(q,M.chrome,[-.23+.085*s,1.074,.013],[-.23+.085*s,1.074,.077],.0041);
  }
  hangingTowel(h,.018,6.12,90,color(c,'towel'));
  if(c.bathMat){
    const p=group(l,1.322,0,6.351);rug(p,.879,.446,color(c,'towel'));
  }
  if(c.bathPlant)plant(l,.245,.932,5.494,.329,'pale','ficus');
  for(let i=0;i<3;i++){
    const tint=i===1?'#ebe4d4':color(c,'towel');
    const linen=cloth(tint,true);
    const stack=group(l,1.156+(i-1)*.008,.933+i*.071,5.519,(i-1.6)*2.8);
    const trim=cloth(i===1?'#c3ab84':'#efe0c2');
    for(let j=0;j<2;j++){
      const centre=.0177+j*.0355;
      const len=.424+j*.003-.003*i;
      softbox(stack,linen,0,centre,-.004+j*.006,len,.034,.284,.015,.0016);
      // A woven border rounds the front fold and runs over the top.
      for(const [x,width] of [[-.147,.0035],[-.136,.0084],[-.123,.0025]]){
        patch(stack,trim,2,14,(u,v)=>{
          const a=Math.min(v*1.55,1)*PI,offset=Math.max(0,v-.645)/.355;
          return [x+width*u,centre-.0185*Math.cos(a)+.002*offset,.123+j*.006+.019*Math.sin(a)-.248*offset];
        },[.045,1]);
      }
    }
    shade(stack,0,0,.513,.343,.001,.439);
  }
  if(c.laundry){
    const basket=objectAt(l,'wicker',.214,0,6.23,.353,-6);
    basket.scale.y*=1.43;
    shade(l,.214,6.23,.535,.542,.003,.68);
  }
}
export function guestWC(l,h,c){
  vanity(l,h,1.95,3.201,0,.5);toilet(l,1.952,4.978,180);
  hangingTowel(h,1.52,3.91,90,color(c,'wcTowel'),.273,.466);
  if(c.wcArt)art(h,1.528,1.594,4.426,90,.32,.475,2,M.ash);
  if(c.wcShelf){
    box(h,M.pale,1.968,1.405,4.875,.693,.033,.196,.005);
    plant(h,1.815,1.425,4.861,.307,'pale','ficus');vase(h,2.056,1.422,4.862,.74,'#9b7958');
  }
}

