import * as T from 'three';
import {PI} from './site.js';
import {M,picture,material,wood,ceramic,rng} from './materials.js';
import {group,plane,box,ball,shade,cyl,disc,turn,curve,ring,rod} from './geometry.js';
import {assembly,ovenInterior,microwaveInterior} from './cabinetry.js';
import {mirror} from './reflections.js';

function faceplate(k,draw,w,h){
  const m=picture(k,draw,w,h);
  m.transparent=true;m.alphaTest=.24;m.depthWrite=false;
  return m;
}
function knob(p,x,y,z,r){
  const k=group(p,x,y,z);
  k.rotation.x=PI/2;
  turn(k,M.blackMetal,0,0,0,[[0,0],[r+.003,0],[r+.002,.005],[r,.006],[0,.006]],32);
  turn(k,M.chrome,0,0,0,[[r,.002],[r,.021],[r-.002,.024],[0,.024]],36);
  disc(k,M.brushed,0,.024,0,r-.002,.002,36);
  ring(k,M.chrome,0,.025,0,r-.003,.00087);
  box(k,'#32332f',0,.0256,.008-r,.0018,.001,.012);
}
function badge(p,x,y,z){
  const m=faceplate('appliance-badge',(g,w,h)=>{
    g.font='bold 45px Arial, sans-serif';g.textAlign='center';g.fillStyle='#cecfc9';g.fillText('BOSCH',w/2,h*.785);
  },192,58);
  plane(p,m,x,y,z,.076,.022);
}
function cooktop(g,x){
  box(g,M.hob,x,.9138,.334,.58,.0136,.52,.004,3);
  const surface=picture('induction',(g,w,h)=>{
    g.fillStyle='#161819';g.fillRect(0,0,w,h);
    g.strokeStyle='#7d8181';g.lineWidth=2;
    for(const i of [-1,1])for(const j of [-1,1]){
      const r=i*j===1?202:152,X=w/2+270*i,Y=h/2+223*j-42;
      g.beginPath();g.arc(X,Y,r,0,PI*2);g.stroke();
      for(const a of [0,.5,1,1.5]){
        g.beginPath();g.moveTo(X+(r-9)*Math.cos(PI*a),Y+(r-9)*Math.sin(PI*a));
        g.lineTo(X+(r+3)*Math.cos(PI*a),Y+(r+3)*Math.sin(PI*a));g.stroke();
      }
    }
    g.fillStyle='#bebfbd';g.font='600 25px Arial';g.fillText('BOSCH',46,h-32);
    g.font='18px Arial';g.textAlign='right';g.fillText('Induction',w-44,h-35);
    g.font='24px Arial';g.textAlign='center';g.fillStyle='#e2e4e0';
    g.fillText('−     +      ◷',w/2+47,h-46);
    g.strokeStyle='#b9bdbb';g.lineWidth=2.7;
    g.beginPath();g.arc(w*.33,h-54,12,-1.08,4.14);g.stroke();
    g.fillRect(w*.33-1,h-69,2.1,14);
    for(let i=0;i<4;i++){
      const left=w*(i<2?.388:.582)+37*i;
      g.strokeRect(left,h-65,20,20);
      g.fillRect(left+(i%2?12:2),h-63+(i<2?0:10),6,6);
    }
  },1104,984);
  surface.roughness=.146;surface.metalness=.195;surface.userData.custom='counter';
  plane(g,surface,x,.9222,.334,.572,.512,-PI/2);
}

