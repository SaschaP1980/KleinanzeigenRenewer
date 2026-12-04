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
function reviewedBackend(policy){return policy.eventDecisions.filter(d=>d.reviewEvidence?.wave==='backend-operation-retention-v1')}

function assertBackendReview(policy,sourceByFile,collect,blob,resolve){
 const reviewed=reviewedBackend(policy),dynamic=policy.siteDecisions.filter(d=>d.reviewEvidence?.wave==='backend-operation-retention-v1');
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(reviewed.length!==104||dynamic.length!==2)throw Error('Backend review count drift');
 const cache=new Map();
 function sites(file){if(!cache.has(file)){const source=sourceByFile[file];if(typeof source!=='string'||blob(source)!==policy.sourceBlobs[file])throw Error('Backend source seal drift '+file);cache.set(file,collect(source,file));}return cache.get(file);}
 for(const d of reviewed){if(d.reviewStatus!=='reviewed'||d.classification!=='standard'||d.witness!=='tests/kar255-diagnostic-export.cjs')throw Error('Backend classification '+d.event);if(!collect)continue;
 const hits=sites(d.file).filter(s=>s.kind==='emission'&&s.event.values.includes(d.event));
 const actual=hits.map(s=>({line:s.line,severities:s.severity.values}));
 if(!same(actual,d.reviewEvidence.sites)||hits.some(s=>s.event.dynamic.length||s.severity.dynamic.length))throw Error('Backend source variant drift '+d.file+' '+d.event+' '+JSON.stringify(actual));}
 for(const d of dynamic){if(!collect)continue;const s=sites(d.reviewEvidence.file).find(s=>s.id===d.id);if(!s||s.line!==d.reviewEvidence.line||s.event.dynamic.join(',')!=='event'||resolve(s,policy,policy.sourceBlobs[s.file]).status!=='reviewed')throw Error('Dynamic backend site drift '+d.id);}
 return reviewed;
}

