'use strict';
async function run(API) {
  function assert(value, message) { if (!value) throw Error(message); }
  function node() {
    return { disabled:true, hidden:false, textContent:'', handlers:{}, attrs:{'aria-pressed':'false'},
      addEventListener(name,fn){this.handlers[name]=fn;}, setAttribute(k,v){this.attrs[k]=String(v);}, removeAttribute(k){delete this.attrs[k];} };
  }
  const KEY='diagnosticVerbosityV1';
  async function fixture(initial={}, controls={}) {
    const standard=node(),extended=node(),status=node(),retry=node(),values={...initial};
    let rejectWrite=false, rejectRead=false, writeCount=0, deferred=null;
    const controller=API.create({
      elements:{verbosityStandard:standard,verbosityExtended:extended,verbosityStatus:status,verbosityRetry:retry},
      document:{getElementById(){return null;}},
      storageLocal:{
        async get(){if(rejectRead)throw Error('offline');return {...values};},
        async set(p){writeCount++;if(deferred)await deferred.promise;if(rejectWrite)throw Error('offline');Object.assign(values,p);}
      }
    });
    for(let i=0;i<20;i++)await Promise.resolve();
    return {standard,extended,status,retry,values,controller,writes:()=>writeCount,failWrite:v=>rejectWrite=v,failRead:v=>rejectRead=v,
      pauseWrite(){let release;deferred={promise:new Promise(resolve=>{release=resolve;})};return ()=>{release();deferred=null;};}};
  }
  function selected(f, mode) {
    return f.standard.attrs['aria-pressed']===String(mode==='standard')&&f.extended.attrs['aria-pressed']===String(mode==='extended')&&f.controller.diagnosticVerbosity()===mode;
  }
  const f=await fixture();
  if(!selected(f,'standard')||!f.extended.handlers.click)return {pass:false,error:'two-button default Standard UI absent'};
  assert(!f.standard.disabled&&!f.extended.disabled&&f.retry.hidden,'initial buttons enabled');
  assert(f.status.textContent.includes('Standard:'),'Standard description missing');
  const release=f.pauseWrite(),pending=f.extended.handlers.click();
  assert(f.standard.disabled&&f.extended.disabled&&selected(f,'standard'),'pending write must not imply unverified selection');
  await f.standard.handlers.click();assert(f.writes()<=1,'concurrent click not blocked');
  release();await pending;
  assert(f.values[KEY]==='extended'&&selected(f,'extended')&&f.status.textContent.includes('Erweitert:')&&!f.extended.disabled,'persisted Extended');
  await f.extended.handlers.click();assert(f.writes()===1,'selected button rewrote preference');
  f.values[KEY]='standard';f.controller.onDiagnosticStorageChanged({[KEY]:{newValue:'standard'}});
  assert(selected(f,'standard'),'external storage change');
  f.failWrite(true);await f.extended.handlers.click();
  assert(selected(f,'unknown')&&!f.retry.hidden&&!f.extended.disabled&&f.status.textContent.includes('nicht bestätigt'),'failed write must remain unconfirmed');
  f.failWrite(false);await f.retry.handlers.click();assert(selected(f,'standard'),'retry reads stored Standard');
  f.failRead(true);await f.extended.handlers.click();
  assert(selected(f,'unknown')&&f.values[KEY]==='extended'&&!f.retry.hidden,'failed readback must not confirm selection');
  f.failRead(false);await f.retry.handlers.click();assert(selected(f,'extended'),'retry reads stored Extended');
  const reopened=await fixture({[KEY]:'extended'});assert(selected(reopened,'extended'),'persisted mode on reopen');
  const invalid=await fixture({[KEY]:'invalid'});assert(selected(invalid,'unknown')&&!invalid.retry.hidden&&!invalid.standard.disabled,'invalid preference remains repairable');
  await invalid.standard.handlers.click();assert(selected(invalid,'standard'),'explicit repair');
  return {pass:true,checks:12};
}
function markup(html,css) {
  const assert=require('node:assert/strict');
  const section=html.slice(html.indexOf('id="diagnosticsAccordion"'),html.indexOf('id="messageDock"'));
  const order=['id="diagnosticOccupancy"','id="diagnosticVerbosityStandardButton"','id="diagnosticVerbosityExtendedButton"','id="diagnosticZipButton"','id="diagnosticResetButton"','id="emergencyWorkflowResetButton"'];
  assert.ok(order.every(x=>section.includes(x))&&order.every((x,i)=>i===0||section.indexOf(x)>section.indexOf(order[i-1])),'diagnostic control order');
  assert.ok(!section.includes('<select')&&section.includes('renewal-mode-toggle')&&section.includes('renewal-mode-recommended')&&section.includes('Empfohlen'));
  assert.match(section,/data-diagnostic-verbosity="standard"[^>]*aria-pressed="false"/);
  assert.match(section,/data-diagnostic-verbosity="extended"[^>]*aria-pressed="false"/);
  assert.match(css,/\.renewal-mode-option\[data-renewal-mode="fast"\]\[aria-pressed="true"\],\s*\.renewal-mode-option\[data-diagnostic-verbosity="extended"\]\[aria-pressed="true"\]\s*\{/);
  assert.match(css,/\.renewal-mode-option\[aria-pressed="true"\]\s*\{[^}]*#4de0b7/);
  assert.match(css,/\.diagnostic-verbosity \.renewal-mode-option:disabled/);
}
module.exports=run;
if(require.main===module)run(require('../src/app/diagnostics-controls-controller.js')).then(r=>{console.log(JSON.stringify(r));if(!r.pass){process.exitCode=1;return;}const fs=require('node:fs'),path=require('node:path');markup(fs.readFileSync(path.resolve(__dirname,'../src/app/app.html'),'utf8'),fs.readFileSync(path.resolve(__dirname,'../src/app/app.css'),'utf8'));console.log('PASS KAR-255 UX hotfix markup/order/shared selection palette');}).catch(e=>{console.error(e);process.exitCode=1;});
