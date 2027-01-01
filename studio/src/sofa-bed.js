import {PI,clamp} from './site.js';
import {M,cloth,corduroy} from './materials.js';
import {box,group,disc,shade,seam,curve,batch,patch,rod} from './geometry.js';
import {color} from './design.js';
import {softbox,blanket,pillow} from './seating.js';
import {quilt} from './private.js';
import {sleepers,madeUp} from './sweef.js';
import {sofaPose} from './sofa-motion.js';

const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
function slideTo(group,t,travel){
  group.position.z=travel*ease(t/.72);
  group.position.y=.019*Math.sin(PI*clamp(t/.72,0,1));
}
function tuck(g,m,fabric,accent){
  const [width,length]=m.bed;
  const topper=cloth('#eeeae0'),w=Math.min(m.w-2*m.arm-.016,length),d=width-.027;
  softbox(g,topper,0,.487,0,w,.065,d,.031,.004);
  seam(g,topper,0,.501,0,w-.004,d-.007,.038,.0022);
  const linens=group(g,0,-.055,0,90);
  for(const sign of [-1,1]){
    const p=pillow(linens,sign*width*.237,.64,-w/2+.292,width*.456,.501,'#f8f6f1',-1.466,.032*sign,false,.104);
    p.rotation.y=sign*.025;
  }
  const duvet=quilt(linens,width,w,fabric,true);
  // Sample the quilt underneath to keep the folded throw on the fabric.
  const wool=cloth(accent,true);
  function woven(u,v,layer=0){
    const t=.62+v*.268+.02*u+.006*Math.sin(11*u)+.014*layer;
    const [x,y,z]=duvet(.013+u*.976,t);
    const ripple=.005*Math.cos(11*u+7*v)+.0025*Math.sin(21*v-5*u);
    return [x,y+.008+.013*layer+ripple,z];
  }
  for(const layer of [0,1]){
    patch(linens,wool,108,38,(u,v)=>woven(u,v,layer),[width/.37,1],true);
    for(const v of [0,1])curve(linens,wool,Array.from({length:87},(_,j)=>woven(j/86,v,layer)),.0044,108,5);
  }
  for(let i=0;i<66;i++){
    const u=(i+.5)/66,at=woven(u,1,1);
    const [x,y,z]=woven(u,1.128+.018*Math.sin(i),0);
    rod(linens,wool,at,[x+.008*Math.cos(i),y,z],.005,.0027,5);
  }
}