async function runBackendRetention(src,policy){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const equal=(a,b,m)=>check(JSON.stringify(a)===JSON.stringify(b),m+' (actual '+(Array.isArray(a)?a.length:JSON.stringify(a))+' expected '+(Array.isArray(b)?b.length:JSON.stringify(b))+')');
 function load(source,name){const module={exports:{}},registered={};new Function('module','exports','globalThis','setTimeout','clearTimeout',source)(module,module.exports,{KRDeps:{register(k,v){registered[k]=v}}},()=>1,()=>{});return registered[name]||module.exports;}
 function slice(s,a,b){const x=s.indexOf(a),y=s.indexOf(b,x);check(x>=0&&y>x,'source anchor '+a);return s.slice(x,y)}
 const Store=load(src.store,'KRDiagnosticsService'),Export=load(src.exporter,'KRDiagnosticExportService');
 const portSrc=slice(src.bg,'function logDiagnostic(level, event, details = {}, meta = {})','function storeGalleryDiagnostic(');
 const correlationSrc=slice(src.bg,'function correlationContext(...sources)','const { resolveClientDiagnosticCorrelation }');
 const fieldMatch=src.bg.match(/const CORRELATION_CONTEXT_FIELDS = Object\.freeze\((\[[\s\S]*?\])\);/);
 check(fieldMatch,'correlation field list');
 const {sessionCorrelationContext}=new Function('const CORRELATION_CONTEXT_FIELDS = '+fieldMatch[1]+';'+correlationSrc+';return {sessionCorrelationContext}')();
 const rows=assertBackendReview(policy),results=[];
 for(const mode of ['standard','extended','unknown']){
 const state={diagnosticVerbosityV1:mode},storage={get:async k=>({[k]:state[k]}),set:async p=>{Object.assign(state,p)}};
 const store=Store.create({storageLocal:storage,randomUUID:()=> 'backend-retention-fixture',batchFlushMs:100000});await store.verbosity();
 const log=new Function('requireDiagnosticsService',portSrc+';return logDiagnostic')(()=>store);
 const expected=[];
 for(const [i,d] of rows.entries())for(const [j,site] of d.reviewEvidence.sites.entries())for(const severity of site.severities){
 const details={operationId:'fixture-'+i+'-'+j,inventoryId:'inventory-fixture',adId:'42',count:2,sourceLine:site.line};
 for(let repeat=0;repeat<2;repeat++){await log(severity,d.event,details,{module:'background',operation:'audit-fixture',context:{operationId:details.operationId}});expected.push({event:d.event,severity,details});}}
 const massCode=src.mass.split('\n').slice(281,286).join('\n'),mass=new Function('result','id','mutation','batch','sessionCorrelationContext','logDiagnostic','return (async()=>{'+massCode+'})()');
 for(const stopped of [false,true])for(const attention of [0,1]){const counts={total:2,success:1,attention,cancelled:stopped?1:0};await mass({stopped,counts},'batch',{batch:{renewalMode:'fast'}},{operationId:'batch-op'},sessionCorrelationContext,log);expected.push({event:stopped?'MASS_RENEWAL_BATCH_STOPPED':'MASS_RENEWAL_BATCH_COMPLETED',severity:attention?'warning':'info',details:{batchId:'batch',renewalMode:'fast',total:2,success:1,attention,cancelled:counts.cancelled}});}
 const checkoutCode=src.checkout.split('\n').slice(84,91).join('\n'),checkout=new Function('proof','session','trigger','baseline','roster','sessionCorrelationContext','workerTabId','logDiagnostic','return (async()=>{'+checkoutCode+'})()');
 for(const verified of [false,true]){const proof={verified,reason:verified?'confirmed':'unknown-remote-id',remoteIds:verified?['42']:['42','43'],onlineCount:verified?1:2,unknownIds:verified?[]:['43'],sourceStillPresent:true,profileMatches:true,complete:true};await checkout(proof,{renewalId:'renewal',sourceAdId:'42',operationId:'checkout-op'},'fixture',{baselineIds:['42']},{pagesScanned:1},sessionCorrelationContext,7,log);expected.push({event:verified?'RENEWAL_CHECKOUT_RECOVERY_VERIFICATION_CONFIRMED':'RENEWAL_CHECKOUT_RECOVERY_VERIFICATION_BLOCKED',severity:verified?'info':'warning',details:{renewalId:'renewal',sourceAdId:'42',trigger:'fixture',reason:proof.reason,baselineCount:1,remoteCount:proof.remoteIds.length,onlineCount:proof.onlineCount,pagesScanned:1,unknownRemoteIds:proof.unknownIds,sourceStillPresent:true,profileMatches:true,rosterComplete:true}});}
 const extra={operationId:'privacy-fixture',token:'not-exported',nested:Array.from({length:120},(_,i)=>i)};
 await log('warning','KAR255_AUDIT_PRIVACY_FIXTURE',extra,{module:'background',operation:'audit-fixture'});
 expected.push({event:'KAR255_AUDIT_PRIVACY_FIXTURE',severity:'warning',details:{operationId:'privacy-fixture',token:'[REDACTED]',nested:extra.nested.slice(0,100)}});
 await store.flush();const stored=await store.read();
 equal(stored.map(x=>({event:x.event,severity:x.severity,details:x.details})),expected,'backend retention '+mode);
 check(stored.every(x=>x.diagnosticVerbosity===mode&&(x.occurrences||1)===1),'mode/occurrence');
 const exporter=Export.create({chromeApi:{storage:{local:storage,session:{get:async()=>({})}},runtime:{id:'fixture',getManifest:()=>({name:'fixture',version:'2.0.19.0',manifest_version:3,permissions:[],host_permissions:[]})}},messageContractRegistry:{snapshot:()=>({})},maxDiagnostics:2500,diagnosticRetentionMs:14*86400000,readDiagnostics:store.read,getBulkRunState:async()=>null,listInventories:async()=>[],readFillSessions:async()=>({}),readRenewalSessions:async()=>({}),getProfileState:async()=>({profiles:[]}),readRecentGalleryDiagnostics:async()=>[],readMassRenewalBatch:async()=>null,sanitizeDiagnosticValue:store.sanitize,currentDiagnosticSessionId:store.sessionId,normalizeRenewalPhaseAttempts:v=>v,renewalPublicSnapshot:v=>v,massRenewalPublicSnapshot:v=>v,redactUrl:store.redactUrl,representedDiagnosticEventCount:store.representedEventCount,readDiagnosticVerbosity:store.verbosity});
 const result=await exporter.buildDiagnosticExport(),files=Object.fromEntries(result.files.map(f=>[f.name,f.text])),events=files['diagnostics.jsonl'].trim().split('\n').map(JSON.parse),errors=JSON.parse(files['errors.json']);
 equal(events,stored,'JSONL retention');
 const expectedErrors=events.filter(x=>['warning','error'].includes(x.severity));check(expectedErrors.length>100,'fixture must exceed former limit');
 equal(errors,expectedErrors,'warning/error export '+mode);
 check(!files['errors.json'].includes('not-exported')&&errors.at(-1).details.nested.length===100,'nested privacy/array bound');
 results.push({mode,events:rows.length,stored:stored.length,represented:store.representedEventCount(stored),warningErrorRows:errors.length});
 }
 return {pass:true,results};
}
module.exports.runBackendRetention=runBackendRetention;
module.exports.assertBackendReview=assertBackendReview;
function reviewedContent(policy){return policy.eventDecisions.filter(d=>d.reviewEvidence?.wave==='content-operation-retention-v1')}

