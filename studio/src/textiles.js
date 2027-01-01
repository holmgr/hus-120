import * as T from 'three';
import {rng} from './random.js';
import {clamp} from './site.js';

// Short arcing creases, measured in metres. A ridge has a neighbouring
// trough and tapers at both ends. Use a little spatial index here as the
// fabric is sampled again for rolled trims, stitches and layered covers.
export function creases(width,height,seed,groups){
  const random=rng(seed),bins=new Map(),dx=16;
  const key=(x,y)=>x+512*y;
  for(const [count,len,spread,heightScale,bias] of groups){
    for(let i=0;i<count;i++){
      const x=random()*width,y=random()*height;
      const a=bias==null?random()*Math.PI:bias+(random()-.5)*1.1;
      const l=len*(.52+.69*random()),r=spread*(.59+.69*random());
      const fold={x,y,cs:Math.cos(a),sn:Math.sin(a),l:1/l,r:1/r,
        lift:heightScale*(random()>.32?1:-1)*(.46+.54*random()),bend:(random()-.5)*3.1};
      const cross=4*r;
      const bx=Math.abs(fold.cs)*l+Math.abs(fold.sn)*cross,by=Math.abs(fold.sn)*l+Math.abs(fold.cs)*cross;
      for(let j=Math.floor(dx*(y-by));j<=Math.floor(dx*(y+by));j++){
        for(let k=Math.floor(dx*(x-bx));k<=Math.floor(dx*(x+bx));k++){
          const cell=key(k,j);
          if(!bins.has(cell))bins.set(cell,[]);
          bins.get(cell).push(fold);
        }
      }
    }
  }
  return (u,v)=>{
    const x=u*width,y=v*height;
    let delta=0;
    const bin=bins.get(key(Math.floor(x*dx),Math.floor(y*dx)));
    if(bin)for(const f of bin){
      const X=x-f.x,Y=y-f.y,q=(X*f.cs+Y*f.sn)*f.l;
      if(Math.abs(q)>1)continue;
      const t=(Y*f.cs-X*f.sn)*f.r+f.bend*q*q;
      if(Math.abs(t)>2.5)continue;
      const envelope=1-q*q;
      delta+=f.lift*envelope*envelope*((1-1.6*t*t)*Math.exp(-1.6*t*t));
    }
    return delta;
  };
}

// A sewn seam draws the cloth inward, with creases radiating from
// individual tension points. They die out toward the centre of a cushion.
export function gathers(width,depth,seed,count=Math.round(width/.043)){
  const random=rng(seed);
  const darts=Array.from({length:count},(_,i)=>({
    x:(i+.12+.76*random())*width/count,slope:(random()-.5)*.81,
    l:depth*(.34+.87*random()),w:.008+random()*.016,a:(random()-.38)*.022
  }));
  return (u,d)=>{
    if(d>depth*1.22)return 0;
    let height=0;
    for(const f of darts){
      if(d>f.l)continue;
      const t=(u*width-f.x-d*f.slope)/(f.w+.092*d);
      if(Math.abs(t)<2.45)height+=f.a*(1-d/f.l)**1.35*(1-2*t*t)*Math.exp(-1.5*t*t);
    }
    return height;
  };
}

export function stitched(geometry,nx,ny,value){
  const color=new Float32Array((nx+1)*(ny+1)*3);
  let i=0;
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
    const c=clamp(value(x/nx,y/ny),.3,1.3);
    color[i++]=c;color[i++]=c;color[i++]=c;
  }
  geometry.setAttribute('color',new T.BufferAttribute(color,3));
}


