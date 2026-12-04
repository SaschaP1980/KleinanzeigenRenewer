'use strict';
// Exact app diagnostic port function, exercised with a mocked runtime transport.
async function run(source, API) {
  function check(v,m){if(!v)throw Error(m);}
  const start=source.indexOf('function logAppEvent(event, details = {}, severity =');
  const end=source.indexOf('function transientTabMessageError(',start);
  check(start>=0&&end>start,'app diagnostic port anchor missing');
  const sent=[];
  const ctl=API.create({document:{getElementById(){return null;}}}),runtimeMessage=async m=>{sent.push(m);return {logged:true};};
  const mode=value=>ctl.onDiagnosticStorageChanged({diagnosticVerbosityV1:{newValue:value}});
  mode('standard');
  const port=new Function('diagnosticsControlsController','runtimeMessage',source.slice(start,end)+';return logAppEvent;')(ctl,runtimeMessage);
  const routine=[
    ['USER_MESSAGE_HISTORY_OPENED',{count:4}],
    ['USER_INVENTORY_SEARCH_CHANGED',{queryLength:3}],
    ['USER_INVENTORY_SORT_CHANGED',{sortKey:'title',direction:'asc'}],
    ['USER_INVENTORY_SORT_DIRECTION_CHANGED',{sortKey:'title',direction:'desc'}],
    ['USER_TRASH_SORT_DIRECTION_CHANGED',{sortKey:'expiresAt',direction:'asc'}],
    ['USER_ARTICLE_DETAILS_OPENED',{inventoryId:'i',adId:'a'}],
    ['USER_ARTICLE_DETAILS_CLOSED',{inventoryId:'i',adId:'a'}],
    ['USER_TRASH_DETAILS_OPENED',{inventoryId:'i',adId:'a'}],
    ['USER_TRASH_DETAILS_CLOSED',{inventoryId:'i',adId:'a'}]
  ];
  for(const [name,details] of routine)await port(name,details);
  if(sent.length)return {pass:false,routineRows:sent.length};
  // Real user-operation and configuration events remain; unknown shape and
  // warning/error never become detail-only.
  await port('USER_VIEW_TRASH',{count:2});await port('USER_GLOBAL_LIST_VIEW_CHANGED',{mode:'compact',currentView:'trash'});
  await port('USER_DELETE_INVENTORY_CLICK',{inventoryId:'i',adId:'a'});
  await port('USER_INVENTORY_SEARCH_CHANGED',{queryLength:3,unexpected:'context'});
  await port('USER_ARTICLE_DETAILS_OPENED',{inventoryId:'i',adId:''});
  await port('USER_INVENTORY_SEARCH_CHANGED',{queryLength:3},'warning');
  await port('USER_INVENTORY_SEARCH_CHANGED',{queryLength:3},'error');
  check(sent.length===7,'Standard lost necessary or anomalous event');
  mode('extended');for(const [name,details] of routine)await port(name,details);
  check(sent.length===16,'Extended missing routine events');
  mode('unknown');await port(...routine[0]);check(sent.length===17,'unknown mode lost detail');
  return {pass:true,routineRows:0,retainedStandard:7,extendedRows:9,unknownRows:1};
}
module.exports=run;

// Scoped retention characterization: actual producer/transport/store code, synthetic local dependencies.
function assertCatalog(policy) {
  const events=['USER_DIAGNOSTIC_ZIP_CLICK','USER_DIAGNOSTIC_ZIP_SUCCEEDED','USER_DIAGNOSTIC_ZIP_FAILED','USER_DIAGNOSTIC_RESET_SUCCEEDED','USER_DIAGNOSTIC_RESET_FAILED','USER_ACTIVE_WORKFLOWS_RESET_SUCCEEDED','USER_ACTIVE_WORKFLOWS_RESET_FAILED','USER_RENEWAL_MODE_CHANGED','USER_RENEWAL_PHASE_ATTEMPTS_CHANGED'];
  for(const event of events){
    const file=event.startsWith('USER_RENEWAL_')?'src/app/renewal-settings-controller.js':'src/app/diagnostics-controls-controller.js';
    const rows=policy.eventDecisions.filter(d=>d.file===file&&d.event===event);
    if(rows.length!==1||rows[0].classification!=='standard'||rows[0].reviewStatus!=='reviewed'||rows[0].witness!=='tests/kar255-view-verbosity.cjs')throw Error('Missing reviewed literal retention decision: '+event);
  }
}