function assertContentReview(policy,sourceByFile,collect,blob){
 const reviewed=reviewedContent(policy);if(reviewed.length!==25)throw Error('Content review count drift');
 const cache=new Map();
 for(const d of reviewed){if(d.reviewStatus!=='reviewed'||d.classification!=='standard'||d.witness!=='tests/kar255-diagnostic-export.cjs')throw Error('Content classification '+d.event);if(!collect)continue;
 if(!cache.has(d.file)){const source=sourceByFile[d.file];if(typeof source!=='string'||blob(source)!==policy.sourceBlobs[d.file])throw Error('Content source seal drift '+d.file);cache.set(d.file,collect(source,d.file));}
 const hits=cache.get(d.file).filter(s=>s.kind==='emission'&&s.event.values.includes(d.event)),actual=hits.map(s=>({line:s.line,severities:s.severity.values}));
 if(JSON.stringify(actual)!==JSON.stringify(d.reviewEvidence.sites)||hits.some(s=>s.event.dynamic.length||s.severity.dynamic.length))throw Error('Content source variant drift '+d.event);}
 return reviewed;
}

async function runContentRetention(src,policy){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const equal=(a,b,m)=>check(JSON.stringify(a)===JSON.stringify(b),m+' (actual '+(Array.isArray(a)?a.length:JSON.stringify(a))+' expected '+(Array.isArray(b)?b.length:JSON.stringify(b))+')');
 function load(source,name){const module={exports:{}},registered={};new Function('module','exports','globalThis','setTimeout','clearTimeout',source)(module,module.exports,{KRDeps:{register(k,v){registered[k]=v}}},()=>1,()=>{});return registered[name]||module.exports;}
 function slice(s,a,b){const x=s.indexOf(a),y=s.indexOf(b,x);check(x>=0&&y>x,'source anchor '+a);return s.slice(x,y)}
 const Store=load(src.store,'KRDiagnosticsService'),Export=load(src.exporter,'KRDiagnosticExportService');
 const clientSrc=slice(src.bg,'async function logClientDiagnostic(message, sender)','async function diagnosticResetBlocker()');
 const contentSrc=slice(src.content,'function diagnostic(event, details','function currentPlatformAccessRestriction()');
 const runnerSrc=slice(src.runner,'function diagnostic(event, details','function runtimeMessage(message)');
 const templateSrc=slice(src.template,'function diagnostic(fillId, event, details','function visible(element)');
 const rows=assertContentReview(policy),results=[];
 for(const mode of ['standard','extended','unknown']){
 const state={diagnosticVerbosityV1:mode},storage={get:async k=>({[k]:state[k]}),set:async p=>{Object.assign(state,p)}};
 const store=Store.create({storageLocal:storage,randomUUID:()=> 'content-retention-fixture',batchFlushMs:100000});await store.verbosity();
 const client=new Function('resolveClientDiagnosticCorrelation','logDiagnostic',clientSrc+';return logClientDiagnostic;')(async m=>m.context||{},(...a)=>store.log(...a));
 const sent=[],inflight=[],send=m=>{sent.push(m);const pending=client(m,{tab:{id:77}});inflight.push(pending);return pending};
 const chrome={runtime:{sendMessage:(message,callback)=>{send(message).then(()=>callback());}}};
 const content=new Function('chrome',contentSrc+';return diagnostic')(chrome),runner=new Function('chrome',runnerSrc+';return diagnostic')(chrome);
 const template=new Function('runtimeMessage','activeCorrelationContext',templateSrc+';return diagnostic')(send,{operationId:'template-op',renewalId:'renewal-fixture',fillId:'fallback-fill'});
 const expected=[];
 for(const [i,d] of rows.entries())for(const [j,site] of d.reviewEvidence.sites.entries())for(const severity of site.severities){
 const details={operationId:'content-'+i+'-'+j,adId:'42',count:2,sourceLine:site.line};
 for(let repeat=0;repeat<2;repeat++){
 let module,operation;
 if(d.file.endsWith('/content.js')){content(d.event,details,severity);module='content';operation='page-content';}
 else if(d.file.includes('inventory-run')){runner(d.event,details,severity,{operationId:details.operationId,workerTabId:77});module='inventory-runner';operation='phase4-own-ads';}
 else{await template('fill-fixture',d.event,details,severity);module='template-filler';operation='template-fill';}
 // Await actual transport completion before adding next observation.
 await Promise.all(inflight.splice(0));
 expected.push({event:d.event,severity,details,module,operation});
 }}
 await store.flush();const stored=await store.read();
 equal(sent.length,expected.length,'content IPC count');equal(stored.map(x=>({event:x.event,severity:x.severity,details:x.details,module:x.module,operation:x.operation})),expected,'content literal retention '+mode);
 check(stored.every(x=>x.context.senderTabId===77&&x.diagnosticVerbosity===mode&&(x.occurrences||1)===1),'tab identity/mode/occurrence');
 check(stored.filter(x=>x.module==='template-filler').every(x=>x.context.fillId==='fill-fixture'&&x.context.renewalId==='renewal-fixture'),'fill identity');
 const exporter=Export.create({chromeApi:{storage:{local:storage,session:{get:async()=>({})}},runtime:{id:'fixture',getManifest:()=>({name:'fixture',version:'2.0.19.0',manifest_version:3,permissions:[],host_permissions:[]})}},messageContractRegistry:{snapshot:()=>({})},maxDiagnostics:2500,diagnosticRetentionMs:14*86400000,readDiagnostics:store.read,getBulkRunState:async()=>null,listInventories:async()=>[],readFillSessions:async()=>({}),readRenewalSessions:async()=>({}),getProfileState:async()=>({profiles:[]}),readRecentGalleryDiagnostics:async()=>[],readMassRenewalBatch:async()=>null,sanitizeDiagnosticValue:store.sanitize,currentDiagnosticSessionId:store.sessionId,normalizeRenewalPhaseAttempts:v=>v,renewalPublicSnapshot:v=>v,massRenewalPublicSnapshot:v=>v,redactUrl:store.redactUrl,representedDiagnosticEventCount:store.representedEventCount,readDiagnosticVerbosity:store.verbosity});
 const result=await exporter.buildDiagnosticExport(),files=Object.fromEntries(result.files.map(f=>[f.name,f.text])),events=files['diagnostics.jsonl'].trim().split('\n').map(JSON.parse),errors=JSON.parse(files['errors.json']);
 equal(events,stored,'content JSONL');equal(errors,events.filter(x=>['warning','error'].includes(x.severity)),'content warning/error export');
 results.push({mode,events:rows.length,stored:stored.length,represented:store.representedEventCount(stored),warningErrorRows:errors.length});
 }
 return {pass:true,results};
}
module.exports.runContentRetention=runContentRetention;
module.exports.assertContentReview=assertContentReview;
if(require.main===module)(async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
 const sources=Object.fromEntries(Object.entries({"app":"src/app/app.js","bg":"src/background/background.js","controls":"src/app/diagnostics-controls-controller.js","store":"src/background/services/diagnostics-service.js","exporter":"src/background/services/diagnostic-export-service.js"}).map(([k,p])=>[k,read(p)]));
 const original=await run(require('../src/background/services/diagnostic-export-service.js'),require('../src/background/services/diagnostics-service.js'));console.log(JSON.stringify(original));if(!original.pass)throw Error('export regression');
 const policy=JSON.parse(read('docs/maintenance/kar255-audit/review-decisions.json'));
 const {collect,blob,resolve}=require('../scripts/kar255-diagnostic-audit.cjs');
 const files=Object.fromEntries([...new Set([...reviewedUI(policy),...reviewedBackend(policy),...reviewedContent(policy)].map(d=>d.file).concat(policy.siteDecisions.filter(d=>d.reviewEvidence?.wave==='backend-operation-retention-v1').map(d=>d.reviewEvidence.file)))].map(p=>[p,read(p)]));
 assertUIReview(policy,files,collect,blob);
 assertBackendReview(policy,files,collect,blob,resolve);
 assertContentReview(policy,files,collect,blob);
 sources.content=read('src/content/content.js');sources.runner=read('src/content/inventory-runner.js');sources.template=read('src/content/template-filler.js');
 sources.mass=read('src/background/controllers/mass-renewal-controller.js');sources.checkout=read('src/background/services/paid-checkout-recovery-service.js');
 const result=await runUIRetention(sources,policy);if(!result.pass)throw Error('UI retention witness failed');
 console.log('PASS KAR-255 source-sealed UI operation retention/export');console.log(JSON.stringify(result));
 const backend=await runBackendRetention(sources,policy);console.log(JSON.stringify(backend));if(!backend.pass)throw Error('backend retention failed');
 const content=await runContentRetention(sources,policy);console.log(JSON.stringify(content));if(!content.pass)throw Error('content retention failed');
})().catch(e=>{console.error(e);process.exitCode=1;});