export function appliances(g,u,oven,rig=null){
  // The door has a recessed rack behind the outer enamel and a separate,
  // view-dependent return from its glass. No photo is baked into the door.
  const door=assembly(g,rig,'oven');
  if(rig)ovenInterior(g,oven);
  else box(g,M.steel,oven,.506,.589,.596,.747,.057,.006);
  box(door,M.smoked,oven,.474,.617,.587,.554,.021,.005);
  box(door,'#14161a',oven,.456,.628,.471,.341,.005,.002);
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      box(door,'#424447',oven+s*.206,.344+i*.057,.631,.028,.004,.002);
    }
  }
  for(const y of [.347,.491]){
    box(door,'#323339',oven,y,.632,.418,.016,.004);
    box(door,'#626362',oven,y+.005,.634,.414,.0021,.002);
  }
  const screen=faceplate('oven grille',(g,w,h)=>{
    g.fillStyle='#101214';
    for(let y=0;y<h;y+=6)for(let x=0;x<w;x+=6){
      const edge=Math.min(x,w-x,y,h-y);
      const n=edge<14?5.8:edge<23?4.7:2.1;
      g.fillRect(x,y,n,n);
    }
  },624,450);
  plane(door,screen,oven,.456,.636,.466,.338);
  badge(door,oven,.243,.637);
  mirror(door,oven,.474,.639,.579,.545,'appliance');
  for(const k of [-1,1])knob(g,oven+k*.196,.81,.62,.029);
  const marks=faceplate('oven settings',(g,w,h)=>{
    g.lineWidth=2;g.strokeStyle=g.fillStyle='#252725';
    g.textAlign='center';g.textBaseline='middle';
    const nums=['0','50','100','150','175','200','225','250','275'];
    for(let i=0;i<9;i++){
      const a=i/9*PI*2;
      for(const s of [-1,1]){
        const x=w*.5+s*385+84*Math.sin(a),y=h*.5-84*Math.cos(a);
        g.font='11px Arial';
        if(s===1||!i){g.fillText(nums[i],x,y);continue}
        g.strokeRect(x-6,y-6,12,12);
        if(i%2)g.fillRect(x-4,y-4,8,2);
        if(i>=4)g.fillRect(x-4,y+2,8,2);
        if(i%3===0){g.beginPath();g.arc(x,y,3,0,PI*2);g.stroke()}
      }
    }
  },1120,200);
  plane(g,marks,oven,.81,.618,.571,.102);
  box(g,M.smoked,oven,.815,.622,.172,.074,.009,.003);
  plane(g,M.applianceScreen,oven,.823,.63,.1,.036);
  for(const i of [-1,0,1])box(g,'#b3b3af',oven+i*.044,.795,.627,.009,.0015,.002);
  box(door,M.brushed,oven,.693,.676,.545,.025,.033,.007);
  box(door,M.blackMetal,oven,.682,.674,.518,.005,.019,.002);
  for(const k of [-1,1])box(door,M.brushed,oven+k*.229,.693,.652,.023,.021,.055,.003);
  cooktop(g,oven);

  if(rig){
    box(door,M.blackMetal,oven,.474,.588,.521,.496,.038,.009);
    box(door,M.smoked,oven,.474,.566,.463,.417,.01,.004);
    microwaveInterior(u);
  }
  const flap=assembly(u,rig,'micro');
  if(!rig)box(u,M.steel,.344,1.676,.333,.589,.402,.067,.002);
  box(flap,M.smoked,.286,1.677,.372,.452,.334,.023,.006);
  const grid=faceplate('microwave door',(g,w,h)=>{
    g.fillStyle='#5e6060';
    for(let y=1;y<h;y+=5)for(let x=1;x<w;x+=5){
      g.fillRect(x+(y%2?2:0),y,2,2);
    }
  },480,255);
  plane(flap,grid,.286,1.686,.384,.366,.193);
  badge(flap,.286,1.546,.3845);
  mirror(flap,.286,1.677,.3855,.445,.329,'appliance');
  box(u,M.black,.566,1.675,.372,.095,.33,.023,.005);
  plane(u,M.applianceScreen,.566,1.761,.385,.079,.031);
  const keys=faceplate('microwave settings',(g,w,h)=>{
    g.fillStyle='#dbddd9';g.textAlign='center';g.font='21px Arial';
    for(const [j,t] of ['90     180     360','600    800     ◷','start    stop'].entries())g.fillText(t,w/2,j*38+32);
  },192,128);
  plane(u,keys,.566,1.694,.3845,.084,.063);
  knob(u,.566,1.613,.383,.028);
  box(u,M.brushed,.566,1.538,.385,.077,.022,.006,.003);
}

