'use strict';
// KAR-228 B08: execute real app startup orchestration in an isolated VM.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/app/app.js'),'utf8');
const anchor="void detectBackgroundEpoch('startup').then(() => recordActionsStateSnapshot('startup', { force: true }));";
const start=source.lastIndexOf(anchor);
const end=source.indexOf('schedulePageInspect(ACCOUNT_HEALTH_FALLBACK_MS);',start);
assert.ok(start>=0&&end>start,'actual app startup boundaries');
const startup=source.slice(start+anchor.length,end);
async function run({settingsFail=false,inspectFail=false}={}){
 const calls=[],notices=[];
 const fn=(name,fail=false)=>async()=>{calls.push(name);if(fail)throw Error(name+' failed');};
 const context={Promise,ensureUiActivityLoaded:fn('activity'),loadListViewModes:fn('view'),refreshProfileState:fn('profile'),
 refreshRenewalConfiguration:fn('renewal',settingsFail),primeManagedWorkerTabCache:fn('worker-cache'),
 refreshTrashRetentionConfiguration:fn('retention',settingsFail),inspectPage:fn('inspection',inspectFail),
 refreshInventories:fn('inventory'),refreshBulkStatus:fn('bulk'),refreshMassRenewalBatchStatus:fn('mass'),
 setStatus:(...args)=>notices.push(args),friendlyErrorMessage:e=>e.message};
 vm.runInNewContext(startup,context,{timeout:1000,filename:'app startup'});
 await new Promise(resolve=>setImmediate(resolve));
 return {calls,notices};
}
(async()=>{
 const failed=await run({settingsFail:true});
 assert.ok(failed.calls.includes('inventory'),'B08: optional settings failure cannot prevent local inventory reads');
 assert.ok(failed.calls.includes('inspection'),'B08: optional settings failure cannot prevent account inspection');
 const inspection=await run({inspectFail:true});
 assert.ok(inspection.calls.includes('inventory'),'B08: page inspection failure cannot prevent local inventory reads');
 const normal=await run();
 assert.ok(normal.calls.includes('inventory')&&normal.calls.includes('inspection'));
 console.log('PASS KAR-228 startup isolation against real app orchestration');
})().catch(error=>{console.error(error);process.exitCode=1;});
