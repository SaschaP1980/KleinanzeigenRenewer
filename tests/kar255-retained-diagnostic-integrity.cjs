'use strict';
// Reject malformed retained aggregates without losing new diagnostic evidence.
async function run(API) {
  function check(v,m){if(!v)throw Error(m);}
  const key='diagnosticsV2', timestamp=new Date().toISOString();
  const base={timestamp,time:timestamp,sessionId:'integrity-fixture',diagnosticVerbosity:'standard',verbosityEpoch:1,level:'info',severity:'info',firstTimestamp:timestamp,lastTimestamp:timestamp,occurrences:1};
  async function fixture(rows) {
    const data={diagnosticVerbosityV1:'standard',[key]:rows};
    const service=API.create({storageLocal:{get:async k=>({[k]:data[k]}),set:async p=>Object.assign(data,p)},randomUUID:()=>base.sessionId,batchFlushMs:100000});
    await service.verbosity();return service;
  }
  const imageMeta={module:'template-filler',operation:'template-fill',context:{fillId:'f',operationId:'op-f'}};
  const image=await fixture([null]);
  await image.log('info','TEMPLATE_IMAGE_PROGRESS',{image:1,total:2,phase:'uploading',detail:''},imageMeta);
  await image.flush();
  check((await image.read()).some(e=>e?.event==='TEMPLATE_IMAGE_PROGRESS_SUMMARY'),'new image observation lost');
  const saveMeta={module:'background',operation:'inventory-save',context:{adId:'a'}};
  const imageDownloadMeta={module:'background',operation:'inventory-image',context:{adId:'a'}};
  const malformedInventory={...base,...imageDownloadMeta,event:'INVENTORY_IMAGE_DOWNLOAD_SUMMARY',details:{inventoryId:'i',expected:2,startedImages:[null],downloads:[null]}};
  const save={...base,...saveMeta,event:'INVENTORY_SAVE_STARTED',details:{inventoryId:'i',adId:'a',imageCount:2}};
  const inventory=await fixture([save,malformedInventory,null]);
  await inventory.log('info','INVENTORY_IMAGE_DOWNLOAD_STARTED',{inventoryId:'i',image:1,total:2,imageId:'j'},imageDownloadMeta);
  await inventory.flush();
  const inv=await inventory.read();
  check(inv.filter(e=>e?.event==='INVENTORY_IMAGE_DOWNLOAD_SUMMARY').length===2,'malformed inventory summary overwritten or new observation lost');
  check(inv.some(e=>e?.details?.startedImages?.[0]?.image===1),'new inventory observation missing');
  const context={tabId:7}, meta={module:'background',operation:'content-bootstrap',context};
  const details={tabId:7,path:'/m-meine-anzeigen.html',status:'complete',discarded:false,windowId:1,bootstrapped:false,durationMs:3,modules:{images:true,form:true,templateFill:true,inventoryRun:true}};
  const malformedConnection={...base,...meta,event:'CONTENT_CONNECTION_READY_SUMMARY',details:{...details,timingSamples:[null]}};
  const connection=await fixture([malformedConnection,null]);
  await connection.log('info','CONTENT_CONNECTION_READY',details,meta);await connection.flush();
  const con=await connection.read();
  check(con.filter(e=>e?.event==='CONTENT_CONNECTION_READY_SUMMARY').length===2,'malformed connection summary overwritten or new observation lost');
  check(con.some(e=>e?.details?.timingSamples?.[0]?.durationMs===3),'new connection sample missing');
  return {pass:true,checks:3};
}
module.exports=run;