// Build separate slides and hinges. At rest the whole assembly can share
// ordinary room batches. During a pull, only the changing parts need draws.
export function sleeper(g,p,c,motion=null){
  const m=sleepers[p.k],{w,d,arm}=m,inner=w-arm*2,back=-d/2;
  const guest=p.r==='guest',tint=color(c,guest?'guestLinen':'upholstery');
  const accent=guest?'#ddc6b7':color(c,'accents');
  const mat=!guest&&c.sofaWeave?cloth(tint):corduroy(tint,!!m.whole);
  const trim=cloth(tint),state=sofaPose(p);
  const moving=(o,fn)=>{
    if(!motion){fn(state);return}
    batch(o);motion.actions.push(fn);
  };
  const frame=motion?group(g):g;
  // Short round feet, shallow rear panel, upholstered rails and arm welts.
  for(const s of [-1,1]){
    const x=s*(w-arm)/2,lid=m.whole&&s<0;
    for(const z of [-1,1])disc(frame,M.black,x,.017,z*(d/2-.09),Math.min(.032,arm*.39),.034);
    const height=m.armH-(lid?.025:0);
    softbox(frame,mat,x,(height+.031)/2,0,arm-.007,height-.034,d-.008,Math.min(.037,arm*.39),.004);
    seam(frame,trim,x,height-.03,0,arm-.006,d-.005,.026,.0031);
    // Ends have a fine vertical seam running down each side.
    for(const a of [-1,1]){
      const ax=x+a*(arm/2-.018);
      curve(frame,trim,[[ax,.063,d/2-.012],[ax,.32,d/2-.007],[ax,height-.043,d/2-.009],[ax,height-.011,d/2-.034],[ax,height-.004,0],[ax,height-.014,back+.023]],.0029,42,5);
    }
    if(lid)box(frame,M.walnut,x,height+.012,0,arm+.005,.022,d,.006,3);
  }
  softbox(frame,mat,0,.279,back+.037,inner,.489,.071,.019,.002);
  box(frame,trim,0,.129,back+.292,inner-.027,.178,.491,.014);
  shade(frame,0,0,w*1.35,d*1.43,.023,.47);
  if(motion)batch(frame);
  const number=m.whole?1:2,span=inner/number;
  for(let i=0;i<number;i++){
    const x=(i+.5-number/2)*span,ww=span-.013;
    const slide=group(g,x,0,0);
    const length=d-.209,centre=d/2-length/2-.009;
    const front=d/2-.015;
    for(const a of [-1,1])for(const s of [-1,1])disc(slide,M.black,a*(ww/2-.108),.019,centre+s*(length*.5-.088),.037,.038);
    softbox(slide,mat,0,.145,centre-.009,ww-.02,.222,length-.036,.034,.003);
    // The full-width mechanism moves as one piece. Two separately
    // stuffed covers on it compress into a stitched centre fold.
    if(m.whole)for(const side of [-1,1]){
      softbox(slide,mat,side*ww*.25,.35,centre,ww*.5-.005,.181,length,.049,.012,false,side+3);
    }else softbox(slide,mat,0,.35,centre,ww,.181,length,.054,.012,false,i+5);
    seam(slide,trim,0,.291,centre,ww+.004,length+.003,.063,.0034);

    // The full-width slider has two upholstered panels and a fabric grip.
    if(m.whole){
      // A folded grip sits at the centre of the moving front rail.
      for(const sign of [-1,1])curve(slide,trim,[[-.079,.242,front-.007],[-.054,.224,front+.017],[0,.219,front+.024],[.054,.224,front+.017],[.079,.242,front-.007]].map(([x,y,z])=>[x,y+sign*.007,z]),.0041,28,5);
      box(slide,trim,0,.216,front-.004,.149,.046,.017,.007);
      box(slide,trim,0,.202,front+.005,.151,.009,.005,.002);
    }
    const hinge=group(g,x,.341,back+.112);
    const depth=m.open-d+.143;
    softbox(hinge,mat,0,depth/2-.05,0,ww,depth,.197,.045,.009);
    const piping=group(hinge,0,depth/2-.05,0);piping.rotation.x=PI/2;
    seam(piping,trim,0,.07,0,ww,depth,.051,.003);
    moving(slide,pose=>slideTo(slide,pose.seats[i],m.open-d));
    moving(hinge,pose=>{
      hinge.rotation.x=PI/2*ease((pose.seats[i]-.33)/.67);
    });
  }
  // The spare bolster replaces the upright section on the extended side.
  // Leave the sleeping surface free for the topper in bed mode.
  const canNeedPillows=!madeUp(p)||motion?.from.bed<1;
  if(canNeedPillows)for(let i=0;i<2;i++){
    const sign=i===0?-1:1,side=group(g,sign*inner*.25,0,back);
    const small=p.k==='gorBaby',height=m.height-.393;
    const backCushion=pillow(side,0,.426+height*.48,.286,inner*.512,height,mat,-.207,sign*.045,false,small?.136:.172);
    backCushion.rotation.y=-sign*.012;
    if(!small){
      const lumbar=pillow(side,sign*.012,.614,.465,inner*.422,.405,mat,-.328,-sign*.077,false,.126);
      lumbar.rotation.y=-sign*.102;
    }
    const offset=inner*.25-.232;
    const cushion=pillow(side,sign*offset,.614,small?.492:.713,.407,.409,i===0?accent:'#e5daca',-.356,-sign*.219,true,.112);
    cushion.rotation.y=-sign*.236;
    if(i===0&&!small){
      const extra=pillow(side,.098,.596,.776,.357,.333,guest?'#f0e2d4':'#705849',-.348,.14,true,.088);
      extra.rotation.y=.176;
    }
    moving(side,pose=>{
      const t=pose.seats[i],arc=Math.sin(t*PI),lift=ease(pose.bed*1.85);
      side.visible=lift<1;
      side.position.set(sign*inner*.25,.113*arc+lift*.251,back-.08*t+.237*arc);
      side.rotation.x=.051*t;
      side.scale.y=1-.054*t;
    });
  }
  if(madeUp(p)||motion?.from.bed>0){
    const bed=group(g,0,0,back+m.open-m.bed[0]*.5-.011);
    tuck(bed,m,guest?tint:'#dbd0c0',accent);
    moving(bed,pose=>{
      bed.visible=pose.bed>=.52;bed.position.y=(1-ease((pose.bed-.52)/.48))*.11;
    });
  }
  if(canNeedPillows){
    const toss=group(g),side=-1;
    blanket(toss,side*inner*.245,.465,-.012,Math.min(.665,inner*.289),d/2+.021,.293,accent,side*2);
    moving(toss,pose=>{
      slideTo(toss,pose.seats[0],m.open-d);
      toss.visible=pose.bed<.54;
    });
  }
}
