'use strict';
const paths=['src/app/app.js','src/app/inventory-loading-state.js','src/app/inventory-render-controller.js','src/app/inventory-card-renderer.js','src/app/trash-card-renderer.js','src/app/inventory-capture-controller.js'];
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
 return {y:()=>y,scroll:setY,reads,renders,limits,refresh:refreshInventories,schedule:scheduleLiveInventoryRefresh,kinds:typeof refreshKindsForEvent==='function'?refreshKindsForEvent:null,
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
 await t('native event chain retains Trash offset without Trash reads or rebuilds',async f=>{
   f.lock(true);f.schedule('insertion-lock-acquired',0,{kind:'trash-template'});await f.flush();
   f.schedule('trash-template-updated',0,{fillId:'f'});f.schedule('trash-template-published',0,{fillId:'f'});f.lock(false);f.schedule('insertion-lock-released',0,{kind:'trash-template'});await f.flush();
   f.schedule('saved',0,{inventoryId:'new'});await f.refresh({savedInventoryId:'new'});await f.flush();
   f.reveal();eq(f.y(),240);f.schedule('trash-template-inventoried',0,{fillId:'f',newAdId:'new'});await f.flush();
   eq(count(f,'LIST_TRASH'),0);eq(count(f,'LIST_INVENTORIES'),1);eq(f.renders.filter(x=>x.startsWith('trash')),[]);f.switchView('trash');eq(f.y(),870);
 });
 await t('renewal draft and lock event coalesce into one Inventory invalidation',async f=>{f.schedule('renewal-draft-created',0);f.schedule('insertion-lock-acquired',0,{kind:'renewal'});await f.flush();eq(count(f,'LIST_INVENTORIES'),1);eq(count(f,'LIST_TRASH'),0);eq(f.y(),870)});
 await t('renewal rollback lock release refreshes the removed local draft only',async f=>{f.schedule('insertion-lock-released',0,{kind:'renewal',stage:'target-tab-create-failed'});await f.flush();eq(count(f,'LIST_INVENTORIES'),1);eq(count(f,'LIST_TRASH'),0)});
 await t('missing saved ID and unverified Trash membership fall back conservatively',async f=>{eq(f.kinds('saved',{}),['inventory','trash']);const h=f.defer('LIST_TRASH');const p=f.refresh();await Promise.resolve();await Promise.resolve();eq(f.kinds('saved',{inventoryId:'new'}),['inventory','trash']);h.resolve([{inventoryId:'old'}]);await p;});
 await t('progress-only read stays nonrendering and survives concurrent narrow lock event',async f=>{const h=f.defer('LIST_INVENTORIES');f.schedule('renewal-updated',0);const p=f.flush();await Promise.resolve();await Promise.resolve();f.schedule('insertion-lock-acquired',0,{kind:'trash-template'});await f.flush();h.resolve([]);await p;eq(count(f,'LIST_INVENTORIES'),2);eq(count(f,'LIST_TRASH'),0);eq(f.renders,[])});
 await t('reviewed producer reason matrix and conservative unknown fallback',f=>{
   const matrix=[
    [[],['trash-template-updated','trash-template-published','trash-template-superseded','trash-template-inventoried','renewal-updated','archive-insertion-completed','bulk-stop-requested','bulk-stopped-after-current','bulk-reconciliation-started']],
    [['trash'],['trash-expired-purged','trash-retention-configured','trash-retention-reset','trash-entry-deleted']],
    [['inventory'],['inventory-online-status-confirmed','inventory-online-status-pending','renewal-draft-created','renewal-draft-discarded','renewal-verified','archive-insertion-recovery-complete']],
    [['inventory','trash'],['bulk-runtime-session-recovered','bulk-worker-timeout','moved-to-trash','cleared-to-trash','bulk-reconciliation-to-trash','bulk-finished','platform-access-restricted','profile-selected','profile-backup-imported','profile-deleted','profile-migration','workflow-emergency-reset','renewal-abandoned-local','renewal-candidate-removed-local','renewal-emergency-candidate-recovered','renewal-replacement-completed','unknown-future-event']]
   ];
   for(const [kinds,reasons] of matrix)for(const reason of reasons)eq(f.kinds(reason),kinds);
   for(const reason of ['saved','archive-insertion-saved']){eq(f.kinds(reason,{inventoryId:'new'}),['inventory']);eq(f.kinds(reason,{inventoryId:'old'}),['inventory','trash'])}
   for(const reason of ['insertion-lock-acquired','insertion-lock-released']){
     for(const kind of ['trash-template','template-tab-closed','template-platform-error','archive-insertion','archive-insertion-platform-error'])eq(f.kinds(reason,{kind}),[]);
     eq(f.kinds(reason,{kind:'unknown'}),['inventory','trash']);
   }
   eq(f.kinds('insertion-lock-acquired',{kind:'renewal'}),[]);eq(f.kinds('insertion-lock-released',{kind:'renewal-platform-error'}),['inventory']);
 });
 await t('actual renderer owner updates attached compact and detailed insertion controls without rendering',()=>{
   const owner={exports:{}};new Function('module',load(paths[2]))(owner);
   let locked=false,allowed=true,concrete=true,renderCount=0;const controls={inventory:[],trash:[]};
   const makeButton=(compact,busy=false)=>({disabled:busy,title:'ready',dataset:compact?{originalDisabled:'false'}:busy?{insertionBusy:'true'}:{},classList:{contains:x=>compact&&busy&&x==='is-busy'}});
   const renderer=kind=>({create(o){const a=makeButton(kind==='inventory'),busy=makeButton(kind==='inventory',true),notReady=makeButton(false);for(const [button,ready] of [[a,true],[busy,true],[notReady,false]])o.trackInsertionControl(button,{ready,profileId:'p1',unlockedTitle:'ready',mismatchTitle:'wrong profile'});controls[kind].push(a,busy,notReady);return {updateContext(){},renderInventories(){renderCount++},renderTrash(){renderCount++}}}});
   const controller=owner.exports.create({RecordCardView:{create:()=>({})},InventoryCardRenderer:renderer('inventory'),TrashCardRenderer:renderer('trash'),elements:{inventoryList:{querySelectorAll:()=>controls.inventory},trashList:{querySelectorAll:()=>controls.trash}},accountGateModel:()=>({allowed,tooltip:'blocked account'}),selectedConcreteProfile:()=>concrete?{}:null,insertionLockActive:()=>locked,insertionLockUiText:()=>locked?'locked':''});
   const sync=(profile='p1')=>controller.updateContext({selectedProfileId:profile,syncInsertionControls:true});
   locked=true;sync();for(const list of Object.values(controls))eq(list.map(b=>b.disabled),[true,true,true]);
   locked=false;sync();for(const list of Object.values(controls))eq(list.map(b=>b.disabled),[false,true,true]);
   eq(controls.inventory[0].dataset.originalDisabled,'false');allowed=false;sync();eq(controls.trash[0].disabled,true);allowed=true;sync('p2');eq(controls.inventory[0].disabled,true);concrete=false;sync();eq(controls.trash[0].disabled,true);eq(renderCount,0);
   eq((load(paths[3]).match(/trackInsertionControl\(createButton,/g)||[]).length,2);
   eq((load(paths[4]).match(/trackInsertionControl\(templateButton,/g)||[]).length,2);
   eq(load(paths[5]).includes("await refreshInventories({ savedInventoryId: String(saved.inventoryId || '') });"),true);
 });
 if(failures.length)throw Error(failures.length+' failed: '+failures.join('; '));return n;
}
if(typeof module==='object')module.exports={run,paths};
if(typeof require==='function'&&require.main===module)run(p=>require('node:fs').readFileSync(p,'utf8')).then(n=>console.log(n+'/'+n+' KAR-269 refresh PASS')).catch(e=>{console.error(e);process.exitCode=1;});
