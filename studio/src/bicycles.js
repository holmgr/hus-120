import * as T from 'three';
import {M,material,paint,ceramic,picture,rng} from './materials.js';
import {group,box,ball,shade,cyl,disc,rod,ring,turn,curve,patch,plane} from './geometry.js';
import {PI,rad} from './site.js';
import {padFace} from './ride-room.js';

// Both bikes use Y up, Z forward. The same floor-plan transform carries
// the frame, tablet, saddle view and projected riding space.
const sides=[-1,1],tau=PI*2;
const black=()=>material('satin carbon',{color:'#1e2022',roughness:.36,metalness:.27});
const satin=()=>material('graphite clearcoat',{color:'#343639',roughness:.235,metalness:.41});
const rubber=()=>material('tyre compound',{color:'#18191b',roughness:.815});
const orange=()=>material('training orange',{color:'#f66715',roughness:.414});
const enamel=()=>material('trainer enamel',{color:'#f2f3f1',roughness:.315,metalness:.094});
function axle(g,m,x,y,z,r,h,n=28){
  const o=disc(g,m,x,y,z,r,h,n);o.rotation.z=PI/2;return o;
}
function hoop(g,m,x,y,z,r,t,n=56){
  const o=ring(g,m,x,y,z,r,t,true,n);o.rotation.y=PI/2;return o;
}
// Variable-section aerofoil with a broad face and soft shoulders. The
// width runs across the bike and the depth follows the frame silhouette.
function tube(g,m,from,to,w,h,w2=w,h2=h){
  const [z,y]=from,dz=to[0]-z,dy=to[1]-y,len=Math.hypot(dy,dz);
  const a=group(g,0,y,z);a.rotation.x=-Math.atan2(dy,dz);
  const f=t=>Math.sign(t)*Math.pow(Math.abs(t),.553);
  patch(a,m,16,5,(u,v)=>[f(Math.cos(tau*u))*(w+(w2-w)*v)*.5,
    f(Math.sin(tau*u))*(h+(h2-h)*v)*.5,len*v]);
  for(const i of [0,1])ball(a,m,0,0,i*len,(i?w2:w)*.499,(i?h2:h)*.497,.009,14);
  return a;
}
function lettering(g,text,z,y,width,height,offset,slope,tint,italic=true){
  const label=picture('tubes '+text+tint,(ctx,w,h)=>{
    ctx.fillStyle=tint;ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font=(italic?'italic ':'')+'900 104px Arial, sans-serif';
    ctx.translate(w/2,h*.536);ctx.scale((w-23)/ctx.measureText(text).width,1.27);
    ctx.fillText(text,0,0);
  },768,112);
  label.alphaTest=.28;label.userData.noCast=true;
  for(const i of sides){
    const l=plane(g,label,i*offset,y,z,width,height,0,i*90);
    l.rotation.z=-i*slope;
  }
}
function saddle(g,y,z){
  const b=group(g,0,y,z);
  for(const s of sides){
    curve(b,satin(),[[.036*s,-.012,-.082],[.023*s,-.035,-.043],[.021*s,-.037,.048],[.014*s,-.008,.091]],.0033,10);
    const l=group(b,s*.037,0,-.038,-s*6);
    ball(l,rubber(),0,.005,0,.038,.019,.089,18);
    ball(l,black(),0,-.004,0,.036,.014,.091,14);
  }
  ball(b,rubber(),0,.003,.055,.022,.014,.099,18);
  box(b,black(),0,-.033,-.006,.052,.019,.047,.006);
  rod(b,satin(),[-.022,-.011,-.119],[.022,-.011,-.119],.002);
}
function cockpit(g,z,y,zwift=false){
  const bars=group(g,0,y,z),tape=rubber(),grip=black(),metal=satin();
  for(const s of sides){
    const x=(zwift?.183:.181)*s;
    const top=rod(bars,grip,[0,0,0],[x*.86,-.003,.009],.016,.014,14);
    if(!zwift)top.scale.z=1.48;
    curve(bars,tape,[[x*.76,-.002,.007],[x,-.004,.037],[x,-.004,.092],[x,-.033,.115],
      [x*1.042,-.079,.106],[x*1.08,-.115,.056],[x*1.08,-.121,-.029]],.0144,24,9);
    // Tape follows the complete bend of each drop. The little ridge
    // between wraps disappears into the rubber at normal room scale.
    const wrap=new T.CatmullRomCurve3([[x*.76,-.002,.007],[x,-.004,.037],[x,-.004,.092],[x,-.033,.115],
      [x*1.042,-.079,.106],[x*1.08,-.115,.056],[x*1.08,-.121,-.029]].map(a=>new T.Vector3(...a)));
    const ridges=[],side=new T.Vector3(1,0,0);
    for(let i=0;i<=226;i++){
      const u=i/226,v=wrap.getPointAt(u),t=wrap.getTangentAt(u),a=tau*24*u*s;
      const n=t.clone().cross(side).normalize(),k=n.clone().cross(t);
      ridges.push(v.addScaledVector(n,.01445*Math.sin(a)).addScaledVector(k,.01445*Math.cos(a)).toArray());
    }
    curve(bars,grip,ridges,.00068,264,4);
    disc(bars,metal,1.08*x,-.121,-.029,.015,.0038,14).rotation.x=PI/2;
    disc(bars,rubber(),1.08*x,-.121,-.032,.011,.003,14).rotation.x=PI/2;
    const a=group(bars,x,.008,.088);a.rotation.x=-.19;
    box(a,grip,0,.001,0,.041,.046,.069,.016,2);
    box(a,grip,0,.026,.027,.039,.079,.049,.015,2);
    ball(a,metal,0,.06,.025,.02,.012,.023,12);
    curve(a,black(),[[0,.03,.046],[0,.003,.059],[0,-.036,.068],[.002*s,-.083,.048]],.008,12,8);
    rod(a,metal,[0,-.014,.042],[0,-.062,.043],.005,.009);
    axle(a,satin(),0,.012,.05,.0056,.025,9);
    for(let j=0;j<7;j++){
      const tip=box(a,rubber(),0,.014+.005*j,.004,.033,.0019,.004,.0008);
      tip.rotation.x=-.19;
    }
    if(!zwift){
      rod(a,grip,[s*.004,.007,.064],[s*.008,-.064,.061],.0078,.0048,9);
      box(a,satin(),-s*.008,-.033,.053,.01,.039,.006,.003).rotation.x=.117;
    }
    if(zwift){
      box(a,orange(),-.022*s,.027,.017,.007,.023,.023,.003);
      for(const h of [.014,.043])axle(a,M.black,-.021*s,h,-.002,.007,.006,12);
      box(a,orange(),0,.065,.017,.012,.006,.02,.002);
    }
  }
  for(const s of sides)axle(bars,satin(),s*.031,0,0,.019,.013,16);
}
function links(g,start,end,offset){
  const [x,y,z]=start,[X,Y,Z]=end,angle=Math.atan2(Y-y,Z-z),len=Math.hypot(Y-y,Z-z);
  const c=group(g,0,0,0);
  rod(c,M.blackMetal,start,end,.00321,.00321,6);
  const count=Math.floor(len/.0127);
  for(let i=0;i<count;i++){
    const u=(i+.5)/count;
    const px=x+(X-x)*u,py=y+(Y-y)*u,pz=z+(Z-z)*u;
    const plate=box(c,M.brushed,px,py,pz,i%2?.0057:.0068,.0066,len/count-.00045);
    plate.rotation.x=-angle;
    if(offset)axle(c,satin(),px,py,pz,.0019,.0071,6);
  }
}
function sprocket(b,m,x,y,z,r,teeth){
  const ring=group(b,x,y,z);
  const point=(u,v)=>{
    const a=tau*u,t=Math.cos(a*teeth);
    const rad=r-.004+(v*((t>0?.0032:0)+.004));
    return [0,Math.sin(a)*rad,Math.cos(a)*rad];
  };
  patch(ring,m,teeth*4,1,point);
  patch(ring,m,teeth*4,1,point,[1,1],true);
  hoop(ring,m,0,0,0,r-.004,.0019,32);
}
// Robotic trainer and road cranks share the same 170 mm arm length.
function transmission(g,z,y,hub,zwift=false){
  const mat=satin(),side=-1,Z=hub[0],Y=hub[1],R=zwift?.085:.103;
  const x=side*.067;
  axle(g,black(),0,y,z,.045,.157);
  hoop(g,M.brushed,x,y,z,R,.0029);
  hoop(g,mat,x,y,z,R-.009,.0088);
  if(zwift){
    axle(g,black(),x,y,z,R-.003,.016,38);
    hoop(g,satin(),x-.009,y,z,.067,.002);
    axle(g,orange(),x-.008,y,z,.018,.006);
  }else{
    for(let i=0;i<4;i++){
      const a=i*PI/2+.24;
      rod(g,black(),[x,y,z],[x,y+Math.sin(a)*(R-.006),z+Math.cos(a)*(R-.006)],.021,.009);
    }
    hoop(g,satin(),x+.007,y,z,.076,.005);
    sprocket(g,M.brushed,x,y,z,R+.002,52);
    for(const n of sides)for(const d of sides)axle(g,M.brushed,x-.007,y+.032*n,z+.031*d,.0038,.005,8);
    const mech=group(g,-.063,Y-.056,Z-.015);
    box(mech,mat,0,0,0,.044,.052,.061,.013);
    box(mech,black(),-.014,-.008,.026,.025,.042,.054,.009);
    for(const s of sides)rod(mech,black(),[s*.009,-.024,-.004],[s*.009,-.113,.042],.009,.005);
    for(const [a,b] of [[-.037,.003],[-.111,.044]]){
      sprocket(mech,M.blackMetal,0,a,b,.023,12);
      axle(mech,black(),0,a,b,.019,.016,16);
      axle(mech,M.brushed,0,a,b,.0047,.022,10);
    }
    curve(mech,M.blackMetal,[[-.016,.031,.067],[-.034,.066,.016],[-.032,.05,-.055],[-.019,.011,-.042]],.0026,14);
    rod(mech,M.brushed,[0,-.041,-.016],[0,-.111,.022],.0025);
    rod(mech,M.brushed,[0,-.111,.022],[0,-.131,.047],.00255);
    // Wireless front derailleur and the guide around the large ring.
    const fd=group(g,-.047,y+.119,z-.046);
    box(fd,black(),0,0,0,.047,.051,.041,.009);
    box(fd,mat,-.01,.018,-.015,.026,.043,.026,.006);
    for(const s of sides)box(fd,M.brushed,-.014+s*.008,-.019,-.01,.002,.023,.091,.001);
  }
  for(const s of sides){
    const a=s*.17*Math.cos(.516),b=s*.17*Math.sin(.516);
    rod(g,black(),[s*.087,y,z],[s*.088,y+b,z+a],.017,.01,10);
    axle(g,mat,s*.112,y+b,z+a,.008,.068,12);
    if(!zwift){
      const shoe=group(g,s*.131,y+b,z+a);shoe.rotation.x=.21;
      box(shoe,black(),0,0,0,.058,.013,.067,.006);
      box(shoe,M.brushed,0,.007,0,.035,.002,.044);
      for(const q of sides){
        box(shoe,black(),q*.025,.001,-.014,.012,.019,.058,.004);
        axle(shoe,M.brushed,q*.029,.002,-.033,.0032,.005,7);
      }
      axle(shoe,mat,0,.008,-.031,.008,.043,12);
      box(shoe,rubber(),0,.01,.031,.033,.008,.013,.002);
    }else box(g,rubber(),s*.14,y+b,z+a,.089,.018,.07,.004);
    if(zwift)for(const edge of sides)box(g,orange(),s*.14,y+b,z+a+.035*edge,.061,.009,.002);
    axle(g,M.brushed,s*.094,y,z,.01,.004,16);
  }
  if(zwift)axle(g,M.brushed,-.062,Y,Z,.037,.0021,24);
  else{
    for(let i=0;i<12;i++){
      const t=[11,12,13,14,15,16,17,19,21,24,27,30][i],r=.00206*t;
      axle(g,i%2?mat:M.brushed,-.069+.003*i,Y,Z,r-.003,.0019,32);
      sprocket(g,M.brushed,-.069+.003*i,Y,Z,r,t);
    }
  }
  links(g,[x,y+R,z],[-.058,Y+.035,Z],!zwift);
  links(g,[x,y-R,z],[-.063,zwift?Y-.036:Y-.187,zwift?Z:Z+.027],!zwift);
  if(!zwift)links(g,[-.063,Y,Z-.037],[-.063,Y-.094,Z-.03],false);
}
function sidewall(b,rear){
  const words=picture('tire stencil',(ctx,w,h)=>{
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#b2aa95';ctx.font='italic 700 66px Arial';
    ctx.fillText('28   •   622',w/2,h*.54);
    ctx.fillStyle='#ab8e6d';ctx.fillRect(6,h*.41,34,h*.18);ctx.fillRect(w-40,h*.41,34,h*.18);
  },402,90);
  words.alphaTest=.321;words.userData.noCast=true;
  const valve=(rear?.78:1.04)*PI;
  const h=group(b);h.rotation.x=-valve;
  rod(h,satin(),[0,0,.224],[0,0,.274],.0029,.0035,8);
  rod(h,M.brushed,[0,0,.255],[0,0,.263],.005,.005,8);
  rod(h,rubber(),[0,0,.219],[0,0,.236],.0035,.0035,8);
  for(const s of sides){
    // Lettering and rubber sheen follow the tyre rather than a flat label.
    patch(b,words,20,3,(u,v)=>{
      const a=s*(u-.5)*.303+(rear?.082:-.342);
      const r=.3215+v*.0118;
      return [s*(Math.sqrt(.01496**2-(r-.328)**2)+.00031),r*Math.cos(a),r*Math.sin(a)];
    },[1,1],true);
    hoop(b,paint('#514f49'),s*.014,0,0,.324,.00062,64);
    hoop(b,paint('#252523'),s*.009,0,0,.3394,.00064,64);
  }
}
function wheel(g,z,rear){
  const y=.343,b=group(g,0,y,z),rim=black();
  if(g.userData.wheels){
    b.userData.articulated=true;g.userData.wheels.push(b);
  }
  // Deep carbon rims, fine beaded tyre, paired tangential spokes.
  hoop(b,rubber(),0,0,0,.328,.0148,92);
  sidewall(b,rear);
  turn(b,rim,0,0,0,[[.317,-.014],[.323,-.012],[.322,.012],[.317,.014],[.284,.013],[.264,.007],[.261,0],[.264,-.007],[.284,-.013],[.317,-.014]],64).rotation.z=PI/2;
  for(const s of sides){
    hoop(b,satin(),s*.014,0,0,.315,.0013,64);
    hoop(b,paint('#555355'),s*.011,0,0,.336,.00092,64);
    axle(b,black(),s*.035,0,0,.025,.009);
  }
  axle(b,satin(),0,0,0,.016,.136);
  for(let i=0;i<22;i++){
    const a=tau*i/22,t=a+(i%4<2?-.69:.69),s=i%2?1:-1;
    rod(b,M.blackMetal,[s*.035,.021*Math.sin(t),.021*Math.cos(t)],[0,.263*Math.sin(a),.263*Math.cos(a)],.00106,.00118,5);
  }
  for(let i=0;i<3;i++){
    const a=tau*i/3+(rear?.51:.11);
    for(const s of sides)for(let j=0;j<3;j++){
      const t=a+j*.051;
      const decal=box(b,paint('#434549'),s*.014,.291*Math.sin(t),.291*Math.cos(t),.001,.008,.034,.0003);
      decal.rotation.x=-t+.34;
    }
  }
  const brake=group(b,.047,0,0);
  hoop(brake,M.brushed,0,0,0,.071,.0046,42);
  hoop(brake,M.brushed,0,0,0,.064,.002,36);
  for(let i=0;i<30;i++){
    const a=i/30*tau;
    axle(brake,satin(),.004,.071*Math.sin(a),.071*Math.cos(a),.00162,.0017,6);
  }
  for(let i=0;i<6;i++){
    const a=tau*i/6;
    rod(brake,M.brushed,[0,.02*Math.sin(a),.02*Math.cos(a)],[0,.068*Math.sin(a+.337),.068*Math.cos(a+.337)],.0038,.003,6);
  }
  box(brake,black(),0,.057,-.04,.023,.049,.031,.006);
  rod(b,black(),[0,.229,0],[0,.267,0],.0032);
}
function roadFrame(g){
  const frame=black(),head=[.274,.815],fork=[.309,.671],bb=[-.094,.268],seat=[-.246,.775];
  wheel(g,-.495,true);wheel(g,.495,false);
  for(const s of sides){
    rod(g,frame,[s*.068,.343,-.495],[s*.018,.616,-.201],.009,.013);
    rod(g,frame,[s*.068,.343,-.495],[s*.026,.268,-.094],.013,.018);
    const blade=group(g,s*.052,0,0);
    tube(blade,frame,[.495,.343],[.321,.684],.016,.032,.022,.061);
    rod(g,frame,[s*.052,.663,.333],[s*.019,.695,.304],.023,.032);
    for(const z of [-.495,.495])axle(g,satin(),s*.067,.343,z,.011,.012,13);
  }
  tube(g,frame,bb,seat,.053,.092,.032,.065);
  tube(g,frame,seat,head,.034,.039,.043,.049);
  tube(g,frame,bb,[.299,.695],.061,.079,.048,.077);
  tube(g,frame,fork,head,.053,.091,.058,.081);
  tube(g,satin(),[-.242,.761],[-.304,.945],.022,.052);
  tube(g,frame,[.266,.846],[.407,.859],.05,.05,.038,.032);
  tube(g,frame,head,[.263,.85],.042,.059);
  lettering(g,'CANYON',.106,.485,.374,.051,.0305,.826,'#787b7c');
  lettering(g,'AEROAD',.128,.801,.104,.013,.021,.073,'#9b9d9c',false);
  for(const [z,y,a] of [[-.037,.432,.742],[-.064,.392,-.296]]){
    const cage=group(g,0,y,z);cage.rotation.x=a;
    rod(cage,satin(),[0,-.071,.034],[0,.079,.034],.0042);
    for(const s of sides){
      curve(cage,frame,[[0,-.066,.037],[s*.02,-.051,.025],[s*.035,.02,-.015],[s*.028,.065,-.028],[s*.012,.086,-.031]],.0033,10,6);
      disc(cage,M.brushed,0,-.025+s*.031,.033,.004,.003,8).rotation.x=PI/2;
    }
  }
  saddle(g,.98,-.307);cockpit(g,.402,.858);
  transmission(g,-.094,.268,[-.495,.343]);
}
function carryAeroad(g,rig){
  const b=group(g),{p,pose}=rig.journey,axle=new T.Vector3(0,.343,-.495);
  b.userData.articulated=true;b.userData.openId='road';
  const wheels=b.userData.wheels=[];
  roadFrame(b);
  const c=Math.cos(rad(p.a)),s=Math.sin(rad(p.a)),v=new T.Vector3();
  const shadows=[0,1].map(()=>{
    const a=group(g);
    a.userData.articulated=true;
    shade(a,0,0,.168,.52,.014,.468);
    return a;
  });
  rig.attach('road',t=>{
    const f=pose(t);
    const yaw=rad(f.a-p.a),angle=rad(f.tilt);
    b.rotation.set(-angle,yaw,0,'YXZ');
    const x=(f.x-p.x)*c-(f.z-p.z)*s,z=(f.x-p.x)*s+(f.z-p.z)*c;
    b.position.set(x,.343+f.lift,z).sub(v.copy(axle).applyQuaternion(b.quaternion));
    for(const [j,o] of wheels.entries()){
      o.rotation.x=f.tilt===0&&f.lift===0&&f.z>=8.34&&t>.5?(f.z-8.34)/.343:0;
      const a=shadows[j],r=j*.99*Math.cos(angle),fade=f.lift+j*.99*Math.sin(angle);
      a.position.set(x+Math.sin(yaw)*r,0,z+Math.cos(yaw)*r);a.rotation.y=yaw;
      a.scale.set(1+fade*2,1,1+fade*.4);a.visible=fade<.046;
    }
  });
}
export function aeroad(g,upright,rig=null){
  if(rig)carryAeroad(g,rig);
  if(upright){
    // Pivot through the rear contact point. Rear tyre sits on the floor,
    // front wheel up the rail, and the drops face into the room.
    if(!rig){
      const b=group(g,0,.839,-.514,180);b.rotation.order='YXZ';b.rotation.x=-PI/2;
      roadFrame(b);
    }
    box(g,M.blackMetal,0,.827,-.527,.065,1.633,.04,.008);
    box(g,M.blackMetal,0,.046,-.307,.162,.055,.435,.008);
    for(const s of sides){
      box(g,M.blackMetal,s*.039,.109,-.264,.016,.163,.239,.006);
      curve(g,M.blackMetal,[[s*.064,1.53,-.526],[s*.051,1.537,-.404],[s*.041,1.573,-.367],[s*.033,1.613,-.359]],.009,10);
      rod(g,M.blackMetal,[s*.139,.022,-.491],[s*.139,.022,.309],.016);
      if(s>0)box(g,M.blackMetal,0,.022,-.476,.352,.03,.057,.006);
    }
    shade(g,0,-.093,.439,1.047);
  }else{
    if(!rig)roadFrame(g);
    for(const s of sides){
      rod(g,M.blackMetal,[s*.16,.018,-.734],[s*.16,.018,-.243],.015);
      rod(g,satin(),[s*.045,.026,-.713],[s*.045,.196,-.753],.012);
      for(const z of [-.73,-.248])box(g,rubber(),s*.16,.015,z,.041,.029,.046,.005);
      if(s>0)rod(g,M.blackMetal,[-.16,.024,-.682],[.16,.024,-.682],.014);
    }
    axle(g,rubber(),0,.195,-.752,.021,.104,16);
    if(!rig){
      for(const z of [-.495,.495])shade(g,0,z,.113,.425,.009,.51);
      shade(g,0,0,.572,1.936,.009,.16);
    }
  }
}

