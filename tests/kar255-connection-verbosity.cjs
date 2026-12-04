'use strict';
// Repeated healthy connection observations must preserve individual timing
// samples without mixing bootstrap/recovery, identity, modes or warnings.
async function run(API) {
  function check(v,m){if(!v)throw Error(m);}
  const key='diagnosticVerbosityV1';
  async function fixture(mode){const values={[key]:mode},listeners=[];const service=API.create({storageLocal:{get:async k=>({[k]:values[k]}),set:async p=>{Object.assign(values,p);for(const l of listeners)l(Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{newValue:v}])),'local');}},storageEvents:{addListener(l){listeners.push(l);}},randomUUID:()=> 'connection-fixture',batchFlushMs:100000});if(service.verbosity)await service.verbosity();return service;}
  function log(s,ms,{tabId=7,path='/m-meine-anzeigen.html',level='info',extra={},context={tabId}}={}){return s.log(level,'CONTENT_CONNECTION_READY',{tabId,path,status:'complete',discarded:false,windowId:1,bootstrapped:false,durationMs:ms,modules:{images:true,form:true,templateFill:true,inventoryRun:true},...extra},{module:'background',operation:'content-bootstrap',context});}
  const a=await fixture('standard');for(const ms of [3,5,11])await log(a,ms);
  const rows=await a.read(),row=rows.find(e=>e.event==='CONTENT_CONNECTION_READY_SUMMARY');
  if(!row)return {pass:false,stored:rows.length,represented:a.representedEventCount(rows)};
  check(rows.length===1&&row.occurrences===3&&a.representedEventCount(rows)===3,'connection coalescing failed');
  check(row.details.evidence==='repeated-ready-observations'&&row.details.timingSamples.length===3&&row.details.timingSamples.map(x=>x.durationMs).join(',')==='3,5,11','timing sample lost');
  await log(a,4,{extra:{bootstrapped:true,attempt:1}});
  await log(a,7,{extra:{navigationDeferred:true}});
  await log(a,8,{level:'warning'});
  await log(a,9,{extra:{unexpectedEvidence:true}});
  await log(a,10,{tabId:8});
  const after=await a.read();
  check(after.filter(e=>e.event==='CONTENT_CONNECTION_READY_SUMMARY').length===2,'tab scopes conflated');
  check(after.filter(e=>e.event==='CONTENT_CONNECTION_READY').length===4&&after.some(e=>e.level==='warning'),'non-routine evidence lost');
  for(let i=0;i<35;i++)await log(a,12,{tabId:9});
  const bounded=(await a.read()).filter(e=>e.event==='CONTENT_CONNECTION_READY_SUMMARY'&&e.context.tabId===9);
  check(bounded.length===2&&bounded.every(e=>e.details.timingSamples.length<=32)&&bounded.reduce((n,e)=>n+e.occurrences,0)===35,'unbounded or lost timings');
  const b=await fixture('extended');for(const ms of [3,5,11])await log(b,ms);
  check((await b.read()).length===3,'Extended did not preserve original samples');
  return {pass:true,stored:rows.length,represented:a.representedEventCount(rows),boundedSegments:bounded.length};
}
module.exports=run;

// Scoped tab-lifecycle and platform-safety retention through actual producer and store code.
function assertRetentionCatalog(policy){
 const groups=[
 ['src/app/tab-page-inspection-controller.js',['TAB_EXPECTED_CLOSED_DURING_REQUEST','TAB_GONE_DURING_REQUEST','TAB_DISCARDED_DURING_REQUEST','TAB_MESSAGE_FAILED','TAB_CONNECTION_FAILED','TAB_CONNECTION_RECOVERED']],
 ['src/background/controllers/platform-safety-controller.js',['PLATFORM_ACCESS_ACTION_BLOCKED','PLATFORM_ACCESS_RESTRICTED','PLATFORM_ACCESS_RESTRICTION_CLEARED_BY_USER']]
 ];
 for(const [file,names] of groups)for(const event of names){
  const ds=policy.eventDecisions.filter(d=>d.file===file&&d.event===event);
  if(ds.length!==1||ds[0].reviewStatus!=='reviewed'||ds[0].classification!=='standard'||ds[0].witness!=='tests/kar255-connection-verbosity.cjs')throw Error('Missing reviewed literal retention decision: '+event);
 }
 const route=policy.siteDecisions.filter(d=>d.id==='src/app/app.js:9f3f130b45153a2ef59ce3494bf2a80e60bb69c76ca95027878d70249b125e75:1');
 if(route.length!==1||route[0].classification!=='route'||route[0].witness!=='tests/kar255-connection-verbosity.cjs'||JSON.stringify([...route[0].forwardedEvents].sort())!==JSON.stringify([...groups[0][1]].sort()))throw Error('Tab inspection transport closure missing');
}

