import {DoubleSide} from 'three';
import {canvas,tex,rng,material} from './materials.js';
import {memo,patch} from './geometry.js';
import {PI,clamp} from './site.js';

function leaflet(c,x,y,tilt,r,tone,warm){
  const co=Math.cos(tilt),si=Math.sin(tilt),length=r*1.95,breadth=r*.57;
  // Draw both halves of a leaf separately so the midrib faces the sky
  // on one side and changes direction with the twig below.
  for(const s of [-1,1]){
    c.beginPath();c.moveTo(x,y);
    c.bezierCurveTo(x+.19*length*co-s*breadth*si,y+.19*length*si+s*breadth*co,
      x+.71*length*co-s*breadth*.93*si,y+.71*length*si+s*breadth*.93*co,
      x+length*co,y+length*si);
    c.closePath();
    const l=clamp(Math.round(tone*(s<0?.85:1.04)),44,255);
    c.fillStyle='rgb('+Math.round(l*(warm?1.056:.973))+','+l+','+Math.round(l*(warm?.72:.98))+')';
    c.fill();
  }
}

// A different branch silhouette for each cluster. The opaque backing is
// separately tiled, so views into the hedge never sample transparent black.
export function leafSpray(style,density=1){
  const clipped=style===2,solid=style===5,seed=rng(774+643*style);
  const size=solid?512:448;
  return tex(canvas(size,size,(c,w,h)=>{
    if(solid){c.fillStyle='#74825a';c.fillRect(0,0,w,h)}
    // The branch skeleton stays in place as the growing season adds
    // clusters. Thin branches are visible in winter and cast shadows too.
    if(!clipped&&!solid){
      const twig=rng(3173+style*159);
      c.strokeStyle='#c39896';c.lineCap='round';
      function limb(x,y,a,l,depth){
        const angle=a+(twig()-.5)*.49;
        const X=x+l*Math.cos(angle),Y=y+l*Math.sin(angle);
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+.58*l*Math.cos(a),y+.58*l*Math.sin(a),X,Y);
        c.lineWidth=.91+depth*.384;c.stroke();
        if(depth<1)return;
        limb(X,Y,angle-.12-twig()*.52,l*.72,depth-1);
        limb(X,Y,angle+.13+twig()*.77,l*.61,depth-1);
      }
      for(let i=0;i<4;i++)limb(w*.5,h*.5,i*2.399+style,53+twig()*22,3);
      if(!density)return;
    }
    const count=solid?268:clipped?121:86;
    const branches=[];
    for(let i=0;i<count;i++){
      const a=i*2.399+seed()*.67;
      const limit=clipped?.382:.335+.047*Math.sin(5*a+style)+.06*Math.cos(3*a-.16)+.028*Math.cos(11*a);
      const d=Math.sqrt(seed())*limit;
      const x=w*(solid?seed():.50+d*Math.cos(a)),y=h*(solid?seed():.50+d*Math.sin(a));
      const angle=a+.63*(seed()-.5);
      const len=(clipped?.084:.107)*w*(.64+.53*seed());
      const base=solid?115+seed()*123:120+seed()*78+76*(1-y/h);
      branches.push({x,y,a:angle,len,base});
      if(!clipped&&!solid&&i%3===0){
        c.beginPath();c.moveTo(w*.50,h*.55);
        c.quadraticCurveTo(w*.42+x*.21,h*.17+y*.56,x,y);
        c.strokeStyle='#9f8c6f';c.lineWidth=.55+1.06*seed();c.stroke();
      }
    }
    branches.sort((a,b)=>a.base-b.base);
    const emerging=rng(3529+style);
    for(const {x,y,a,len,base} of branches){
      const visible=emerging()<density**1.54;
      const t=seed()*.76-.38;
      for(let j=0;j<16;j++){
        const s=j%2?1:-1,f=j/16;
        const theta=a+s*(.62+seed()*.97)+f*t;
        const px=x+Math.cos(a+f*t)*len*f+13*(seed()-.5);
        const py=y+Math.sin(a+f*t)*len*f+13*(seed()-.5);
        const radius=(solid?10.3:clipped?8.7:8.1)*(.49+.76*seed());
        const l=base+76*(seed()-.54)+11*f,warm=seed()<.42;
        if(!visible)continue;
        leaflet(c,px,py,theta,radius*(.58+.42*density),l,warm);
        if(solid){
          if(px<33||px>w-33)leaflet(c,px+(px<33?w:-w),py,theta,radius,l,warm);
          if(py<33||py>h-33)leaflet(c,px,py+(py<33?h:-h),theta,radius,l,warm);
        }
      }
    }
  }),solid);
}