// Map a material-space rectangle onto a rounded mattress. The head turn,
// folded blanket and piping all use this same surface, including the drop
// at the two bottom corners. A sofa bed has a boxed-in, shorter cover.
export function coverShape(w,d,tucked=false,relaxed=false){
  const width=w+(tucked?-.052:relaxed?.402:.277);
  const length=d-(tucked?.663:relaxed?.418:.481);
  const rumple=creases(width,length,516,[[14,.486,.106,.0095],[43,.292,.049,.0089],[72,.197,.021,.00561]]);
  const sideTuck=gathers(length,.227,1224),footTuck=gathers(width,.242,147);
  const roll=(x,lip,r)=>{
    if(tucked)return [x,0,0];
    const over=Math.max(0,x-lip),angle=Math.min(Math.PI*.5,over/r),hang=Math.max(0,over-r*Math.PI*.5);
    return [Math.min(x,lip)+Math.sin(angle)*r+hang*.036,r*(1-Math.cos(angle))+hang,Math.sin(angle)];
  };
  const bend=(x,w)=>Math.exp(-((x/w)**2));
  function path(u,v,inset=0){
    const a=2*u-1,sign=Math.sign(a);
    const ex=Math.min(u,1-u)*width,ez=(1-v)*length;
    const lip=Math.min(ex,ez,v*length);
    const x=(u-.5)*width+.010*Math.sin(12*v+u*5)+.004*Math.sin(27*v-8*u);
    const z=-d*.5+.595+length*v+(.014*Math.cos(u*11-.8)+.008*Math.sin(u*19-v*2))*(tucked?.35:1)
      +.033*Math.sin(u*6+.5)*Math.exp(-7*v);
    const edge=roll(Math.abs(x),w/2-.075,.101),foot=roll(z,d/2-.075,.108);
    const hang=Math.hypot(edge[1],foot[1]);
    const gather=sideTuck(a>0?v:1-v,ex)+footTuck(u,ez);
    const broad=.007*Math.sin(11*u+5*v+.63)*Math.cos(6*v+1.6)+.0065*Math.cos(8*v-7*u);
    const pinch=.008*bend(a+.041*Math.sin(4*v)-.04,.126);
    const top=.021*bend(v-.029-.022*Math.sin(u*6),.072)-.013*Math.exp(-lip*33);
    // Folds fan out of a tucked corner. Long shallow channels give way
    // to shorter, stronger pleats as the duvet hangs past the support.
    const tension=ex-ez*(1.02+.246*sign)+.025*Math.cos(8*ez);
    const fan=(.021*bend(tension,.068)-.014*bend(tension-.054,.041)+
      .009*bend(tension+.124,.034))*bend(ex+ez,.69);
    const corner=edge[2]*foot[2],dogEar=corner*(.003+.015*bend(ex-ez,.082));
    const fill=clamp((relaxed?1.27:.902)*(broad+rumple(u,v)+gather+fan)+top-pinch,-.037,.066)-inset;
    const nose=.011*Math.cos(29*v+3*a+Math.sin(13*v))+.006*Math.sin(61*v+2*u);
    const end=.009*Math.cos(29*u+6*v)+.005*Math.sin(53*u-2*v);
    const y=.656-hang+fill*(1-.83*Math.max(edge[2],foot[2]))-.016*corner;
    return [sign*(edge[0]+edge[2]*(.61*nose+.51*fill-inset*.43)+dogEar),y,
      foot[0]+foot[2]*(.68*end+.48*fill-inset*.46)+dogEar*.84];
  }
  return {width,length,path};
}

// Each button gathers two diagonals. The pinch narrows between buttons,
// with a slight roll of cloth either side of the drawn-in thread.
export function tuftRelief(u,v){
  const y=(v+.172)/.528,x=u*4.5;
  const edge=clamp((1-Math.abs(u))*10,0,1)*clamp((1-Math.abs(v))*12,0,1);
  const dx=x-.5*Math.round(y),dy=y-Math.round(y);
  const dist=t=>Math.abs(t-Math.round(t));
  const hollow=Math.exp(-63*dist(dx)**2-84*dy*dy);
  const lip=Math.exp(-16*dist(dx)**2-27*dy*dy);
  function seam(t){
    const d=dist(t),strength=.46+.54*lip;
    return strength*(Math.exp(-420*d*d)-.27*Math.exp(-1250*(d-.073)**2));
  }
  const kink=.016*Math.sin(6.283*y)*Math.sin(1.71*x+.87*y);
  const crease=seam(x+y*.5+kink)+seam(x-y*.5-kink);
  const puff=Math.sin(Math.PI*(x+y*.5))**2*Math.sin(Math.PI*(x-y*.5))**2;
  return {offset:edge*(.011+.008*puff-.010*crease-.017*hollow-.008*lip),
    light:1-edge*(.161*crease+.129*hollow+.033*lip)};
}