export function coffeeCorner(g){
  const p=group(g,.296,.907,.244);
  const enamel=ceramic('#252525');
  const foot=material('coffee gasket',{color:'#131418',roughness:.478});
  shade(p,0,.056,.442,.66,.001,.57);
  box(p,foot,0,.016,.045,.244,.029,.438,.012,3);
  box(p,enamel,0,.162,-.019,.237,.279,.284,.037,5);
  // A smoked removable reservoir and calibrated fill marks on both sides.
  const resin=material('coffee window',{color:'#637179',metalness:.35,roughness:.19,transparent:true,opacity:.32,depthWrite:false});
  box(p,foot,0,.162,-.148,.234,.27,.078,.018,3);
  box(p,'#43525a',0,.122,-.145,.241,.179,.072,.014,3);
  box(p,resin,0,.162,-.145,.248,.268,.081,.013,4);
  for(const s of [-1,1]){
    for(let i=0;i<15;i++)box(p,'#b3b0a7',s*.1244,.077+i*.013,-.144,.0008,.001,i%5?.005:.011);
    box(p,M.brushed,s*.1186,.159,-.096,.002,.246,.003);
    for(let j=0;j<10;j++)box(p,foot,s*.1186,.107+.0075*j,.023,.003,.0037,.129,.001);
    box(p,M.brushed,s*.118,.209,.073,.003,.024,.055,.0013);
    box(p,foot,s*.119,.209,.073,.003,.022,.053,.001);
    box(p,M.chrome,s*.123,.292,.142,.002,.013,.126);
  }
  box(p,foot,0,.299,.025,.236,.026,.376,.009,3);
  box(p,enamel,0,.29,.135,.247,.097,.192,.023,4);
  const hopper=group(p,0,.311,-.06);
  turn(hopper,M.brushed,0,0,0,[[0,0],[.083,0],[.086,.008],[.081,.017],[0,.017]],40);
  turn(hopper,resin,0,0,0,[[.079,.012],[.099,.089],[.091,.089],[.074,.012]],42);
  disc(hopper,'#38241a',0,.028,0,.083,.026);
  const random=rng(7962);
  for(let i=0;i<126;i++){
    const a=2.399964*i,r=.086*Math.sqrt(i/126);
    const bean=ball(hopper,i%4?'#5c3220':'#3e261c',r*Math.cos(a),.049-.06*r+random()*.009,r*Math.sin(a),.009,.006,.007,7);
    bean.rotation.y=random()*PI;
  }
  turn(hopper,foot,0,0,0,[[0,.087],[.101,.087],[.1,.094],[.09,.098],[0,.099]],42);
  ring(hopper,M.brushed,0,.093,0,.097,.0016);
  ring(hopper,M.blackMetal,0,.0996,0,.083,.0015);
  for(let i=0;i<4;i++)box(p,M.steel,0,.3392,.099+i*.024,.191,.004,.004,.002);
  const readout=picture('espresso display',(g,w,h)=>{
    g.fillStyle='#161c1d';g.fillRect(0,0,w,h);
    g.strokeStyle=g.fillStyle='#e7e1d3';g.lineWidth=7;
    g.beginPath();g.moveTo(48,72);g.lineTo(56,113);g.quadraticCurveTo(85,139,112,111);
    g.lineTo(121,72);g.closePath();g.stroke();
    g.beginPath();g.arc(122,90,13,-1.7,1.56);g.stroke();g.fillRect(45,133,78,6);
    for(let i=0;i<3;i++){g.beginPath();g.ellipse(70+i*16,44,4,10,.218,0,2*PI);g.fill()}
    g.font='bold 34px sans-serif';g.fillText('Espresso',166,71);
    g.font='28px sans-serif';g.fillStyle='#afbebe';g.fillText('40 ml',167,116);
    g.fillStyle='#d3b480';g.fillRect(275,106,58,4);
  },384,184);
  const dial=group(p,0,.285,.207);
  box(dial,M.blackMetal,0,0,.023,.20,.067,.013,.012,2);
  box(dial,M.smoked,0,.001,.031,.092,.046,.004,.002);
  plane(dial,readout,0,.001,.0336,.088,.042);
  for(let i=0;i<4;i++){
    const s=i>1?1:-1;
    disc(dial,i%2?M.light:M.chrome,s*.053,.012-(i%2)*.024,.033,.0027,.0014,12).rotation.x=PI/2;
  }
  for(const y of [-.031,.031])box(dial,M.brushed,0,y,.027,.175,.0025,.0015);
  for(const s of [-1,1]){
    knob(dial,.074*s,0,.028,.017);
    for(let i=0;i<10;i++){
      const a=i/9*PI*1.6-.81*PI;
      disc(dial,i===2?M.light:M.brushed,.074*s+Math.sin(a)*.0215,Math.cos(a)*.0215,.03,.00092,.002,6).rotation.x=PI/2;
    }
  }
  box(p,M.brushed,-.018,.212,.176,.088,.068,.071,.011,4);
  box(p,M.smoked,-.018,.213,.21,.076,.056,.012,.006,2);
  for(const s of [-1,1]){
    disc(p,M.chrome,-.018+s*.014,.17,.188,.008,.031,16);
    disc(p,M.black,-.018+s*.014,.154,.188,.005,.002,14);
  }
  curve(p,M.chrome,[[.079,.238,.179],[.089,.21,.179],[.099,.196,.181],[.109,.145,.215],[.109,.111,.216]],.0062,17,8);
  rod(p,foot,[.105,.161,.204],[.109,.115,.216],.0096,.0096,15);
  box(p,foot,0,.026,.213,.235,.034,.183,.013,3);
  box(p,M.brushed,0,.044,.21,.217,.008,.166,.003,2);
  for(let i=0;i<18;i++)box(p,'#1a1b1b',(i-8.5)*.011,.048,.22,.004,.002,.112,.0008);
  const cup=group(p,-.018,.049,.19,11);
  turn(cup,M.porcelain,0,0,0,[[0,0],[.025,0],[.027,.007],[.03,.01],[.034,.022],[.036,.058],[.035,.061],[.032,.061],[.031,.057],[.029,.018],[0,.016]],34);
  disc(cup,'#543322',0,.048,0,.0306,.006);
  ring(cup,'#bb7c41',0,.051,0,.028,.0027);
  curve(cup,M.porcelain,[[.032,.049,0],[.051,.051,0],[.058,.04,0],[.051,.023,0],[.031,.019,0]],.0048,21,6);
  shade(cup,0,0,.093,.092,.0009,.55);
  // Brushed jug, rolled lip, enamel interior and handle next to the wand.
  const jug=group(p,.233,0,.205,-13);
  turn(jug,M.brushed,0,0,0,[[0,.002],[.042,.002],[.047,.005],[.049,.011],[.039,.094],[.04,.101],[.039,.102],[.038,.1],[.038,.092],[.047,.014],[.042,.006],[0,.005]],42);
  ring(jug,M.chrome,0,.101,0,.0398,.001);
  curve(jug,M.brushed,[[.041,.087,0],[.067,.085,0],[.072,.075,0],[.064,.034,0],[.044,.025,0]],.0043,17,8);
  shade(jug,0,0,.157,.157,.001,.54);
  // A soft loop runs behind the case, out of sight of the brew head.
  curve(p,foot,[[-.072,.081,-.17],[-.161,.031,-.191],[-.186,.02,-.158],[-.157,.005,-.098],[-.112,.01,-.072]],.0033);
}

