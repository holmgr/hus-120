import {delta} from './survey.js';
import * as T from 'three';
import {M,canvas,tex,material,paint,ceramic,glow,wood,rng,picture} from './materials.js';
import {group,mesh,memo,box,block,cyl,disc,rod,ring,curve,ball,shade,turn,patch,seam,legs,V,plane,floor} from './geometry.js';
import {PI,rad,clamp,W,H,deck,shed,extHedges,parking,frontPath,walls} from './site.js';
import {plant,bouquet,votive,vase,fruit,books,slats,art,planter,rug,leaf} from './decor.js';
import {otherWindow} from './streetscape.js';
import {profile,roofRuns,roofHeight} from './profile.js';
import {grade} from './garden.js';

function facade(p,w,h,opening=[],z=0,pitched=false){
  const n=Math.round(w/.132),d=w/n;
  const tone=['#79846c','#778369','#78856c','#77826c','#7a856f'].map(c=>wood(c,true));
  const nail=memo('cladding fastener',()=>new T.CircleGeometry(.0027,6));
  const pin=material('coated nail',{color:'#536047',roughness:.543,metalness:.102});
  // A small bevel on the long edges catches light even on a painted
  // batten. The profile uses only ten triangles per length of cladding.
  const profile=[[-.0135,-.001],[-.0135,.015],[-.0106,.018],[.0106,.018],[.0135,.015],[.0135,-.001]];
  function board(i,bottom,height,m){
    const L=i*d;
    box(p,m,L+d/2,bottom+height/2,z,d+.001,height,.057);
    const piece=patch(p,wood('#6d7b64',true),5,1,(u,v)=>{
      const [x,t]=profile[Math.round(5*u)];
      return [L+x,bottom+height*v,z+.028+t];
    });
    const map=piece.geometry.attributes.uv;
    for(let k=0;k<map.count;k++){
      const v=map.getY(k),u=map.getX(k);
      map.setXY(k,v*height/1.26+(i*.613)%1,u*.084+(i*.113)%1);
    }
    for(let j=.182;j<h;j+=.649)if(j>bottom&&j<bottom+height-.061)
      mesh(p,nail,pin,L,j,z+.0465).castShadow=false;
  }
  for(let i=0;i<n;i++){
    const left=i*d,right=left+d;
    const intervals=opening.filter(o=>o[0]<right-.0001&&o[1]>left+.0001);
    const top=pitched?roofHeight(11.264-(left+right)*.5)-.012:h;
    const start=intervals.length?intervals[0][2]:top;
    const end=intervals.length?intervals[0][3]:top;
    const m=tone[(i*133+Math.floor(i*.38))%tone.length];
    if(start>0)board(i,0,start,m);
    if(end<top)board(i,end,top-end,m);
  }
  box(p,wood('#59664e'),w/2,-.004,z+.029,w,.011,.036,.001);
  if(!pitched)box(p,M.fascia,w/2,h,z+.014,w,.106,.12);
}
function light(g,x,y,z,socket=-1){
  const p=group(g,x,y,z);p.userData.socket=socket;
  box(p,M.blackMetal,0,0,.06,.113,.276,.123,.012);
  for(const s of [-1,1])ring(p,M.blackMetal,0,s*.138,.149,.071,.0039);
  cyl(p,M.blackMetal,0,0,.149,.073,.073,.272,18);
  disc(p,M.bulb,0,-.14,.149,.068,.015,18);
  disc(p,M.light,0,.139,.149,.068,.015,18);
}
function number(p,x,z,id='120'){
  const display=picture('door'+id,(g,w,h)=>{
    g.fillStyle='#484c40';g.fillRect(0,0,w,h);
    g.strokeStyle='#c2b9a2';g.lineWidth=7;g.strokeRect(4,4,w-8,h-8);
    g.fillStyle='#fffcf0';g.textAlign='center';g.textBaseline='middle';
    g.font='500 130px sans-serif';g.fillText(id,w/2,h*.536);
  },320,206);
  box(p,M.blackMetal,x,1.53,z,.354,.232,.057,.008);
  plane(p,display,x,1.53,z+.031,.333,.212);
  for(const a of [-1,1])for(const b of [-1,1]){
    disc(p,M.brushed,x+a*.15,1.53+b*.088,z+.033,.005,.004,12).rotation.x=PI/2;
    box(p,M.black,x+a*.15,1.53+b*.088,z+.035,.005,.00091,.001).rotation.z=a*b*.61;
  }
}
function canopy(p,x){
  const hood=group(p,x,2.369,.545);
  hood.rotation.x=.052;hood.scale.x=.837;
  box(hood,M.glass,0,0,0,2.018,.021,1.079);
  for(const s of [-1,1]){
    box(hood,M.brushed,0,-.013,.528*s,2.046,.036,.027,.005);
    box(hood,M.brushed,1.003*s,-.013,0,.03,.039,1.077,.005);
    box(hood,M.brushed,.774*s,-.027,0,.044,.036,1.07);
    rod(p,M.brushed,[x+.661*s,2.704,.028],[x+.661*s,2.367,.966],.009);
    disc(p,M.steel,x+.661*s,2.706,.062,.047,.05,12).rotation.x=PI/2;
    disc(p,M.steel,x+.661*s,2.338,.963,.036,.04,12);
  }
  box(p,M.brushed,x,2.394,.074,1.692,.068,.044);
}
export function shedHouse(g,socket=26){
  const x=shed.x,z=shed.z,w=shed.X-x,d=shed.Z-z;
  const p=group(g,x,-.036,z);
  const board=wood('#737f66'),edge=wood('#53614c'),h=2.28;
  // Low concrete plinth, overlapping weatherboards and a shed roof
  // draining away from the deck. The door faces along the terrace.
  block(g,M.render,x+.017,z+.026,shed.X-.026,shed.Z-.026,grade-.016,-.016);
  box(p,edge,w*.5,1.106,d*.5,w-.04,2.209,d-.037);
  for(const s of [-1,1]){
    const f=s<0?group(p,0,0,0,-90):group(p,w,0,d,90);
    for(let i=0;i<18;i++){
      const y=.072+i*.128;
      box(f,board,d/2,y,-.007,d,.122,.042).rotation.x=-.063;
    }
    const a=group(p,s<0?w:0,0,s<0?0:d,s<0?180:0);
    for(let i=0;i<18;i++){
      const y=.072+i*.128;
      box(a,board,w/2,y,-.004,w,.121,.046).rotation.x=-.068;
    }
    for(const xx of [.034,w-.034])box(a,M.fascia,xx,1.148,.029,.084,2.304,.049);
    box(a,M.fascia,w/2,h+.006,.04,w+.289,.144,.069).rotation.z=-s*.06;
  }
  const f=group(p,0,0,0,-90),cx=.832;
  for(const k of [-1,1]){
    box(f,M.fascia,cx+k*.524,1.054,.05,.083,2.123,.108,.004);
    box(f,M.fascia,d*.5+k*(d*.5-.041),1.142,.028,.081,2.291,.065);
  }
  box(f,M.fascia,cx,2.111,.055,1.144,.093,.119);
  box(f,edge,cx,1.042,.044,.988,2.073,.045);
  box(f,M.clad,cx,1.045,.073,.948,2.044,.034,.005);
  box(f,M.brushed,cx,2.166,.119,1.226,.027,.192).rotation.x=.081;
  box(f,M.brushed,cx,.012,.097,1.047,.048,.161,.006);
  disc(f,M.steel,cx+.383,.981,.105,.032,.048,16).rotation.x=PI/2;
  box(f,M.chrome,cx+.333,.986,.138,.139,.021,.027,.007);
  for(const yy of [.27,1.025,1.879])disc(f,M.brushed,cx-.477,yy,.092,.01,.101,10);
  light(f,1.73,1.786,.043,socket);
  const cover=group(p,w/2,2.329,d/2);
  cover.rotation.z=-.06;
  box(cover,M.roof,0,.015,0,w+.348,.084,d+.317);
  for(const s of [-1,1]){
    box(cover,M.brushed,0,-.006,s*(d/2+.152),w+.354,.117,.027);
    box(cover,M.brushed,s*(w/2+.17),-.006,0,.027,.117,d+.318);
  }
  for(let i=0;i<7;i++)box(cover,edge,0,-.078,(i-3)*d/6,w+.306,.098,.053);
}
function neighbour(g){
  const p=group(g,-.16,0,0);
  block(p,M.clad,-8.589,-.334,0,11.232,grade,2.831);
  for(const front of [true,false]){
    const f=front?group(p,-8.56,0,11.232):group(p,0,0,-.338,180);
    facade(f,8.574,front?2.945:3.638);
    const spans=front?[[1.58,1.6],[7.32,1.2]]:[[3.07,1.2],[5.49,1.6]];
    for(const [x,w] of spans){
      box(f,M.fascia,x,1.352,.065,w+.20,1.726,.139);
      otherWindow(f,x,1.358,.14,w,1.533,front?(x>4?1:0):x<4?3:2,true);
    }
    const x=front?5.436:7.08;
    box(f,M.fascia,x,1.093,.098,1.139,2.259,.118);
    box(f,M.trim,x,1.039,.176,.96,2.113,.069);
    const pane=material('garden room glass',{map:M.exteriorGlass.map,color:'#7e8784',roughness:.143,metalness:.157});
    pane.userData.custom='quietGlass';
    box(f,pane,x,front?1.326:1.168,.216,front?.088:.793,front?1.142:1.667,.022);
    for(const dir of [-1,1])box(f,'#858984',x+dir*.484,1.057,.211,.009,2.073,.022);
    box(f,M.steel,x+.389,1.022,.24,.039,.249,.041);
    rod(f,M.brushed,[x+.278,1.06,.298],[x+.386,1.06,.298],.011,.011,7);
    rod(f,M.brushed,[x+.386,1.06,.298],[x+.386,1.06,.237],.011,.011,7);
    light(f,x-.792,1.69,.062);
    if(front){
      number(f,x-.78,.163,'119');canopy(f,x);
      box(f,M.render,x,-.119,.454,1.685,.205,.655,.011);
      box(f,M.render,x,-.155,.923,1.695,.128,.302,.008);
      box(f,'#826444',x,-.011,.468,.868,.016,.449);
      // A low timber bench marks the second entrance at street scale.
      const bench=group(f,3.911,grade+.036,.497);
      for(const s of [-1,1])for(const d of [-1,1])box(bench,M.screen,s*.493,.213,d*.17,.054,.43,.056,.005);
      for(let j=0;j<4;j++)box(bench,M.screen,0,.443,(j-1.5)*.117,1.197,.042,.105,.004);
      for(let j=0;j<11;j++)box(bench,M.fascia,(j-5)*.105,1.014,-.354,.053,2.021,.067);
      plant(bench,.872,.005,.014,.913,'terra','palm',88);
    }
  }
  block(p,M.render,-4.01,11.225,-2.26,17.21,grade-.03,grade+.034);
  block(p,M.render,-7.26,11.225,-4.01,12.14,grade-.03,grade+.034);
  block(p,M.asphalt,-7.26,12.14,-4.01,17.21,grade-.006,grade+.009);
  block(p,M.screen,-9.957,-3.322,.062,-.344,grade,-.096);
  for(let i=0;i<24;i++)box(p,wood(i%3?'#c5b39a':'#c3af93',false,'deck'),-4.977,-.071,-3.258+i*.124,9.914,.051,.119);
  const seat=group(p,-3.49,-.045,-1.876);
  for(const s of [-1,1]){
    const chair=group(seat,s*.986,0,0,-s*90);
    for(const t of [-1,1]){
      rod(chair,M.blackMetal,[t*.214,0,.262],[t*.214,.708,-.253],.018,.018,6);
      rod(chair,M.blackMetal,[t*.214,0,-.214],[t*.214,.431,.235],.018,.018,6);
      rod(chair,M.blackMetal,[t*.214,.364,-.179],[t*.214,.945,-.357],.018,.018,6);
    }
    for(let i=0;i<6;i++)box(chair,M.screen,0,.459,(i-2.5)*.077,.466,.024,.069);
    for(let i=0;i<5;i++)box(chair,M.screen,0,.602+i*.076,-.251-i*.022,.477,.069,.023).rotation.x=-.285;
    shade(chair,0,0,.841,.842,.003,.43);
  }
  disc(seat,M.screen,0,.735,0,.423,.034,28);
  disc(seat,M.blackMetal,0,.368,0,.034,.734,12);
  disc(seat,M.blackMetal,0,.022,0,.245,.033,16);
  plant(seat,0,.752,0,.248,'pale','palm',29);
  // Match the narrow half of the 3.72 m shared store. The second half
  // is built with the other neighbouring structures.
  const share=1.86/(shed.X-shed.x),store=group(g,-10.32+share*shed.x,0,-2.90,180);
  store.scale.x=share;shedHouse(store,-1);
  facade(group(g,-8.765,0,11.264,90),11.61,profile.wallTop,[],0,true);
}
function roof(g){
  const zinc=material('patinated zinc',{color:'#969a9c',roughness:.43,metalness:.71});
  const flashing=material('flashing',{color:'#a9abae',roughness:.35,metalness:.64});
  const {ridge,top,left,right}=profile,w=right-left,mid=(right+left)*.5;
  const r=rng(439);
  const felt=['#434245','#414044','#454448','#414043'].map((color,j)=>
    material('roof felt '+j,{color,map:M.roof.map,roughness:.889,bumpMap:M.roof.map,bumpScale:.0018},[1.23,.83]));
  // The roof is bituminous felt. Model the lap and a slight roll at the
  // seam, to keep a low profile even at grazing angles along the verge.
  for(const {eave,sign,span,tilt,depth,height} of roofRuns){
    const base=group(g,mid,(top+height)*.5,ridge+sign*span*.5);
    base.rotation.x=tilt;
    box(base,M.fascia,0,-.045,0,w,.114,depth+.045);
    const count=Math.ceil(w/.963),width=w/count;
    for(let i=0;i<count;i++){
      const x=-w/2+(i+.5)*width;
      const strip=box(base,felt[Math.floor(r()*felt.length)],x,.017,0,width+.0001,.022,depth+.026);
      strip.userData.grainOffset={x:r(),y:r()};
      if(i)box(base,'#39393e',x-width*.5,.029,0,.027,.006,depth+.025);
    }
    for(const dir of [-1,1]){
      const x=dir*(w/2-.022);
      box(base,M.fascia,x,-.056,0,.105,.208,depth+.059);
      box(base,zinc,x+dir*.053,.012,0,.028,.095,depth+.071);
      box(base,flashing,x,.065,0,.143,.018,depth+.073);
      for(let j=0;j<depth;j+=1.69){
        box(base,zinc,x,.075,j-depth*.5+.054,.145,.007,.025);
        disc(base,M.steel,x,.078,j-depth*.5+.096,.009,.006,9);
      }
    }
    const edge=sign*depth*.5;
    box(base,M.fascia,0,-.063,edge,w,.157,.088);
    box(base,flashing,0,-.009,edge+sign*.043,w,.063,.022);
    // Exposed rafter tails, rolled gutter lip and downpipe straps.
    for(let i=0;i<=30;i++)box(base,M.fascia,-w/2+.102+i*(w-.204)/30,-.134,edge-sign*.319,.056,.113,.591);
    const gutter=eave+.119*sign;
    rod(g,zinc,[left,height-.073,gutter],[right,height-.073,gutter],.066,.066,14);
    rod(g,flashing,[left,height-.042,gutter+sign*.062],[right,height-.042,gutter+sign*.062],.008);
    for(let i=0;i<=28;i++){
      const x=left+.153+i*(w-.306)/28;
      box(g,zinc,x,height-.074,gutter,.028,.146,.155,.012);
    }
    for(const x of [-8.59,-.267,-.048,8.55]){
      const endZ=sign===1?11.354:-.461;
      curve(g,zinc,[[x,height-.079,gutter],[x,height-.22,gutter],[x,height-.312,gutter-sign*.084],
        [x,height-.571,endZ],[x,height-.709,endZ],[x,.21,endZ],[x,.053,endZ],[x,-.032,endZ+.115*sign]],.049,36,14);
      for(const h of [.428,1.947,height-.688]){
        disc(g,zinc,x,h,endZ,.053,.041,20);
        box(g,M.steel,x,h,endZ-sign*.054,.037,.019,.101);
      }
      disc(g,zinc,x,height-.152,gutter,.068,.073,20);
    }
    // Perforated snow guards stand above both long eaves.
    const rail=group(base,0,.042,edge-sign*.465);
    for(let j=0;j<2;j++){
      const x=j===0?-w*.25:w*.25;
      for(const y of [.022,.154])rod(rail,M.blackMetal,[x-w/4+.356,y,0],[x+w/4-.356,y,0],.0095);
      for(let i=0;i<11;i++){
        const xx=x-w*.25+.39+(w*.5-.78)*i/10;
        box(rail,zinc,xx,.073,.018,.036,.178,.061);
        box(rail,zinc,xx,.006,0,.051,.016,.278);
        rod(rail,zinc,[xx,.142,.006],[xx,.01,sign*.134],.016);
      }
      for(let i=0;i<162;i++)box(rail,M.blackMetal,x-w*.25+.364+(w*.5-.728)*i/161,.088,-.003,.009,.132,.011);
    }
  }
  rod(g,M.roof,[left,top+.018,ridge],[right,top+.018,ridge],.057,.069,14);
  for(const [x,z] of [[3.14,4.908],[4.67,1.83],[8.014,1.995],[-3.264,4.908],[-5.132,1.83],[-8.026,1.995]]){
    const h=roofHeight(z),p=group(g,x,h,z);
    box(p,M.roof,0,.034,0,.534,.048,.571).rotation.x=(z<ridge?-1:1)*Math.atan(profile.slope);
    box(p,M.roof,0,.152,0,.328,.473,.353);
    box(p,zinc,0,.372,0,.334,.116,.363);
    box(p,M.blackMetal,0,.445,0,.355,.043,.384);
    box(p,flashing,0,.478,0,.427,.036,.451,.004);
  }
}
export function outer(g,c){
  const frontHalf=delta(c,'frontDoor')/2,terraceHalf=delta(c,'terraceDoor')/2;
  const front=group(g,-.164,0,11.262);
  facade(front,8.801,2.945,[[.707,1.911,.594,2.139],[2.726-frontHalf,3.713+frontHalf,0,2.168],[6.425,8.025,.594,2.139]]);
  light(front,4.06,1.926,.03,23);number(front,4.06,.104);canopy(front,3.218);
  for(let i=0;i<18;i++)box(front,M.fascia,4.222+i*.095,1.06,.107,.041,2.189,.109,.002);
  for(const y of [.167,1.025,2.041])box(front,M.fascia,5.036,y,.061,1.644,.068,.045);
  box(front,'#553b25',5.036,.022,.171,1.436,.382,.275,.008);
  for(let i=0;i<4;i++){
    const grain=wood(['#bd9972','#c6a37b','#bc956a','#c9a677'][i]);
    const board=box(front,grain,5.036,-.108+i*.095,.169,1.467,.088,.294,.004);
    board.userData.grainOffset={x:.477*i,y:.186*i};
    for(const s of [-1,1])for(const sign of [-1,1])disc(front,M.brushed,5.036+s*.677,-.108+i*.095+sign*.025,.317,.0031,.0024,8).rotation.x=PI/2;
  }
  for(const a of [-1,1])box(front,M.screen,5.036+.717*a,.224,.17,.033,.018,.305,.002);
  for(const z of [.041,.301])box(front,M.screen,5.036,.22,z,1.465,.024,.035,.002);
  shade(front,5.036,.243,1.94,.595,-.17,.43);
  box(front,'#514337',5.036,.222,.179,1.381,.017,.24);
  for(const x of [1.311,5.057,7.218]){
    box(front,'#4e5850',x,2.405,.063,.151,.157,.041,.007);
    box(front,'#2d342e',x,2.406,.084,.124,.117,.006,.003);
    for(let i=0;i<6;i++)box(front,M.fascia,x,2.364+i*.018,.094,.127,.006,.022,.001).rotation.x=.4;
  }
  for(const s of [-1,1]){
    const x=5.035+.557*s;
    for(let i=0;i<3;i++)box(front,M.screen,x+(i-1)*.059,.028,.329,.038,.397,.036,.003);
    box(front,M.screen,x,.238,.243,.169,.022,.209,.003);
  }
  const east=group(g,8.63,0,-.355,180);
  facade(east,8.789,3.638,[[1.039-terraceHalf,2.038+terraceHalf,0,2.15],[2.318,3.918,.595,2.135],[4.917,6.115,.594,2.146]]);
  light(east,.742,1.876,.047,24);light(east,6.367,1.866,.035,25);
  const side=group(g,8.65,0,11.264,90);
  facade(side,11.61,profile.wallTop,[[4.508,5.913,.596,2.137]],0,true);
  // Vent grilles above the rear openings, weather covers, outdoor tap
  // and a flush service box on the gable.
  for(const x of [3.101,8.372]){
    box(east,M.fascia,x,2.355,.067,.185,.179,.048,.009);
    box(east,'#272c28',x,2.355,.093,.149,.143,.009);
    for(let i=0;i<7;i++)box(east,M.fascia,x,2.298+i*.019,.104,.143,.007,.023).rotation.x=.42;
  }
  for(const [obj,x,y] of [[east,.836,1.477],[east,4.446,1.46],[front,8.294,1.312]]){
    box(obj,'#dbdcd0',x,y,.081,.116,.084,.085,.01);
    box(obj,M.trim,x,y+.015,.123,.119,.078,.016,.005).rotation.x=.14;
  }
  const tap=group(east,4.499,.601,.102);
  box(tap,M.brushed,0,0,-.018,.062,.116,.025,.005);
  curve(tap,M.brushed,[[0,0,-.035],[0,0,.053],[0,-.018,.071],[0,-.056,.073]],.012,8,7);
  rod(tap,M.steel,[0,.005,.033],[0,.044,.033],.009);
  rod(tap,M.brushed,[-.035,.045,.033],[.035,.045,.033],.007);
  box(side,M.fascia,.623,.639,.081,.536,1.006,.057,.006);
  box(side,'#515c52',.623,.639,.114,.509,.987,.023);
  box(side,M.fascia,.623,.639,.13,.495,.975,.02,.004);
  disc(side,M.steel,.811,.632,.151,.021,.022,10).rotation.x=PI/2;
  neighbour(g);shedHouse(g);roof(g);
}
export function trellis(g){
  const r=rng(278);
  const tints=['#748d45','#4b683b','#527b44','#59723d','#84974d','#6a8742'];
  for(let j=0;j<6;j++){
    const start=4.303+j*.226,height=1.09+.9*r();
    const at=v=>[start+Math.cos(16*v+j)*.054+(.519-r0)*v*.203,
      .213+v*(height-.203),11.47+.042*Math.sin(13*v+3*j)+.032*v];
    const r0=r();
    curve(g,'#625235',Array.from({length:15},(_,j)=>at(j/14)),.0067,26,6);
    for(let i=0;i<38;i++){
      const v=.03+i/40;
      const [x,y,z]=at(v),s=i%2?1:-1;
      const xx=x+s*(.031+r()*.051),yy=y+.072*(r()-.4),zz=z+.091*r();
      rod(g,'#546134',[x,y,z],[xx,yy,zz],.0025,.0017,5);
      const ix=~~(r()*6),a=s>0?-r()*1.34:PI+r()*1.34;
      leaf(g,xx,yy,zz,.078+r()*.122,a,.73*r()-.29,ix,true,tints[ix]);
      if(i%3===0)leaf(g,xx,yy,zz,.063+r()*.082,a+.84,.42+r()*.593,(ix+1)%6,true,tints[(ix+1)%6]);
    }
  }
}
