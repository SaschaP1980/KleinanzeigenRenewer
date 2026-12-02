'use strict';
// Execute exact runtime source with source-position V8 evidence in real Node.
function compileRuntime(source, params, relativePath) {
  return typeof require === 'function' && typeof require.resolve === 'function'
    ? require('node:vm').compileFunction(source, params, {filename:require('node:path').resolve(__dirname,'..',relativePath)})
    : new Function(...params, source);
}
// Actual Fast flow, automatic scheduler, remote replacement service and registry.
// Synthetic storage/browser ports only; stop at the real guarded promotion boundary.
function moduleFrom(source,relativePath,g={KRDeps:{register(n,api){g[n]=api;}}}){
 const module={exports:{}};
 compileRuntime(source,['globalThis','module'],relativePath)(g,module);
 return {g,api:module.exports};
}
function loadCore(load){if(typeof require==='function'&&typeof require.resolve==='function')return require('./kar250-worker-handover.cjs');const module={exports:{}};new Function('module','require',load('tests/kar250-worker-handover.cjs'))(module,{main:null});return module.exports;}
async function fixture(load,opts={}){
 const core=loadCore(load),b=core.fixture(load),url=core.URL_MY_ADS;
 const {auto=true,operationId='op',presencePage=1,staleReload=false,missingIdentity=false,wrongBeforeReload=false,wrongAfterReload=false,navigateBeforeClaim=false,resetBeforeClaim=false,platformBeforeClaim=false,lateNavigate=false,lateOwnerChange=false,candidateChangeAfterReload=false,sourceChangeAfterReload=false,resetAfterReload=false,platformAfterReload=false,documentChangeBeforeDelete=false,concurrentFast=false,concurrentPhase4=false,outcome='normal',proofs=[true],attempts4=1,failCandidate=false,exactStatus=null,detailRedirect=false,handoverPolicy=true,resetAfterPresence=false}=opts;
 const clone=v=>JSON.parse(JSON.stringify(v));
 let row={...b.session,operationId,...(opts.enableHttpPrimary?{profileId:'p'}:{}),autoReplacementAllowed:auto,status:'submitted',stage:'publish-submitted',phaseAttempts:{},verifiedAt:null,fastModePresenceVerifiedAt:null};
 const records={old:{inventoryId:'old',adId:'100',profileName:'Owner',profileId:'p'},new:{inventoryId:'new',adId:null,profileName:'Owner',profileId:'p'}};
 let candidateStored=false,generation=7,platform=false,phase3Tab=null,deleteTab=null,absenceTab=null,deleteCount=0,proofCount=0,promotions=0,reloads=0,finishError=null;
 const sent=[],logs=[],docIds=new Map(),reads=new Map(),inflight=new Set();
 const readRenewalSessions=async()=>({r:clone(row)}),getInventory=async id=>clone(records[id]),persistRenewalSession=async s=>{row=clone(s);return s;};
 const logRenewalPhaseAttemptStarted=async(s,phase)=>{const a={attempt:(s.phaseAttempts?.[phase]?.attempt||0)+1,attemptId:'a'+phase+'-'+((s.phaseAttempts?.[phase]?.attempt||0)+1)};s.phaseAttempts={...s.phaseAttempts,[phase]:a};await persistRenewalSession(s);return a;};
 const renewalAttemptState=(s,p)=>s.phaseAttempts?.[p]||{attempt:0};
 const renewalPhaseAttemptAvailable=(s,p)=>renewalAttemptState(s,p).attempt<(p===3?1:attempts4);
 const normalizeProfileName=s=>String(s||'').trim(),empty=()=>({}),noop=async()=>{};
 function safety(message,code){return Object.assign(Error(message),{code});}
 function assertResetGeneration(expected){if(expected!==generation)throw safety('reset generation changed','KR_EMERGENCY_RESET_GENERATION_CHANGED');}
 async function assertPlatformAccessAllowed(){if(platform)throw safety('platform stop','KR_PLATFORM_ACCESS_RESTRICTED');}
 const isNonRetryableRenewalSafetyError=e=>/KR_EMERGENCY_RESET_GENERATION_CHANGED|KR_PLATFORM_ACCESS_RESTRICTED|KR_HANDOVER_RETIREMENT_UNCERTAIN/.test(e?.code||'')||/Inventarprofil der Quellanzeige|Kleinanzeigen-Konto wechselte/.test(e?.message||'');
 const logDiagnostic=async(_level,event,details)=>{logs.push({event,details});if(opts.onDiagnostic)opts.onDiagnostic(event,details,{reset(){generation++;},restrict(){platform=true;},changeRow(patch){row={...row,...patch};},changeSource(patch){Object.assign(records.old,patch);},changeCandidate(patch){Object.assign(records.new,patch);}});if(event==='RENEWAL_FAST_MODE_PRESENCE_ATTEMPT'&&resetAfterPresence)generation++;if(event==='RENEWAL_FAST_MODE_PRESENCE_VERIFIED'&&navigateBeforeClaim)b.tabs.get(phase3Tab).url='https://www.kleinanzeigen.de/';if(event==='RENEWAL_AUTO_REPLACEMENT_STARTED'){if(resetBeforeClaim)generation++;if(platformBeforeClaim)platform=true;}if(event==='RENEWAL_PHASE4_ATOMIC_PREVERIFY_DELETE_STARTED'&&b.tabs.has(phase3Tab)){if(lateNavigate)b.tabs.get(phase3Tab).url='https://www.kleinanzeigen.de/';if(lateOwnerChange)await b.registry.register(phase3Tab,{role:'user',kind:'user',managed:false,owner:{ownerType:'user',ownerId:'other'}});}};
 const createManagedWorkerTab=async(o,kind,owner)=>{await assertPlatformAccessAllowed();const t=await b.workers.createManagedWorkerTab(o,kind,owner);docIds.set(t.id,'doc-'+t.id+'-1');if(kind==='renewal-fast-presence')phase3Tab=t.id;return t;};
 const waitForTabComplete=async id=>{if(!b.tabs.has(id))throw Error('missing tab');await assertPlatformAccessAllowed();};
 const ensureContentConnection=async({tabId})=>{if(!b.tabs.has(tabId))throw Error('missing tab');};
 const reloadAutomationTab=async id=>{await assertPlatformAccessAllowed();if(!b.tabs.has(id))throw Error('missing reload tab');reloads++;b.events.push(['reload',id]);if(!staleReload)docIds.set(id,'doc-'+id+'-fresh');if(candidateChangeAfterReload)records.new.adId='999';if(sourceChangeAfterReload)records.old.profileName='Other';if(resetAfterReload){generation++;row={...row,status:'cancelled',stage:'emergency-reset-unverified',emergencyResetAt:'reset'};}if(platformAfterReload){platform=true;row={...row,status:'needs-review',stage:'platform-access-restricted',platformSafetyStopAt:'stop'};}};
 const sendTabRequestWithBootstrap=async(id,m)=>{
   await assertPlatformAccessAllowed();
   const tab=b.tabs.get(id),entry=await b.registry.get(id);if(!tab||!entry?.managed)throw Error('not managed');
   sent.push({id,type:m.type,adId:m.adId,kind:entry.kind,documentIdentity:m.expectedDocumentIdentity||null});
   if(m.type==='MY_ADS_STATUS'){
     reads.set(id,(reads.get(id)||0)+1);
     const wrong=id===phase3Tab&&((wrongBeforeReload&&reads.get(id)>1&&reloads===0)||(wrongAfterReload&&reloads>0));
     return {isMyAdsPage:tab.url===url,isProjectsTab:tab.url===url,profileName:wrong?'Other':'Owner',currentPage:1,...(m.includeDocumentIdentity&&!missingIdentity?{documentIdentity:docIds.get(id),documentUrl:tab.url}:{})};
   }
   if(m.type==='FIND_OWN_AD_BY_ID'){if(m.adId!=='200'||entry.kind!=='renewal-fast-presence')throw Error('wrong presence request');return {found:true,adId:'200',page:presencePage,pagesScanned:presencePage};}
   if(m.type==='DELETE_OWN_AD_BY_ID'){
     if(m.adId!=='100'||entry.kind!=='renewal-phase4-delete'||!candidateStored||row.status!=='verified'||!row.sourceDeleteVerificationPendingAt)throw Error('missing durable delete admission');
     if(documentChangeBeforeDelete&&m.expectedDocumentIdentity)docIds.set(id,'doc-changed-before-delete');
     if(m.expectedDocumentIdentity&&m.expectedDocumentIdentity!==docIds.get(id))throw Object.assign(Error('wrong document'),{code:'KR_MY_ADS_DOCUMENT_CHANGED'});
     deleteTab=id;deleteCount++;
     if(outcome==='bfcache')throw Error('The page keeping the extension port is moved into back/forward cache, so the message channel is closed.');
     if(outcome==='timeout'&&deleteCount===1)return {adId:'100',deleted:false,actionTriggered:false,confirmed:false,outcome:'confirmation-not-triggered',reason:'dialog-timeout',page:1,pagesScanned:1};
     return {actionTriggered:true};
   }
   if(m.type==='VERIFY_OWN_AD_ABSENT_BY_ID'){
     if(m.adId!=='100'||entry.kind!=='renewal-phase4-verify'||id===deleteTab)throw Error('nonindependent proof');
     absenceTab=id;if(exactStatus){proofCount++;return {verified:false,adId:'100',requiresExactStatus:true,evidence:'roster-count-inconclusive'};}const verified=proofs[Math.min(proofCount++,proofs.length-1)];return {verified,adId:'100',pagesScanned:1,evidence:'synthetic-independent-proof'};
   }
   if(m.type==='EXTRACT_READONLY_METADATA'&&m.statusOnly===true){if(id!==absenceTab||id===deleteTab||tab.url!=='https://www.kleinanzeigen.de/s-anzeige/100'||m.expectedAdId!=='100'||m.expectedProfileName!=='Owner')throw Error('wrong detail proof');return {adId:'100',profileName:'Owner',status:'deleted',evidence:'explicit-deleted-status',sourceUrl:tab.url,...exactStatus};}
   throw Error('unexpected IPC '+m.type);
 };
 const common={readRenewalSessions,getInventory,persistRenewalSession,logRenewalPhaseAttemptStarted,renewalPhaseAttemptAvailable,renewalAttemptState,normalizeProfileName,logDiagnostic,renewalMaxPhaseAttempts:()=>attempts4,renewalPhaseRetryDelayMs:()=>0,renewalAttemptDetails:empty,logRenewalPhaseAttemptFailed:noop,sessionCorrelationContext:empty,correlationContext:empty,normalBrowserWindowId:async()=>1,createManagedWorkerTab,closeManagedWorkerTab:b.workers.closeManagedWorkerTab,waitForTabComplete,ensureContentConnection,sendTabRequestWithBootstrap,delay:noop,isNonRetryableRenewalSafetyError,normalizeRenewalMode:x=>x};
 const promotionSentinel=Error('fixture guarded promotion boundary');
 const remote=moduleFrom(load('src/background/services/remote-delete-replacement-service.js'),'src/background/services/remote-delete-replacement-service.js').api.create({...common,assertMassRenewalManualActionAllowed:noop,getBulkRunState:async()=>({status:'complete'}),captureEmergencyResetGeneration:()=>generation,assertEmergencyResetGeneration:assertResetGeneration,assertPlatformAccessAllowed,reloadAutomationTab,
 shadowFetch:opts.shadowFetch,activatePlatformAccessRestriction:opts.activatePlatformAccessRestriction,enableHttpPrimary:opts.enableHttpPrimary,
 updateAutomationTab:async(id,o)=>{if(id!==absenceTab||id===deleteTab)throw Error('wrong navigation worker');b.tabs.get(id).url=detailRedirect?'https://www.kleinanzeigen.de/s-anzeige/999':o.url;},
 directPublicUrlForAdId:id=>'https://www.kleinanzeigen.de/s-anzeige/'+id,
 waitForRenewalPublicAdComplete:async(id,adId)=>{const t=b.tabs.get(id);if(t.url!=='https://www.kleinanzeigen.de/s-anzeige/'+adId)throw Error('off target');return t;},
 chromeApi:{tabs:{get:async id=>b.tabs.get(id)}},
 isPhase4DeleteTransportInterruption:e=>String(e?.message).includes('back/forward cache'),openDatabase:async()=>{if((proofCount<1&&!(opts.enableHttpPrimary&&row.sourceDeleteEvidence==='explicit-deleted-http-legacy'))||row.stage!=='source-delete-verified')throw Error('promotion without proof');promotions++;throw promotionSentinel;}});
 async function finishRenewalReplacement(message,...rest){try{return await remote.finishRenewalReplacement(message,...rest);}catch(e){if(e===promotionSentinel)return {promoted:true};finishError=e;throw e;}}
 const controller=load('src/background/controllers/renewal-workflow-controller.js'),start=controller.indexOf('function scheduleAutomaticRenewalReplacement('),end=controller.indexOf('\nasync function retryRenewalVerification(',start);
 if(start<0||end<0)throw Error('scheduler fixture anchor missing');
 const ports={automaticReplacementInFlight:inflight,readRenewalSessions,legacyOutcomeBlocked:()=>false,logDiagnostic,sessionCorrelationContext:empty,finishRenewalReplacement,persistRenewalSession,sendRenewalFeedback:noop};
 const schedule=new Function(...Object.keys(ports),controller.slice(start,end)+'\nreturn scheduleAutomaticRenewalReplacement;')(...Object.values(ports));
 const g={KRDeps:{register(n,api){g[n]=api;}}};moduleFrom(load('src/background/services/renewal-verification-flow.js'),'src/background/services/renewal-verification-flow.js',g);
 const fast=g.KRRenewalVerificationFlow.create({
   sessionPort:{readRenewalSessions},inventoryPort:{getInventory,putInventoryRecordOnly:async r=>{if(failCandidate)throw Error('fixture candidate persistence failed');records[r.inventoryId]=clone(r);candidateStored=true;},broadcastInventoryChanged:()=>{}},
   tabPort:{...common,retirePublishedRenewalTargetTab:noop,createFastPresenceHandover:b.workers.createFastPresenceHandover},
   diagnosticsPort:common,policyPort:common,validationPort:{renewalInsertionMeta:empty,renewalPublicSnapshot:clone},flowPort:{persistRenewalSession,scheduleAutomaticRenewalReplacement:schedule,sendRenewalFeedback:noop},
   configPort:{TAB_LOAD_TIMEOUT_RENEWAL_MS:100,RENEWAL_MODE_FAST:'fast',MY_ADS_PROJECTS_URL:url,...(handoverPolicy===null?{}:{enableFastWorkerHandover:handoverPolicy})},miscPort:{delay:noop,captureEmergencyResetGeneration:()=>generation,assertEmergencyResetGeneration:assertResetGeneration}
 });
 async function run(){try{if(concurrentFast)await Promise.all([fast.runFastRenewalVerification('r'),fast.runFastRenewalVerification('r')]);else await fast.runFastRenewalVerification('r');}catch(e){finishError=e;}
  if(!auto&&!failCandidate)try{if(concurrentPhase4)await Promise.allSettled([finishRenewalReplacement({renewalId:'r'}),finishRenewalReplacement({renewalId:'r'})]);else await finishRenewalReplacement({renewalId:'r'});}catch{}
  for(let i=0;i<2000&&inflight.size;i++)await Promise.resolve();
  if(inflight.size)throw Error('fixture scheduler stalled');
  return stats();
 }
 function stats(){return {phase3Tab,deleteTab,absenceTab,deleteCount,proofCount,promotions,reloads,created:b.events.filter(e=>e[0]==='create').length,closed:b.events.filter(e=>e[0]==='close').length,remaining:[...b.tabs.keys()],finishError,logs,sent,row};}
 return {run,stats,remote,fast,b};
}
async function run(load){
 const results=[];function check(v,m){if(!v)throw Error(m);}
 async function scenario(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
 async function success(opts,created,reloads,reused){const f=await fixture(load,opts),s=await f.run();check(s.promotions===1&&s.deleteCount===1&&s.proofCount===1,'expected guarded promotion; '+(s.finishError?.message||''));check(s.created===created&&s.reloads===reloads,'worker topology '+s.created+' creations/'+s.reloads+' reloads');check((s.phase3Tab===s.deleteTab)===reused&&s.absenceTab!==s.deleteTab,'wrong worker identity');check(s.remaining.join(',')==='99','worker leak/user tab touched');if(reused)check(s.sent.some(x=>x.type==='DELETE_OWN_AD_BY_ID'&&x.documentIdentity==='doc-'+s.deleteTab+'-fresh'),'destructive request not bound to reloaded document');return s;}
 // Historical handover tests below explicitly opt in at the internal fixture port;
 // R1 production composition defaults to a fresh independent Phase-4 worker.
 await scenario('R1 explicit disabled handover uses three distinct workers',()=>success({handoverPolicy:false},3,0,false));
 await scenario('R1 default policy uses three distinct workers',()=>success({handoverPolicy:null},3,0,false));
 await scenario('R1 fresh policy retains reset generation guard after Phase 3 presence',async()=>{const f=await fixture(load,{handoverPolicy:false,resetAfterPresence:true}),s=await f.run();check(s.deleteCount===0&&s.promotions===0&&s.proofCount===0&&s.finishError?.code==='KR_EMERGENCY_RESET_GENERATION_CHANGED','reset did not stop verification');check(s.remaining.join(',')==='99','worker leak');});
 await scenario('automatic Fast reuses exact worker after reload and independently verifies',()=>success({},2,1,true));
 await scenario('BFCache interruption retains single DELETE and independent proof on another tab',()=>success({outcome:'bfcache'},2,1,true));
 await scenario('stale same-document reload falls back to fresh delete worker',()=>success({staleReload:true},3,1,false));
 await scenario('navigated worker falls back before destructive dispatch',()=>success({navigateBeforeClaim:true},3,0,false));
 await scenario('presence on later page falls back to fresh worker',()=>success({presencePage:2},3,0,false));
 await scenario('missing document identity falls back to fresh worker',()=>success({missingIdentity:true},3,0,false));
 await scenario('missing operation identity falls back to fresh worker',()=>success({operationId:''},3,0,false));
 await scenario('manual Fast never reuses prior worker',()=>success({auto:false},3,0,false));
 for(const [name,opts] of [['wrong account before reload',{wrongBeforeReload:true}],['wrong account after reload',{wrongAfterReload:true}],['reset between verification and claim',{resetBeforeClaim:true}],['platform stop before claim',{platformBeforeClaim:true}]]){
   await scenario(name+' fails closed without DELETE or promotion',async()=>{const f=await fixture(load,opts),s=await f.run();check(s.deleteCount===0&&s.promotions===0&&s.proofCount===0,'unsafe destructive continuation');check(s.remaining.join(',')==='99','worker leak');});
 }
 await scenario('candidate persistence failure never schedules destructive worker',async()=>{const f=await fixture(load,{failCandidate:true}),s=await f.run();check(s.deleteCount===0&&s.promotions===0&&s.created===1&&s.remaining.join(',')==='99','candidate failure crossed destructive boundary');});
 await scenario('exact timeout retry uses fresh worker, not a second handover',async()=>{const f=await fixture(load,{outcome:'timeout',attempts4:2}),s=await f.run();check(s.deleteCount===2&&s.proofCount===1&&s.promotions===1&&s.created===3&&s.reloads===1,'wrong retry topology '+JSON.stringify([s.created,s.reloads,s.deleteCount,s.proofCount,s.promotions]));check(s.sent.filter(x=>x.type==='DELETE_OWN_AD_BY_ID').map(x=>x.id).join(',')!==s.phase3Tab+','+s.phase3Tab,'reused destructive worker twice');check(s.remaining.join(',')==='99','worker leak');});
 await scenario('unknown dispatch followed by continued presence never repeats DELETE',async()=>{const f=await fixture(load,{outcome:'bfcache',proofs:[false],attempts4:2}),s=await f.run();check(s.deleteCount===1&&s.proofCount===2&&s.promotions===0&&s.created===3&&s.reloads===1,'unsafe unknown outcome topology '+JSON.stringify([s.created,s.reloads,s.deleteCount,s.proofCount,s.promotions]));check(s.row.sourceDeleteVerificationPendingAt&&s.remaining.join(',')==='99','pending marker or cleanup lost');});
 await scenario('late navigation after reload falls back before dispatch',()=>success({lateNavigate:true},3,1,false));
 await scenario('late reassignment never closes or deletes through newly user-owned tab',async()=>{const f=await fixture(load,{lateOwnerChange:true}),s=await f.run();check(s.promotions===1&&s.deleteCount===1&&s.proofCount===1&&s.deleteTab!==s.phase3Tab&&s.reloads===1,'wrong late-owner fallback');check(s.remaining.includes(99)&&s.remaining.includes(s.phase3Tab)&&s.remaining.length===2,'user-owned tab closed');});
 for(const [name,opts] of [['candidate ID changed after reload',{candidateChangeAfterReload:true}],['source account changed after reload',{sourceChangeAfterReload:true}]])await scenario(name+' rejects before destructive dispatch',async()=>{const f=await fixture(load,opts),s=await f.run();check(s.deleteCount===0&&s.promotions===0,'changed durable record authorized DELETE');check(s.remaining.join(',')==='99','worker leak');});
 await scenario('reset during reload preserves reset tombstone and prevents DELETE',async()=>{const f=await fixture(load,{resetAfterReload:true}),s=await f.run();check(s.deleteCount===0&&s.promotions===0&&s.row.status==='cancelled'&&s.row.emergencyResetAt==='reset','reset tombstone overwritten or unsafe continuation');check(s.remaining.join(',')==='99','worker leak');});
 await scenario('platform stop during reload preserves stopped state and prevents DELETE',async()=>{const f=await fixture(load,{platformAfterReload:true}),s=await f.run();check(s.deleteCount===0&&s.promotions===0&&s.row.stage==='platform-access-restricted'&&s.row.platformSafetyStopAt==='stop','platform stop overwritten or unsafe continuation');check(s.remaining.join(',')==='99','worker leak');});
 await scenario('document changes before DELETE delivery: no final action, no replay, durable pending',async()=>{const f=await fixture(load,{documentChangeBeforeDelete:true,proofs:[false],attempts4:2}),s=await f.run();check(s.deleteCount===0&&s.sent.filter(x=>x.type==='DELETE_OWN_AD_BY_ID').length===1&&s.promotions===0&&s.row.sourceDeleteVerificationPendingAt,'document change repeated destructive IPC or lost pending');check(s.remaining.join(',')==='99','worker leak');});
 await scenario('concurrent Fast verification coalesces to one presence worker and handover',()=>success({concurrentFast:true},2,1,true));
 await scenario('concurrent Phase4 request permits only one destructive path',()=>success({auto:false,concurrentPhase4:true},3,0,false));
 await scenario('W7 explicit deleted proof on same independent worker promotes with no extra worker or DELETE',async()=>{const s=await success({exactStatus:{},outcome:'bfcache'},2,1,true);check(s.sent.some(x=>x.type==='EXTRACT_READONLY_METADATA'&&x.id===s.absenceTab),'detail evidence not obtained');});
 for(const [name,opts] of [['active',{exactStatus:{status:'active'}}],['unknown',{exactStatus:{status:'unknown'}}],['wrong ID',{exactStatus:{adId:'999'}}],['wrong account',{exactStatus:{profileName:'Other'}}],['wrong evidence',{exactStatus:{evidence:'url-only'}}],['redirect',{exactStatus:{},detailRedirect:true}]])await scenario('W7 detail '+name+' fails closed without replay',async()=>{const f=await fixture(load,{...opts,outcome:'bfcache',attempts4:2}),s=await f.run();check(s.deleteCount===1&&s.promotions===0&&s.row.sourceDeleteVerificationPendingAt&&s.remaining.join(',')==='99','unsafe or leaked detail proof');});
 await scenario('W8 normal roster reply still requires independent positive deleted detail proof',async()=>{const s=await success({},2,1,true);check(s.sent.some(x=>x.type==='EXTRACT_READONLY_METADATA'&&x.id===s.absenceTab),'roster alone authorized promotion');});
 await scenario('W8 matching-count roster proof cannot promote if exact detail redirects',async()=>{const f=await fixture(load,{detailRedirect:true,outcome:'bfcache',attempts4:2}),s=await f.run();check(s.deleteCount===1&&s.promotions===0&&s.row.sourceDeleteVerificationPendingAt&&s.remaining.join(',')==='99','roster-only promotion or uncertain replay');});
 return results;
}
module.exports=Object.assign(run,{fixture});
if(require.main===module)run(p=>require('node:fs').readFileSync(require('node:path').resolve(__dirname,'..',p),'utf8')).then(results=>{for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));if(results.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
