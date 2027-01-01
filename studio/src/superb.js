// Fourth-generation Superb estate, drawn in metres. The positive longitudinal
// axis points to the grille. Turning the parent reverses the complete assembly.
import * as T from 'three';
import {PI,clamp,superb as spec} from './site.js';
import {grade} from './garden.js';
import {partition} from './coachwork.js';
import {parkingMotion,travel} from './driveway.js';
import {material,picture,canvas,tex} from './materials.js';
import {group,box,ball,disc,rod,ring,curve,turn,patch,plane,batch,discard} from './geometry.js';

const sides=[-1,1],axles=[spec.frontAxle-spec.wheelbase,spec.frontAxle];
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const sq=x=>x*x;
const edge=(g,m,fn,r=.004,n=24,lo=0,hi=1)=>{
  const pts=Array.from({length:n+1},(_,i)=>fn(mix(lo,hi,i/n)));
  return curve(g,m,pts,r,n,5);
};
function linear(t,anchors) {
  for(let i=2;i<anchors.length;i+=2){
    if(t<=anchors[i])return mix(anchors[i-1],anchors[i+1],clamp((t-anchors[i-2])/(anchors[i]-anchors[i-2]),0,1));
  }
  return anchors.at(-1);
}
const finish=(name,color,metalness=.1,roughness=.38)=>material('car-'+name,{color,metalness,roughness,side:T.DoubleSide});
const white=finish('pearl','#f6f7fa',.17,.239),alloy=finish('silver','#e5e9ec',.67,.222);
const bright=finish('polish','#e7edf1',.46,.17),dark=finish('blackout','#151a1e',.25,.25);
const rubber=finish('rubber','#202226',.025,.79),trim=finish('satin','#33383d',.29,.418);
const joint=finish('seam','#69717b',.18,.44),shadow=finish('underbody','#0e1013',.01,.92);
const red=finish('red','#a61321',.29,.217),lamp=finish('lens','#334353',.43,.123);
const glass=material('vehicle windscreen',{color:'#1e2b35',metalness:.27,roughness:.165,side:T.DoubleSide,transparent:true,opacity:.485,depthWrite:false});
const cover=material('lamp cover',{color:'#8697ab',metalness:.61,roughness:.08,transparent:true,opacity:.105,side:T.DoubleSide,depthWrite:false});
cover.userData.custom='vehicleWindow';
const shadeGlass=material('vehicle privacy',{color:'#15212a',metalness:.24,roughness:.17,side:T.DoubleSide,transparent:true,opacity:.75,depthWrite:false});
white.userData.custom='coachwork';
glass.userData.custom=shadeGlass.userData.custom='vehicleWindow';
function diode(color,emissive){
  const m=new T.MeshStandardMaterial({color,emissive,emissiveIntensity:0,side:T.DoubleSide,roughness:.27,metalness:.18});
  m.userData.dynamic=true;
  return m;
}
const tail=diode('#ba1820','#ff1308'),stop=diode('#8a0a13','#ff1307');
const strip=diode('#cfdfeb','#e2f5ff'),lowBeam=diode('#344451','#e3f1ff'),backUp=diode('#8798a0','#fff2de');
const rear=-1.994,nose=1.898,scuttle=1.045;
const half=spec.width/2;
// Longitudinal stations include the swage just below the window line.
// Heights use the wheel contact plane as the datum.
const belt=z=>linear(z,[rear,1.004,-1.68,1.022,-.97,1.004,-.22,.982,.55,.958,scuttle,.954,1.51,.919,nose,.87]);
const sill=z=>linear(z,[rear,.246,-1.72,.229,-1.04,.201,1.07,.201,1.526,.22,nose,.229]);
const lineY=z=>linear(z,[rear,.919,-1.50,.916,-.85,.893,.256,.852,1.037,.826,1.44,.821,nose,.803]);
function sideY(sign,z,y,offset=0){
  const u=(y-sill(z))/(lineY(z)-sill(z));
  const top=(y-lineY(z))/(belt(z)-lineY(z));
  const tuck=y<lineY(z)?linear(u,[0,.068,.052,.04,.076,.034,.146,.039,.183,.043,.202,.04,.336,.024,.585,.011,.819,.015,.94,.009,1,0]):
    linear(top,[0,0,.115,.003,.6,.019,1,.038]);
  const flare=Math.max(0,1-sq((Math.abs(z-.09)-1.424)/.667));
  const narrow=.005+.007*sq(z/2.1)-.006*flare;
  return [sign*(half-narrow-tuck+offset),y,z];
}
const side=(s,z,t,o=0)=>sideY(s,z,mix(sill(z),belt(z),t),o);
const tip=end=>end>0?nose:rear;
const low=(end,f)=>sill(tip(end))-(end>0?.019:.015)*(1-f*f);
const high=(end,f)=>end>0?.816+.054*Math.abs(f)**1.43:1.027-.023*f*f;
function corner(f){
  const a=Math.min(1,Math.abs(f));
  return .243*a*a+.362*a**6+.395*(1-Math.sqrt(Math.max(0,1-a**8)));
}
const frontProfile=[.20,.113,.245,.073,.28,.09,.316,.079,.394,.067,.428,.035,.451,.026,.519,.03,.551,.043,.576,.051,.725,.084,.775,.097,.814,.11,.866,.156];
const backProfile=[.226,.143,.286,.093,.317,.057,.379,.024,.438,0,.486,.005,.523,.031,.554,.061,.578,.085,.614,.082,.761,.091,.804,.062,.84,.042,.887,.061,.946,.078,.987,.11,1.027,.149];
function faceY(end,f,y,offset=0){
  const z=tip(end),u=Math.abs(f);
  const x=sideY(1,z,y)[0];
  const depth=spec.length/2-linear(y,end>0?frontProfile:backProfile);
  const crease=end>0?.015*Math.exp(-sq((u-.718)/.17))*Math.exp(-sq((y-.562)/.085)):
    .034*clamp((u-.267)*4.7,0,1)*clamp((y-.576)*12,0,1)*clamp((.839-y)*13,0,1);
  const r=mix(depth+crease,Math.abs(z),corner(u));
  return [x*f+Math.sign(f)*offset*u**5,y,end*(r+offset*(1-.79*u**8))];
}
const face=(end,f,t,o=0)=>faceY(end,f,mix(low(end,f),high(end,f),t),o);
function flank(g,s){
  const radius=.384;
  // Cut the wheel openings first. Build the rolled lip over a dark return.
  const cuts=[rear,axles[0]-radius,axles[0]+radius,axles[1]-radius,axles[1]+radius,nose];
  for(let i=0;i<5;i++){
    const a=cuts[i],b=cuts[i+1],ax=i%2?axles[(i-1)/2]:null,n=ax==null?Math.max(3,Math.ceil((b-a)*14)):44;
    function at(u,v,o=0){
      const z=mix(a,b,ax==null?u:.5-.5*Math.cos(u*PI));
      const d=ax==null?1:Math.abs(z-ax)/radius;
      const rim=.337+.378*Math.sqrt(Math.max(0,1-d*d))-(.337-sill(z))*d**28;
      const y=mix(ax==null?sill(z):rim,belt(z),v);
      const bulge=ax==null?0:Math.min(.016,.095*v)*Math.exp(-sq((y-rim)/.089));
      return sideY(s,z,y,o+bulge);
    }
    patch(g,white,n,32,at,[1,1],s>0);
    patch(g,ax==null?trim:shadow,n,1,(u,v)=>at(u,0,-.213*v),[1,1],s<0);
    if(ax!=null){
      edge(g,shadow,u=>at(u,0,-.008),.009,43);
      edge(g,white,u=>at(u,0,.002),.007,44);
      patch(g,white,44,3,(u,v)=>at(u,v*.032,.002+.006*Math.sin(v*PI)));
    }else{
      edge(g,dark,u=>at(u,.004,.001),.011,12);
      if(i===2){
        edge(g,alloy,u=>at(u,.067,.006),.008,27);
        edge(g,bright,u=>at(u,.082,.005),.003,27);
        edge(g,white,u=>at(u,.202,.005),.003,23);
      }
    }
  }
  edge(g,white,z=>sideY(s,z,lineY(z),.002),.0027,52,rear+.013,nose-.006);
  const seam=(pts,r=.00245)=>{
    for(let i=1;i<pts.length;i++){
      const [a,b]=pts[i-1],[x,y]=pts[i];
      edge(g,joint,t=>sideY(s,mix(a,x,t),mix(b,y,t),.004),r,Math.max(4,Math.ceil(Math.hypot(x-a,y-b)*35)));
    }
  };
  seam([[-1.187,belt(-1.187)],[-1.171,.886],[-1.137,.795],[-1.063,.727],[-.985,.623],[-.824,.39],[-.728,.281],[-.681,.262]]);
  seam([[-.144,belt(-.144)],[-.132,.818],[-.104,.589],[-.105,.406],[-.114,.264]]);
  seam([[1.047,belt(1.047)],[1.06,.782],[1.044,.556],[1.019,.303],[1.002,.263]]);
  seam([[-.681,.262],[1.002,.263]],.002);
  for(const z of [-1.014,.016]){
    const [x,y]=sideY(s,z,lineY(z)-.031);
    ball(g,joint,x,y,z,.009,.025,.089);
    box(g,white,x+s*.009,y+.011,z,.028,.03,.184,.014,2);
    box(g,bright,x+s*.025,y+.011,z,.004,.007,.157,.002);
    box(g,joint,x+s*.023,y+.011,z+.056,.005,.021,.0025);
  }
  if(s<0){
    const z=-1.719,t=.806;
    const flap=(u,v,o=.006)=>sideY(s,z+(u-.5)*.177,t+(v-.5)*.135,o);
    patch(g,white,6,9,flap);
    for(const a of [0,1]){
      edge(g,joint,u=>flap(u,a,.008),.0021,7);
      edge(g,joint,u=>flap(a,u,.008),.0021,8);
    }
  }
}
function shoulder(s,z,u){
  const p=side(s,z,1),t=(z-rear)/(scuttle-rear);
  return [s*mix(Math.abs(p[0]),.80+.03*Math.sin(PI*t),u),p[1]+(.011+.012*t)*u+.008*Math.sin(u*PI),z];
}
const hoodSpan=.925;
function deckEdge(end,f){
  const z=end>0?scuttle:rear;
  const k=Math.abs(f),sign=f<0?-1:1;
  if(k>hoodSpan)return shoulder(sign,z,(1-k)/(1-hoodSpan));
  const [x,y]=shoulder(sign,z,1),r=k/hoodSpan;
  return [r*x,y+(end>0?.039:.012)*(1-r*r),z+end*(end>0?.178:.286)*(1-r*r)];
}
function bonnet(end,f,t){
  const p=blend(deckEdge(end,f),face(end,f,1),t),q=Math.abs(f);
  // Raised bonnet shoulders, tapering centre ribs and rolled front lip.
  const outer=Math.exp(-sq((q-.725+t*.114)/.072)),spine=Math.exp(-sq((q-.4+t*.244)/.037));
  if(end>0){
    p[1]+=Math.sin(t*PI)*(.038*(1-q*q)+.028*outer+.014*spine);
    p[1]+=.019*t*(1-t**12)*(1-q*q);
    p[2]+=.022*Math.sin(t*PI)*(1-q*q);
  }else p[1]+=.004*Math.sin(t*PI)*(1-q*q);
  return p;
}
function body(g,panels=null){
  box(g,shadow,0,.245,0,1.398,.202,4.087,.069,2);
  for(const z of axles)box(g,shadow,0,.459,z,1.428,.507,.819,.058,2);
  for(const s of sides){
    const skin=panels?.get(s)||g;
    flank(skin,s);
    patch(skin,white,42,4,(u,t)=>shoulder(s,mix(rear,scuttle,u),t),[1,1],s>0);
    edge(g,joint,t=>bonnet(1,s*mix(.873,.643,t),t),.0029,36);
    edge(g,white,t=>bonnet(1,s*mix(.405,.159,t),t),.0038,31);
    edge(g,white,t=>bonnet(1,s*mix(.723,.613,t),t),.0044,30);
  }
  for(const end of sides){
    const sheet=panels&&end<0?panels.tail:g;
    patch(sheet,white,90,48,(u,t)=>face(end,Math.sin((u-.5)*PI),t),[1,1],end<0);
    patch(sheet,white,96,end>0?27:10,(u,t)=>bonnet(end,Math.sin((u-.5)*PI),t),[1,1],end>0);
    patch(g,trim,64,1,(u,t)=>{
      const f=2*u-1,p=face(end,f,0);p[2]=mix(p[2],tip(end),t);return p;
    });
  }
}

