import {privacyOptions} from './privacy-options.js';
import {views as privacyViews,privacySeats,privacySeat} from './sightlines.js';
import {nearStop,stopAt} from './viewpoints.js';
import {lightPanel} from './lamp-panel.js';
import {initialPlace,changePlace,outlookPose,placePanel,placeTools} from './place.js';
import {copyDialog} from './copy-dialog.js';
import {shop} from './shop.js';
import {fitNearby} from './placement.js';
import {cyclingRoom,officeRoom,roomName} from './ride-room.js';
import {createChecks,checks} from './everyday.js';
import {planFor} from './survey.js';
import {editMeasurements} from './measurements.js';
import {planPicture} from './clearance.js';
import {studyIndex,studies} from './frames.js';
import {cameraAlbum} from './album.js';
import {printRoom} from './print.js';
import {seatViews} from './seats.js';
import {isSleeper,optionFor} from './sweef.js';
import {linkedExample,applyExample,settings,exampleFit} from './sofa-examples.js';
import {sharing} from './sharing.js';
import {walkEye,cameraNamesFor} from './lens.js';
import {makeMaterials} from './materials.js';
import {createViewer,walkKeys} from './viewer.js';
import {PI,keys,rooms,roomAt,clamp,xy,dist} from './site.js';
import {groups,adjusted,changeOption,resetRoom,kindName,conflict,roomVersion,validDesign,sameDesign} from './design.js';
import {linework,dimensions,houseBox,lotBox} from './drawing.js';
import {createEditor,findRoomFor,cm,fmt,measureLabel,sizeLimits} from './editor.js';
import {icon,button,wordmark,escape} from './icons.js';
import {studyPanel,sunButton,plantingLink} from './sun-panel.js';
import {weatherLink,weatherValue,conditions} from './weather.js';
import {times} from './render.js';
import {swedishNow,isStudy,localMinute,clockText,presetMinutes} from './solar.js';
import {topBar,editBar,finishPanel,roomPanel,catalogPanel,itemPanel,designsPanel,changeList,roomList,timeList,weatherList,projectInfo,guide} from './panels.js';
import {createState,download,stamp,validSpot,importCopy} from './storage.js';

