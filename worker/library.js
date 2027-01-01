import {tidyBudget} from '../studio/src/budget.js';
import {photographicLens} from '../studio/src/lens.js';
import {resolveSeat} from '../studio/src/seats.js';
import {withLighting} from '../studio/src/lighting.js';
import {validDesign,defaults,conflict} from '../studio/src/design.js';
import {normalPlace} from '../studio/src/viewpoints.js';
import {privacySeat} from '../studio/src/sightlines.js';
import {validSpot,withDesignDefaults} from '../studio/src/storage.js';
import {rooms,walkBounds,inside} from '../studio/src/site.js';

const DAY=86400000;
export const versionId=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const email=s=>typeof s==='string'?s.trim().toLowerCase():'';
const enc=new TextEncoder();
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
const reply=(obj,status=200)=>Response.json(obj,{status,headers:{
  'cache-control':'private, no-store, max-age=0','x-content-type-options':'nosniff','referrer-policy':'no-referrer'
}});
const fail=(code,status=400)=>reply({error:code},status);
const pick=(data,keys)=>Object.fromEntries(keys.split(' ').filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]]));

// Save a single named scene. Never persist an exported HTML document, a
// browser's version library, identity fields supplied by a client or photos.
export function cleanScene(v){
  const design=withDesignDefaults(v?.d);
  if(!validDesign(design))return null;
  const cfg=pick(design.cfg,Object.keys(defaults).join(' '));
  // validDesign has checked every measurement name, range and unit.
  if(design.cfg.survey)cfg.survey={...design.cfg.survey};
  // The catalogue allows only bounded text and integers, known products
  // and explicit keys. Never accept URLs, photos or a second version here.
  const budget=tidyBudget(design).cfg.budget;
  if(budget)cfg.budget={limit:budget.limit,rows:budget.rows.map(r=>pick(r,'id room state sku variant qty unit label kind fabric'))};
  const pieces=v.d.pieces.map(p=>{
    const clean=pick(p,'k r id x z a w d ch pull sku');
    for(const k of ['added','edited','guest'])if(typeof p[k]==='boolean')clean[k]=p[k];
    return clean;
  });
  const d=withLighting({cfg,pieces},design.cfg.lighting||{});
  if(pieces.some(p=>conflict(p,d)))return null;
  if(!v.spot)return {d};
  const s=v.spot;
  if(!validSpot(s))return null;
  const spot=pick(s,'mode room time weather');
  if(s.place){
    spot.place=normalPlace(s.place);
    if(s.place.seat&&!privacySeat(d,s.place.id,s.place.seat))return null;
  }
  if(typeof s.time==='object')spot.time=pick(s.time,'date minute');
  spot.plot=s.plot===true;
  if(s.mode==='plan'&&s.clearance===true){
    spot.clearance=true;
    if(s.probe)spot.probe=pick(s.probe,'x z');
  }
  if(s.mode!=='plan'){
    const {view:o}=s,b=o.body;
    if(!inside(walkBounds,b.x,b.z)||o.eye<.8||o.eye>2.1||o.fov<20||o.fov>115||Math.abs(b.pitch)>1.6)return null;
    const orbit=pick(o.orbit,'x y z heading tilt scale');
    for(const k of ['plot','vertical'])if(typeof o.orbit[k]==='boolean')orbit[k]=o.orbit[k];
    const view={body:pick(b,'x z pitch yaw'),orbit,eye:o.eye,fov:o.fov,verticals:o.verticals!==false,zoomed:o.zoomed===true,
      customFov:Number.isFinite(o.customFov)?Math.min(93,Math.max(32,o.customFov)):null,loc:s.room};
    if(photographicLens(o.focalLength))view.focalLength=o.focalLength;
    if(o.seat!==undefined){
      const anchor=resolveSeat(d,o.seat);
      if(!anchor||s.mode!=='walk'||anchor.room!==s.room)return null;
      view.seat=anchor.id;
      if(Number.isFinite(o.standingEye))view.standingEye=Math.min(1.9,Math.max(.95,o.standingEye));
    }
    if(typeof o.photo==='boolean')view.photo=o.photo;
    if(Object.hasOwn(rooms,o.loc))view.loc=o.loc;
    if(Number.isInteger(o.vantage)&&o.vantage>=-1&&o.vantage<rooms[s.room].views.length)view.vantage=o.vantage;
    spot.view=view;
  }
  return {d,spot};
}
function labels(input){
  if(typeof input?.name!=='string'||typeof input?.note!=='string')return null;
  const name=input.name.trim(),note=input.note.trim();
  return name&&name.length<=100&&note.length<=2000?{name,note}:null;
}
const conflictReply=()=>fail('changed',409);
async function identify(env,user,addr,db){
  // Site dispatch supplies the identity. Email is only used to bootstrap
  // a configured slot once. Subsequent requests match the site-scoped ID.
  const row=await db('SELECT slot FROM members WHERE user_id = ?',user).first();
  if(row)return row.slot;
  const slot=addr===email(env.HUS_OWNER_EMAIL)?'owner':addr===email(env.HUS_PARTNER_EMAIL)?'partner':null;
  if(!slot)return null;
  await db('INSERT OR IGNORE INTO members(slot,user_id,joined_at) VALUES (?,?,?)',slot,user,Date.now()).run();
  return (await db('SELECT slot FROM members WHERE user_id = ?',user).first())?.slot||null;
}
async function library(request,env){
  const origin=new URL(request.url).origin;
  if(request.method!=='POST')return fail('method',405);
  const h=request.headers;
  if(h.get('origin')!==origin||h.get('x-hus-request')!=='studio'||!/^application\/json(?:;|$)/i.test(h.get('content-type')||'')||
    (h.has('sec-fetch-site')&&h.get('sec-fetch-site')!=='same-origin'))return fail('origin',403);
  const user=h.get('oai-authenticated-user-id'),addr=email(h.get('oai-authenticated-user-email'));
  if(!user||!addr)return reply({mode:'guest'},h.get('x-hus-read')==='list'?200:401);
  if(!env.DB||!email(env.HUS_OWNER_EMAIL))return fail('unavailable',503);
  if(+h.get('content-length')>65536)return fail('size',413);
  let input;
  try{
    const bytes=await request.arrayBuffer();
    if(bytes.byteLength>65536)return fail('size',413);
    input=JSON.parse(new TextDecoder().decode(bytes));
  }catch{return fail('format')}
  if(!input||typeof input.action!=='string')return fail('format');
  const db=(statement,...args)=>env.DB.prepare(statement).bind(...args);
  const now=Date.now(),fixed=!!email(env.HUS_PARTNER_EMAIL);
  let slot=await identify(env,user,addr,db);
  const {action,id}=input;
  if(action==='join'){
    if(fixed||slot||typeof input.token!=='string'||!/^[a-f0-9]{64}$/.test(input.token))return fail('invite',403);
    const hash=await digest(input.token);
    // Claim and consume atomically. Concurrent redemptions cannot both win.
    const [claim]=await env.DB.batch([
      db("INSERT OR IGNORE INTO members(slot,user_id,joined_at) SELECT 'partner',?,? FROM invitations WHERE slot='partner' AND digest=? AND expires_at>?",user,now,hash,now),
      db("DELETE FROM invitations WHERE slot='partner' AND digest=? AND EXISTS (SELECT 1 FROM members WHERE slot='partner' AND user_id=?)",hash,user)
    ]);
    if(!claim.meta.changes)return fail('invite',409);
    slot='partner';
  }
  if(!slot)return reply({mode:'visitor'},action==='list'?200:403);
  if(['invite','cancel','disconnect'].includes(action)){
    if(slot!=='owner'||fixed)return fail('permission',403);
    if(action==='invite'){
      const token=randomToken(),expires=now+7*DAY;
      const res=await db("INSERT OR REPLACE INTO invitations(slot,digest,expires_at) SELECT 'partner',?,? WHERE NOT EXISTS (SELECT 1 FROM members WHERE slot='partner')",await digest(token),expires).run();
      return res.meta.changes?reply({token,expires}):conflictReply();
    }
    const commands=[db("DELETE FROM invitations WHERE slot=?", 'partner')];
    if(action==='disconnect')commands.push(db("DELETE FROM members WHERE slot=?",'partner'));
    await env.DB.batch(commands);
    return reply({ok:true});
  }
  if(action==='list'||action==='join'){
    const [member,head]=await env.DB.batch([
      db("SELECT EXISTS(SELECT 1 FROM members WHERE slot='partner') AS paired,EXISTS(SELECT 1 FROM invitations WHERE expires_at>?) AS pending,EXISTS(SELECT 1 FROM members WHERE user_id=?) AS present",now,user),
      db("SELECT id,revision FROM versions WHERE EXISTS (SELECT 1 FROM members WHERE user_id=?) ORDER BY created_at DESC,id",user)
    ]);
    if(!member.results[0].present)return reply({mode:'visitor'},403);
    const state={mode:'member',role:slot,fixed,paired:fixed||!!member.results[0].paired,pending:!!member.results[0].pending};
    const stamp=await digest(JSON.stringify([user,head.results]));
    if(stamp===input.seen)return reply({...state,stamp});
    const rows=await db("SELECT id,name,note,scene,created_at,revision,author=? AS mine FROM versions WHERE EXISTS (SELECT 1 FROM members WHERE user_id=?) ORDER BY created_at DESC,id",user,user).all();
    const versions=rows.results.map(r=>{
      const scene=JSON.parse(r.scene);
      return {id:r.id,name:r.name,note:r.note,mine:!!r.mine,created:r.created_at,rev:r.revision,...scene,d:withDesignDefaults(scene.d)};
    });
    return reply({...state,stamp,versions});
  }
  if(typeof id!=='string'||!versionId.test(id))return fail('id');
  const names=labels(input);
  if(action==='create'){
    if(!names)return fail('name');
    const scene=cleanScene(input);
    if(!scene)return fail('scene');
    const content=JSON.stringify(scene);
    const result=await db('INSERT OR IGNORE INTO versions(id,author,name,note,scene,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM members WHERE user_id=?) AND (SELECT COUNT(*) FROM versions)<160',
      id,user,names.name,names.note,content,now,now,user).run();
    if(!result.meta.changes){
      const prior=await db('SELECT id FROM versions WHERE id=? AND author=? AND name=? AND note=? AND scene=?',id,user,names.name,names.note,content).first();
      return prior?reply({id}):fail('capacity',409);
    }
    return reply({id},201);
  }
  if(!Number.isSafeInteger(input.rev)||input.rev<1)return fail('revision');
  // A URL always points to the immutable layout and saved camera. Only
  // its creator may edit the title or note, guarded by a revision check.
  const where=' WHERE id=? AND author=? AND revision=? AND EXISTS(SELECT 1 FROM members WHERE user_id=?)';
  const params=[id,user,input.rev,user];
  let result;
  if(action==='edit'&&names){
    result=await db('UPDATE versions SET name=?,note=?,revision=revision+1,updated_at=?'+where,names.name,names.note,now,...params).run();
  }else if(action==='remove'){
    result=await db('DELETE FROM versions'+where,...params).run();
  }else return fail('format');
  return result.meta.changes?reply({id}):conflictReply();
}
export async function designAPI(request,env){
  try{return await library(request,env)}
  catch{return fail('unavailable',503)}
}