// Safety-critical producer-to-retention characterization with local fixture dependencies.
function assertSafetyCatalog(policy){
 const groups={
 'src/background/services/insertion-lock-service.js':['INSERTION_START_BLOCKED_BY_GLOBAL_LOCK'],
 'src/background/services/mass-renewal-watchdog-service.js':['MASS_RENEWAL_WATCHDOG_TIMEOUT','MASS_RENEWAL_WATCHDOG_CHECK_FAILED'],
 'src/background/controllers/single-inventory-controller.js':['SINGLE_INVENTORY_CAPTURE_STARTED','SINGLE_INVENTORY_READONLY_METADATA_UNAVAILABLE','SINGLE_INVENTORY_CAPTURE_SUCCEEDED','SINGLE_INVENTORY_CAPTURE_FAILED']
 };
 for(const [file,events] of Object.entries(groups))for(const event of events){
  const ds=policy.eventDecisions.filter(d=>d.file===file&&d.event===event);
  if(ds.length!==1||ds[0].classification!=='standard'||ds[0].reviewStatus!=='reviewed'||ds[0].witness!=='tests/kar255-retained-diagnostic-integrity.cjs')throw Error('Missing reviewed literal retention decision: '+event);
 }
}

async function runSafetyRetention(src){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const equal=(a,b,m)=>check(JSON.stringify(a)===JSON.stringify(b),m+': '+JSON.stringify(a));
 function load(source,name){const module={exports:{}},registered={};new Function('module','exports','globalThis','setTimeout','clearTimeout',source)(module,module.exports,{KRDeps:{register(k,v){registered[k]=v}}},()=>1,()=>{});return registered[name]||module.exports}
 const Store=load(src.store,'KRDiagnosticsService'),Lock=load(src.lock,'KRInsertionLockService'),Watch=load(src.watch,'KRMassRenewalWatchdogService'),Single=load(src.single,'KRSingleInventoryController');
 function slice(a,b){const x=src.bg.indexOf(a),y=src.bg.indexOf(b,x);check(x>=0&&y>x,'background anchor missing '+a);return src.bg.slice(x,y)}
 const fieldMatch=src.bg.match(/const CORRELATION_CONTEXT_FIELDS\s*=\s*(?:Object\.freeze\()?\s*(\[[\s\S]*?\])\s*\)?;/);
 check(fieldMatch,'correlation field list missing');
 const fields=new Function('return '+fieldMatch[1])();
 const {correlationContext,sessionCorrelationContext}=new Function('CORRELATION_CONTEXT_FIELDS',slice('function correlationContext(...sources)','const { resolveClientDiagnosticCorrelation }')+';return {correlationContext,sessionCorrelationContext}')(fields);
 for(const [a,b] of [['InsertionLockService.create({','return insertionLockService;'],['SingleInventoryController.create({','return singleInventoryController;'],['MassRenewalWorkflowController.create({','return massRenewalWorkflowController;']])check(/\blogDiagnostic\b/.test(slice(a,b)),'actual sink binding changed');
 const results=[];
 async function fixture(mode){
  const data={diagnosticVerbosityV1:mode};
  const store=Store.create({storageLocal:{get:async k=>({[k]:data[k]}),set:async p=>{Object.assign(data,p)}},randomUUID:()=> 'safety-fixture',correlationContext,batchFlushMs:100000});
  await store.verbosity();
  return {store,log:(...a)=>store.log(...a)};
 }
 async function rows(f,mode,scenario,names,levels){
  await f.store.flush();const r=await f.store.read();
  equal(r.map(x=>x.event),names,mode+' '+scenario+' event sequence');
  equal(r.map(x=>x.severity),levels,scenario+' severity');
  check(r.every(x=>x.diagnosticVerbosity===mode&&(x.occurrences||1)===1),scenario+' mode/literal');
  equal(f.store.representedEventCount(r),r.length,scenario+' represented count');
  results.push({mode,scenario,stored:r.length});return r;
 }
 async function reject(task,pattern){let error;try{await task()}catch(e){error=e}check(error&&pattern.test(String(error.message)), 'expected rejection '+pattern+' got '+String(error?.message))}
 for(const mode of ['standard','extended','unknown']){
  for(const kind of ['none','renewal','archive-insertion','trash-template','mass-renewal']){
   const f=await fixture(mode);
   const item={status:'running',inventoryId:'inv',sourceAdId:'42',stage:'working'};
   const renewals=kind==='renewal'?{r:{renewalId:'owner',sourceInventoryId:'inv',sourceAdId:'42',status:'draft',stage:'working'},later:{renewalId:'second',status:'draft'}}:{};
   const archives=kind==='archive-insertion'?{a:{archiveInsertionId:'owner',sourceAdId:'42',status:'running',stage:'working'}}:{};
   const fills=kind==='trash-template'?{t:{fillId:'owner',templateOnly:true,inventoryId:'inv',sourceAdId:'42',status:'running',stage:'working'}}:{};
   const batch=kind==='mass-renewal'?{batchId:'owner',status:'running',items:[item]}:null;
   const ctl=Lock.create({readRenewalSessions:async()=>renewals,readArchiveInsertionSessions:async()=>archives,readFillSessions:async()=>fills,readMassRenewalBatch:async()=>batch,renewalHoldsInsertionLock:s=>s.status==='draft',templateFillHoldsInsertionLock:s=>s.templateOnly&&s.status==='running',getInventory:async()=>({adId:'42',title:'Fixture'}),logDiagnostic:f.log});
   if(kind==='none'){check(!(await ctl.assertInsertionStartAvailable({kind:'renewal'})).locked,'unlocked start');await rows(f,mode,'lock-none',[],[]);}
   else{
    for(let i=0;i<2;i++)await reject(()=>ctl.assertInsertionStartAvailable({kind:'renewal',inventoryId:'requested'}),/anderer Inserierungs/);
    const r=await rows(f,mode,'lock-'+kind,Array(2).fill('INSERTION_START_BLOCKED_BY_GLOBAL_LOCK'),Array(2).fill('warning'));
    for(const x of r){equal([x.details.lockKind,x.details.lockOwnerId,x.details.lockAdId,x.details.requestedInventoryId,x.details.conflictCount],[kind,'owner','42','requested',kind==='renewal'?2:1],'lock owner and conflict evidence');equal(x.operation,'insertion-global-lock','lock operation');}
   }
  }
  for(const scenario of ['fresh','legacy-blocked','fill-mismatch','timeout-renewal','timeout-no-renewal','read-failure','persist-failure','platform-error']){
   const f=await fixture(mode),effects=[],old=new Date(Date.now()-120000).toISOString(),fresh=new Date().toISOString();
   const item={index:0,inventoryId:'inv',sourceAdId:'42',status:'running',stage:'filling',lastProgressAt:scenario==='fresh'?fresh:old,renewalId:scenario==='timeout-no-renewal'?null:'r'};
   const batch={batchId:'b',operationId:'op',status:'running',items:[item],currentIndex:0};
   if(scenario==='legacy-blocked')item.stage='source-delete-outcome-unverified';
   const renewal={renewalId:'r',fillId:'f',status:'running',stage:'fill',updatedAt:old,targetTabId:7};
   const fill={fillId:'f',massBatchId:'b',massBatchItemIndex:0,status:'running',stage:'uploading',updatedAt:old,targetTabId:7};
   let reads=0;
   const ctl=Watch.create({readMassRenewalBatch:async()=>{if(scenario==='read-failure'&&++reads===1)throw Error('read fixture failure');return batch},readRenewalSessions:async()=>scenario==='timeout-no-renewal'?{}:{r:renewal},readFillSessions:async()=>({f:fill}),findMassRenewalSessionForItem:async()=>null,startNextMassRenewalItem:async()=>effects.push('next'),classifyKleinanzeigenInsertionErrorUrl:()=>({isError:scenario==='platform-error'}),terminalizeTemplateFillOnPlatformError:async()=>effects.push('platform'),terminalizeTemplateFillForWatchdog:async id=>effects.push('fill:'+id),persistRenewalSession:async()=>{effects.push('persist');if(scenario==='persist-failure')throw Error('persist fixture failure')},mutateMassRenewalBatch:async(id,fn)=>{equal(id,'b','batch mutation identity');return fn(batch)},touchMassRenewalItemProgress:()=>effects.push('progress'),logDiagnostic:f.log,sessionCorrelationContext,chromeApi:{tabs:{get:async()=>({url:'https://example.invalid/'})}},queueMicrotaskFn:fn=>{fn()},setTimeoutFn:()=>1,clearTimeoutFn:()=>{},MASS_RENEWAL_WATCHDOG_STALE_MS:60000,MASS_RENEWAL_WATCHDOG_TICK_MS:1000,applyTerminalFailureStop:()=>effects.push('terminal-stop')});
   const outcome=await ctl.runMassRenewalWatchdog({trigger:'fixture',fillId:scenario==='fill-mismatch'?'other':null});
   const timeout=['timeout-renewal','timeout-no-renewal','persist-failure'].includes(scenario),failed=['read-failure','persist-failure'].includes(scenario);
   const names=[...(timeout?['MASS_RENEWAL_WATCHDOG_TIMEOUT']:[]),...(failed?['MASS_RENEWAL_WATCHDOG_CHECK_FAILED']:[])];
   const r=await rows(f,mode,'watch-'+scenario,names,names.map(()=> 'error'));
   equal(outcome,['timeout-renewal','timeout-no-renewal','platform-error'].includes(scenario),'watchdog result');
   if(timeout){const x=r[0];equal([x.details.batchId,x.details.inventoryId,x.details.fillId,x.details.targetTabId,x.details.trigger],['b','inv','f',7,'fixture'],'timeout evidence');check(x.details.staleMs>=60000&&x.context.massBatchId==='b','stale/correlation evidence');}
   if(failed){const x=r.at(-1);check(x.details.message.includes('fixture failure')&&x.context.massBatchId==='b','watchdog failure context');}
   if(scenario==='timeout-renewal')equal([renewal.status,renewal.stage,effects],['verification-failed','progress-watchdog-timeout',['fill:f','persist']],'renewal timeout state');
   if(scenario==='timeout-no-renewal'){equal([item.status,item.stage,batch.currentIndex],['needs-review','progress-watchdog-timeout',null],'orphan item state');equal(effects,['fill:f','progress','terminal-stop','next'],'orphan timeout transition');}
   if(scenario==='platform-error')equal(effects,['platform'],'delegated platform error');
   if(['fresh','legacy-blocked','fill-mismatch','read-failure'].includes(scenario))equal(effects,[],'no timeout side effect');
  }
  for(const scenario of ['edit-success','public-success','metadata-unavailable','metadata-rejected','metadata-no-source','extract-failure','save-failure','account-mismatch','reset-before-save']){
   const f=await fixture(mode),opened=[],closed=[],saved=[],checks=[];
   const publicMode=scenario==='public-success',sourceMode=publicMode?'public':'edit';
   const metadataMissing=['metadata-no-source'].includes(scenario);
   const source={adId:'42',mode:sourceMode,publicUrl:publicMode?'https://example.invalid/42':''};
   const ctl=Single.create({getBulkRunState:async()=>null,tabRegistry:{getTabOrThrow:async()=>({url:'fixture-source'})},singleInventorySourceFromUrl:()=>source,sendTabRequestWithBootstrap:async()=>({auth:{loggedIn:true,ownAd:true},adId:'42',profileName:scenario==='account-mismatch'?'Other':'Fixture'}),normalizeProfileName:s=>String(s).trim(),assertSelectedProfileMatchesLiveAccount:async()=>checks.push('account'),logDiagnostic:f.log,correlationContext,normalBrowserWindowId:async()=>1,createManagedWorkerTab:async(opts,role)=>{const id=role==='single-inventory-edit'?8:9;opened.push(id);return{id}},getInventory:async()=>null,publicUrlForInventoryRecord:()=>'',extractReadOnlyMetadata:async()=>{if(scenario==='metadata-rejected')throw Error('metadata fixture rejection');return scenario==='metadata-unavailable'?{ok:false,error:'metadata fixture unavailable'}:{ok:true,metadata:{}}},directPublicUrlForAdId:()=>metadataMissing?'':'https://example.invalid/42',extractSingleInventoryEdit:async()=>{if(scenario==='extract-failure')throw Error('extract fixture failure');return {adId:'42'}},mergeListingMetadata:()=>({fixture:true}),saveInventory:async data=>{if(scenario==='save-failure')throw Error('save fixture failure');saved.push(data);return {...data,imageSummary:{discovered:3}}},closeManagedWorkerTab:async id=>closed.push(id),captureEmergencyResetGeneration:()=>1,assertEmergencyResetGeneration:(g,stage)=>{check(g===1,'reset generation');if(scenario==='reset-before-save'&&stage==='single-inventory-before-save')throw Error('reset fixture failure')},randomUUID:()=> 'capture-op',chromeTabs:{}});
   const message={sourceTabId:7,profileId:'profile',profileName:'Fixture'};
   const fail=['extract-failure','save-failure','reset-before-save','account-mismatch'].includes(scenario);
   if(fail)await reject(()=>ctl.captureSingleInventory(message),scenario==='account-mismatch'?/Kleinanzeigen-Konto/:/fixture failure/);else await ctl.captureSingleInventory(message);
   const names=scenario==='account-mismatch'?[]:['SINGLE_INVENTORY_CAPTURE_STARTED',...(['metadata-unavailable','metadata-rejected','metadata-no-source'].includes(scenario)?['SINGLE_INVENTORY_READONLY_METADATA_UNAVAILABLE']:[]),fail?'SINGLE_INVENTORY_CAPTURE_FAILED':'SINGLE_INVENTORY_CAPTURE_SUCCEEDED'];
   const r=await rows(f,mode,'single-'+scenario,names,names.map(x=>x.endsWith('_FAILED')?'error':'info'));
   equal(closed.sort(),opened.sort(),'owned worker cleanup');
   equal(saved.length,fail?0:1,'single inventory save outcome');
   if(scenario==='account-mismatch'){equal(opened,[],'account mismatch opens no worker');equal(checks,[],'mismatched local profile denied');}
   else{
    equal(checks,['account'],'account binding before capture');
    for(const x of r){equal([x.details.operationId,x.details.adId,x.details.sourceMode],['capture-op','42',sourceMode],'single capture identity');equal(x.context.operationId,'capture-op','capture correlation');}
    if(!fail){equal([r.at(-1).details.imageCount,r.at(-1).details.readOnlyMetadata],[3,!['metadata-unavailable','metadata-rejected','metadata-no-source'].includes(scenario)],'capture completeness evidence');equal(saved[0].profileId,'profile','saved profile binding');}
   }
  }
 }
 return {pass:true,checks:results.length,results};
}
module.exports.runSafetyRetention=runSafetyRetention;
module.exports.assertSafetyCatalog=assertSafetyCatalog;
if(require.main===module)(async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
 const sources=Object.fromEntries(Object.entries({"store":"src/background/services/diagnostics-service.js","lock":"src/background/services/insertion-lock-service.js","watch":"src/background/services/mass-renewal-watchdog-service.js","single":"src/background/controllers/single-inventory-controller.js","bg":"src/background/background.js"}).map(([k,p])=>[k,read(p)]));
 const original=await run(require('../src/background/services/diagnostics-service.js'));console.log(JSON.stringify(original));if(!original.pass)throw Error('retained integrity regression');
 assertSafetyCatalog(JSON.parse(read('docs/maintenance/kar255-audit/review-decisions.json')));
 const result=await runSafetyRetention(sources);if(!result.pass||result.checks!==66)throw Error('safety retention witness incomplete');
 console.log('PASS KAR-255 insertion lock, watchdog and single-inventory retention '+result.checks+'/66');console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
