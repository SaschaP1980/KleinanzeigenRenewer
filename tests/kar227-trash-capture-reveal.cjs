'use strict';
const fixtureScope = function fixtureScope(opts,projection,derive,InventoryRenderController){
  let selectedProfileId='p1',currentView='trash',currentRecords=opts.records||[],currentTrashRecords=[],globalListViewMode='detailed',inventoryViewState={query:opts.query||'',sortKey:'title',direction:'asc'};
  const UNASSIGNED_PROFILE_ID='unassigned', calls=[], timers=[], inventoryCaptureDialog={open:!!opts.dialogOpen};
  const state={profileId:'p1',phase:opts.phase||'ready'};
  const inventoryLoadState={snapshot:()=>state};
  const window={scrollY:0,scrollX:0,scrollTo(){}};
  let cards=[];
  const inventoryList={querySelectorAll:s=>s==='.trash-capture-highlight'?cards.filter(c=>c.classes.has('trash-capture-highlight')):cards};
  const node=()=>({classList:{toggle(){}},setAttribute(){}});
  const inventorySection=node(),trashSection=node(),inventoryViewButton=node(),trashViewButton=node();
  const scheduleListStickyHeaderSync=()=>{},syncUnverifiedListHeaderCounts=()=>{},renderTrash=()=>{},renderListLoadStatus=()=>{};
  let context, shown;
  const requireInventoryRenderController=()=>({updateContext:c=>{context=c},renderInventories:()=>{shown=projection(currentRecords,context.inventoryViewState,derive);cards=shown.visibleRecords.map(r=>{const classes=new Set();return{dataset:{inventoryId:r.inventoryId,adId:r.adId},classes,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},scrollIntoView:o=>calls.push({id:r.adId,options:o})}})}});
  let finish;
  const startKnownSingleInventoryCapture=()=>new Promise(r=>{finish=r});
  const setTimeout=f=>timers.push(f);
  /* FACTORY_SETUP */
  return {start:args=>trashCaptureReveal.capture(args),finish:r=>finish(r),render:()=>renderInventories(),switchView:switchMainView,close:()=>{inventoryCaptureDialog.open=false;trashCaptureReveal.advance()},setPhase:x=>state.phase=x,setRecords:x=>currentRecords=x,setProfile:x=>{selectedProfileId=x;trashCaptureReveal.cancel()},cancel:trashCaptureReveal.cancel,query:()=>inventoryViewState.query,view:()=>currentView,shown:()=>shown,calls,timers,cards:()=>cards};
};

