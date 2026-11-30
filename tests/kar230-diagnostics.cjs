'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
require('../src/shared/runtime-deps.js');
const Controls=require('../src/app/diagnostics-controls-controller.js');
const Router=require('../src/background/background-message-router.js');
const Service=require('../src/background/services/diagnostics-service.js');
const Zip=require('../src/app/diagnostic-zip.js');
const fs=require('node:fs');
const tick=ms=>new Promise(r=>setTimeout(r,ms));
function element(){const listeners={}, attrs={};return {textContent:'',style:{},hidden:true,disabled:false,open:false,addEventListener(n,f){listeners[n]=f},fire(n){return listeners[n]?.()},setAttribute(n,v){attrs[n]=v},getAttribute(n){return attrs[n]},removeAttribute(n){delete attrs[n]}}}
function fixture(runtimeMessage, options={}){
 const elements=Object.fromEntries(['occupancy','occupancyFill','occupancyText','occupancyStatus','occupancyRetry','accordion','zipButton','resetButton','emergencyButton','status','resetBlockReason'].map(k=>[k,element()]));
 const requests=[], logs=[], downloads=[], urls=[], removed=[];
 const controller=Controls.create({elements,document:{createElement(){return {click(){downloads.push(this.download)},remove(){removed.push(true)}}},body:{append(){}}},DiagnosticZip:Zip,objectUrlApi:{createObjectURL(blob){urls.push(blob);return 'blob:test'},revokeObjectURL(){}},runtimeMessage:async msg=>{requests.push(msg.type);return runtimeMessage(msg)},logEvent:async(...a)=>{logs.push(a)},occupancyTimeoutMs:15,exportTimeoutMs:15,resetTimeoutMs:15,...options});
 return {elements,controller,requests,logs,downloads,urls,removed};
}
test('S10 occupancy returns configured retained count, cap, reset marker; no fabricated count on storage failure',async()=>{
 const state={};let fail=false;
 const service=Service.create({storageLocal:{get:async k=>{if(fail)throw Error('storage offline');return {[k]:state[k]}},set:async p=>Object.assign(state,p)},maxDiagnostics:3,batchFlushMs:100000,randomUUID:()=> 'fixture'});
 assert.deepEqual(await service.occupancy(),{current:0,maximum:3});
 for(const name of ['ONE','TWO','THREE','FOUR'])await service.log('info',name);
 assert.deepEqual(await service.occupancy(),{current:3,maximum:3});
 assert.equal(state.diagnosticsV2.length,3);
 await service.reset();assert.deepEqual(await service.occupancy(),{current:1,maximum:3});
 fail=true;const unavailable=Service.create({storageLocal:{get:async()=>{throw Error('storage offline')},set:async()=>{}},randomUUID:()=> 'fixture2'});await assert.rejects(unavailable.occupancy(),/storage offline/);
});
test('S10 truthful occupancy, safe explicit retry, stale responses cannot overwrite fresh storage count',async()=>{
 let response={current:0,maximum:2500};let deferred;
 const fx=fixture(async()=>response);
 await fx.controller.refreshOccupancy();assert.equal(fx.elements.occupancyText.textContent,'0 / 2.500 Einträge');
 response={current:-1,maximum:2500};await fx.controller.refreshOccupancy();assert.equal(fx.elements.occupancyText.textContent,'— / — Einträge');assert.equal(fx.elements.occupancyRetry.hidden,false);
 response={current:9,maximum:12};await fx.controller.refreshOccupancy();assert.equal(fx.elements.occupancyText.textContent,'9 / 12 Einträge');
 response=new Promise(r=>deferred=r);const pending=fx.controller.refreshOccupancy();await Promise.resolve();await Promise.resolve();
 fx.controller.onDiagnosticStorageChanged({diagnosticsV2:{newValue:[{},{}]}});deferred({current:9,maximum:12});await pending;
 assert.equal(fx.elements.occupancyText.textContent,'2 / 12 Einträge');assert.equal(fx.elements.occupancy.getAttribute('aria-busy'),'false');assert.equal(fx.logs.length,0);
 response=new Promise(()=>{});await fx.controller.refreshOccupancy();assert.equal(fx.elements.occupancyRetry.hidden,false);assert.match(fx.elements.occupancyStatus.textContent,/Zeitüberschreitung/);
});
test('S10 router occupancy keeps contract and platform safety, only read handler runs',async()=>{
 const seen=[];let allow=false;
 const router=Router.create({MessageContractRegistry:require('../src/shared/message-contract-registry.js'),assertPlatformAccessAllowedForRequest:async()=>{if(!allow)throw Error('denied')},handlers:{GET_DIAGNOSTIC_OCCUPANCY:async()=>{seen.push('read');return {current:0,maximum:2500}}}});
 await assert.rejects(router.dispatch({type:'GET_DIAGNOSTIC_OCCUPANCY'},{}),/denied/);assert.deepEqual(seen,[]);allow=true;assert.deepEqual(await router.dispatch({type:'GET_DIAGNOSTIC_OCCUPANCY'},{}),{current:0,maximum:2500});assert.deepEqual(seen,['read']);
});
test('S10 ZIP export success, malformed, timeout and download error are bounded and non-destructive',async()=>{
 for(const mode of ['timeout','invalid','delivery','success']){
  const fx=fixture(async()=>mode==='timeout'?new Promise(()=>{}):mode==='invalid'?{files:[{name:'summary.txt'}]}:{filename:'fixture.zip',files:[{name:'summary.txt',text:'fixture'}]},mode==='delivery'?{objectUrlApi:{createObjectURL(){throw Error('delivery')},revokeObjectURL(){}}}:{});
  fx.elements.zipButton.fire('click');await tick(60);
  assert.deepEqual(fx.requests,['GET_DIAGNOSTIC_EXPORT']);assert.equal(fx.elements.zipButton.disabled,false);
  assert.equal(fx.logs.filter(x=>x[0]==='USER_DIAGNOSTIC_ZIP_CLICK').length,1);
  if(mode==='success'){assert.deepEqual(fx.downloads,['fixture.zip']);const bytes=Buffer.from(await fx.urls[0].arrayBuffer());assert.equal(bytes.readUInt32LE(0),0x04034b50);assert.match(fx.elements.status.textContent,/ZIP erstellt/);}
  else{assert.equal(fx.downloads.length,0);assert.match(fx.elements.status.textContent,/fehlgeschlagen|nicht erstellt/);assert.doesNotMatch(fx.elements.status.textContent,/ZIP erstellt/);}
  if(mode==='timeout')assert.match(fx.elements.status.textContent,/Zeitüberschreitung/);
 }
});
test('S10 reset requires confirmed boundary, no replay after timeout or malformed response',async()=>{
 for(const mode of ['invalid','timeout','blocked','success']){
  const fx=fixture(async m=>{if(m.type==='GET_DIAGNOSTIC_OCCUPANCY')return {current:1,maximum:2500};if(mode==='timeout')return new Promise(()=>{});if(mode==='blocked')throw Object.assign(Error('busy'),{code:'KR_DIAGNOSTIC_RESET_BUSY'});return mode==='success'?{reset:true,diagnosticBoundaryId:'boundary'}:{reset:true};});
  await Promise.race([fx.controller.resetDiagnostics(),tick(100).then(()=>{throw Error('reset hung')})]);
  assert.equal(fx.requests.filter(x=>x==='RESET_DIAGNOSTICS').length,1);assert.equal(fx.elements.resetButton.disabled,false);assert.equal(fx.elements.zipButton.disabled,false);
  if(mode==='success'){assert.match(fx.elements.status.textContent,/^Diagnose zurückgesetzt/);assert.equal(fx.elements.occupancyText.textContent,'1 / 2.500 Einträge');}
  else {assert.doesNotMatch(fx.elements.status.textContent,/^Diagnose zurückgesetzt/);assert.match(fx.elements.status.textContent,/nicht bestätigt|nicht zurückgesetzt/);}
 }
});
test('S10 preserved historical emergency documentation and scripts are not runtime',()=>{
 const html=fs.readFileSync('src/app/app.html','utf8');const pack=fs.readFileSync('scripts/package.py','utf8');const doc=fs.readFileSync('docs/emergency_reset/README.md','utf8');
 assert.match(doc,/v1\.23\.48/);assert.match(doc,/v1\.25\.12/);assert.doesNotMatch(html+pack,/Kleinanzeigen-Manager-Recovery-v1\./);
});
