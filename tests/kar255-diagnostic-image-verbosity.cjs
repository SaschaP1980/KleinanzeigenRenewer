'use strict';
// Store-level matched synthetic progress stream. No browser/account operations.
const KEY = 'diagnosticVerbosityV1';
const PROGRESS = 'TEMPLATE_IMAGE_PROGRESS';
const SUMMARY = 'TEMPLATE_IMAGE_PROGRESS_SUMMARY';
function check(value, message) { if (!value) throw new Error(message); }
function bytes(text) { return encodeURIComponent(text).replace(/%[0-9A-F]{2}/g, 'x').length; }
function storage(initial = {}) {
  const state = JSON.parse(JSON.stringify(initial));
  const listeners = [];
  let failPreference = false;
  return {
    state, events: { addListener(fn) { listeners.push(fn); } },
    failPreference() { failPreference = true; },
    async get(key) {
      if (key === KEY && failPreference) throw new Error('preference unavailable');
      return { [key]: state[key] === undefined ? undefined : JSON.parse(JSON.stringify(state[key])) };
    },
    async set(patch) {
      const changes = {};
      for (const [key, value] of Object.entries(patch)) {
        const oldValue = state[key];
        state[key] = JSON.parse(JSON.stringify(value));
        changes[key] = { oldValue, newValue: state[key] };
      }
      listeners.forEach(fn => fn(changes, 'local'));
    }
  };
}
let sequence = 0;
async function fixture(Service, store = storage(), maxDiagnostics = 2500) {
  const service = Service.create({
    storageLocal: store, storageEvents: store.events,
    randomUUID: () => 'fixture-' + (++sequence),
    maxDiagnostics, batchMaxPending: 120, batchFlushMs: 100000
  });
  // The old exact source lacks the new reader: exercise its real log path
  // anyway, so RED reflects actual retained volume rather than a missing API.
  if (typeof service.verbosity === 'function') await service.verbosity();
  return { service, store };
}
function context(fillId) {
  return { module: 'template-filler', operation: 'template-fill',
    context: { fillId, operationId: 'op-' + fillId, renewalId: 'renew-' + fillId, senderTabId: 7 } };
}
function progress(service, fillId, image, total, phase, detail = phase === 'stable' ? 'CDN-Vorschau' : '', level = 'info', extra = {}) {
  return service.log(level, PROGRESS, { image, total, phase, detail, ...extra }, context(fillId));
}
async function batch(service, sizes) {
  for (const [i, total] of sizes.entries()) {
    const fillId = 'fill-' + i;
    for (let image = 1; image <= total; image++) {
      for (const phase of ['uploading', 'checking', 'stable']) await progress(service, fillId, image, total, phase);
    }
    await service.log('info', 'TEMPLATE_FILL_VERIFIED', { complete: true, imagesComplete: true, imageCount: total }, context(fillId));
    if (i === 1) await service.log('warning', 'RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT', { reason: 'unverified', attempt: 1 }, context(fillId));
    await service.log('info', 'RENEWAL_SOURCE_DELETE_VERIFIED', { proof: 'independent' }, context(fillId));
    await service.log('info', 'RENEWAL_COMPLETED', { complete: true }, context(fillId));
  }
  await service.flush();
  const events = await service.read();
  return { events, rows: events.length, represented: service.representedEventCount(events),
    jsonlBytes: bytes(events.map(e => JSON.stringify(e)).join('\n') + '\n') };
}
async function run(Service) {
  const results = [];
  async function scenario(name, fn) {
    try { results.push({ name, pass: true, ...await fn() }); }
    catch (error) { results.push({ name, pass: false, error: String(error.message || error), ...(error.metrics || {}) }); }
  }
  await scenario('matched Fast-3 Standard default', async () => {
    const { service } = await fixture(Service);
    const start = Date.now(), m = await batch(service, [5, 11, 20]);
    const summaries = m.events.filter(e => e.event === SUMMARY);
    const metrics = { rows: m.rows, represented: m.represented, jsonlBytes: m.jsonlBytes, elapsedMs: Date.now() - start, summaryRows: summaries.length, detailedRows: m.events.filter(e => e.event === PROGRESS).length };
    try {
      check(summaries.length === 3 && metrics.detailedRows === 0, 'expected three operation summaries and zero routine detail rows; observed ' + JSON.stringify(metrics));
      check(m.represented === 118 && m.rows === 13, 'all 118 represented observations must remain truthful');
      for (const [i, total] of [5,11,20].entries()) {
        const row = summaries.find(e => e.context.fillId === 'fill-' + i);
        check(row?.details.expected === total && row.details.uploading === total && row.details.checking === total && row.details.stable === total && row.occurrences === total * 3, 'operation counts/correlation mismatch');
        check(row.diagnosticVerbosity === 'standard' && row.details.evidence === 'progress-only', 'summary is not final image verification');
      }
      check(m.events.filter(e => e.event === 'TEMPLATE_FILL_VERIFIED').length === 3, 'final verification evidence lost');
      check(m.events.filter(e => e.event === 'RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT' && e.level === 'warning').length === 1, 'warning lost');
      check(m.events.filter(e => e.event === 'RENEWAL_SOURCE_DELETE_VERIFIED').length === 3, 'independent proof lost');
    } catch (error) { error.metrics = metrics; throw error; }
    return metrics;
  });
  await scenario('matched Fast-3 Extended preference', async () => {
    const { service } = await fixture(Service, storage({ [KEY]: 'extended' }));
    const start = Date.now(), m = await batch(service, [5,11,20]);
    check(m.rows === 118 && m.represented === 118 && m.events.filter(e => e.event === PROGRESS).length === 108, 'extended detail not preserved');
    return { rows: m.rows, represented: m.represented, jsonlBytes: m.jsonlBytes, elapsedMs: Date.now() - start };
  });
  await scenario('partial, duplicate, warning, fallback and malformed details', async () => {
    const { service } = await fixture(Service);
    await progress(service, 'partial', 1, 5, 'uploading');
    await progress(service, 'partial', 1, 5, 'uploading');
    await progress(service, 'partial', 1, 5, 'checking');
    await progress(service, 'partial', 1, 5, 'stable', 'lokale Vorschau');
    await progress(service, 'partial', 2, 5, 'failed', 'Vorschau nicht stabil', 'warning');
    await progress(service, 'partial', 2, 5, 'stable', 'CDN-Vorschau', 'info', { unexpectedProof: true });
    await progress(service, '', 1, 5, 'checking');
    await service.log('error','TEMPLATE_FILL_EXCEPTION',{ message: 'interrupted' }, context('partial'));
    const events = await service.read(), summary = events.find(e => e.event === SUMMARY);
    check(summary?.details.uploading === 1 && summary.details.checking === 1 && summary.details.stable === 0 && summary.occurrences === 3, 'duplicate or partial counts false');
    check(events.filter(e => e.event === PROGRESS).length === 4, 'anomalous or uncorrelated detail lost');
    check(events.some(e => e.level === 'warning' && e.details.detail === 'Vorschau nicht stabil'), 'failure detail lost');
    check(events.some(e => e.event === 'TEMPLATE_FILL_EXCEPTION' && e.level === 'error'), 'terminal interruption lost');
    check(service.representedEventCount(events) === 8, 'represented count mismatch');
    return { rows: events.length, represented: service.representedEventCount(events) };
  });
  await scenario('mode change and reset preserve preference without retroactive detail', async () => {
    const { service, store } = await fixture(Service);
    await progress(service, 'same', 1, 3, 'uploading');
    await store.set({ [KEY]: 'extended' });
    await progress(service, 'same', 1, 3, 'checking');
    await store.set({ [KEY]: 'standard' });
    await progress(service, 'same', 1, 3, 'stable');
    const before = await service.read();
    check(before.filter(e => e.event === SUMMARY).length === 2 && before.filter(e => e.event === PROGRESS).length === 1, 'mode epochs mixed or historical detail changed');
    await store.set({ [KEY]: 'extended' });
    const reset = await service.reset();
    check(reset.reset && store.state[KEY] === 'extended', 'reset changed verbosity');
    await progress(service, 'new', 1, 1, 'uploading');
    const after = await service.read();
    check(after.some(e => e.event === PROGRESS) && !after.some(e => e.event === SUMMARY), 'reset did not establish new boundary');
    return { beforeRows: before.length, afterRows: after.length };
  });
  await scenario('restart retains incomplete segments without merging sessions', async () => {
    const store = storage();
    const a = await fixture(Service, store);
    await progress(a.service, 'same', 1, 3, 'uploading');
    await a.service.flush();
    const b = await fixture(Service, store);
    await progress(b.service, 'same', 1, 3, 'checking');
    const events = await b.service.read();
    check(events.filter(e => e.event === SUMMARY).length === 2, 'restart merged or discarded partial evidence');
    check(new Set(events.map(e => e.sessionId)).size === 2, 'session boundaries lost');
    return { rows: events.length };
  });
  await scenario('invalid or unavailable preference preserves detail', async () => {
    for (const invalid of [storage({ [KEY]: 'invalid' }), storage()]) {
      if (invalid.state[KEY] === undefined) invalid.failPreference();
      const { service } = await fixture(Service, invalid);
      await progress(service, 'unknown', 1, 1, 'uploading');
      const events = await service.read();
      check(events.length === 1 && events[0].event === PROGRESS && events[0].diagnosticVerbosity === 'unknown', 'unknown preference must retain detail and label uncertainty');
    }
    return {};
  });
  await scenario('large batch and bounded retention', async () => {
    const { service } = await fixture(Service);
    const m = await batch(service, Array(30).fill(20));
    check(m.events.filter(e => e.event === SUMMARY).length === 30 && m.rows === 121 && m.represented === 1891, 'large batch did not remain compact and reconstructable');
    const capped = await fixture(Service, storage(), 3);
    await batch(capped.service, [2,2,2]);
    const occupancy = await capped.service.occupancy();
    check(occupancy.current === 3 && occupancy.maximum === 3, 'retention cap changed');
    return { rows: m.rows, represented: m.represented, jsonlBytes: m.jsonlBytes, cap: occupancy.maximum };
  });
  return results;
}
module.exports = run;

