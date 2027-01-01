import {section,channel,bankLevel,basin} from './terrain.js';
import * as T from 'three';
import {M,canvas,tex,material,rng} from './materials.js';
import {group,mesh,memo,patch,disc,ring,box,shade} from './geometry.js';
import {PI,deck,shed} from './site.js';

// Small crushed stones. The repeating base supplies the detail at a
// distance. Individually shaded chips break the edge at walking height.
function aggregate(){
  return memo('washed shingle',()=>{
    const r=rng(65018);
    const texture=tex(canvas(768,768,(c,w,h)=>{
      c.fillStyle='#847868';c.fillRect(0,0,w,h);
      const stone=(x,y,n,angle,size,axis,outline)=>{
        c.beginPath();
        for(let i=0;i<n;i++){
          const a=angle+2*PI*i/n,d=outline[i]*size;
          const X=x+d*Math.cos(a),Y=y+axis*d*Math.sin(a);
          if(i)c.lineTo(X,Y);else c.moveTo(X,Y);
        }
        c.closePath();c.fill();
        c.strokeStyle='#36352988';c.lineWidth=.85;c.stroke();
      };
      for(let j=0;j<5580;j++){
        const x=r()*w,y=r()*h,angle=r()*PI,n=5+Math.floor(4*r());
        const size=4.5+r()**1.54*12.7,axis=.54+.62*r();
        const value=Math.floor(119+112*r()),tone=18*(r()-.53);
        const grad=c.createLinearGradient(x-size*.32,y-size*.85,x+size*.49,y+size);
        grad.addColorStop(0,`rgb(${value+11+tone},${value+9},${value-tone})`);
        grad.addColorStop(.63,`rgb(${value+tone},${value-6},${value-tone-11})`);
        grad.addColorStop(1,`rgb(${value*.64},${value*.612},${value*.58})`);
        c.fillStyle=grad;
        const outline=Array.from({length:n},()=>.64+r()*.62);
        stone(x,y,n,angle,size,axis,outline);
        if(x<22||x>w-22||y<22||y>h-22){
          for(const [a,b] of [[-w,0],[w,0],[0,-h],[0,h]]){
            if(Math.abs(x+a-w*.5)>w*.5+22||Math.abs(y+b-h*.5)>h*.5+22)continue;
            c.save();c.translate(a,b);stone(x,y,n,angle,size,axis,outline);c.restore();
          }
        }
      }
    }));
    return material('fine gravel',{map:texture,bumpMap:texture,bumpScale:.006,roughness:.879,side:T.DoubleSide});
  });
}

