import test from 'node:test';
import assert from 'node:assert/strict';
import {previewDatabase} from '../scripts/local-db.mjs';
import {designAPI} from './library.js';
import {fresh,changeOption,sofaDefaults} from '../studio/src/design.js';

function setup(t,auto=false){
  const DB=previewDatabase();
  t.after(()=>DB.close());
  const env={DB,HUS_OWNER_EMAIL:'Owner@example.test',...(auto?{HUS_PARTNER_EMAIL:'partner@example.test'}:{})};
  const origin='https://example.test';
  return async(who,action='list',fields={},override={})=>{
    const headers={'content-type':'application/json','x-hus-request':'studio',origin,
      ...(who?{'oai-authenticated-user-id':'user-'+who,'oai-authenticated-user-email':who+'@example.test'}:{}),...override};
    const request=new Request(origin+'/api/studio',{method:'POST',headers,body:JSON.stringify({action,...fields})});
    const result=await designAPI(request,env);
    assert.match(result.headers.get('cache-control'),/no-store/);
    const data=await result.json();return {...data,status:result.status};
  };
}
const version=()=>({id:crypto.randomUUID(),d:fresh(),spot:{room:'hall',mode:'plan',time:1,plot:false},name:'Thinking together',note:'Keep these chairs?'});
test('A public page does not grant access to either partner’s library',async t=>{
  const send=setup(t,true);
  const a=version();
  assert.equal((await send('owner','create',a)).status,201);
  assert.equal((await send(null)).mode,'guest');
  assert.equal((await send('stranger')).mode,'visitor');
  assert.equal((await send('stranger','create',a)).status,403);
  assert.equal((await send('stranger','remove',{id:a.id,rev:1})).status,403);
  assert.equal((await send('owner','remove',{id:a.id,rev:1},{origin:'https://elsewhere.test'})).status,403);
  assert.equal((await send('owner','edit',a,{'sec-fetch-site':'cross-site'})).status,403);
  assert.equal((await send('owner','list',{}, {'oai-authenticated-user-id':'changed'})).mode,'visitor');
  assert.equal((await send('owner','list',{}, {'oai-authenticated-user-email':'renamed@example.test'})).mode,'member');
  assert.equal((await send('owner','invite')).status,403);
  const b=await send('partner');
  assert.equal(b.versions.length,1);assert.equal(b.versions[0].mine,false);
  assert.equal(b.versions[0].note,a.note);assert.equal(b.versions[0].id,a.id);
  assert.ok(!JSON.stringify(b).includes('user-owner'));assert.ok(!JSON.stringify(b).includes('@'));
});
test('A single-use invitation can be rotated, claimed once and revoked',async t=>{
  const send=setup(t);
  const r=await send('owner');assert.equal(r.role,'owner');assert.equal(r.paired,false);
  const i=await send('owner','invite');assert.equal(i.token.length,64);
  const j=await send('owner','invite');
  assert.equal((await send('partner','join',i)).status,409);
  const p=await send('partner','join',j);assert.equal(p.role,'partner');assert.equal(p.paired,true);
  assert.equal((await send('other','join',j)).status,409);
  assert.equal((await send('partner','disconnect')).status,403);
  assert.equal((await send('owner','invite')).status,409);
  await send('owner','disconnect');assert.equal((await send('partner')).mode,'visitor');
  assert.equal((await send('other','join',j)).status,409);
  const k=await send('owner','invite');
  await send('owner','cancel');assert.equal((await send('partner','join',k)).status,409);
});
test('Shared scenes load both ways, reject stale writes and never replace the original layout',async t=>{
  const send=setup(t,true),a=version(),b=version();
  b.d=fresh(1);
  a.d.cfg.privateValue='ignored';a.d.pieces[0].extra='ignored';a.spot.other='ignored';a.vehicle='ignored';
  const saves=await Promise.all([send('owner','create',a),send('partner','create',b)]);
  assert.deepEqual(saves.map(v=>v.status),[201,201]);
  assert.equal((await send('partner','create',b)).status,200);
  const r=await send('owner'),v=r.versions.find(v=>v.id===a.id);
  assert.equal(r.versions.length,2);assert.ok(v.mine);
  assert.ok(!JSON.stringify(r).includes('ignored'));assert.deepEqual(v.d,fresh());
  assert.equal((await send('owner','list',{seen:r.stamp})).versions,undefined);
  assert.equal((await send('partner','edit',{...a,rev:1})).status,409);
  assert.equal((await send('owner','edit',{...a,name:'New title',rev:1,d:fresh(2)})).status,200);
  const u=(await send('partner')).versions.find(v=>v.id===a.id);
  assert.equal(u.name,'New title');assert.deepEqual(u.d,fresh());
  assert.equal((await send('owner','remove',{id:a.id,rev:1})).status,409);
  assert.equal((await send('partner','remove',{id:a.id,rev:2})).status,409);
  assert.equal((await send('owner','remove',{id:a.id,rev:2})).status,200);
  assert.equal((await send('partner')).versions.length,1);
});
test('Malformed or impossible shared layouts and oversize payloads are rejected',async t=>{
  const send=setup(t,true);
  const a=version();a.d.pieces[0].x=-33;
  assert.equal((await send('owner','create',a)).status,400);
  assert.equal((await send('owner','create',{...version(),name:'   '})).status,400);
  assert.equal((await send('owner','create',{...version(),spot:{mode:'walk',time:0,room:'hall'}})).status,400);
  assert.equal((await send('owner','create',{...version(),note:'a'.repeat(70000)})).status,413);
  assert.equal((await send('owner')).versions.length,0);
});

