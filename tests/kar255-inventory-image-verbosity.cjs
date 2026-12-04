'use strict';
// Real diagnostic-store path for inventory capture, distinct from template upload.
async function run(API) {
  const eventsKey='diagnosticsV2',preferenceKey='diagnosticVerbosityV1';
  function check(v,m){if(!v)throw Error(m);}
  async function fixture(mode) {
    const data={ [preferenceKey]:mode };
    const storageLocal={get:async k=>({[k]:data[k]}),set:async p=>Object.assign(data,p)};
    const service=API.create({storageLocal,randomUUID:()=> 'capture-test',batchFlushMs:100000});
    if(service.verbosity)await service.verbosity();
    return {service,data};
  }
  const meta={module:'background',operation:'inventory-image',context:{adId:'ad-A'}};
  const saveMeta={module:'background',operation:'inventory-save',context:{adId:'ad-A'}};
  async function saveStart(s,id='inv-A'){await s.log('info','INVENTORY_SAVE_STARTED',{inventoryId:id,adId:'ad-A',imageCount:3},saveMeta);}
  async function image(s,i,{inventoryId='inv-A',size=100+i,total=3,level='info',extra={},start=true}={}){
    if(start)await s.log('info','INVENTORY_IMAGE_DOWNLOAD_STARTED',{inventoryId,image:i,total,imageId:'image-'+i},meta);
    await s.log(level,'INVENTORY_IMAGE_DOWNLOAD_SUCCEEDED',{inventoryId,image:i,total,mimeType:'image/jpeg',size,width:100,height:200,...extra},meta);
  }
  const a=await fixture('standard'),s=a.service;
  await saveStart(s);await image(s,1);await image(s,2);await image(s,3);
  await s.log('info','INVENTORY_SAVED',{inventoryId:'inv-A',imageSummary:{locallyStored:3},atomicCommit:true},{module:'background'});
  const first=await s.read(),summary=first.find(e=>e.event==='INVENTORY_IMAGE_DOWNLOAD_SUMMARY');
  if(!summary)return {pass:false,stored:first.length,represented:s.representedEventCount(first)};
  check(first.length===3&&s.representedEventCount(first)===8,'counts for successful save');
  check(summary.details.evidence==='download-only'&&summary.details.expected===3&&summary.details.started===3&&summary.details.succeeded===3&&summary.details.totalBytes===306,'summary evidence incorrect');
  // Same inventory ID, a distinct save boundary. An error and conflicting success must be retained.
  await saveStart(s);await image(s,1);await image(s,1,{start:false,size:999});
  await s.log('error','INVENTORY_IMAGE_DOWNLOAD_FAILED',{inventoryId:'inv-A',image:2,total:3,message:'failed'},meta);
  const second=await s.read(),summaries=second.filter(e=>e.event==='INVENTORY_IMAGE_DOWNLOAD_SUMMARY');
  check(summaries.length===2&&summaries[0].details.succeeded===3&&summaries[1].details.succeeded===1,'distinct capture runs merged');
  check(second.some(e=>e.event==='INVENTORY_IMAGE_DOWNLOAD_SUCCEEDED'&&e.details.size===999),'conflicting evidence discarded');
  check(second.some(e=>e.event==='INVENTORY_IMAGE_DOWNLOAD_FAILED'&&e.level==='error'),'failure discarded');
  // Uncorrelated observations, warnings and unexpected shape remain literal.
  await image(s,1,{inventoryId:'orphan'});
  await image(s,2,{level:'warning',start:false});
  await image(s,2,{extra:{anomaly:true},start:false});
  const third=await s.read();
  check(third.some(e=>e.event==='INVENTORY_IMAGE_DOWNLOAD_STARTED'&&e.details.inventoryId==='orphan'),'unbounded/uncorrelated event aggregated');
  check(third.some(e=>e.level==='warning'&&e.event==='INVENTORY_IMAGE_DOWNLOAD_SUCCEEDED'),'warning suppressed');
  check(third.some(e=>e.details.anomaly===true),'unexpected shape suppressed');
  const b=await fixture('extended');await saveStart(b.service);await image(b.service,1);await image(b.service,2);await image(b.service,3);
  const extended=await b.service.read();check(extended.length===7&&!extended.some(e=>e.event==='INVENTORY_IMAGE_DOWNLOAD_SUMMARY'),'Extended detail not preserved');
  // Regression: earlier generic coalescing must never absorb a warning into a later info row.
  await s.log('warning','PROFILE_RECOGNIZED',{profileId:'p',unprofiledCount:0});
  await s.log('info','PROFILE_RECOGNIZED',{profileId:'p',unprofiledCount:0});
  const rows=(await s.read()).filter(e=>e.event==='PROFILE_RECOGNIZED');
  check(rows.length===2&&rows.some(e=>e.level==='warning'),'existing aggregate swallowed warning');
  return {pass:true,standardStored:first.length,standardRepresented:s.representedEventCount(first),extendedStored:extended.length};
}
module.exports=run;
if(require.main===module)run(require('../src/background/services/diagnostics-service.js')).then(r=>{console.log(JSON.stringify(r));if(!r.pass)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
