'use strict';
// Execute exact runtime source with source-position V8 evidence in real Node.
function compileRuntime(source, params, relativePath) {
  return typeof require === 'function' && typeof require.resolve === 'function'
    ? require('node:vm').compileFunction(source, params, {filename:require('node:path').resolve(__dirname,'..',relativePath)})
    : new Function(...params, source);
}
// KAR-250 W4: actual registry and managed-worker authority, synthetic browser/storage only.
const URL_MY_ADS='https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS';
function fixture(load){
 let clock=100000,next=100,state={},writes=0,failWrite=false;
 const tabs=new Map([[99,{id:99,url:URL_MY_ADS,status:'complete',active:true,windowId:1}]]),events=[];
 const clone=v=>JSON.parse(JSON.stringify(v));
 const g={KRDeps:{register(n,api){g[n]=api;}}};
 for(const p of ['tab-registry.js','managed-tab-worker-service.js']){
   const module={exports:{}};
   compileRuntime(load('src/background/services/'+p),['globalThis','module'],'src/background/services/'+p)(g,module);
 }
 const registry=g.KRTabRegistry.create({now:()=>clock,storageSession:{
   async get(keys){return Object.fromEntries(keys.filter(k=>Object.hasOwn(state,k)).map(k=>[k,clone(state[k])]));},
   async set(patch){if(failWrite){failWrite=false;throw Error('fixture storage write failed');}writes++;Object.assign(state,clone(patch));}
 }});
 const chromeTabs={async get(id){if(!tabs.has(id))throw Error('No tab with id: '+id);return {...tabs.get(id)};},
 async remove(id){if(id===99)throw Error('user tab touched');if(!tabs.delete(id))throw Error('No tab with id: '+id);events.push(['close',id]);}};
 const createAutomationTab=async opts=>{const tab={id:++next,status:'complete',windowId:1,...opts};tabs.set(tab.id,tab);events.push(['create',tab.id]);return {...tab};};
 const updateAutomationTab=async(id,patch)=>{Object.assign(tabs.get(id),patch);events.push(['navigate',id]);return {...tabs.get(id)};};
 const restart=()=>g.KRManagedTabWorkerService.create({tabRegistry:registry,chromeTabs,createAutomationTab,updateAutomationTab,now:()=>clock,isGoneError:g.KRTabRegistry.isGoneError});
 const workers=restart();
 const session={renewalId:'r',operationId:'op',sourceInventoryId:'old',skeletonInventoryId:'new',sourceAdId:'100',newAdId:'200',renewalMode:'fast',autoReplacementAllowed:true,status:'verified',stage:'replacement-ready',verifiedAt:'verified',fastModePresenceVerifiedAt:'presence',phaseAttempts:{3:{attemptId:'a3'}}};
 const owner={ownerType:'renewal',ownerId:'r',renewalId:'r',operationId:'op',adId:'200',phaseAttemptId:'a3',handoverId:'a3'};
 const start=()=>workers.createManagedWorkerTab({url:URL_MY_ADS,active:false},'renewal-fast-presence',owner);
 const offer=tab=>workers.createFastPresenceHandover({session,expectedProfile:'Owner',workerTabId:tab.id,phaseAttemptId:'a3',documentIdentity:'document-3',resetGeneration:7,expectedUrl:URL_MY_ADS});
 const admission=patch=>({session:{...session,stage:'source-delete-started',sourceDeleteVerificationPendingAt:'pending',...patch},expectedProfile:'Owner',attemptState:{attempt:1,attemptId:'a4'},resetGeneration:7});
 return {registry,workers,restart,tabs,events,session,owner,start,offer,admission,tick:ms=>clock+=ms,failWrite:()=>failWrite=true,writes:()=>writes};
}
async function run(load){
 const results=[];function check(v,m){if(!v)throw Error(m);}
 async function scenario(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
 async function withOffer(fn){const f=fixture(load),tab=await f.start(),offer=f.offer(tab);check(offer,'no handover capability');await fn(f,tab,offer);}
 await scenario('baseline fresh managed worker creation and retirement leave user tab untouched',async()=>{const f=fixture(load),tab=await f.start();await f.workers.closeManagedWorkerTab(tab.id);check(f.tabs.size===1&&f.tabs.has(99),'wrong tab lifecycle');});
 await scenario('registry retains exact attempt identity rather than matching only renewal',async()=>{const f=fixture(load),tab=await f.start(),entry=await f.registry.get(tab.id);check(entry.owner.phaseAttemptId==='a3'&&entry.owner.handoverId==='a3','attempt identity missing');});
 await scenario('one claim transfers exact ownership and returns previous document identity',()=>withOffer(async(f,tab,o)=>{const a=await o.claim(f.admission());check(a?.tabId===tab.id&&a.previousDocumentIdentity==='document-3','no exact claim');const row=await f.registry.get(tab.id);check(row.kind==='renewal-phase4-delete'&&row.owner.adId==='100'&&row.owner.phaseAttemptId==='a4'&&row.owner.handoverId==='a3','wrong owner');check(await o.claim(f.admission())===null,'double claim');await o.close();check(!f.tabs.has(tab.id)&&f.tabs.has(99),'wrong close');}));
 await scenario('concurrent claims serialize to one winner',()=>withOffer(async(f,tab,o)=>{const r=await Promise.all([o.claim(f.admission()),o.claim(f.admission())]);check(r.filter(Boolean).length===1,'multiple winners');await o.close();}));
 for(const [name,patch] of [['renewal',{renewalId:'different'}],['source ID',{sourceAdId:'999'}],['target ID',{newAdId:'999'}],['operation',{operationId:'different'}],['candidate',{skeletonInventoryId:'different'}],['verification timestamp',{verifiedAt:'different'}],['phase3 attempt',{phaseAttempts:{3:{attemptId:'wrong'}}}],['manual',{autoReplacementAllowed:false}],['Safe',{renewalMode:'safe'}],['not pending',{sourceDeleteVerificationPendingAt:null}]])await scenario('reject mismatched '+name,()=>withOffer(async(f,tab,o)=>{check(await o.claim(f.admission(patch))===null,'ineligible claim');await o.close();check(!f.tabs.has(tab.id),'unclaimed worker leaked');}));
 await scenario('expired capability cannot transfer',()=>withOffer(async(f,tab,o)=>{f.tick(11000);check(await o.claim(f.admission())===null,'expired claim');await o.close();}));
 await scenario('later Phase4 attempt cannot claim',()=>withOffer(async(f,tab,o)=>{check(await o.claim({...f.admission(),attemptState:{attempt:2,attemptId:'a4b'}})===null,'retry reused');await o.close();}));
 await scenario('reset generation mismatch cannot claim',()=>withOffer(async(f,tab,o)=>{let denied=false;try{denied=(await o.claim({...f.admission(),resetGeneration:8}))===null;}catch{denied=true;}check(denied,'generation mismatch claimed');await o.close();}));
 await scenario('wrong profile cannot claim',()=>withOffer(async(f,tab,o)=>{let denied=false;try{denied=(await o.claim({...f.admission(),expectedProfile:'Other'}))===null;}catch{denied=true;}check(denied,'profile mismatch claimed');await o.close();}));
 for(const [name,patch] of [['discarded',{discarded:true}],['navigated',{url:'https://www.kleinanzeigen.de/'}],['loading',{status:'loading'}],['user active',{active:true}],['pending navigation',{pendingUrl:'https://www.kleinanzeigen.de/'}]])await scenario('reject '+name+' worker',()=>withOffer(async(f,tab,o)=>{Object.assign(f.tabs.get(tab.id),patch);check(await o.claim(f.admission())===null,'ineligible tab reused');await o.close();}));
 await scenario('closed worker cannot transfer',()=>withOffer(async(f,tab,o)=>{await f.workers.closeManagedWorkerTab(tab.id);check(await o.claim(f.admission())===null,'closed tab reused');await o.close();check(f.tabs.size===1,'wrong cleanup');}));
 await scenario('changed owner cannot be claimed or closed by stale capability',()=>withOffer(async(f,tab,o)=>{await f.registry.register(tab.id,{role:'user',kind:'user',managed:false,owner:{ownerType:'user',ownerId:'other'}});check(await o.claim(f.admission())===null,'wrong owner claimed');await o.close();check(f.tabs.has(tab.id),'stale lease closed user-owned tab');}));
 await scenario('storage write failure does not authorize transfer',()=>withOffer(async(f,tab,o)=>{f.failWrite();let claim=null;try{claim=await o.claim(f.admission());}catch{}check(!claim,'failed registry write authorized claim');await o.close();check(!f.tabs.has(tab.id),'owned worker leaked');}));
 await scenario('restart cleanup retires abandoned handover worker, never user tab',async()=>{const f=fixture(load),tab=await f.start();await f.restart().retireInterruptedFastHandovers();check(!f.tabs.has(tab.id)&&f.tabs.has(99),'restart cleanup missing');});
 await scenario('stale Phase3 observation cannot restore transferred ownership',()=>withOffer(async(f,tab,o)=>{const a=await o.claim(f.admission());check(a,'claim missing');await f.registry.observeTab(f.tabs.get(tab.id),{role:'renewal-worker',kind:'renewal-fast-presence',owner:f.owner});check((await f.registry.get(tab.id)).owner.phaseAttemptId==='a4'&&await a.checkCurrent(),'stale observation restored old owner');await o.close();}));
 await scenario('stale Phase3 cleanup cannot close transferred worker',()=>withOffer(async(f,tab,o)=>{const a=await o.claim(f.admission());const result=await f.workers.closeManagedWorkerTab(tab.id,{kind:'renewal-fast-presence',owner:f.owner});check(a&&result.reason==='owner-mismatch'&&f.tabs.has(tab.id),'stale cleanup closed claimed worker');await o.close();}));
 await scenario('duplicate offer for same attempt denied',()=>withOffer(async(f,tab,o)=>{check(f.offer(tab)===null,'duplicate offer minted');await o.close();}));
 await scenario('claim racing retirement leaves no reusable worker',()=>withOffer(async(f,tab,o)=>{const [claim,closed]=await Promise.all([o.claim(f.admission()),o.close()]);check(claim===null&&(closed.closed||closed.alreadyGone)&&!f.tabs.has(tab.id),'claim escaped retirement');}));
 await scenario('claimed worker discarded after transfer is no longer current',()=>withOffer(async(f,tab,o)=>{const a=await o.claim(f.admission());Object.assign(f.tabs.get(tab.id),{discarded:true});check(a&&!(await a.checkCurrent()),'discarded worker still current');await o.close();}));
 await scenario('restart retires transferred delete worker without replay',()=>withOffer(async(f,tab,o)=>{check(await o.claim(f.admission()),'claim missing');await f.restart().retireInterruptedFastHandovers();check(!f.tabs.has(tab.id)&&f.tabs.has(99),'transferred orphan not retired');}));
 return results;
}
module.exports=Object.assign(run,{fixture,URL_MY_ADS});
if(require.main===module)run(p=>require('node:fs').readFileSync(require('node:path').resolve(__dirname,'..',p),'utf8')).then(results=>{for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));if(results.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