test('Two members see the actual extensions and earlier versions keep their old sofas',async t=>{
  const send=setup(t,true),legacy=version(),open=version();
  for(const key of Object.keys(sofaDefaults))delete legacy.d.cfg[key];
  assert.equal((await send('owner','create',legacy)).status,201);
  for(const [k,i] of [['sofaModel',1],['gorSize',2],['sofaPull',3],['guestUse',3],['guestPull',4]])open.d=changeOption(open.d,k,i);
  assert.equal((await send('partner','create',open)).status,201);
  const items=(await send('owner')).versions;
  assert.deepEqual(items.find(v=>v.id===legacy.id).d,fresh());
  assert.deepEqual(items.find(v=>v.id===open.id).d,open.d);
  const damaged=structuredClone(open.d);
  damaged.pieces.find(v=>v.id==='sofa').pull=1;
  assert.equal((await send('partner','create',{...version(),d:damaged})).status,400);
  const closed=changeOption(open.d,'sofaPull',0);
  assert.equal((await send('owner','create',{...version(),d:closed})).status,201);
  assert.ok((await send('partner')).versions.some(v=>!v.mine&&v.d.cfg.gorSize===2&&v.d.cfg.sofaPull===0));
});

test('Sharing a dated garden view keeps the selected camera preset and ignores unsupported lenses',async t=>{
  const send=setup(t,true);
  for(const focalLength of [24,16,2,'24']){
    const v=version();
    v.spot={room:'garden',mode:'walk',time:{date:'2026-05-13',minute:722},
      view:{body:{x:6.327,z:-3.958,pitch:.08,yaw:-1.44},orbit:{x:5,z:5,y:.03,heading:1.2,tilt:.82,scale:1},
        eye:1.42,fov:57,customFov:57,vantage:3,focalLength}};
    assert.equal((await send('owner','create',v)).status,201);
    const {versions}=await send('partner');
    const {spot}=versions.find(item=>item.id===v.id);
    assert.deepEqual(spot.time,v.spot.time);
    assert.equal(spot.view.vantage,3);
    assert.equal(spot.view.focalLength,[16,24].includes(focalLength)?focalLength:undefined);
  }
});
