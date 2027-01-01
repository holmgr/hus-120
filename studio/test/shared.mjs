// Browser integration against an isolated, in-memory database. Never send
// test credentials to a production URL, even when a test input is changed.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const safari=process.argv.includes('--webkit');
const server=spawn(process.execPath,['scripts/local.mjs'],{cwd:new URL('../../',import.meta.url),stdio:['ignore','pipe','inherit'],env:{...process.env,PORT:'0'}});
let browser;
try{
  const path=await mkdtemp(join(tmpdir(),'hus-library-'));
  const base=(await once(server.stdout,'data'))[0].toString().trim().slice('Preview: '.length);
  assert.match(base,/^http:\/\/127\.0\.0\.1:[0-9]+\/$/);
  browser=await (safari?webkit:chromium).launch(safari?{}:{args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
  console.log('Library fixtures',path);
  const errors=[];
  async function session(identity,mobile=false,entry='',flat=false){
    const c=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1400,height:890},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true});
    const p=await c.newPage();
    if(!safari)await c.grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
    p.setDefaultTimeout(11000);
    if(flat)await c.addInitScript(()=>{
      const old=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(k,...a){return k==='webgl2'?null:old.call(this,k,...a)};
    });
    let who=identity,heldList;
    function pauseNextList(){
      const {promise,resolve}=Promise.withResolvers();
      heldList=promise;
      return resolve;
    }
    const calls=[];
    await p.route(/^https?:/,async route=>{
      const r=route.request(),u=r.url();
      if(!u.startsWith(base)){errors.push('unexpected network request');return route.abort()}
      if(u.startsWith(base+'signin-with-chatgpt?')){
        who='partner';
        return route.fulfill({status:200,contentType:'text/html',body:'<script>location.replace("/?studio=resume")</script>'});
      }
      if(u!==base+'api/studio')return route.continue();
      calls.push(r.postDataJSON().action);
      if(heldList&&calls.at(-1)==='list'){
        const gate=heldList;heldList=null;await gate;
      }
      if(!who)return route.continue();
      return route.continue({headers:{...r.headers(),'oai-authenticated-user-id':'local-'+who,'oai-authenticated-user-email':who+'@example.test'}});
    });
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404')){errors.push(m.text());console.log(m.text().slice(0,240))}});
    const act=(a)=>p.locator('[data-act="'+a+'"]').first().click(),cloud=a=>p.locator('[data-cloud="'+a+'"]').first().click();
    const snap=async tag=>{await p.waitForTimeout(200);await p.screenshot({path:join(path,tag+'.png')})};
    const save=async(name,note,local=false)=>{
      await act('save');
      if(local)await p.locator('[value=device]').check();
      await p.fill('#versionForm [name=name]',name);await p.fill('#versionForm [name=note]',note);
      await p.click('#versionForm [type=submit]');
      await p.locator('dialog').waitFor({state:'hidden',timeout:5000}).catch(async e=>{console.log((await p.locator('dialog').innerText()).slice(-180));throw e});
    };
    const storage=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
    const go=async(url)=>{await p.goto(url);await p.waitForSelector('body[data-ready=true]',{state:'attached',timeout:30000})};
    await go(base+entry);
    const opened=name=>p.locator('#toast').filter({hasText:name}).waitFor();
    return {p,c,act,cloud,snap,save,storage,calls,go,opened,pauseNextList};
  }
  const guest=await session('',false,'',true);
  await guest.act('designs');await guest.p.waitForSelector('[data-auth]');
  await guest.save('Private local test','Local only');
  assert.equal((await guest.storage()).versions.length,1);
  assert.deepEqual([...new Set(guest.calls)],['list']);
  await guest.c.close();
  const a=await session('owner');
  await a.act('designs');await a.p.waitForSelector('[data-cloud=manage]');
  await a.cloud('manage');await a.cloud('invite');
  const invitation=await a.p.locator('[aria-label="Private link"]').inputValue();
  assert.ok(invitation.startsWith(base+'#join='));
  await a.act('close');await a.act('toRoom');
  await a.p.click('[data-opt=seating][data-val="1"]');
  await a.p.click('[data-opt=sofaModel][data-val="1"]');
  await a.p.click('[data-opt=gorSize][data-val="2"]');
  await a.p.click('[data-opt=sofaPull][data-val="3"]');await a.act('sofaView');
  await a.act('time');await a.p.click('[data-time="2"]');
  await a.act('save');await a.snap('choose');await a.act('close');
  await a.save('Sofa at sunset','Sunlight for two <b>safe</b>');
  await a.p.waitForSelector('#toast [data-cloud=copy]');
  const id=await a.p.locator('#toast [data-cloud=copy]').getAttribute('data-key');
  const version=base+'#version='+id;
  await a.cloud('copy');
  if(!safari)assert.equal(await a.p.evaluate(()=>navigator.clipboard.readText()),version);
  if(await a.p.locator('dialog').isVisible())await a.act('close');
  await a.act('designs');await a.p.waitForSelector('[data-revisit="s'+id+'"]');
  await a.snap('library');
  assert.doesNotMatch(JSON.stringify(await a.storage()),/Sofa at sunset|Sunlight for two/);
  const b=await session('',true,invitation.slice(base.length));
  await b.p.waitForSelector('#dialog [data-auth]');await b.snap('invite');
  assert.ok(!b.p.url().includes('join='));
  await b.p.click('#dialog [data-auth]');await b.p.waitForSelector('[data-cloud=join]');
  await b.cloud('join');await b.p.waitForSelector('[data-revisit="s'+id+'"]');
  assert.doesNotMatch(await b.p.locator('article.version').first().innerHTML(),/<b>safe<\/b>/);
  assert.equal(await b.p.locator('[data-cloud=edit]').count(),0);
  await b.snap('phone');await b.go(version);
  await b.opened('Sofa at sunset');const loaded=await b.storage();
  assert.equal(loaded.d.cfg.seating,1);assert.equal(loaded.time,2);assert.equal(loaded.room,'living');
  assert.equal(loaded.d.cfg.sofaModel,1);assert.equal(loaded.d.cfg.sofaPull,3);assert.equal(loaded.d.cfg.gorSize,2);
  assert.equal(loaded.d.pieces.find(p=>p.id==='sofa').w,2.77);
  assert.equal(loaded.d.pieces.find(p=>p.id==='sofa').pull,3);
  assert.equal(loaded.view.vantage,3);
  assert.ok(Math.abs(loaded.view.body.yaw-(await a.storage()).view.body.yaw)<.01);
  await b.p.click('#toast .toast-action');assert.match(await b.p.locator('#dialog').innerText(),/Sunlight for two/);await b.act('close');
  await b.p.click('[data-opt=seating][data-val="2"]');await b.p.click('[data-opt=sofaPull][data-val="4"]');await b.save('Partner version','Keep the reading nook');
  await a.p.bringToFront();await a.p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await a.p.getByText('Partner version',{exact:true}).waitFor({timeout:14500});
  assert.equal((await a.storage()).d.cfg.seating,1);
  assert.equal((await a.storage()).d.cfg.sofaPull,3);
  console.log('Pairing, cross-device saves, link restoration and isolation passed');
  await a.p.locator('[data-compare^=s]').first().click();await a.p.waitForSelector('#compareLayer .divider');await a.act('closeCompare');
  await a.cloud('edit');await a.p.fill('#versionForm [name=note]','Our revised idea');await a.p.click('#versionForm [type=submit]');
  await a.p.getByText('Our revised idea',{exact:true}).waitFor();
  await a.save('Another layout','Device only',true);await a.cloud('share');await a.p.click('#versionForm [type=submit]');
  await a.p.waitForFunction(()=>document.querySelectorAll('[data-revisit^=s]').length===3);
  assert.equal((await a.storage()).versions.length,1);
  await a.act('export');
  const [file]=await Promise.all([a.p.waitForEvent('download'),a.act('doExport')]);
  const exported=await readFile(await file.path(),'utf8');
  assert.ok(exported.includes('Device only'));
  assert.ok(!/Our revised idea|Keep the reading nook|Sofa at sunset/.test(exported));
  await a.cloud('delete');await a.cloud('remove');
  await a.p.waitForFunction(()=>document.querySelectorAll('[data-revisit^=s]').length===2);
  const stranger=await session('other',false,version.slice(base.length),true);
  await stranger.p.getByText('Private design',{exact:true}).waitFor();
  assert.doesNotMatch(await stranger.p.locator('body').innerText(),/Sofa at sunset|Our revised idea/);
  await stranger.c.close();

  // Share an actual seated camera and the civil-time study with the phone.
  // Return a clearance check through the same private library.
  async function saveURL(session,name){
    await session.save(name,'Shared study');
    const copy=session.p.locator('#toast [data-cloud=copy]');
    await copy.waitFor();
    const key=await copy.getAttribute('data-key');
    assert.match(key,/^[a-f0-9-]{36}$/);
    return base+'#version='+key;
  }
  await a.go(base+'?scene=1#seated');
  await a.p.waitForSelector('#seatBadge:not([hidden])');
  await a.act('seats');
  await a.p.click('[data-seat="mainDesk.desk1"]');
  await a.act('time');await a.p.click('[data-weather="2"]');
  await a.act('time');await a.act('study');
  await a.p.fill('#sunDate','2028-02-29');await a.p.fill('#sunTime','10:24');
  await a.act('dismiss');
  const desk=await saveURL(a,'Morning desk');
  await b.go(desk);
  await b.p.waitForSelector('#seatBadge:not([hidden])');
  const reopened=await b.storage();
  assert.equal(reopened.room,'study');assert.equal(reopened.weather,2);
  assert.equal(reopened.view.seat,'mainDesk.desk1');
  assert.deepEqual(reopened.time,{date:'2028-02-29',minute:624});
  await b.snap('seated');
  await b.p.click('#top [data-mode=plan]');await b.act('measurements');
  await b.p.fill('#surveyForm [name=hall]','121,5');
  await b.p.click('#surveyForm [data-category="1"]');
  await b.p.fill('#surveyForm [name=bathDoor]','77');
  await b.p.click('#surveyForm [type=submit]');
  await b.act('clearance');
  const probe=await b.p.evaluate(()=>{
    const floor=document.querySelector('#floor'),box=floor.getBoundingClientRect(),vertical=box.width<box.height*.96;
    const screen=new DOMPoint(vertical?3.15:-6.94,vertical?6.94:3.15).matrixTransform(floor.getScreenCTM());
    return {x:Math.round(screen.x),y:Math.round(screen.y),pixelSize:1/floor.getScreenCTM().a};
  });
  await b.p.mouse.click(probe.x,probe.y);await b.p.waitForSelector('[data-route]');
  // WebKit dispatches at CSS pixel precision. A pixel can represent over
  // five centimetres when the whole house is shown on a small phone.
  const source=(await b.storage()).probe;
  assert.ok(Math.abs(source.x-3.15)<=probe.pixelSize&&Math.abs(source.z-6.94)<=probe.pixelSize,JSON.stringify({probe,source}));
  const check=await saveURL(b,'Hallway route');
  await a.go(check);await a.p.waitForSelector('[data-route]');
  const route=await a.storage();
  assert.equal(route.mode,'plan');assert.equal(route.clearance,true);
  assert.deepEqual(route.d.cfg.survey,{hall:1215,bathDoor:770});
  assert.equal(route.weather,2);
  assert.deepEqual(route.probe,source);
  assert.equal(await a.p.locator('#routeText').textContent(),await b.p.locator('#routeText').textContent());
  await a.snap('route');
  console.log('Cross-device seated study, time and route passed');
  await a.go(base+'?scene=2#rider');
  await a.p.waitForSelector('#seatBadge:not([hidden])');
  await a.p.click('[data-opt=cycleRoom][data-val="1"]');
  await a.p.click('[data-opt=bikeStorage][data-val="0"]');
  const cycling=await saveURL(a,'Saddle at the window');
  await b.go(cycling);
  await b.p.waitForSelector('#seatBadge:not([hidden])');
  const sharedRide=await b.storage();
  assert.equal(sharedRide.room,'study');assert.equal(sharedRide.view.seat,'ride.saddle');
  assert.equal(sharedRide.d.cfg.cycleRoom,1);assert.equal(sharedRide.d.cfg.bikeStorage,0);
  assert.equal(sharedRide.d.pieces.find(v=>v.id==='mainDesk').r,'guest');
  assert.match(await b.p.locator('#seatBadge').innerText(),/iPad/);
  await b.snap('shared-ride');
  await b.go(base+'?scene=3#furnishings');
  if(!await b.p.locator('body').evaluate(n=>n.classList.contains('expanded')))await b.act('mobile');
  await b.p.click('[data-opt=shelfWidth][data-val="0"]');
  await b.p.click('[data-opt=shelfFinish][data-val="1"]');
  const bamboo=await saveURL(b,'Walnut shelves');
  await a.go(bamboo);await a.p.waitForSelector('[data-opt=shelfWidth][data-val="0"][aria-pressed=true]');
  const revised=await a.storage();
  assert.equal(revised.d.cfg.shelfFinish,1);
  assert.equal(revised.d.pieces.find(v=>v.id==='lamp').k,'sinnerlig');
  assert.equal(revised.d.pieces.find(v=>v.id==='books').w,.61);
  console.log('Shared saddle, swapped bedrooms and shelving round trip passed');
  // A budget belongs to its version. Check both directions with the real
  // catalogue, a quoted price, a shared limit and a private room copy.
  await a.act('roomCopies');
  await a.p.fill('[data-copy-name]','Local shelf idea');
  await a.p.click('#roomForm button');await a.act('close');
  await a.act('catalogue');await a.p.click('[data-product="palDining"]');
  await a.p.click('[data-shop=place]');
  await a.act('catalogue');await a.p.click('[data-shop=budget]');
  await a.p.click('[data-line="p:outTable"] [data-status=buy]');
  await a.p.locator('[data-price="p:outTable"]').first().click();
  await a.p.fill('[name=unit]','14500');await a.p.click('[data-shop=apply]');
  await a.p.click('[data-shop=limit]');await a.p.fill('[name=limit]','28000');await a.p.click('[data-shop=apply]');
  await a.act('close');await a.act('save');
  assert.match(await a.p.locator('#versionForm').innerText(),/budget/i);
  await a.act('close');
  const purchase=await saveURL(a,'Terrace and shelves');
  await b.go(purchase);
  await b.opened('Terrace and shelves');
  let chosen=await b.storage();
  assert.equal(chosen.d.pieces.find(v=>v.id==='outTable').sku,'palDining');
  assert.equal(chosen.d.cfg.budget.limit,28000);
  assert.equal(chosen.d.cfg.budget.rows.find(v=>v.id==='p:outTable').unit,14500);
  assert.ok(!JSON.stringify(chosen).includes('Local shelf idea'));
  await b.act('catalogue');await b.p.click('[data-shop=budget]');
  assert.equal(await b.p.locator('[data-planned]').first().getAttribute('data-planned'),'14500');
  await b.p.click('[data-line="p:outTable"] [data-status=maybe]');
  await b.act('close');const reconsidered=await saveURL(b,'Wait on the table');
  // Hold a same-page response to expose stale actions from the previous
  // version and the asynchronous close event of an existing dialog.
  async function followSlowLink(url,name){
    const release=a.pauseNextList();
    try{
      const requested=a.p.waitForRequest(r=>r.url()===base+'api/studio'&&r.postDataJSON().action==='list');
      await a.go(url);await requested;
      await a.p.locator('#dialog').waitFor({state:'hidden'});
      await a.p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      assert.equal(await a.p.locator('#toast .toast-action').count(),0);
    }finally{release()}
    await a.opened(name);
  }
  await followSlowLink(reconsidered,'Wait on the table');
  chosen=await a.storage();assert.equal(chosen.d.cfg.budget.rows.find(v=>v.id==='p:outTable').state,'maybe');
  await a.act('catalogue');await a.p.waitForSelector('#dialog[open]');
  await followSlowLink(purchase,'Terrace and shelves');
  assert.equal((await a.storage()).d.cfg.budget.rows.find(v=>v.id==='p:outTable').state,'buy');
  console.log('Versioned catalogue, two-way budget and private room copies passed');
  // A shared link should restore the selected observer, the direction
  // through the opening, the screening and each lamp on the other device.
  await a.go(base+'?scene=4#lamps');
  await a.p.click('[data-lamp-id="reader"][data-lamp-k="2700"]');
  await a.p.locator('[data-dimmer="reader"]').evaluate(n=>{n.value='47';n.dispatchEvent(new Event('input',{bubbles:true}))});
  await a.p.locator('[data-dimmer="reader"]').dispatchEvent('change');
  await a.act('lampDone');await a.act('place');
  await a.p.click('[data-place=parking]');
  await a.p.click('[data-place=stand]');
  await a.p.selectOption('[data-privacy-target]','sofa.left');
  await a.p.click('[data-opt=southHedge][data-val="3"]');
  await a.p.click('[data-opt=livingBlind][data-val="1"]');
  await a.p.click('[data-place=inside]');await a.act('zoomIn');
  const evening=await saveURL(a,'Evening screening');
  await b.go(evening);await b.p.waitForSelector('[data-place=inside][aria-pressed=true]',{state:'attached'});
  assert.equal(await b.p.locator('[data-privacy-target]').inputValue(),'sofa.left');
  chosen=await b.storage();
  assert.equal(chosen.time,3);assert.equal(chosen.d.cfg.southHedge,3);assert.equal(chosen.d.cfg.livingBlind,1);
  assert.deepEqual(chosen.d.cfg.lighting.reader,[47,2700,true]);
  // Use only the shared layout at this phone's angle. Loading the whole
  // saved spot would switch back to Looking out and to the evening.
  const expand=async()=>{if(!await b.p.locator('body').evaluate(n=>n.classList.contains('expanded')))await b.act('mobile')};
  await expand();await b.p.selectOption('[data-privacy-target]','');
  assert.equal(await b.p.locator('[data-place=stand]').getAttribute('aria-pressed'),'true');
  await expand();await b.p.click('[data-place=outside]');
  await expand();await b.p.click('#panel [data-time="0"]');
  await expand();await b.p.click('[data-opt=livingBlind][data-val="0"]');
  await expand();await b.p.selectOption('[data-saved-alternative]','s'+evening.split('=')[1]);
  await b.p.click('[data-view-diff="saved"]');await b.act('useCompare');
  assert.equal((await b.storage()).time,0);
  assert.equal((await b.storage()).d.cfg.livingBlind,1);
  assert.equal(await b.p.locator('[data-place=outside]').getAttribute('aria-pressed'),'true');
  await b.act('undo');assert.equal((await b.storage()).d.cfg.livingBlind,0);
  await b.act('redo');assert.equal((await b.storage()).d.cfg.livingBlind,1);
  console.log('Partner comparison kept local camera, daylight and undo');
  if(!await b.p.locator('body').evaluate(n=>n.classList.contains('expanded')))await b.act('mobile');
  await b.p.click('[data-place=avenue]');await b.p.click('.on-street [data-place=nextStop]');
  if(!await b.p.locator('body').evaluate(n=>n.classList.contains('expanded')))await b.act('mobile');
  const red=await saveURL(b,'Opposite homes');
  await a.go(red);await a.p.waitForSelector('.on-street');assert.match(await a.p.locator('.on-street').innerText(),/red pair/);
  console.log('Shared dimmer, privacy and two-way street camera passed');
  await a.act('designs');await a.p.waitForSelector('[data-cloud=manage]');
  await a.cloud('manage');await a.cloud('askDisconnect');await a.cloud('disconnect');
  await a.p.getByText('Invite partner',{exact:true}).waitFor();
  await b.go(version);await b.p.getByText('Private design',{exact:true}).waitFor();
  assert.doesNotMatch(await b.p.locator('body').innerText(),/Our revised idea/);
  assert.deepEqual(errors,[]);
  console.log('Compare, edit, share local, portable export, deletion and revocation passed.');
}finally{
  server.kill();
  if(browser)await browser.close();
}
