'use strict';
// KAR-253: exact local abandonment of a confirmed published, terminal failed renewal.
// Injectable product source allows the same behavioral fixture on RED and GREEN.
function compileRuntime(source, params, relativePath) {
  return typeof require === 'function' && typeof require.resolve === 'function'
    ? require('node:vm').compileFunction(source, params, {filename:require('node:path').resolve(__dirname,'..',relativePath)})
    : new Function(...params, source);
}
async function run(load) {
  const results=[];
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const scenario=async(name,fn)=>{try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}};
  const clone=x=>JSON.parse(JSON.stringify(x));
  const module={exports:{}};
  compileRuntime(load('src/background/services/remote-delete-replacement-service.js'),['module'],'src/background/services/remote-delete-replacement-service.js')(module);
  const api=module.exports;
  function fixture(change=()=>{},config={}){
    const row={renewalId:'r',profileId:'p',sourceInventoryId:'101',sourceAdId:'101',skeletonInventoryId:'renewal:r',newAdId:'102',status:'verification-failed',stage:'fast-presence-failed',newIdConfirmedAt:'2026-12-01T06:39:46Z',publishClickedAt:'2026-12-01T06:39:45Z',massBatchId:'b',massBatchTerminal:true,phaseAttempts:{3:{attempt:3}},autoReplacementAllowed:true};
    const source={inventoryId:'101',adId:'101',profileId:'p',recordKind:'inventory',images:['source']};
    const candidate={inventoryId:'renewal:r',adId:'102',profileId:'p',recordKind:'renewal-candidate',images:['candidate'],renewal:{renewalId:'r',sourceAdId:'101',newAdId:'102',status:'verification-failed',stage:'fast-presence-failed'}};
    const unrelated={inventoryId:'103',adId:'103',profileId:'p',recordKind:'inventory',images:['other']};
    let sessions={r:row,other:{renewalId:'other',status:'verified',sourceInventoryId:'104',skeletonInventoryId:'renewal:other'}};
    let fills={mine:{renewalId:'r',status:'complete'},other:{renewalId:'other',status:'complete'}};
    const records={'101':source,'renewal:r':candidate,'103':unrelated};
    const calls=[],lock=new Set();
    const message={renewalId:'r',abandonFailed:true,confirmed:true,inventoryId:'renewal:r',sourceAdId:'101',newAdId:'102',profileId:'p',expectedStage:'fast-presence-failed'};
    change({row,source,candidate,records,sessions,fills,message,lock});
    let writes=0, failMove=Boolean(config.failMove);
    const service=api.create({
      localRenewalActions:lock, readRenewalSessions:async()=>clone(sessions),writeRenewalSessions:async x=>{writes++;if(config.failFinal&&writes===2)throw Error('final write failed');sessions=clone(x);calls.push('session');},
      getInventory:async id=>records[id]?clone(records[id]):null,isTrashRecord:x=>x?.recordKind==='trash',
      getBulkRunState:async()=>config.bulk||null,assertMassRenewalManualActionAllowed:async()=>{if(config.mass)throw Error('mass running');},
      readFillSessions:async()=>clone(fills),writeFillSessions:async x=>{fills=clone(x);calls.push('fills');},
      moveInventoryToTrash:async(id,reason,context)=>{calls.push('trash');if(failMove){failMove=false;throw Error('trash failed');}const record={...records[id],recordKind:'trash',trash:{reason,context}};delete record.renewal;records[id]=record;return clone(record);},
      logDiagnostic:async()=>{},sessionCorrelationContext:()=>({}),broadcastInventoryChanged:()=>{},
      captureEmergencyResetGeneration:()=>0,assertEmergencyResetGeneration:()=>true,
      createManagedWorkerTab:async()=>{throw Error('remote worker forbidden');},sendTabRequestWithBootstrap:async()=>{throw Error('remote action forbidden');}
    });
    return {service,message,records,read:()=>clone(sessions),fills:()=>clone(fills),calls,lock};
  }
  async function rejected(f){let rejected=false;try{await f.service.removeReplacementReadyLocal(f.message);}catch{rejected=true;}check(rejected,'unsafe request accepted');check(f.calls.length===0,'unsafe request mutated local data');}
  await scenario('KAR253 published failed candidate preserved, source unprotected, unrelated untouched',async()=>{
    const f=fixture(),before=clone(f.records);
    const r=await f.service.removeReplacementReadyLocal(f.message);
    check(r.removed===true&&r.trashed===true,'abandonment not completed');
    check(f.records['renewal:r'].recordKind==='trash'&&f.records['renewal:r'].images[0]==='candidate','candidate not preserved');
    check(JSON.stringify(f.records['101'])===JSON.stringify(before['101'])&&JSON.stringify(f.records['103'])===JSON.stringify(before['103']),'source or unrelated modified');
    check(f.read().r.status==='cancelled'&&f.read().r.stage==='local-abandon-complete'&&f.read().r.localAbandonAt,'durable cancellation missing');
    check(f.read().other.status==='verified'&&!f.fills().mine&&f.fills().other,'unrelated session or fill changed');
    check(f.calls.indexOf('session')<f.calls.indexOf('trash')&&f.calls.lastIndexOf('session')>f.calls.indexOf('trash'),'no durable intent or early protection release');
  });
  for(const [name,mutate] of [
    ['consent missing',f=>delete f.message.confirmed],['stale identity',f=>f.message.newAdId='999'],['wrong profile',f=>f.candidate.profileId='other'],
    ['source mismatch',f=>f.source.adId='999'],['missing candidate',f=>delete f.records['renewal:r']],['unconfirmed publication',f=>delete f.row.newIdConfirmedAt],
    ['active verification',f=>f.row.status='verifying'],['possible source-delete',f=>f.row.sourceDeleteVerificationPendingAt='now'],
    ['prior phase4 attempt',f=>f.row.phaseAttempts[4]={attempt:1}],['unresolved outcome',f=>f.row.remoteVerificationRequired=true],
    ['active mass item',f=>f.row.massBatchTerminal=false],['other renewal owns source',f=>f.sessions.other.sourceInventoryId='101'],
    ['active fill',f=>f.fills.mine.status='running'],['concurrent retry',f=>f.lock.add('r')]
  ])await scenario('KAR253 reject '+name,()=>rejected(fixture(mutate)));
  await scenario('KAR253 reject active bulk',()=>rejected(fixture(()=>{},{bulk:{status:'running'}})));
  await scenario('KAR253 reject active mass run',()=>rejected(fixture(()=>{},{mass:true})));
  await scenario('KAR253 recover failed trash without early unprotection',async()=>{
    const f=fixture(()=>{},{failMove:true});let failed=false;try{await f.service.removeReplacementReadyLocal(f.message);}catch{failed=true;}
    check(failed&&f.read().r.localAbandonAt&&f.read().r.status==='verification-failed'&&f.records['renewal:r'].recordKind==='renewal-candidate','failed trash must retain protected candidate and durable intent');
    const r=await f.service.removeReplacementReadyLocal(f.message);check(r.trashed&&f.read().r.status==='cancelled','retry did not complete');
  });
  await scenario('KAR253 recover after final session write failure',async()=>{
    const f=fixture(()=>{},{failFinal:true});let failed=false;try{await f.service.removeReplacementReadyLocal(f.message);}catch{failed=true;}
    check(failed&&f.read().r.status==='verification-failed'&&f.records['renewal:r'].recordKind==='trash','failure did not preserve candidate/protection');
    const r=await f.service.removeReplacementReadyLocal(f.message);check(r.trashed&&f.read().r.status==='cancelled'&&f.calls.filter(x=>x==='trash').length===1,'recovery moved twice or did not complete');
  });
  await scenario('KAR253 local cancellation tombstone prevents stale map resurrection',async()=>{
    const mod={exports:{}};compileRuntime(load('src/background/repositories/renewal-state-repository.js'),['module'],'src/background/repositories/renewal-state-repository.js')(mod);
    const key='renewalSessionsV1', now=new Date().toISOString();
    const before={renewalId:'r',status:'verification-failed',stage:'fast-presence-failed',createdAt:now};
    let stored={r:before,other:{renewalId:'other',createdAt:now}};
    const repository=mod.exports.create({storageLocal:{get:async()=>({[key]:clone(stored)}),set:async x=>{stored=clone(x[key]);}}});
    const pending={...before,localAbandonAt:now,autoReplacementAllowed:false};
    await repository.writeRenewalSessions({...stored,r:pending});
    await repository.writeRenewalSessions({...stored,r:{...before,status:'verified'}});
    check((await repository.readRenewalSessions()).r.localAbandonAt===now,'pending tombstone lost');
    const complete={...pending,status:'cancelled',stage:'local-abandon-complete',localAbandonCompletedAt:now};
    await repository.writeRenewalSessions({...stored,r:complete});
    await repository.writeRenewalSessions({other:stored.other,r:pending});
    const final=await repository.readRenewalSessions();
    check(final.r.status==='cancelled'&&final.r.localAbandonCompletedAt===now&&final.other,'completed tombstone reopened');
  });
  await scenario('KAR253 detail and compact action supports stale card mass-terminal flag, requires confirmation',async()=>{
    const source=load('src/app/inventory-card-renderer.js');
    const start=source.indexOf('function appendFailedRenewalAbandonAction('),end=source.indexOf('function renderCompactInventoryRow(',start);
    check(start>=0&&end>start,'missing action helper');
    const helper=source.slice(start,end);
    for(const compact of [false,true]){
      const sent=[],dialogs=[],statuses=[],buttons=[];
      let approved=false,refreshed=0;
      const makeButton=()=>({disabled:false,addEventListener:(event,fn)=>{if(event==='click')buttonHandler=fn;}});
      let buttonHandler;
      const append=new Function('document','makeCompactIconButton','requireVerifiedTrashRetention','confirmAction','runtimeMessage','setStatus','refreshInventories','setFriendlyErrorStatus',helper+'\nreturn appendFailedRenewalAbandonAction;')(
        {createElement:makeButton},makeButton,()=>true,async d=>{dialogs.push(d);return approved;},async x=>{sent.push(x);},(...x)=>statuses.push(x),async()=>{refreshed++;},()=>{throw Error('unexpected error');});
      const actions={append:b=>buttons.push(b),querySelectorAll:()=>buttons};
      const record={inventoryId:'renewal:r',adId:'102',profileId:'p',recordKind:'renewal-candidate',renewal:{renewalId:'r',sourceAdId:'101',newAdId:'102',status:'verification-failed',stage:'fast-presence-failed',newIdConfirmedAt:'2026-12-01T06:39:46Z',massBatchId:'b',massBatchTerminal:false}};
      append(record,actions,compact);
      check(buttons.length===1&&typeof buttonHandler==='function','eligible terminal card action hidden');
      await buttonHandler();check(sent.length===0&&dialogs.length===1,'cancelled confirmation sent a request');
      approved=true;await buttonHandler();
      check(sent.length===1&&sent[0].abandonFailed===true&&sent[0].confirmed===true&&sent[0].inventoryId==='renewal:r'&&sent[0].newAdId==='102'&&refreshed===1,'missing exact confirmed local request');
      const count=buttons.length;
      append({...record,renewal:{...record.renewal,remoteVerificationRequired:true}},actions,compact);
      check(buttons.length===count,'uncertain remote outcome presented abandon action');
    }
    check(source.includes('appendFailedRenewalAbandonAction(record, actions, true)')&&source.includes('appendFailedRenewalAbandonAction(record, actions, false)'),'action not wired into both views');
  });
  await scenario('KAR253 real reconciliation releases only the abandoned source after candidate preservation',async()=>{
    const f=fixture(),source=load('src/background/services/bulk-reconciliation-service.js');
    const start=source.indexOf('async function protectedInventoryIdsForReconciliation('),end=source.indexOf('async function moveReconciliationCandidatesToTrash(',start);
    check(start>=0&&end>start,'missing reconciliation protection owner');
    const protect=new Function('readRenewalSessions','readFillSessions','readMassRenewalBatch',source.slice(start,end)+'\nreturn protectedInventoryIdsForReconciliation;')(async()=>f.read(),async()=>f.fills(),async()=>({status:'stopped-with-attention'}));
    const mod={exports:{}};compileRuntime(load('src/background/lib/inventory-reconciliation.js'),['module'],'src/background/lib/inventory-reconciliation.js')(mod);
    const remote=['103','104','105','106','107','108','109'];
    for(const id of remote.slice(1))f.records[id]={inventoryId:id,adId:id,recordKind:'inventory',profileId:'p'};
    let ids=await protect('p');
    check(ids.has('101')&&ids.has('renewal:r')&&mod.exports.selectAbsentCandidates(Object.values(f.records),'p',remote,ids).length===0,'initial protection mismatch');
    await f.service.removeReplacementReadyLocal(f.message);
    ids=await protect('p');
    check(!ids.has('101')&&!ids.has('renewal:r'),'local protection not released');
    const candidates=mod.exports.selectAbsentCandidates(Object.values(f.records),'p',remote,ids);
    check(candidates.length===1&&candidates[0].inventoryId==='101','reconciliation did not select only independently absent source');
    check(mod.exports.selectAbsentCandidates(Object.values(f.records),'p',[...remote,'101'],ids).length===0,'online source would be removed');
  });
  return results;
}
module.exports=run;
if(require.main===module)run(p=>require('node:fs').readFileSync(require('node:path').resolve(__dirname,'..',p),'utf8')).then(results=>{for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));if(results.some(r=>!r.pass))process.exitCode=1;});