// The glasshouse tapers in plan and the roof falls away over the tailgate.
// Each window is bounded in longitudinal metres so the pillars stay in line
// with the door seams below them.
const roof=(f,u)=>[
  f*(.633+.057*Math.sin(PI*u)+.013*u),
  1.316+.062*Math.sin(PI*u)+.036*u+.049*(1-f*f),
  mix(-1.819,.264,u)+(1-f*f)*mix(-.058,.222,u)
];
function surround(s,u,t,margin=0){
  const p=blend(shoulder(s,mix(rear,scuttle,u),1),roof(s,u),t);
  p[0]+=s*(.026*Math.sin(t*PI)+margin);
  p[1]+=.019*Math.sin(t*PI);
  return p;
}
function windshield(end,f,t,margin=0){
  const p=blend(deckEdge(end,hoodSpan*f),roof(f,end>0?1:0),t);
  p[1]+=.016*Math.sin(t*PI)+margin*.6;
  p[0]+=.021*Math.sin(t*PI)*f;
  p[2]+=end*(.028*Math.sin(t*PI)*(1-f*f)+margin);
  return p;
}
function border(g,outer,inner){
  for(const i of [0,1]){
    patch(g,white,42,4,(u,t)=>blend(outer(u,i),inner(u,i),t));
    patch(g,white,4,19,(t,v)=>blend(outer(i,v),inner(i,v),t));
  }
}
function cabinSide(g,s){
  function windowBounds(v){
    return [-1.731+.279*v+.085*(1-v)**8+.033*v**8, .992-.722*v-.047*(1-v)**9-.089*v**6];
  }
  function win(u,v,o=.006){
    const l=clamp(1-7.5*u,0,1),r=clamp(7.5*u-6.5,0,1);
    const t=mix(.029+.201*l**3+.034*r**3,.877-.114*l**2-.056*r**2,v);
    const [a,b]=windowBounds(v);
    const z=mix(a,b,u);
    const from=mix(rear,roof(s,0)[2],t),to=mix(scuttle,roof(s,1)[2],t);
    return surround(s,(z-from)/(to-from),t,o);
  }
  function atZ(z,v,o){
    const [a,b]=windowBounds(v);
    return win((z-a)/(b-a),v,o);
  }
  border(g,(u,v)=>surround(s,u,v),win);
  const post=v=>mix(-.142,-.215,v);
  patch(g,shadeGlass,37,18,(u,v)=>atZ(mix(windowBounds(v)[0],post(v),u),v),[1,1],s>0);
  patch(g,glass,25,18,(u,v)=>atZ(mix(post(v),windowBounds(v)[1],u),v),[1,1],s>0);
  for(const i of [0,1]){
    for(const fn of [u=>win(u,i,.009),v=>win(i,v,.009)]){
      edge(g,dark,fn,.017,42);
      edge(g,bright,u=>{const p=fn(u);p[0]+=.011*s;return p},.008,42);
    }
  }
  for(const [a,b,width] of [[-1.177,-1.057,.069],[-.936,-.879,.021],[-.142,-.215,.127]]){
    const from=(u,v,o=.014)=>atZ(mix(a,b,v)+(u-.5)*width*(1-.085*v),v,o);
    patch(g,dark,3,18,from,[1,1],s>0);
    if(width>.03)edge(g,trim,v=>from(.58,v,.017),.0025,18);
    for(const i of [0,1])edge(g,shadow,v=>from(i,v,.017),.0029,16);
  }
  for(const [a,b] of [[-1.177,-1.057],[-.142,-.215]]){
    const p=atZ(b,1,0);edge(g,joint,t=>blend(p,roof(s,(b+1.819)/2.083),t),.0024,4);
    edge(g,joint,t=>blend(side(s,a,1),atZ(a,0,0),t),.0025,5);
  }
  // Slim plinth, lower satin housing and white upper mirror shell.
  const x=s*(spec.mirrorWidth*.5-.103),z=spec.mirrorZ;
  rod(g,trim,[s*.819,.965,z-.081],[x,1.016,z-.019],.031,.033,13);
  ball(g,dark,x,1.02,z,.104,.057,.082,24);
  ball(g,white,x,1.043,z+.009,.103,.049,.075,24);
  ball(g,lamp,x,1.026,z-.052,.088,.047,.034,18);
  edge(g,bright,t=>[x+s*.094*Math.cos(1.46*t),1.022,z+.079*Math.sin(1.46*t)],.004,10);
}
function cabin(g,panels=null){
  patch(g,white,24,30,(u,v)=>roof(2*u-1,v),[1,1],true);
  for(const s of sides){
    cabinSide(panels?.get(s)||g,s);
    const rail=t=>{const p=roof(.907*s,t);p[1]+=.006+.021*Math.max(0,Math.sin(PI*(t-.043)*1.109))**.54;return p};
    edge(g,dark,u=>roof(.954*s,u),.007,25,.013,.98);
    edge(g,dark,rail,.018,32,.045,.942);
    edge(g,alloy,t=>{const p=rail(t);p[1]+=.011;return p},.012,32,.045,.942);
    for(const u of [.057,.43,.925])rod(g,trim,roof(.931*s,u),rail(u),.015);
  }
  const roofGroup=g;
  for(const end of sides){
    const g=panels&&end<0?panels.lid:roofGroup;
    const screen=(f,v,d)=>windshield(end,f,v,d);
    const glassAt=(u,v,o=.009)=>{
      const f=u*2-1;
      return screen(f*((end>0?.934:.909)-.026*Math.pow(2*v-1,8)),mix(.037+.039*f**8,.96-.049*f**8,v),o);
    };
    border(g,(u,v)=>screen(2*u-1,v,0),glassAt);
    patch(g,end===1?glass:shadeGlass,36,15,glassAt,[1,1],end<0);
    for(const side of [0,1]){
      edge(g,dark,u=>glassAt(u,side,.012),.012,26);
      edge(g,dark,t=>glassAt(side,t,.012),.013,13);
    }
    if(end===1){
      for(const s of [-1,1]){
        const mid=.5+s*.18;
        edge(g,dark,u=>glassAt(u,.082+.021*Math.sin(u*PI),.014),.008,16,mid-.198,mid+.172);
        edge(g,rubber,u=>glassAt(u,.039+.053*(u-mid+.19)*4,.011),.009,11,mid-.19,mid+.023);
      }
    }else{
      edge(g,dark,u=>glassAt(u,.12-.11*(u-.5),.016),.011,18,.451,.8);
      edge(g,dark,u=>glassAt(u,.113+.102*(u-.5),.016),.011,12,.305,.667);
      const spoiler=(f,u)=>{const a=roof(f,0);a[1]+=.007*Math.sin(u*PI)-.019*u;a[2]-=.139*u*(1-.396*f*f);return a};
      patch(g,white,32,8,(u,v)=>spoiler(2*u-1,v));
      edge(g,white,f=>spoiler(f,1),.018,36,-1,1);
      patch(g,dark,32,3,(u,v)=>blend(spoiler(u*2-1,1),screen(u*2-1,.883,.017),v));
      edge(g,dark,f=>screen(f,.924,.029),.025,29,-.94,.94);
      edge(g,stop,f=>{const a=spoiler(f,1);a[1]-=.018;return a},.009,20,-.41,.41);
    }
  }
  const antenna=roof(0,.185);
  ball(g,dark,0,antenna[1]+.008,antenna[2],.03,.022,.079);
  ball(g,white,0,antenna[1]+.019,antenna[2]-.017,.018,.023,.052);
}

