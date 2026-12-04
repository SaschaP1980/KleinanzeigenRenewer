'use strict';
const paths=['src/app/app.js'];
function extract(source,start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  if(a<0||b<0)throw Error('Missing source anchor: '+start);
  return source.slice(a,b);
}
function fixtureScope(){
  let currentView='inventory',selectedProfileId='p1',currentProfileState={},accountGateState={},currentRecords=[],currentTrashRecords=[],globalListViewMode='detailed',inventoryViewState={},trashViewState={};
  let y=0,max=300,reveal=false;
  const limits={inventory:300,trash:1000},scrolls=[];
  const setY=n=>{y=Math.max(0,Math.min(max,n));};
  const window={get scrollY(){return y;},scrollX:0,scrollTo(opts){if(opts.behavior!=='instant')throw Error('Unexpected non-instant restore');scrolls.push(opts.top);setY(opts.top);}};
  const states={inventory:{phase:'ready',profileId:'p1'},trash:{phase:'ready',profileId:'p1'}};
  const inventoryLoadState={snapshot:view=>states[view]};
  const layout=view=>{if(view===currentView){max=states[view].phase==='ready'?limits[view]:0;setY(y);}};
  const node=()=>({classList:{toggle(){}},setAttribute(){}});
  const inventorySection=node(),trashSection=node(),inventoryViewButton=node(),trashViewButton=node();
  const scheduleListStickyHeaderSync=()=>{},syncUnverifiedListHeaderCounts=()=>{},renderListLoadStatus=view=>layout(view);
  const requireInventoryRenderController=()=>({updateContext(){},renderInventories(){layout('inventory');},renderTrash(){layout('trash');}});
  const profileAccountUiController={renderProfileSwitcher:state=>state.selectedProfileId};
  const syncAccountGatePresentation=()=>{};
  const trashCaptureReveal={cancel(){reveal=false;},getTarget(){return null;},advance(){if(reveal&&currentView==='inventory'){reveal=false;setY(240);}}};
  /* SOURCE_STATE */
  return {switchView:switchMainView,y:()=>y,scroll:setY,scrolls,limits,phase(view,phase){states[view].phase=phase;},render(view){if(view==='trash')renderTrash();else renderInventories();},profile(id){renderProfileSwitcher({selectedProfileId:id});for(const state of Object.values(states))state.profileId=id;},reveal(){reveal=true;switchMainView('inventory',{preserveTrashCaptureReveal:true});}};
}
function run(load,log=console.log){
  const app=load(paths[0]);
  const state=app.includes('let mainViewScrollPositions =')?extract(app,'let mainViewScrollPositions =','const trashCaptureReveal ='):'';
  const restore=app.includes('function restoreMainViewScroll(')?extract(app,'function restoreMainViewScroll(','function switchMainView('):'';
  const parts=[restore,extract(app,'function switchMainView(','function runtimeMessage('),extract(app,'function renderInventories(','function trashReasonLabel('),extract(app,'function renderTrash(','function bulkStateMatchesSelectedProfile('),extract(app,'function renderProfileSwitcher(','function setProfileManagerStatus(')];
  const scope=fixtureScope.toString();
  const fixture=new Function(parts.join('\n')+'\n'+scope.slice(scope.indexOf('{')+1,scope.lastIndexOf('}')).replace('/* SOURCE_STATE */',state));
  let passed=0;const failures=[];
  const eq=(actual,expected)=>{if(actual!==expected)throw Error('Expected '+expected+' got '+actual);};
  function t(name,fn){try{fn(fixture());passed++;log('PASS '+name);}catch(e){failures.push(name+': '+e.message);log('FAIL '+failures[failures.length-1]);}}
  t('Trash bottom survives shorter Inventory roundtrip',f=>{f.switchView('trash');f.scroll(1000);f.switchView('inventory');f.switchView('trash');eq(f.y(),1000);});
  t('Trash middle survives roundtrip',f=>{f.switchView('trash');f.scroll(730);f.switchView('inventory');f.switchView('trash');eq(f.y(),730);});
  t('independent Inventory and Trash positions including initial top',f=>{f.scroll(210);f.switchView('trash');eq(f.y(),0);f.scroll(780);f.switchView('inventory');eq(f.y(),210);f.switchView('trash');eq(f.y(),780);});
  t('shorter changed list clamps to available extent',f=>{f.switchView('trash');f.scroll(900);f.switchView('inventory');f.limits.trash=350;f.switchView('trash');eq(f.y(),350);});
  t('restore waits for ready list and runs exactly once',f=>{f.switchView('trash');f.scroll(800);f.switchView('inventory');f.phase('trash','loading');f.switchView('trash');eq(f.y(),0);f.phase('trash','ready');f.render('trash');eq(f.y(),800);const count=f.scrolls.length;f.scroll(600);f.render('trash');eq(f.y(),600);eq(f.scrolls.length,count);});
  t('leaving loading view cancels pending restore without losing saved position',f=>{f.switchView('trash');f.scroll(800);f.switchView('inventory');f.phase('trash','loading');f.switchView('trash');f.switchView('inventory');f.scroll(125);f.phase('trash','ready');f.render('trash');eq(f.y(),125);f.switchView('trash');eq(f.y(),800);});
  t('same-view click never reapplies old saved position',f=>{f.switchView('trash');f.scroll(500);f.switchView('inventory');f.switchView('trash');f.scroll(650);const count=f.scrolls.length;f.switchView('trash');eq(f.y(),650);eq(f.scrolls.length,count);});
  t('profile change clears old view positions',f=>{f.scroll(230);f.switchView('trash');f.scroll(880);f.switchView('inventory');f.profile('p2');f.switchView('trash');eq(f.y(),0);});
  t('profile change invalidates pending ready-render restore',f=>{f.switchView('trash');f.scroll(880);f.switchView('inventory');f.phase('trash','loading');f.switchView('trash');f.profile('p2');f.phase('trash','ready');f.render('trash');eq(f.y(),0);});
  t('intentional KAR-227 reveal wins and preserves outgoing Trash position',f=>{f.scroll(90);f.switchView('trash');f.scroll(870);const count=f.scrolls.length;f.reveal();eq(f.y(),240);eq(f.scrolls.length,count);f.switchView('trash');eq(f.y(),870);});
  if(failures.length)throw Error(failures.length+' regression cases failed: '+failures.join('; '));
  return passed;
}
if(typeof module==='object')module.exports={run,paths};
if(typeof require==='function'&&require.main===module){const n=run(p=>require('node:fs').readFileSync(p,'utf8'));console.log(n+'/'+n+' KAR-269 PASS');}
