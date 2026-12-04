'use strict';
// KAR-252: actual readiness, content runner, background roster and finish path.
// Synthetic cards, virtual clock, in-memory local records; no network or live account.
const sources = [
  'src/shared/my-ads-readiness.js',
  'src/content/inventory-roster-parser.js',
  'src/content/inventory-readiness.js',
  'src/content/inventory-run-loop.js',
  'src/background/lib/inventory-reconciliation.js',
  'src/background/lib/inventory-scope.js',
  'src/background/services/bulk-reconciliation-service.js',
  'src/background/controllers/bulk-inventory-controller.js',
  'src/app/inventory-capture-view.js'
];
function compile(load, file, params) {
  return typeof require === 'function' && typeof require.resolve === 'function'
    ? require('node:vm').compileFunction(load(file), params, {filename:require('node:path').resolve(__dirname,'..',file)})
    : new Function(...params, load(file));
}
function check(v, why) { if (!v) throw Error(why); }
const seven = Array.from({length:7},(_,i)=>String(100001+i));
function fixture(load, opts={}) {
  const {header=7,pages=[seven],events=[],duplicate=false,missing=false,countAfterPage=null,countAtTerminal=null}=opts;
  let online=header,profile='Owner',page=1,time=0,nextTimer=0,state=null;
  const timers=new Map(),diag=[],trash=[],saved=[],messages=[];
  const records=[...seven.slice(0,6),'999999'].map(adId=>({adId,inventoryId:'i'+adId,profileId:'p1',recordKind:'inventory'}));
  const timer=(fn,ms,repeat=false)=>{const id=++nextTimer;timers.set(id,{fn,at:time+Number(ms),ms:Number(ms),repeat});return id;};
  class Clock extends Date { constructor(...args){super(...(args.length?args:[time]));} static now(){return time;} }
  const location={href:'https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS'};
  let visible=pages[0];
  const cards=()=>[...visible,...(duplicate?[visible[0]]:[]),...(missing?[null]:[])].map(id=>({
    getAttribute:k=>k==='data-adid'?id:null,querySelector:()=>null,querySelectorAll:()=>[],
    textContent:id===seven[6]?'Reserviert':'',innerText:id===seven[6]?'Reserviert':''
  }));
  const document={
    body:{get innerText(){return online+' Anzeigen online angemeldet als: '+profile+' Ausloggen';}},
    documentElement:{},
    querySelectorAll(s){if(s==='[data-testid="ad-card"][data-adid]')return cards().filter(c=>c.getAttribute('data-adid'));if(s==='[data-testid="ad-card"]')return cards();return [];},
    querySelector(s){if(s.includes('aria-current'))return {textContent:String(page)};if(s.includes('Nächste')&&page<pages.length)return {getAttribute:()=>null,click(){page++;visible=pages[page-1];if(countAfterPage!==null)online=countAfterPage;}};return null;}
  };
  // Keep the mock card identities stable within each scan (real DOM contract).
  let cardKey='',cardCache=[];
  const realCards=cards;
  function stableCards(){const key=JSON.stringify(visible);if(key!==cardKey){cardKey=key;cardCache=realCards();}return cardCache;}
  document.querySelectorAll=s=>s==='[data-testid="ad-card"][data-adid]'?stableCards().filter(c=>c.getAttribute('data-adid')):s==='[data-testid="ad-card"]'?stableCards():[];
  const g={KRDeps:{register(n,api){g[n]=api;}}};
  const normalize=v=>String(v||'').trim(),normalizeKey=v=>normalize(v).toLowerCase();
  const asyncNoop=async()=>{}, noop=()=>{}, ctx=()=>({});
  function loadModule(file){const m={exports:{}};compile(load,file,['globalThis','module'])(g,m);return m.exports;}
  const policy=loadModule(sources[0]),reconciliation=loadModule(sources[4]),scope=loadModule(sources[5]),service=loadModule(sources[6]);
  compile(load,sources[7],['globalThis'])(g);
  compile(load,sources[8],['globalThis'])(g);
  for(const file of sources.slice(1,4))compile(load,file,['globalThis','document','location','URL','Date','setTimeout','clearTimeout','setInterval','clearInterval','queueMicrotask'])(g,document,location,URL,Clock,(f,m)=>timer(f,m),id=>timers.delete(id),(f,m)=>timer(f,m,true),id=>timers.delete(id),f=>Promise.resolve().then(f));
  for(const e of events)timer(()=>{if('online' in e)online=e.online;if('profile' in e)profile=e.profile;if('visible' in e)visible=e.visible;},e.at);
  const sleep=async ms=>{time+=ms;if(ms>=500&&countAtTerminal!==null)online=countAtTerminal;};
  const roster=g.KRInventoryRosterParser.create({MY_ADS_PATH:'/m-meine-anzeigen.html',PAGE_CHANGE_TIMEOUT_MS:1000,normalize,normalizeKey,sleep});
  const readiness=g.KRInventoryReadiness.create({...roster,MyAdsReadiness:policy,MY_ADS_READY_TIMEOUT_MS:5000,MY_ADS_ZERO_STABILITY_MS:1200,MY_ADS_SAFETY_RECHECK_MS:1000,normalize,normalizeKey});
  const sender={tab:{id:10}};
  const ctl=g.KRBulkInventoryController.create({
    getBulkRunState:async()=>state,writeBulkRunState:async s=>(state=s),tabRegistry:{get:async()=>null},
    normalizeProfileName:normalize,ensureProfile:async()=>({profileId:'p1',displayName:'Owner'}),randomUUID:()=> 'synthetic',
    normalizeCorrelationId:normalize,normalizeInventoryScope:x=>x||'new-only',inventoryScopeNewOnly:'new-only',
    inventoryScopeApi:scope,inventoryReconciliationApi:reconciliation,bulkReconciliationServiceApi:service,
    readInventoryRecordsForProfile:async()=>records,normalizeRenewalMode:x=>x||'safe',registerShadowTab:asyncNoop,
    bulkRunOwnerExpectation:ctx,logDiagnostic:async(level,event,details)=>diag.push({level,event,details}),
    sessionCorrelationContext:ctx,releaseBulkSourceOwnership:asyncNoop,broadcastInventoryChanged:noop,closeRegistryTabs:asyncNoop,
    readRenewalSessions:async()=>({}),readFillSessions:async()=>({}),readMassRenewalBatch:async()=>null,
    isTrashRecord:r=>r.recordKind==='trash',openDatabase:async()=>({transaction(){const tx={objectStore(){return {put:r=>trash.push(r)}}};Promise.resolve().then(()=>tx.oncomplete?.());return tx;},close(){}}),
    trashRecordFrom:r=>({...r,recordKind:'trash'}),normalBrowserWindowId:asyncNoop,assertPlatformAccessAllowed:asyncNoop,
    createAutomationTab:async()=>{throw Error('unexpected second scan')},updateAutomationTab:asyncNoop,waitForTabComplete:asyncNoop,
    ensureContentConnection:asyncNoop,sendTabRequestWithBootstrap:asyncNoop,closeRegistryTab:asyncNoop
  });
  const handlers={BULK_INIT_RUN:'initBulkRun',BULK_RECORD_ROSTER_PAGE:'recordBulkRosterPage',BULK_RUN_UPDATE:'updateBulkRun',BULK_RECORD_EXISTING_SKIP:'recordBulkExistingSkip',BULK_FINISH_RUN:'finishBulkRun',GET_BULK_RUN_FOR_SOURCE:'bulkRunForSource',BULK_FAIL_RUN:'failBulkRun'};
  let terminalResolve;
  const terminal=new Promise(r=>terminalResolve=r);
  async function runtimeMessage(m){
    messages.push(m);
    if(m.type==='BULK_OPEN_WORKER')return {tabId:20};
    if(m.type==='BULK_RECORD_RESULT'){saved.push(m.adId);state.processedIds.push(m.adId);state.successCount++;state.currentAdId='';return state;}
    const h=handlers[m.type];if(!h)throw Error('unexpected message '+m.type);
    const v=await (m.type==='GET_BULK_RUN_FOR_SOURCE'?ctl[h](sender):ctl[h](m,sender));
    if(['BULK_FINISH_RUN','BULK_FAIL_RUN'].includes(m.type))terminalResolve(v);
    return v;
  }
  const loop=g.KRInventoryRunLoop.create({...roster,...readiness,MyAdsReadiness:policy,sleep,normalizeKey,runtimeMessage,
    runtimeMessageWithTimeout:async()=>({state:'saved'}),RUN_POLL_MS:10,WORKER_TIMEOUT_MS:2000,WORKER_REQUEST_TIMEOUT_MS:1000,
    diagnostic:noop,renderOverlay:noop,refreshFailureHighlights:asyncNoop});
  async function drive(p){let settled=false,value,error;Promise.resolve(p).then(v=>{settled=true;value=v},e=>{settled=true;error=e;});for(let i=0;i<100;i++){for(let j=0;j<100;j++)await Promise.resolve();if(settled){if(error)throw error;return value;}const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next)throw Error('fixture stalled');const [id,t]=next;time=Math.max(time,t.at);if(t.repeat)t.at+=t.ms;else timers.delete(id);t.fn();}throw Error('fixture bound exceeded');}
  async function scan(){await drive(loop.startBulkInventoryFromFreshSource('Owner','op','safe','new-only'));return await drive(terminal);}
  return {scan,readiness,drive,policy,roster,ctl,sender,messages,diag,trash,saved,view:g.KRInventoryCaptureView,elapsed:()=>time,state:()=>state};
}
async function run(load){
  const results=[];
  async function test(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:e.message});}}
  for(const header of [12,6,0])await test(header+'/7 positive capture, no trash',async()=>{
    const f=fixture(load,{header});const s=await f.scan();
    check(s.processedIds.length===7&&f.saved.includes(seven[6]),'seven exact IDs including reserved listing must be processed');
    check(s.reconciliationStatus==='skipped'&&s.status==='needs-review'&&f.trash.length===0,'unproven roster must not reconcile');
    check(f.diag.some(x=>x.event==='BULK_CAPTURE_COUNT_UNCERTAIN'&&x.details.headerCount===header&&x.details.observedCount===7),'structured count discrepancy missing');
    check(s.sourceSnapshotCount===7,'initial observed count not persisted');
    const model=f.view.inventoryCaptureBulkProgressModel(s);check(model.terminal&&model.text.includes('erneut erfassen')&&model.text.includes('Papierkorb'),'review feedback is not actionable');
  });
  await test('7/7 convergence retains normal reconciliation',async()=>{const f=fixture(load);const s=await f.scan();check(s.status==='complete'&&s.reconciliationStatus==='confirmed'&&f.trash.length===1,'normal verified roster no longer reconciles');});
  await test('delayed DOM / partial count is capture-only',async()=>{const f=fixture(load,{header:12,pages:[[]],events:[{at:500,visible:seven}]});const s=await f.scan();check(s.processedIds.length===7&&f.trash.length===0,'delayed cards or partial roster unsafe');});
  for(const [name,opts] of [['no cards',{header:7,pages:[[]]}],['duplicate explicit ID',{duplicate:true}],['missing explicit ID',{missing:true}],['wrong account',{header:12,events:[{at:500,profile:'Other'}]}]])await test(name+' fails closed',async()=>{const f=fixture(load,opts);let error;try{await f.scan();}catch(e){error=e;}check(error&&!f.state()&&f.trash.length===0,'invalid initial evidence admitted');});
  await test('strict shared readiness unchanged',()=>{const f=fixture(load);for(const n of [6,12]){const e=f.policy.evaluateMyAdsReadiness({isMyAdsPage:true,isProjectsTab:true,currentPage:1,profileName:'Owner',expectedOnline:n,listingCount:7,listingIds:seven,hasNext:false},{expectedProfileName:'Owner'});check(e.state==='waiting','non-inventory consumer became permissive');}});
  await test('count changes in active scan without aborting positive capture',async()=>{const f=fixture(load);const s=await f.ctl.initBulkRun({sourceFresh:true,expectedTotal:7,snapshotCount:7,profileName:'Owner',inventoryCapture:true},f.sender);await f.ctl.recordBulkRosterPage({page:1,ids:seven,profileName:'Owner',onlineCount:6},f.sender);check(s.captureCountUncertain===true,'count drift must persist reconciliation fence');});
  await test('profile mismatch during scan remains terminal',async()=>{const f=fixture(load);await f.ctl.initBulkRun({sourceFresh:true,expectedTotal:7,snapshotCount:7,profileName:'Owner',inventoryCapture:true},f.sender);let e;try{await f.ctl.recordBulkRosterPage({page:1,ids:seven,profileName:'Other',onlineCount:6},f.sender);}catch(x){e=x;}check(e,'profile drift admitted');});
  await test('header changes during pagination: all seven captured without reconciliation',async()=>{const f=fixture(load,{header:7,pages:[seven.slice(0,4),seven.slice(4)],countAfterPage:6});const s=await f.scan();check(s.processedIds.length===7&&s.reconciliationStatus==='skipped'&&s.captureCountUncertain===true&&f.trash.length===0,'changed header aborted or reconciled');});
  await test('header changes only at terminal recheck: capture complete, reconciliation skipped',async()=>{const f=fixture(load,{countAtTerminal:6});const s=await f.scan();check(s.processedIds.length===7&&s.captureCountUncertain===true&&s.reconciliationStatus==='skipped'&&s.reconciliationSummary.terminalHeaderCount===6&&f.trash.length===0,'terminal counter drift not fenced');});
  await test('converging header during readiness permits normal 7/7',async()=>{const f=fixture(load,{header:12,events:[{at:500,online:7}]});const s=await f.scan();check(s.reconciliationStatus==='confirmed'&&f.trash.length===1,'converged normal roster not restored');});
  await test('explicit zero with no cards remains strict stable candidate',async()=>{const f=fixture(load,{header:0,pages:[[]]});const r=await f.drive(f.readiness.waitForMyAdsReady({expectedProfileName:'Owner',inventoryCapture:true}));check(r.listingCount===0&&f.elapsed()>=1200,'unstable zero admitted');});
  await test('positive multi-page roster after initial zero never authorizes trash',async()=>{const f=fixture(load,{header:0});const s=await f.ctl.initBulkRun({sourceFresh:true,expectedTotal:0,snapshotCount:0,profileName:'Owner',inventoryCapture:true},f.sender);await f.ctl.recordBulkRosterPage({page:1,ids:seven.slice(0,4),profileName:'Owner',onlineCount:0},f.sender);await f.ctl.recordBulkRosterPage({page:2,ids:seven.slice(4),profileName:'Owner',onlineCount:0},f.sender);s.processedIds=seven.slice();const end=await f.ctl.finishBulkRun({lastPage:2,terminalPageVerified:true,terminalAdIds:seven.slice(4),terminalProfileName:'Owner',terminalOnlineCount:0},f.sender);check(end.captureCountUncertain===true&&end.reconciliationStatus==='skipped'&&f.trash.length===0,'initial zero cannot grant absence authority to later positive roster');});
  await test('interrupted uncertain capture is not reported as complete',()=>{const f=fixture(load);const model=f.view.inventoryCaptureBulkProgressModel({status:'needs-review',stage:'interrupted',captureCountUncertain:true,processedIds:['100001']});check(!model.title.startsWith('Erfassung abgeschlossen'),'interrupted run falsely reported complete');});
  await test('multi-page terminal roster retains historical count-behind path',async()=>{const f=fixture(load,{header:6,pages:[seven.slice(0,4),seven.slice(4)]});const s=await f.scan();check(s.processedIds.length===7&&s.reconciliationStatus==='confirmed'&&f.trash.length===1,'historical verified terminal-roster regression');});
  return results;
}
module.exports=Object.assign(run,{sources});
if(typeof require==='function'&&require.main===module){
  const fs=require('node:fs'),path=require('node:path');
  run(p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8')).then(results=>{
    for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+'KAR-252 '+r.name+(r.error?': '+r.error:''));
    if(results.some(r=>!r.pass))process.exitCode=1;
  }).catch(e=>{console.error(e);process.exitCode=1;});
}