async function runRetention(sources) {
  const check=(v,m)=>{if(!v)throw Error(m)};
  const equal=(a,b,m)=>check(JSON.stringify(a)===JSON.stringify(b),m+': '+JSON.stringify(a));
  const timer=()=>1,clear=()=>{};
  function load(source){const module={exports:{}};new Function('module','exports','setTimeout','clearTimeout',source)(module,module.exports,timer,clear);return module.exports;}
  function extract(source,start,end){const a=source.indexOf(start),b=source.indexOf(end,a);check(a>=0&&b>a,'missing source anchor '+start);return source.slice(a,b);}
  const Controls=load(sources.controls),Service=load(sources.store),Settings=load(sources.settings),Policy=load(sources.policy);
  const portSrc=extract(sources.app,'function logAppEvent(event, details = {}, severity =','function transientTabMessageError(');
  const clientSrc=extract(sources.bg,'async function logClientDiagnostic(message, sender)','async function diagnosticResetBlocker()');
  const settingsSrc=extract(sources.bg,'async function getRenewalConfiguration()','let managedTabWorkerService = null;');
  function element(){const handlers={};return{disabled:false,hidden:false,textContent:'',style:{},handlers,addEventListener(n,f){handlers[n]=f},setAttribute(){},removeAttribute(){}};}
  async function settle(){for(let i=0;i<100;i++)await Promise.resolve();}
  const expected={
    'zip-success-repeat':['USER_DIAGNOSTIC_ZIP_CLICK','USER_DIAGNOSTIC_ZIP_SUCCEEDED','USER_DIAGNOSTIC_ZIP_CLICK','USER_DIAGNOSTIC_ZIP_SUCCEEDED'],
    'zip-invalid':['USER_DIAGNOSTIC_ZIP_CLICK','USER_DIAGNOSTIC_ZIP_FAILED'],
    'reset-confirmed':['DIAGNOSTIC_SESSION_RESET','USER_DIAGNOSTIC_RESET_SUCCEEDED'],
    'reset-unconfirmed':['USER_DIAGNOSTIC_RESET_FAILED'],
    'emergency-success':['USER_ACTIVE_WORKFLOWS_RESET_SUCCEEDED'],
    'emergency-failure':['USER_ACTIVE_WORKFLOWS_RESET_FAILED'],
    'settings':['RENEWAL_MODE_CHANGED','USER_RENEWAL_MODE_CHANGED','RENEWAL_MODE_CHANGED','USER_RENEWAL_MODE_CHANGED','RENEWAL_PHASE_ATTEMPTS_CHANGED','USER_RENEWAL_PHASE_ATTEMPTS_CHANGED']
  };
  const results=[];
  for(const mode of ['standard','extended','unknown']){
    for(const scenario of Object.keys(expected)){
      const key='diagnosticVerbosityV1',state={[key]:mode},transport=[],ops=[],downloads=[];
      const storageLocal={get:async k=>Object.fromEntries((Array.isArray(k)?k:[k]).map(n=>[n,state[n]])),set:async p=>{Object.assign(state,p)}};
      let id=0;const store=Service.create({storageLocal,randomUUID:()=>`fixture-${++id}`});await store.verbosity();
      const log=(...a)=>store.log(...a);
      const client=new Function('resolveClientDiagnosticCorrelation','logDiagnostic',clientSrc+';return logClientDiagnostic;')(async()=>({}),log);
      const config=new Function('chrome','RENEWAL_MODE_KEY','RENEWAL_FAST_MODE_ACK_KEY','RENEWAL_PHASE_ATTEMPTS_KEY','RENEWAL_MODE_FAST','normalizeRenewalMode','normalizeRenewalPhaseAttempts','logDiagnostic',settingsSrc+';return {setRenewalMode,setRenewalPhaseAttempts,getRenewalConfiguration};')({storage:{local:storageLocal}},'fixtureMode','fixtureAck','fixtureAttempts',Policy.RENEWAL_MODE_FAST,Policy.normalizeRenewalMode,Policy.normalizeRenewalPhaseAttempts,log);
      let controller;
      const runtimeMessage=async m=>{
        if(m.type==='LOG_DIAGNOSTIC_EVENT'){transport.push(m);return client(m,{})}
        ops.push(m.type);
        if(m.type==='GET_DIAGNOSTIC_EXPORT')return scenario==='zip-invalid'?{files:[{name:'summary.txt'}]}:{filename:'fixture.zip',files:[{name:'summary.txt',text:'fixture'}]};
        if(m.type==='RESET_DIAGNOSTICS')return scenario==='reset-confirmed'?store.reset():{reset:true};
        if(m.type==='GET_DIAGNOSTIC_OCCUPANCY')return store.occupancy();
        if(m.type==='RESET_ACTIVE_WORKFLOWS'){if(scenario==='emergency-failure')throw Error('fixture blocked');return {affected:2};}
        if(m.type==='SET_RENEWAL_MODE')return config.setRenewalMode(m);
        if(m.type==='SET_RENEWAL_PHASE_ATTEMPTS')return config.setRenewalPhaseAttempts(m);
        throw Error('unexpected '+m.type);
      };
      const elements=Object.fromEntries(['zipButton','resetButton','emergencyButton','status','occupancy','occupancyText','occupancyFill','occupancyStatus','occupancyRetry'].map(k=>[k,element()]));
      const port=(...a)=>new Function('diagnosticsControlsController','runtimeMessage',portSrc+';return logAppEvent;')(controller,runtimeMessage)(...a);
      controller=Controls.create({elements,document:{getElementById(){return null},createElement(){return {click(){downloads.push(this.download)},remove(){}}},body:{append(){}}},DiagnosticZip:{createZip:async()=>({size:42})},objectUrlApi:{createObjectURL(){return 'blob:mock'},revokeObjectURL(){}},runtimeMessage,logEvent:port});
      controller.onDiagnosticStorageChanged({[key]:{newValue:mode}});
      if(scenario.startsWith('zip')){
        elements.zipButton.handlers.click();await settle();
        if(scenario.endsWith('repeat')){elements.zipButton.handlers.click();await settle();}
        equal(downloads.length,scenario==='zip-invalid'?0:2,'download initiation');
      }else if(scenario.startsWith('reset')){
        await controller.resetDiagnostics();
        equal(ops.filter(x=>x==='RESET_DIAGNOSTICS').length,1,'reset must not replay');
      }else if(scenario.startsWith('emergency')){
        elements.emergencyButton.handlers.click();await settle();equal(ops.length,0,'emergency confirmation');
        elements.emergencyButton.handlers.click();await settle();equal(ops,['RESET_ACTIVE_WORKFLOWS'],'confirmed emergency operation');
      }else{
        const e={safeButton:element(),fastButton:element(),retryRange:element(),retryValue:element()};
        let confirm=false;const errors=[];
        const ctl=Settings.create({elements:e,runtimeMessage,logEvent:port,confirmAction:async()=>confirm,onError:(...a)=>errors.push(a)});
        e.fastButton.handlers.click();await settle();equal(ops,[],'declined confirmation must not write');equal(transport,[],'declined confirmation must not log change');
        confirm=true;e.fastButton.handlers.click();await settle();check(ctl.current().renewalMode==='fast'&&ctl.current().fastModeAcknowledged,'fast setting readback');
        e.fastButton.handlers.click();await settle();e.safeButton.handlers.click();await settle();
        e.retryRange.value='99';e.retryRange.handlers.change();await settle();e.retryRange.handlers.change();await settle();
        equal(ops,['SET_RENEWAL_MODE','SET_RENEWAL_MODE','SET_RENEWAL_PHASE_ATTEMPTS'],'setting requests and no-ops');
        equal(ctl.current(),{renewalMode:'safe',fastModeAcknowledged:true,maxPhaseAttempts:5},'final returned configuration');
        equal(errors,[],'unexpected setting error');
      }
      await settle();await store.flush();const rows=await store.read();
      equal(rows.map(r=>r.event),expected[scenario],mode+' '+scenario+' retained events');
      check(rows.every(r=>(r.occurrences||1)===1&&r.diagnosticVerbosity===mode&&r.severity===(r.event.endsWith('_FAILED')?'error':'info')),mode+' '+scenario+' literal severity/mode');
      equal(store.representedEventCount(rows),rows.length,mode+' '+scenario+' represented count');
      if(scenario==='settings'){
        equal(rows.map(r=>r.details),[{renewalMode:'fast',fastModeAcknowledged:true},{renewalMode:'fast',fastModeAcknowledged:true},{renewalMode:'safe',fastModeAcknowledged:true},{renewalMode:'safe',fastModeAcknowledged:true},{maxPhaseAttempts:5},{maxPhaseAttempts:5}],'paired configuration evidence');
      }
      results.push({mode,scenario,stored:rows.length,represented:store.representedEventCount(rows)});
    }
  }
  return {pass:true,checks:results.length,results};
}
module.exports.runRetention=runRetention;
module.exports.assertCatalog=assertCatalog;
if(require.main===module)(async()=>{
  const fs=require('node:fs'),path=require('node:path');
  const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
  const sources=Object.fromEntries(Object.entries({"app":"src/app/app.js","bg":"src/background/background.js","controls":"src/app/diagnostics-controls-controller.js","store":"src/background/services/diagnostics-service.js","settings":"src/app/renewal-settings-controller.js","policy":"src/shared/renewal-policy.js"}).map(([k,p])=>[k,read(p)]));
  const original=await run(sources.app,require('../src/app/diagnostics-controls-controller.js'));
  console.log(JSON.stringify(original));if(!original.pass)throw Error('view verbosity regression');
  assertCatalog(JSON.parse(read('docs/maintenance/kar255-audit/review-decisions.json')));
  const result=await runRetention(sources);
  console.log('PASS KAR-255 reviewed diagnostic-control and renewal-configuration retention '+result.checks+'/21');
  console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
