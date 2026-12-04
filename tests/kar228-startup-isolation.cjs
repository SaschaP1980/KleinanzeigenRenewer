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
 await progressRace('switch');
 await progressRace('reload');
 await progressRace('malformed');
 await progressRace('valid');
 console.log('PASS KAR-228 progress-only refresh profile/generation isolation and malformed-response preservation');
})().catch(error=>{console.error(error);process.exitCode=1;});

async function progressRace(kind){
 const start=source.indexOf('async function refreshInventories(');
 const end=source.indexOf('function scheduleLiveInventoryRefresh',start);
 assert.ok(start>=0&&end>start,'actual progress refresh boundaries');
 const loader=require('../src/app/inventory-loading-state.js').create();
 const old=[{inventoryId:'old'}],fresh=[{inventoryId:'fresh'}],incoming=[{inventoryId:'incoming'}];
 const ticket=loader.begin('A');loader.settle(ticket,'inventory',{records:old});loader.settle(ticket,'trash',{records:[]});
 let signal,resolveRows;const called=new Promise(r=>signal=r),pending=new Promise(r=>resolveRows=r);
 const effects=[];
 const context={inventoryLoadState:loader,selectedProfileId:'A',currentProfileState:{selectedProfileId:'A'},currentRecords:old,currentInsertionLock:{},currentAppNotice:null,currentTrashRecords:[],currentView:'inventory',
 pendingLiveRefreshKinds:new Set(),pendingLiveProgress:false,inFlightLiveProgress:false,inventoryLiveRefreshTimer:null,clearTimeout,performance:{now:()=>0},mainViewScrollPositions:{inventory:0,trash:0},pendingMainViewScroll:null,window:{scrollY:0},
 runtimeMessage:async m=>{if(m.type==='GET_PROFILE_STATE')return {selectedProfileId:'A'};if(m.type==='LIST_INVENTORIES'){signal();return pending;}if(m.type==='GET_APP_NOTICE')return null;if(m.type==='GET_INSERTION_LOCK_STATE')return {locked:false};throw Error(m.type);},
 renderProfileSwitcher:s=>{context.selectedProfileId=s.selectedProfileId;},
 scopedProfileMessage:type=>({type,profileId:context.selectedProfileId}),
 syncArchiveInsertionUiFromLock:()=>effects.push('lock'),syncActionsActivityIndicator:()=>{},renderAppNotice:()=>{},syncRenewalProgressUi:()=>effects.push('progress')};
 vm.runInNewContext(source.slice(start,end),context,{timeout:1000,filename:'app progress'});
 const task=context.refreshRenewalProgressOnly();
 await Promise.race([called,task.then(()=>{throw Error('progress read unexpectedly suppressed')})]);
 if(kind==='switch'||kind==='reload'){
  if(kind==='switch')context.selectedProfileId='B';
  const next=loader.begin(context.selectedProfileId);loader.settle(next,'inventory',{records:fresh});context.currentRecords=fresh;
 }
 resolveRows(kind==='malformed'?null:incoming);
 if(kind==='malformed'){await assert.rejects(task,/verified|invalid|ungültig|Unbestätigte .*Antwort: keine Liste/i);assert.equal(context.currentRecords,old);assert.equal(effects.length,0);return;}
 await task;
 if(kind==='valid'){assert.equal(context.currentRecords,incoming);assert.ok(effects.includes('progress'));}
 else {assert.equal(context.currentRecords,fresh,'B08: delayed progress result must not replace verified newer profile/generation');assert.equal(effects.length,0);}
}
