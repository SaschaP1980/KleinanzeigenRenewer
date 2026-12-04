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

// Source-sealed UI operation review and downstream retention/export contract.
function reviewedUI(policy){
 return policy.eventDecisions.filter(d=>d.reviewEvidence?.wave==='ui-operation-retention-v1');
}

function assertUIReview(policy,sourceByFile,collect,blob){
 const reviewed=reviewedUI(policy);
 if(reviewed.length!==88)throw Error('UI review scope incomplete: '+reviewed.length);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const d of reviewed){
  if(d.reviewStatus!=='reviewed'||d.classification!=='standard'||d.witness!=='tests/kar255-diagnostic-export.cjs')throw Error('UI review contract: '+d.event);
  if(!collect)continue;
  const source=sourceByFile[d.file];
  if(typeof source!=='string'||blob(source)!==policy.sourceBlobs[d.file])throw Error('UI source seal drift: '+d.file);
  const hits=collect(source,d.file).filter(s=>s.kind==='emission'&&s.event.values.includes(d.event));
  const lines=hits.map(s=>s.line).sort((a,b)=>a-b);
  if(!same(lines,d.reviewEvidence.lines)||hits.some(s=>s.event.dynamic.length||s.severity.dynamic.length||!same(s.severity.values,[d.reviewEvidence.severity])))throw Error('UI source variant drift: '+d.event+' '+JSON.stringify(lines));
 }
 return reviewed;
}

async function runUIRetention(src,policy){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const equal=(a,b,m)=>check(JSON.stringify(a)===JSON.stringify(b),m+': '+JSON.stringify(a));
 function load(source,name){const module={exports:{}},registered={};new Function('module','exports','globalThis','setTimeout','clearTimeout',source)(module,module.exports,{KRDeps:{register(k,v){registered[k]=v}}},()=>1,()=>{});return registered[name]||module.exports;}
 function slice(s,a,b){const x=s.indexOf(a),y=s.indexOf(b,x);check(x>=0&&y>x,'source anchor '+a);return s.slice(x,y)}
 const Controls=load(src.controls,'KRDiagnosticsControlsController'),Store=load(src.store,'KRDiagnosticsService'),Export=load(src.exporter,'KRDiagnosticExportService');
 const portSrc=slice(src.app,'function logAppEvent(event, details = {}, severity =','function transientTabMessageError(');
 const clientSrc=slice(src.bg,'async function logClientDiagnostic(message, sender)','async function diagnosticResetBlocker()');
 const rows=assertUIReview(policy);
 const results=[];
 for(const mode of ['standard','extended','unknown']){
  const state={diagnosticVerbosityV1:mode},storage={get:async k=>({[k]:state[k]}),set:async p=>{Object.assign(state,p)}};
  const store=Store.create({storageLocal:storage,randomUUID:()=> 'ui-retention-fixture',batchFlushMs:100000});
  await store.verbosity();
  const client=new Function('resolveClientDiagnosticCorrelation','logDiagnostic',clientSrc+';return logClientDiagnostic;')(async m=>m.details?.operationId?{operationId:m.details.operationId}:{},(...a)=>store.log(...a));
  const controls=Controls.create({document:{getElementById(){return null;}}});
  controls.onDiagnosticStorageChanged({diagnosticVerbosityV1:{newValue:mode}});
  const sent=[];
  const port=new Function('diagnosticsControlsController','runtimeMessage',portSrc+';return logAppEvent;')(controls,async m=>{sent.push(m);return client(m,{})});
  const expected=[];
  for(const [i,d] of rows.entries())for(const [j,line] of d.reviewEvidence.lines.entries()){
   // Synthetic payload deliberately carries operation, identity and count fields;
   // this verifies actual downstream routing and literal retention, not UI handlers.
   const details={operationId:'fixture-'+i+'-'+j,inventoryId:'inventory-fixture',adId:'42',count:2,sourceLine:line};
   for(let repeat=0;repeat<2;repeat++){await port(d.event,details,d.reviewEvidence.severity);expected.push({event:d.event,severity:d.reviewEvidence.severity,details});}
  }
  await store.flush();
  const stored=await store.read();
  equal(sent.length,expected.length,'transport count '+mode);
  equal(stored.map(x=>({event:x.event,severity:x.severity,details:x.details})),expected,'literal retention '+mode);
  check(stored.every(x=>x.diagnosticVerbosity===mode&&(x.occurrences||1)===1),'mode/occurrence');
  equal(store.representedEventCount(stored),stored.length,'represented count');
  const exporter=Export.create({chromeApi:{storage:{local:storage,session:{get:async()=>({})}},runtime:{id:'fixture',getManifest:()=>({name:'fixture',version:'2.0.19.0',manifest_version:3,permissions:[],host_permissions:[]})}},messageContractRegistry:{snapshot:()=>({})},maxDiagnostics:2500,diagnosticRetentionMs:14*86400000,readDiagnostics:store.read,getBulkRunState:async()=>null,listInventories:async()=>[],readFillSessions:async()=>({}),readRenewalSessions:async()=>({}),getProfileState:async()=>({profiles:[]}),readRecentGalleryDiagnostics:async()=>[],readMassRenewalBatch:async()=>null,sanitizeDiagnosticValue:store.sanitize,currentDiagnosticSessionId:store.sessionId,normalizeRenewalPhaseAttempts:v=>v,renewalPublicSnapshot:v=>v,massRenewalPublicSnapshot:v=>v,redactUrl:store.redactUrl,representedDiagnosticEventCount:store.representedEventCount,readDiagnosticVerbosity:store.verbosity});
  const result=await exporter.buildDiagnosticExport(),files=Object.fromEntries(result.files.map(f=>[f.name,f.text]));
  const events=files['diagnostics.jsonl'].trim().split('\n').map(JSON.parse);
  equal(events,stored,'export preserved rows');
  const errors=JSON.parse(files['errors.json']);
  equal(errors.map(x=>x.event),stored.filter(x=>['warning','error'].includes(x.severity)).map(x=>x.event),'warning/error export');
  results.push({mode,events:rows.length,stored:stored.length,represented:store.representedEventCount(stored),warningErrorRows:errors.length});
 }
 return {pass:true,results};
}
module.exports.runUIRetention=runUIRetention;
module.exports.assertUIReview=assertUIReview;
if(require.main===module)(async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
 const sources=Object.fromEntries(Object.entries({"app":"src/app/app.js","bg":"src/background/background.js","controls":"src/app/diagnostics-controls-controller.js","store":"src/background/services/diagnostics-service.js","exporter":"src/background/services/diagnostic-export-service.js"}).map(([k,p])=>[k,read(p)]));
 const original=await run(require('../src/background/services/diagnostic-export-service.js'),require('../src/background/services/diagnostics-service.js'));console.log(JSON.stringify(original));if(!original.pass)throw Error('export regression');
 const policy=JSON.parse(read('docs/maintenance/kar255-audit/review-decisions.json'));
 const {collect,blob}=require('../scripts/kar255-diagnostic-audit.cjs');
 const files=Object.fromEntries([...new Set(reviewedUI(policy).map(d=>d.file))].map(p=>[p,read(p)]));
 assertUIReview(policy,files,collect,blob);
 const result=await runUIRetention(sources,policy);if(!result.pass)throw Error('UI retention witness failed');
 console.log('PASS KAR-255 source-sealed UI operation retention/export');console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