// Matched synthetic Fast-3 operation traces, using actual storage and export implementations.
async function matchedExport(Store,Export,{mode='standard',version='2.0.19.1-candidate',sizes=[5,11,20],outcomes=['success','recovered','success']}={}){
  const check=(v,m)=>{if(!v)throw Error(m)};
  const byteLength=s=>encodeURIComponent(s).replace(/%[0-9A-F]{2}/g,'x').length;
  check(sizes.length===outcomes.length,'matched scenario shape');
  const data={diagnosticVerbosityV1:mode},writes={calls:0,jsonBytes:0};
  const storage={get:async k=>({[k]:data[k]===undefined?undefined:JSON.parse(JSON.stringify(data[k]))}),set:async p=>{writes.calls++;writes.jsonBytes+=byteLength(JSON.stringify(p));Object.assign(data,JSON.parse(JSON.stringify(p)))}};
  const svc=Store.create({storageLocal:storage,randomUUID:()=> 'matched-batch-fixture',maxDiagnostics:2500,batchMaxPending:120,batchFlushMs:100000});
  if(svc.verbosity)await svc.verbosity();
  const expected=[],routine=new Set(['TEMPLATE_IMAGE_PROGRESS','CONTENT_CONNECTION_READY']);
  async function emit(severity,event,details,meta){expected.push({severity,event,details,context:meta.context});await svc.log(severity,event,details,meta);}
  const start=Date.now();
  for(const [i,total] of sizes.entries()){
    const n=i+1,kind=outcomes[i],c={operationId:'op-'+n,parentOperationId:'batch-op',fillId:'fill-'+n,renewalId:'renew-'+n,sourceAdId:String(1000+n),newAdId:String(2000+n),profileId:'fixture-profile'};
    const identity={renewalId:c.renewalId,sourceAdId:c.sourceAdId,newAdId:c.newAdId};
    const fill={module:'template-filler',operation:'template-fill',context:c};
    const bg=(operation,more={})=>({module:'background',operation,context:{...c,...more}});
    await emit('info','ACCOUNT_BOUND_ACTION_ALLOWED',{purpose:'renewal-start',profileId:c.profileId},bg('account-binding'));
    await emit('info','TEMPLATE_FILL_STARTED',{...identity,fillId:c.fillId,renewalMode:'fast'},bg('template-fill'));
    for(let k=0;k<8;k++)await emit('info','CONTENT_CONNECTION_READY',{tabId:100+n,path:'/m-meine-anzeigen.html',status:'complete',discarded:false,windowId:1,bootstrapped:false,durationMs:k+1,modules:{images:true,form:true,inventoryRun:true,templateFill:true}},bg('content-bootstrap',{tabId:100+n}));
    const imageLimit=kind==='fill-failed'?2:total;
    for(let image=1;image<=imageLimit;image++)for(const phase of ['uploading','checking','stable']){
      if(kind==='fill-failed'&&image===2&&phase==='stable'){await emit('warning','TEMPLATE_IMAGE_PROGRESS',{image,total,phase:'failed',detail:'Vorschau nicht stabil'},fill);continue;}
      await emit('info','TEMPLATE_IMAGE_PROGRESS',{image,total,phase,detail:phase==='stable'?'CDN-Vorschau':''},fill);
    }
    await emit(kind==='fill-failed'?'warning':'info','TEMPLATE_FILL_VERIFIED',{complete:kind!=='fill-failed',imagesComplete:kind!=='fill-failed',issueCount:kind==='fill-failed'?1:0,imageStates:Array.from({length:imageLimit},(_,j)=>({index:j+1,status:kind==='fill-failed'&&j===1?'failed':'stable'}))},fill);
    if(kind==='fill-failed'){await emit('error','TEMPLATE_FILL_EXCEPTION',{message:'fixture image failure',pageKind:'insertion'},fill);continue;}
    await emit('info','AUTO_PUBLISH_GATE_PASSED',{candidateCount:1,path:'/p-anzeige-aufgeben.html'},fill);
    await emit('info','AUTO_PUBLISH_CLICKED',{path:'/p-anzeige-aufgeben.html'},fill);
    await emit('info','RENEWAL_FAST_MODE_PRESENCE_VERIFIED',{...identity,page:1,pagesScanned:1,reinventoried:false,semanticComparisonPerformed:false,autoReplacementAllowed:true,attempt:1,maxAttempts:2,attemptId:'phase3-'+n},bg('renewal-fast-verify'));
    const attempt=(a,verified)=>emit(verified?'info':'warning','RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT',{...identity,attempt:a,maxAttempts:2,attemptId:'phase4-'+n+'-'+a,verifiedAbsent:verified,evidence:verified?'not-in-my-ads-full-pagination-scan':'source-still-present',foundPage:verified?null:1,pagesScanned:1,purpose:'post-delete'},bg('renewal-phase-4'));
    if(['recovered','delete-unverified'].includes(kind)){
      await attempt(1,false);
      await emit('warning','RENEWAL_PHASE4_ATTEMPT_FAILED',{...identity,attempt:1,maxAttempts:2,attemptId:'phase4-'+n+'-1',message:'fixture unverified source deletion'},bg('renewal-phase-4'));
    }
    if(kind==='delete-unverified'){
      await attempt(2,false);
      await emit('error','RENEWAL_REPLACEMENT_FAILED',{...identity,stage:'replacement-ready',message:'fixture independent proof unavailable',attempt:2,maxAttempts:2},bg('renewal-phase-4'));continue;
    }
    await attempt(kind==='recovered'?2:1,true);
    await emit('info','RENEWAL_SOURCE_DELETE_VERIFIED',{...identity,evidence:'not-in-my-ads-full-pagination-scan',pagesScanned:1,actionTriggered:true,alreadyAbsentCandidate:false,transportInterrupted:false},bg('renewal-phase-4'));
    await emit('info','RENEWAL_REPLACEMENT_COMPLETED',{...identity,renewalMode:'fast',sourceInventoryId:'old-'+n,newInventoryId:'new-'+n,trashInventoryId:'old-'+n,phase4Attempt:kind==='recovered'?2:1},bg('renewal-phase-4'));
  }
  await svc.flush();const stored=await svc.read(),logMs=Date.now()-start,exportStart=Date.now();
  const exporter=Export.create({chromeApi:{storage:{local:storage,session:{get:async()=>({})}},runtime:{id:'fixture',getManifest:()=>({name:'fixture',version,manifest_version:3,permissions:[],host_permissions:[]})}},messageContractRegistry:{snapshot:()=>({})},maxDiagnostics:2500,diagnosticRetentionMs:14*86400000,readDiagnostics:svc.read,getBulkRunState:async()=>null,listInventories:async()=>[],readFillSessions:async()=>({}),readRenewalSessions:async()=>({}),getProfileState:async()=>({profiles:[]}),readRecentGalleryDiagnostics:async()=>[],readMassRenewalBatch:async()=>null,sanitizeDiagnosticValue:svc.sanitize,currentDiagnosticSessionId:svc.sessionId,normalizeRenewalPhaseAttempts:v=>v,renewalPublicSnapshot:v=>v,massRenewalPublicSnapshot:v=>v,redactUrl:svc.redactUrl,representedDiagnosticEventCount:svc.representedEventCount,readDiagnosticVerbosity:svc.verbosity});
  const result=await exporter.buildDiagnosticExport(),files=Object.fromEntries(result.files.map(f=>[f.name,f.text])),events=files['diagnostics.jsonl'].trim().split('\n').map(JSON.parse),errors=JSON.parse(files['errors.json']);
  const exportMs=Date.now()-exportStart,represented=svc.representedEventCount(events);
  check(events.length===stored.length&&represented===expected.length,'represented/stored export totals');
  const important=x=>!routine.has(x.event)||x.severity!=='info';
  const project=x=>({severity:x.severity,event:x.event,details:x.details,context:x.context});
  const actualProof=events.filter(x=>important(x)&&!x.event.endsWith('_SUMMARY')).map(project),expectedProof=expected.filter(important).map(project);
  check(JSON.stringify(actualProof)===JSON.stringify(expectedProof),'operation proof lost, changed or reordered');
  check(JSON.stringify(errors.map(project))===JSON.stringify(expected.filter(x=>['warning','error'].includes(x.severity)).map(project)),'error projection changed');
  const summaries=events.filter(x=>x.event==='TEMPLATE_IMAGE_PROGRESS_SUMMARY'),connectionSummaries=events.filter(x=>x.event==='CONTENT_CONNECTION_READY_SUMMARY');
  for(const [i,total] of sizes.entries()){
    const scope=events.filter(x=>x.context?.renewalId==='renew-'+(i+1)),kind=outcomes[i];
    const names=scope.map(x=>x.event),completion=names.indexOf('RENEWAL_REPLACEMENT_COMPLETED'),proof=names.indexOf('RENEWAL_SOURCE_DELETE_VERIFIED'),presence=names.indexOf('RENEWAL_FAST_MODE_PRESENCE_VERIFIED');
    if(kind==='success'||kind==='recovered')check(presence>=0&&proof>presence&&completion>proof,'replacement proof order');
    else check(completion<0&&proof<0,'failed scenario fabricated success');
    if(kind==='fill-failed')check(!names.includes('AUTO_PUBLISH_CLICKED')&&names.includes('TEMPLATE_FILL_EXCEPTION'),'failed fill published');
    if(kind==='delete-unverified')check(names.includes('RENEWAL_REPLACEMENT_FAILED'),'uncertain delete not reconstructable');
    if(kind==='recovered')check(scope.some(x=>x.event==='RENEWAL_PHASE4_ATTEMPT_FAILED'&&x.severity==='warning'),'retry uncertainty lost');
    if(mode==='standard'&&svc.verbosity){
      const summary=summaries.find(x=>x.context.renewalId==='renew-'+(i+1));
      check(summary?.details.expected===total&&summary.details.stable===(kind==='fill-failed'?1:total),'image counts');
      const connection=connectionSummaries.find(x=>x.context.renewalId==='renew-'+(i+1));
      check(connection?.details.timingSamples.map(x=>x.durationMs).join(',')==='1,2,3,4,5,6,7,8','connection timing samples lost');
    }
  }
  const counts={};for(const e of events)counts[e.event]=(counts[e.event]||0)+1;
  return {version,mode,sizes,outcomes,emitted:expected.length,stored:events.length,represented,jsonlBytes:byteLength(files['diagnostics.jsonl']),warningRows:errors.filter(e=>e.severity==='warning').length,errorRows:errors.filter(e=>e.severity==='error').length,proofRows:actualProof.length,logMs,exportMs,storageWrites:writes.calls,storageWriteJsonBytes:writes.jsonBytes,eventCounts:counts};
}

