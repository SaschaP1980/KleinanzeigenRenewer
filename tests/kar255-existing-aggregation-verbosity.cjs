'use strict';
// Preserve context and changed payloads in the two historical repeat aggregates.
async function run(API) {
  function check(v,m){if(!v)throw Error(m);}
  async function fixture(mode) {
    const data={diagnosticVerbosityV1:mode};
    const service=API.create({storageLocal:{get:async k=>({[k]:data[k]}),set:async p=>Object.assign(data,p)},randomUUID:()=> 'legacy-aggregate-fixture',batchFlushMs:100000});
    await service.verbosity();
    return service;
  }
  const name='PROFILE_RECOGNIZED',details={profileId:'p',nameLength:4,unprofiledCount:0};
  const meta=tabId=>({module:'background',operation:'profile-recognition',context:{profileId:'p',tabId}});
  const standard=await fixture('standard');
  await standard.log('info',name,details,meta(7));
  await standard.log('info',name,details,meta(7));
  let rows=await standard.read();
  check(rows.length===1&&rows[0].occurrences===2,'known identical Standard repeat not compacted');
  await standard.log('info',name,details,meta(8));
  await standard.log('info',name,{...details,nameLength:6},meta(7));
  rows=await standard.read();
  if(rows.length!==3)return {pass:false,stored:rows.length,represented:standard.representedEventCount(rows)};
  check(rows.some(r=>r.context.tabId===8)&&rows.some(r=>r.details.nameLength===6),'context or changed payload lost');
  await standard.log('warning',name,details,meta(7));
  await standard.log('info',name,details,meta(7));
  check((await standard.read()).some(r=>r.level==='warning'),'warning lost');
  for(const mode of ['extended','invalid']){
    const s=await fixture(mode);await s.log('info',name,details,meta(7));await s.log('info',name,details,meta(7));
    check((await s.read()).length===2,mode+' lost individual records');
  }
  const refresh=await fixture('standard'),refreshMeta={module:'app',operation:'user-action',context:{runId:'r'}},refreshDetails={reason:'saved',visibleCount:1,progressOnly:false,kinds:['inventory']};
  await refresh.log('info','INVENTORY_LIVE_REFRESH_APPLIED',refreshDetails,refreshMeta);
  await refresh.log('info','INVENTORY_LIVE_REFRESH_APPLIED',refreshDetails,refreshMeta);
  await refresh.log('info','INVENTORY_LIVE_REFRESH_APPLIED',{...refreshDetails,visibleCount:2},refreshMeta);
  const observed=await refresh.read();
  check(observed.length===2&&refresh.representedEventCount(observed)===3,'changed refresh evidence lost');
  return {pass:true,standardStored:rows.length,standardRepresented:4,refreshStored:observed.length};
}
module.exports=run;

// Account probe and admission producer-to-retention characterization with local fixture dependencies.
function assertAccountCatalog(policy){
 const groups={
 'src/background/controllers/account-session-controller.js':['ACCOUNT_BOUND_ACTION_ALLOWED'],
 'src/background/services/account-probe-service.js':['ACCOUNT_PROBE_NAVIGATION_REQUESTED','LIVE_ACCOUNT_NOT_CONFIRMED','LIVE_ACCOUNT_CONFIRMED','ACCOUNT_PROBE_ATTEMPT_UNAVAILABLE','LIVE_ACCOUNT_PROBE_TRANSIENT_UNAVAILABLE']
 };
 for(const [file,events] of Object.entries(groups))for(const event of events){
  const ds=policy.eventDecisions.filter(d=>d.file===file&&d.event===event);
  if(ds.length!==1||ds[0].classification!=='standard'||ds[0].reviewStatus!=='reviewed'||ds[0].witness!=='tests/kar255-existing-aggregation-verbosity.cjs')throw Error('Missing reviewed literal retention decision: '+event);
 }
}