async function runLifecycleRetention(src){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const equal=(a,b,m)=>check(JSON.stringify(a)===JSON.stringify(b),m+': '+JSON.stringify(a));
 const sleep=async()=>{for(let i=0;i<80;i++)await Promise.resolve()};
 const URLCtor=typeof URL==='function'?URL:undefined;
 function load(source,name,immediate=false){
  const module={exports:{}},registered={};
  const globals={KRDeps:{register(k,v){registered[k]=v}}};
  const timer=fn=>{if(immediate)Promise.resolve().then(fn);return 1};
  new Function('module','exports','globalThis','setTimeout','clearTimeout','URL',source)(module,module.exports,globals,timer,()=>{},URLCtor);
  return registered[name]||module.exports;
 }
 function slice(s,a,b){const x=s.indexOf(a),y=s.indexOf(b,x);check(x>=0&&y>x,'source anchor missing: '+a);return s.slice(x,y)}
 const Store=load(src.store,'KRDiagnosticsService'),Tab=load(src.tab,'KRTabPageInspectionController',true),Platform=load(src.platform,'KRPlatformSafetyController'),Hardening=load(src.hardening,'KRPlatformHardening');
 const appBinding=slice(src.app,'const tabPageInspectionController = TabPageInspectionController.create(','const UNASSIGNED_PROFILE_ID');
 const clientCode=slice(src.bg,'async function logClientDiagnostic(message, sender)','async function diagnosticResetBlocker()');
 const backgroundBinding=slice(src.bg,'platformSafetyController = PlatformSafetyController.create(','return platformSafetyController;');
 check(/\blogDiagnostic\s*,/.test(backgroundBinding),'platform log sink binding changed');
 const key='diagnosticVerbosityV1';
 async function fixture(mode){
  const state={[key]:mode},storage={get:async k=>({[k]:state[k]}),set:async p=>{Object.assign(state,p)},remove:async k=>{delete state[k]}};
  const store=Store.create({storageLocal:storage,randomUUID:()=> 'kar255-lifecycle-fixture'});await store.verbosity();
  const log=(...a)=>store.log(...a);
  const client=new Function('resolveClientDiagnosticCorrelation','logDiagnostic',clientCode+';return logClientDiagnostic;')(async()=>({}),log);
  return {state,storage,store,log,client};
 }
 const ok={ok:true,result:{ready:true}},fail=(error,errorCode)=>({ok:false,error,errorCode}),transient=fail('Receiving end does not exist');
 const cases=[
 {name:'healthy',responses:[ok],success:true,event:null,sends:1,bridges:0},
 {name:'expected-close',responses:[fail('expected close','KR_TAB_EXPECTED_CLOSED')],event:'TAB_EXPECTED_CLOSED_DURING_REQUEST',code:'KR_TAB_GONE',sends:1,bridges:0},
 {name:'gone-code',responses:[fail('gone','KR_TAB_GONE')],event:'TAB_GONE_DURING_REQUEST',code:'KR_TAB_GONE',sends:1,bridges:0},
 {name:'missing-before-bootstrap',responses:[transient],tabs:[null,null],event:'TAB_GONE_DURING_REQUEST',code:'KR_TAB_GONE',sends:1,bridges:0},
 {name:'missing-after-retries',responses:[transient,transient,transient,transient],tabs:[{},null,null],event:'TAB_GONE_DURING_REQUEST',code:'KR_TAB_GONE',sends:4,bridges:1},
 {name:'discarded',responses:[transient],tabs:[{},{discarded:true}],bridgeError:{message:'von Chrome verworfen',code:'KR_TAB_DISCARDED'},event:'TAB_DISCARDED_DURING_REQUEST',code:'KR_TAB_DISCARDED',sends:1,bridges:1},
 {name:'terminal-initial',responses:[fail('terminal','TEST_TERMINAL')],event:'TAB_MESSAGE_FAILED',code:'TEST_TERMINAL',error:true,sends:1,bridges:0,detail:{transient:false,terminal:true}},
 {name:'bootstrap-failed',responses:[transient],bridgeError:{message:'bootstrap failed',code:'TEST_BOOTSTRAP'},event:'TAB_CONNECTION_FAILED',code:'TEST_BOOTSTRAP',error:true,sends:1,bridges:1,detail:{terminal:true,initialMessage:'Receiving end does not exist'}},
 {name:'recovered-first',responses:[transient,ok],success:true,event:'TAB_CONNECTION_RECOVERED',sends:2,bridges:1,detail:{bootstrapped:true,attempt:1}},
 {name:'recovered-second',responses:[transient,transient,ok],success:true,event:'TAB_CONNECTION_RECOVERED',sends:3,bridges:1,detail:{bootstrapped:true,attempt:2}},
 {name:'retry-exhausted',responses:[transient,transient,transient,transient],event:'TAB_MESSAGE_FAILED',error:true,sends:4,bridges:1,detail:{transient:true,terminal:true,attemptsAfterBootstrap:3}},
 {name:'nontransient-retry',responses:[transient,fail('terminal retry','TEST_RETRY')],event:'TAB_MESSAGE_FAILED',code:'TEST_RETRY',error:true,sends:2,bridges:1,detail:{transient:false,terminal:true,attemptsAfterBootstrap:3}},
 {name:'gone-after-bootstrap',responses:[transient,fail('gone','KR_TAB_GONE')],event:'TAB_GONE_DURING_REQUEST',code:'KR_TAB_GONE',sends:2,bridges:1},
 {name:'discarded-after-retry',responses:[transient,fail('discarded','KR_TAB_DISCARDED')],event:'TAB_DISCARDED_DURING_REQUEST',code:'KR_TAB_DISCARDED',sends:2,bridges:1}
 ];
 const results=[];
 for(const mode of ['standard','extended','unknown']){
  for(const c of cases){
   const f=await fixture(mode);let sends=0,bridges=0;const tabs=[...(c.tabs||[])],messages=[];
   const chrome={runtime:{},tabs:{get:async()=>tabs.length?tabs.shift():{},sendMessage(tabId,msg,cb){equal(tabId,7,'tab id');equal(msg.type,'FIXTURE_INSPECT','tab operation');check(sends<c.responses.length,'unexpected tab retry');cb(c.responses[sends++])}}};
   const runtimeMessage=async m=>{if(m.type==='LOG_DIAGNOSTIC_EVENT'){messages.push(m);return f.client(m,{})}equal(m.type,'ENSURE_CONTENT_CONNECTION','bootstrap operation');bridges++;if(c.bridgeError)throw Object.assign(Error(c.bridgeError.message),c.bridgeError);return{bootstrapped:true}};
   const controller=new Function('TabPageInspectionController','chrome','runtimeMessage',appBinding+';return tabPageInspectionController;')(Tab,chrome,runtimeMessage);
   let outcome,error;try{outcome=await controller.tabMessage(7,{type:'FIXTURE_INSPECT'});}catch(e){error=e;}
   if(c.success)equal(outcome,{ready:true},'successful request');else{check(error,'expected request error '+c.name);if(c.code)equal(error.code,c.code,'lifecycle error code');}
   equal([sends,bridges],[c.sends,c.bridges],'send and bootstrap counts '+c.name);
   await sleep();await f.store.flush();const rows=await f.store.read();
   equal(rows.map(x=>x.event),c.event?[c.event]:[],mode+' '+c.name);
   equal(messages.length,rows.length,'one transport per observation');
   equal(f.store.representedEventCount(rows),rows.length,'literal represented count');
   if(c.event){const row=rows[0];equal([row.severity,row.diagnosticVerbosity,row.module,row.operation],[c.error?'error':'info',mode,'app','FIXTURE_INSPECT'],'severity/mode/operation');equal(row.details.tabId,7,'retained identity');for(const [k,v] of Object.entries(c.detail||{}))equal(row.details[k],v,'retained '+k);if(/RECOVERED|CONNECTION_FAILED|retry-exhausted|nontransient-retry/.test(c.event+' '+c.name))check(Number.isFinite(row.details.durationMs)&&row.details.durationMs>=0,'timing absent');}
   results.push({mode,scenario:c.name,stored:rows.length});
  }
  const f=await fixture(mode),restrictionKey='fixtureRestriction',broadcasts=[],closed=[],stops=[],writes=[],remote=[];
  const bulk={status:'running',workerTabId:10,metadataTabId:11,sourceTabId:12,sourceAutoCreated:false};
  const renewals={active:{status:'running'},done:{status:'replaced'}},archives={active:{status:'running'},done:{status:'complete'}},fills={active:{status:'running'},done:{status:'complete'}};
  const batch={status:'running',items:[{status:'running'},{status:'queued'},{status:'succeeded'}]};
  const platform=Platform.create({restrictionKey,errorCode:'KR_PLATFORM_ACCESS_RESTRICTED',storageLocal:f.storage,platformHardening:Hardening,logDiagnostic:f.log,
   runtime:{sendMessage(m,cb){broadcasts.push(m);cb()}},
   chromeTabs:{query:async()=>[{id:20}],sendMessage(id,m,cb){stops.push([id,m.type]);cb()},create:async()=>{remote.push('create');return{id:21}},update:async()=>{remote.push('update')},reload:async()=>{remote.push('reload')}},
   getBulkRunState:async()=>bulk,writeBulkRunState:async()=>writes.push('bulk'),closeRegistryTabs:async(ids)=>closed.push(...ids),closeRegistryTab:async id=>closed.push(id),releaseBulkSourceOwnership:async()=>writes.push('release-source'),
   readRenewalSessions:async()=>renewals,writeRenewalSessions:async()=>writes.push('renewals'),readArchiveInsertionSessions:async()=>archives,writeArchiveInsertionSessions:async()=>writes.push('archives'),readFillSessions:async()=>fills,writeFillSessions:async()=>writes.push('fills'),
   readMassRenewalBatch:async()=>batch,writeMassRenewalBatch:async()=>writes.push('batch'),touchMassRenewalItemProgress:()=>{},getTabRegistrySnapshot:async()=>[{tabId:30,managed:true,lifecycleState:'active'},{tabId:31,managed:true,lifecycleState:'gone'}],goneState:'gone',bulkWorkerRole:'bulk-worker',broadcastInventoryChanged:()=>{}
  });
  async function rejected(p,code){let e;try{await p}catch(x){e=x}check(e,'expected platform rejection');if(code)equal(e.code,code,'platform error code')}
  await rejected(platform.activatePlatformAccessRestriction({evidence:{headline:'not restricted'}},{}));
  equal(await f.store.read(),[],'unverified restriction must not emit restriction event');
  const message={evidence:{headline:'IP-Bereich vorübergehend gesperrt',url:'https://www.kleinanzeigen.de/m-meine-anzeigen.html?token=fixture-secret'}},sender={tab:{id:20}};
  const activated=await platform.activatePlatformAccessRestriction(message,sender);
  check(activated.active&&f.state[restrictionKey]?.active,'restriction persistence');
  equal([bulk.status,renewals.active.status,archives.active.status,fills.active.status,batch.status],['needs-review','needs-review','needs-review','needs-review','stopped-with-attention'],'active work stopped');
  equal(batch.items.map(x=>x.status),['needs-review','cancelled','succeeded'],'queued/terminal item boundaries');
  equal([renewals.done.status,archives.done.status,fills.done.status],['replaced','complete','complete'],'terminal states preserved');
  check(closed.includes(10)&&closed.includes(11)&&closed.includes(30)&&!closed.includes(31)&&!closed.includes(12),'managed/user source boundaries');
  check(writes.includes('release-source')&&stops.some(x=>x[0]===20&&x[1]==='KR_PLATFORM_SAFETY_STOP'),'local safety stop');
  await platform.activatePlatformAccessRestriction(message,sender);
  await rejected(platform.assertPlatformAccessAllowedForRequest({type:'START_MASS_RENEWAL_BATCH'}),'KR_PLATFORM_ACCESS_RESTRICTED');
  await rejected(platform.createAutomationTab({}),'KR_PLATFORM_ACCESS_RESTRICTED');
  equal(remote,[],'restricted remote action not executed');
  equal(await platform.assertPlatformAccessAllowedForRequest({type:'GET_DIAGNOSTIC_OCCUPANCY'}),null,'local read remains allowed');
  const cleared=await platform.clearPlatformAccessRestriction();
  check(cleared.cleared&&!f.state[restrictionKey]&&await platform.readPlatformAccessRestriction()===null,'explicit clear readback');
  await platform.createAutomationTab({});equal(remote,['create'],'post-clear permitted fixture call');
  const rows=await f.store.read();
  equal(rows.map(r=>r.event),['PLATFORM_ACCESS_RESTRICTED','PLATFORM_ACCESS_ACTION_BLOCKED','PLATFORM_ACCESS_ACTION_BLOCKED','PLATFORM_ACCESS_RESTRICTION_CLEARED_BY_USER'],mode+' platform lifecycle');
  equal(rows.map(r=>r.severity),['warning','info','info','info'],'platform severities');
  check(rows.every(r=>r.diagnosticVerbosity===mode&&(r.occurrences||1)===1),'platform rows literal');
  if(URLCtor)check(!JSON.stringify(rows).includes('fixture-secret'),'URL secret retained');
  equal(rows[1].details.requestType,'START_MASS_RENEWAL_BATCH','blocked request identity');
  equal(rows[2].details.requestedOperation,'tab-create','blocked operation identity');
  equal(rows[3].details.previousCode,'ip-range-temporarily-blocked','clear restriction correlation');
  equal(f.store.representedEventCount(rows),4,'platform represented count');
  results.push({mode,scenario:'platform-lifecycle',stored:4});
 }
 return {pass:true,checks:results.length,urlRedactionTested:Boolean(URLCtor),results};
}
module.exports.runLifecycleRetention=runLifecycleRetention;
module.exports.assertRetentionCatalog=assertRetentionCatalog;
if(require.main===module)(async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
 const sources=Object.fromEntries(Object.entries({"app":"src/app/app.js","bg":"src/background/background.js","store":"src/background/services/diagnostics-service.js","tab":"src/app/tab-page-inspection-controller.js","platform":"src/background/controllers/platform-safety-controller.js","hardening":"src/shared/platform-hardening.js"}).map(([k,p])=>[k,read(p)]));
 const original=await run(require('../src/background/services/diagnostics-service.js'));
 console.log(JSON.stringify(original));if(!original.pass)throw Error('connection aggregation regression');
 const policy=JSON.parse(read('docs/maintenance/kar255-audit/review-decisions.json'));assertRetentionCatalog(policy);
 const {collect,blob,resolve}=require('../scripts/kar255-diagnostic-audit.cjs');
 const sites=collect(sources.app,'src/app/app.js').filter(s=>s.id==='src/app/app.js:9f3f130b45153a2ef59ce3494bf2a80e60bb69c76ca95027878d70249b125e75:1');
 if(sites.length!==1||sites[0].kind!=='message'||resolve(sites[0],policy,blob(sources.app)).status!=='reviewed')throw Error('Tab transport exact AST route seal not found');
 const result=await runLifecycleRetention(sources);
 if(!result.urlRedactionTested)throw Error('Native URL API required for complete Node retention witness');
 console.log('PASS KAR-255 tab lifecycle and platform-safety literal retention '+result.checks+'/45');
 console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
