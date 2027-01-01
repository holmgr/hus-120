import {mirror} from './reflections.js';
import {PI} from './site.js';
import {M,picture,material,ceramic} from './materials.js';
import {group,box,ball,ring,turn,disc,plane,rod,shade} from './geometry.js';

// The schedule names the manufacturer but leaves machine numbers open.
// Separate Swedish controls for the dryer and washing machine.
function fascia(dry){
  const film=picture(dry?'dryer':'washer',(g,w,h)=>{
    g.fillStyle='#f6f7f5';g.fillRect(0,0,w,h);
    g.strokeStyle='#c9cccb';g.lineWidth=2;g.strokeRect(0,0,w,h);
    const text=(s,x,y,px=10,align='left',strong=false,ink='#2e3031')=>{
      g.textAlign=align;g.fillStyle=ink;
      g.font=(strong?'bold ':'')+px+'px Arial, sans-serif';g.fillText(s,x,y);
    };
    text('SIEMENS',34,53,22,'left',true);
    text(dry?'iSensoric   /   8 kg':'iSensoric   /   8 kg   1400',35,78,11);
    const cycles=dry?['Bomull','Syntet','Mix','Handdukar','Skjortor','Fintvätt','Yllefinish','Dun','Outdoor','Tidsprogram']:
      ['Bomull','Eco 40–60','Syntet','Mix','Fintvätt','Ylle','Sköljning','Centrifugering','Outdoor','Supersnabb'];
    text('Av',424,22,10,'center',true);
    for(let i=0;i<10;i++){
      const l=i>=5,sign=l?-1:1,ang=.67+(i%5)*.443;
      const x=424+sign*86*Math.sin(ang),y=106-86*Math.cos(ang);
      g.fillStyle='#535455';g.fillRect(x-1,y-1,2.4,2.4);
      text(cycles[i],x+sign*6,y+3,10,l?'right':'left');
    }
    const ink=g.createLinearGradient(590,61,936,139);
    ink.addColorStop(0,'#2c3031');ink.addColorStop(1,'#111414');
    g.fillStyle=ink;g.beginPath();g.roundRect(594,17,408,171,8);g.fill();
    g.fillStyle='#444b4c';g.fillRect(611,127,374,1.3);
    const options=dry?['Torrhetsgrad','Skrynkelfritt','Skonsam','Färdig om']:['Temp. °C','Varv/min','Speed','Färdig om'];
    for(let i=0;i<4;i++){
      const x=655+92*i;
      text(options[i],x,155,11,'center',false,'#d7dcdb');
      g.fillStyle='#959a9b';g.fillRect(x-5,165,10,1.8);
    }
    text('−        +',947,86,20,'center',false,'#b3baba');
    for(let i=0;i<3;i++){
      const x=655+88*i;
      g.lineWidth=1.6;g.strokeStyle='#6d7476';g.beginPath();g.moveTo(x-9,63);g.lineTo(x-7,75);
      g.lineTo(x+7,75);g.lineTo(x+9,63);g.stroke();
      g.fillStyle='#515759';g.fillRect(x-11,91,22,2);
    }
    text('▶ Ⅱ',1053,94,19,'center');
    text('Start / Paus',1053,119,11,'center');
  },1100,206);
  film.roughness=.32;
  return film;
}

const front=(g,m,x,y,z,r,h,n=36)=>{
  const o=disc(g,m,x,y,z,r,h,n);o.rotation.x=PI/2;return o;
};
function profile(g,mat,points){
  const face=turn(g,mat,0,0,0,points,64);face.rotation.x=PI/2;return face;
}