const paths=['src/app/app.js','src/app/inventory-card-renderer.js','src/app/inventory-view.js','src/app/app.css','src/app/inventory-render-controller.js'];
function extract(s,a,b){const start=s.indexOf(a),end=s.indexOf(b,start+1);if(start<0||end<0)throw Error('Missing source anchor: '+a);return s.slice(start,end);}
async function run(load,log=console.log){
 const [app,renderer,view,css,controller]=paths.map(load);
 const vm={exports:{}};new Function('module',view)(vm);
 const derive=vm.exports.deriveInventoryView;
 const projection=new Function(extract(renderer,'function deriveInventoryPresentation','  const API')+'\nreturn deriveInventoryPresentation;')();
 const scope=fixtureScope.toString();
 const scrollState=app.includes('let mainViewScrollPositions =')?extract(app,'let mainViewScrollPositions =','const trashCaptureReveal ='):'';
 const scrollRestore=app.includes('function restoreMainViewScroll(')?extract(app,'function restoreMainViewScroll(','function switchMainView('):'';
 const controlModule={exports:{}};
 const api=typeof require==='function' ? require('../src/app/inventory-render-controller.js') : (new Function('module',controller)(controlModule),controlModule.exports);
 const make=new Function('opts','projection','derive','InventoryRenderController',scrollRestore+'\n'+extract(app,'function switchMainView(','function runtimeMessage(')+'\n'+extract(app,'function renderInventories(','function trashReasonLabel(')+'\n'+scope.slice(scope.indexOf('{')+1,scope.lastIndexOf('}')).replace('/* FACTORY_SETUP */',scrollState+extract(app,'const trashCaptureReveal = InventoryRenderController.createTrashCaptureReveal','const inventoryLoadState =')));
 const record={inventoryId:'new',adId:'200',profileId:'p1',title:'Zulu'};
 const old={inventoryId:'old',adId:'100',profileId:'p1',title:'Alpha'};
 const success={ok:true,saved:record,record};
 const eq=(actual,expected)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Expected '+JSON.stringify(expected)+' got '+JSON.stringify(actual));};
 const fixture=opts=>make({records:[old,record],...opts},projection,derive,api);
 const capture=async(f,result=success,args={adId:'200'})=>{let p=f.start(args);f.finish(result);eq(await p,result);};
 let passed=0;
 const t=async(name,fn)=>{await fn();passed++;log('PASS '+name);};
 await t('successful capture switches to inventory and scrolls exact new ID once',async()=>{const f=fixture();await capture(f);eq(f.view(),'inventory');eq(f.calls.map(x=>x.id),['200']);f.render();eq(f.calls.length,1);eq(f.cards().find(c=>c.dataset.adId==='200').classes.has('trash-capture-highlight'),true);f.timers[0]();eq(f.cards().some(c=>c.classes.size),false)});
 await t('existing modal stays open; reveal scrolls on close',async()=>{const f=fixture({dialogOpen:true});await capture(f);eq(f.view(),'inventory');eq(f.calls.length,0);f.close();eq(f.calls.length,1)});
 await t('search exception keeps query and sort intact',async()=>{const f=fixture({query:'Alpha'});await capture(f);eq(f.query(),'Alpha');eq(f.shown().visibleRecords.map(r=>r.adId),['100','200']);eq(f.shown().outsideSearch,true);f.cancel();f.render();eq(f.shown().visibleRecords.map(r=>r.adId),['100'])});
 await t('normal matching search does not create exception',async()=>{const f=fixture({query:'Zulu'});await capture(f);eq(f.shown().outsideSearch,false);eq(f.shown().visibleRecords.length,1)});
 await t('loading waits for normal render, not polling',async()=>{const f=fixture({phase:'loading'});await capture(f);eq(f.view(),'trash');eq(f.timers.length,0);f.setPhase('ready');f.render();eq(f.view(),'inventory');eq(f.calls.length,1)});
 await t('failed and incomplete capture never navigate',async()=>{for(const r of [{ok:false},{ok:true,saved:{adId:'200',profileId:'p1'}},{ok:true,record}]){const f=fixture();await capture(f,r);eq(f.view(),'trash');eq(f.calls.length,0)}});
 await t('mismatched ad or profile never navigate',async()=>{for(const saved of [{...record,adId:'201'},{...record,profileId:'p2'}]){const f=fixture();await capture(f,{ok:true,saved});eq(f.view(),'trash')}});
 await t('unverified or ambiguous inventory identity never navigates',async()=>{for(const records of [[old],[record,record]]){const f=fixture({records});await capture(f);eq(f.view(),'trash')}});
 await t('explicit navigation cancels pending capture even when returning to trash',async()=>{const f=fixture();const p=f.start({adId:'200'});f.switchView('inventory');f.switchView('trash');f.finish(success);await p;eq(f.view(),'trash');eq(f.calls.length,0)});
 await t('profile change cancels pending capture',async()=>{const f=fixture();const p=f.start({adId:'200'});f.setProfile('p2');f.finish(success);await p;eq(f.view(),'trash')});
 await t('failed refresh does not reveal',async()=>{const f=fixture({phase:'error'});await capture(f);eq(f.view(),'trash');eq(f.calls.length,0)});
 await t('wire only trash capture and respect reduced motion',async()=>{eq(app.includes('onStartKnownSingleInventoryCapture: trashCaptureReveal.capture,'),true);eq(css.includes('@media (prefers-reduced-motion: no-preference)'),true);eq(controller.includes("behavior: 'instant'"),true)});
 return passed;
}
if(typeof module==='object')module.exports={run,paths};
if(typeof require==='function'&&require.main===module)run(p=>require('node:fs').readFileSync(p,'utf8')).catch(e=>{console.error(e);process.exitCode=1;});