// A small, original mock ride display, mapped onto the actual tablet.
function trainingScreen(ctx,w,h){
  const rand=rng(8433);
  const polygon=(fill,points)=>{
    ctx.fillStyle=fill;ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();ctx.fill();
  };
  const rect=(x,y,w,h,tint,r=11)=>{
    ctx.fillStyle=tint;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  };
  function text(value,x,y,size,fill='#ffffff',bold=700){
    ctx.fillStyle=fill;ctx.font=bold+' '+size+'px Arial, sans-serif';ctx.fillText(value,x,y);
  }
  const sky=ctx.createLinearGradient(0,0,0,350);
  sky.addColorStop(0,'#2b8fc1');sky.addColorStop(1,'#e5f4ed');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  polygon('#7197a5',[[0,245],[137,136],[265,224],[479,107],[606,212],[734,138],[876,221],[1024,176],[1024,420],[0,420]]);
  polygon('#fcf4da',[[387,158],[480,107],[563,177],[506,153],[493,173],[468,132],[436,151],[429,143]]);
  polygon('#548978',[[0,273],[185,215],[390,288],[704,211],[807,257],[955,209],[1024,233],[1024,520],[0,489]]);
  polygon('#a5bb5d',[[0,248],[145,308],[586,326],[830,291],[1024,244],[1024,h],[0,h]]);
  for(let i=0;i<78;i++){
    const x=rand()*w,s=rand()*53+14,y=305+(x-510)**2*.00052*rand();
    if(x>350&&x<648)continue;
    polygon(i%2?'#2d6555':'#3e7953',[[x-s*.38,y],[x,y-s*1.6],[x+s*.38,y]]);
  }
  polygon('#f9efcc',[[0,670],[375,348],[518,324],[598,324],[457,353],[905,570],[1024,688],[1024,768],[0,768]]);
  polygon('#5b6b72',[[0,686],[390,349],[520,324],[582,325],[436,352],[891,578],[1024,715],[1024,768],[0,768]]);
  for(let i=0;i<5;i++){
    const t=i**2/16,x=410+t*72,y=357+t*366,r=2+t*9;
    polygon('#efe7cb',[[x-r,y],[x+r,y],[x+r*3,y+r*6],[x-r*.5,y+r*6]]);
  }
  for(const [x,y,s,tint] of [[455,402,.38,'#115473'],[536,431,.514,'#b4363b'],[483,535,.92,'#ff6c14']]){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    ctx.fillStyle='#19282f';ctx.beginPath();ctx.ellipse(0,16,6,40,0,0,tau);ctx.fill();
    rect(-12,-54,23,48,'#20374a',6);rect(-26,-98,52,55,tint,10);
    rect(-25,-74,50,6,'#ffebc5',0);rect(-15,-121,30,30,'#f1f3eb',14);
    rect(-36,-68,12,30,'#e6a477');rect(24,-68,12,30,'#e6a477');ctx.restore();
  }
  rect(26,26,271,173,'#092937e8',18);text('215',44,115,85);text('W',202,106,38,'#ff9348');
  text('92 rpm',47,166,26);text('148 bpm',156,166,26,'#ffaea1');
  rect(374,26,345,61,'#f5f6efee');text('36 km/h',392,66,26,'#124957');text('14.8 km',545,66,26,'#124957');
  rect(782,26,215,132,'#184051e6');ctx.beginPath();ctx.strokeStyle='#ffae52';ctx.lineWidth=7;
  for(let i=0;i<89;i++)ctx.lineTo(793+i*2.15,112+17*Math.sin(i*.122)-.5*i+8*Math.sin(i*.23));
  ctx.stroke();text('+2.4%',802,67,26);
  rect(39,h-83,w-78,54,'#123544df');
  for(let i=0;i<90;i++)rect(57+i*10,h-39-rand()*12-16,9,16+rand()*12,i%16>11?'#f5874a':'#49bdd5',1);
}
function tablet(g){
  const shell=material('tablet aluminium',{color:'#515456',metalness:.61,roughness:.394});
  rod(g,black(),[0,.944,.412],[0,1.08,.592],.014,.011);
  rod(g,satin(),[0,1.056,.566],[0,1.135,.577],.011,.016);
  const mount=group(g,0,padFace.y,padFace.z,180);
  mount.rotation.x=-.528;
  box(mount,black(),0,0,-.021,.096,.184,.023,.009);
  for(const s of sides){
    box(mount,rubber(),0,.089*s,-.005,.074,.009,.023,.004);
    box(mount,rubber(),0,.086*s,.004,.064,.007,.004,.002);
  }
  box(mount,shell,0,0,-.003,.248,.179,.006,.003,2);
  box(mount,rubber(),0,0,.0001,.246,.177,.001,.0004);
  const screen=picture('cycling training display',trainingScreen,1024,732);
  screen.emissiveMap=screen.map;screen.emissive.set(0xffffff);screen.emissiveIntensity=.445;screen.roughness=.245;
  plane(mount,screen,0,0,.00082,padFace.w,.165);
  ball(mount,ceramic('#253441'),.072,.085,.0005,.00151,.00151,.0004,10);
}
function bottle(g,z,y,pitch){
  const b=group(g,0,y,z);b.rotation.x=pitch;
  turn(b,orange(),0,0,0,[[0,0],[.03,0],[.035,.006],[.035,.128],[.03,.14],[.03,.149],[.034,.162],[.034,.178],[0,.178]],22);
  cyl(b,rubber(),0,.183,0,.026,.034,.013);disc(b,black(),0,.194,0,.008,.012,16);
  ring(b,black(),0,.06,0,.036,.0032);
  rod(b,black(),[0,0,.041],[0,.108,.037],.006);
  disc(b,black(),0,-.003,0,.03,.004,16);
  for(let i=0;i<2;i++)ring(b,enamel(),0,.092+i*.008,0,.035,.0016);
}
function kickr(g){
  const frame=black();
  for(const z of [-.61,-.195]){
    axle(g,frame,0,.044,z,.03,.564);
    for(const s of sides){
      axle(g,rubber(),s*.275,.044,z,.034,.052,16);
      rod(g,frame,[s*.077,.044,z],[s*.071,.339,-.377],.024,.018,10);
      box(g,satin(),s*.278,.022,z,.045,.02,.082,.005);
      shade(g,s*.27,z,.115,.157,.014,.417);
    }
    shade(g,0,z,.677,.174,.017,.32);
  }
  const a=group(g,0,.342,-.374);
  axle(a,frame,0,0,0,.121,.113,44);
  for(const s of sides){
    axle(a,satin(),s*.057,0,0,.113,.007,46);
    axle(a,frame,s*.061,0,0,.104,.006,44);
    hoop(a,paint('#484e52'),s*.065,0,0,.098,.0027);
    axle(a,M.brushed,s*.069,0,0,.021,.022,18);
    axle(a,rubber(),s*.081,0,0,.016,.018,18);
    for(let i=0;i<13;i++){
      const t=PI*.05+i*.212;
      const vent=box(a,rubber(),s*.065,-.076*Math.sin(t),.076*Math.cos(t),.003,.023,.006,.001);
      vent.rotation.x=t-PI*.44;
    }
  }
  lettering(a,'wahoo',0,.055,.152,.036,.066,0,'#f4f4ef',false);
  axle(g,frame,0,.172,-.549,.101,.105,36);
  for(const s of sides){
    axle(g,satin(),s*.052,.172,-.549,.092,.008,36);
    hoop(g,M.blackMetal,s*.057,.172,-.549,.081,.005);
    rod(g,frame,[s*.06,.169,-.549],[s*.061,.305,-.374],.029,.026);
    axle(g,M.brushed,s*.069,.171,-.549,.012,.006,16);
  }
}
function mat(parent){
  const g=group(parent,0,0,-.076);
  const texture=picture('trainer mat',(ctx,w,h)=>{
    ctx.fillStyle='#23262a';ctx.fillRect(0,0,w,h);
    const rand=rng(814);
    for(let i=0;i<110000;i++){
      ctx.fillStyle=i%2?'#0000001e':'#f0f3f715';ctx.fillRect(rand()*w,rand()*h,1.86,1.3);
    }
    ctx.lineWidth=1.6;ctx.strokeStyle='#43474b';ctx.beginPath();ctx.roundRect(6,6,w-12,h-12,9);ctx.stroke();
    ctx.fillStyle='#8c8f89';ctx.textAlign='center';ctx.font='italic 900 29px Arial';ctx.fillText('ZWIFT',w*.5,h-33);
    ctx.fillStyle='#ed6d2d';ctx.fillRect(22,25,53,4);
  },512,1024);
  box(g,rubber(),0,.008,0,.858,.009,1.70,.004);
  plane(g,texture,0,.01262,0,.849,1.691,-PI/2);
  shade(g,0,0,.98,1.87,.008,.27);
  shade(g,0,-.209,.722,1.296,.014,.297);
}
export function zwiftRide(g,c){
  mat(g);kickr(g);
  const white=enamel(),ink=black();
  const bb=[.014,.276],head=[.383,.734],seat=[-.102,.688];
  for(const s of sides){
    rod(g,white,[s*.08,.342,-.374],[s*.027,.549,-.062],.015,.017,10);
    rod(g,white,[s*.08,.342,-.374],[s*.035,.276,.014],.014,.022,10);
    axle(g,ink,s*.09,.342,-.374,.014,.009,16);
  }
  tube(g,white,bb,seat,.064,.065,.059,.069);
  tube(g,white,bb,[.397,.675],.074,.095,.073,.083);
  tube(g,white,seat,head,.049,.043,.049,.052);
  tube(g,white,[.373,.767],[.53,.28],.068,.068,.061,.061);
  tube(g,rubber(),[.523,.303],[.606,.055],.065,.064,.06,.062);
  box(g,ink,0,.037,.614,.084,.049,.118,.016);
  box(g,rubber(),0,.021,.62,.09,.019,.115,.008);
  shade(g,0,.614,.194,.239,.014,.45);
  lettering(g,'ZWIFT',.225,.497,.279,.053,.038,.808,'#a4a8aa');
  tube(g,ink,[-.099,.664],[-.181,.921],.043,.044);
  tube(g,ink,[-.194,.92],[-.106,.92],.036,.022);
  tube(g,ink,[.375,.754],[.321,.928],.048,.053);
  tube(g,ink,[.32,.93],[.411,.944],.043,.037);
  for(const s of sides){
    for(const [z,y] of [[-.104,.68],[.378,.744],[.328,.927]]){
      axle(g,satin(),s*.042,y,z,.009,.006,12);
      axle(g,M.brushed,s*.046,y,z,.004,.003,7);
    }
    for(let i=0;i<10;i++){
      const m=i%2?satin():M.brushed;
      box(g,m,s*.022,.735+i*.016,-.12-i*.0052,.002,.0014,i%2?.007:.014);
    }
  }
  for(let i=0;i<8;i++){
    const y=.727+i*.021;
    box(g,M.brushed,0,y,-.132-i*.0068,.012,.0013,.003);
    box(g,paint('#adafae'),0,y+.056,.34-i*.0064,.019,.0012,.003);
  }
  for(const [z,y] of [[-.102,.667],[.378,.744],[.328,.927]]){
    box(g,ink,0,y,z,.081,.032,.082,.005);
    box(g,orange(),-.043,y,z,.013,.024,.044,.004);
  }
  box(g,orange(),0,.679,.092,.041,.04,.055,.004);
  transmission(g,.014,.276,[-.374,.342],true);
  saddle(g,.959,-.177);cockpit(g,.41,.944,true);
  bottle(g,.035,.381,-.264);bottle(g,.148,.526,.813);
  if(c.ridePad)tablet(g);
}
export function floorFan(g){
  const mat=black(),rim=satin();
  for(const s of sides){
    rod(g,mat,[s*.169,.038,.02],[s*.169,.235,0],.011);
    box(g,rubber(),s*.151,.024,0,.043,.025,.225,.011);
    shade(g,s*.15,0,.117,.244,.017,.38);
  }
  axle(g,rim,0,.22,0,.024,.36);
  const a=group(g,0,.22,0);a.rotation.x=.346;
  for(const z of [-.049,.049])hoopFront(a,rim,z);
  for(let i=0;i<5;i++){
    const b=group(a);b.rotation.z=i*tau/5;
    const fin=ball(b,mat,0,.086,0,.043,.074,.009,12);
    fin.rotation.y=.35;fin.rotation.z=.237;
  }
  disc(a,mat,0,0,0,.046,.111).rotation.x=PI/2;
  for(let i=0;i<36;i++){
    const t=tau*i/36,x=Math.sin(t),y=Math.cos(t);
    rod(a,mat,[x*.166,y*.166,-.049],[x*.035,y*.035,-.061],.00176,.00142,5);
    rod(a,mat,[x*.166,y*.166,-.049],[x*.166,y*.166,.049],.0023,.0021,5);
  }
  disc(a,rim,0,0,-.061,.035,.007).rotation.x=PI/2;
  disc(a,M.brushed,0,0,-.066,.014,.004).rotation.x=PI/2;
  function hoopFront(b,m,z){
    ring(b,m,0,0,z,.165,.006,true,42);
    for(const r of [.073,.118,.149])ring(b,m,0,0,z,r,.0018,true,40);
  }
}
