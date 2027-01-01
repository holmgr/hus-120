import {objectAt} from './objects.js';
import {rails,panelWidth,singlePanel,fabricAt} from './drapes.js';
import {stitched} from './textiles.js';
import * as T from 'three';
import {M,material,paint,ceramic,glow,wood,cloth,picture,rng,canvas,tex} from './materials.js';
import {V,sign,mesh,memo,group,plane,box,cyl,disc,rod,ring,curve,ball,shade,turn,patch,seam} from './geometry.js';
import {PI,rad,clamp,windows,glazing} from './site.js';
import {blindBottom,blindOffset} from './sightlines.js';
import {swatchKey,palette,color} from './design.js';

const leafNames=['#455c35','#456543','#61783d','#709245','#375636','#527441'];
function venation(broad){
  return memo('leafskin'+broad,()=>tex(canvas(384,192,(c,w,h)=>{
    const random=rng(7310),pigment=c.createLinearGradient(0,0,w,h*.4);
    pigment.addColorStop(0,'#939663');pigment.addColorStop(.31,'#dee1ae');
    pigment.addColorStop(.72,'#eedfc1');pigment.addColorStop(1,'#c7c889');
    c.fillStyle=pigment;c.fillRect(0,0,w,h);
    for(const s of [-1,1]){
      const grad=c.createLinearGradient(0,96,0,96+s*96);
      grad.addColorStop(0,'#1c362356');grad.addColorStop(.22,'#ac994809');grad.addColorStop(.91,'#5b742b04');grad.addColorStop(1,'#61593440');
      c.fillStyle=grad;c.fillRect(0,96,w,s*96);
      for(let j=0;j<20;j++){
        const x=(j-1)*21+8*random(),end=x+36+random()*54;
        c.lineWidth=.85+random()*.82;c.strokeStyle='#65704562';
        c.beginPath();c.moveTo(x,96);c.bezierCurveTo(x+36,96+22*s,end-22,96+69*s,end,96+100*s);c.stroke();
        c.lineWidth=1.42;c.strokeStyle='#fffab685';
        c.beginPath();c.moveTo(x+1.5,96);c.bezierCurveTo(x+38,96+22*s,end-20,96+69*s,end+1.3,96+100*s);c.stroke();
      }
    }
    for(let i=0;i<12200;i++){
      c.fillStyle=random()>.36?'#feffcd21':'#385d2b25';
      c.fillRect(random()*w,random()*h,random()*(broad?3:12),random()*1.7);
    }
    c.fillStyle='#ffedadba';c.beginPath();
    c.moveTo(0,93);c.lineTo(w,95.3);c.lineTo(w,96.7);c.lineTo(0,99);c.fill();
  }),false));
}
function leafMesh(rounded,index) {
  return memo('leaf'+rounded+index,()=>{
    const v=[],idx=[],uv=[],n=rounded?9:8,m=4,alpha=index*1.72;
    for(let i=0;i<=n;i++){
      const t=i/n,hump=Math.max(.007,Math.sin(t*PI)),s=Math.pow(hump,rounded?.726:.91);
      const side=s*(rounded?.324+.036*Math.cos(alpha):.11)*(.84+.23*t);
      const up=(.164+.074*Math.cos(alpha))*s+.12*t-(.26+.26*Math.sin(alpha*.76))*t*t;
      for(let j=0;j<=m;j++){
        const q=2*j/m-1,span=q*side*(1+.056*Math.cos(t*16+alpha+q));
        const curl=(.052*Math.pow(Math.abs(q),.58)+.02*q*q*Math.sin(t*13+alpha))*s;
        v.push(t,up+curl+q*s*(t-.38)*.116*Math.sin(alpha),span+.064*Math.cos(t*4+alpha)*t);
        uv.push(t,j/m);
        if(i<n&&j<m){
          const a=i*(m+1)+j,b=a+(m+1);
          idx.push(a,a+1,b,b,a+1,b+1);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();return geo;
  });
}
export function leaf(g,x,y,z,len,a,bend,index=0,broad=true,tint=null){
  const c=tint||leafNames[index%leafNames.length];
  const m=material('leaf'+c+broad,{map:venation(broad),color:c,side:T.DoubleSide,roughness:.48});
  m.userData.custom='indoorLeaf';
  const o=mesh(g,leafMesh(broad,index%4),m,x,y,z);
  o.scale.setScalar(len);o.rotation.order='YZX';o.rotation.y=a;o.rotation.z=bend;
  o.rotation.x=Math.sin(a*7)*.53;return o;
}
export function planter(g,x,y,z,r,h,mode='clay',tint=null){
  let m=tint||({clay:'#d2bba1',basket:'#b28758',black:'#393634',pale:'#ede8dc',terra:'#bd7351'})[mode]||'#e4ddd1';
  const p=group(g,x,y,z);
  const clay=mode==='terra'||mode==='clay'||mode==='basket';
  const ceramicPot=clay?material('earth'+m,{color:m,roughness:.852,bumpMap:cloth('#fff',true).map,bumpScale:.0011}):ceramic(m);
  turn(p,ceramicPot,0,0,0,[[0,0],[r*.71,0],[r*.76,.05*h],[r,.905*h],[r,.98*h],[r*.97,h],[r*.915,h],[r*.895,h*.98],[r*.83,h*.7],[0,h*.67]],33);
  if(mode==='basket'){
    const reed=material('reed',{color:'#b38b5d',map:M.ash.map,roughness:.77});
    const rows=Math.max(9,Math.ceil(h/.0152)),spokes=48;
    const radius=t=>r*(.755+.252*t);
    for(let i=0;i<rows;i++){
      const v=(i+.5)/rows;
      const pts=Array.from({length:spokes},(_,j)=>{
        const a=j*PI*2/spokes,rad=radius(v)+.005+.0042*Math.cos((i+j)*PI);
        return [Math.sin(a)*rad,v*h,Math.cos(a)*rad];
      });
      curve(p,i%4?reed:'#a98052',pts,.0068,spokes*2,5,true);
    }
    for(let i=0;i<spokes;i++){
      const a=i*PI*2/spokes;
      const rib=v=>[Math.sin(a)*(radius(v)+.005),h*v,Math.cos(a)*(radius(v)+.005)];
      rod(p,'#c7a375',rib(.007),rib(.993),.0035,.0035,5);
    }
  }else if(clay){
    for(const t of [.884,.955])ring(p,ceramicPot,0,h*t,0,r*.986,r*.028);
  }
  const soil=material('pot soil',{color:'#4e372b',map:cloth('#fff',true).map,bumpMap:cloth('#fff',true).map,bumpScale:.006});
  disc(p,soil,0,h*.898,0,r*.931,.012);
  const scatter=rng(683);
  for(let i=0;i<24;i++){
    const a=2.4*i,d=Math.sqrt(scatter())*r*.83,q=.008*r+.029*r*scatter();
    ball(p,i%4?'#3e2e22':'#88725b',d*Math.cos(a),.90*h+.006,d*Math.sin(a),q*1.5,q*.71,q,5);
  }
  ring(p,ceramicPot,0,h*.983,0,r*.975,r*.035);
  shade(p,0,0,r*2.94,r*2.94,.00186,.46);
  shade(p,0,0,r*2.016,r*2.016,.002,.565);
  return p;
}
// The forked stems carry alternate leaves on short, flexible petioles.
// Upper leaves open towards the light while lower leaves hang outwards.
function fig(p,h,potH,r){
  const bark='#66523a',young='#778149',stem='#6c773a',a=2.39996;
  const leafTints=['#3c6437','#4c763d','#477338','#45683d','#5f8244','#35623c','#4f8344'];
  const branch=(start,finish,angle,levels,thick)=>{
    const point=t=>{
      const bow=Math.sin(t*PI)*h*.023;
      return start.map((n,j)=>n+(finish[j]-n)*t+[Math.cos(angle)*bow,0,Math.sin(angle)*bow][j]);
    };
    const pieces=Array.from({length:levels+1},(_,i)=>point(i/levels));
    for(let i=1;i<=levels;i++){
      const t=i/levels,base=pieces[i],top=i===levels;
      const size=(1-.724*t)*thick*h;
      rod(p,t<.67?bark:stem,pieces[i-1],base,size+thick*h*.73/levels,size,8);
      if(t<.253&&levels>6)continue;
      const turn=angle+i*a+.32*(r()-.5),s=Math.sin(turn),c=Math.cos(turn);
      const l=h*(.018+r()*.029);
      const tip=[base[0]+c*l,base[1]+h*(.012+r()*.014),base[2]-s*l];
      rod(p,stem,base,tip,h*.00181,h*.0011,6);
      const length=h*(top?.098:.144+r()*.047)*(.968-(thick<.007?.16:0));
      const tilt=(top?1.126:.68*t-.19)+.43*(r()-.5);
      const tint=top?'#83a34a':leafTints[(r()*leafTints.length)|0];
      const b=leaf(p,...tip,length,turn,tilt,i%4,true,tint);
      b.scale.z*=1.067+.28*r();b.rotation.x*=.76;
      if(top){
        const q=[base[0]+s*h*.01,base[1]+.053*h,base[2]+c*h*.012];
        rod(p,young,base,q,h*.0037,.0001,6);
      }
    }
    return point;
  };
  const main=branch([-.011,potH-.026,.006],[.019*h,.889*h,-.021*h],1.28,13,.0126);
  for(let i=0;i<5;i++){
    const t=.142+.126*i,f=i*a+1.3;
    const dest=[Math.cos(f)*.109*h,h*(.531+.081*i),Math.sin(f)*h*.081];
    const b=branch(main(t),dest,f,6+(i%3),.0062);
    if(i===2||i===0)branch(b(.5),[dest[0]*.37,dest[1]+h*.078,dest[2]+h*.073],f+.85,4,.0048);
  }
  return p;
}
function palmPlant(p,h,potH,random){
  for(let i=0;i<11;i++){
    const turn=i*2.39996,len=h*(.258+.052*random()-.0098*i),rise=h*(.20+i*.032);
    const origin=group(p,0,potH-.027,0,turn*180/PI);
    const point=t=>[len*(.175+.4*t+.45*t*t),rise*t*1.09+h*.209*Math.sin(PI*t),.013*Math.sin(6*t+i)];
    const stem='#758045';
    for(let j=1;j<=15;j++){
      const t=j/15,tip=point(t);
      rod(origin,stem,point(t-1/15),tip,h*(.0047-.00385*t),h*(.0044-.00383*t),6);
      if(j<5)continue;
      for(const s of [-1,1]){
        const v=leaf(origin,...tip,h*(.196-.106*t*t)*(.86+.27*random()),s*(1.17-.78*t),.26-.47*t,j%4,false);
        v.scale.z*=.74;v.scale.y*=.54;v.rotation.x*=.57;
      }
    }
  }
  return p;
}
export function plant(g,x,y,z,h=1.35,mode='basket',shape='ficus',seed=105){
  const p=group(g,x,y,z),rand=rng(seed);
  const a=shape==='palm',mini=h<.65;
  const r=h*(mini?.242:.132),potH=mini?h*.35:h*.226;
  planter(p,0,0,0,r,potH,mode);
  if(!mini)return a?palmPlant(p,h,potH,rand):fig(p,h,potH,rand);
  const stems=8;
  for(let i=0;i<stems;i++){
    const angle=i*2.399+rand()*.21;
    const sy=h*(.59+rand()*.22);
    const length=h*(.135+rand()*.04);
    const cx=Math.cos(angle)*length,cz=Math.sin(angle)*length;
    const start=[cx*.20,potH*.85,cz*.20],end=[cx,sy,cz];
    rod(p,'#557144',start,end,.003,h*.0028,7);
    const count=a?19:6;
    for(let j=0;j<count;j++){
      const t=a?.968+rand()*.03:.47+rand()*.53;
      const bx=start[0]+(end[0]-start[0])*t,bz=start[2]+(end[2]-start[2])*t,by=start[1]+(end[1]-start[1])*t;
      const ang=j*2.4+i*.84, extent=h*(.19+rand()*.18);
      leaf(p,bx,by,bz,extent,ang,a?.1+rand()*1.34:.23+rand()*.89,~~(rand()*6),!a);
    }
  }
  return p;
}
export function bouquet(g,x,y,z,h=.43,flower=true){
  const p=group(g,x,y,z);p.scale.setScalar(h/.43);
  const rand=rng(689),v=ceramic(flower?'#dce4dc':'#c6ac8b');
  // A soft fluted porcelain body with a rolled lip. Make the ribs a
  // continuous surface so their profile follows the shoulder of the vase.
  const profile=[[.001,0],[.063,0],[.069,.003],[.072,.009],[.078,.014],[.087,.031],[.091,.066],[.09,.091],[.082,.115],[.071,.13],[.05,.146],[.041,.156],[.039,.176],[.04,.186],[.041,.189],[.039,.191],[.036,.19],[.036,.175],[.034,.137],[0,.1]];
  patch(p,v,124,profile.length-1,(u,t)=>{
    const a=PI*2*u,[rad,y]=profile[Math.round(t*(profile.length-1))];
    const groove=.5+.5*Math.cos(a*31);
    const r=rad+.0028*groove*groove*clamp(y/.021,0,1)*clamp((.157-y)/.046,0,1);
    return [Math.sin(a)*r,y,Math.cos(a)*r];
  });
  ring(p,v,0,.189,0,.038,.0022,false,43);
  for(let i=0;i<(flower?13:18);i++){
    const a=i*2.399, r=Math.sqrt(i/14)*.145;
    const X=Math.cos(a)*r,Z=Math.sin(a)*r,Y=.427-r*.58+rand()*.044;
    const base=V(X*.11,.184,Z*.11),end=V(X,Y-.009,Z),mid=base.clone().lerp(end,.5);
    mid.x+=.018*Math.cos(a*3);mid.z+=.021*Math.sin(a*3);
    const stem=new T.QuadraticBezierCurve3(base,mid,end);
    curve(p,flower?'#638043':'#976b42',stem.getPoints(6).map(q=>q.toArray()),.0029,8,5);
    if(flower){
      for(let j=0;j<3;j++){
        const point=stem.getPoint(.051+rand()*.51);
        leaf(p,point.x,point.y,point.z,.089+rand()*.101,-a+(j-1)*.86,.24+rand()*.914,~~(rand()*6),false);
      }
      const b=group(p,X,Y-.026,Z);b.rotation.set(Z*5.7,a,-X*5.7);
      const colour=['#ee8659','#dc4c26','#ed9566','#c4442e','#e6764b'][i%5];
      const m=material('petal'+colour,{color:colour,side:T.DoubleSide,roughness:.58,emissive:colour,emissiveIntensity:.041});
      const size=.87+.23*rand(),spread=.76+.54*rand();
      for(let j=0;j<6;j++){
        const angle=j*PI/3+.133*rand(),large=j%2===0;
        const open=(large?.029:.019)*spread;
        const tall=(large?.049:.058)*size*(1+.085*rand());
        const {geometry}=patch(b,m,6,6,(u,v)=>{
          const a=u*2-1;
          const t=angle+a*(large?.95:1.04)*(.758+.264*Math.sin(PI*v));
          const R=.004+.012*Math.sin(PI*v)+open*Math.sqrt(v)+.003*a*a*v+.002*Math.cos(u*7+j)*v;
          return [Math.sin(t)*R,(tall-.009*a*a)*v+.0016*Math.sin(u*11+j)*v**4,Math.cos(t)*R];
        });
        stitched(geometry,6,6,(u,v)=>.58+.58*v+.072*Math.cos(u*7+1));
      }
      ball(b,'#ffc251',0,.015,0,.009,.009,.009,9);
      for(let j=0;j<5;j++){
        const t=j*2.4;
        rod(b,'#713c22',[0,.012,0],[.008*Math.cos(t),.039,.008*Math.sin(t)],.001,.0018,4);
      }
    }else{
      const k=ball(p,i%3?'#d4b989':'#bc9156',X,Y,Z,.013,.075,.014,7);
      k.quaternion.setFromUnitVectors(V(0,1,0),V(X,Y-.17,Z).normalize());
    }
  }
  shade(p,0,0,.246,.253,.001,.528);shade(p,0,0,.182,.172,.00054,.716);
}
export function votive(g,x,y,z,s=1){
  const p=group(g,x,y,z);p.scale.setScalar(s);
  p.userData.socket=28;
  p.userData.lights=[{at:V(0,.093,0),power:s*s,socket:28}];
  // Pressed amber glass, a recessed pool of wax and a smaller bright
  // flame inside the warm outer flame. Raised ribs catch the windows.
  const glass=material('amber',{color:'#ad531c',roughness:.184,metalness:.22,emissive:'#ff851a',emissiveIntensity:.213});
  glass.userData.custom='amber';
  const face=material('amber edge',{color:'#944111',roughness:.153,metalness:.26});
  const profile=[[0,0],[.034,0],[.04,.005],[.045,.014],[.048,.043],[.046,.078],[.041,.088],[.036,.091],[.036,.093],[.034,.093],[.034,.088],[.04,.069],[.04,.025],[0,.02]];
  turn(p,glass,0,0,0,profile,42);
  for(let i=0;i<30;i++){
    const a=i*PI/15;
    curve(p,face,profile.slice(2,8).map(([r,v])=>[Math.cos(a)*r,v,Math.sin(a)*r]),.00136,9,4);
  }
  for(const [h,r] of [[.006,.04],[.09,.037]])ring(p,face,0,h,0,r,.0023);
  disc(p,'#ffdea2',0,.062,0,.039,.009);
  rod(p,'#443424',[0,.066,0],[.001,.079,0],.0012);
  const flame=turn(p,glow('#ffb438',3.76),0,.072,0,[[0,0],[.005,.003],[.006,.009],[.004,.016],[.001,.026],[0,.031]],12);
  flame.rotation.z=.137;
  ball(p,glow('#fff2b1',5.4),-.001,.08,0,.004,.007,.0065,10);
  shade(p,0,0,.171,.171,.00075,.486);shade(p,0,0,.104,.104,.00092,.605);
}
export function vase(g,x,y,z,s=1,tint='#d8d1c5'){
  const p=group(g,x,y,z);p.scale.setScalar(s);
  turn(p,ceramic(tint),0,0,0,[[0,0],[.064,0],[.082,.04],[.079,.145],[.05,.211],[.038,.226],[.036,.283],[.029,.283],[.029,.24],[0,.16]]);
  shade(p,0,0,.22,.21,.002,.3);
}
export function fruit(g,x,y,z,s=1){
  const p=group(g,x,y,z);p.scale.setScalar(s);
  turn(p,M.porcelain,0,0,0,[[0,.003],[.054,.003],[.056,.009],[.074,.016],[.103,.04],[.118,.064],[.128,.099],[.127,.104],[.123,.104],[.119,.097],[.109,.064],[.093,.043],[.055,.019],[0,.019]],42);
  shade(p,0,0,.329,.33,.001,.506);shade(p,0,0,.179,.172,.0014,.646);
  const citrus=(i,x,y,z,size)=>{
    const q=group(p,x,y,z,i*137);q.scale.setScalar(size);
    q.rotation.z=.19+.46*Math.cos(i*4.268);q.rotation.x=.37*Math.cos(3.21*i+.4);
    const tint=['#eda228','#df8727','#f7a932','#ed9221','#f8b23e'][i];
    const peel=memo('peel pores',()=>tex(canvas(128,128,(g,w,h)=>{
      const rand=rng(25742);g.fillStyle='#fffbec';g.fillRect(0,0,w,h);
      for(let j=0;j<3200;j++){
        g.fillStyle=rand()<.11?'#ba6e3c68':'#d69d414d';
        const r=.145+.654*rand();g.beginPath();g.arc(rand()*w,rand()*h,r,0,2*PI);g.fill();
      }
    })));
    const m=material('peel'+i,{color:tint,map:peel,roughness:.385,bumpMap:peel,bumpScale:.0019});
    turn(q,m,0,0,0,[[0,-.038],[.018,-.037],[.035,-.026],[.042,-.011],[.044,.002],[.042,.016],[.034,.029],[.022,.038],[.01,.04],[.005,.037],[0,.034]],20);
    ball(q,'#636332',0,.038,0,.0056,.002,.006,8);
    rod(q,'#776134',[0,.037,0],[.003,.045,-.002],.0018,.0015,7);
  };
  for(let i=0;i<4;i++){
    const a=i*PI/2+.122;
    const X=Math.cos(a)*.06,Z=Math.sin(a)*.06;
    if(i===1||i===3)objectAt(p,'apple',X,.032,Z,.073,48+i*111);
    else citrus(i,X,.071,Z,.92+i*.025);
  }
  const top=group(p,.001,.131,.004,34);
  objectAt(top,'lemon',0,-.045,0,.09);
  top.rotation.z=1.28;
}
// A single atlas keeps distant shelves cheap. At reading distance every
// volume has its own cloth spine, paper block and printed lettering.
const covers=['#686046','#e6dec6','#bcac87','#303b37','#e6e1d7','#9c654b','#e4d8c0','#657a75','#9d3e2e','#d1d1cb','#293537','#b58665'];
function bindings(){
  const titles=['SKÄRGÅRD','Odlingsår','M A T','RUM & FORM','Vårt hem','S Ö D E R','LJUS','Öar','Köksboken','Design','CYKEL','KERAMIK'];
  return picture('bindings',(g,w,h)=>{
    const dw=w/covers.length;
    for(const [i,t] of titles.entries()){
      const ink=[1,2,4,6,9,11].includes(i)?'#373632':'#ede7d4';
      g.save();g.translate((i+.5)*dw,0);
      g.fillStyle=covers[i];g.fillRect(-dw*.5,0,dw,h);
      g.fillStyle=ink;g.strokeStyle=ink;g.textAlign='left';g.textBaseline='middle';
      if(i%4===0){
        g.fillRect(-dw*.29,41,dw*.58,2);
        g.fillRect(-dw*.29,h-96,dw*.58,2);
      }
      g.beginPath();g.arc(0,h-42,9,0,PI*2);g.stroke();
      g.fillRect(-4,h-45,8,6);
      g.translate(1,63+(i%3)*23);g.rotate(PI/2);
      g.font=i%2?'600 33px Georgia, serif':'bold 30px Arial, sans-serif';
      g.fillText(t,0,0);
      g.font='18px Georgia,serif';g.fillText('·    '+String(i+1).padStart(2,'0')+'    ·',333,0);
      g.restore();
    }
  },1152,592);
}
export function books(g,x,y,z,length=.49,h=.25,seed=835){
  const rand=rng(seed),art=bindings();
  let prev=-1;
  for(let a=0;a<length-.029;){
    const w=Math.min(length-a-.001,.018+rand()*.033),ht=(.73+.27*rand())*h,d=.14+rand()*.046,X=x+w/2+a;
    let id=~~(rand()*covers.length);
    if(id===prev)id=(id+3)%covers.length;prev=id;
    const m=covers[id];
    const offset=.009*Math.sin(a*179+seed),spine=z+d/2+offset;
    box(g,'#e7dfc8',X,y+ht/2,z+offset-.002,w-.0033,ht-.007,d-.011);
    for(const side of [-1,1])box(g,m,X+side*(w/2-.00075),y+ht/2,z+offset,.0015,ht,d-.003);
    box(g,m,X,y+ht/2,spine-.003,w,ht,.007,.002);
    const page=plane(g,art,X,y+ht/2,spine+.0007,w-.003,ht-.002);
    const data=page.geometry=page.geometry.clone();
    const uv=data.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,(id+.012+.976*uv.getX(i))/covers.length);
    if(id%4===0)box(g,M.brass,X,y+.018,spine+.001,w*.52,.0016,.0016);
    a+=w+.00125+rand()*.0028;
  }
}
function drawPrint(g,w,h,kind){
  const rand=rng(6753+kind);
  g.fillStyle=['#f1e7d6','#f3eee3','#eee9db','#efe1ce'][kind%4];g.fillRect(0,0,w,h);
  g.save();g.scale(w/480,h/640);
  if(kind%4===0){
    // A meadow in the orange and olive colours of the apartment print.
    for(let i=0;i<49;i++){
      const x=22+rand()*430,y=44+rand()*512;
      g.strokeStyle=i%3?'#55684a':'#69785e';g.lineWidth=.9+rand()*1.3;
      g.beginPath();g.moveTo(x+rand()*130-65,655);g.quadraticCurveTo(x-54+rand()*112,y+85,x,y);g.stroke();
      for(let j=0;j<4;j++){
        g.fillStyle=['#a4a874','#879061','#7c8a68','#c1b67c','#466954'][~~(rand()*5)];
        g.beginPath();g.ellipse(x+rand()*32-16,y+18+rand()*87,4+rand()*3,15+rand()*9,rand()*3,0,PI*2);g.fill();
      }
      const c=['#de7658','#d74e32','#c55332','#e28b45','#eee6d0','#d3a443'][~~(rand()*6)];
      g.save();g.translate(x,y);
      for(let j=0;j<5;j++){g.rotate(1.256);g.fillStyle=c;g.beginPath();g.ellipse(0,7,5+rand()*5,10+rand()*8,rand(),0,2*PI);g.fill()}
      g.fillStyle='#95602c';g.beginPath();g.arc(0,0,4.2,0,2*PI);g.fill();g.restore();
    }
  }else if(kind%4===1){
    const cols=['#af684a','#a5ab8e','#475c4c','#d5aa86','#e5ccac'];
    g.fillStyle='#c78055';g.beginPath();g.arc(318,151,73,0,PI*2);g.fill();
    for(let i=0;i<5;i++){
      g.fillStyle=cols[(i+2)%5];g.beginPath();g.moveTo(-2,642);
      g.lineTo(-2,210+64*i);
      g.bezierCurveTo(85+105*rand(),130+i*76,292+154*rand(),110+rand()*265+i*61,482,263+75*i);
      g.lineTo(482,645);g.fill();
    }
  }else if(kind%4===2){
    // An olive sprig with curved stems and translucent washes. Alternate
    // short leaves on each stalk, leaving negative space between branches.
    function branch(x,y,tx,ty,arc,n,factor){
      const dx=tx-x,dy=ty-y,length=Math.hypot(dx,dy),nx=-dy/length,ny=dx/length;
      const at=t=>[x+t*dx+nx*arc*4*t*(1-t),y+t*dy+ny*arc*4*t*(1-t)];
      const line=i=>at(i/n);
      const points=Array.from({length:n+1},(_,i)=>line(i));
      for(let j=1;j<=n;j++){
        g.beginPath();g.moveTo(...points[j-1]);g.lineTo(...points[j]);
        g.lineWidth=(3.2-2.1*j/n)*factor;g.strokeStyle='#615941';g.stroke();
        const t=(j-.04-rand()*.33)/n;
        if(t<.12)continue;
        const [X,Y]=at(t),[X2,Y2]=at(t+.009),sign=j%2?1:-1;
        const a=Math.atan2(Y2-Y,X2-X)+sign*(.234+rand()*.936);
        const size=(rand()*31+52)*factor*(1-.44*t),d=(.234+rand()*.131)*size;
        g.save();g.translate(X,Y);g.rotate(a);
        g.beginPath();g.moveTo(0,0);g.bezierCurveTo(size*.27,-d*.366,size*.66,-d*.756,size,d*.19);
        g.bezierCurveTo(size*.738,d*.219,size*.54,d*1.17,0,0);
        const tone=g.createLinearGradient(0,-d*.49,0,d*.39);
        const c=['#405138','#788165','#8e976a','#6e804e','#5b674d','#8f9b7a'][Math.floor(rand()*6)];
        tone.addColorStop(0,c);tone.addColorStop(.59,c+'f0');tone.addColorStop(1,'#a8a577d1');
        g.fillStyle=tone;g.fill();
        g.strokeStyle='#d3cba4be';g.lineWidth=.9;
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(size*.43,d*.18,size*.919,d*.115);g.stroke();
        if(rand()<.21){
          g.fillStyle=rand()>.42?'#814d36':'#353f30';
          g.beginPath();g.ellipse(6,7,5.8,8.4,-.78,0,2*PI);g.fill();
        }
        g.restore();
      }
    }
    branch(172,661,309,83,-12,14,1.08);
    branch(226,393,77,206,21,7,.98);
    branch(210,454,396,292,-27,8,.93);
    branch(260,254,214,99,-18,6,.86);
    branch(197,502,102,422,2,4,.83);
    branch(267,224,381,159,9,5,.82);
  }else{
    for(let j=0;j<7;j++){
      g.lineWidth=24;g.strokeStyle=j%3===0?'#976a51':'#c69476';g.beginPath();
      g.moveTo(-11,79*j-15);g.bezierCurveTo(299,84*j+265,146,69*j-48,495,97*j+96);g.stroke();
    }
  }
  g.restore();
  for(let i=0;i<8000;i++){g.fillStyle='#6b433316';g.fillRect(rand()*w,rand()*h,1.2,1.2)}
}
export function art(root,x,y,z,a,w,h,kind=0,frame=M.black){
  const p=group(root,x,y,z,a);
  box(p,frame,0,0,.024,w,h,.046,.002);
  const border=.012;
  for(const s of [-1,1]){
    box(p,frame,(w-border)*s*.5,0,.051,border,h,.011,.0014);
    box(p,frame,0,(h-border)*s*.5,.051,w-.024,border,.011,.0014);
  }
  box(p,M.trim,0,0,.048,w-.025,h-.025,.004);
  plane(p,picture('print'+kind,(g,w,h)=>drawPrint(g,w,h,kind),640,854),0,0,.051,w*.798,h*.838);
  const glass=material('glaze-frame',{color:'#acb3b0',roughness:.198,metalness:.828,transparent:true,opacity:.078,depthWrite:false});
  plane(p,glass,0,0,.0524,w-.026,h-.026);
  return p;
}
export function slats(root,key,x,z,a,w,h=2.69,low=.015){
  if(key==='white'||!key)return;
  if(root.userData.cutTrim)slats(root.userData.cutTrim,key,x,z,a,w,.904,low);
  const p=group(root,x,0,z,a);
  if(key==='sage'){
    box(p,palette[key][1],0,h*.5+.013,.006,w,h,.013);return;
  }
  const tone={oak:['#e4bb8e','#d6a77a','#e6c6a2'],walnut:['#a76d45','#98603f','#995e3f','#b77a54'],smoke:['#654639','#815640','#725043']}[key];
  box(p,'#282421',0,low+h/2,.006,w,h,.013);
  const n=Math.floor(w/.045),dist=w/n;
  for(let i=0;i<n;i++){
    box(p,wood(tone[(i*167+i*i)%tone.length],true),-w/2+(i+.5)*dist,low+h/2,.022,dist*.685,h,.021,.0015);
  }
  if(h<2.1)box(p,wood(tone[0]),0,low+h+.008,.022,w,.021,.056,.003);
}
export function hangPanels(root,index,cfg){
  const [x,z,a,w,,height,off]=rails[index];
  const id=[0,1,-1,2,4,3][index],opening=windows[id],b=glazing[id];
  const drop=cfg[opening.room+'Blind'];
  if(drop){
    // Within the reveal, between the handle and the pot on the sill.
    const roll=group(root,(b.x+b.X)/2,0,(b.z+b.Z)/2,a);
    const lo=blindBottom[drop],width=opening.end-opening.start-.099;
    const linen=cloth('#ded7c3'),filter=material('blind fabric',{map:linen.map,bumpMap:linen.map,bumpScale:.0018,color:'#ddd5bf',roughness:.963,emissive:'#ffedc7',emissiveIntensity:.078},[.152,.152]);
    filter.userData.custom='drapery';
    box(roll,M.trim,0,2.073,.064,width+.068,.073,.065,.01);
    box(roll,filter,0,(2.044+lo)/2,blindOffset,width,2.044-lo,.006);
    box(roll,'#b8b2a1',0,lo+.009,.058,width+.006,.021,.021,.006);
    box(roll,M.trim,0,lo+.014,.068,.107,.015,.022,.004);
  }
  curtain(root,x,z,a,w,fabricAt(index,cfg),singlePanel(index,cfg)?1:0,height,off,rails[index][4]);
}
function curtain(root,x,z,a,width,c,side=0,height=2.608,offset=.114,field){
  if(c==='clear')return;
  if(root.userData.cutTrim)curtain(root.userData.cutTrim,x,z,a,width,c,side,.88,offset,field);
  const p=group(root,x,0,z,a);
  if(field)p.userData.pick='f:'+field;
  rod(p,M.trim,[-width/2-.13,height+.032,offset],[width/2+.13,height+.032,offset],.014);
  const tint=palette[c][1];
  const base=cloth(tint);
  const m=material('curtain'+c,{map:base.map,color:tint,side:T.DoubleSide,roughness:.946,emissive:tint,emissiveIntensity:c==='snow'?.219:.059});
  m.userData.custom='curtain';
  const low=height<1;
  for(const s of [-1,1]){
    if(side&&s!==side)continue;
    const extent=panelWidth(width),x0=s*(width*.5+extent*.16);
    const seed=10.63*x+17.45*z+3.1*s;
    const folds=Math.round(clamp(extent/.071,4,8));
    // Narrow pleats relax as they fall away from the rings. Distort the
    // phase as well as the amplitude so no two lines of light are alike.
    const hang=(u,v)=>{
      const f=1-v,t=u*folds;
      const swing=.213*Math.sin(u*9+v*3+seed)+.098*Math.cos(t*2.7-v*2.5-seed);
      const phi=2*PI*(t+f*swing+.136*Math.sin(16*u+seed)*Math.sin(PI*u));
      const crest=Math.sin(phi),back=Math.cos(phi);
      const amplitude=.047+.01*Math.cos(23*u+3*v+seed)+.015*f;
      const hem=(.011+.007*Math.cos(t*2.8+seed)+.004*back)*f**7;
      const Y=.019+(height-.019)*v+hem-.006*crest*crest*v**9;
      const lateral=.014*Math.sin(6*v+seed)+.018*Math.cos(13*u+4*v+seed);
      return [x0+(u-.5)*extent*(1+.247*f)+f*lateral+.005*back,
        Y,offset+.014+amplitude*crest+.011*Math.sin(2*phi+u)+.045*f+.022*Math.sin(u*11+seed+v*4)*f];
    };
    const n=low?42:folds*16,r=low?4:31;
    const panel=patch(p,m,n,r,hang,[extent*2.18/.33,height/.33]);
    panel.castShadow=false;
    stitched(panel.geometry,n,r,(u,v)=>1-.162*v**11-.166*(1-v)**21-.069*Math.cos(u*2*PI*folds+seed)*(1-v));
    if(low)continue;
    for(const s of [0,1]){
      const hem=curve(p,m,Array.from({length:31},(_,i)=>hang(s,i/30)),.0023,32,4);
      hem.castShadow=false;
    }
    for(const h of [.006,.067,height-.058]){
      const trim=curve(p,m,Array.from({length:n+1},(_,i)=>hang(i/n,h/height)),h<.01?.0027:.00148,n,4);
      trim.castShadow=false;
    }
    for(let j=0;j<folds;j++){
      const [x,y,z]=hang((j+.5)/folds,1);
      const hook=group(p,x,height+.016,offset);
      ring(hook,M.trim,0,0,0,.026,.0031,true,14).rotation.y=PI/2;
      rod(p,M.trim,[x,height+.003,offset],[x,y-.012,z],.005);
    }
  }
}
export function paperLamp(g,x,z,y,r=.294,round=false,slot){
  disc(g,M.trim,x,2.665,z,.077,.062);rod(g,'#908e80',[x,2.65,z],[x,y,z],.005);
  const p=group(g,x,y,z);
  p.userData.socket=slot??16;
  if(slot!==undefined)p.userData.lights=[{at:V(0,-r*(round?1.06:.967)-.022,0),slot}];
  if(round){
    disc(p,M.brass,0,r*.926,0,.057,.063);ball(p,glow('#fff2d6',.27),0,0,0,r,r*.973,r,42);
  }else{
    const ivory=glow('#f5ead3',.225);
    let last=0;
    for(let j=0;j<22;j++){
      const v=-.95+j/22*1.9,u=v+1.9/22;
      const a=Math.sqrt(1-v*v)*r,b=Math.sqrt(1-u*u)*r;
      cyl(p,ivory,0,(u+v)*.459*r,0,b,a,r*.083,36);
      ring(p,'#ebdec4',0,v*.915*r,0,a,.0025,false,36);last=b;
    }
    ring(p,M.trim,0,.86*r,0,last,.005);
  }
}
export function rug(g,w,d,tint){
  const mat=cloth(tint,true),edge=cloth('#b5a38c',true);
  box(g,mat,0,.012,0,w-.008,.018,d-.008,.0085,2);
  // A soft bound selvedge follows the rug all the way around. The raised
  // loops are part of the border mesh, not hundreds of extra objects.
  for(const axis of [0,1])for(const s of [-1,1]){
    const length=axis?d:w,breadth=axis?w:d;
    const n=Math.ceil(length/.0116);
    const {geometry}=patch(g,mat,n,6,(u,v)=>{
      const theta=v*PI;
      const along=(u-.5)*(length-.006);
      const side=s*(breadth/2-.0095+.011*Math.sin(theta)+.00085*Math.sin(u*237));
      const y=.012+.0104*Math.cos(theta)+.00076*Math.cos(PI*u*n);
      return axis?[side,y,along]:[along,y,side];
    },[length/.23,.111],(s===1)!==!!axis);
    stitched(geometry,n,6,(u,v)=>.91+.106*Math.cos(PI*n*u)-.18*v);
    for(const [offset,width,m] of [[.013,.0028,edge],[.022,.0031,mat],[.032,.0017,edge]]){
      const cross=s*(breadth/2-offset);
      box(g,m,axis?cross:0,.0214,axis?0:cross,axis?width:length-2*offset,.0015,axis?length-2*offset:width);
    }
  }

}

