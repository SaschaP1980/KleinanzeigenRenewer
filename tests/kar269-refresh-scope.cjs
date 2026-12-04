'use strict';
const paths=['src/app/app.js','src/app/inventory-loading-state.js'];
function extract(s,a,b){const start=s.indexOf(a),end=s.indexOf(b,start+a.length);if(start<0||end<0)throw Error('Missing anchor '+a);return s.slice(start,end);}
function scope(Loading){
 let selectedProfileId='p1',currentView='trash',currentProfileState={},currentRecords=[],currentTrashRecords=[],globalListViewMode='detailed',inventoryViewState={},trashViewState={},accountGateState={},currentAppNotice=null,currentInsertionLock={locked:false},currentRenewalConfiguration={},massRenewalUiController=null,archiveTrashInsertionUiController=null;
 let y=0,max=1000,lock=false,synced=0,timer=null,seq=0,hold=null;
 const reads=[],renders=[],limits={inventory:300,trash:1000};
 const setY=n=>{y=Math.max(0,Math.min(max,n));};
 const window={get scrollY(){return y},scrollX:0,scrollTo(opts){setY(opts.top)}};
 const layout=(view,phase)=>{renders.push(view+':'+phase);if(view===currentView){max=phase==='ready'?limits[view]:0;setY(y);}};
 const inventoryLoadState=Loading.create({onChange:view=>view==='trash'?renderTrash():renderInventories()});
 const node=()=>({classList:{toggle(){}},setAttribute(){}});
 const inventorySection=node(),trashSection=node(),inventoryViewButton=node(),trashViewButton=node();
 const scheduleListStickyHeaderSync=()=>{},syncUnverifiedListHeaderCounts=()=>{},renderListLoadStatus=view=>layout(view,inventoryLoadState.snapshot(view).phase);
 const requireInventoryRenderController=()=>({updateContext(){},renderInventories(){layout('inventory','ready')},renderTrash(){layout('trash','ready')}});
 const profileAccountUiController={renderProfileSwitcher:s=>s.selectedProfileId};
 const syncAccountGatePresentation=()=>{};
 const trashCaptureReveal={cancel(){},getTarget(){return null},advance(){}};
 const scopedProfileMessage=type=>({type,profileId:selectedProfileId});
 const syncArchiveInsertionUiFromLock=()=>{synced++},syncActionsActivityIndicator=()=>{},renderAppNotice=()=>{},syncRenewalProgressUi=()=>{},logAppEvent=()=>Promise.resolve();
 const runtimeMessage=async m=>{reads.push(m.type);if(hold&&hold.type===m.type){const h=hold;hold=null;return h.promise;}if(m.type==='GET_PROFILE_STATE')return {selectedProfileId};if(m.type==='LIST_INVENTORIES')return [{inventoryId:'new',profileId:selectedProfileId}];if(m.type==='LIST_TRASH')return [{inventoryId:'old',profileId:selectedProfileId}];if(m.type==='GET_INSERTION_LOCK_STATE')return {locked:lock};return null;};
 const performance={now:()=>0};
 const setTimeout=fn=>{timer=fn;return ++seq},clearTimeout=()=>{timer=null};
 /* STATE */
 const initial=inventoryLoadState.begin(selectedProfileId);
 currentRecords=[{inventoryId:'new',profileId:selectedProfileId}];currentTrashRecords=[{inventoryId:'old',profileId:selectedProfileId}];
 inventoryLoadState.settle(initial,'inventory',{records:currentRecords});inventoryLoadState.settle(initial,'trash',{records:currentTrashRecords});
 reads.length=renders.length=0;setY(870);
 return {y:()=>y,scroll:setY,reads,renders,limits,refresh:refreshInventories,schedule:scheduleLiveInventoryRefresh,
   async flush(){const f=timer;timer=null;if(f)await f();},
   lock(v){lock=v},locked:()=>currentInsertionLock.locked,synced:()=>synced,
   switchView:switchMainView,reveal(){switchMainView('inventory',{preserveTrashCaptureReveal:true});setY(240)},
   phase:k=>inventoryLoadState.snapshot(k).phase,
   defer(type){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});hold={type,promise};return {resolve,reject}},
   setProfile(id){renderProfileSwitcher({selectedProfileId:id})}
 };
}
async function run(load,log=console.log){
 const app=load(paths[0]);const mod={exports:{}};new Function('module',load(paths[1]))(mod);
 const state=extract(app,'let mainViewScrollPositions =','const trashCaptureReveal =')+extract(app,'let inventoryLiveRefreshTimer =','let globalRefreshFeedbackTimer =');
 const parts=[extract(app,'function restoreMainViewScroll(','function runtimeMessage('),extract(app,'function renderInventories(','function trashReasonLabel('),extract(app,'function renderTrash(','function bulkStateMatchesSelectedProfile('),extract(app,'function renderProfileSwitcher(','function setProfileManagerStatus('),extract(app,'async function refreshInventories(','chrome.runtime.onMessage.addListener(')];
 const body=scope.toString();const fixture=new Function('Loading',parts.join('\n')+'\n'+body.slice(body.indexOf('{')+1,body.lastIndexOf('}')).replace('/* STATE */',state));
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Expected '+JSON.stringify(b)+' got '+JSON.stringify(a));};
 const count=(f,type)=>f.reads.filter(x=>x===type).length;
 let n=0;const failures=[];async function t(name,fn){try{await fn(fixture(mod.exports));n++;log('PASS '+name)}catch(e){failures.push(name+': '+e.message);log('FAIL '+failures.at(-1))}}
 await t('same-profile full refresh restores Trash after temporary zero geometry',async f=>{await f.refresh();eq(f.y(),870);f.reveal();eq(f.y(),240);f.switchView('trash');eq(f.y(),870)});
 await t('same-profile full refresh restores Inventory independently',async f=>{f.switchView('inventory');f.scroll(220);await f.refresh();eq(f.y(),220)});
 await t('lock-only event updates lock without list reads or renders',async f=>{f.lock(true);f.schedule('insertion-lock-acquired',0,{kind:'trash-template'});await f.flush();eq(f.locked(),true);eq(f.synced()>0,true);eq(count(f,'LIST_INVENTORIES'),0);eq(count(f,'LIST_TRASH'),0);eq(f.renders,[]);eq(f.y(),870)});
 await t('template publication and completion do not reload unchanged Trash',async f=>{f.schedule('trash-template-published',0,{fillId:'f'});f.schedule('trash-template-inventoried',0,{fillId:'f',newAdId:'new'});await f.flush();eq(count(f,'LIST_TRASH'),0);eq(f.renders.filter(x=>x.startsWith('trash')),[]);eq(f.y(),870)});
 await t('new capture saved and explicit capture refresh target Inventory only',async f=>{f.schedule('saved',0,{inventoryId:'new'});await f.flush();eq(count(f,'LIST_INVENTORIES'),1);eq(count(f,'LIST_TRASH'),0);eq(f.renders.filter(x=>x.startsWith('trash')),[]);f.reads.length=0;await f.refresh({savedInventoryId:'new'});eq(count(f,'LIST_INVENTORIES'),1);eq(count(f,'LIST_TRASH'),0);eq(f.y(),870)});
 await t('capture overwriting a known Trash ID invalidates both lists',async f=>{f.schedule('saved',0,{inventoryId:'old'});await f.flush();eq(count(f,'LIST_INVENTORIES'),1);eq(count(f,'LIST_TRASH'),1);eq(f.y(),870)});
 await t('Trash-only retention/purge and delete use only Trash reads',async f=>{for(const r of ['trash-retention-reset','trash-expired-purged','trash-entry-deleted','trash-retention-configured'])f.schedule(r,0);await f.flush();eq(count(f,'LIST_INVENTORIES'),0);eq(count(f,'LIST_TRASH'),1);eq(f.y(),870)});
 await t('coalesced broad mutation followed by narrow lock retains both invalidations',async f=>{f.schedule('moved-to-trash',0);f.schedule('insertion-lock-released',0,{kind:'trash-template'});await f.flush();eq(count(f,'LIST_INVENTORIES'),1);eq(count(f,'LIST_TRASH'),1);eq(f.y(),870)});
 await t('unknown reason conservatively refreshes both',async f=>{f.schedule('future-unknown-reason',0);await f.flush();eq(count(f,'LIST_INVENTORIES'),1);eq(count(f,'LIST_TRASH'),1);eq(f.y(),870)});
 await t('overlapping refreshes preserve offset and reject superseded response',async f=>{const h=f.defer('LIST_TRASH');const p=f.refresh();await Promise.resolve();await Promise.resolve();eq(f.y(),0);await f.refresh({savedInventoryId:'new'});h.resolve([]);await p;eq(f.phase('trash'),'ready');eq(f.y(),870)});
 await t('error and retry preserve last valid offset',async f=>{const h=f.defer('LIST_TRASH');const p=f.refresh();await Promise.resolve();await Promise.resolve();h.reject(Error('read failed'));try{await p}catch{}eq(f.phase('trash'),'error');eq(f.y(),0);await f.refresh();eq(f.y(),870)});
 await t('shorter verified list clamps restored offset',async f=>{f.limits.trash=400;await f.refresh();eq(f.y(),400)});
 await t('profile change does not restore old position',async f=>{f.setProfile('p2');await f.refresh();eq(f.y(),0)});
 if(failures.length)throw Error(failures.length+' failed: '+failures.join('; '));return n;
}
if(typeof module==='object')module.exports={run,paths};
if(typeof require==='function'&&require.main===module)run(p=>require('node:fs').readFileSync(p,'utf8')).then(n=>console.log(n+'/'+n+' KAR-269 refresh PASS')).catch(e=>{console.error(e);process.exitCode=1;});
