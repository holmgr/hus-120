import {planFor} from './survey.js';
import {W,D,rect,mid,windows,glazing,extHedges,southHedge,visibleHedge,sidePath,parcel,rooms,roomRects,deck,superb,shed,translate,PI} from './site.js';
import {canopyPlan,plantingAt,deckPalettes} from './outdoors.js';
import {rideSpace,cyclingRoom,smallRoom} from './ride-room.js';
import {rideFit,color,soft,kindName,furnishings,changeOption,catalog,makePiece} from './design.js';

import {sleepers,isSleeper,openDepth,extended,madeUp,pullRect} from './sweef.js';

// Screen north is up. The public road is on the left, the east terrace on the right.
const r=(x,z,w,h,fill='#fff',corner=0,attr='')=>'<rect x="'+x+'" y="'+z+'" width="'+w+'" height="'+h+'" rx="'+corner+'" fill="'+fill+'" '+attr+'/>';
const rectOf=(b,...a)=>r(b.x,b.z,b.X-b.x,b.Z-b.z,...a);
const line=(x,y,X,Y,attr='')=>'<path d="M'+x+' '+y+' L'+X+' '+Y+'" fill="none" '+attr+'/>';
const oval=(x,y,w,h,fill,attr='')=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+fill+'" '+attr+'/>';
const circle=(x,y,rr,c,attr='')=>oval(x,y,rr,rr,c,attr);
const group=(t,body,attrs='')=>'<g transform="'+t+'" '+attrs+'>'+body+'</g>';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const rotation=p=>'translate('+p.x+' '+p.z+') rotate('+(-p.a)+')';
export const rightWay=(s,flip=false)=>group('rotate('+(flip?0:90)+')',s);
export function dimensions(b,vertical=false,padding=0) {
  return [vertical?b.x-padding:-b.Z-padding,vertical?b.z-padding:b.x-padding,(vertical?b.X-b.x:b.Z-b.z)+padding*2,(vertical?b.Z-b.z:b.X-b.x)+padding*2];
}
export {houseBox} from './site.js';
export const lotBox=rect(-.21,-5.86,11.91,17.26);
export function symbol(p,c,thumb=false){
  const w=p.w,d=p.d,k=p.k;
  const x=-w/2,z=-d/2;
  const wood=thumb?'#d8c6a9':'#d6b895',white='#fffcf6',dark=thumb?'#51685c':'#56554e',sage='#8da081',green='#699374';
  const rounded=(w,d,f,cr=.045)=>r(-w/2,-d/2,w,d,f,cr);
  const stripes=(n,h,depth,tint)=>repeat(n,i=>line(x+.02+(w-.04)*(i+.5)/n,h,x+.02+(w-.04)*(i+.5)/n,h+depth,'stroke="'+tint+'"'));
  const seat=(x,z,a=0)=>group('translate('+x+' '+z+') rotate('+a+')',r(-.192,-.177,.384,.35,white,.117)+line(-.14,-.132,.14,-.132,'stroke-width=".052"'));
  let v='';
  if(isSleeper(p)){
    const m=sleepers[k],a=m.arm,inner=w-2*a;
    const fill=thumb?'#b4cab9':color(c,p.r==='guest'?'guestLinen':'upholstery');
    const count=m.whole?1:2,span=inner/count;
    v+=rounded(w,d,fill,.055);
    for(const sign of [-1,1]){
      const arm=r((w-a)*sign/2-a/2,z,a,d,m.whole&&sign===-1?'#775842':white,.032,'fill-opacity=".46"');
      v+=arm;
    }
    for(let i=0;i<count;i++){
      const left=x+a+span*i,opened=extended(p,i),len=opened?m.open:d;
      v+=r(left,z+.045,span,len-.045,fill,.047,'stroke-opacity=".82"');
      if(opened)v+=line(left+.025,z+.648,left+span-.025,z+.648,'stroke-opacity=".74"');
    }
    if(!madeUp(p)){
      for(let i=0;i<2;i++){
        const side=x+a+inner*i/2;
        v+=r(side+.023,z+.05,inner/2-.046,.225,white,.056,'fill-opacity=".54"');
        v+=r(side+(i?.26:.06),z+.22,.47,.165,white,.054,'fill-opacity=".69"');
      }
    }else{
      const cover=thumb?'#c6d5cc':color(c,p.r==='guest'?'guestLinen':'accents');
      v+=r(x+a+.026,z+.077,inner-.052,m.open-.111,white,.066);
      for(let i=0;i<2;i++)v+=r(x+a+.076,z+.157+i*(m.open-.18)/2,.405,(m.open-.26)/2,white,.071);
      v+=r(x+a+.552,z+.051,inner-.553,m.open-.052,cover,.065,'fill-opacity=".75"');
      v+=line(x+a+.672,z+.066,x+a+.672,z+m.open-.023);
    }
  }else if(k==='sofa'||k==='chair'||k==='deckchair'||k==='decksofa'){
    const n=w>2?3:w>1?2:1,dx=(w-.20)/n;
    const fill=thumb?'#b4cab9':k.startsWith('deck')?color(c,'deckCloth'):color(c,'upholstery');
    v+=rounded(w,d,fill,.081);
    for(let i=0;i<n;i++){
      const extra=(i===0&&p.ch<0)||(i===n-1&&p.ch>0)?d*.675:0;
      v+=r(x+.109+dx*i,z+.157,dx-.013,d-.171+extra,fill,.06,'stroke-opacity=".8"');
      v+=r(x+.113+dx*i,z+.044,dx-.021,.195,white,.05,'fill-opacity=".54"');
    }
    for(const s of [-1,1])v+=r((w/2-.09)*s-.06,z+.128,.12,d-.179,white,.05,'fill-opacity=".42"');
  }else if(k==='sinnerlig'){
    for(let i=0;i<3;i++)v+=group('rotate('+(i*120-14)+')',line(0,0,0,.248)+circle(0,.248,.021,dark));
    v+=circle(0,0,.135,'#e3bf82')+circle(0,0,.091,'#f1d395')+circle(0,0,.057,'#fdf1d2');
    v+=line(-.037,0,.037,0);
  }else if(k==='stringshelf'){
    v+=rounded(w,d,thumb?wood:color(c,'shelfFinish'),.01);
    const n=w>1?2:1;
    for(let j=0;j<=n;j++)v+=r((j/n-.5)*(w-.022)-.012,z,.024,d,dark,.009);
    for(let j=0;j<n;j++){
      const left=x+j*w/n;
      v+=circle(left+.17,0,.091,sage)+circle(left+.394,.024,.073,white);
    }
  }else if(k==='ride'){
    v+=r(-.301,-.637,.602,.062,dark,.019)+r(-.301,-.226,.602,.061,dark,.019);
    v+=r(-.092,-.634,.184,.456,'#424641',.061);
    v+=r(-.046,-.37,.092,1.033,white,.03);
    v+=r(-.184,-.065,.366,.139,dark,.023)+circle(0,.014,.056,'#dd7337');
    v+=oval(0,-.191,.078,.131,dark)+r(-.216,.384,.432,.049,dark,.023);
    for(const s of [-1,1])v+=r(s*.184-.025,.363,.05,.204,dark,.021);
    if(c.ridePad)v+=r(-.124,.512,.248,.093,'#8dc1bc',.009);
  }else if(k==='aeroad'||k==='bikeRack'){
    const up=k==='bikeRack';
    v+=r(-.154,z+.036,.308,up?.774:.497,'#d0cdc1',.043);
    if(!up)v+=r(-.019,z,.038,.685,dark,.019)+r(-.019,-z-.685,.038,.685,dark,.019);
    v+=r(-.032,up?-.499:-.49,.064,up?.934:.97,dark,.013)+r(-.147,-.093,.294,.033,dark,.013);
    v+=oval(0,up?.41:-.291,.073,up?.057:.124,dark);
    const y=up?.25:.407;
    v+=r(-.2,y,.4,.037,dark,.019);
    for(const s of [-1,1])v+=r(s*.186-.02,y-.012,.04,.172,dark,.023);
  }else if(k==='turboFan'){
    v+=rounded(w,d,'#d7d4ca',.05)+r(x+.014,-.057,w-.028,.104,dark,.025);
    for(let i=0;i<7;i++)v+=line(x+.045+i*.046,-.047,x+.045+i*.046,.036,'stroke="#a6a896"');
  }else if(k==='media'){
    v+=rounded(w,d,wood)+r(x+w*.11,z+.078,w*.78,.064,dark,.018);
  }else if(k==='table'||k==='floorlamp'||k==='pouf'){
    v+=oval(0,0,w/2,d/2,k==='floorlamp'?white:wood);
    if(k==='table')v+=circle(w*.22,0,.079,white);
  }else if(k==='rug'){
    const tone=p.id==='loungeMat'?color(c,'rug'):p.id==='hallMat'?color(c,'runner'):'#cdc2ab';
    v+=r(x,z,w,d,thumb?'#e7e5d9':tone,.035,'opacity=".58" stroke="#847363" stroke-dasharray=".05 .04"');
    v+=r(x+.064,z+.065,Math.max(w-.128,.02),Math.max(d-.13,.02),'none',.02,'stroke-opacity=".2"');
  }else if(k==='bed'||k==='single'){
    v+=rounded(w,d,'#dcd5c7',.043)+r(x+.046,z+.105,w-.092,d-.149,white,.056);
    v+=r(x+.066,z+d*.33,w-.132,d*.641,thumb?'#b6cbbd':p.guest||k==='single'?color(c,'guestLinen'):color(c,'bedlinen'),.045,'fill-opacity=".63"');
    v+=line(x+.051,z+d*.42,-x-.051,z+d*.42);
    for(const s of [-1,1])v+=r(w*s*.231-w*.202,z+d*.112,w*.403,d*.201,white,.046);
  }else if(k==='round'||k==='bistro'){
    const n=k==='round'?4:2;
    for(let i=0;i<n;i++){
      const a=i*PI*2/n+(n===4?PI/4:PI/2);v+=seat(Math.sin(a)*w*.36,Math.cos(a)*d*.36,180-a*180/PI);
    }
    v+=oval(0,0,w*(n===4?.297:.204),d*(n===4?.297:.426),wood)+circle(0,0,.088,sage);
  }else if(['long','alfresco','banquette'].includes(k)){
    const n=k==='banquette'||p.sku==='palDining'?2:w>2.65?4:3;
    for(const sign of [-1,1]){
      if(sign===-1&&k==='banquette'){v+=r(x,z,w,d*.245,'#b3c2b9',.039);continue}
      for(let j=0;j<n;j++)v+=seat((j-(n-1)/2)*(w/n)*.95,d*.344*sign,sign===1?180:0);
    }
    v+=rounded(w,p.sku==='palDining'?.9:d*.469,wood)+circle(0,0,.103,sage);
  }else if(k==='lounger'){
    const cover=thumb?'#b4cab9':color(c,'deckCloth');
    v+=rounded(w,d,wood);
    v+=r(x+.031,z+d*.388,w-.062,d*.584,cover,.036);
    const len=d*[.36,.31,.198][c.sunrest];
    v+=r(x+.03,z+d*.38-len,w-.06,len,cover,.039);
    v+=r(x+w*.16,z+d*.38-len+.046,w*.68,len*.29,'#efe6d6',.024);
  }else if(k==='trolley'){
    v+=rounded(w,d,dark)+rounded(w-.113,d-.052,wood)+circle(-w*.187,0,w*.142,'#eee4d3')+circle(w*.23,-.038,w*.096,sage);
  }else if(k==='plant'||k==='pot'){
    v+=circle(0,0,w/2,'#cedab8');
    for(let j=0;j<7;j++)v+=group('rotate('+j*51+')',oval(w*.19,0,w*.293,d*.134,j%2?sage:green,'stroke="none"'));
  }else if(k==='pair'||k==='desk'){
    const n=k==='pair'?2:1;
    v+=r(x,z,w,d*.573,thumb?'#b4cab9':wood,.034);
    for(let j=0;j<n;j++){
      const x=(j-(n-1)/2)*w/n;
      v+=r(x-.271,z+.149,.542,.097,dark,.018)+r(x-.156,z+.36,.312,.11,white,.014);
      v+=seat(x,d/2-.218,180);
    }
  }else if(k==='veg'||k==='planter'){
    v+=rounded(w,d,wood)+rounded(w-.08,d-.08,sage)+repeat(5,i=>oval(x+w*(i+.54)/5,0,w/11,d*.333,green,'stroke="none"'));
  }else{
    v+=rounded(w,d,wood);
    if(k==='bookcase'||k==='sideboard')v+=line(x+.045,z+.08,-x-.045,z+.08);
    if(k==='bench'||k==='decktable')v+=stripes(7,z+.04,d-.08,'#b89c7c');
  }
  return v;
}
function wallDetail(o,mini){
  let s='';
  const {x,z,X,Z,kind}=o,w=X-x,d=Z-z;
  if(kind==='shower')s+=rectOf(o,'#dce8e7')+line(x,z,X,Z)+line(X,z,x,Z)+circle((x+X)/2,Z-.144,.057,'#859496');
  if(kind==='basin')s+=rectOf(o,'#ece8df')+r(x+.059,z+.055,w-.118,d-.11,'white',.055)+circle(x+w*.5,z+d*.5,.014,'#707e7c');
  if(kind==='toilet'){
    const a=group('translate('+(x+w/2)+' '+(z+d/2)+') rotate(180)',r(-w/2,-d/2,w,.148,'#fbfcfa',.043)+oval(0,.061,.161,.206,'#fffcfa')+oval(0,.061,.123,.155,'#e7e8e2'));
    s+=a;
  }
  if(['wardrobe','shelf','rack','pump'].includes(kind)){
    s+=rectOf(o,'#e4e1d9');
    if(kind==='wardrobe'){
      s+=line(x+.064,z,x+.064,Z);
      for(let j=1;j<4;j++)s+=line(x,z+d*j/4,X,z+d*j/4);
    }
  }
  if(kind==='laundry'){
    s+=rectOf(o,'#eeeae0');
    for(let i=0;i<2;i++)s+=r(x+.144+i*.63,z+.077,.555,.556,white,.046)+circle(x+.423+i*.63,z+.348,.197,'#d5e0dc');
  }
  if(kind==='kitchen'){
    s+=rectOf(o,'#8e9b86');
    s+=r(x+.117,z+.712,.389,.685,'#dfe5e2',.045)+line(x+.117,z+.998,x+.51,z+.998);
    s+=r(x+.057,z+2.271,.49,.59,'#464943',.021);
    for(const j of [1,-1])for(const i of [1,-1])s+=circle(x+.31+j*.122,z+2.572+i*.128,.083,'none','stroke="#bbbdba"');
    for(let j=0;j<2;j++)s+=r(x,z+3.335+j*.611,.594,.606,'#c7cecb');
  }
  return s;
}
const white='#fbfaf6';
function hingePath(o){
  const {x,z,X,Z,horiz,hinge,swing,width}=o;
  const cx=horiz?(hinge===1?x:X):(swing===1?X:x),cz=horiz?(swing===1?Z:z):(hinge===1?z:Z);
  const tx=cx+(horiz?0:swing*width),tz=cz+(horiz?swing*width:0);
  const sx=cx+(horiz?hinge*width:0),sz=cz+(!horiz?hinge*width:0);
  return line(cx,cz,tx,tz,'stroke="#867f72" stroke-width=".023"')+'<path d="M'+sx+' '+sz+' A'+width+' '+width+' 0 0 '+(hinge*swing*(horiz?1:-1)>0?1:0)+' '+tx+' '+tz+'" stroke="#b6aea2" stroke-width=".016" fill="none"/>';
}
function parkedEstate(direction){
  const {x,z,width:w,length:d,mirrorWidth,mirrorZ}=superb;
  const dark='#52616a',white='#fcfcf8';
  let s=r(-w/2,-d/2,w,d,white,.254,'stroke="#7a8486" stroke-width=".029"');
  s+='<path d="M-.813 -1.99 L-.695 -2.278 Q0 -2.376 .695 -2.278 L.813 -1.99 L.832 1.098 Q0 1.281 -.832 1.098Z" fill="'+dark+'"/>';
  s+='<path d="M-.682 .38 Q0 .51 .682 .38 L.664 -1.92 Q0 -2.081 -.664 -1.92Z" fill="'+white+'"/>';
  for(const k of [-1,1]){
    s+=r(.939*k-.106,mirrorZ-.068,.212,.136,white,.061,'stroke="#818a8c" stroke-width=".02"');
    s+=line(k*.615,-1.69,k*.615,.258,'stroke="#a6b0b4" stroke-width=".036"');
    for(const zz of [-1.25,-.2])s+=line(k*.665,zz,k*.86,zz,'stroke="#323a40" stroke-width=".073"');
    s+=line(k*.728,1.128,k*.423,2.214,'stroke="#d2d7d9" stroke-width=".025"');
    s+=line(k*.408,-2.36,k*.806,-2.313,'stroke="#b3453c" stroke-width=".072"');
    s+=line(k*.444,2.297,k*.819,2.153,'stroke="#a1b4bb" stroke-width=".076"');
  }
  s+=r(-.427,2.311,.854,.109,dark,.061);
  return group(`translate(${x} ${z}) rotate(${direction===2?180:0})`,s);
}
function plotOutline(c,mini){
  const {parking,apron,frontPath}=planFor(c);
  const shape=(pts,fill)=>'<polygon points="'+pts.map(a=>a.join(',')).join(' ')+'" fill="'+fill+'"/>';
  let s=shape([[11.86,11.47],[11.86,17.21],[7.82,17.21]],'#d6d6cf')+shape(parcel,'#e3e9d8');
  s+=rectOf(apron,'#d6d1c6');
  s+=rectOf(parking,'#c5c6bf')+rectOf(frontPath,'#d6d1c6');
  const shade=canopyPlan(c),stage=plantingAt(c);
  s+=rectOf(deck,c.deckFinish?deckPalettes[c.deckFinish][1]:'#e5cbaa');
  if(!mini)for(let i=1;i<24;i++)s+=line(deck.x,deck.z+2.996*i/24,deck.X,deck.z+2.996*i/24,'stroke="#ac8a65" stroke-width=".009"');
  if(shade){
    const fill=c.pergola===1?'#8f623b':'#475152';
    const lineStyle='stroke="'+fill+'" stroke-width=".038" stroke-dasharray=".101 .061"';
    s+=rectOf(shade,'none',.007,lineStyle);
    if(!mini)for(let k=0;k<17;k++){
      const z=shade.z+(k+.5)*(shade.Z-shade.z)/17;
      s+=line(shade.x,z,shade.X,z,'stroke="'+fill+'" stroke-width="'+[.018,.066,.132][c.louvres]+'" opacity=".22"');
    }
    for(const post of shade.posts)s+=rectOf(post,fill,.007,'stroke="white" stroke-width=".015"');
  }
  s+=rectOf(shed,'#afb4a7')+rectOf({x:-.071,z:-3.35,X:.023,Z:-.333},'#846c50');
  for(const a of extHedges)if(visibleHedge(a,c))s+=rectOf(a,c.maturity===0?'#aabf91':c.maturity===2?'#627f52':'#899f75',.072);
  if(c.southHedge!==2)s+=shape(southHedge,c.southHedge===1||c.maturity===0?'#aabf91':c.maturity===2?'#627f52':'#839b6a');
  if(c.sideBed)s+=repeat(21,i=>circle(10.777,1.202+i*.468,.299,c.sideBed===2?'#b4b668':i%3?'#8aa171':'#c6a9b5'));
  if(c.growth===0)s+=repeat(17,i=>circle(3.13+.34*i,-5.018,.306*stage.spread,i%3?'#8aa171':'#a7b57b'));
  if(c.path)s+=sidePath.map(([x,z])=>r(x-.26,z-.21,.52,.42,'#c7c6ba',.042)).join('');
  if(c.tree)s+=circle(1.48,-4.693,.883*stage.tree,'#99ac87')+circle(1.536,-4.6,.53*stage.tree,'#91a480');
  if(c.park)s+=parkedEstate(c.park);
  return s;
}
export function linework(d,opt={}){
  const {mini=false,selected=null,highlight=null,vertical=false,labels=false,editable=false,plot=false}=opt;
  const c=d.cfg;
  const {fixed,walls,doors,roomRects}=planFor(c);
  let plan=plotOutline(c,mini)+r(0,0,W,D,mini?'#fbf8ef':'#f6efe3');
  for(const b of [roomRects.wc,roomRects.bath,rect(roomRects.study.X+.097,8.61,4.495,10.901)])plan+=rectOf(b,'#e0e5e3');
  if(highlight&&roomRects[highlight])plan+=rectOf(roomRects[highlight],'#72b89d',.01,'opacity=".31"');
  plan+='<g stroke="#989d92" stroke-width="'+(mini?.035:.017)+'">'+fixed.map(o=>wallDetail(o,mini)).join('')+'</g>';
  for(const w of walls)plan+=rectOf(w,mini?'#666d63':'#5e635c',0,mini?'stroke="#666d63" stroke-width=".038"':'');
  for(const w of glazing){
    const a=mid(w);
    plan+=rectOf(w,'#f8fdfb',0,'stroke="#68847d" stroke-width=".021"');
    plan+=w.X-w.x>.4?line(w.x,a.z,w.X,a.z,'stroke="#8aa59d" stroke-width=".035"'):line(a.x,w.z,a.x,w.Z,'stroke="#8aa59d" stroke-width=".035"');
  }
  if(!mini)plan+=doors.map(hingePath).join('');
  const coords={living:[6.26,6.566],kitchen:[6.3,3.54],bed:[2.57,1.74],study:[1.525,9.25],guest:[6.65,10.05],hall:[3.146,8.128],bath:[1.217,6.36],wc:[1.949,4.12],closet:[.684,4.04],deck:[4.64,-1.422],front:[3.053,15],garden:[5.54,-4.46],side:[9.8,5.84]};
  const order=[...d.pieces].sort((a,b)=>Number(soft(b))-Number(soft(a)));
  let widths=opt.widths||'';
  for(const p of order){
    if(widths&&!soft(p)){plan+=widths;widths=''}
    if(!mini&&p.k==='ride'){
      const ink=rideFit(p,d)?'#a54924':'#146654';
      plan+=group(rotation(p),r(-rideSpace.w/2,-rideSpace.d/2,rideSpace.w,rideSpace.d,ink,.05,
        'fill-opacity=".062" stroke="'+ink+'" stroke-width=".023" stroke-dasharray=".081 .05"'),'pointer-events="none" data-zone="'+p.id+'"');
    }
    const name=kindName(p);
    const selection=selected===p.id;
    const attr=editable?'data-piece="'+p.id+'" tabindex="0" role="button" aria-label="'+name+'"':'';
    const extra=pullRect(p);
    const reach=extra&&selection?r(extra.x-extra.w/2-.045,extra.z-extra.d/2,extra.w+.09,extra.d+.045,'#78b6a4',.045,'fill-opacity=".25" stroke="#196349" stroke-width=".043"'):'';
    const pad=selection?r(-p.w/2-.045,-p.d/2-.045,p.w+.09,p.d+.09,'#78b6a4',.045,'fill-opacity=".25" stroke="#196349" stroke-width=".043"'):'';
    const hit=editable?r(-p.w/2,-p.d/2,p.w,p.d,'transparent',0,'stroke="none"'):'';
    plan+=group(rotation(p),pad+reach+hit+symbol(p,c),attr+' stroke="'+(selection?'#19563e':'#797c70')+'" stroke-width="'+(selection?.029:mini?.023:.0155)+'" stroke-linejoin="round"');
  }
  let out=rightWay(plan+widths,vertical);
  if(labels)for(const [id,[x,z]] of Object.entries(coords)){
    if(!plot&&['front','garden','side'].includes(id))continue;
    const text=c.cycleRoom&&smallRoom(id)?(id===cyclingRoom(c)?'Cycling':'Office'):({closet:'Closet',wc:'WC',bath:'Bath',kitchen:'Kitchen',living:'Living',guest:'Bed 3',hall:'Entry',study:'Bed 2',bed:'Bed 1',deck:'Terrace',front:'Entry path',garden:'Garden',side:'South gable'})[id];
    const w=text.length*.122+.276,h=.347;
    out+=group('translate('+(vertical?x:-z)+' '+(vertical?z:x)+')',r(-w/2,-h/2,w,h,'#fffefa',.1,'opacity=".86"')+'<text x="0" y=".072" fill="#43554c" font-size=".218" text-anchor="middle" font-weight="680">'+text+'</text>','pointer-events="none"');
  }
  return out;
}
export function diagram(k,i,d){
  const roomId={seating:'living',bedWall:'bed',desks:'study',guestUse:'guest',outdoor:'deck',dining:'kitchen'}[k];
  const next=changeOption(d,k,i);
  let b=roomRects[roomId];
  if(roomId==='kitchen')b=rect(4.59,0,8.29,3.22);
  const t=roomId==='study'||roomId==='kitchen';
  let s=rectOf(b,'#ffffff',.035,'stroke="#808a82" stroke-width=".065"');
  let parts=furnishings(next.cfg,roomId).filter(p=>!['plant','floorlamp','sinnerlig','pouf'].includes(p.k));
  parts.sort((a,b)=>Number(soft(b))-Number(soft(a)));
  for(const v of parts)s+=group(rotation(v),symbol(v,next.cfg,true),'stroke="#758476" stroke-width=".040"');
  if(roomId==='kitchen')s+=r(7.7,.016,.563,3.18,'#a7b29f');
  if(roomId==='bed')s+=r(3.808,.029,.654,3.035,'#e2e1da');
  if(roomId==='living')s+=r(8.189,5.351,.185,1.403,'#9cc3c2');
  const box=dimensions(b,t?false:true,.18);
  return '<svg class="diagram" aria-hidden="true" viewBox="'+box.join(' ')+'">'+rightWay(s,!t)+'</svg>';
}
export function iconPlan(k,c,actual){
  const p=actual||makePiece(k,'ex',0,0);
  return '<svg viewBox="'+[-p.w/2-.13,-p.d/2-.14,p.w+.26,openDepth(p)+.28].join(' ')+'" aria-hidden="true" stroke="#637365" stroke-width=".026">'+symbol(p,c,true)+'</svg>';
}

