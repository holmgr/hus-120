import * as T from 'three';
import {plantingAt,deckPalettes} from './outdoors.js';
import {foundations,roadside,bank,retentionPond} from './margins.js';
import {leafyCore,leafSpray,hedgeShape,spruce} from './canopy.js';
import {channel} from './terrain.js';
import {pond,contains,existing,approach,perimeterPaths} from './neighbourhood.js';
import {hedgeHeight,edgeHeight,grade,bankShrubs} from './sightlines.js';
import {quarter} from './streetscape.js';
import {leafyEdge,grass,meadow,flowersInBed,windfall} from './foliage.js';
import {M,cloth,canvas,tex,material,paint,ceramic,glow,wood,rng,picture} from './materials.js';
import {group,mesh,memo,box,block,cyl,disc,rod,ring,curve,ball,shade,turn,patch,seam,legs,V,plane,floor,polygonSlab} from './geometry.js';
import {PI,rad,clamp,W,H,deck,shed,extHedges,visibleHedge,sidePath,terraceScreen} from './site.js';
import {plant,bouquet,votive,vase,fruit,books,slats,art,planter,rug,leaf} from './decor.js';
export {grade};
const greens=['#718743','#7d9849','#91aa55','#536e39','#79904b','#98a964','#537645','#496435','#90a45c'];
const flowers=['#dc99a1','#fffaec','#a085be'];
function spray(style){
  return memo('spray'+style,()=>{
    if(style<=2)return leafSpray(style);
    const r=rng(style*643+774);
    return tex(canvas(320,320,(g,w,h)=>{
      // A few long stems break the outline. Feather both ends of a
      // spray, so successive tufts meet without a square dark edge.
      for(let i=0;i<58;i++){
        const spread=r()+r()-1;
        const x=(.50+spread*.423)*w,l=(.26+.73*r())*(1.-.566*Math.abs(spread)),y=h*(1.-l);
        const mx=(r()-.47)*136+spread*113,tip=y+Math.abs(mx)*.153;
        g.beginPath();g.moveTo(x,321);
        g.bezierCurveTo(x+.079*mx,241,x+.482*mx,y+5,x+mx,tip);
        g.bezierCurveTo(x+.512*mx+4,y+12,x+.079*mx+4.2,241,x+2.7,321);
        const tone=~~(160+r()*90),grad=g.createLinearGradient(0,h,0,y);
        grad.addColorStop(0,'#939676');grad.addColorStop(.64,'rgb('+tone+','+tone+','+tone+')');
        grad.addColorStop(1,'#faf2d1');g.fillStyle=grad;g.fill();
        if(style===4&&r()<.21){
          g.beginPath();g.ellipse(x+mx,tip,1.9+r()*.9,8+r()*12,mx/151,0,PI*2);g.fillStyle='#ffe9b7';g.fill();
        }
      }
    }),false);
  });
}
export function crownTexture(index,stage=6){
  if(stage===6)return spray(index);
  return memo('crown '+index+' '+stage,()=>leafSpray(index,stage/6));
}
function sprite(g,x,y,z,w,h,c,mode,a=0,b=0,crown=''){
  const m=material('brush'+mode+c+crown,{map:spray(mode),color:c,side:T.DoubleSide,alphaTest:.47,roughness:.97});
  m.userData.custom=mode<2?'leaves':mode===2?'hedge':'meadow';
  if(mode<2){m.userData.crown=mode;m.userData.branch=crown}
  const foliage=mode<3;
  const geo=memo(foliage?'leaf cluster':'leafplane',()=>{
    if(!foliage)return new T.PlaneGeometry(1,1);
    // Fold each spray around its twig, giving the canopy a round profile
    // and continuously changing light at grazing angles.
    const surface=new T.PlaneGeometry(1,1,2,2);
    const pos=surface.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setZ(i,.085-.319*(pos.getX(i)**2+pos.getY(i)**2));
    surface.computeVertexNormals();return surface;
  });
  const o=mesh(g,geo,m,x,y,z);o.scale.set(w,h,foliage?w:1);
  o.rotation.order='YXZ';o.rotation.y=a;o.rotation.x=b;return o;
}
export function tuft(g,x,y,z,h,r,flower=false){
  const tint=['#97ab57','#a6b55e','#9baa58','#a2b36e','#c7b967','#8c9f49'][~~(r()*6)];
  for(let i=0;i<3;i++){
    const s=h*(.865+.167*Math.sin(i*2.381+x*8.01+z*2.89));
    const o=sprite(g,x,y+s*.471,z,h*1.587,s,tint,flower?4:3,r()*.3+i*PI/3,(r()-.5)*.29);
    o.castShadow=false;
  }
}
function shrub(g,x,y,z,w,h,r,flower=null,short=false){
  const n=short?4:8;
  const seed=Math.floor(r()*2.9);
  for(let i=0;i<n;i++){
    const a=PI*i*2.399,b=1-i/n,k=greens[(i+seed)%7];
    sprite(g,x+Math.cos(a)*w*.16,y+h*(.37+.19*b),z+Math.sin(a)*w*.16,w*(.77+.34*r()),h*(.88+.15*r()),k,2,a,(r()-.5)*.62);
  }
  if(w>.26){
    const stalks=rng(317+Math.floor(Math.abs(107*x+152*z+78*h)));
    const twigs=w>.93?6:3;
    for(let i=0;i<twigs;i++){
      const a=i*2.399,d=w*(.14+.15*stalks());
      const base=[x+Math.sin(a)*.143*d,y-.022,z+Math.cos(a)*.19*d];
      const tip=[x+Math.sin(a)*d,y+h*(.333+.33*stalks()),z+Math.cos(a)*d];
      rod(g,M.bark,base,tip,Math.min(.025,w*.016),.0025,4);
    }
    if(y<grade+.01&&w>.81)shade(g,x,z,w*1.52,w*1.28,y+.009,.316);
  }
  if(flower)flowersInBed(g,x,y,z,w,h,Math.floor(r()*78219),flower,short?6:14);
}
function tree(g,x,z,h,seed,y=grade,nearby=false,birch=false,fruit=false){
  const r=rng(seed),p=group(g,x,y,z),fork=rng(seed+852),tips=[];
  const bark=birch?M.birch:M.bark,width=h*(birch?.0124:.0179);
  const tilt=(fork()-.5)*.056,lean=(fork()-.5)*.041;
  function stem(t){
    return [h*(tilt*t+.012*Math.sin(10*t)),h*t,h*(lean*t+.008*Math.sin(19*t))];
  }
  const spans=nearby?8:3;
  for(let i=0;i<spans;i++){
    const from=.738*i/spans,to=.738*(i+1)/spans;
    rod(p,bark,stem(from),stem(to),width*(i?1.02-.88*from:1.324),width*(1.015-.88*to),nearby?12:7);
  }
  if(nearby){
    for(let i=0;i<6;i++){
      const a=i*2.399+fork()*.42,length=width*(1.88+fork()*1.34);
      rod(p,bark,stem(.041),[Math.sin(a)*length,-.018,Math.cos(a)*length],width*.59,width*.13,6);
    }
    const root=width*3.93;
    cyl(p,'#493522',0,.007,0,root*.674,root,.022,31);
    shade(p,0,0,root*3.24,root*3.01,.021,.39);
    for(let j=0;j<39;j++){
      const a=j*2.399,d=(.72+fork()*.311)*root;
      const X=Math.cos(a)*d,Z=Math.sin(a)*d,l=fork()*.038;
      rod(p,j%2?'#657d37':'#7a8a43',[X,.002,Z],[X+Math.cos(a)*l,.023+fork()*.039,Z+Math.sin(a)*l],.004,.0002,3);
    }
  }
  if(birch)for(let i=0;i<13;i++){
    const t=.04+r()*.4,f=stem(t),a=i*2.399;
    const d=width*(1.006-.793*t);
    const scar=ball(p,'#645943',f[0]+Math.cos(a)*d,f[1],f[2]+Math.sin(a)*d,width*(.31+r()*.63),.004+r()*.012,.008,6);
    scar.rotation.y=1.57-a;
  }
  const twig=rng(seed*455+83);
  const count=nearby?15:10;
  for(let i=0;i<count;i++){
    const a=i*2.399+seed,progress=i/count,reach=h*(.09+.102*r()+.04*(1-progress)),startY=h*(.30+progress*.423);
    const X=Math.cos(a)*reach,Z=Math.sin(a)*reach,Y=startY+h*(.15+.081*r());
    const end=[X,Y,Z],bend=[X*.66+.018*h*Math.cos(a*2),startY+h*(.067+.036*fork()),Z*.66+.017*h*Math.sin(a)];
    const root=stem(startY/h);
    if(nearby){
      const arc=root.map((v,k)=>(v+bend[k])*.5);
      arc[1]-=.022*h;
      rod(p,bark,root,arc,width*.53,width*.42,9);
      rod(p,bark,arc,bend,width*.424,width*.291,8);
    }else rod(p,bark,root,bend,width*.46,width*.26,5);
    rod(p,bark,bend,end,width*.29,width*.105,nearby?6:5);
    const rad=h*(.111+r()*.079);
    for(let j=0;j<(nearby?13:7);j++){
      const b=j*2.399+seed,dx=Math.sin(b)*rad*.726*r(),dz=Math.cos(b)*rad*.726*r(),dy=rad*(r()-.423);
      const tint=greens[(i*3+j+(seed%7))%greens.length];
      const attached=j%(nearby?3:5)===0;
      const branch=(fruit?'fruit':'tree')+(attached?'Fork':'Spray');
      sprite(p,X+dx,Y+dy,Z+dz,rad*(1.07+r()*.58),rad*(.87+.84*r()),tint,(i+j)%2,b,1.215*(r()-.5),branch);
      if(attached){
        const position=[X+dx,Y+dy,Z+dz];
        const from=nearby&&j>3?end:bend;
        rod(p,bark,from,position,width*.164,width*.034,nearby?5:3);
        if(nearby){
          const tip=[X+dx+.065*h*Math.cos(b),Y+dy+.031*h,Z+dz+.065*h*Math.sin(b)];
          rod(p,bark,position,tip,width*.073,width*.021,4);
          tips.push(tip);
          // Independent fork angles break up the bare tree silhouette.
          for(const s of [-1,1]){
            const a=b+s*(.42+.9*twig()),e=h*(.022+.051*twig());
            const node=tip.map((value,k)=>.59*value+.41*position[k]);
            const point=[node[0]+Math.cos(a)*e,node[1]+h*(.013+.042*twig()),node[2]+Math.sin(a)*e];
            rod(p,bark,node,point,width*.049,width*.009,4);
            const spur=point.map((value,k)=>.48*value+.52*node[k]);
            rod(p,bark,spur,[point[0]+e*.51*Math.sin(a),point[1]+.014*h,point[2]-e*.37*Math.cos(a)],width*.028,width*.006,3);
          }
        }
      }
    }
  }
  shade(p,0,0,h*.89,h*.70,.011,.28);
  return {p,tips};
}

