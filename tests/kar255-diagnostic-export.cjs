'use strict';
async function run(Export, Store) {
  function assert(v,m){if(!v)throw Error(m);}
  const state={},listeners=[];
  const storage={async get(k){return {[k]:state[k]};},async set(p){Object.assign(state,p);for(const l of listeners)l(Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{newValue:v}])),'local');}};
  const service=Store.create({storageLocal:storage,storageEvents:{addListener(l){listeners.push(l);}},randomUUID:()=> 'fixture-session',batchFlushMs:100000});
  await service.verbosity();
  const context={module:'template-filler',operation:'template-fill',context:{fillId:'fill',renewalId:'renewal',operationId:'op',sourceAdId:'old',newAdId:'new'}};
  for(let i=1;i<=5;i++)for(const phase of ['uploading','checking','stable'])await service.log('info','TEMPLATE_IMAGE_PROGRESS',{image:i,total:5,phase,detail:phase==='stable'?'CDN-Vorschau':''},context);
  await service.log('info','TEMPLATE_FILL_VERIFIED',{complete:true,imagesComplete:true},context);
  await service.log('warning','RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT',{reason:'unverified'},context);
  await service.log('info','RENEWAL_SOURCE_DELETE_VERIFIED',{proof:'independent'},context);
  await storage.set({diagnosticVerbosityV1:'extended'});
  await service.log('error','TEMPLATE_FILL_EXCEPTION',{message:'failure',token:'not-exported'},context);
  const exporter=Export.create({
    chromeApi:{storage:{local:storage,session:{get:async()=>({})}},runtime:{id:'fixture',getManifest:()=>({name:'fixture',version:'2.0.18.0',manifest_version:3,permissions:[],host_permissions:[]})}},
    messageContractRegistry:{snapshot:()=>({})},maxDiagnostics:2500,diagnosticRetentionMs:14*86400000,
    readDiagnostics:service.read,getBulkRunState:async()=>null,listInventories:async()=>[],readFillSessions:async()=>({}),
    readRenewalSessions:async()=>({}),getProfileState:async()=>({profiles:[]}),readRecentGalleryDiagnostics:async()=>[],readMassRenewalBatch:async()=>null,
    sanitizeDiagnosticValue:service.sanitize,currentDiagnosticSessionId:service.sessionId,normalizeRenewalPhaseAttempts:v=>v,renewalPublicSnapshot:v=>v,massRenewalPublicSnapshot:v=>v,redactUrl:service.redactUrl,representedDiagnosticEventCount:service.representedEventCount,readDiagnosticVerbosity:service.verbosity
  });
  const result=await exporter.buildDiagnosticExport(),files=Object.fromEntries(result.files.map(f=>[f.name,f.text]));
  const env=JSON.parse(files['environment.json']), events=files['diagnostics.jsonl'].trim().split('\n').map(JSON.parse);
  if(!env.diagnosticVerbosity)return {pass:false,error:'mode metadata absent'};
  assert(env.diagnosticVerbosity.preferenceAtExport==='extended','current mode');
  assert(env.diagnosticVerbosity.storedRowsByMode.standard===4&&env.diagnosticVerbosity.storedRowsByMode.extended===1,'mixed mode row counts');
  assert(env.diagnosticVerbosity.historicalDetailRecoverable===false&&env.diagnosticVerbosity.emittedTotal===null&&env.diagnosticVerbosity.suppressedTotal===null,'truthful unknown historical totals');
  assert(events.length===5&&service.representedEventCount(events)===19,'represented total');
  const summary=events.find(e=>e.event==='TEMPLATE_IMAGE_PROGRESS_SUMMARY');
  assert(summary?.context.sourceAdId==='old'&&summary.context.newAdId==='new'&&summary.details.evidence==='progress-only','scope and evidence role');
  assert(events.some(e=>e.event==='RENEWAL_SOURCE_DELETE_VERIFIED')&&events.some(e=>e.event==='TEMPLATE_FILL_VERIFIED'),'final proof rows');
  const errors=JSON.parse(files['errors.json']);
  assert(errors.length===2&&errors.some(e=>e.event==='RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT')&&errors.some(e=>e.level==='error'),'warning/error rows');
  assert(!files['diagnostics.jsonl'].includes('not-exported'),'redaction');
  assert(files['summary.txt'].includes('Diagnosemodus beim Export: Erweitert'),'summary mode');
  return {pass:true,stored:events.length,represented:service.representedEventCount(events),warningAndErrorRows:errors.length};
}
module.exports=run;
if(require.main===module)run(require('../src/background/services/diagnostic-export-service.js'),require('../src/background/services/diagnostics-service.js')).then(r=>{console.log(JSON.stringify(r));if(!r.pass)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