function interior(g){
  const weave=finish('weave','#373c40',0,.86);
  box(g,dark,0,.585,-.428,1.615,.488,3.327,.074,3);
  box(g,dark,0,.833,.828,1.495,.108,.438,.051,3);
  box(g,trim,0,.938,.726,.365,.221,.038,.018);
  box(g,dark,0,.954,.705,.337,.2,.012,.005);
  box(g,rubber,0,.899,-1.564,1.558,.078,.987,.033);
  for(const s of sides){
    const x=s*.429;
    box(g,trim,x,.855,-.185,.556,.606,.204,.089,3).rotation.x=-.178;
    box(g,weave,x,.867,-.254,.344,.403,.063,.029).rotation.x=-.185;
    for(const k of sides)rod(g,alloy,[x+k*.075,1.102,-.239],[x+k*.075,1.201,-.249],.008);
    box(g,trim,x,1.199,-.249,.324,.202,.152,.073,3).rotation.x=.043;
    box(g,rubber,s*.788,.865,-.48,.084,.085,2.994,.037,2);
  }
  box(g,trim,0,.799,-1.127,1.588,.455,.198,.077,3).rotation.x=-.24;
  for(let i=-1;i<=1;i++)box(g,trim,.521*i,1.068,-1.184,.292,.187,.178,.073,3);
  const sw=group(g,.414,.921,.492);
  sw.rotation.x=.377;
  ring(sw,dark,0,0,0,.172,.022,true);
  box(sw,trim,0,0,0,.136,.092,.057,.024,2);
  for(const a of [-.192,PI+.192,-PI/2])rod(sw,dark,[0,0,0],[.164*Math.cos(a),.164*Math.sin(a),0],.028,.015);
  rod(g,trim,[0,1.378,.347],[0,1.228,.407],.017);
  box(g,dark,0,1.242,.422,.264,.076,.048,.022,2);
}
function plateArt(){
  const number=JSON.parse(document.getElementById('vehicle').textContent);
  return picture('swedish-reg',(c,w,h)=>{
    c.fillStyle='#f9fbfb';c.fillRect(0,0,w,h);
    if(!number){
      c.fillStyle='#152528';c.textAlign='center';c.font='bold 146px Arial';
      for(const [i,l] of Array.from('SUPERB').entries())c.fillText(l,157+145*i,161,129);
      return;
    }
    c.fillStyle='#00358a';c.fillRect(0,0,85,h);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      c.beginPath();c.arc(42+26*Math.cos(a),57+26*Math.sin(a),3.7,0,2*PI);
      c.fillStyle='#ffd233';c.fill();
    }
    c.fillStyle='#fff';c.font='bold 80px Arial';c.textAlign='center';c.fillText('S',42,186);
    c.fillStyle='#0c1012';c.font='bold 185px Arial';
    for(let i=0;i<6;i++)c.fillText(number[i],176+134*i+(i>2?94:0),176,125);
  },1040,220);
}
function plates(g,tailgate=g){
  for(const s of sides){
    const base=group(s<0?tailgate:g,0,s===1?.475:.708,s===1?2.427:-2.379,s===1?0:180);
    box(base,dark,0,0,0,.544,.131,.045,.009,2);
    plane(base,plateArt(),0,0,.024,.52,.11);
  }
}
// Draw the front medallion and the spaced lettering on the wagon hatch.
function scriptBadge(){
  return picture('badge',(c,w,h)=>{
    c.fillStyle='#20272a';c.fillRect(0,0,w,h);
    c.beginPath();c.arc(128,128,121,0,2*PI);c.strokeStyle='#e3ecec';c.lineWidth=12;c.stroke();
    c.beginPath();c.moveTo(40,70);c.bezierCurveTo(85,31,175,20,180,73);c.lineTo(180,153);c.lineTo(183,141);
    c.lineTo(224,175);c.lineTo(178,205);c.lineTo(178,191);c.lineTo(82,191);c.lineTo(60,156);
    c.lineTo(105,162);c.quadraticCurveTo(99,123,40,70);c.fillStyle='#c1ced1';c.fill();
    c.fillStyle='#293137';c.beginPath();c.arc(147,131,15,0,PI*2);c.fill();
    for(let i=0;i<3;i++){c.beginPath();c.moveTo(68+26*i,45);c.lineTo(113+13*i,100);c.lineTo(82+26*i,41);c.fill()}
  },256,256);
}
function script(g,tailgate=g){
  const badge=disc(g,scriptBadge(),0,.829,2.333,.046,.015,36);
  badge.rotation.x=.699;
  ring(g,bright,0,.829,2.337,.046,.003,true).rotation.x=-.872;
  function lettering(text,f0,t0,w,h){
    const m=picture('car-'+text,(c,w,h)=>{
      c.font='bold 92px Arial';c.textAlign='center';c.fillStyle='#474e53';
      for(let j=0;j<text.length;j++)c.fillText(text[j],(j+.5)*w/text.length,102);
    },1024,128);
    m.alphaTest=.5;
    patch(tailgate,m,20,3,(u,v)=>faceY(-1,f0+(.5-u)*w,t0+(v-.5)*h,.008));
  }
  lettering('ŠKODA',0,.893,.661,.062);
  lettering('SUPERB',.542,.629,.235,.034);
}
function front(g){
  // Low octagonal grille. Fold each fin down the middle so light travels
  // along its polished edge as the viewer crosses the drive.
  const graphite=finish('graphite','#485057',.57,.246);
  const grille=(f,t,o=.009)=>{
    const w=linear(t,[0,.423,.064,.475,.163,.505,.732,.617,.829,.603,.965,.528,1,.49]);
    return faceY(1,f*w,mix(.55+.006*f*f,.796-.022*Math.exp(-sq(f/.32)),t),o);
  };
  patch(g,shadow,40,19,(u,t)=>grille(2*u-1,t));
  for(const i of [0,1]){
    edge(g,graphite,f=>grille(f,i,.014),.015,36,-1,1);
    edge(g,alloy,f=>grille(f,i,.024),.007,36,-1,1);
  }
  for(const s of sides){
    edge(g,graphite,t=>grille(s,t,.014),.015,24);
    edge(g,alloy,t=>grille(s,t,.024),.007,24);
    for(let i=0;i<10;i++){
      const a=.031+.0586*i,lower=Math.max(.039,(a-.412)*4.37),upper=Math.min(.966,1.076-(a-.47)*1.246);
      const blade=(u,v)=>faceY(1,s*(a+(u-.5)*.032),mix(.552,.793-.023*Math.exp(-sq(a/.172)),mix(lower,upper,v)),.012+.019*(1-Math.abs(2*u-1)));
      patch(g,trim,2,9,blade);
      edge(g,graphite,v=>blade(.48,v),.0032,10);
      edge(g,alloy,v=>blade(.463,v),.0014,9);
    }
  }
  patch(g,shadow,14,5,(u,v)=>faceY(1,(u-.5)*.251,.571+v*.097,.035));
  // One uninterrupted bumper intake with a rising bright surround.
  const air=(f,t,o=.009)=>{
    const a=Math.abs(f);
    const y0=linear(a,[0,.304,.689,.307,.873,.314,.948,.333,1,.4]);
    const y1=linear(a,[0,.421,.67,.429,.744,.438,.796,.473,.864,.549,.982,.565,1,.55]);
    return faceY(1,f*(.884+.048*t),mix(y0,y1,t),o);
  };
  patch(g,shadow,88,9,(u,t)=>air(2*u-1,t));
  for(let i=0;i<3;i++)edge(g,trim,f=>air(f,.13+.322*i,.014),.005,60,-.935,.935);
  for(let i=-20;i<=20;i++){
    const a=i/22.4;
    edge(g,trim,t=>air(a+.012*Math.sin(PI*3*t),t,.015),.0035,10,.063,.95);
  }
  edge(g,alloy,f=>air(f,0,.016),.009,66,-.993,.993);
  edge(g,trim,f=>face(1,f,.02,.006),.014,54,-.988,.988);
  edge(g,joint,f=>face(1,f,1,.002),.003,42,-.976,.976);
  const projector=finish('crystal','#94afc0',.69,.135);
  for(const s of sides){
    edge(g,alloy,t=>air(s,t,.016),.009,14);
    edge(g,bright,u=>air(s*u,1,.017),.006,16,.838,1);
    patch(g,dark,5,4,(u,t)=>air(s*mix(.824,.882,u),.47+.47*t,.022));
    edge(g,graphite,t=>air(s*.883,t,.027),.008,10,.16,.941);
    // Each swept light incorporates two angular projector modules and a
    // folded daytime strip. The outer tips wrap into the front wings.
    const eye=(u,v,o=.012)=>{
      const f=mix(.628-.082*v,.971+.028*v,u);
      const y=linear(u,[0,.692,.153,.693,.595,.707,.706,.678,.767,.656,.922,.714,1,.789]);
      const top=linear(u,[0,.781,.694,.812,.874,.829,1,.848]);
      return faceY(1,s*f,mix(y,top,v),o);
    };
    patch(g,dark,38,8,eye,[1,1],s<0);
    for(const i of [0,1]){
      edge(g,shadow,u=>eye(u,i,.016),.005,36);
      edge(g,dark,t=>eye(i,t,.016),.004,10);
    }
    for(const start of [.051,.337]){
      const cell=(u,v,o=.016)=>eye(start+u*.247+.018*v,.26+.576*v,o);
      patch(g,graphite,8,4,cell);
      patch(g,projector,6,3,(u,v)=>cell(.053+.882*u,.135+.718*v,.02));
      patch(g,lowBeam,4,3,(u,v)=>cell(.15+.723*u+.065*v,.212+.579*v,.024));
      edge(g,bright,u=>cell(.11+.753*u,.244+Math.abs(.42-u)*.151,.026),.003,9);
      edge(g,shadow,u=>cell(u,1,.021),.004,11);
      edge(g,alloy,t=>cell(.949,t,.021),.0025,8);
    }
    for(let j=0;j<7;j++){
      const a=.607+j*.041;
      edge(g,j%2?graphite:alloy,v=>eye(a+.049*v,.206+.604*v,.019),.004,7);
    }
    edge(g,strip,u=>eye(u,linear(u,[0,.164,.616,.15,.754,.358,.909,.478,1,.73]),.026),.0063,34,.006,.985);
    for(let i=0;i<4;i++)edge(g,strip,v=>eye(.717+.045*i+.023*v,.114+.152*v,.024),.0031,5);
    edge(g,alloy,t=>eye(.996,t,.017),.004,6);
    // Curved polycarbonate ahead of the optics and the light signature.
    patch(g,cover,36,7,(u,v)=>eye(u,v,.034+.004*Math.sin(PI*u)*Math.sin(PI*v)),[1,1],s<0);
    for(const a of [.051,.337])for(let i=0;i<5;i++){
      edge(g,projector,t=>eye(a+.061+.029*i,.335+.206*t,.025),.00089,4);
    }
    for(const a of [.452,.802])ball(g,joint,...faceY(1,a*s,.505,.003),.011,.011,.003);
  }
}
function back(g){
  const wine=finish('burgundy','#600c19',.26,.224);
  for(const s of sides){
    // Narrow, split tail lamps turn around the full rear corner.
    const lens=(u,v,o=.013)=>{
      const f=mix(.562-.087*v,.998,u);
      const y=linear(u,[0,.882,.26,.868,.66,.799,.8,.83,.957,.873,1,.91]);
      return faceY(-1,s*f,mix(y,.923+.045*u+.011*Math.sin(u*PI),v),o);
    };
    patch(g,wine,37,8,lens,[1,1],s>0);
    patch(g,cover,34,6,(u,v)=>lens(u,v,.034),[1,1],s>0);
    for(const i of [0,1])edge(g,dark,u=>lens(u,i,.014),.0055,39);
    patch(g,red,31,4,(u,t)=>lens(.155+.842*u,.079+.354*t,.016));
    edge(g,tail,u=>lens(u,.849,.023),.008,34);
    edge(g,tail,u=>lens(u,.137,.021),.007,32,.196,.99);
    edge(g,tail,v=>lens(.972-.092*Math.sin(v*PI),.138+.709*v,.021),.01,12);
    edge(g,lamp,u=>lens(u,.61,.019),.009,22,.114,.765);
    edge(g,backUp,u=>lens(u,.63,.023),.0082,18,.174,.521);
    for(let j=0;j<8;j++)edge(g,tail,v=>lens(.372+.064*j+.033*v,v,.023),.005,7,.21,.458);
    const lineY=t=>mix(.558,1.01,t);
    edge(g,joint,v=>faceY(-1,s*linear(v,[0,.711,.087,.742,.784,.765,1,.759]),lineY(v),v>.595?.026:.004),.003,36);
    edge(g,red,u=>faceY(-1,s*u,.329+.019*u,.015),.013,22,.591,.927);
    edge(g,tail,u=>faceY(-1,s*u,.336+.02*u,.022),.004,18,.598,.921);
  }
  edge(g,joint,f=>faceY(-1,f,.558,.004),.0035,36,-.711,.711);
  edge(g,white,f=>faceY(-1,f,.838,.004),.005,38,-.7,.7);
  patch(g,trim,60,8,(u,v)=>faceY(-1,u*2-1,mix(low(-1,2*u-1),.316+.012*sq(2*u-1),v),.007));
  edge(g,alloy,f=>faceY(-1,f,.306+.014*f*f,.017),.006,42,-.938,.938);
  for(const f of [-.812,-.376,.376,.812])ball(g,joint,...faceY(-1,f,.48,.005),.011,.011,.003);
}