const $=q=>document.querySelector(q);
const original=document.documentElement.outerHTML;
const store=createState(document),s=store.state;
const mobile=matchMedia('(max-width: 760px) and (min-height: 491px), (max-width: 549px)');
const touch=matchMedia('(pointer:coarse)');
s.mini=!mobile.matches;
const top=$('#top'),panel=$('#panel'),canvas=$('#scene'),popup=$('#popup'),dialog=$('#dialog'),viewer=$('#viewer'),plan=$('#plan');
const toast=$('#toast'),mapBox=$('#mapBox'),mini=$('#mini'),pin=$('#mapPin'),hints=$('#hints'),toolArea=$('#sceneTools'),joystick=$('#joystick');
let lab=null,cameras=null,view=null,toastTimer,menuOwner=null,hintTimer,savedTimer,orientation=0,opened=false,compareToken=0;
let place=initialPlace(),returnTo=null;
const selected=()=>s.d.pieces.find(v=>v.id===s.selected);
const resolve=k=>k?.startsWith('p')?s.presets[+k.slice(1)]:k?.startsWith('s')?cloud.get(k.slice(1)):s.versions[+k.slice(1)];
const tool=(act,ic,name,cl='float-button',sz=18)=>button(ic,name,act,cl,sz);
const onPlan=()=>s.mode==='plan',onFoot=()=>s.mode==='walk';
const byId=id=>document.getElementById(id);
function say(message,warn=false){
  clearTimeout(toastTimer);toast.classList.toggle('warn',warn);toast.textContent=message;
  toast.hidden=false;toastTimer=setTimeout(()=>{toast.hidden=true},warn?3400:2450);
}
function mapOptions(){
  return {plot:editor.plot,clearance:onPlan()&&editor.heat,probe:onPlan()&&editor.heat?editor.probe:null};
}
function save(){
  s.map=mapOptions();
  clearTimeout(savedTimer);
  if(lab?.active)return;
  cameras?.change();
  const local=s.local;
  if(!store.save(view?.view())&&local)say('Browser storage is unavailable. Use Share a copy to keep your designs.',true);
}
function historyUI(){
  const u=$('[data-act="undo"]'),r=$('[data-act="redo"]');
  if(u)u.disabled=!store.undo.length;
  if(r)r.disabled=!store.redo.length;
}
function header(){
  top.innerHTML=topBar(s);
  historyUI();
}
function expandMobile(value=true){
  opened=value;
  document.body.classList.toggle('expanded',mobile.matches&&value);
  panel.querySelector(".mobileToggle")?.setAttribute("aria-expanded",String(value));
}
function beginCheck(key){
  if(s.editing)setEditing(false);
  if(!view||s.flat)return;
  if(!onFoot())setMode('walk');
  if(s.collapsed)collapse(false);
  lab??=createChecks({s,view,panel,render:()=>renderPanel(),expand:expandMobile,
    notify:()=>{
      document.body.classList.toggle('testing',!!lab?.active);
      mapUI();doorLinks();hints.hidden=true;
    }});
  lab.start(key);
  expandMobile(false);
}
function reviewCheck(){
  if(!lab?.active)return;
  const d=lab.design;
  const obstruction=d.pieces.find(p=>conflict(p,d));
  const preview=changeList(s,{d,name:checks[lab.kind][0]},true);
  const note=obstruction?`<p>Move the ${escape(kindName(obstruction).toLowerCase())} in Floor plan to clear this layout first.</p>`:
    '<p>This updates your current layout. Existing saved versions stay as they are. Undo restores the previous layout in one step.</p>';
  const buttons=obstruction?'<button class="wide secondary" data-act="close">Back to test</button>':actions('Apply layout','keepCheck');
  modal(preview+note+buttons,'review');
}
function keepCheck(){
  if(!lab?.active)return;
  const d=lab.design;
  if(!validDesign(d)||d.pieces.some(p=>conflict(p,d)))return;
  const room=lab.kind==='bike'?cyclingRoom(d.cfg):lab.kind==='sofa'?'living':'front';
  dialog.close();lab.close();
  commit(d);goRoom(room,0,true);save();
  say('Layout applied. Use Undo to restore the previous one.');
}
function endCheck(){
  if(!lab?.active)return;
  lab.close();renderPanel();expandMobile(false);controls();hints.hidden=true;save();
}
const lamps=lightPanel({s,panel,overlay:$('#lampMarkers'),viewer:()=>view,commit,show:showLamps,refresh:renderPanel,visit:r=>goRoom(r,0,true)});
function showLamps(r=s.room){
  if(!view||s.flat||s.compare)return;
  endCheck();closeMenu();
  if(s.editing)setEditing(false);
  if(!onFoot())setMode('walk');
  if(s.collapsed)collapse(false);
  lamps.chooseRoom(r);s.panel='lamps';
  renderPanel();controls();expandMobile(true);
}
function showPlace(id='all',restore=null){
  if(!view||s.flat||s.compare)return;
  endCheck();closeMenu();
  if(s.editing)setEditing(false);
  if(s.panel!=='place')returnTo=!onFoot()?{mode:s.mode,view:view.view()}:null;
  if(!onFoot())setMode('walk');
  if(s.collapsed)collapse(false);
  place=initialPlace();s.panel='place';
  if(restore){
    const {id,reverse,eye,level}=restore;
    place={id,reverse,eye,level};
    const seat=privacySeat(s.d,id,restore.seat);
    if(seat)place.seat=seat.id;
    const lens=Number.isFinite(restore.yaw)&&(!restore.seat||seat)?restore:null;
    view.setOutlook(outlookPose(s,place),lens);
    renderPanel();controls();expandMobile(false);
  }else movePlace(id);
}
function seatPrivacy(a,reverse=true){
  const id=privacyViews.find(v=>v.room===a?.room)?.id;
  if(id)showPlace(id,{...initialPlace(),id,reverse,seat:a.id});
  else showPlace('parking');
}
function movePlace(id){
  changePlace(place,id);
  view.setOutlook(outlookPose(s,place));
  renderPanel(['reset','reverse','inside','outside','sit','stand','lower','taller'].includes(id));
  controls();expandMobile(false);
}
function quitPlace(revert=false){
  const before=returnTo;returnTo=null;
  toRoom();
  if(revert&&before){
    setMode(before.mode,true);
    if(before.mode!=='plan')view.setView(before.view);
  }
  expandMobile(false);save();
}
function markSightline(){
  const dot=toolArea.querySelector('[data-sight-marker]');
  if(!dot)return;
  const target=s.sightMarker!==false&&view?.outlookTarget();
  dot.hidden=!target;
  if(target){dot.style.left=target.x+'%';dot.style.top=target.y+'%'}
}
function refreshSightline(){
  const button=toolArea.querySelector('[data-act="sightMarker"]'),result=panel.querySelector('[data-sight-result]');
  if(!button||!result)return;
  button.querySelector('span').textContent=result.querySelector('b').textContent;
  button.setAttribute('aria-pressed',String(s.sightMarker!==false));
  button.dataset.blocked=toolArea.querySelector('[data-sight-marker]').dataset.blocked=result.dataset.blocked;
  markSightline();
}
function pointOnMap(){
  const marker=panel.querySelector('[data-place-bearing]');
  if(marker&&view?.inOutlook)marker.setAttribute('transform','rotate('+(view.outlookView().yaw*180/PI)+')');
}
function renderPanel(keep=false){
  lamps.cancel();
  if(view?.inOutlook&&s.panel!=='place'){view.setOutlook(null);controls()}
  if(lab?.active&&s.panel!=='trial')lab.close();
  const scroll=keep?panel.querySelector('.scroll')?.scrollTop||0:0;
  let html;
  if(s.panel==='trial'&&lab?.active)html=lab.html();
  else if(s.panel==='place')html=placePanel(s,place,view?.app.shared.lamps.value,view?.curtainCrossings);
  else if(s.panel==='lamps')html=lamps.html();
  else if(s.panel==='item'&&selected()&&(onPlan()||s.editing))html=itemPanel(s,selected(),editor.gaps);
  else if(s.panel==='finish'&&s.editing&&s.surface)html=finishPanel(s,s.surface);
  else if(s.panel==='catalog'&&(onPlan()||s.editing))html=catalogPanel(s);
  else if(s.panel==='designs')html=designsPanel(s);
  else {s.panel='room';html=roomPanel(s)}
  panel.innerHTML=html;panel.dataset.page=s.panel;
  lab?.refresh();lamps.rebuild();
  if(s.panel==='place'){pointOnMap();refreshSightline()}
  if(s.panel==='designs')requestAnimationFrame(()=>{
    for(const n of panel.querySelectorAll('.version:has(.read-note) small')){
      n.closest('.version').classList.toggle('clipped',n.scrollHeight>n.clientHeight+1);
    }
  });
  if(scroll)panel.querySelector('.scroll').scrollTop=scroll;
  panel.querySelector('.mobileToggle')?.setAttribute('aria-expanded',String(opened));
  const show=$('#openPanel');
  show.innerHTML=icon('panel',17)+(s.panel==='place'?'Neighbourhood':s.panel==='lamps'?'Lamps':escape(roomName(s.room,s.d.cfg)));
  panel.classList.toggle('mobile-detail',s.panel!=='room');
  editControls();
  doorLinks();
}
function editControls(){
  const target=$('#editTools');
  viewer.dataset.editing=String(!!s.editing);
  target.hidden=!s.editing;
  if(s.editing)target.innerHTML=editBar(s,selected());
  view?.direct.draw();
}
function setEditing(next=!s.editing){
  if(!view||s.flat)return;
  closeMenu();endCheck();
  if(next){
    if(onPlan())setMode('doll');
    if(view.seated)view.rise();
    if(s.collapsed)collapse(false);
    s.widths=false;
  }
  view.stop();s.editing=next;s.selected=s.surface=null;s.panel='room';
  header();renderPanel();controls();expandMobile(false);
  if(next){hints.hidden=true;canvas.focus({preventScroll:true})}
}
function selectDirect(id,field=null){
  s.selected=id;s.surface=field;
  const p=selected();
  if(p){
    s.room=roomAt(p.x,p.z,planFor(s.d.cfg).roomRects);s.panel='item';
  }else if(field){
    if(field!=='floorTone')s.room=keys.find(k=>Object.hasOwn(groups[k],field))||s.room;
    s.panel='finish';
  }else s.panel='room';
  renderPanel();mapUI();
  if(mobile.matches)expandMobile(false);
}
function changePiece(p){
  if(onPlan())return editor.change(p);
  if(!s.editing)return false;
  const why=conflict(p,s.d);
  if(why){say(why,true);return false}
  const next={...p,edited:true};
  if(next.added)next.r=roomAt(next.x,next.z,planFor(s.d.cfg).roomRects);
  s.selected=p.id;s.surface=null;s.panel='item';
  commit({...s.d,pieces:s.d.pieces.map(v=>v.id===p.id?next:v)},'edit');
  return true;
}
function collapse(v){
  s.collapsed=v;document.body.classList.toggle('collapsed',v);
  $('#openPanel').hidden=!v;
  if(!v&&mobile.matches)expandMobile(true);
  if(onPlan())requestAnimationFrame(()=>editor.fit());
}
function toRoom(keep=false){
  s.panel='room';s.selected=null;
  if(onPlan()&&editor.selected)editor.select(null);
  renderPanel(keep);
}
function listDesigns(){
  if(s.editing)setEditing(false);
  lab?.close();
  if(s.collapsed)collapse(false);
  s.panel=s.panel==='designs'?'room':'designs';s.roomOnly=false;
  if(s.panel==='designs')cloud.refresh();
  renderPanel();expandMobile(true);
}
function mapUI(){
  mapBox.hidden=s.panel==='place'||!!s.editing||!s.mini||!onFoot();
  if(mapBox.hidden)return;
  const b=dimensions(lotBox,false,0);
  // A single navigation drawing follows the current room and design.
  mini.innerHTML=`<svg viewBox="${b.join(' ')}" aria-hidden="true">${linework(lab?.design||s.d,{mini:true,highlight:s.room})}</svg>`;
  if(!mapBox.querySelector('.map-hide'))mapBox.insertAdjacentHTML('beforeend',tool('hideMap','minus','Minimise map','map-hide',14));
  if(view)markPosition(view.pos);
}
function markPosition(p){
  if(mapBox.hidden)return;
  const w=mini.clientWidth,h=mini.clientHeight;
  const x=clamp((-p.z+lotBox.Z)/(lotBox.Z-lotBox.z),.018,.982),y=clamp((p.x-lotBox.x)/(lotBox.X-lotBox.x),.034,.962);
  pin.style.left=(mini.offsetLeft+x*w)+'px';pin.style.top=(mini.offsetTop+y*h)+'px';
  pin.style.transform='translate(-50%,-50%) rotate('+p.yaw+'rad)';
}
let linkKey='';
function doorLinks(){
  const guide=$('#widths');
  const sections=view&&s.widths&&onFoot()&&!s.compare&&s.panel==='room'?view.widthGuides():[];
  guide.toggleAttribute('hidden',!sections.length);
  if(sections.length)guide.innerHTML=sections.map(({u,v,U,V,label})=>{
    const angle=Math.atan2(V-v,U-u),dx=Math.sin(angle)*7,dy=Math.cos(angle)*7;
    const d=`M${u} ${v}L${U} ${V}M${u-dx} ${v+dy}l${2*dx} ${-2*dy}M${U-dx} ${V+dy}l${2*dx} ${-2*dy}`;
    return `<path d="${d}" stroke="#fff" stroke-width="4"/><path d="${d}" stroke="#174537" stroke-width="2"/><g transform="translate(${(u+U)/2} ${(v+V)/2})"><rect x="-37" y="-13" width="74" height="26" rx="8" fill="#174537" stroke="#fff" stroke-width="1.5"/><text text-anchor="middle" y="4.3" fill="#fff">${label}</text></g>`;
  }).join('');
  const links=$('#links');
  links.hidden=s.panel==='place'||s.panel==='lamps'||!!s.editing||!onFoot()||sections.length>0||!s.links||!view||!!s.compare||s.panel==='designs'||s.panel==='trial';
  if(links.hidden)return;
  const items=view.shortcuts();
  const key=s.d.cfg.cycleRoom+' '+items.map(x=>x.room).join(' ');
  if(linkKey!==key){
    linkKey=key;
    links.innerHTML=items.map(x=>`<button class="shortcut" aria-label="Enter ${roomName(x.room,s.d.cfg)}" data-jump="${x.room}" data-index="${x.angle}">${icon('up',19)}<span>${roomName(x.room,s.d.cfg)}</span></button>`).join('');
  }
  for(let i=0;i<items.length;i++){
    const {x,y}=items[i];
    links.children[i].style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)';
  }
}
function screenSize(a){
  const n=a.screen;
  return n?`${n.label} ${n.distance.toFixed(2)} m · ${Math.round(n.degrees)}° wide`:'';
}
function seatMenu(n){
  const all=seatViews(s.d),choice=view.seated?.id;
  const order=[s.room,...keys.filter(k=>k!==s.room)];
  const areas=order.map(k=>{
    const room=all.filter(a=>a.room===k);
    if(!room.length)return '';
    const counts=new Map();
    return `<h4>${roomName(k,s.d.cfg)}</h4>`+room.map(a=>{
      const num=(counts.get(a.title)||0)+1;
      counts.set(a.title,num);
      const note=screenSize(a);
      return `<button class="menu-row" data-seat="${escape(a.id)}" aria-pressed="${choice===a.id}">
        <span>${escape(a.title)}${num===1?'':' '+num}${note?' <small>'+note+'</small>':''}</span>${choice===a.id?icon('check',16):''}</button>`;
    }).join('');
  }).join('');
  menu(n,`<div class="seat-list"><div class="seat-title"><h3>Take a seat</h3>${tool('dismiss','close','Close seats','tool',17)}</div>
    <p>Left and right as you face the furniture.</p>
    ${choice&&privacyViews.some(v=>v.room===view.seated.room)?`<button class="menu-row" data-act="seatPrivacy">${icon('eye',17)}Check privacy from here</button>`:''}
    ${choice?`<button class="menu-row" data-act="rise">${icon('walk',17)}Stand up</button>`:''}
    ${areas||'<p>Add a seat in Floor plan first.</p>'}</div>`,'left');
}
function pickSeat(id){
  lab?.close();
  if(!view||!onFoot()||!view.sit(id))return;
  s.panel='room';s.selected=null;currentRoom(view.location);
  if(mobile.matches)expandMobile(false);
  hints.hidden=true;save();
}
function leaveSeat(){
  if(view?.rise()){cameraChanged(view.pos,s.mode,view.vantage);save()}
}
let lastSeat='';
function seatBadge(){
  const target=$('#seatBadge'),trigger=$('[data-act="seats"]');
  if(!target||!trigger)return;
  const a=view?.seated,stamp=a?JSON.stringify([a.id,a.title,screenSize(a),view.view().eye]):'';
  if(stamp===lastSeat)return;
  lastSeat=stamp;
  trigger.setAttribute('aria-pressed',String(!!a));target.hidden=!a;
  trigger.querySelector('span').textContent=a?'Seats':'Sit down';
  joystick.hidden=!!s.editing||!!a||!touch.matches;
  if(!a){target.innerHTML='';return}
  hints.hidden=true;
  const screen=a.screen,info=screen?screenSize(a):Math.round(view.view().eye*100)+' cm eye height';
  const face=screen?`<button data-act="faceScreen" title="${Math.round(Math.abs(screen.turn))}° from straight ahead">Face ${['TV','iPad'].includes(screen.label)?screen.label:'screen'}</button>`:'';
  target.innerHTML=`<div><strong>${escape(a.title)}</strong><small>${info}</small></div>${face}<button class="primary" data-act="rise">Stand up</button>`;
}
function cameraChanged(body,mode,vantage){
  seatBadge();lamps.draw();
  if(s.panel==='place')markSightline();
  doorLinks();
  markPosition(body);
  const t=$('#angleLabel');
  if(!t)return;
  if(view?.seated)t.textContent=view.seated.id==='ride.saddle'?'Saddle':'Seated';
  else if(s.room==='front'&&vantage>=4)t.textContent=vantage===4?'Street view':'Front view';
  else if(s.room==='garden'&&vantage===3)t.textContent='Tree view';
  else if(s.room==='living'&&vantage===4)t.textContent='Shelf view';
  else if(s.room==='living'&&vantage===3||s.room==='guest'&&vantage===2&&!s.d.cfg.cycleRoom&&s.d.cfg.guestUse===3)t.textContent='Sofa view';
  else t.textContent=vantage<0?'Free view':'View '+(vantage+1)+' / '+rooms[s.room].views.length;
}
function planTools(){
  const t=editor.mode==='measure',v=editor.plot;
  $('#planTools').innerHTML=`<button data-act="plot" aria-pressed="${v}" title="Toggle entire plot">${icon('home',17)}<span>${v?'Whole plot':'House'}</span>${icon('down',12)}</button>
    <i class="vsep"></i><button data-act="measure" aria-label="${t?'Done':'Measure'}" aria-pressed="${t}">${icon('measure',17)}<span>${t?'Done':'Measure'}</span></button>
    <button data-act="measurements" title="House measurements" aria-label="House measurements">${icon('edit',16)}<span>Dimensions</span></button>
    <button data-act="clearance" aria-pressed="${editor.heat}" title="Show available width and check routes from the entrance">${icon('walk',17)}Clearance</button>
    ${t?tool('clearMeasure','reset','Clear measurement','tool',16):`<button data-act="labels" aria-label="Show room labels" aria-pressed="${editor.labels}" title="Toggle room labels">${icon(editor.labels?'eye':'eyeOff',17)}<span>Labels</span></button>`}
    ${tool('fit','fit','Fit plan','tool',17)}`;
}
function photoStatus(enabled,passes=0,printing=false){
  const button=byId('quality');
  if(!button||!view)return;
  button.setAttribute('aria-pressed',String(enabled));
  button.style.setProperty('--ready',Math.min(100,100*passes/view.app.samples)+'%');
  button.title=printing?'Rendering photo…':enabled?'Photo view is on. Click to use quick previews.':'Photo view adds softer shadows and a sharper image when you pause.';
  const download=toolArea.querySelector('[data-act=photo]');
  if(download)download.disabled=printing;
}
function sceneMenu(node){
  const item=(act,glyph,label)=>`<button class="menu-row" data-act="${act}">${icon(glyph,18)}<span>${label}</span></button>`;
  menu(node,`<div class="compact-commands">
    ${cameraAllowed()?item('album','bookmark','Saved angles'):''}
    ${item('photo','download',onPlan()?'Download plan':'Download view')}
    ${onFoot()&&!view?.inOutlook?item(s.mini?'hideMap':'showMap','map',s.mini?'Hide mini map':'Show mini map'):''}
    ${item(s.collapsed?'openPanel':'hidePanel','panel',s.collapsed?'Show options':'Hide options')}
    ${item('full',document.fullscreenElement?'shrink':'expand',document.fullscreenElement?'Exit full screen':'Full screen')}
    ${item('help','help','Controls and help')}
    <div><span>Zoom</span>${tool('zoomOut','minus','Zoom out','tool')}${tool('zoomIn','plus','Zoom in','tool')}</div>
  </div>`);
}
function controls(){
  const inspecting=s.panel==='place',walk=onFoot()&&!inspecting,isPlan=onPlan();
  viewer.dataset.inspecting=String(inspecting);
  viewer.dataset.mode=s.mode;canvas.hidden=isPlan;plan.hidden=!isPlan;
  joystick.hidden=!!s.editing||!walk||!touch.matches;
  let left='',middle='';
  if(inspecting)left=placeTools(s,place);
  else if(walk){
    left=`<div class="float-bar camera-angles">${tool('prevAngle','prev','Previous camera angle','tool',16)}<button id="angleLabel" data-act="angles" title="Choose a camera angle" aria-controls="popup" aria-expanded="false">View 1 / ${rooms[s.room].views.length}</button>${tool('nextAngle','next','Next camera angle','tool',16)}</div>`;
    left+=`<button class="float-button seat-trigger" data-act="seats" aria-label="Take a seat" title="Take a seat" aria-haspopup="true" aria-pressed="false">${icon('chair',19)}<span>Sit down</span></button><div class="float-bar" id="seatBadge" hidden></div>`;
    if(!s.mini&&!mobile.matches)left+=tool('showMap','map','Show map','float-button mini-open');
  }else if(!isPlan){
    middle=`<div class="float-bar scope"><button data-act="cutaway" aria-pressed="${s.mode==='doll'&&!view?.wholePlot}">Cutaway</button><button data-act="wholePlot" aria-pressed="${s.mode==='doll'&&view?.wholePlot}">Plot</button><button data-mode="exterior" aria-pressed="${s.mode==='exterior'}">Exterior</button>${tool('fit','fit','Reset view','tool',17)}</div>`;
  }else planTools();
  const floats=mobile.matches?`<button type="button" class="float-button compact-menu" data-act="sceneMenu" aria-label="More view tools" aria-expanded="false" aria-controls="popup">${icon('more',20)}</button>
    ${walk?tool('eye','eye','Eye height and camera controls','float-button quick-eye'):''}`:`<div class="scene-right">${tool('full',document.fullscreenElement?'shrink':'expand','Toggle fullscreen')}${tool('photo',isPlan?'photo':'download','Download image') }${!isPlan?tool('hidePanel','panel','Hide options (H)'):''}</div>
    <div class="scene-zoom">${walk?tool('eye','eye','Eye height and camera controls'):''}<div class="float-bar zoom">${tool('zoomIn','plus','Zoom in','tool',18)}<i></i>${tool('zoomOut','minus','Zoom out','tool',18)}</div>${tool('help','help','Controls and help (?)')}</div>`;
  const quality=isPlan?'':`<button type="button" class="float-button quality" data-act="quality" id="quality" aria-label="Photo view" aria-pressed="false">${icon('aperture',17)}<span>Photo view</span></button>`;
  lastSeat='';toolArea.innerHTML=left+middle+floats+quality+(isPlan?'':`<button class="float-button print-trigger" data-act="render" title="Render a high-resolution photo" aria-label="Render a photo">${icon('photo',18)}<span>Render</span></button>`);
  photoStatus(view?.photo,view?.passes);
  if(inspecting)refreshSightline();
  mapUI();
  if(view&&walk)cameraChanged(view.pos,s.mode,view.vantage);else doorLinks();
  hints.innerHTML=isPlan?'':walk?`<div class="tourTip"><span>${icon('move',16)} Drag to look</span><i></i><span>${icon('mouse',16)} ${touch.matches?'Tap':'Click'} floor to walk</span></div>`:
    `<div class="tourTip"><span>${icon('rotate',17)}Drag to orbit</span><i></i><span>${icon('walk',16)} Select a room to enter</span></div>`;
  if(touch.matches&&!s.editing)hintTimer=resetHintTimer(hintTimer);
  else clearTimeout(hintTimer);
  hints.hidden=s.panel==='lamps'||inspecting||!!s.editing||!!lab?.active||!!view?.seated||!!s.widths&&walk&&['hall','side'].includes(s.room);
}
function resetHintTimer(id){
  clearTimeout(id);return setTimeout(()=>{hints.hidden=true},4500);
}
function dismissTip(){clearTimeout(hintTimer);hintTimer=setTimeout(()=>{hints.hidden=true},1100)}
function currentRoom(r){
  if(!Object.hasOwn(rooms,r))return;
  s.room=r;
  if(s.panel==='room'||s.panel==='designs')renderPanel(s.panel==='designs');
  mapUI();
  if(view&&onFoot())cameraChanged(view.pos,s.mode,view.vantage);
}
function goRoom(r,idx=0,walk=false){
  if(!rooms[r])return;
  lab?.close();
  s.room=r;s.panel='room';s.selected=null;
  if(walk&&!s.flat&&s.mode!=='walk'){setMode('walk',true)}
  if(onPlan()){
    if(editor.selected)editor.select(null);
    if(rooms[r].outside&&r!=='deck'&&!editor.plot)editor.togglePlot(true);
    editor.show(s.d,null);
    if(view){view.update(s.d);view.go(r,idx,false)}
  }else if(onFoot())view?.go(r,idx);
  else {
    view?.go(r,idx,false);
    if(s.mode==='exterior'){
      if(rooms[r].outside)view.resetOrbit(false,r);
      else setMode('doll');
    }else if(['garden','front','side'].includes(r)&&!view.wholePlot)view.resetOrbit(true);
  }
  renderPanel();controls();
  if(mobile.matches)expandMobile(false);
}
function setMode(mode,skip=false){
  if(s.flat&&mode!=='plan')return;
  endCheck();
  if(s.panel==='place')quitPlace();
  if(mode===s.mode&&document.body.dataset.ready==='true'&&!s.flat)return;
  closeMenu();
  if(s.editing){view?.direct.cancel();s.editing=false;s.surface=null}
  const old=s.mode;
  s.mode=mode;s.selected=null;
  if(mode==='exterior'&&!rooms[s.room].outside)s.room='front';
  if(s.panel!=='designs'||mode==='plan')s.panel='room';
  document.body.dataset.view=mode;
  canvas.hidden=onPlan();plan.hidden=!onPlan();
  if(view){
    view.stop();view.setMode(mode);
    if(mode==='exterior')view.resetOrbit(false,s.room);
    if(!onPlan()){
      view.update(s.d);view.setTime(s.time,s.weather);view.resize();
      if(mode==='walk'&&old!=='walk'&&!skip&&view.location!==s.room)view.go(s.room,0,true);
    }
  }
  if(onPlan()){
    editor.show(s.d,null);
    if(rooms[s.room].outside&&!editor.plot)editor.togglePlot(true);
  }else editor.hide();
  header();renderPanel();controls();
  if(mobile.matches)expandMobile(false);
}
const sunlight=studyPanel(popup,time=>{
  s.time=time;
  const n=top.querySelector('.day');
  if(n)n.innerHTML=sunButton(time,s.weather);
  view?.setTime(time);
  if(s.panel==='lamps')renderPanel(true);
  clearTimeout(savedTimer);savedTimer=setTimeout(save,240);
});
function sunMenu(n,activate=false){
  if(activate&&!isStudy(s.time)){
    const now=swedishNow();
    chooseLighting({date:now.date,minute:presetMinutes[s.time]??720});
    n=top.querySelector('.day');
  }
  if(isStudy(s.time)){
    menu(n,sunlight.create(s.time,timeList(s))+weatherList(s,view?.wind));
    if(!popup.hidden)sunlight.start();
  }else menu(n,timeList(s)+weatherList(s,view?.wind));
}
function chooseLighting(i){
  s.time=isStudy(i)?localMinute(i):i;header();view?.setTime(s.time,s.weather);save();
  if(s.panel==='lamps'||s.panel==='place')renderPanel(true);
}
function sofaViewIndex(r){return r==='guest'?2:3}
function aimAtSofa(){
  if(!view||!onFoot())return;
  view.go(s.room,sofaViewIndex(s.room));
  if(mobile.matches)expandMobile(false);
  dismissTip();save();
}
function apply(keep=true){
  if(s.selected&&!selected()){s.selected=null;s.panel='room'}
  if(onPlan()){
    if(s.panel==='item'&&selected())s.room=roomAt(selected().x,selected().z,planFor(s.d.cfg).roomRects);
    editor.show(s.d,s.selected);
  }else{
    // A comparison keeps both images on the same camera. Once a layout
    // is applied or undone, re-aim only if the selected seat moved.
    const track=s.panel==='place'&&place.seat&&view?.loaded;
    const prior=track&&privacySeat(track,place.id,place.seat);
    view?.update(s.d);
    if(track){
      const next=privacySeat(s.d,place.id,place.seat);
      if(!next)delete place.seat;
      if(!prior||!next||prior.x!==next.x||prior.z!==next.z||prior.eye!==next.eye){
        view.setOutlook(outlookPose(s,place));controls();
      }
    }
    if(view?.seated&&onFoot())s.room=view.location;
  }
  renderPanel(keep);mapUI();historyUI();save();
}
function commit(d,from='design'){
  if(!store.change(d))return;
  if(from==='pull'&&!onPlan()&&view)view.update(d,false,false,true);
  if(from==='parking'&&!onPlan()&&view){
    const plot=view.wholePlot;
    view.stageDrive();view.update(d,false,true);
    if(plot!==view.wholePlot)controls();
    if(mobile.matches)expandMobile(false);
  }
  if(from==='edit'&&selected()){s.panel='item';s.room=roomAt(selected().x,selected().z,planFor(s.d.cfg).roomRects)}
  apply(true);
}
function changeHistory(step){
  endCheck();
  if(!store.history(step))return;
  apply(true);say(step<0?'Change undone':'Change restored');
}
function setOption(k,i,node){
  if(s.d.cfg[k]===i&&!adjusted(s.d,k))return;
  const next=changeOption(s.d,k,i);
  const obstacle=next.pieces.find(p=>conflict(p,next)&&!conflict(p,s.d)&&p.added);
  if(obstacle){say('Move the extra '+kindName(obstacle).toLowerCase()+' on the floor plan to clear this layout.',true);return}
  const blocked=next.pieces.find(p=>isSleeper(p)&&conflict(p,next));
  if(blocked){
    const reason=conflict(blocked,next);
    const message=reason.startsWith('Overlaps ')?'This position overlaps '+reason.slice(9)+'.':'This position blocks the doorway.';
    say(message+' Move furniture in Floor plan first.',true);return;
  }
  const bad=next.pieces.find(p=>conflict(p,next));
  if(bad){
    say('This layout would overlap the '+kindName(bad).toLowerCase()+'. Move it on the floor plan first.',true);return;
  }
  const keyboard=node?.matches(':focus-visible');
  const rider=view?.seated?.id==='ride.saddle';
  const shelf=onFoot()&&s.room==='living'&&view?.vantage===4&&k==='seating';
  const recenter=onFoot()&&view?.vantage>=0&&['rideLayout','bikeOffice'].includes(k);
  const follow=onFoot()&&view?.vantage===sofaViewIndex(s.room)&&k==='seating';
  commit(next,k==='park'||k==='headlamps'?'parking':['sofaPull','bjornPull','guestPull'].includes(k)?'pull':'design');
  if(follow)aimAtSofa();
  if(k==='cycleRoom'){
    const dest=cyclingRoom(s.d.cfg)||s.room;
    if(rider&&i){goRoom(dest);pickSeat('ride.saddle')}
    else goRoom(dest,0,false);
    save();
  }else if(recenter||shelf){
    view.go(s.room,view.vantage);save();
  }
  if(s.panel==='place'&&mobile.matches)expandMobile(false);
  if(keyboard)panel.querySelector(`[data-opt="${k}"][aria-pressed=true],[data-opt="${k}"][role="switch"]`)?.focus({preventScroll:true});
}
const editor=createEditor(plan,{
  commit:(d,from)=>{commit(d,from)},error:m=>say(m,true),
  selected:id=>{
    s.selected=id;s.panel=id?'item':'room';
    if(id&&selected())s.room=roomAt(selected().x,selected().z,planFor(s.d.cfg).roomRects);
    renderPanel();if(mobile.matches)expandMobile(false);
  },
  tool:planTools,scope:planTools,labels:planTools,
  widths:()=>{if(document.body.dataset.ready==='true')save()},
  locate:r=>{if(s.room!==r){s.room=r;s.panel='room';renderPanel()}}
});
function chooseAdd(k,copy=false){
  if(s.d.pieces.length>=180){say('Remove an item before adding more furniture.',true);return}
  const src=copy?selected():null;
  const room=!copy&&['lounger','trolley','veg','planter','alfresco','deckchair','decksofa','decktable','bistro','pot'].includes(k)&&!rooms[s.room].outside?'deck':s.room;
  const p=findRoomFor(s.d,k,room,src);
  if(!p){say('No clear space in this room. Move a piece or try another room.',true);return}
  commit({...s.d,pieces:s.d.pieces.concat(p)});
  if(onPlan())editor.reveal(p);else {
    if(p.r!==s.room)goRoom(p.r);
    selectDirect(p.id);
  }
  say('Added '+kindName(p).toLowerCase());
}
function removePiece(){
  if(!selected())return;
  const old=selected();
  s.selected=null;s.panel='room';commit({...s.d,pieces:s.d.pieces.filter(p=>p.id!==old.id)});
  say('Removed '+kindName(old).toLowerCase()+'. Undo to bring it back.');
}
function rotatePiece(turn=90){
  const p=selected();if(!p)return;
  const q={...p,a:((p.a-turn)%360+360)%360,edited:true};
  if(conflict(q,s.d)){
    const short=fitNearby(q,s.d,.985);
    if(short){changePiece(short);say('Rotated and shifted to fit');return}
  }
  changePiece(q);
}
function pullSelected(i,node){
  const p=selected();
  if(!isSleeper(p)||optionFor(p))return;
  if(p.pull===i)return;
  const keyboard=node.matches(':focus-visible');
  if(changePiece({...p,pull:i})&&keyboard)panel.querySelector('[data-item-pull][aria-pressed=true]')?.focus({preventScroll:true});
}
function resizePiece(){
  const p=selected();if(!p)return;
  const w=+$('#width').value/100,d=p.k==='round'?w:+$('#depth').value/100;
  const [lo,hi,min,max]=sizeLimits(p);
  if(cm(w)<lo||cm(w)>hi||cm(d)<min||cm(d)>max){say('Choose a size within the shown range.',true);return}
  const q={...p,w,d,edited:true};
  if(conflict(q,s.d)){
    const near=fitNearby(q,s.d,.58);
    if(near){changePiece(near);say('Resized and shifted to fit');return}
  }
  if(changePiece(q))say('Size updated');
}


