'use strict';
// Execute exact runtime source with source-position V8 evidence in real Node.
function compileRuntime(source, params, relativePath) {
  return typeof require === 'function' && typeof require.resolve === 'function'
    ? require('node:vm').compileFunction(source, params, {filename:require('node:path').resolve(__dirname,'..',relativePath)})
    : new Function(...params, source);
}
// KAR-250 W4: actual content facade and message contract, synthetic document and service ports.
function fixture(load, token, {cryptoUnavailable=false,cryptoThrows=false}={}){
 const deps=new Map(),listeners=[],deletes=[];
 const g={KRDeps:{register:(n,api)=>deps.set(n,api),require:n=>{if(!deps.has(n))throw Error('missing '+n);return deps.get(n);},optional:n=>deps.get(n),has:n=>deps.has(n)}};
 let randomCalls=0;
 if(!cryptoUnavailable)g.crypto={randomUUID(){randomCalls++;if(cryptoThrows)throw Error('fixture crypto unavailable');return token;}};
 const location={href:'https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS'},document={};
 const chrome={runtime:{onMessage:{addListener:fn=>listeners.push(fn)},sendMessage:(_m,callback)=>callback?.({ok:false})}};
 const snapshot={isMyAdsPage:true,isProjectsTab:true,currentPage:1,profileName:'Owner',expectedOnline:1};
 deps.set('KRInventoryRosterParser',{create:()=>({})});
 deps.set('KRInventoryReadiness',{create:()=>({currentMyAdsStatusSnapshot:()=>({...snapshot})})});
 deps.set('KRInventoryStatusOverlay',{create:()=>({})});
 deps.set('KRInventoryRunLoop',{create:()=>({})});
 deps.set('KRInventoryDeleteOperations',{create:()=>({
  async deleteOwnAdById(id,correlation,options){deletes.push({id,correlation,options});return {actionTriggered:true,adId:id};},
  async snapshotOwnAdRoster(){return {complete:true,ids:['100']};}
 })});
 const run=p=>compileRuntime(load(p),['globalThis','module','chrome','location','document'],p)(g,{exports:{}},chrome,location,document);
 run('src/shared/message-contract-registry.js');run('src/content/inventory-runner.js');
 function request(m){return new Promise((resolve,reject)=>{let replied=false;const result=listeners[0](m,{},v=>{replied=true;resolve(v);});if(!replied&&result!==true)reject(Error('fixture no reply'));});}
 return {request,deletes,snapshot,randomCalls:()=>randomCalls,listenerCount:()=>listeners.length,reinject:()=>run('src/content/inventory-runner.js')};
}
async function run(load){
 const results=[];function check(v,m){if(!v)throw Error(m);}
 async function scenario(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
 const status={type:'MY_ADS_STATUS',includeDocumentIdentity:true},del=expectedDocumentIdentity=>({type:'DELETE_OWN_AD_BY_ID',adId:'100',expectedProfileName:'Owner',expectedDocumentIdentity});
 await scenario('legacy MY_ADS_STATUS does not expose identity or generate token',async()=>{const f=fixture(load,'doc-1'),r=await f.request({type:'MY_ADS_STATUS'});check(r.ok&&JSON.stringify(r.result)===JSON.stringify(f.snapshot)&&f.randomCalls()===0,'legacy payload changed');});
 await scenario('explicit status returns stable document identity and exact URL',async()=>{const f=fixture(load,'doc-1'),a=await f.request(status),b=await f.request(status);check(a.ok&&a.result.documentIdentity==='doc-1'&&a.result.documentUrl==='https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS'&&b.result.documentIdentity===a.result.documentIdentity&&f.randomCalls()===1,'unstable identity');});
 await scenario('same-document reinjection retains identity and single listener',async()=>{const f=fixture(load,'doc-1'),a=await f.request(status);f.reinject();const b=await f.request(status);check(a.result.documentIdentity===b.result.documentIdentity&&f.listenerCount()===1&&f.randomCalls()===1,'reinject minted new identity');});
 await scenario('new document rejects prior token without invoking delete operation',async()=>{const old=fixture(load,'doc-1'),fresh=fixture(load,'doc-2'),a=await old.request(status),b=await fresh.request(status),r=await fresh.request(del(a.result.documentIdentity));check(a.result.documentIdentity!==b.result.documentIdentity&&!r.ok&&r.errorCode==='KR_MY_ADS_DOCUMENT_CHANGED'&&fresh.deletes.length===0,'stale token entered destructive operation');});
 await scenario('exact current token routes original ID and account into existing delete operation',async()=>{const f=fixture(load,'doc-2');const a=await f.request(status),r=await f.request(del(a.result.documentIdentity));check(r.ok&&f.deletes.length===1&&f.deletes[0].id==='100'&&f.deletes[0].options.expectedProfileName==='Owner','exact current token rejected or binding lost');});
 await scenario('empty, null or malformed expected identity rejected',async()=>{const f=fixture(load,'doc-2');for(const token of ['',null,1,{}]){const r=await f.request(del(token));check(!r.ok&&r.errorCode==='KR_MY_ADS_DOCUMENT_CHANGED','malformed token accepted');}check(f.deletes.length===0,'delete invoked');});
 await scenario('legacy fresh-worker delete message retains existing routing',async()=>{const f=fixture(load,'doc-2'),r=await f.request({type:'DELETE_OWN_AD_BY_ID',adId:'100',expectedProfileName:'Owner'});check(r.ok&&f.deletes.length===1&&f.randomCalls()===0,'legacy path changed');});
 for(const options of [{cryptoUnavailable:true},{cryptoThrows:true}])await scenario('identity unavailable is explicit and cannot admit handover '+Object.keys(options)[0],async()=>{const f=fixture(load,'doc-2',options),a=await f.request(status),r=await f.request(del('doc-2'));check(a.ok&&a.result.documentIdentity===null&&!r.ok&&f.deletes.length===0,'unavailable identity admitted');});
 await scenario('checkout full roster remains independent of document token',async()=>{const f=fixture(load,'doc-2'),r=await f.request({type:'MY_ADS_STATUS',fullRoster:true,includeDocumentIdentity:true});check(r.ok&&r.result.complete===true&&!('documentIdentity' in r.result)&&f.randomCalls()===0,'checkout contract changed');});
 return results;
}
module.exports=run;
if(require.main===module)run(p=>require('node:fs').readFileSync(require('node:path').resolve(__dirname,'..',p),'utf8')).then(results=>{for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));if(results.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