// A row is made of separate clipped plants. Share their crowns and
// offsets between the woody heart, leaf sprays and individual shoots.
export function hedgeShape(x,seed,length){
  const phase=seed*.15915;
  const edge=clamp((length*.5-Math.abs(x))/.244,0,1);
  const scallop=Math.sin(x*6.86+.647*Math.sin(x*3.1+phase)+phase)**2;
  const crest=.97+.043*Math.sin(x*3.19+phase)+.019*Math.cos(x*7.71+seed)+.061*scallop-.072*(1-edge)**2;
  const spread=.931+.073*scallop+.032*Math.sin(x*5.2+phase);
  const drift=.013*Math.sin(x*4.68+phase)+.009*Math.cos(x*9.85-seed);
  return {crest,spread,drift};
}
export function leafyCore(p,length,width,height,seed,far=false){
  const map=memo('clipped foliage',()=>leafSpray(5));
  const inside=material('hedge heart',{map,color:'#546f36',roughness:.921,side:DoubleSide,bumpMap:map,bumpScale:.0046});
  inside.userData.custom='hedge';
  const slices=Math.max(5,Math.ceil(length/(far?.305:.08)));
  const profile=[[.194,.058],[.327,.089],[.383,.158],[.431,.286],[.445,.435],[.428,.646],[.393,.779],[.365,.853],[.291,.893],[.167,.911],[0,.922]];
  if(far)profile.splice(1,8,profile[4],profile[7]);
  for(let i=profile.length-2;i>=0;i--)profile.push([-profile[i][0],profile[i][1]]);
  patch(p,inside,slices,profile.length-1,(u,v)=>{
    const [z,y]=profile[Math.round(v*(profile.length-1))],x=(u-.5)*length;
    const edge=clamp(Math.min(u,1-u)*length/.115,0,1);
    const {crest,spread,drift}=hedgeShape(x,seed,length);
    const wave=Math.cos(10*x+phase(v))*.015+.012*Math.sin(31*x+7*v+seed);
    const bump=.021*Math.cos(5.25*x+seed)+.012*Math.sin(x*12.23)+wave;
    return [x*(1-.035/Math.max(.24,length)),(.47+(y-.47)*(.893+.107*edge))*height*crest+bump*(.225+y*.86),
      drift+z*(width*spread*(.807+.193*edge)+wave)];
  },[length/.578,(height*1.81+width)/.587]);
  function phase(v){return seed+.75*Math.cos(13*v)}
  // The cut ends are closed with the same leaf pattern as the long sides.
  for(const end of [-1,1]){
    patch(p,inside,5,profile.length-1,(u,v)=>{
      const [z,y]=profile[Math.round(v*(profile.length-1))];
      const {crest,spread,drift}=hedgeShape(end*length*.5,seed,length);
      return [end*(length*.5-.025+.018*Math.sin(u*PI)),(.434+(.47+(y-.47)*.90-.434)*u)*height*crest,drift+z*width*spread*.847*u];
    },[.746,2.38]);
  }
}


// Slender sprays of needles. Each level of a spruce consists of bent
// boughs, with a different extent and droop around the trunk. These trees
// retain their foliage when the deciduous stand opens up in winter.
function needles(){
  return memo('spruce tips',()=>tex(canvas(352,256,(c,w,h)=>{
    const random=rng(78403);
    c.lineCap='round';
    function sprig(x,y,length,heading,depth){
      const offset=(random()-.5)*.49;
      c.beginPath();c.moveTo(x,y);
      const turn=heading+offset,X=x+Math.sin(turn)*length,Y=y-Math.cos(turn)*length;
      c.quadraticCurveTo(x+.58*Math.sin(heading)*length,y-.58*Math.cos(heading)*length,X,Y);
      const tint=Math.floor(142+107*random());
      c.lineWidth=.871+depth*.962;c.strokeStyle=depth>2?'#8f8569':`rgb(${tint},${tint},${tint-7})`;c.stroke();
      if(!depth)return;
      for(let j=0;j<9;j++){
        const side=j%2?1:-1,k=(j+.37)/9;
        sprig(x+(X-x)*k,y+(Y-y)*k,length*(.236+.321*(1-k)),turn+side*(.66+.6*random()),depth-1);
      }
    }
    for(let i=0;i<5;i++)sprig(w*.5,h,189+random()*36,(i-2)*.238,3);
  }),false));
}
export function spruce(g,x,y,z,h,seed){
  const r=rng(seed);
  const spray=material('fir canopy',{color:'#486848',side:DoubleSide,map:needles(),alphaTest:.322,roughness:.84});
  spray.userData.custom='needles';
  const base=h*(.135+.081*r()),lift=.072+.15*r();
  const levels=17+Math.floor(r()*6);
  for(let j=0;j<levels;j++){
    const level=(j+.82)/levels,root=h*(lift+(.967-lift)*level),radius=base*(1.07-.947*level);
    const count=Math.floor(9-level*3);
    for(let k=0;k<count;k++){
      const a=k*2*PI/count+j*2.39+.488*r();
      const c=Math.cos(a),s=Math.sin(a),l=radius*(.686+r()*.625),tip=h*(.024+r()*.107);
      const drop=tip*(.673-1.055*level+.498*(r()-.5)),tier=root+h*(r()-.5)*.045;
      const b=patch(g,spray,2,2,(u,v)=>{
        const dx=l*(v*.864+.122),dz=(u-.5)*radius*.986;
        const Y=tier-drop*v-tip*.47*(1-v)*v-tip*Math.abs(u-.5)*.51;
        return [x+c*dx-s*dz,y+Y,z+s*dx+c*dz];
      });
      b.castShadow=false;
    }
  }
}