function porthole(g,dry){
  const q=group(g,0,.423,.614);
  const lip=dry?.223:.218;
  const rubber=material('seal-rubber',{color:'#424445',roughness:.673});
  // Dark recessed drum, gasket, thin stainless rim and bowed smoked glass.
  front(q,M.blackMetal,0,0,.001,lip,.006,64);
  profile(q,M.brushed,[[lip-.002,.002],[lip,.006],[lip-.001,.014],[.216,.024],[.212,.027],[.201,.029],[.196,.024]]);
  profile(q,ceramic(dry?'#eeeede':'#f8f8f6'),[[.214,.018],[.213,.034],[.212,.041],[.208,.046],[.197,.05],[.181,.05],[.175,.046],[.172,.043]]);
  profile(q,M.smoked,[[.184,.049],[.182,.051],[.177,.053],[.166,.053],[.157,.049],[.15,.038],[.147,.016]]);
  profile(q,rubber,[[.152,.018],[.149,.028],[.145,.037],[.141,.036],[.132,.026],[.126,.013]]);
  profile(q,M.steel,[[.14,.017],[.138,.022],[.125,.025],[.112,.024],[.082,.014],[0,.008]]);
  front(q,M.blackMetal,0,0,.016,.119,.005,60);
  for(let i=0;i<4;i++){
    const a=PI*(i*.5+.2);
    const paddle=box(q,M.brushed,.09*Math.cos(a),.09*Math.sin(a),.021,.052,.017,.007,.003);
    paddle.rotation.z=a;
  }
  // These perforations are behind real transparent geometry.
  for(let j=0;j<4;j++)for(let i=0;i<j*7+15;i++){
    const a=(i+.5*(j%2))*PI*2/(j*7+15),r=.033+j*.022;
    front(q,'#070a09',Math.cos(a)*r,Math.sin(a)*r,.019,.0031,.0017,7);
  }
  const lens=material('glaze-laundry-'+dry,{color:'#12181b',transparent:true,opacity:dry?.73:.64,roughness:.125,metalness:.28,depthWrite:false});
  // Use a common tint, with an extra inner dark bezel on the dryer.
  profile(q,lens,[[.152,.046],[.149,.051],[.142,.055],[.107,.06],[.074,.063],[0,.065]]);
  mirror(q,0,0,.0655,.295,.295,'laundry');
  if(dry)ring(q,M.blackMetal,0,0,.053,.155,.0068,true,56);
  ring(q,M.chrome,0,0,.051,.182,.0018,true,56);
  const notch=group(q,dry?-.197:.197,0,.051);
  ball(notch,M.brushed,0,0,-.002,.012,.06,.003,18);
  ball(notch,'#474949',0,0,-.0017,.008,.052,.0033,16);
}

export function laundryPair(g){
  for(const [x,dry] of [[.438,true],[1.058,false]]){
    const p=group(g,x,0,5.189);
    const shell=ceramic('#f6f7f4');
    box(p,M.base,0,.452,.284,.584,.86,.585,.014);
    box(p,'#c7c9c7',0,.431,.58,.58,.795,.041,.01);
    box(p,shell,0,.423,.596,.58,.786,.031,.009);
    box(p,shell,0,.863,.3,.594,.039,.638,.006);
    box(p,M.base,0,.752,.615,.579,.164,.024,.004);
    box(p,shell,0,.751,.622,.577,.157,.021,.005);
    plane(p,fascia(dry),0,.759,.6335,.567,.115);
    // Concentrically turned program knob, with a single pointer at off.
    const cx=-.065;
    front(p,M.blackMetal,cx,.759,.636,.046,.006,44);
    front(p,M.chrome,cx,.759,.651,.044,.026,48);
    front(p,M.brushed,cx,.759,.666,.042,.005,48);
    front(p,shell,cx,.759,.669,.038,.002,48);
    box(p,'#383d3f',cx,.792,.671,.0022,.011,.002,.001);
    box(p,'#a5a9a9',-.166,.76,.634,.0018,.153,.0017);
    box(p,'#727778',-.227,.702,.635,.10,.01,.004,.002);
    box(p,shell,-.227,.709,.639,.106,.011,.014,.004);
    for(const j of [-1,1])box(p,M.blackMetal,.207*j,.022,.429,.073,.035,.108,.008);
    box(p,'#a6aaac',0,.067,.612,.546,.003,.003);
    if(dry){
      box(p,M.base,0,.125,.617,.54,.087,.013,.005);
      for(let j=0;j<7;j++)box(p,'#b7babc',.164,.097+j*.0092,.624,.161,.003,.003,.001);
      box(p,shell,-.089,.125,.62,.307,.077,.012,.003);
      box(p,'#898d90',-.086,.154,.627,.114,.003,.001);
    }else{
      front(p,'#8e9494',.191,.125,.612,.052,.002);
      front(p,shell,.191,.125,.614,.05,.004);
      rod(p,M.brushed,[.179,.166,.616],[.202,.166,.616],.002);
    }
    porthole(p,dry);
    shade(p,0,.312,.696,.818,.013,.32);
  }
}
