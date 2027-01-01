import * as T from 'three';
import {M,canvas,tex,material,cloth,ceramic,wood} from './materials.js';
import {group,memo,mesh,box,ball,rod,curve,turn,disc,ring,shade} from './geometry.js';

// The legends share one atlas per colour. Each cap has a skirt, a rolled
// edge and a flat top, even in a close view from the desk chair.
const keys=[
  ['esc',...Array.from({length:12},(_,i)=>'F'+(i+1)),'⏻'],
  ['\u00a7',...'1234567890','+','´',['⌫',2]],
  [['tab',1.45],...'QWERTYUIOPÅ','¨',['↵',1.55]],
  [['caps',1.75],...'ASDFGHJKLÖÄ','’',['↵',1.25]],
  [['⇧',1.4],'<',...'ZXCVBNM',',','.','-',['⇧',2.6]],
  ['fn','ctrl','alt',['cmd',1.3],['',5.4],['cmd',1.3],'alt','←','↕','→']
];
function caps(pale){
  return memo('caps '+pale,()=>{
    const pos=[],uv=[],indices=[];
    const atlas=canvas(1050,420,(g,w,h)=>{
      g.fillStyle=pale?'#eeeae2':'#343638';g.fillRect(0,0,w,h);
      g.fillStyle=pale?'#485052':'#eee9df';g.textAlign='center';g.textBaseline='middle';
      const heights=[0,.14,.312,.484,.656,.828,1];
      for(const [j,row] of keys.entries()){
        const widths=row.map(v=>Array.isArray(v)?v[1]:1),sum=widths.reduce((a,b)=>a+b);
        let at=0;
        for(const [i,key] of row.entries()){
          const label=Array.isArray(key)?key[0]:key;
          const cx=(at+widths[i]*.5)/sum,cz=(heights[j]+heights[j+1])*.5;
          const x=widths[i]/sum/2-.003,z=(heights[j+1]-heights[j])*.5-.007;
          g.font='550 '+(j===0||label.length>1?16:21)+'px system-ui, sans-serif';
          g.fillText(label,cx*w,cz*h+1);
          const start=pos.length/3;
          for(const [ratio,y] of [[1,0],[.996,.74],[.915,1]]){
            const dx=x*ratio,dz=z*ratio,a=.0031,b=.008;
            for(const [s,t] of [[-dx,-dz+b],[-dx,dz-b],[-dx+a,dz],[dx-a,dz],[dx,dz-b],[dx,-dz+b],[dx-a,-dz],[-dx+a,-dz]]){
              pos.push(cx+s-.5,y,cz+t-.5);
              uv.push(cx+s,1-cz-t);
            }
          }
          for(let k=0;k<8;k++)for(let tier=0;tier<2;tier++){
            const l=start+tier*8+k,r=start+tier*8+(k+1)%8;
            indices.push(l,r,l+8,l+8,r,r+8);
          }
          for(let k=1;k<7;k++)indices.push(start+16,start+16+k,start+17+k);
          at+=widths[i];
        }
      }
    });
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    return {geometry,finish:material('keycaps '+pale,{map:tex(atlas,false),roughness:.64})};
  });
}
export function keyboard(g,x,y,z,w,d,pale=false,builtIn=false){
  const base=builtIn?.0012:pale?.009:.015;
  if(!builtIn)box(g,pale?M.brushed:M.blackMetal,x,y+base*.5,z,w,base,d,.004,2);
  box(g,pale?'#aaa8a1':'#191a1c',x,y+base-.0004,z,w*.975,.001,d*.947);
  const {geometry,finish}=caps(pale);
  const keys=mesh(g,geometry,finish,x,y+base,z);
  keys.scale.set(w*.973,builtIn?.0025:pale?.004:.006,d*.942);
}
function mouse(parent,x,z,pale){
  const p=group(parent,x,0,z,pale?-9:9),shell=pale?'#eeeae2':'#36383b';
  ball(p,'#262727',0,.009,0,.033,.009,.054,16);
  ball(p,shell,0,.012,0,.033,.025,.055,22);
  curve(p,pale?'#989995':'#151719',[[0,.013,-.055],[0,.029,-.041],[0,.036,-.018],[0,.037,.002]],.00074,10,5);
  ball(p,pale?M.brushed:M.blackMetal,0,.033,-.021,.0035,.006,.010,12);
}
function mug(parent,x,z){
  const p=group(parent,x,0,z,-24);
  const glaze=ceramic('#b2b19a');
  disc(p,wood('#be9662'),0,.002,0,.051,.004);
  turn(p,glaze,0,.004,0,[[0,0],[.029,0],[.032,.002],[.038,.017],[.041,.079],[.041,.083],[.04,.084],[.037,.084],[.036,.081],[.033,.013],[0,.009]],32);
  curve(p,glaze,[[.038,.072,0],[.058,.072,0],[.069,.055,0],[.061,.035,0],[.035,.021,0]],.005,20,8);
  ring(p,ceramic('#e2d6c6'),0,.086,0,.039,.0011);
  disc(p,material('coffee',{color:'#542c18',roughness:.13}),0,.073,0,.0359,.002);
  ring(p,'#ba854d',0,.074,0,.0352,.0007);
  shade(p,0,0,.17,.17,.0006,.25);
}
export function accessories(g,x,y,back,depth,width,laptop){
  const p=group(g,x,y,back);
  const reach=depth-.13,deskPad=laptop?'#c3b19c':'#494946';
  box(p,cloth(deskPad,true),.056,.0018,depth-.187,.785,.0036,.335,.0017);
  keyboard(p,0,.0036,reach,laptop?.32:.368,laptop?.114:.134,laptop);
  mouse(p,.269,reach-.014,laptop);
  if(laptop)mug(p,-Math.min(width*.38,.417),depth-.201);
  else{
    const notes=group(p,.36,.0036,depth-.242,-7);
    box(notes,'#f4eddd',0,.009,0,.108,.014,.143,.002);
    for(const dy of [.001,.017])box(notes,cloth('#995640'),0,dy,0,.111,.002,.147,.001);
    box(notes,'#562e25',.031,.0186,0,.006,.001,.147);
    rod(notes,M.brass,[-.024,.023,-.067],[.014,.023,.056],.0042);
    rod(notes,M.blackMetal,[.014,.023,.056],[.017,.023,.067],.0035,.0008);
  }
}