function closeMenu(){
  if(menuOwner?.hasAttribute('aria-expanded'))menuOwner.setAttribute('aria-expanded','false');
  sunlight.stop();popup.hidden=true;menuOwner=null;
}
function menu(node,content,align='right'){
  if(menuOwner===node&&!popup.hidden){closeMenu();return}
  popup.innerHTML=content;popup.hidden=false;popup.scrollTop=0;menuOwner=node;
  if(node.hasAttribute('aria-expanded'))node.setAttribute('aria-expanded','true');
  const r=node.getBoundingClientRect(),width=popup.offsetWidth,h=popup.offsetHeight;
  const x=align==='left'?r.left:r.right-width,y=r.bottom+8;
  const below=innerHeight-y-8;
  popup.style.left=clamp(x,10,innerWidth-width-10)+'px';
  popup.style.top=(h<below?y:Math.max(9,r.top-8-h))+'px';
  popup.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  if(node.matches(':focus-visible'))popup.querySelector('button')?.focus({preventScroll:true});
}
function modal(markup,cls=''){
  view?.stop();closeMenu();
  dialog.innerHTML=tool('close','close','Close dialog','tool dialogClose')+markup;
  dialog.className=cls;dialog.showModal();
}
const actions=(name,action,cl='primary')=>`<div class="dialog-actions"><button type="button" class="wide secondary" data-act="close">Cancel</button><button type="button" class="wide ${cl}" data-act="${action}">${name}</button></div>`;
const cloud=sharing({
  s,dialog,modal,actions,say,save,
  current:()=>({d:s.d,spot:{room:s.room,time:s.time,weather:s.weather,mode:s.mode,...mapOptions(),view:view?.view(),
    ...(s.panel==='place'&&view?.inOutlook?{place:{...place,...view.outlookView()}}:{})}}),
  openDesigns(){
    if(s.compare)closeCompare();
    if(s.collapsed)collapse(false);
    s.panel='designs';s.roomOnly=false;renderPanel();expandMobile(true);
  },
  visit(key,version){
    if(s.compare)closeCompare();
    s.roomOnly=false;
    useVersion(key,true);
    if(version.note){
      say(version.name);
      const note=document.createElement('button');
      note.type='button';note.className='toast-action';note.textContent='Read note';
      note.onclick=()=>{toast.hidden=true;modal(`<h2>${escape(version.name)}</h2><p class="private-note">${escape(version.note)}</p><div class="dialog-actions"><button class="wide secondary" data-act="close">Close</button><button class="wide primary" data-cloud="browse">My designs</button></div>`)};
      toast.append(note);clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,8000);
    }
  },
  refreshUI(){header();if(['designs','place','lamps'].includes(s.panel)&&!s.compare)renderPanel(true)},
  keepLocal(index,v){
    if(index<0)s.versions.unshift(v);
    else s.versions[index]=v;
    dialog.close();save();header();
    if(s.panel==='designs')renderPanel();
    else if(s.panel==='place'||s.panel==='lamps')renderPanel(true);
    say((index<0?'Saved “':'Updated “')+v.name+'”'+(s.local?' on this device':' for this session'),!s.local);
  },
  copied(id){
    say('Saved to shared designs');
    toast.insertAdjacentHTML('beforeend',`<button type="button" class="toast-action" data-cloud="copy" data-key="${id}">Copy link</button>`);
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,7200);
    if(s.panel==='designs')panel.querySelector('.scroll').scrollTop=0;
  }
});
const shopping=shop({s,dialog,modal,commit,locate(p){
  goRoom(p.r,0,!onPlan());
  if(onPlan())editor.reveal(p);
  else{
    view?.findProduct(p,true);
    if(s.editing)selectDirect(p.id);
  }
  if(mobile.matches)expandMobile(false);
  save();
},placed({d,id,room,field},item){
  commit(d);
  if(s.room!==room||onFoot()&&['stringshelf','sinnerlig'].includes(item.k)&&room==='living')
    goRoom(room,room==='living'&&['stringshelf','sinnerlig'].includes(item.k)?4:0);
  else if(item.shape==='sofa'&&room==='living'&&onFoot())aimAtSofa();
  const piece=id&&d.pieces.find(p=>p.id===id);
  if(onPlan()&&piece)editor.reveal(piece);
  else if(onFoot()&&piece)view.findProduct(piece,!!piece.added);
  if(s.editing)selectDirect(id,field);
  if(field&&!s.editing){
    if(s.panel!=='room')toRoom();
    panel.querySelector('[data-opt="'+field+'"]')?.closest('.field')?.scrollIntoView({block:'nearest'});
  }
  if(mobile.matches)expandMobile(false);
  say(item.name+' in '+roomName(room,d.cfg).toLowerCase()+'. Undo to restore.');
  save();
}});
function saveForm(index=-1){endCheck();cloud.form({index})}
let roomPreview=null;
const roomCopies=copyDialog({s,dialog,modal,key:store.copiesKey,propose(version,preview){
  roomPreview=version;
  if(preview){
    if(s.editing)setEditing(false);
    compare('room-copy');
  }else useVersion('room-copy');
}});
let viewDiff=null;
function compareHere(what){
  if(!view||s.compare||!['place','lamps'].includes(s.panel))return;
  const stored=what==='saved';
  const pick=stored?panel.querySelector('[data-saved-alternative]')?.value:null;
  const version=stored?(pick?resolve(pick):null):privacyOptions(s.d,place.id,view.app.shared.lamps.value)[what];
  if(!version?.d){say('This choice is no longer available.',true);renderPanel(true);return}
  if(sameDesign(version.d,s.d)){say('That design matches the current one.');return}
  // Keep the exact choice until the slider closes, including on a refresh
  // of the shared library. Applying never restores a different viewpoint.
  viewDiff={name:version.name,d:version.d,stored};
  compare('view-diff');
}
function proposal(key){
  if(key==='view-diff')return viewDiff;
  if(key==='room-copy')return roomPreview;
  const v=resolve(key);
  if(!v||!s.roomOnly)return v;
  let d;
  try{d=roomVersion(s.d,v.d,s.room)}catch(e){say(e.message,true);return null}
  if(!validDesign(d)||d.pieces.some(p=>conflict(p,d))){
    say('These rooms would overlap. Move the extra pieces or use the whole design.',true);
    return null;
  }
  return {...v,d};
}
function useVersion(key,revisit=false){
  const v=proposal(key);if(!v)return;
  s.panel='room';s.selected=null;store.change(v.d);
  if(revisit&&validSpot(v.spot)){
    const a=v.spot;
    s.room=a.room;s.time=a.time;s.weather=weatherValue(a.weather);
    const mode=s.flat?'plan':a.mode;
    if(s.mode!==mode)setMode(mode,true);
    if(view){
      view.update(s.d);view.go(s.room,0,false);view.setTime(s.time,s.weather);
      if(!onPlan())view.setView(a.view);
    }
    if(onPlan()){
      editor.show(s.d,null);editor.setTool('move');
      editor.togglePlot(!!a.plot||!!rooms[a.room].outside);
      editor.setHeat(a.clearance===true,a.probe);
    }
    header();controls();
  }
  apply(false);
  if(revisit&&v.spot?.place&&validSpot(v.spot)&&view&&!s.flat)showPlace(v.spot.place.id,v.spot.place);
  if(mobile.matches)expandMobile(false);
  say('Using “'+v.name+'”');
}
function shareDialog(){
  endCheck();
  modal(`<h2>Share a copy</h2><p>Your copy opens in a browser with the current design, ${s.versions.length?`all ${s.versions.length} local version${s.versions.length===1?'':'s'} and ${s.versions.length===1?'its note':'their notes'}`:'any local versions you save before downloading'}. It includes the walkthrough, material samples and any budgets saved with those designs. Room copies, personal camera angles and apartment photos stay on this computer.${s.library.mode==='local'?'':' The shared library and its notes are excluded.'}</p>
    <p class="details">Send the downloaded HTML file to share it. Copies stay separate. Import a copy to bring its versions into this browser.</p>
    ${JSON.parse($('#vehicle').textContent)?'<label class="plate-choice"><input type="checkbox" id="sharePlate"> Include the car’s registration number</label>':''}${actions('Download copy','doExport')}`);
}
function exportCopy(){
  const data=store.portable(original,view?.view(),!!$('#sharePlate')?.checked);
  download(data,'Hus 120 – '+stamp()+'.html','text/html;charset=utf-8');
  dialog.close();say('Downloaded an offline copy');
}
function planImage(d,layers=editor.planLayers(d)){
  const copy=$('#floor').cloneNode(true);
  copy.setAttribute('width',String(plan.clientWidth*2));copy.setAttribute('height',String(plan.clientHeight*2));
  for(const [key,value] of Object.entries(layers.frame||{}))copy.setAttribute(key,value);
  copy.style.fontFamily='system-ui,sans-serif';copy.style.background='#f0f2ed';
  const g=copy.querySelector('#drawing');
  g.innerHTML=linework(d,{labels:editor.labels&&!editor.heat,vertical:editor.vertical,plot:editor.plot,widths:layers.widths});
  if(editor.heat)copy.querySelector('#markers').innerHTML=layers.route;
  copy.removeAttribute('tabindex');
  const xml=new XMLSerializer().serializeToString(copy);
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
}
const photoTitle=()=>view?.inOutlook?'Neighbourhood':onFoot()?roomName(s.room,s.d.cfg):s.mode==='doll'?'Dollhouse':'Exterior';
const cameraAllowed=()=>view&&!view.inOutlook&&!s.flat&&!s.compare&&!lab?.active;
function composeShot(shot,detail,image){
  const enabled=cameraAllowed();
  printRoom({dialog,modal,view,shot,image,title:shot?.title||photoTitle(),detail,
    openAlbum:enabled?()=>cameras.open():null,saveAngle:enabled&&!cameras.full?cameras.pin:null});
}
function studioPrint(){
  if(!view||onPlan())return;
  const detail=isStudy(s.time)?s.time.date+' · '+clockText(s.time.minute):times[s.time].name;
  composeShot(null,detail+(s.weather?' · '+conditions[s.weather]:''));
}
async function photograph(){
  try{
    let pic;
    if(!onPlan()){
      if(view.photo)say('Rendering photo…');
      pic=await view.photoFile();
    }
    else {
      const layers=editor.planLayers(s.d,true),heat=editor.heat;
      const im=new Image();im.src=planImage(s.d,layers);await im.decode();
      pic=planPicture(im,heat?layers:null);
    }
    const label=onPlan()?'Floor plan':photoTitle();
    download(pic,'Hus 120 – '+label+' – '+stamp()+'.png','image/png');say('Saved a picture of this view');
  }catch(e){if(e.message==='interrupted')say('Photo cancelled when the view changed');else if(e.message!=='busy')say('The browser could not save this view.',true)}
}
function closeCompare(load=false){
  if(!s.compare)return;
  ++compareToken;
  if(dialog.open&&dialog.classList.contains("review"))dialog.close();
  const k=s.compare;s.compare=null;
  if(view&&view.loaded!==s.d){view.update(s.d,true);if(!onPlan())view.draw()}
  const surface=$('#compareLayer');surface.innerHTML='';surface.hidden=true;
  view?.setPaused(false);
  top.inert=false;panel.inert=false;
  document.body.classList.remove('comparing');
  if(k==='view-diff'){
    const chosen=viewDiff;viewDiff=null;
    if(load&&chosen){commit(chosen.d);say('Applied “'+chosen.name+'” · Undo to restore')}
    else renderPanel(true);
    if(mobile.matches)expandMobile(!load);
  }else if(load)useVersion(k);
  else if(mobile.matches)expandMobile(true);
}
function reviewChanges(){
  const v=proposal(s.compare);
  if(v)modal(changeList(s,v),'review');
}
function reviewRoom(r){
  const key=s.compare;
  if(!key||!Object.hasOwn(rooms,r)||s.flat)return;
  dialog.close();
  closeCompare();
  goRoom(r,0,true);
  s.panel='designs';renderPanel();
  compare(key);
}
async function refineComparison(surface,version,token){
  const current=()=>token===compareToken&&!!s.compare;
  const line=document.createElement('div');
  line.className='compare-progress';
  line.setAttribute('role','progressbar');line.setAttribute('aria-label','Refining both views');
  const advance=value=>{
    line.setAttribute('aria-valuenow',String(Math.round(value*100)));
    line.style.setProperty('--ready',value*100+'%');
  };
  advance(0);surface.appendChild(line);
  surface.dataset.quality='refining';
  try{
    const before=await view.compareStill(current,x=>advance(x*.5));
    if(!current()||!before)return;
    view.update(version.d,true);
    const after=await view.compareStill(current,x=>advance(.5+x*.5));
    if(!current()||!after)return;
    // Decode before committing either side. Keep the range and its
    // keyboard focus, pointer capture and current position untouched.
    before.alt='Current layout';before.className='still before';
    after.alt='Saved layout';after.className='still';
    surface.querySelector('.before').replaceWith(before);
    surface.querySelector('.still:not(.before)').replaceWith(after);
    surface.dataset.quality='photo';
  }catch(error){
    if(current()){
      console.warn('Using quick comparison',error);
      surface.dataset.quality='quick';
    }
  }finally{
    line.remove();
    if(current()){view.update(s.d,true);view.draw()}
  }
}
function compare(key){
  const version=proposal(key);
  if(!version)return;
  const token=++compareToken;
  s.compare=key;toast.hidden=true;expandMobile(false);
  document.body.classList.add('comparing');
  view?.setPaused(true);top.inert=true;panel.inert=true;
  const surface=$('#compareLayer');
  surface.hidden=false;surface.dataset.quality='preparing';
  surface.innerHTML=`<div class="compare-controls float-bar"><button>Preparing both versions…</button></div>`;
  surface.style.setProperty('--split','50%');
  requestAnimationFrame(()=>{
    if(token!==compareToken)return;
    const d=s.d;
    let a,b;
    try{
      if(onPlan()){if(mobile.matches)editor.fit();a=planImage(d);b=planImage(version.d)}
      else{
        view.resize();a=view.capture();
        try{view.update(version.d,true);b=view.capture()}finally{view.update(d,true);view.draw()}
      }
    }catch(error){console.error(error);closeCompare();say('Could not compare these views.',true);return}
    surface.innerHTML=`<img class="still" alt="Saved layout"><img class="still before" alt="Current layout"><input aria-label="Show more of current version" type="range" min="0" max="100" step="0.2" value="50">
      <div class="divider"><span>${icon('prev',16)}${icon('next',16)}</span></div>
      <div class="compare-names"><span>Current</span><span>${escape(version.name)}</span></div>
      <div class="compare-controls float-bar"><button data-act="closeCompare">Keep current</button><button data-act="changes">Changes</button><button class="primary" data-act="useCompare">${key==='view-diff'&&!version.stored?'Apply change':'Use version'}</button></div>`;
    surface.querySelector('.before').src=a;
    surface.querySelector('.still').src=b;
    const slider=surface.querySelector('input');slider.oninput=()=>surface.style.setProperty('--split',slider.value+'%');
    slider.focus({preventScroll:true});
    surface.dataset.quality=onPlan()?'plan':'quick';
    if(!onPlan()&&view?.photo)refineComparison(surface,version,token);
  });
}
function mapClick(e){
  if(!e.detail){menu(mini,roomList(s),'left');return}
  const area=mini.getBoundingClientRect(), x=lotBox.x+(e.clientY-area.top)/area.height*(lotBox.X-lotBox.x),z=lotBox.Z-(e.clientX-area.left)/area.width*(lotBox.Z-lotBox.z);
  goRoom(roomAt(x,z,planFor(s.d.cfg).roomRects),0,true);
}
function cameraList(n){
  if(!view||!onFoot())return;
  const cfg=s.d.cfg;
  const names=cameraNamesFor(s.room,cyclingRoom(cfg)===s.room,!cfg.cycleRoom&&cfg.guestUse===3);
  const items=names.map((name,i)=>{
    const current=!view.seated&&view.vantage===i;
    return `<button type="button" class="menu-row" data-jump="${s.room}" data-index="${i}" aria-pressed="${current}">
      <small>${String(i+1).padStart(2,'0')}</small><span>${escape(name)}</span>${current?icon('check',16):''}</button>`;
  }).join('');
  menu(n,`<div class="angle-list" role="group" aria-label="Camera angles"><h4>${escape(roomName(s.room,cfg))}</h4>${items}</div><button class="menu-row cameras-entry" data-act="album">${icon('bookmark',16)}<span>Saved angles</span>${icon('next',14)}</button>`,'left');
}
function setAngle(step){
  if(!onFoot()||!view)return;
  if(view.seated){
    const choices=seatViews(s.d).filter(a=>a.room===s.room);
    if(choices.length){
      const index=choices.findIndex(a=>a.id===view.seated.id);
      pickSeat(choices[(index+step+choices.length)%choices.length].id);return;
    }
  }
  const value=view.vantage<0?0:view.vantage+step;
  goRoom(s.room,value,true);
  dismissTip();
}
function deleteVersion(i){
  if(s.versions[i]){
    modal(`<h2>Delete version?</h2><p>You will lose “${escape(s.versions[i].name)}” and its note. Your current design will stay here.</p>${actions('Delete','confirmDelete','danger')}`);
    dialog.dataset.remove=i;
  }
}
function undoReset(){commit(resetRoom(s.d,s.room));say('Room reset. Undo to bring back your layout.')}
function cameraMenu(n){
  const v=view.view(),cm=Math.round(v.eye*100);
  const preset=(value,label)=>`<button data-eye="${value}" aria-pressed="${v.eye===value}">${label}</button>`;
  const toggle=(action,label,checked)=>`<button class="switch" data-act="${action}" role="switch" aria-checked="${checked}">${label}<i></i></button>`;
  menu(n,`<div class="camera-menu">
    <label for="heightRange">${v.seat?'Seated eye height':'Eye height'} <output id="eyeValue">${cm} cm</output></label>
    <input id="heightRange" type="range" min="95" max="${v.seat?155:190}" step="1" value="${cm}">
    <div class="options segment">${v.seat?preset(1.02,'Low')+preset(1.15,'Mid')+preset(1.25,'High'):preset(1.11,'Seated')+preset(walkEye,'Walking')+preset(1.72,'Tall')}</div>
    <label for="angleRange">Field of view <output id="angleValue"></output></label>
    <input id="angleRange" type="range" min="32" max="93" step="1" value="${Math.round(v.fov)}">
    <div class="options segment lens-presets" role="group" aria-label="Camera lenses">
      <button data-act="autoAngle" aria-pressed="${v.customFov===null&&!v.zoomed}">Auto</button>
      <button data-act="chooseLens" data-focal="24" aria-pressed="${v.focalLength===24&&!v.zoomed}" title="Match the 24 mm equivalent lens in the showcase photos">Photo 24 mm</button>
      <button data-act="chooseLens" data-focal="16" aria-pressed="${v.focalLength===16&&!v.zoomed}" title="Wider view for a small room">Wide 16 mm</button>
    </div>
    ${toggle('verticals','Keep walls upright',v.verticals)}
    ${toggle('links','Room shortcuts',s.links)}
    <button class="menu-row" data-act="resetAngle">${icon('reset',16)}Reset camera</button>
    </div>`);
  if(popup.hidden)return;
  syncLens();
}
function syncLens(){
  if(!$('#angleValue'))return;
  const {horizontal,vertical}=view.field();
  const degrees=Math.round(horizontal)+'° × '+Math.round(vertical)+'°';
  $('#angleValue').textContent=degrees;
  $('#angleRange').setAttribute('aria-valuetext',degrees);
  $('#heightRange').setAttribute('aria-valuetext',$('#eyeValue').textContent);
}
popup.addEventListener('input',e=>{
  const n=e.target;
  if(n.id==='heightRange'){
    view.stand(+n.value/100);
    $('#eyeValue').textContent=n.value+' cm';
    for(const preset of popup.querySelectorAll('[data-eye]'))preset.setAttribute('aria-pressed',+preset.dataset.eye===+n.value/100);
  }else if(n.id==='angleRange'){
    view.lens({customFov:+n.value});
    for(const n of popup.querySelectorAll('.lens-presets button'))n.setAttribute('aria-pressed',false);
  }else return;
  syncLens();
  clearTimeout(savedTimer);savedTimer=setTimeout(save,195);
});
const action={
  everyday:()=>beginCheck(),endCheck,reviewCheck,keepCheck,
  project:()=>modal(projectInfo(s),'about'), help:()=>modal(guide(s)),
  measurements:()=>{
    if(s.compare)closeCompare();
    endCheck();
    editMeasurements({s,dialog,modal,apply:d=>{
      commit(d);say(d.cfg.survey?'Measurements updated':'Restored plan dimensions');
    }});
  },
  undo:()=>changeHistory(-1),redo:()=>changeHistory(1),
  rooms:n=>menu(n,roomList(s),'left'),time:n=>sunMenu(n),study:()=>sunMenu(null,true),dismiss:closeMenu,
  previous:()=>goRoom(keys[(keys.indexOf(s.room)-1+keys.length)%keys.length]),
  next:()=>goRoom(keys[(keys.indexOf(s.room)+1)%keys.length]),
  sofaView:aimAtSofa,tryExample,tryPersonal,
  shelfView:()=>{goRoom('living',4,true);revealShelves();save()},
  saddle:enterRide,
  ridePlan:()=>{
    const p=s.d.pieces.find(v=>v.id==='ride');
    if(!p)return;
    const r=roomAt(p.x,p.z,planFor(s.d.cfg).roomRects);
    if(!onPlan())setMode('plan');
    if(editor.heat)editor.setHeat(false);
    editor.reveal(p);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{if(onPlan()&&editor.selected===p.id)editor.focusRoom(r)}));
    save();
  },
  angles:cameraList,prevAngle:()=>setAngle(-1),nextAngle:()=>setAngle(1),
  map:(_,e)=>mapClick(e),hideMap:()=>{s.mini=false;controls()},showMap:()=>{s.mini=true;controls()},
  zoomIn:()=>onPlan()?editor.zoom(1.22):view.zoom(1.13),zoomOut:()=>onPlan()?editor.zoom(1/1.22):view.zoom(1/1.13),
  fit:()=>onPlan()?editor.fit():view.resetOrbit(view.wholePlot,s.room),
  cutaway:()=>{setMode('doll');view.resetOrbit(false);controls()},
  wholePlot:()=>{setMode('doll');view.resetOrbit(true);controls()},
  widths:()=>{
    s.widths=!s.widths;
    if(s.widths&&!view.widthGuides().length)goRoom(s.room,0,true);
    else renderPanel(true);
    if(s.widths){hints.hidden=true;if(mobile.matches)expandMobile(false)}
  },
  sceneMenu,eye:cameraMenu,seats:seatMenu,seatPrivacy:()=>seatPrivacy(view?.seated),rise:leaveSeat,faceScreen:()=>view?.faceScreen(),
  autoAngle:()=>{view.lens({customFov:null});save()},
  chooseLens:n=>{view.lens({focalLength:+n.dataset.focal});save()},
  verticals:()=>{view.lens({verticals:!view.view().verticals});save()},
  links:()=>{s.links=!s.links;doorLinks();save()},
  resetAngle:()=>{view.lens({eye:walkEye,verticals:true,customFov:null});goRoom(s.room,0,true);save()},
  full:async()=>{try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
    else collapse(!s.collapsed);
  }catch{collapse(!s.collapsed)}},
  hidePanel:()=>collapse(true),openPanel:()=>collapse(false),
  mobile:()=>expandMobile(!opened),
  quality:()=>{view.quality(!view.photo);save();say(view.photo?'Photo view refines the light when you pause':'Quick previews on')},
  album:()=>cameras?.open(),render:studioPrint,photo:photograph,save:()=>saveForm(),close:()=>dialog.close(),
  lamps:()=>showLamps(),lampDone:()=>{toRoom();controls();expandMobile(false)},
  place:()=>showPlace(),placeDone:()=>quitPlace(true),
  sightMarker:()=>{s.sightMarker=s.sightMarker===false;refreshSightline()},
  roomCopies:()=>{endCheck();roomCopies()},
  catalogue:()=>{endCheck();shopping.open()},budget:()=>{endCheck();shopping.open('budget')},
  shopPiece:()=>shopping.open('match',selected()),shopWall:()=>shopping.open('walls'),
  pricePiece:()=>shopping.open('budget',selected()),
  edit3d:()=>setEditing(),finishEdit:()=>setEditing(false),snap:()=>{s.snap=s.snap===false;editControls()},
  designs:listDesigns,toRoom:()=>toRoom(),finishPiece:()=>{if(onPlan())editor.select(null);else toRoom();expandMobile(false)},
  export:shareDialog,doExport:exportCopy,
  import:()=>$('#importCopy').click(),
  changes:reviewChanges,closeCompare:()=>closeCompare(false),useCompare:()=>closeCompare(true),
  confirmDelete:()=>{s.versions.splice(+dialog.dataset.remove,1);dialog.close();save();header();renderPanel()},
  arrange:()=>setMode('plan'),resetRoom:undoReset,add:()=>{if(editor.mode==='measure')editor.setTool('move');s.panel='catalog';renderPanel();expandMobile(true)},
  rotate:()=>rotatePiece(),rotateLeft:()=>rotatePiece(-15),rotateRight:()=>rotatePiece(15),
  gaps:n=>n.setAttribute('aria-checked',String(editor.toggleGaps())),
  copy:()=>{if(selected())chooseAdd(selected().k,true)},delete:removePiece,
  plot:n=>menu(n,`<button class="menu-row" data-scope="home" aria-pressed="${!editor.plot}"><span>House & deck</span></button><button class="menu-row" data-scope="plot" aria-pressed="${editor.plot}"><span>Whole plot</span></button>`,'left'),
  measure:()=>{editor.setTool(editor.mode==='measure'?'move':'measure');if(mobile.matches)expandMobile(false)},
  clearance:()=>{editor.setHeat();if(mobile.matches)expandMobile(false)},
  clearRoute:()=>editor.removeRoute(),
  clearMeasure:()=>editor.setTool('measure'),labels:()=>editor.setLabels()
};


