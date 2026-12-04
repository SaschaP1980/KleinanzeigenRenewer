'use strict';
async function run(API) {
  function node() {return {value:'unknown',disabled:false,hidden:false,textContent:'', handlers:{}, addEventListener(name,fn){this.handlers[name]=fn;},setAttribute(){},removeAttribute(){}};}
  const select=node(), status=node(), retry=node();
  const values={}, KEY='diagnosticVerbosityV1';
  let rejectWrite=false;
  const controller=API.create({elements:{verbositySelect:select,verbosityStatus:status,verbosityRetry:retry},document:{getElementById(){return null;}},storageLocal:{async get(key){return {...values};},async set(p){if(rejectWrite)throw Error('offline');Object.assign(values,p);}}});
  function assert(v,m){if(!v)throw Error(m);}
  if(typeof controller.refreshVerbosity!=='function')return {pass:false,error:'verbosity controls absent'};
  for(let i=0;i<12;i++)await Promise.resolve();
  assert(select.value==='standard'&&!select.disabled,'default Standard');
  select.value='extended';await select.handlers.change();
  assert(values[KEY]==='extended'&&select.value==='extended'&&controller.diagnosticVerbosity()==='extended','persisted Extended');
  controller.onDiagnosticStorageChanged({[KEY]:{newValue:'standard'}});
  assert(select.value==='standard'&&controller.diagnosticVerbosity()==='standard','external change');
  rejectWrite=true;select.value='standard';await select.handlers.change();
  assert(select.value==='unknown'&&controller.diagnosticVerbosity()==='unknown'&&!retry.hidden,'failed save must be visible and retain detail');
  await controller.refreshVerbosity();
  assert(select.value==='extended','retry reads actual stored value');
  return {pass:true};
}
module.exports=run;
if(require.main===module)run(require('../src/app/diagnostics-controls-controller.js')).then(r=>{console.log(JSON.stringify(r));if(!r.pass)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