async function runAccountRetention(src){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const equal=(a,b,m)=>check(JSON.stringify(a)===JSON.stringify(b),m+': '+JSON.stringify(a));
 function load(source,name){const module={exports:{}},registered={};new Function('module','exports','globalThis','setTimeout','clearTimeout',source)(module,module.exports,{KRDeps:{register(k,v){registered[k]=v}}},()=>1,()=>{});return registered[name]||module.exports}
 function slice(a,b){const x=src.bg.indexOf(a),y=src.bg.indexOf(b,x);check(x>=0&&y>x,'background anchor missing '+a);return src.bg.slice(x,y)}
 const Store=load(src.store,'KRDiagnosticsService'),Session=load(src.session,'KRAccountSessionController'),Probe=load(src.probe,'KRAccountProbeService');
 const fieldMatch=src.bg.match(/const CORRELATION_CONTEXT_FIELDS\s*=\s*(?:Object\.freeze\()?\s*(\[[\s\S]*?\])\s*\)?;/);
 check(fieldMatch,'correlation field list missing');
 const fields=new Function('return '+fieldMatch[1])();
 const correlationContext=new Function('CORRELATION_CONTEXT_FIELDS',slice('function correlationContext(...sources)','function sessionCorrelationContext(')+';return correlationContext')(fields);
 const binding=slice('AccountSessionController.create({','return accountSessionController;');
 check(/\bAccountProbeService\b/.test(binding)&&/\blogDiagnostic\b/.test(binding),'account wiring changed');
 const constants=Object.fromEntries(['ACCOUNT_PROBE_MAX_ATTEMPTS','ACCOUNT_PROBE_RETRY_DELAY_MS','ACCOUNT_PROBE_NAVIGATION_TIMEOUT_MS'].map(k=>{const m=src.bg.match(new RegExp('const '+k+' = (\\d+);'));check(m,'missing '+k);return [k,Number(m[1])]}));
 equal(Object.values(constants),[2,250,12000],'existing retry contract');
 const N='ACCOUNT_PROBE_NAVIGATION_REQUESTED',C='LIVE_ACCOUNT_CONFIRMED',U='LIVE_ACCOUNT_NOT_CONFIRMED',A='ACCOUNT_PROBE_ATTEMPT_UNAVAILABLE',T='LIVE_ACCOUNT_PROBE_TRANSIENT_UNAVAILABLE',B='ACCOUNT_BOUND_ACTION_ALLOWED';
 const cases=[
 {name:'confirmed',names:[N,C],reason:'confirmed',attempts:1},
 {name:'page-fallback',statusFails:true,names:[N,C],reason:'confirmed',attempts:1},
 {name:'logged-out',loggedOut:true,names:[N,U],reason:'not-logged-in',attempts:1},
 {name:'name-missing',missingName:true,names:[N,U],reason:'profile-name-missing',attempts:1},
 {name:'login-redirect',nav:['redirect'],names:[N,U],reason:'login-redirect',attempts:1},
 {name:'timeout-recovered',nav:['timeout','ok'],names:[N,A,N,C],reason:'confirmed',attempts:2},
 {name:'timeout-exhausted',nav:['timeout','timeout'],names:[N,A,N,A,T],reason:'navigation-timeout',attempts:2,transient:true},
 {name:'foreign-navigation',nav:['foreign','foreign'],names:[N,A,N,A,T],reason:'unexpected-document',attempts:2,transient:true},
 {name:'worker-create-failed',createFails:true,names:[A,A,T],reason:'probe-unavailable',attempts:2},
 {name:'profile-resolution-failed',profileFails:true,names:[N,A,N,A,T],reason:'probe-unavailable',attempts:2},
 {name:'platform-restricted',nav:['restricted'],names:[N],error:'KR_PLATFORM_ACCESS_RESTRICTED',attempts:1},
 {name:'binding-allowed',gate:true,names:[N,C,B],attempts:1},
 {name:'binding-allowed-repeat',gate:true,repeat:true,names:[N,C,B,N,C,B],attempts:2},
 {name:'binding-no-selection',gate:true,selected:'',names:[],error:'konkretes Inventarprofil',attempts:0},
 {name:'binding-unassigned',gate:true,selected:'__unassigned__',names:[],error:'konkretes Inventarprofil',attempts:0},
 {name:'binding-profile-missing',gate:true,noProfile:true,names:[],error:'nicht gefunden',attempts:0},
 {name:'binding-expected-id-mismatch',gate:true,expectedId:'other',names:[],error:'aktuell ausgewählten Inventarprofil',attempts:0},
 {name:'binding-expected-name-mismatch',gate:true,expectedName:'Other',names:[],error:'aktuell ausgewählten Inventarprofil',attempts:0},
 {name:'binding-live-mismatch',gate:true,liveId:'other',names:[N,C],error:'stimmt nicht',attempts:1},
 {name:'binding-unconfirmed',gate:true,loggedOut:true,names:[N,U],error:'nicht eindeutig erkannt',attempts:1},
 {name:'binding-transient',gate:true,nav:['timeout','timeout'],names:[N,A,N,A,T],error:'nicht eindeutig erkannt',attempts:2}
 ];
 const results=[];
 for(const mode of ['standard','extended','unknown'])for(const c of cases){
  const data={diagnosticVerbosityV1:mode},opened=[],closed=[],updates=[],waits=[],bridges=[],messages=[],delays=[],profileCalls=[],sessionState={};
  let attempts=0,op=0;
  const store=Store.create({storageLocal:{get:async k=>({[k]:data[k]}),set:async p=>{Object.assign(data,p)}},randomUUID:()=> 'account-fixture',correlationContext,batchFlushMs:100000});
  await store.verbosity();
  const url='https://www.kleinanzeigen.de/m-meine-anzeigen.html';
  const ctl=Session.create({AccountProbeService:Probe,storageSession:{set:async p=>{Object.assign(sessionState,p)}},accountGateDiagnosticStateKey:'gate',maxAttempts:constants.ACCOUNT_PROBE_MAX_ATTEMPTS,retryDelayMs:constants.ACCOUNT_PROBE_RETRY_DELAY_MS,navigationTimeoutMs:constants.ACCOUNT_PROBE_NAVIGATION_TIMEOUT_MS,myAdsProjectsUrl:url,platformAccessRestrictionErrorCode:'KR_PLATFORM_ACCESS_RESTRICTED',randomUUID:()=> 'op-'+(++op),normalBrowserWindowId:async()=>1,
   createManagedWorkerTab:async(opts,role,owner)=>{attempts++;equal([opts.url,opts.active,role,owner.ownerType,owner.ownerId,owner.operationId],['about:blank',false,'account-probe','account-probe','op-'+op,'op-'+op],'probe worker ownership');if(c.createFails)throw Error('worker fixture failure');const id=70+attempts;opened.push(id);return{id}},
   closeManagedWorkerTab:async id=>closed.push(id),
   updateAutomationTab:async(id,opts)=>{equal(opts.url,url,'probe target URL');updates.push(id)},
   waitForExpectedTabComplete:async(id,target,opts)=>{equal([target,opts.timeoutMs,opts.purpose,opts.context.operationId],[url,12000,'account-probe','op-'+op],'target-bound navigation');waits.push(id);const state=c.nav?.[attempts-1];if(state==='timeout')throw Object.assign(Error('navigation fixture timeout'),{code:'KR_TAB_NAVIGATION_TIMEOUT'});if(state==='foreign')throw Object.assign(Error('foreign fixture'),{navigationReason:'unexpected-document',currentUrl:'https://example.invalid/'});if(state==='redirect')throw Object.assign(Error('login redirect'),{navigationReason:'kleinanzeigen-redirect',currentUrl:'https://www.kleinanzeigen.de/m-einloggen.html'});if(state==='restricted')throw Object.assign(Error('platform restriction'),{code:'KR_PLATFORM_ACCESS_RESTRICTED'});},
   ensureContentConnection:async({tabId})=>bridges.push(tabId),
   sendTabRequestWithBootstrap:async(id,msg)=>{messages.push([id,msg.type]);if(msg.type==='MY_ADS_STATUS'&&c.statusFails)throw Error('status fixture failure');return msg.type==='PAGE_STATUS'?{auth:{loggedIn:!c.loggedOut},pageType:'my-ads',profileName:c.missingName?'':'Fixture'}:{profileName:c.missingName?'':'Fixture'}},
   normalizeProfileName:v=>String(v||'').trim(),ensureProfile:async name=>{profileCalls.push(name);if(c.profileFails)throw Error('profile fixture failure');return{profileId:c.liveId||'p',displayName:'Fixture'}},logDiagnostic:(...a)=>store.log(...a),delay:async ms=>delays.push(ms),
   getProfileState:async()=>({selectedProfileId:c.selected===undefined?'p':c.selected,profiles:c.noProfile?[]:[{profileId:'p',displayName:'Fixture'}]}),unassignedProfileId:'__unassigned__'});
  const action=()=>c.gate?ctl.assertSelectedProfileMatchesLiveAccount({expectedProfileId:c.expectedId===undefined?'p':c.expectedId,expectedProfileName:c.expectedName===undefined?'fixture':c.expectedName,purpose:'fixture-mutation'}):ctl.probeLiveKleinanzeigenAccount();
  let outcome,error;try{outcome=await action();if(c.repeat)outcome=await action()}catch(e){error=e}
  if(c.error)check(error&&(error.code===c.error||String(error.message).includes(c.error)),'expected rejection '+c.name+' got '+String(error?.message));else{
   check(!error,'unexpected rejection '+c.name+': '+String(error?.message));
   if(c.gate)equal(outcome.profileId,'p','bound identity');
   else{equal([outcome.reason,outcome.transient,outcome.confirmed],[c.reason,Boolean(c.transient||c.createFails||c.profileFails),c.reason==='confirmed'],'probe outcome '+c.name)}
  }
  equal(attempts,c.attempts,'attempt count '+c.name);
  equal(closed,opened,'owned worker cleanup '+c.name);
  equal(updates,opened,'navigation request count');
  equal(waits,opened,'navigation wait count');
  equal(delays,c.attempts===2&&!c.repeat?[250]:[],'bounded backoff');
  await store.flush();const rows=await store.read();
  equal(rows.map(x=>x.event),c.names,mode+' '+c.name+' event sequence');
  equal(store.representedEventCount(rows),rows.length,'represented count');
  check(rows.every(x=>x.diagnosticVerbosity===mode&&(x.occurrences||1)===1),'literal/mode');
  for(const row of rows){
   const d=row.details;
   if(row.event===B){equal([row.severity,row.operation,d.purpose,d.profileId,row.context.profileId],['info','account-binding','fixture-mutation','p','p'],'binding acknowledgement');continue;}
   equal(row.operation,'account-probe','operation');
   check(/^op-\d+$/.test(d.operationId)&&row.context.operationId===d.operationId,'operation identity');
   equal(row.severity,row.event===A&&d.attempt===2?'warning':'info','severity by attempt');
   if(row.event===N){equal([d.maxAttempts,d.targetPath],[2,'/m-meine-anzeigen.html'],'navigation intent');check(Number.isFinite(Date.parse(d.navigationStartedAt))&&d.workerTabId===row.context.workerTabId,'navigation timing/worker');}
   if(row.event===C){equal([d.profileId,d.profileNameLength,row.context.profileId],[c.liveId||'p',7,c.liveId||'p'],'confirmed profile evidence');check(!Object.hasOwn(d,'profileName'),'profile name absent');}
   if(row.event===U)check(['not-logged-in','profile-name-missing','login-redirect'].includes(d.reason),'definitive unconfirmed reason');
   if(row.event===A)check(d.attempt>=1&&d.attempt<=2&&d.maxAttempts===2&&typeof d.message==='string','attempt failure evidence');
   if(row.event===T)equal(d.attempts,2,'terminal transient attempts');
  }
  if(c.repeat)equal(rows.filter(r=>r.event===C).map(r=>r.details.operationId),['op-1','op-2'],'repeat confirmation separate operations');
  results.push({mode,scenario:c.name,stored:rows.length});
 }
 return {pass:true,checks:results.length,results};
}
module.exports.runAccountRetention=runAccountRetention;
module.exports.assertAccountCatalog=assertAccountCatalog;
if(require.main===module)(async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
 const sources=Object.fromEntries(Object.entries({"store":"src/background/services/diagnostics-service.js","session":"src/background/controllers/account-session-controller.js","probe":"src/background/services/account-probe-service.js","bg":"src/background/background.js"}).map(([k,p])=>[k,read(p)]));
 const original=await run(require('../src/background/services/diagnostics-service.js'));console.log(JSON.stringify(original));if(!original.pass)throw Error('existing aggregation regression');
 assertAccountCatalog(JSON.parse(read('docs/maintenance/kar255-audit/review-decisions.json')));
 const result=await runAccountRetention(sources);if(!result.pass||result.checks!==63)throw Error('account retention witness incomplete');
 console.log('PASS KAR-255 account probe and binding retention '+result.checks+'/63');console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