async function runMatchedExports(Store,Export){
 const check=(v,m)=>{if(!v)throw Error(m)},results=[];
 for(const outcomes of [['success','recovered','success'],['fill-failed','delete-unverified','recovered']]){
  const standard=await matchedExport(Store,Export,{outcomes}),extended=await matchedExport(Store,Export,{mode:'extended',outcomes}),unknown=await matchedExport(Store,Export,{mode:'unknown',outcomes});
  check(standard.represented===extended.represented&&extended.represented===unknown.represented,'represented differs by mode');
  check(standard.stored<extended.stored&&extended.stored===unknown.stored&&standard.jsonlBytes<extended.jsonlBytes,'mode reduction absent');
  check(standard.proofRows===extended.proofRows&&standard.warningRows===extended.warningRows&&standard.errorRows===extended.errorRows,'proof totals differ');
  results.push(standard,extended,unknown);
 }
 return {pass:true,results};
}
module.exports.matchedExport=matchedExport;
module.exports.runMatchedExports=runMatchedExports;
if (require.main === module) {
  const Store=require('../src/background/services/diagnostics-service.js');
  const Export=require('../src/background/services/diagnostic-export-service.js');
  (async()=>{
    const results=await run(Store);
    for (const result of results) console.log((result.pass ? 'PASS' : 'FAIL') + ' KAR-255 ' + JSON.stringify(result));
    if(results.some(result=>!result.pass)) throw Error('image verbosity regression');
    const matched=await runMatchedExports(Store,Export);
    console.log('PASS KAR-255 matched synthetic Fast-3 reconstruction and volume '+JSON.stringify(matched));
  })().catch(error=>{console.error(error);process.exitCode=1;});
}