// In the outlook beyond the surveyed streets, stagger successive copses
// in depth. Silhouettes remain world-anchored when walking or orbiting.
// Distant trees only need a handful of sprays, and keep their winter state.
function fitsBackground(x,z){
  const route=([dx,dz])=>contains(approach,x+dx,z+dz)||perimeterPaths.some(run=>contains(run,x+dx,z+dz));
  if([[0,0],[-1.45,0],[1.45,0],[0,-1.45],[0,1.45]].some(route))return false;
  return !existing.some(([xx,zz,w,d])=>Math.hypot(x-xx,z-zz)<Math.hypot(w,d)*.5+1.9);
}
function treeLine(g){
  const r=rng(30743);
  for(let i=0;i<128;i++){
    const t=i*2.39996323,radius=111+24*r(),x=-19+radius*Math.cos(t),z=23+radius*Math.sin(t);
    if(z>80&&x> -65&&x<43||!fitsBackground(x,z))continue;
    const y=grade-.037,h=4.4+r()*7.81+.96*Math.cos(t*7.4),breadth=h*(.207+.214*r());
    const trunk=rod(g,M.bark,[x,y,z],[x+.07,y+h*.70,z+.02],h*.016,h*.006,4);
    trunk.castShadow=false;
    for(let k=0;k<8;k++){
      const a=k*2.399+t,spread=breadth*(.639-.53*k/8);
      const height=h*(.321+.521*k/8),width=breadth*(1.56-.361*k/8);
      const o=sprite(g,x+Math.cos(a)*spread,y+height,z+Math.sin(a)*spread,width,h*.5,
        greens[(i*3+k)%greens.length],(i+k)%2,a,.64*r()-.32);
      o.castShadow=false;
    }
  }
  // Low, irregular treetops beyond the last plotted road. Seen down
  // the access road as an edge to the field, not a row along the loop.
  for(let i=0;i<56;i++){
    const x=-54+r()*112,z=132+r()*14+Math.min(0,x)*.322;
    const h=7.1+r()*7.8+1.18*Math.sin(x*.483);
    if(!fitsBackground(x,z))continue;
    for(let j=0;j<7;j++){
      const a=i+j*2.39;
      const o=sprite(g,x+Math.cos(a)*h*.19,grade+h*(.337+j*.066),z+Math.sin(a)*h*.19,h*.75,h*.535,greens[(i*3+j)%7],j%2,a*.831,(r()-.5)*.77);
      o.castShadow=false;
    }
  }
  // Across the ditch and beyond the plotted area only the distant
  // silhouettes are inferred. Leave the low foreground visibly open.
  for(let i=0;i<38;i++){
    const x=-76+i*3.65,z=-44-r()*22;
    tree(g,x,z,5+r()*6,2845+i,grade-.023,false,i%4===0);
    if(i%3)shrub(g,x,grade-.03,z+.8,3.8,2.1+r(),r,null,true);
  }
}
// A continuous planted centre line gives clipped foliage a soft edge. Use
// the same mitred corners as the site drawing, including the short return.
function hedgeRun(g,points,width,r,height=.88,young=false){
  const variations=['#4f6837','#577039','#69813f','#5b7136','#506633','#5e783d','#758d46'];
  const w=young?width*.72:width;
  for(let j=1;j<points.length;j++){
    const [x,z]=points[j-1],[X,Z]=points[j];
    const len=Math.hypot(X-x,Z-z),angle=Math.atan2(z-Z,X-x)*180/PI;
    const p=group(g,(x+X)/2,grade,(z+Z)/2,angle);
    if(!young&&j>1){
      // Fill the small wedge between the two runs with live foliage.
      shrub(g,x,grade,z,width*1.094,height*.931,r,null,false);
      for(let k=0;k<8;k++){
        const a=k*PI/4;
        sprite(g,x+.46*width*Math.sin(a),grade+.459*height,z+.46*width*Math.cos(a),.413,.918*height,variations[k%6],2,a,-.061);
      }
    }
    const y=young?.476:height,pitch=young?.382:.173;
    const count=Math.ceil(len/pitch);
    shade(p,0,0,len*1.49+.26,w*2.15,.009,.32);
    const base=~~(x*1527+z*381+X*120);
    const woodRand=rng(Math.abs(base)+503);
    if(!young){
      leafyCore(p,len,w,y,base);
      box(p,M.bark,0,.009,0,len-.046,.022,w*.725,.01);
      for(let j=0;j<len/.314;j++){
        const along=((j+.5)/Math.ceil(len/.314)-.5)*len;
        const dz=(woodRand()-.5)*w*.421;
        const fork=[along+.031*(woodRand()-.5),.115+.084*woodRand(),dz];
        rod(p,M.bark,[along,.012,dz],fork,.021,.014,5);
        for(const s of [-1,1]){
          const tip=[along+s*.116,.274+woodRand()*.21,s*w*(.249+.242*woodRand())];
          rod(p,M.bark,fork,tip,.01,.004,4);
        }
      }
      leafyEdge(p,len,w,y,base);
    }
    for(let i=0;i<count;i++){
      const u=((i+.5)/count-.5)*len;
      const {crest,spread,drift}=hedgeShape(u,base,len);
      const h=y*crest*(young?.731+.38*r():.95+.082*r());
      if(young){
        shrub(p,u,0,0,w*.84,h,r);
        rod(p,'#685740',[u,0,0],[u+.023,h*.72,0],.022,.009,5);
      }else{
        for(const s of [-1,1]){
          const v=w*s*spread*(.449+.029*r());
          sprite(p,u,.386*h,v+drift,.485,.736*h,variations[~~(r()*6)],2,r()*.58-.29,.16*s);
          sprite(p,u,.694*h,.934*v+drift,.431,.55*h,variations[1+~~(r()*6)],2,r()*.72-.36,-.23*s);
          sprite(p,u,.901*h,v*.62+drift,.484,Math.min(.57,w*.806),variations[1+~~(r()*6)],2,r()*1.8-.9,s*(1.12+r()*.292));
        }
        const span=Math.min(w*1.08,len-2*Math.abs(u)+.14);
        const angle=(r()-.5)*Math.min(1,span/w)*.857;
        sprite(p,u,h*.937+Math.sin(u*5.25)*.017,drift,span,w*spread*.95,variations[1+~~(r()*6)],2,angle,PI/2-.117);
      }
    }
    if(!young)for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const a=j*2.399;
        const {crest}=hedgeShape(s*len*.5,base,len);
        sprite(p,s*(len*.5+.016+.019*Math.cos(a)),y*crest*(.483+.22*Math.sin(a)),.203*w*Math.cos(a),w*.848,y*crest*.816,variations[(j+1)%6],2,PI/2+.24*Math.cos(a),.16*Math.sin(a));
      }
    }
  }
}
function pavers(g,b,n,m){
  const w=(b.X-b.x)/n,d=(b.Z-b.z)/m,r=rng(33193);
  block(g,'#787066',b.x,b.z,b.X,b.Z,grade-.016,grade+.026);
  const tones=['#d0cdc5','#d6d2c9','#cecac2','#d3cfc6','#cdcac0'].map(c=>
    material('paving'+c,{color:c,map:M.render.map,roughness:.79,bumpMap:M.render.map,bumpScale:.0054},[.62,.692]));
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const slab=box(g,tones[Math.floor(tones.length*r())],b.x+(i+.5)*w,grade+.002+r()*.0014,b.z+(j+.50)*d,w-.005,.064,d-.005,.005,2);
    slab.userData.grainOffset={x:r(),y:r()};
  }
}
export function drive(g,{parking,frontPath,apron}){
  foundations(g,grade,{parking,frontPath});
  block(g,M.asphalt,parking.x,parking.z,parking.X,parking.Z,grade-.062,grade+.008);
  pavers(g,frontPath,4,13);pavers(g,apron,7,2);
  box(g,M.render,3.051,-.131,11.514,1.674,.197,.604,.014,2);
  box(g,M.render,3.053,-.129,11.958,1.688,.107,.296,.009,2);
  const coir=material('coir mat',{map:cloth('#a88b67',true).map,color:'#a88259',roughness:.976},[.085,.102]);
  box(g,M.blackMetal,3.055,-.029,11.558,.935,.007,.413,.003);
  box(g,coir,3.055,-.019,11.558,.924,.018,.4,.006);
  for(let i=0;i<20;i++)box(g,cloth('#836444',true),2.621+i*.046,-.009,11.558,.009,.006,.374,.002);
  seam(g,cloth('#765739',true),3.055,-.01,11.558,.906,.382,.012,.004);
  for(const z of [11.799,12.096])box(g,'#827e75',3.051,z>12?-.095:-.055,z,1.652,.008,.006,.002);
}
function streetside(g,near,back){
  const r=rng(60921);
  const compact=(x,z,w,h)=>shrub(g,x,grade-.023,z,w,h,r,null,true);
  // A low verge follows the outside of the parking bays. Varied gaps
  // preserve a sightline from the living room across to the tree line.
  for(let i=0;i<26;i++){
    const u=i/25,x=34.42+u*1.351+.18*r(),z=-5.94+u*17.27;
    compact(x,z,1.138+r()*.557,.968+.21*Math.sin(5.3*z)+.373*r());
  }
  for(let i=0;i<26;i++){
    const x=12.32+i*.847;
    compact(x,-6.268-r()*.11,1.382,.792+r()*.54);
  }
  for(let i=0;i<4;i++)shrub(g,-2.015+i*.534,grade,16.804,.879,.662+.13*r(),r);
  for(const x of [-24.2,-48.245]){
    for(let j=0;j<10;j++)shrub(g,x,grade,11.637+.56*j,.885,.64+.179*r(),r,null,true);
    for(const dir of [-1,1])for(let j=0;j<4;j++)shrub(g,x+dir*(.438+j*.496),grade,16.85,.878,.78+.095*r(),r,null,true);
  }
  for(let j=0;j<54;j++)shrub(g,-14.78+r()*5.13,grade+.058,17.33+r()*1.34,.53+r()*.27,.133+r()*.179,r,null,true);
  // Individual street trees and planted noses on the drawing.
  tree(g,-12.18,18.085,5.86,617,grade+.065,true);
  for(const [i,[x,z]] of [[-9.83,15.48],[-14.43,15.62],[-33.83,15.42],[-38.47,15.37],[-57.77,15.63],
    [-64.41,67.1],[-51.35,56.67],[-44.27,68.79],[12.68,74.55],[2.28,90.68]].entries())
    tree(g,x,z,4.14+.92*r(),811+i,grade+(i>=7?.065:0),i===0);
  // Low grasses in the undeveloped field. Keep the mouths of all
  // driveways clear. No planting belt or houses across from this plot.
  for(let i=0;i<930;i++){
    const x=-12.69+r()*19.17,z=23.43+r()*39.86;
    if(z<27&&x>2.91||x>4.65&&z<32)continue;
    const clump=.67+.29*Math.sin(x*1.29+z*.236)+.27*Math.cos(z*1.81-x*.359);
    tuft(back,x,grade-.028,z,(.087+r()*.198)*clump,r,i%4===0);
  }
}
export function setting(g,near=g,back=g){
  const r=rng(981);
  grass(near,grade-.003);
  roadside(g,grade);
  streetside(g,near,back);
  treeLine(back);
  floor(g,M.lawn,-340,-340,340,340,grade-1.42).castShadow=false;
  polygonSlab(g,M.lawn,[[-230,-5.81],[230,-5.81],[230,260],[-230,260]],grade-.092,grade-.022,[pond]).castShadow=false;
  retentionPond(back,pond,tuft,shrub);
  floor(g,M.lawn,-61.77,-5.81,12.42,17.21,grade);
  floor(g,M.lawn,-230,-260,230,-22.84,grade-.022);
  floor(g,M.lawn,-230,-22.84,channel[0],-5.81,grade-.022);
  floor(g,M.lawn,channel[1],-22.84,230,-5.81,grade-.022);
  quarter(g,back,grade,shrub);
  // Chamfer at 120, then a short radius into the access loop.
  function kerb(x,z,X,Z){
    const len=Math.hypot(X-x,Z-z),p=group(g,(x+X)/2,grade,(z+Z)/2,Math.atan2(z-Z,X-x)*180/PI);
    const n=Math.ceil(len/1.26),w=len/n;
    for(let j=0;j<n;j++)box(p,M.render,(j+.5-n*.5)*w,.027,0,w-.006,.096,.109,.009);
  }
  kerb(7.86,17.239,11.912,11.49);kerb(11.912,11.49,11.912,-5.81);
  const level=bank(g,grade,tuft);
  meadow(near,grade-.022,level);
  for(let i=0;i<298;i++){
    const x=-49+r()*82,z=-7.55-r()*13.84;
    if(Math.abs(z+15.34)<.72)continue;
    tuft(back,x,level(x,z)-.017,z,.116+r()*.291,r,i%3===0);
  }
  // The garden plots have a planted strip on the descending bank,
  // beyond the level lawn. The broad swale lies well behind that strip.
  for(let i=0;i<77;i++){
    const x=-59.27+i*.911;
    const {z,spread,h}=bankShrubs;
    shrub(g,x,level(x,z)-.042,z+r()*.066,spread,h+.172*(r()-.5),r,null,true);
  }
  // Soft, irregular copse beyond the far bank. Its location and species
  // illustrate a possible backdrop without filling the open land.
  for(let j=0;j<13;j++){
    const x=-32+j*5.41+r()*1.41,z=-25-r()*6;
    if(!(x> -3&&x<10))tree(back,x,z,4.13+3.99*r(),439+j,grade-.022,false,j%3===0);
  }
  for(let j=0;j<21;j++)tree(back,44.88+r()*1.69+.077*j*4.68,-4+j*4.68,5.72+3.19*r(),354+j,grade-.022);
}
export function yard(g,c){
  const stage=plantingAt(c);
  // An edit on one edge should leave all the other beds unchanged.
  for(const [j,b] of extHedges.entries()){
    if(!visibleHedge(b,c))continue;
    const x=(b.x+b.X)/2,z=(b.z+b.Z)/2,w=b.X-b.x,d=b.Z-b.z;
    hedgeRun(g,w>d?[[b.x,z],[b.X,z]]:[[x,b.z],[x,b.Z]],Math.min(w,d),rng(9475+173*j),edgeHeight(b,c),edgeHeight(b,c)===.476);
  }
  if(c.southHedge!==2)hedgeRun(g,[[7.1,16.81],[7.61,16.81],[11.465,11.34],[11.465,.59]],.79,rng(8254),hedgeHeight(c),hedgeHeight(c)===.476);
  if(c.path)for(const [x,z] of sidePath)box(g,M.render,x,grade+.005,z,.52,.049,.42,.023);
  if(c.sideBed){
    const r=rng(3142);
    block(g,'#665239',10.49,.95,11.07,10.89,grade-.023,grade+.024,.017);
    for(let i=0;i<24;i++){
      const z=1.18+.41*i;
      if(c.sideBed===1&&i%2===0)shrub(g,10.77,grade,z,.56*Math.min(1,stage.spread),.642*stage.bed,r,flowers[c.green],true);
      tuft(g,10.694+r()*.168,grade,z-.086,(.35+r()*.32)*stage.bed,r,c.sideBed===2);
    }
  }
  windfall(g,grade,c.tree);
  if(c.tree){
    const {p,tips}=tree(g,1.481,-4.692,3.496*stage.tree,682,grade,true,false,true);
    if(c.maturity===0){
      for(const s of [-1,1]){
        const stake=wood('#987751',true);
        disc(g,stake,1.481+s*.219,grade+.537,-4.692,.023,1.11,14);
        curve(g,'#6d6c49',[[1.481+s*.219,grade+.968,-4.692],[1.511+s*.131,grade+.933,-4.712],[1.508,grade+.948,-4.687]],.007,10,5);
      }
    }
    const buds=rng(7927),clusters=[...tips];
    for(const tip of tips){
      const [x,y,z]=tip,az=Math.atan2(z,x);
      for(const s of [-1,1]){
        const a=az+s*(.39+buds()*.81),d=.101+buds()*.17;
        const end=[x+d*Math.cos(a),y+buds()*.19-.057,z+d*Math.sin(a)];
        rod(p,M.bark,tip,end,.0047,.00166,4);
        clusters.push(end);
      }
    }
    flowersInBed(p,0,0,0,0,0,463,'#ffe7e5',0,clusters);
    const fruitFinish=color=>{
      const m=material('apple tree '+color,{color,roughness:.65});
      m.userData.custom='harvest';return m;
    };
    const red=fruitFinish('#b8543e'),gold=fruitFinish('#c59533'),twig=fruitFinish('#664328');
    const seed=rng(245);
    for(let i=0;i<stage.fruit;i++){
      const [x,y,z]=tips[(13*i+9)%tips.length],l=.057+seed()*.079;
      const apple=ball(p,i%4?red:gold,x+.009,y-l,z,.034,.035,.034,10);
      apple.rotation.z=seed()*.61;
      rod(p,twig,[x+.009,y-l+.023,z],[x,y,z],.0024,.0018,5);
    }
  }
  if(c.growth===0){
    const r=rng(349);
    for(let i=0;i<18;i++){
      const x=3.032+i*.331;
      const tint=flowers[c.green];
      shrub(g,x,grade,-5.1+r()*.09,.645*stage.spread,(.516+r()*.433)*stage.bed,r,i%3?tint:null,true);
      tuft(g,x+.12,grade,-4.815,(.428+r()*.22)*stage.bed,r);
    }
  }
}
export function deckBoards(g,c){
  const r=rng(81);
  block(g,'#71543b',deck.x,deck.z,deck.X,deck.Z,-.174,-.094);
  const width=deck.Z-deck.z;
  const screw=material('deck screws',{color:'#777468',metalness:.478,roughness:.48});
  const board=deckPalettes[c.deckFinish];
  for(let i=0;i<24;i++){
    const d=width/24,z=deck.z+d*(i+.5);
    let x=deck.x;
    const lens=i%2?[2.94,3.54,4]:[4.12,3.54,3.1];
    for(const len of lens){
      const X=Math.min(deck.X,x+len);
      const tone=board[Math.floor(r()*board.length)];
      const plank=block(g,wood(tone,false,'deck'),x+.003,deck.z+d*i+.0025,X-.002,deck.z+d*(i+1)-.0025,-.101,-.044,.0031);
      plank.userData.pick='f:deckFinish';
      plank.userData.grainOffset={x:r(),y:r()};
      x=X;
    }
    // Twin flush screw heads pick out the joists, including each end.
    for(let j=0;j<=17;j++)for(const s of [-1,1]){
      const x=deck.x+.027+(deck.X-deck.x-.054)*j/17;
      disc(g,screw,x+(r()-.5)*.004,-.0439,z+s*.037,.00355,.0008,6).castShadow=false;
    }
  }
  for(const z of [deck.z+.012,deck.Z-.014]){
    box(g,wood(board[3],false,'deck'),(deck.x+deck.X)*.5,-.151,z,deck.X-deck.x,.108,.023,.003);
  }
  box(g,wood(board[0],false,'deck'),deck.X-.012,-.151,(deck.z+deck.Z)*.5,.024,.108,width,.003);
  for(const timber of terraceScreen)box(g,M.screen,...timber);
}
export function stringLights(g,c){
  if(!c.lights)return;
  const bulb=material('opal festoon',{color:'#eee9d9',emissive:'#ffce88',emissiveIntensity:1.55,roughness:.212});
  bulb.userData.custom='festoon';
  for(let i=0;i<3;i++){
    const x=.14+4.817*i;
    disc(g,M.blackMetal,x,1.186,-3.235,.022,2.411,12);
    if(i===2)continue;
    const pt=t=>[x+t*4.817,2.37-.252*Math.sin(t*PI),-3.235];
    curve(g,M.blackMetal,[pt(0),pt(.25),pt(.5),pt(.75),pt(1)],.006,20,5);
    for(let j=0;j<9;j++){
      const [x,y,z]=pt((j+.5)/9);
      disc(g,M.black,x,y-.029,z,.013,.067,10);
      disc(g,M.blackMetal,x,y-.054,z,.021,.024,12);
      ring(g,M.black,x,y-.064,z,.019,.0028,false,12);
      ball(g,bulb,x,y-.094,z,.035,.043,.035,13);
    }
  }
}
export function raised(g,p,c){
  const {w,d}=p;
  const stage=plantingAt(c);
  const veg=p.k==='veg',h=veg?.425:.394,r=rng(Math.abs(p.id.length*77));
  for(let i=0;i<4;i++){
    box(g,i%2===0?M.screen:M.ash,0,h/4*(i+.5),0,w,h/4-.006,d,.006);
  }
  box(g,'#554234',0,h,0,w-.074,.013,d-.063);
  shade(g,0,0,w*1.49,d*1.41,.006,.326);
  for(let i=0;i<6;i++){
    const x=(i/5-.5)*w*.813;
    if(veg){
      for(const s of [-1,1])shrub(g,x,h,d*.191*s,w*.266*stage.spread,(.233+r()*.266)*stage.bed,r,(i%3===0&&s===1)?flowers[c.green]:null,true);
    }else if(p.id==='herbs')tuft(g,x,h,0,(.285+r()*.273)*stage.bed,r,true);
    else shrub(g,x,h,0,.354*stage.spread,(.234+r()*.185)*stage.bed,r,flowers[c.green],true);
  }
}

