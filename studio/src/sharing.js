import {escape,icon} from './icons.js';
import {validSpot} from './storage.js';

const authLink=(label,out=false)=>`<a class="sign-in" target="_top" data-auth href="/sign${out?'out':'in'}-with-chatgpt?return_to=%2F%3Fstudio%3Dresume">${label} ${icon('next',14)}</a>`;
const status=(lib,compact=false)=>{
  if(lib.mode==='local')return '';
  const c=lib.mode==='member',wrong=lib.mode==='visitor';
  const inner=c?(lib.paired?'You and your partner':'Only you so far'):lib.mode==='loading'?'Checking sign-in…':
    lib.mode==='offline'?'Shared designs unavailable':wrong?'This account isn’t paired':'Save together from any device';
  const link=c?(lib.fixed?authLink('Sign out',true):lib.role==='owner'?`<button type="button" class="sign-in" data-cloud="manage">${lib.paired?'Manage access':lib.pending?'Manage invitation':'Invite partner'}</button>`:authLink('Sign out',true)):
    lib.mode==='offline'?'<button type="button" data-cloud="refresh" class="sign-in">Try again</button>':lib.mode==='loading'?'':authLink(wrong?'Sign out':'Sign in with ChatGPT',wrong);
  return `<div class="sync-banner"><span>${inner}</span>${link}${!c&&wrong&&!compact?'<small>Open your private invitation or sign in with a paired account.</small>':''}</div>`;
};
export function libraryIntro(s){
  const lib=s.library;
  return lib.mode==='local'?'':`<h3>Shared designs</h3>${status(lib)}${lib.mode==='member'&&!lib.versions.length?'<p class="fine">Save your first shared version to get a private link.</p>':''}`;
}
const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
export const credit=v=>(v.mine?'You':'Partner')+' · '+date.format(v.created);
const messages={
  unavailable:'Can’t reach shared designs. Check the connection and try again.',
  changed:'This version changed elsewhere. Reopen it from My designs to see the latest note.',
  permission:'This account no longer has access. Sign in with a paired account.',
  invite:'This invitation has expired or has already been used. Ask for a new invitation.',
  capacity:'The shared library is full. Remove one of your older versions first.',
  name:'Enter a name of up to 100 characters and a note of up to 2,000.',
  size:'This design is too large to share. Try removing a few pieces.',
  scene:'Check the layout for overlaps and try again with a fresh view.'
};
async function request(action,data={}){
  const cancel=new AbortController(),timer=setTimeout(()=>cancel.abort(),12500);
  try{
    const response=await fetch('/api/studio',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
      headers:{'content-type':'application/json','x-hus-request':'studio',...(action==='list'?{'x-hus-read':'list'}:{})},
      body:JSON.stringify({action,...data}),signal:cancel.signal});
    const result=await response.json();
    if(!response.ok)throw Object.assign(new Error(),{code:result.error||(response.status===401||response.status===403?'permission':'unavailable')});
    return result;
  }finally{clearTimeout(timer)}
}
const successKey='hus120.return';
const link=(tag,value)=>location.origin+'/#'+tag+'='+value;
const sharingChoice=`<fieldset class="save-to"><legend>Save to</legend>
  <label><input type="radio" name="target" value="shared" checked>Shared designs</label>
  <label><input type="radio" name="target" value="device">This device</label>
  </fieldset>`;
const isInvite=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const isVersion=v=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(v);

