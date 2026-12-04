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
if(require.main===module)run(require('../src/background/services/diagnostics-service.js')).then(r=>{console.log(JSON.stringify(r));if(!r.pass)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
