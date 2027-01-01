import {round,footprint} from './site.js';
import {conflict,shapeParts,soft} from './design.js';
import {planFor,delta} from './survey.js';
import {panelFields,wallRun} from './products.js';
import {isSleeper} from './sweef.js';

export const turnFrom=(start,radians,snap=true)=>{
  const step=snap?15:1;
  return ((Math.round((start+radians*180/Math.PI)/step)*step)%360+360)%360;
};
const gap=.035;
const axes=[['x','X','z','Z'],['z','Z','x','X']];
function extents(p){
  const boxes=shapeParts(p);
  if(!boxes.length)return footprint(p);
  return boxes.reduce((a,b)=>({x:Math.min(a.x,b.x),z:Math.min(a.z,b.z),X:Math.max(a.X,b.X),Z:Math.max(a.Z,b.Z)}));
}
// Offer targets on both axes independently. Test pairs first, then fall back
// to one axis or free movement if a snap would block a doorway or a neighbour.
export function offerMove(p,d,snap=true){
  const free=()=>({piece:p,reason:conflict(p,d),guides:[]});
  if(!snap)return free();
  const box=extents(p),walls=planFor(d.cfg).walls;
  const furniture=d.pieces.filter(q=>q.id!==p.id&&(!soft(q)||soft(p))).map(extents);
  const candidates=axes.map(([a,A,b,B])=>{
    const choices=[];
    function add(o,kind,offset,at,limit){
      if(Math.abs(offset)>limit)return;
      const score=Math.abs(offset)+(kind==='wall'?-.023:kind==='centre'?-.006:0);
      choices.push({axis:a,offset,kind,at,from:Math.min(box[b],o[b]),to:Math.max(box[B],o[B]),score});
    }
    for(const o of walls){
      if(Math.min(box[B],o[B])-Math.max(box[b],o[b])<.075)continue;
      if(box[a]+box[A]>o[a]+o[A])add(o,'wall',o[A]+gap-box[a],o[A],.095);
      else add(o,'wall',o[a]-gap-box[A],o[a],.095);
    }
    for(const o of furniture){
      const cross=Math.min(box[B],o[B])-Math.max(box[b],o[b]);
      if(cross< -1.30)continue;
      const centre=(o[a]+o[A])*.5;
      add(o,'centre',centre-(box[a]+box[A])*.5,centre,.061);
      add(o,'edge',o[a]-box[a],o[a],.061);
      add(o,'edge',o[A]-box[A],o[A],.061);
      if(cross>.09){
        add(o,'edge',o[A]+gap-box[a],o[A]+gap,.072);
        add(o,'edge',o[a]-gap-box[A],o[a]-gap,.072);
      }
    }
    return choices.sort((x,y)=>x.score-y.score).slice(0,4);
  });
  const trials=[];
  for(const x of [...candidates[0],null])for(const z of [...candidates[1],null]){
    if(x||z)trials.push({x,z,score:(x?.score??.11)+(z?.score??.11)});
  }
  for(const {x,z} of trials.sort((a,b)=>a.score-b.score)){
    const piece={...p,x:round(p.x+(x?.offset||0)),z:round(p.z+(z?.offset||0))};
    if(!conflict(piece,d))return {piece,reason:'',guides:[x,z].filter(Boolean)};
  }
  return free();
}
export function pieceFinishes(p,c){
  if(isSleeper(p))return p.r==='guest'?['guestLinen']:['upholstery','accents','sofaWeave'];
  switch(p.k){
    case 'sofa':case 'chair':return p.r==='guest'?['guestLinen']:['upholstery','accents'];
    case 'stringshelf':return ['shelfFinish',...(p.id==='books'?['shelfWidth']:[])];
    case 'bed':return p.guest?['guestLinen']:['bedCover','bedlinen','head'];
    case 'single':return ['guestLinen'];
    case 'desk':case 'pair':return p.sku?[]:['deskTop'];
    case 'round':case 'long':case 'banquette':return ['table','chairs','pendant'];
    case 'rug':return p.sku?[]:p.id==='loungeMat'?['rug']:p.id==='hallMat'?['runner']:[];
    case 'sinnerlig':case 'floorlamp':return p.id==='lamp'?['readingLight']:[];
    case 'deckchair':case 'decksofa':return p.sku?[]:['deckCloth'];
    case 'lounger':return p.sku?['sunrest']:['deckCloth','sunrest'];
    case 'alfresco':return p.sku?['patioSetting','shade']:['patioSetting','deckCloth','shade'];
    case 'planter':case 'veg':return ['green'];
    case 'ride':return ['ridePad'];
    case 'media':return ['tv'];
    default:return [];
  }
}
// Match the plane of the actual wall even when its feature cladding has
// been removed. Separate the two sides of the thin guest-room partition.
export function wallAt(c,{x,z,y}){
  if(y<.03||y>planFor(c).H+.01)return null;
  const dz=delta(c,'guest');
  for(const [r,vertical,along,at] of [
    c.seating===1?['living',false,6.918,8.603-dz]:['living',true,6.081,4.599],
    c.bedWall?['bed',false,1.254,.006]:['bed',true,1.547,.005],
    ['study',true,9.242,.004],['guest',false,6.936,8.707-dz],['hall',true,9.811-dz/2,4.49]
  ]){
    if(Math.abs((vertical?x:z)-at)>.044||Math.abs((vertical?z:x)-along)>wallRun(c,r).width*.5+.005)continue;
    return panelFields[r];
  }
  return null;
}