export function utensils(g){
  for(const s of [-1,1]){
    const h=s===-1?.288:.25;
    const board=group(g,1.839+s*.08,.91,.068+(s+1)*.025);
    board.rotation.x=-.19;board.rotation.z=s*.054;
    const grain=s===1?M.ash:wood('#b48356',true);
    box(board,grain,0,h*.5,0,.195,h,.019,.009,4);
    box(board,grain,0,h+.031,0,.053,.091,.019,.008,3);
    ring(board,'#7f5734',0,h+.055,.009,.006,.003,true,14);
    disc(board,'#4d3924',0,h+.055,.01,.0059,.003,14).rotation.x=.5*PI;
    shade(g,board.position.x,.122,.264,.084,.908,.399);
  }
  const q=group(g,1.854,.907,.265);
  const glaze=ceramic('#f0eadc'),stained=wood('#b1865e',true);
  turn(q,glaze,0,0,0,[[0,0],[.067,0],[.071,.009],[.074,.039],[.079,.158],[.077,.163],[.072,.163],[.069,.158],[.066,.022],[0,.022]],44);
  for(const y of [.029,.038])ring(q,glaze,0,y,0,.073,.0014);
  shade(q,0,0,.249,.242,.0011,.51);
  // Spatula, two spoons, whisk, a slotted turner and wooden tongs.
  for(const [i,[x,z,len,twist]] of [[.102,-.043,.324,-.24],[-.1,-.027,.29,.363],[.036,-.074,.276,.833],
      [-.046,.017,.302,.13],[.066,.064,.272,.389],[-.117,.054,.23,.341]].entries()){
    const tool=group(q,x*.067,.022,z*.067);
    const v=Math.hypot(x,len,z);
    tool.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(x,len,z).normalize());
    const face=group(tool);face.rotation.y=twist;
    const m=i===4?M.black:i===3?M.brushed:i===2?stained:M.ash;
    cyl(face,i===3?M.black:m,0,(v-.026)/2,0,.0073,.009,v-.026,12);
    if(i===1||i===2){
      ball(face,m,0,v,0,.025,.047,.009,18);
      ball(face,i===1?stained:wood('#94613e'),0,v+.004,.004,.02,.034,.006,18);
    }else if(i===3){
      for(let j=0;j<5;j++){
        const wire=group(face);wire.rotation.y=j*.63;
        curve(wire,M.chrome,[[0,v-.044,0],[-.021,v+.004,0],[-.017,v+.039,0],[0,v+.051,0],[.017,v+.039,0],[.021,v+.004,0],[0,v-.044,0]],.00134,25,5);
      }
    }else if(i===4){
      box(face,m,0,v-.022,0,.063,.029,.006,.003);
      for(let j=0;j<5;j++)box(face,m,(j-2)*.014,v+.012,0,.009,.05,.006,.002);
      box(face,m,0,v+.037,0,.068,.01,.006,.002);
    }else if(i===5){
      for(const s of [-1,1])box(face,stained,s*.011,v/2,0,.005,v,.019,.002).rotation.z=-s*.07;
    }else box(face,m,0,v,0,.051,.081,.008,.004,3).rotation.z=.082;
  }
}