// +z in the strip's own coordinates faces the grass. The profile rises
// slightly from the bed, then feathers into irregular verge stones.
function band(g,base,x,z,X,Z,width,seed){
  const len=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x)*180/PI;
  const r=rng(seed),p=group(g,x,base,z,a);
  const height=[.008,.015,.017,.013,.004];
  const skin=patch(p,aggregate(),Math.ceil(len/.041),4,(u,v)=>{
    const x=u*len,rough=.008*Math.sin(x*9.38+seed)+.009*Math.sin(x*28.3)+(r()-.5)*.021;
    return [x,height[v*4]+.004*(r()-.5),-.006+v*(width+rough*v)];
  },[len/.71,width/.71],true);
  skin.castShadow=false;
  const pos=[],col=[],idx=[],tint=new T.Color(),tones=['#786f65','#b0aaa3','#a49480','#9d8b7a','#bcb7ad','#ccccc5','#a29b90','#8d887e','#786f62'];
  for(let i=0;i<Math.floor(len*168);i++){
    const sx=r()*len,v=r()<.475?.89+.33*r():.961*r();
    const sz=v*width,sy=v>1.035?.002:.014+.002*Math.sin(v*3.1);
    const size=.004+.012*r(),ang=PI*2*r(),k=pos.length/3;
    tint.set(tones[Math.floor(tones.length*r())]);
    pos.push(sx+size*.153,sy+size*(.32+.41*r()),sz);
    col.push(tint.r,tint.g,tint.b);
    for(let j=0;j<5;j++){
      const radius=size*(.78+.48*r()),theta=ang+j*1.256637;
      pos.push(sx+Math.cos(theta)*radius,sy-.002,sz+Math.sin(theta)*radius*.798);
      const mul=.536+r()*.303;
      col.push(tint.r*mul,tint.g*mul,tint.b*mul);
      idx.push(k,k+1+(j+1)%5,k+1+j);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
  mesh(p,geo,material('loose chips',{vertexColors:true,roughness:.921})).castShadow=false;
}
export function foundations(g,grade,{parking,frontPath}){
  const runs=[
    [8.606,11.39,8.606,-.345,.183],
    [.006,11.226,frontPath.x,11.226,.164],
    [parking.X,11.226,8.606,11.226,.164],
    [deck.X,deck.z+.004,deck.x,deck.z+.004,.145],
    [shed.X,shed.z+.004,shed.x,shed.z+.004,.119],
    [shed.x+.005,-.336,shed.x+.005,shed.Z,.12],
    [shed.x-.115,shed.Z-.012,shed.X,shed.Z-.012,.116]
  ];
  for(const [i,s] of runs.entries())band(g,grade,...s,6482+531*i);
  // Drain shoes sit below the street-side outlets, in the stone bed.
  for(const x of [8.55,-.048]){
    const p=group(g,x,grade,11.462);
    disc(p,M.render,0,.026,0,.126,.055,24);
    disc(p,'#494c40',0,.055,0,.098,.005,24);
    ring(p,M.steel,0,.059,0,.096,.008,false,20);
    for(let i=-3;i<=3;i++)box(p,'#7e7b73',i*.022,.06,0,.009,.012,2*Math.sqrt(.0088-(i*.022)**2));
    shade(p,0,0,.43,.43,.019,.37);
  }
  // Narrow, dark expansion gaps between the pavers and blacktop.
  for(const [x,z,X,Z] of [[parking.x+.004,parking.z-.003,parking.x+.004,parking.Z-.001],[parking.x+.004,parking.z+.006,parking.X,parking.z+.006]]){
    box(g,'#57504a',(x+X)/2,grade+.011,(z+Z)/2,X-x+.013,.009,Z-z+.013);
  }
}
export function roadside(g,grade){
  const m=aggregate();
  patch(g,m,48,1,(u,v)=>[u*17.24-13.84,grade-.011-v*.006,22.71+v*(.48+.054*Math.sin(91*u))],[54.1,.704],true);
  for(const s of [-1,1])patch(g,m,86,1,(u,v)=>[10.413+u*60*.0775+s*(2.76+v*(.53+.066*Math.sin(69*u))),grade-.012-v*.007,27+60*u],[71,.691],s<0);
}

function waterSurface(r){
  return tex(canvas(384,192,(c,w,h)=>{
    c.fillStyle='#748277';c.fillRect(0,0,w,h);
    for(let i=0;i<2350;i++){
      const x=r()*w,y=r()*h;
      c.fillStyle=r()<.5?'#b9d1da4d':'#2e4e4669';
      for(const dx of x<18?[0,w]:x>w-18?[0,-w]:[0]){
        c.beginPath();c.ellipse(x+dx,y,2+r()*13,.4+r(),.04-.08*r(),0,PI*2);c.fill();
      }
    }
  }));
}

// The plotted drainage line is east of the garden. Its exact cross
// section, water level and low planting are illustrative. Keep both
// edges level with the adjoining land, even where the bank varies.
export function bank(g,grade,tuft){
  const count=920,position=u=>u*(channel[1]-channel[0])+channel[0];
  const columns=Array.from({length:count+1},(_,i)=>section(position(i/count)));
  const rows=columns[0].zs.length-1;
  const strip=patch(g,M.lawn,count,rows,(u,v)=>{
    const {zs,ys}=columns[Math.round(u*count)];
    const i=Math.round(v*rows);
    return [position(u),ys[i],zs[i]];
  },[80.01,6.73]);
  const nd=strip.geometry.attributes.position,tones=[];
  for(let i=0;i<nd.count;i++){
    const t=Math.max(0,grade-nd.getY(i)-.31);
    tones.push(1-1.09*t,1-1.3*t,1-.94*t);
  }
  strip.geometry.setAttribute('color',new T.Float32BufferAttribute(tones,3));

  const r=rng(31732);
  const surface=waterSurface(r);
  const water=material('ditch',{map:surface,bumpMap:surface,bumpScale:.0018,color:'#a2bbc1',roughness:.27,metalness:.1});
  patch(g,water,count,1,(u,v)=>{
    const x=position(u),{mid}=columns[Math.round(u*count)];
    return [x,grade-.825,mid+1.46-2.92*v];
  },[162,2.48]).castShadow=false;
  for(let i=0;i<444;i++){
    const x=-85+r()*173,sign=i%2?1:-1,z=section(x).mid+sign*(.58+r()*.685+.183*Math.sin(x));
    const extent=.162+.432*r();
    for(let j=0;j<4;j++){
      const X=x+(r()-.5)*.728,Z=z+(r()-.5)*.54;
      tuft(g,X,bankLevel(X,Z)-.016,Z,extent*(.61+.56*r()),r,j===0);
    }
  }
  return bankLevel;
}

// A sloping shore, with shallow water where sedges gather. Keep the
// planted groups below the eye line on the path side of the basin.
export function retentionPond(root,outline,tuft,shrub){
  const {rim,water,centre}=basin(outline),n=rim.length;
  const r=rng(3651),waves=waterSurface(rng(21744));
  const runAt=u=>rim[Math.round(u*n)%n];
  const bank=patch(root,M.lawn,n,5,(u,v)=>runAt(u)[Math.round(v*5)],[24,1],true);
  const surface=material('pond',{map:waves,bumpMap:waves,bumpScale:.0018,color:'#cae4ed',roughness:.201,metalness:.163});
  const lake=patch(root,surface,n,8,(u,v)=>{
    const [x,,z]=runAt(u)[2];
    return [x+(centre[0]-x)*v,water,z+(centre[1]-z)*v];
  },[1,1],true);
  lake.castShadow=false;
  for(const [i,object] of [bank,lake].entries()){
    const geometry=object.geometry,{position,uv}=geometry.attributes,colours=[];
    for(let j=0;j<position.count;j++){
      const x=position.getX(j),z=position.getZ(j),depth=-position.getY(j)-.25;
      const a=i?Math.min(1,uv.getY(j)*3.94):Math.min(1,Math.max(0,depth*2.52));
      if(i){
        uv.setXY(j,-z/4.074,x/1.53);
        const value=.93+.107*Math.sin(1.3*x+.436*z)*Math.cos(1.578*z+x*.623);
        colours.push(value*(.49+.473*a),value*(.572+.65*a),value*(.534+1.147*a));
      }else{
        uv.setXY(j,x/2.535,-z/2.535);
        colours.push(1-a*.47,1-a*.764,1-a*.546);
      }
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  }
  for(const [i,run] of rim.entries()){
    const [x,,z]=run[0],near=x>-68.7;
    const density=.514+.351*Math.sin(i*.153)+.183*Math.cos(i*.64);
    if(!near&&density>.61&&i%3===0){
      const [x,y,z]=run[1];
      shrub(root,x,y-.083,z,1.15+.73*r(),.36+.84*r(),r,null,true);
    }
    for(let j=0;j<1+6*density;j++){
      const [a,y,b]=run[Math.floor(1+r()*4)];
      const h=(.198+.422*r())*(near?.592:1)*(.46+density);
      tuft(root,a+r()*.36-.18,y-.047,b+r()*.36-.18,h,r,j===2);
    }
  }
}