panel.addEventListener('input',e=>{lab?.input(e.target);lamps.slider(e.target,false)});
panel.addEventListener('pointercancel',e=>{if(e.target.matches('[data-dimmer]')){lamps.cancel();renderPanel(true)}});
panel.addEventListener('change',e=>{
  if(e.target.matches('[data-privacy-target]')&&s.panel==='place'){
    const seat=privacySeat(s.d,place.id,e.target.value);
    if(seat)place.seat=seat.id;else delete place.seat;
    movePlace('reset');
    if(!mobile.matches)panel.querySelector('[data-privacy-target]')?.focus({preventScroll:true});
    return;
  }
  if(e.target.matches('[data-light-room]')){lamps.chooseRoom(e.target.value);renderPanel()}
  lamps.slider(e.target,true);
  if(e.target.matches('[data-experiment]'))beginCheck(e.target.value);
});
document.addEventListener('click',e=>{
  const map=e.target.closest('[data-street-map]');
  if(map&&s.panel==='place'){
    const transform=map.getScreenCTM();
    if(!transform)return;
    const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse());
    const stop=nearStop(x,y,Math.max(5.3,17/transform.a));
    if(stop)movePlace(stop.id);
    return;
  }
  const n=e.target.closest('button');
  if(!n)return;
  if(menuOwner!==n)closeMenu();
  const a=n.dataset;
  if(lab?.active&&lab.button(n))return;
  if(lamps.button(n))return;
  if(a.cloud){cloud.click(n);return}
  if(a.viewDiff){compareHere(a.viewDiff);return}
  if(a.privacyChart&&s.panel==='place'){s.section=a.privacyChart==='section';renderPanel(true);return}
  if(a.place&&s.panel==='place'){movePlace(a.place);return}
  if(a.act&&action[a.act]){action[a.act](n,e);return}
  if(a.mode){setMode(a.mode);return}
  if(a.room){goRoom(a.room,0,false);return}
  if(a.jump){goRoom(a.jump,Number(a.index),true);dismissTip();return}
  if(a.opt){setOption(a.opt,+a.val,n);return}
  if(a.itemPull){pullSelected(+a.val,n);return}
  if(a.wind){view?.setWind(+a.wind);return}
  if(a.weather){s.weather=weatherValue(+a.weather);chooseLighting(s.time);return}
  if(a.time){chooseLighting(+a.time);return}
  if(a.seat){pickSeat(a.seat);return}
  if(a.eye){view?.stand(+a.eye);save();return}
  if(a.apply){s.roomOnly=a.apply==='room';renderPanel(true);return}
  if(a.revisit){useVersion(a.revisit,true);return}
  if(a.load){useVersion(a.load);return}
  if(a.compare){compare(a.compare);return}
  if(a.review){reviewRoom(a.review);return}
  if(a.edit!==undefined){saveForm(+a.edit);return}
  if(a.trash!==undefined){deleteVersion(+a.trash);return}
  if(a.add){chooseAdd(a.add);return}
  if(a.scope){editor.togglePlot(a.scope==='plot');return}
});
$('#importCopy').addEventListener('change',async e=>{
  const file=e.target.files?.[0];e.target.value='';
  if(!file)return;
  try{
    const versions=importCopy(await file.text(),s.versions);
    if(!versions.length){say('These versions are already in My designs.');return}
    s.versions.unshift(...versions);
    save();header();s.panel='designs';s.roomOnly=false;renderPanel();
    say('Imported '+versions.length+(versions.length===1?' version':' versions')+(s.local?'':' for this session'),!s.local);
  }catch(error){say(error.message||'Could not import that file.',true)}
});
document.addEventListener('submit',e=>{
  e.preventDefault();

  if(e.target.id==='resizeForm')resizePiece();
});
document.addEventListener('pointerdown',e=>{
  if(menuOwner&&!popup.contains(e.target)&&!menuOwner.contains(e.target))closeMenu();
  if(e.target===canvas)dismissTip();
});
dialog.addEventListener('click',e=>{if(e.target===dialog&&!cloud.busy){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
document.addEventListener('fullscreenchange',()=>{controls();view?.resize()});
document.addEventListener('keydown',e=>{
  if(!document.body.dataset.ready||dialog.open||e.target.matches('input:not([type=range]), textarea, [contenteditable=true]'))return;
  const key=e.key.toLowerCase(),mod=e.metaKey||e.ctrlKey;
  if(key==='escape'){
    if(view?.direct.cancel())return;
    if(s.compare)closeCompare();
    else if(!popup.hidden)closeMenu();
    else if(lab?.active)endCheck();
    else if(s.panel==='place')quitPlace(true);
    else if(view?.seated)leaveSeat();
    else if(s.collapsed)collapse(false);
    else if(onPlan()&&editor.mode==='measure')editor.setTool('move');
    else if(onPlan()&&editor.heat&&editor.probe)editor.removeRoute();
    else if(onPlan()&&editor.heat)editor.setHeat(false);
    else if(s.panel!=='room')toRoom();
    else if(s.editing)setEditing(false);
    else if(mobile.matches&&opened)expandMobile(false);
    else view?.stop();
    return;
  }
  if(s.compare||e.target.matches('input[type=range],select'))return;
  if(mod&&key==='z'){e.preventDefault();changeHistory(e.shiftKey?1:-1);return}
  if(mod&&key==='s'){e.preventDefault();saveForm();return}
  if(mod||e.altKey)return;
  if(['1','2','3'].includes(key)){setMode(['walk','doll','plan'][+key-1]);return}
  if(key==='h'){collapse(!s.collapsed);return}
  if(key==='?'){modal(guide(s));return}
  if(key==='p'&&cameraAllowed()){cameras.open();return}
  if(key==='e'&&!s.flat){setEditing();return}
  if(!onPlan()&&!s.editing&&key==='r'){studioPrint();return}
  if((onPlan()||s.editing)&&selected()){
    if(key==='r')rotatePiece();
    if(key==='backspace'||key==='delete'){e.preventDefault();removePiece()}
    if(e.code.startsWith('Arrow')){
      e.preventDefault();const step=e.shiftKey?.01:.05;
      const dx=(+(key==='arrowright')-+(key==='arrowleft'))*step,dz=(+(key==='arrowdown')-+(key==='arrowup'))*step;
      if(onPlan())editor.nudge(dx,dz);
      else {
        const p=selected(),angle=onFoot()?-view.pos.yaw:view.view().orbit.heading;
        const x=p.x+dx*Math.cos(angle)+dz*Math.sin(angle),z=p.z-dx*Math.sin(angle)+dz*Math.cos(angle);
        changePiece({...p,x:Math.round(x*1000)/1000,z:Math.round(z*1000)/1000});
      }
    }
    return;
  }
  if(s.panel==='place'&&stopAt(place.id)&&(key==='arrowleft'||key==='arrowright')){
    e.preventDefault();closeMenu();
    if(!e.repeat)movePlace(key==='arrowleft'?'prevStop':'nextStop');
    return;
  }
  if(onFoot()&&walkKeys.includes(e.code)){
    e.preventDefault();closeMenu();view?.hot(e.code,true,e.timeStamp);dismissTip();
  }
});
document.addEventListener('keyup',e=>{if(walkKeys.includes(e.code))view?.hot(e.code,false,e.timeStamp)});
window.addEventListener('resize',()=>{closeMenu();if(s.compare)closeCompare();if(view)markPosition(view.pos)});
mobile.addEventListener('change',()=>{s.mini=!mobile.matches;expandMobile(false);controls()});

// Keep the options sheet drag area away from furniture, controls and
// scrolling lists. The chevron remains a keyboard and single-tap option.
let swipe=null,ignoreTap=0;
panel.addEventListener('pointerdown',e=>{
  if(!mobile.matches||!e.isPrimary||e.button!==0||!e.target.closest('.room-head'))return;
  ignoreTap=0;
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
  e.target.setPointerCapture(e.pointerId);
});
panel.addEventListener('pointercancel',()=>{swipe=null});
panel.addEventListener('pointerup',e=>{
  if(swipe?.id!==e.pointerId)return;
  const dy=e.clientY-swipe.y,dx=e.clientX-swipe.x;
  swipe=null;
  if(Math.abs(dy)<30||Math.abs(dx)>Math.abs(dy))return;
  ignoreTap=performance.now()+400;
  expandMobile(dy<0);
});
panel.addEventListener('click',e=>{
  if(e.detail&&performance.now()<ignoreTap&&e.target.closest('.room-head')){
    e.stopPropagation();e.preventDefault();ignoreTap=0;
  }
},true);
let stickTouch;
function joystickDrag(e){
  if(e.pointerId!==stickTouch)return;
  const b=joystick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,z=e.clientY-b.top-b.height/2;
  const scale=Math.max(26,Math.hypot(x,z)),dx=x/scale,dz=z/scale;
  joystick.firstElementChild.style.transform='translate('+dx*23+'px,'+dz*23+'px)';view?.setStick(dx,dz);
}
function joystickEnd(){stickTouch=null;view?.setStick(0,0);joystick.firstElementChild.style.transform=''}
joystick.onpointerdown=e=>{joystick.setPointerCapture(e.pointerId);stickTouch=e.pointerId;joystickDrag(e)};
joystick.onpointermove=joystickDrag;joystick.onpointerup=joystick.onpointercancel=joystickEnd;
window.addEventListener('pagehide',()=>{if(document.body.dataset.ready)save()});
function ready(){
  $('#loading').hidden=true;
  top.inert=panel.inert=toolArea.inert=false;
  document.body.dataset.ready='true';
}
function backup(message){
  view?.stop();s.flat=true;s.mode='plan';s.panel='room';
  const map=s.map;
  setMode('plan');
  if(map&&!linkedRoom()){
    editor.togglePlot(!!map.plot);
    editor.setHeat(!!map.clearance,map.probe);
  }
  ready();revealSofaOptions();linkedTools();say(message,true);
}
// A catalogue link first frames the room. Keep the current design untouched
// until the visitor chooses to try the example, then make one undoable edit.
let offered=null;
function showExample(){
  const ex=linkedExample(location.hash);
  if(!ex||dialog.open)return;
  offered=ex;
  const guest=ex.room==='guest';
  const fit=exampleFit(ex);
  const position=ex.state==='Chaise'?'Left chaise':ex.state;
  const name=ex.label+' · '+position;
  const spot=guest?'Guest room':settings[ex.scene].label+' · Living room';
  const detail=guest&&s.d.cfg.cycleRoom?'This restores the study and turns Bedroom 3 into a guest room with a compact sofa bed.':guest?'This sets the guest room to the compact sofa bed and changes its textiles.':
    settings[ex.scene].place===s.d.cfg.seating?'This changes the sofa and fabric. A table you placed by hand stays put.':
    'This changes the living room layout, sofa and fabric. It resets the standard furniture positions in this room.';
  modal(`<h2>Try this sofa?</h2><p>${spot}</p>
    <div class="sofa-offer"><h3>${name}</h3><span>${fit.approximate?'Approx. ':''}${fit.w} × ${fit.depth} cm</span></div>
    <p>${detail} You can undo this change. Saved versions stay as they are.</p>${actions('Try in room','tryExample')}`,'sofa-dialog');
  try{history.replaceState(null,'',guest?'#guest':'#sweef')}catch{}
}
function tryExample(){
  const ex=offered;
  if(!ex||!dialog.open||!dialog.classList.contains('sofa-dialog'))return;
  const d=applyExample(ex,s.d);
  offered=null;dialog.close();
  if(!validDesign(d)||d.pieces.some(p=>conflict(p,d))){
    say('There is not enough room in this layout. Move furniture in Floor plan and try again.',true);
    return;
  }
  commit(d);aimAtSofa();revealSofaOptions(ex.room);
}
function enterRide(){
  if(!view||s.flat)return;
  if(!onFoot())setMode('walk');
  pickSeat('ride.saddle');
}
function revealShelves(){
  const target=panel.querySelector('.furnish-view')||panel.querySelector('[data-opt="shelving"]')?.closest('.field');
  if(target)panel.querySelector('.scroll').scrollTop+=target.getBoundingClientRect().top-panel.querySelector('.scroll').getBoundingClientRect().top-9;
}
// A deep link can focus a layout and offer the missing pieces. Only the
// visitor can accept a change to an existing draft. Every offer is undoable.
let personalOffer=null;
function personalLink(hash){
  const c=s.d.cfg,cycling=hash!=='#furnishings';
  const pair=cycling&&!c.cycleRoom;
  const furniture=(!cycling||pair&&c.shelving===1&&c.readingLight===1)&&
    (c.shelving!==0||c.readingLight!==0||!s.d.pieces.some(p=>p.id==='books')||!s.d.pieces.some(p=>p.id==='lamp'));
  if(!cycling)revealShelves();
  if(dialog.open)return;
  if(!pair&&!furniture){
    if(hash==='#rider')enterRide();
    return;
  }
  personalOffer={hash,pair,furniture};
  const text=pair?'Bedroom 3 gets a Zwift Ride with an iPad and a black Canyon Aeroad. Bedroom 2 becomes a shared office. ':'';
  const living=furniture?'Try open String-style shelves and a SINNERLIG bamboo floor lamp in the living room.':'';
  modal(`<h2>${pair?'Try Ride &amp; work?':'Try the new furnishings?'}</h2><p>${text}${living}</p>
    <p>This changes your current layout. You can undo it. Saved versions stay as they are.</p>
    ${actions('Try layout','tryPersonal')}`,'personal-dialog');
}
function tryPersonal(){
  if(!personalOffer||!dialog.open||!dialog.classList.contains('personal-dialog'))return;
  const {pair,furniture,hash}=personalOffer;personalOffer=null;dialog.close();
  let next=s.d;
  if(pair)next=changeOption(next,'cycleRoom',2);
  if(furniture){
    next=changeOption(changeOption(next,'shelving',0),'readingLight',0);
    if(s.d.cfg.shelving===1)next=changeOption(next,'shelfWidth',2);
  }
  if(next.pieces.some(p=>conflict(p,next))){
    say('The new furniture would overlap a piece in this layout. Your current design is unchanged.',true);return;
  }
  commit(next);
  if(pair)goRoom('guest',0,true);
  else {goRoom('living',4,true);revealShelves()}
  if(hash==='#rider')enterRide();
  save();
}
// Private version links are handled separately.
function linkedRoom(){
  const slug=location.hash.slice(1);
  const ex=linkedExample(location.hash);
  if(ex)return ex.room;
  if(slug.startsWith('try-')&&Object.hasOwn(checks,slug.slice(4)))return {kitchen:'kitchen',wardrobes:'bed',doors:'hall',car:'front',bike:cyclingRoom(s.d.cfg)||'guest',sofa:'living'}[slug.slice(4)];
  if(slug==='cycling'||slug==='rider')return cyclingRoom(s.d.cfg)||'guest';
  if(slug==='office')return officeRoom(s.d.cfg);
  if(slug==='furnishings'||slug==='lamps')return 'living';
  if(slug==='sweef'||slug==='seated'||slug==='clearance'||slug==='render')return 'living';
  if(slug==='sun')return 'kitchen';
  if(slug==='showcase')return 'front';
  const reference=studies[studyIndex(location.hash)];
  if(reference)return reference.room;
  if(slug==='edit')return 'living';
  if(slug==='measurements')return 'hall';
  if(slug==='photos'||slug==='interiors'||slug==='overcast')return 'living';
  if(slug==='rain'||slug==='snow'||slug==='facade'||slug==='elevation')return 'front';
  if(slug==='orchard'||slug==='breeze'||plantingLink(location.hash))return 'garden';
  return keys.find(k=>k===slug||rooms[k].name.toLowerCase().replace(/[^a-z0-9]+/g,'-')===slug);
}
function linkedAngle(){
  const ex=linkedExample(location.hash);
  if(location.hash==='#rain')return 1;
  if(location.hash==='#snow'||location.hash==='#facade'||location.hash==='#furnishings')return 4;
  if(location.hash==='#elevation')return 5;
  if(location.hash==='#orchard'||location.hash==='#breeze'||plantingLink(location.hash))return 3;
  return ex?sofaViewIndex(ex.room):location.hash==='#sweef'?sofaViewIndex('living'):0;
}
function revealSofaOptions(room){
  if(!room&&(!linkedAngle()||!['living','guest'].includes(s.room)))return;
  const target=panel.querySelector((room||s.room)==='guest'?'[data-opt="guestUse"]':'[data-opt="sofaModel"]')?.closest('.field');
  if(target)panel.querySelector('.scroll').scrollTop+=target.getBoundingClientRect().top-panel.querySelector('.scroll').getBoundingClientRect().top-16;
}
function linkedTools(){
  if(!dialog.open&&location.hash==='#breeze'&&view){
    view.setWind(1);
    say(matchMedia('(prefers-reduced-motion: reduce)').matches?'Wind is paused for reduced motion.':'Breeze on · Adjust wind in the lighting menu.');
  }
  if(!dialog.open&&location.hash==='#street-view')showPlace('avenue');
  if(!dialog.open&&location.hash==='#sofa-privacy'){
    const seats=privacySeats(s.d,'parking');
    seatPrivacy(seats.find(a=>a.id==='sofa.centre')||seats.find(a=>a.piece==='sofa')||seats[0],false);
  }
  if(!dialog.open&&location.hash==='#lamps'&&view){chooseLighting(3);showLamps()}
  if(!dialog.open&&['#privacy','#neighbourhood'].includes(location.hash))showPlace(location.hash==='#privacy'?'parking':'all');
  if(location.hash==='#edit'&&view&&!dialog.open)setEditing(true);
  if(!dialog.open&&location.hash==='#room-copies')action.roomCopies();
  if(!dialog.open&&['#catalogue','#budget'].includes(location.hash))action[location.hash.slice(1)]();
  const sky=weatherLink(location.hash);
  if(sky>0&&view){s.weather=sky;chooseLighting(sky===2?3:0)}
  const check=location.hash.startsWith('#try-')?location.hash.slice(5):'';
  if(Object.hasOwn(checks,check))beginCheck(check);
  if(['#cycling','#rider','#furnishings'].includes(location.hash))personalLink(location.hash);
  if(location.hash==='#measurements'&&!dialog.open){
    if(!onPlan())setMode('plan');
    action.measurements();
  }
  if(location.hash==='#clearance'){
    if(!onPlan())setMode('plan');
    editor.setHeat(true);
  }
  if(location.hash==='#render'&&view&&onFoot()&&!dialog.open)studioPrint();
  const reference=studyIndex(location.hash);
  if((reference>=0||['#showcase','#photos','#interiors'].includes(location.hash))&&cameraAllowed()&&!dialog.open)
    cameras.open(location.hash==='#photos'?'personal':location.hash==='#interiors'?'interior':'reference',false,reference);
  if(location.hash==='#seated'&&view&&onFoot()){
    const anchors=seatViews(s.d),a=anchors.find(v=>v.id==='sofa.centre')||anchors.find(v=>v.piece==='sofa')||anchors[0];
    if(a)pickSeat(a.id);
  }
  if(location.hash==='#sun'&&view&&onFoot()){
    const date=swedishNow().date.slice(0,5)+'06-21';
    chooseLighting({date,minute:480});
    sunMenu(top.querySelector('.day'));
  }
  const gardenDate=plantingLink(location.hash);
  if(gardenDate&&view&&onFoot()){
    chooseLighting({date:swedishNow().date.slice(0,5)+gardenDate,minute:578});
    if(!s.d.cfg.tree)say('Turn on Small fruit tree to see it in this view.');
  }
  // These are one-time entry points. A reload should resume the saved
  // chair, date or path, even if it differs from the original link.
  if(reference>=0||sky>0||Object.hasOwn(checks,check)||gardenDate||['#lamps','#breeze','#privacy','#sofa-privacy','#neighbourhood','#street-view','#edit','#catalogue','#budget','#room-copies','#showcase','#photos','#interiors','#measurements','#sun','#seated','#render','#clearance','#cycling','#rider','#furnishings','#office'].includes(location.hash)){
    try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  }
}
window.addEventListener('hashchange',()=>{
  if(['#privacy','#sofa-privacy','#neighbourhood','#street-view','#catalogue','#budget','#room-copies'].includes(location.hash)&&!dialog.open&&document.body.dataset.ready){linkedTools();return}
  const r=linkedRoom();
  if(!r||!document.body.dataset.ready||dialog.open)return;
  if(s.compare)closeCompare();
  closeMenu();goRoom(r,linkedAngle(),true);revealSofaOptions();showExample();linkedTools();
});
async function start(){
  const entry=linkedRoom();
  if(entry){s.room=entry;s.mode=['#clearance','#measurements'].includes(location.hash)?'plan':'walk'}
  top.inert=panel.inert=toolArea.inert=true;
  const loading=$('#loading'),message=loading.querySelector('span');
  const box=dimensions(lotBox,false,.24).join(' ');
  loading.querySelector('.loader-icon').innerHTML=`<svg viewBox="${box}" aria-hidden="true">${linework(lab?.design||s.d,{mini:true,highlight:s.room,plot:true})}</svg>`;
  header();renderPanel();
  await new Promise(r=>requestAnimationFrame(r));
  if(!canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})){
    backup('3D needs WebGL 2. You can still edit and save the floor plan.');return;
  }
  await makeMaterials();
  view=createViewer(canvas,s.d,{
    editing:()=>!!s.editing,selection:selected,choose:selectDirect,placed:changePiece,
    snap:()=>s.snap!==false,rotate:rotatePiece,warning:m=>say(m,true),
    lookMoved:pointOnMap,position:cameraChanged,quality:photoStatus,enter:currentRoom,jump:r=>goRoom(r,0,true),
    onBlocked:()=>say('Choose a clear spot on the floor, or use the map.')
  });
  cameras=cameraAlbum({key:store.albumKey,view,dialog,modal,design:()=>s.d,light:()=>({time:s.time,weather:s.weather}),name:photoTitle,
    enabled:cameraAllowed,canPin:()=>!onPlan(),room:()=>s.room,editing:()=>s.editing,print:composeShot,say});
  view.setPaused(true);
  setMode(s.mode,true);
  // V2 reset eye height on every room change. Retain the new camera
  // preferences even on a deep link, without restoring an old position.
  const legacy=s.entryView&&typeof s.entryView.verticals!=='boolean';
  if(s.entryView&&!legacy)view.lens(s.entryView.seat?{...s.entryView,eye:s.entryView.standingEye}:s.entryView);
  view.go(s.room,linkedAngle(),false);view.setTime(s.time,s.weather);
  if(!entry&&(!legacy||s.mode!=='walk'))view.setView(s.entryView);
  if(!onPlan()){
    message.textContent='Setting the light…';
    await view.app.warm();
    view.resize();
  }
  view.setPaused(false);
  if(!onPlan())view.draw();
  if(onPlan()&&!entry&&s.map){
    editor.togglePlot(!!s.map.plot);
    editor.setHeat(!!s.map.clearance,s.map.probe);
  }
  s.map=mapOptions();
  if(!store.save(view.view()))s.local=false;
  ready();revealSofaOptions();linkedTools();cameras.wake();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();backup('The 3D view was interrupted. Your design is still in the plan.')});
  canvas.addEventListener('webglcontextrestored',()=>{save();location.reload()});
  if(typeof STUDIO_DEBUG!=='undefined'&&STUDIO_DEBUG)window.studio={app:view.app,go:(r,i)=>goRoom(r,i,true),viewer:view,state:s,editor,store,selectRoom:currentRoom,setMode,setOption,chooseLighting,commit,capture:view.capture};
}
const connection=cloud.begin();
start().catch(e=>{console.error(e);backup('Could not start 3D in this browser. You can still use the floor plan.')}).then(()=>{showExample();return cloud.ready(connection)});
