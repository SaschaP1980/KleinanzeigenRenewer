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
if(require.main===module)run(require('../src/background/services/diagnostics-service.js')).then(r=>{console.log(JSON.stringify(r));if(!r.pass)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
