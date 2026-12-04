'use strict';
// Reject malformed retained aggregates without losing new diagnostic evidence.
async function run(API) {
  function check(v,m){if(!v)throw Error(m);}
  const key='diagnosticsV2', timestamp=new Date().toISOString();
  const base={timestamp,time:timestamp,sessionId:'integrity-fixture',diagnosticVerbosity:'standard',verbosityEpoch:1,level:'info',severity:'info',firstTimestamp:timestamp,lastTimestamp:timestamp,occurrences:1};
  async function fixture(rows) {
    const data={diagnosticVerbosityV1:'standard',[key]:rows};
    const service=API.create({storageLocal:{get:async k=>({[k]:data[k]}),set:async p=>Object.assign(data,p)},randomUUID:()=>base.sessionId,batchFlushMs:100000});
    await service.verbosity();return service;
  }
  const imageMeta={module:'template-filler',operation:'template-fill',context:{fillId:'f',operationId:'op-f'}};
  const image=await fixture([null]);
  await image.log('info','TEMPLATE_IMAGE_PROGRESS',{image:1,total:2,phase:'uploading',detail:''},imageMeta);
  await image.flush();
  check((await image.read()).some(e=>e?.event==='TEMPLATE_IMAGE_PROGRESS_SUMMARY'),'new image observation lost');
  const saveMeta={module:'background',operation:'inventory-save',context:{adId:'a'}};
  const imageDownloadMeta={module:'background',operation:'inventory-image',context:{adId:'a'}};
  const malformedInventory={...base,...imageDownloadMeta,event:'INVENTORY_IMAGE_DOWNLOAD_SUMMARY',details:{inventoryId:'i',expected:2,startedImages:[null],downloads:[null]}};
  const save={...base,...saveMeta,event:'INVENTORY_SAVE_STARTED',details:{inventoryId:'i',adId:'a',imageCount:2}};
  const inventory=await fixture([save,malformedInventory,null]);
  await inventory.log('info','INVENTORY_IMAGE_DOWNLOAD_STARTED',{inventoryId:'i',image:1,total:2,imageId:'j'},imageDownloadMeta);
  await inventory.flush();
  const inv=await inventory.read();
  check(inv.filter(e=>e?.event==='INVENTORY_IMAGE_DOWNLOAD_SUMMARY').length===2,'malformed inventory summary overwritten or new observation lost');
  check(inv.some(e=>e?.details?.startedImages?.[0]?.image===1),'new inventory observation missing');
  const context={tabId:7}, meta={module:'background',operation:'content-bootstrap',context};
  const details={tabId:7,path:'/m-meine-anzeigen.html',status:'complete',discarded:false,windowId:1,bootstrapped:false,durationMs:3,modules:{images:true,form:true,templateFill:true,inventoryRun:true}};
  const malformedConnection={...base,...meta,event:'CONTENT_CONNECTION_READY_SUMMARY',details:{...details,timingSamples:[null]}};
  const connection=await fixture([malformedConnection,null]);
  await connection.log('info','CONTENT_CONNECTION_READY',details,meta);await connection.flush();
  const con=await connection.read();
  check(con.filter(e=>e?.event==='CONTENT_CONNECTION_READY_SUMMARY').length===2,'malformed connection summary overwritten or new observation lost');
  check(con.some(e=>e?.details?.timingSamples?.[0]?.durationMs===3),'new connection sample missing');
  return {pass:true,checks:3};
}
module.exports=run;
if(require.main===module)run(require('../src/background/services/diagnostics-service.js')).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e);process.exitCode=1;});