function wheel(g,s,front){
  const z=axles[+front],x=(front?spec.frontTrack:spec.rearTrack)*.5*s;
  const hub=group(g,x,.331,z),w=group(hub,0,0,0,s*90);
  turn(w,rubber,0,0,0,[[.207,-.093],[.241,-.111],[.297,-.111],[.322,-.097],[.332,-.082],[.332,.082],[.322,.097],[.299,.11],[.277,.112],[.234,.107],[.209,.098],[.194,.094],[.194,-.082],[.207,-.093]],48).rotation.x=PI/2;
  for(const z of [-.061,-.021,.021,.061])ring(w,shadow,0,0,z,.332,.0033,true,58);
  for(const s of [-1,1])for(let j=0;j<68;j++){
    const angle=j*PI/34+(.04*s),d=.017*s;
    const seam=(a,r,t)=>[r*Math.sin(a),r*Math.cos(a),s*t];
    rod(w,shadow,seam(angle,.313,.105),seam(angle+d,.329,.09),.00169,.0023,4);
    rod(w,shadow,seam(angle+d,.329,.09),seam(angle+d*2.6,.332,.059),.0023,.0019,4);
  }
  ring(w,trim,0,0,.11,.271,.002,true,46);
  ring(w,rubber,0,0,.111,.285,.002,true,46);
  disc(w,dark,0,0,0,.222,.153,44).rotation.x=PI/2;
  disc(w,trim,0,0,.079,.161,.014,40).rotation.x=PI/2;
  ring(w,alloy,0,0,.105,.23,.007,true,52);
  ring(w,bright,0,0,.112,.224,.003,true,52);
  box(hub,alloy,s*.089,.017,s*.144,.018,.116,.061,.009);
  // Diamond-cut aero wheel. Deep graphite inserts sit behind each pair of
  // polished blades. Neither the rim nor the tread is a billboard.
  const milled=finish('milled','#cdd2d7',.47,.226);
  for(let i=0;i<5;i++){
    const pair=group(w);pair.rotation.z=PI*.4*i;
    const blade=(angle,rad,z)=>[rad*Math.sin(angle),rad*Math.cos(angle),z];
    patch(pair,dark,10,5,(u,t)=>blade((u-.5)*mix(.77,1.055,t)+.052*t,mix(.068,.227,t),.102+.007*t));
    for(const dir of sides){
      const spoke=(u,t,o=0)=>{
        const k=linear(t,[0,.037,.31,.169,.71,.302,1,.41]);
        const width=linear(t,[0,.565,.31,.242,.7,.161,1,.179]);
        return blade(dir*(k+(u-.5)*width)+.047*t,mix(.039,.226,t),.115+.008*Math.sin(t*PI)+o);
      };
      patch(pair,milled,4,10,spoke);
      edge(pair,bright,t=>spoke(.952,t,.002),.0025,10);
      edge(pair,trim,t=>spoke(.01,t,-.005),.006,9);
      patch(pair,alloy,5,3,(u,t)=>blade(dir*(.298+.169*u)+.047,mix(.194+.02*u,.226,t),.114));
      edge(pair,trim,t=>blade(.051+dir*(.183+.061*t),mix(.128,.208,t),.112),.004,8);
    }
    disc(pair,dark,0,.041,.127,.009,.009,12).rotation.x=PI/2;
    disc(pair,trim,0,.041,.131,.005,.006,6).rotation.x=PI/2;
  }
  disc(w,alloy,0,0,.109,.055,.029,32).rotation.x=PI/2;
  disc(w,dark,0,0,.128,.028,.009,30).rotation.x=PI/2;
  ring(w,bright,0,0,.133,.026,.002,true,27);
  disc(w,scriptBadge(),0,0,.135,.023,.003,30).rotation.x=PI/2;
  batch(w);
  return {hub,w,s,front};
}
// The continuous flank is cut on these same contours for the inside
// moulding and the moving exterior. Z is measured forward from the car centre.
const trailing=y=>linear(y,[.26,-.676,.281,-.728,.39,-.824,.623,-.985,.727,-1.063,.795,-1.137,.886,-1.171,1.008,-1.187,1.371,-1.057]);
const central=y=>linear(y,[.26,-.114,.406,-.105,.589,-.104,.818,-.132,.982,-.144,1.39,-.215]);
const leading=y=>linear(y,[.26,1.002,.303,1.019,.556,1.044,.782,1.06,.954,1.047,1.016,.944,1.326,.238,1.375,.211]);
const headSeal=z=>linear(z,[-1.28,1.335,-.93,1.361,-.52,1.386,-.12,1.376,.224,1.34,.43,1.266,.9,1.047,1.1,.976]);
const stitch=finish('thread','#878780',.05,.72),carpet=finish('boot mat','#333636',.047,.909);
function doorTrim(fixed,g,s,frontDoor){
  const first=frontDoor?central:trailing,last=frontDoor?leading:central;
  const panel=(u,v,o=-.115)=>{
    const y=mix(.271,.943,v),z=mix(first(y)+.024,last(y)-.024,u);
    return sideY(s,z,y,o+.022*Math.sin(v*PI));
  };
  patch(g,trim,28,21,panel,[1,1],s<0);
  for(const end of [0,1]){
    for(const f of [v=>panel(end,v),u=>panel(u,end)]){
      const skin=(t,d)=>{
        const p=f(t);
        const outer=sideY(s,p[2],p[1],-.006);
        return blend(outer,p,d);
      };
      patch(g,white,26,3,skin);
      edge(g,rubber,u=>skin(u,.58),.009,25);
      edge(g,dark,u=>skin(u,1),.012,25);
    }
    const contour=end?last:first;
    const lip=v=>{
      const y=mix(.272,frontDoor&&end?.95:.97,v),z=contour(y)+(end?.012:-.012);
      return sideY(s,z,y,-.074);
    };
    patch(fixed,white,24,3,(u,k)=>{const a=lip(u);a[0]+=s*(.057-k*.185);return a});
    edge(fixed,rubber,lip,.011,24);
    edge(fixed,trim,v=>{const p=lip(v);p[0]-=s*.098;return p},.012,24);
  }
  const span=frontDoor?.969:.744,zc=frontDoor?.431:-.574;
  patch(g,dark,23,10,(u,v)=>panel(.05+u*.88,.53+v*.296,-.143),[1,1],s<0);
  edge(g,alloy,t=>panel(t,.844,-.159),.005,33,.083,.941);
  edge(g,stitch,t=>panel(t,.602-.08*t,-.152),.0014,34,.083,.919);
  box(g,dark,s*.759,.64,zc,.134,.072,span*.791,.033,3).rotation.x=.045;
  box(g,trim,s*.753,.672,zc,.118,.023,span*.75,.009,3).rotation.x=.047;
  for(let i=0;i<(frontDoor&&s>0?4:1);i++){
    const z=zc+.076+Math.floor(i*.5)*.043;
    box(g,shadow,s*(.727+.042*(i%2)),.684,z,.031,.011,.036,.004);
    box(g,alloy,s*(.727+.042*(i%2)),.689,z-.011,.021,.004,.004,.001);
  }
  box(g,rubber,s*.768,.771,zc+.148,.029,.087,.198,.014);
  rod(g,alloy,[s*.744,.763,zc+.081],[s*.749,.789,zc+.211],.0145,.0118,12);
  box(g,shadow,s*.802,.421,zc+.012,.066,.132,span*.647,.026,2);
  box(g,trim,s*.765,.39,zc+.018,.025,.117,span*.68,.011,3);
  const x=s*.775,z=zc+span*.351;
  disc(g,shadow,x,.474,z,.098,.019,29).rotation.z=PI*.5;
  for(const r of [.085,.092])ring(g,trim,x-s*.012,.474,z,r,.004,true,30).rotation.y=PI/2;
  for(let j=0;j<21;j++){
    const t=j*2*PI/21;
    rod(g,trim,[x-s*.01,.474+.021*Math.cos(t),z+.021*Math.sin(t)],[x-s*.01,.474+.08*Math.cos(t),z+.08*Math.sin(t)],.0018);
  }
  edge(g,shadow,u=>panel(u,.993,-.079),.016,25);
}
function linedCabin(g){
  const seat=finish('leather','#544e48',.019,.588),weave=finish('seat fabric','#5e5b55',.01,.92);
  const silver=finish('rim highlight','#969a99',.51,.303);
  box(g,carpet,0,.323,-.116,1.613,.061,2.347,.029);
  box(g,dark,0,.514,.898,1.596,.423,.271,.075,2);
  box(g,trim,0,.793,.879,1.581,.184,.454,.083,3);
  box(g,dark,0,.882,.87,1.524,.083,.411,.04,3);
  box(g,shadow,0,.799,.631,1.418,.06,.025,.011);
  box(g,silver,0,.764,.618,1.392,.009,.017,.004);
  for(const s of sides){
    const x=s*.419;
    box(g,rubber,x,.364,.368,.521,.02,.536,.009);
    for(let n=0;n<6;n++)box(g,trim,x,.38,.42+.019*n,.366,.007,.006);
    box(g,dark,x,.41,.031,.557,.132,.423,.051,2);
    box(g,seat,x,.508,.095,.568,.126,.562,.06,3).rotation.x=.063;
    box(g,weave,x,.572,.11,.364,.052,.494,.024,3).rotation.x=.06;
    for(const k of sides){
      ball(g,seat,x+k*.219,.554,.061,.084,.085,.276,18);
      edge(g,stitch,t=>[x+k*(.189+.011*Math.sin(t*PI)),.594+.032*Math.sin(t*PI),.076+.229*(2*t-1)],.00145,22);
    }
    const chair=group(g,x,.827,-.16);chair.rotation.x=-.207;
    box(chair,seat,0,0,0,.534,.602,.16,.073,3);
    box(chair,weave,0,.019,.082,.362,.471,.067,.032,3);
    for(const k of sides){
      ball(chair,seat,k*.217,-.024,.071,.074,.276,.096,18);
      rod(chair,stitch,[k*.179,-.166,.114],[k*.173,.244,.114],.0016);
      rod(chair,alloy,[k*.076,.277,0],[k*.076,.398,0],.006);
    }
    box(chair,seat,0,.399,.034,.331,.207,.158,.074,3);
    for(let i=0;i<5;i++)box(chair,seat,0,.011+i*.035,.115,.294,.004,.004,.002);
    box(g,seat,x,.539,-.817,.661,.135,.468,.062,3);
    box(g,weave,x,.603,-.815,.418,.051,.435,.024);
    box(g,seat,x,.835,-1.102,.69,.551,.196,.082,3).rotation.x=-.222;
    box(g,weave,x,.824,-1.007,.461,.376,.055,.022).rotation.x=-.222;
    box(g,seat,x,1.165,-1.169,.307,.176,.127,.056,3);
    // Black glazing surround and narrow body-coloured centre post.
    const pillar=(t,z)=>{
      const y=.32+1.031*t;
      return [s*(.816-.159*t**4),y,z];
    };
    for(const bound of [central,trailing,leading]){
      edge(g,rubber,t=>pillar(t,bound(.32+1.031*t)),bound===central?.048:.032,24);
      edge(g,trim,t=>{const p=pillar(t,bound(.32+1.031*t));p[0]-=.036*s;return p},.033,24);
    }
    box(g,white,s*.818,.251,.067,.179,.104,1.976,.037,3);
    box(g,rubber,s*.788,.307,.078,.11,.027,1.877,.012);
    box(g,alloy,s*.839,.306,.38,.037,.008,.681,.003);
    for(const k of [-.235,.018])box(g,red,s*.129,.555,k,.034,.072,.054,.009);
    edge(g,dark,t=>[s*(.718-.053*(2*t-1)**2),headSeal(-1.35+1.706*t)+.002,-1.35+1.706*t],.041,31);
    // Rear quarter trim ends against the load lip.
    box(g,trim,s*.661,.755,-1.636,.16,.409,1.002,.061,3);
    box(g,carpet,s*.602,.65,-1.59,.195,.303,.909,.038,3);
    box(g,rubber,s*.604,.871,-1.58,.121,.046,.993,.018,2);
    box(g,trim,s*.748,.646,-1.16,.116,.681,.229,.048,2);
    box(g,shadow,s*.657,.744,-2.14,.216,.423,.267,.068,3);
  }
  box(g,seat,0,.551,-.813,.387,.124,.485,.053,2);
  box(g,seat,0,.812,-1.121,.267,.503,.171,.061,2).rotation.x=-.223;
  box(g,seat,0,1.086,-1.16,.274,.149,.153,.045,2);
  box(g,dark,0,.461,.185,.236,.227,.954,.046,3);
  box(g,seat,0,.619,-.028,.213,.146,.34,.06,3);
  for(const z of [.206,.35]){
    disc(g,rubber,0,.58,z,.061,.043,28);ring(g,silver,0,.605,z,.062,.003);
  }
  const sw=group(g,.414,.914,.469);sw.rotation.x=.377;
  ring(sw,dark,0,0,0,.17,.023,true,38);
  box(sw,trim,0,0,0,.136,.092,.057,.024,2);
  for(const a of [-.192,PI+.192,-PI/2])rod(sw,dark,[0,0,0],[.164*Math.cos(a),.164*Math.sin(a),0],.028,.015);
  disc(sw,scriptBadge(),0,0,-.031,.025,.008,24).rotation.x=PI/2;
  box(g,trim,0,.951,.703,.369,.211,.041,.018);
  box(g,lamp,0,.953,.683,.348,.193,.018,.006);
  box(g,dark,.413,.934,.686,.348,.128,.097,.038);
  box(g,lamp,.413,.931,.637,.319,.108,.024,.012);
  for(let j=0;j<3;j++){
    disc(g,silver,(j-1)*.063,.718,.622,.022,.037,18).rotation.x=PI/2;
    disc(g,dark,(j-1)*.063,.718,.597,.018,.021,18).rotation.x=PI/2;
  }
  rod(g,trim,[0,1.378,.347],[0,1.228,.407],.017);
  box(g,dark,0,1.242,.422,.264,.076,.048,.022,2);
  patch(g,trim,20,20,(u,v)=>{const p=roof(u*2-1,v);p[1]-=.028;return p});
}
const gateSide=y=>linear(y,[.558,.711,.597,.742,.912,.765,1.015,.759,1.045,.828]);
const hatchPoint=(f,y,depth=0)=>{
  const p=faceY(-1,f*gateSide(y),y);
  p[2]+=depth;return p;
};
function bootTrim(g,lid){
  box(g,carpet,0,.517,-1.707,1.198,.096,1.219,.037,3);
  box(g,carpet,0,.565,-1.824,.996,.018,.887,.008);
  box(g,rubber,0,.54,-2.262,1.358,.057,.142,.023);
  box(g,alloy,0,.571,-2.265,.877,.008,.072,.003);
  box(g,dark,0,.578,-2.242,.077,.022,.042,.007);
  box(g,dark,0,.576,-2.106,.151,.006,.052,.003);
  for(const s of sides){
    const p=t=>hatchPoint(s*(1+.012),mix(.56,1.027,t),.079);
    edge(g,rubber,p,.026,22);
    patch(g,trim,23,4,(t,d)=>blend(p(t),[s*.585,mix(.544,.94,t),-2.009],d));
    patch(g,white,23,2,(t,d)=>blend(p(t),hatchPoint(s*1.004,mix(.56,1.017,t)),d));
    edge(g,rubber,t=>windshield(-1,s*.992,t,-.028),.026,18);
    edge(g,trim,t=>windshield(-1,s*.991,t,-.081),.042,18);
    for(const z of [-2.121,-1.34])ring(g,alloy,s*.487,.597,z,.021,.004,true);
    edge(lid,trim,t=>windshield(-1,s*.954,t,-.042),.028,20);
    const outer=t=>hatchPoint(s*.99,mix(.564,1.02,t),.075);
    edge(lid,shadow,outer,.018,22);
    patch(lid,white,22,3,(u,v)=>blend(outer(u),hatchPoint(s,mix(.561,1.019,u)),v));
  }
  patch(lid,dark,24,16,(u,v)=>hatchPoint(1.954*(u-.5),mix(.566,1.02,v),.078));
  patch(lid,white,28,2,(u,v)=>hatchPoint(2*u-1,.561,.078*v));
  edge(lid,trim,t=>hatchPoint(2*t-1,.576,.081),.023,28);
  edge(lid,trim,t=>hatchPoint(2*t-1,1.012,.067),.034,29);
  box(lid,shadow,0,.578,-2.282,.08,.04,.05,.009);
  for(const s of sides)box(lid,trim,s*.28,.631,-2.251,.138,.047,.036,.014);
}
function openingBody(chassis,rig){
  const root=group(chassis),fixed=group(root);
  const panels=new Map(sides.map(s=>[s,group()]));
  panels.tail=group();
  const leaves=new Map();
  for(const item of rig.all){
    const {id,hinge,s,angle}=item.spec,pivot=group(root,hinge.x,hinge.y,hinge.z);
    const skin=group(pivot,-hinge.x,-hinge.y,-hinge.z);
    pivot.userData.openId=id;
    leaves.set(id,skin);
    rig.attach(id,t=>{
      if(id==='boot')pivot.rotation.x=t*angle*PI/180;
      else pivot.rotation.y=-s*t*angle*PI/180;
    });
  }
  const lid=panels.lid=leaves.get('boot');
  body(fixed,panels);cabin(fixed,panels);front(fixed);back(panels.tail);
  plates(fixed,lid);script(fixed,lid);linedCabin(fixed);bootTrim(fixed,lid);
  for(const [id,g] of leaves){
    if(id!=='boot'){
      const spec=rig.get(id).spec;
      doorTrim(fixed,g,spec.s,spec.front);
    }
    batch(g);
  }
  batch(fixed);
  for(const s of sides){
    const f=leaves.get(s>0?'driver':'passenger'),r=leaves.get(s>0?'rearLeft':'rearRight');
    partition(panels.get(s),[fixed,f,r],[(x,y)=>y-.265,(x,y,z)=>z-trailing(y),(x,y,z)=>leading(y)-z,
      (x,y,z)=>headSeal(z)-y],(x,y,z)=>z-central(y));
  }
  partition(panels.tail,[fixed,lid],[(x,y)=>y-.558,(x,y)=>gateSide(y)*sideY(1,rear,y)[0]-Math.abs(x)]);
  return root;
}
export function car(root,app,cfg){
  const chassis=group(root,spec.x,grade+.009,spec.z),g=group(chassis);
  body(g);cabin(g);interior(g);
  front(g);back(g);plates(g);script(g);
  batch(g);
  const wheels=sides.flatMap(s=>[true,false].map(front=>wheel(chassis,s,front)));
  const motion=parkingMotion(cfg.park,cfg.headlamps,app.dark);
  const {carPose,carLight}=app.shared;
  let active=false,style=cfg;
  // Soft scatter close to each lens. The actual road and façade lighting
  // is evaluated per fragment in world space, including on vertical surfaces.
  const scatter=tex(canvas(128,128,(c,w,h)=>{
    const fade=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    for(const [x,a] of [[0,1],[.08,.88],[.22,.29],[.43,.094],[.74,.021],[1,0]])fade.addColorStop(x,'rgba(255,255,255,'+a+')');
    c.fillStyle=fade;c.fillRect(0,0,w,h);
  }),false);
  const glints=[];
  for(const s of sides)for(const end of [1,-1]){
    const bulb=new T.SpriteMaterial({map:scatter,transparent:true,color:end===1?'#e1f4ff':'#ff2415',blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    const p=new T.Sprite(bulb);
    const [x,y,z]=faceY(end,s*(end===1?.71:.782),end===1?.744:.892,.045);
    p.position.set(x,y,z);p.renderOrder=5;
    p.scale.set(end===1?.74:.55,end===1?.68:.49,1);
    chassis.add(p);glints.push({end,p});
  }
  function apply(){
    const a=motion.pose;
    if(chassis.visible!==a.visible||chassis.position.x!==a.x||chassis.position.z!==a.z||g.rotation.x!==a.dip||chassis.rotation.y!==a.heading){
      app.vehicleMoved();
      app.renderer.shadowMap.needsUpdate=true;
    }
    chassis.visible=a.visible;
    chassis.userData.distance=a.distance;
    chassis.position.set(a.x,grade+.009+.004*clamp((a.distance-.82)/3.2,0,1),a.z);
    chassis.rotation.y=a.heading;
    g.rotation.x=a.dip;
    for(const {hub,w,s,front} of wheels){
      hub.rotation.y=front?a.wheelAngle(s):0;
      w.rotation.z=s*a.roll;
    }
    lowBeam.emissiveIntensity=a.head*12.7;
    strip.emissiveIntensity=.08+a.running*4.68;
    tail.emissiveIntensity=.04+a.red*2.7+a.brake*3.35;
    stop.emissiveIntensity=a.brake*6.8;
    backUp.emissiveIntensity=a.reverse*4.2;
    carPose.value.set(a.x,a.z,Math.sin(a.heading),Math.cos(a.heading));
    // The projected light can still reach the bay after the car has left
    // the frame. Let the beam recede across the last stretch of road.
    if(a.visible)carLight.value.set(a.head,a.red*.53+a.brake*.85,a.reverse)
      .multiplyScalar(1-T.MathUtils.smoothstep(a.distance,travel-1.82,travel));
    else carLight.value.set(0,0,0);
  }
  function settle(){motion.reset();active=false;apply()}
  let access=null;
  function configure(c,animate=false,rig=null){
    if((access?.rig||null)!==rig){
      if(access)discard(access.parts);
      access=rig?{rig,parts:openingBody(chassis,rig)}:null;
      g.visible=!rig;app.renderer.shadowMap.needsUpdate=true;
    }
    style=c;
    motion.choose(c.park,c.headlamps,app.dark,animate,!!app.shared.cutaway.value);active=animate;
    apply();
  }
  function tick(dt){
    if(!active)return false;
    while(dt>.018){active=motion.tick(.016);dt-=.016}
    active=motion.tick(Math.max(.001,dt));apply();
    return true;
  }
  function face(camera){
    if(!chassis.visible)return;
    const {x,z,heading,head,red,brake}=motion.pose;
    const dx=camera.position.x-x,dz=camera.position.z-z;
    const angle=(Math.sin(heading)*dx+Math.cos(heading)*dz)/Math.max(1,Math.hypot(dx,dz));
    const night=1-.63*app.shared.daylight.value;
    for(const {end,p} of glints){
      p.material.opacity=Math.pow(clamp((end*angle-.16)/.84,0,1),1.4)*night*(end===1?head*1.42:red*.55+brake*.63);
      p.visible=p.material.opacity>.001;
    }
  }
  apply();app.driveway(chassis);
  return {configure,tick,face,settle,chassis,wheels,refresh:()=>configure(style,active,access?.rig||null),get pose(){return motion.pose},get moving(){return active}};
}