// Account data lives only in this page, separate from the portable design
// document. Applying a layout is always explicit or follows a version link.
export function sharing({s,dialog,modal,actions,say,refreshUI,openDesigns,visit,save,current,keepLocal,copied}){
  const enabled=(location.protocol==='https:'||location.hostname==='127.0.0.1'||location.hostname==='localhost')&&
    document.getElementById('seed').textContent.trim()==='null';
  s.library={mode:enabled?'loading':'local',versions:[]};
  const get=id=>s.library.versions.find(v=>v.id===id);
  let generation=0,waiting=false,busy=false,intent=null,firstLoad;
  const member=()=>s.library.mode==='member';
  const refresh=async(force=false)=>{
    if(!enabled||(waiting&&!force))return;
    const token=++generation,lib=s.library;
    waiting=true;
    let next;
    try{
      const data=await request('list',{seen:lib.stamp});
      if(!['member','guest','visitor'].includes(data.mode))throw Error();
      const versions=data.mode==='member'?data.versions||lib.versions:[];
      next={...data,versions};
    }catch{next={mode:'offline',versions:[]}}
    if(token!==generation)return;
    waiting=false;
    const changed=['mode','stamp','role','pending','paired','fixed'].some(k=>lib[k]!==next[k]);
    s.library=next;
    if(changed)refreshUI();
    return next;
  };
  const msg=error=>messages[error.code]||messages.unavailable;
  const notice=(title,text,controls='')=>modal(`<h2>${title}</h2><p>${text}</p>${controls}`);
  const cta=(name,op,kind='primary')=>`<button class="wide ${kind}" type="button" data-cloud="${op}">${name}</button>`;
  const confirm=(title,text,label,op,danger=false)=>notice(title,text,`<div class="dialog-actions"><button class="wide secondary" type="button" data-act="close">Cancel</button>${cta(label,op,danger?'danger':'primary')}</div>`);
  const urlBox=(title,body,url)=>notice(title,body,`<input readonly aria-label="Private link" value="${escape(url)}"><div class="dialog-actions"><button class="wide secondary" type="button" data-act="close">Done</button>${cta('Copy link','copyInput')}</div>`);
  async function copy(url,field=false){
    try{
      await navigator.clipboard.writeText(url);
      if(field)dialog.querySelector('[data-cloud=copyInput]').textContent='Copied';
      else say('Private link copied');
    }catch{
      if(!field)urlBox('Private version link','Only the two paired accounts can open this design.',url);
      const input=dialog.querySelector('input[readonly]');
      if(input){input.select();input.setSelectionRange(0,input.value.length);dialog.querySelector('[data-cloud=copyInput]').textContent='Select and copy'}
    }
  }
  async function transact(action,data,done){
    if(busy)return;
    const trigger=dialog.querySelector(':focus')||dialog.querySelector('[type=submit]');
    const origin=dialog.firstElementChild;
    busy=true;dialog.setAttribute('aria-busy','true');
    const cancel=e=>e.preventDefault();
    dialog.addEventListener('cancel',cancel);
    dialog.querySelectorAll('button,input,textarea').forEach(n=>n.disabled=true);
    dialog.querySelector('[role=alert]')?.remove();
    let result,error;
    try{
      result=await request(action,data);
    }catch(e){error=e}
    finally{
      busy=false;dialog.removeEventListener('cancel',cancel);dialog.removeAttribute('aria-busy');
      dialog.querySelectorAll('button,input,textarea').forEach(n=>n.disabled=false);
    }
    const here=dialog.open&&dialog.firstElementChild===origin;
    if(error){
      if(here){
        const actions=dialog.querySelector('.dialog-actions');
        actions?.insertAdjacentHTML('beforebegin',`<p role="alert" class="form-error">${msg(error)}</p>`);
        trigger?.focus();
      }else say(msg(error),true);
      if(['permission','changed','invite'].includes(error.code))refresh(true);
      return;
    }
    if(here)dialog.close();
    if(action==='join'){++generation;waiting=false;s.library=result;refreshUI()}
    else refresh(true);
    done(result);
  }
  const doneVersion=({id})=>copied(id);
  async function form(options={}){
    const {index=-1,edit,share,draft}=options;
    const old=edit?get(edit):s.versions[index];
    const editing=!!old&&!share;
    if((edit&&!old?.mine)||(share&&!old))return;
    if(enabled&&s.library.mode==='loading')await firstLoad;
    const lib=s.library,choose=member()&&!editing&&!share;
    const name=old?.name||draft?.name||'Version '+(s.versions.length+lib.versions.length+1),note=old?.note||draft?.note||'';
    const title=share?'Share this version':editing?'Edit version':'Save a version';
    const description=share?'Share a copy of this layout, view, budget and note. The original stays on this device.':
      editing?(edit?'Update the name or note for you both. The layout and link stay the same.':'Update the name or discussion note on this device.'):
      'Save the house, furniture, budget and current view together.';
    const device=enabled&&!member()&&!editing;
    const label=share?'Share version':editing?'Update version':device?'Save on this device':'Save version';
    const scene=old||current(),id=edit||((choose||share)?crypto.randomUUID():null);
    modal(`<form id="versionForm"><h2>${title}</h2><p>${description}</p>
      ${choose?sharingChoice:device?status(lib,true):''}
      <label>Name<input name="name" maxlength="100" autocomplete="off" value="${escape(name)}" required></label>
      <label>What should we discuss? <span>Optional</span><textarea name="note" maxlength="2000" placeholder="For example, could we walk past the chaise with a tray?">${escape(note)}</textarea></label>
      ${choose?`<p class="fine destination">${lib.paired?'You can both see this design, its budget and your note.':'Private until you invite your partner from My designs.'}</p>`:''}
      <div class="dialog-actions"><button type="button" class="wide secondary" data-act="close">Cancel</button><button class="wide primary" type="submit">${label}</button></div></form>`);
    const f=dialog.querySelector('form'),input=f.elements.namedItem('name');
    input.focus();input.select();input.oninput=()=>input.setCustomValidity('');
    if(choose){
      const blurb=f.querySelector('.destination'),together=blurb.textContent;
      f.onchange=()=>blurb.textContent=f.elements.namedItem('target').value==='shared'?together:'Only this browser will keep the design, budget and note.';
    }
    f.onsubmit=e=>{
      e.preventDefault();
      const data=new FormData(f),name=String(data.get('name')).trim(),note=String(data.get('note')).trim();
      if(!name){input.setCustomValidity('Give this version a name.');input.reportValidity();return}
      if(edit)return transact('edit',{id,rev:old.rev,name,note},()=>say('Updated shared version'));
      if(share||data.get('target')==='shared'){
        return transact('create',{id,name,note,d:scene.d,spot:validSpot(scene.spot)?scene.spot:undefined},doneVersion);
      }
      keepLocal(index,{...scene,name,note});
    };
  }
  function manage(){
    const lib=s.library;
    if(lib.role!=='owner'||lib.fixed)return;
    notice(lib.paired?'Shared by two accounts':'Invite your partner',
      lib.paired?'Both accounts can open all shared designs and notes. Only the author can edit a note or delete a version.':
      'Send a private, single-use link to your partner. The first signed-in account to accept can see all shared versions and notes, including earlier ones. The invitation expires after seven days.',
      `<div class="sync-options">${lib.paired?cta('Disconnect partner…','askDisconnect','secondary'):cta(lib.pending?'Replace invitation link':'Create invitation link','invite')+(lib.pending?cta('Revoke invitation','cancel','secondary'):'')}${authLink('Sign out',true)}</div>`);
  }
  function prompt(){
    if(!intent)return;
    const lib=s.library,{join,id,draft,screen}=intent;
    if(lib.mode==='offline')return notice('Can’t reach shared designs','Your local designs are still here. Reconnect and try again.',`<div class="sync-options">${cta('Try again','retry')}</div>`);
    if(!join&&!id){
      intent=null;
      if(screen==='save')form({draft});
      else openDesigns();
      return;
    }
    if(lib.mode==='guest'||(id&&lib.mode==='visitor')){
      const wrong=lib.mode==='visitor';
      notice(join?'Join shared designs':'Private design',wrong?'This account doesn’t have access. Sign out and use a paired account, or open your partner’s invitation first.':join?'Sign in to accept this private invitation. You can review before joining.':'Sign in with a paired account to open the saved design and view.',
        `<div class="sync-options">${authLink(wrong?'Sign out':'Sign in with ChatGPT',wrong)}</div>`);
      return;
    }
    if(join&&!member())return confirm('Join shared designs?','This links your signed-in account to Hus 120. You’ll both see the shared designs and notes. Your existing local designs stay on this device.','Join designs','join');
    intent=null;
    if(join){openDesigns();say('You already have access');return}
    const version=get(id);
    if(version)visit('s'+id,version);
    else notice('Version unavailable','This version may have been deleted. You can still browse the other shared designs.',`<div class="sync-options">${cta('My designs','browse')}</div>`);
  }
  function readLink(){
    const fields=new URLSearchParams(location.hash.slice(1)),id=fields.get('version'),join=fields.get('join');
    let target;
    if(isInvite(join)||isVersion(id))target=isInvite(join)?{join}:{id};
    else if(new URLSearchParams(location.search).get('studio')==='resume'){
      try{
        const data=JSON.parse(sessionStorage.getItem(successKey));sessionStorage.removeItem(successKey);
        target=data?.time>Date.now()-1800000?data.value:{screen:'library'};
      }catch{target={screen:'library'}}
    }else return false;
    history.replaceState(null,'',location.pathname);
    return target;
  }
  function begin(){
    if(!enabled)return;
    const linked=readLink();
    firstLoad=refresh(true);
    return {linked,done:firstLoad};
  }
  async function ready(started){
    if(!started)return;
    window.addEventListener('hashchange',async()=>{
      const target=readLink();
      if(!target)return;
      // Closing the previous dialog asynchronously clears its sign-in intent.
      // Hold the new link separately until the latest library request wins.
      if(dialog.open)dialog.close();
      say(target.join?'Opening invitation…':'Opening shared design…');
      if(await refresh(true)){intent=target;prompt()}
    });
    if(await started.done&&started.linked){intent=started.linked;prompt()}
    const check=()=>{if(!document.hidden&&!dialog.open&&!s.compare)refresh()};
    window.addEventListener('focus',check);
    window.addEventListener('pageshow',e=>{if(e.persisted)check()});
    document.addEventListener('visibilitychange',check);
    setInterval(()=>{if(s.panel==='designs'&&member())check()},10000);
  }
  document.addEventListener('click',e=>{
    if(!e.target.closest('[data-auth]'))return;
    save();
    const f=dialog.open&&dialog.querySelector('#versionForm'),data=f?new FormData(f):null;
    const value=intent||(f?{screen:'save',draft:{name:data.get('name'),note:data.get('note')}}:{screen:'library'});
    try{sessionStorage.setItem(successKey,JSON.stringify({time:Date.now(),value}))}
    catch{
      if(value.join||value.id)say('After signing in, open the private link again.');
    }
  });
  dialog.addEventListener('close',()=>{if(!dialog.open){intent=null;dialog.replaceChildren()}});
  function click(n){
    const op=n.dataset.cloud,id=n.dataset.key,v=get(id);
    switch(op){
      case 'refresh':refresh(true).then(()=>{if(dialog.open&&!dialog.querySelector('#versionForm input[type=radio]')&&member()){
        const f=dialog.querySelector('#versionForm');
        if(f)form({draft:Object.fromEntries(new FormData(f))});
      }});break;
      case 'browse':dialog.close();openDesigns();break;
      case 'retry':refresh(true).then(prompt);break;
      case 'copy':if(dialog.open)dialog.close();copy(link('version',id));break;
      case 'copyInput':copy(dialog.querySelector('input[readonly]').value,true);break;
      case 'share':form({share:true,index:+id});break;
      case 'note':
        if(v)notice(escape(v.name),`<span class="private-note">${escape(v.note)}</span>`,`<div class="dialog-actions">${cta('Copy link','copy','secondary').replace('data-cloud',`data-key="${id}" data-cloud`)}<button class="wide primary" data-act="close">Done</button></div>`);
        break;
      case 'edit':form({edit:id});break;
      case 'delete':
        if(!v?.mine)return;
        confirm('Delete shared version?',`“${escape(v.name)}” and its note will be removed for you both. Its link will stop working. Your current layout stays here.`,'Delete','remove',true);
        Object.assign(dialog.querySelector('[data-cloud=remove]').dataset,{key:id,rev:v.rev});break;
      case 'remove':transact('remove',{id,rev:+n.dataset.rev},()=>say('Shared version deleted'));break;
      case 'manage':manage();break;
      case 'invite':
        transact('invite',{},result=>urlBox('Your private invitation','Send this link only to your partner. It works once, for seven days. You can revoke it in My designs.',link('join',result.token)));break;
      case 'cancel':transact('cancel',{},()=>say('Invitation revoked'));break;
      case 'join':if(intent?.join)transact('join',{token:intent.join},()=>{intent=null;openDesigns();say('Shared designs connected')});break;
      case 'askDisconnect':confirm('Disconnect partner?','Your partner will lose access. All shared versions and notes stay in this library and will be visible to anyone you invite later. Copies already saved on devices will remain.','Disconnect','disconnect',true);break;
      case 'disconnect':transact('disconnect',{},()=>say('Partner disconnected'));break;
    }
  }
  return {get,refresh,form,begin,ready,click,get busy(){return busy}};
}
