'use strict';
// Execute exact runtime source with source-position V8 evidence in real Node.
function compileRuntime(source, params, relativePath) {
  return typeof require === 'function' && typeof require.resolve === 'function'
    ? require('node:vm').compileFunction(source, params, {filename:require('node:path').resolve(__dirname,'..',relativePath)})
    : new Function(...params, source);
}
// KAR-250 W3: actual public delete operation, synthetic document and virtual timers; no network.
function fixture(source, opts={}) {
  const {delay=70,mode='active',initial=null,variant='valid',events=[],openerThrows=false,finalThrows=false,hideOnOpen=false,hideOnFinal=false,hideOpener=false,duplicateAtStart=false}=opts;
  let now=0,id=0,opens=0,finals=0,finalAt=null,profile='Owner',page=1,projects=true,cardId='100',rootPresent=true,toast=false,observerAtOpen=0;
  const timers=new Map(),observers=new Set(),listeners=new Set(),logs=[];
  const set=(fn,ms,repeat=false,external=false)=>{const key=++id;timers.set(key,{fn,at:now+Number(ms),ms:Number(ms),repeat,external});return key;};
  const clear=key=>timers.delete(key);
  async function drive(p){let settled=false,value,error;Promise.resolve(p).then(v=>{settled=true;value=v},e=>{settled=true;error=e});for(let i=0;i<1000;i++){for(let j=0;j<40;j++)await Promise.resolve();if(settled){if(error)throw error;return value;}const pair=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!pair)throw Error('fixture stalled');const [key,t]=pair;now=Math.max(now,t.at);if(t.repeat)t.at+=t.ms;else timers.delete(key);t.fn();}throw Error('fixture timer bound');}
  const selector='[role="dialog"], dialog, [aria-modal="true"]';
  const location={href:'https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS'};
  const g={KRDeps:{register(n,api){g[n]=api;}},addEventListener:(type,fn)=>{if(type==='pagehide')listeners.add(fn)},removeEventListener:(type,fn)=>{if(type==='pagehide')listeners.delete(fn)}};
  let dialogs=[], replacement=null, duplicate=null;
  function emit(){for(const o of [...observers]){const records=[{type:'childList',target:document.body,addedNodes:dialogs,removedNodes:[]}];o.fn(records);o.fn(records);o.fn(records);}}
  function makeDialog(kind){
    const button={textContent:kind==='wrong-button'?'Nein':'Ja, Anzeige löschen',disabled:kind==='disabled',hidden:kind==='hidden-control',getAttribute:k=>k==='data-adid'&&kind==='wrong-control-id'?'999':k==='aria-hidden'&&kind==='aria-hidden-control'?'true':null,getClientRects:()=>kind==='no-layout-control'?[]:[{}],click(){finals++;finalAt=now;if(finalThrows)throw Error('fixture final click threw');if(hideOnFinal)for(const fn of [...listeners])fn();toast=true;dialogs=[];emit();}};
    const title={textContent:kind==='wrong-title'?'Andere Anzeige':'Anzeige löschen'};
    const text=kind==='unrelated'?'Andere Aktion':kind==='incomplete'?'Anzeige löschen':'Anzeige löschen Bist du sicher, dass du die Anzeige löschen möchtest?';
    const d={textContent:text,hidden:kind==='hidden',getAttribute:k=>k==='aria-hidden'&&kind==='aria-hidden'?'true':k==='data-adid'&&kind==='wrong-dialog-id'?'999':null,querySelector:s=>s==='#delete-container-title'?title:null,querySelectorAll:s=>s==='button#delete-celebration-sbmt'?(kind==='fallback'||kind==='multiple-fallback'||kind==='missing-control'?[]:kind==='multiple-primary'?[button,button]:[button]):s==='button'?(kind==='missing-control'?[]:kind==='multiple-fallback'?[button,button]:[button]):[],contains:n=>n===button||n===title};
    return d;
  }
  const opener={tagName:'BUTTON',textContent:'Löschen',hidden:hideOpener,querySelector:()=>null,click(){opens++;observerAtOpen=observers.size;if(hideOnOpen)for(const fn of [...listeners])fn();if(openerThrows)throw Error('fixture opener click threw');if(delay!==null){const show=()=>{dialogs=variant==='multiple-dialogs'?[makeDialog('valid'),makeDialog('valid')]:[makeDialog(variant)];emit();};if(delay===0)show();else set(show,delay,false,true);}}};
  const root={getAttribute:k=>k==='data-adid'?cardId:null,querySelectorAll:()=>[opener],contains:n=>n===opener};
  const listing={adId:'100',root};
  const replacementCard=id=>({adId:id,root:{getAttribute:k=>k==='data-adid'?id:null,querySelectorAll:()=>[],contains:()=>false}});
  const document={body:{innerText:''},documentElement:{contains:n=>(rootPresent&&(n===root||n===opener))||n===replacement?.root||n===duplicate?.root||dialogs.some(d=>d===n||d.contains(n))},querySelectorAll(s){if(s===selector)return dialogs;if(s.startsWith('[role="status"]'))return toast?[{textContent:'Anzeige wurde gelöscht'}]:[];return [];}};
  if(initial)dialogs=[makeDialog(initial)];
  if(duplicateAtStart)duplicate=replacementCard('100');
  if(mode!=='none')g.MutationObserver=class{constructor(fn){this.fn=fn;}observe(){if(mode==='throws')throw Error('fixture observer failure');observers.add(this);}disconnect(){observers.delete(this);}};
  for(const e of events)set(()=>{if(e.profile)profile=e.profile;if(e.page)page=e.page;if(e.navigate)location.href+='&changed=1';if(e.platform)g.__KR_PLATFORM_SAFETY_STOP__=true;if(e.cardId)cardId=e.cardId;if(e.replaceDocument)document.documentElement={...document.documentElement};if(e.removeCard)rootPresent=false;if(e.replaceCard){rootPresent=false;replacement=replacementCard(e.replaceCard);}if(e.duplicate)duplicate=replacementCard(e.duplicate);if(e.hide)for(const fn of [...listeners])fn();if(e.reuseDialog)Object.assign(dialogs[0],makeDialog(e.reuseDialog));if(e.dialog)dialogs=[makeDialog(e.dialog)];emit();},e.at,false,true);
  compileRuntime(source,['globalThis','document','location','Date','setTimeout','clearTimeout','setInterval','clearInterval','queueMicrotask'],'src/content/inventory-delete-operations.js')(g,document,location,{now:()=>now},(fn,ms)=>set(fn,ms),clear,(fn,ms)=>set(fn,ms,true),clear,fn=>Promise.resolve().then(fn));
  const ops=g.KRInventoryDeleteOperations.create({MAX_PHASE4_PAGES:3,PAGE_CHANGE_TIMEOUT_MS:1000,sleep:ms=>new Promise(resolve=>set(resolve,ms)),normalize:v=>String(v||'').trim(),normalizeKey:v=>String(v||'').trim().toLowerCase(),diagnostic:(event,details)=>logs.push({event,details}),isMyAdsProjectsUrl:()=>projects,currentPageNumber:()=>page,scanListings:()=>[...(rootPresent?[listing]:[]),...(replacement?[replacement]:[]),...(duplicate?[duplicate]:[])],nextPageButton:()=>null,isDisabledControl:n=>!n||n.disabled===true,detectedProfileName:()=>profile,waitForMyAdsReady:async()=>({currentPage:1,profileName:'Owner',expectedOnline:1,listings:[listing],listingIds:['100'],pageFingerprint:'100',hasNext:false})});
  const run=()=>ops.deleteOwnAdById('100',{operationId:'fixture'},{expectedProfileName:'Owner'});
  return {run,drive,logs,stats:()=>({now,opens,finals,finalAt,observerAtOpen,observers:observers.size,listeners:listeners.size,timers:[...timers.values()].filter(t=>!t.external).length})};
}
async function run(source){
  const results=[];
  function check(v,m){if(!v)throw Error(m);}
  function clean(f){const s=f.stats();check(!s.observers&&!s.listeners&&!s.timers,'observer/listener/timer leak');}
  async function scenario(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
  async function positive(opts,at){const f=fixture(source,opts);const r=await f.drive(f.run());const s=f.stats();check(r.confirmed===true&&s.opens===1&&s.finals===1,'expected exactly one confirmation');check(s.finalAt===at,'recognition at '+s.finalAt+' ms instead of '+at+' ms');clean(f);}
  async function reject(opts,openCount=1,finalCount=0){const f=fixture(source,opts);let error;try{await f.drive(f.run());}catch(e){error=e;}const s=f.stats();check(error&&!String(error.message).startsWith('fixture stalled'),'expected fail-closed rejection');check(s.opens===openCount&&s.finals===finalCount,'wrong click counts '+s.opens+'/'+s.finals);clean(f);}
  await scenario('immediate dialog after opener has no lost wakeup',()=>positive({delay:0},0));
  await scenario('valid delayed dialog recognized at next 150ms poll',()=>positive({},150));
  await scenario('no observer available retains 150ms polling',()=>positive({mode:'none'},150));
  await scenario('observer constructor is never used in R1',()=>positive({mode:'throws'},150));
  await scenario('exact fallback button remains eligible',()=>positive({variant:'fallback'},150));
  await scenario('missing dialog exact no-confirmation receipt and bounded deadline',async()=>{const f=fixture(source,{delay:null});const r=await f.drive(f.run());const s=f.stats();check(r.outcome==='confirmation-not-triggered'&&r.reason==='dialog-timeout'&&r.adId==='100'&&r.confirmed===false&&r.actionTriggered===false&&r.deleted===false,'wrong timeout proof');check(s.opens===1&&s.finals===0&&s.now>=5000&&s.now<5200,'wrong timeout bounds');clean(f);});
  for(const variant of ['multiple-dialogs','incomplete','wrong-title','wrong-button','disabled','multiple-primary','multiple-fallback','missing-control','hidden-control','aria-hidden-control','no-layout-control','wrong-dialog-id','wrong-control-id','unrelated'])await scenario('reject '+variant,()=>reject({variant}));
  await scenario('preexisting delete dialog rejected before opener',()=>reject({initial:'valid',delay:null},0));
  for(const [name,event] of [['profile',{profile:'Other'}],['page',{page:2}],['navigation',{navigate:true}],['platform stop',{platform:true}],['card ID',{cardId:'999'}],['pagehide',{hide:true}]])await scenario('reject '+name+' change before confirmation',()=>reject({events:[{at:30,...event}]}));
  await scenario('opener throw remains unknown, not timeout receipt',()=>reject({openerThrows:true}));
  await scenario('final click throw remains unknown, no repeat',()=>reject({finalThrows:true},1,1));
  await scenario('concurrent destructive request cannot open second dialog',async()=>{const f=fixture(source);const a=f.run(),b=f.run();const both=await f.drive(Promise.allSettled([a,b]));const s=f.stats();check(both.filter(x=>x.status==='fulfilled').length===1&&s.opens===1&&s.finals===1,'concurrent request opened or confirmed twice');clean(f);});
  await scenario('R1 no observer, bounded poll and diagnostic evidence',async()=>{const f=fixture(source);await f.drive(f.run());const s=f.stats(),d=f.logs.find(x=>x.event==='RENEWAL_SOURCE_DELETE_DIALOG_RECOGNITION')?.details;check(s.observerAtOpen===0&&d?.recognitionSource==='poll'&&d.elapsedSinceOpenerMs===150&&d.mutationWakeups===0&&d.checks===2&&d.fallbackWakeups===1&&d.mutationCallbackToCheckMs===null,'poll timing not proven');clean(f);});
  await scenario('preexisting unrelated node cannot be repurposed as current delete dialog',()=>reject({initial:'unrelated',delay:null,events:[{at:70,reuseDialog:'valid'}]}));
  await scenario('new valid dialog may replace unrelated dialog',()=>positive({initial:'unrelated'},150));
  await scenario('reject hidden dialog',()=>reject({variant:'hidden'}));
  await scenario('reject aria-hidden dialog',()=>reject({variant:'aria-hidden'}));
  await scenario('reject replaced document',()=>reject({events:[{at:30,replaceDocument:true}]}));
  await scenario('pagehide during opener yields rejection, not timeout',()=>reject({hideOnOpen:true}));
  await scenario('pagehide during final click yields unknown result, no timeout',()=>reject({hideOnFinal:true},1,1));
  await scenario('dialog at exact deadline never receives final click',async()=>{const f=fixture(source,{delay:5000});const r=await f.drive(f.run());check(r.outcome==='confirmation-not-triggered'&&f.stats().now===5000&&f.stats().finals===0,'deadline violated');clean(f);});
  for(const [name,opts] of [['normal success',{}],['timeout',{delay:null}],['opener throw',{openerThrows:true}],['final click throw',{finalThrows:true}]]){
    await scenario('same document cannot dispatch another opener after '+name,async()=>{const f=fixture(source,opts);await f.drive(Promise.allSettled([f.run()]));const before=f.stats();const second=await f.drive(Promise.allSettled([f.run()]));const after=f.stats();check(second[0].status==='rejected'&&before.opens===1&&after.opens===1&&after.finals===before.finals,'same-document destructive dispatch repeated');clean(f);});
  }
  await scenario('W10 re-rendered exact source card before dialog remains eligible',()=>positive({events:[{at:30,replaceCard:'100'}]},150));
  await scenario('W10 transiently missing card reappears with exact ID before confirmation',()=>positive({events:[{at:30,removeCard:true},{at:90,replaceCard:'100'}]},150));
  // A different card elsewhere in the roster is not evidence that the new dialog belongs to it.
  // Explicit contradictory dialog/control IDs are rejected by the cases above.
  await scenario('R1 detached source with unrelated roster card and exact new dialog',()=>positive({events:[{at:30,replaceCard:'999'}]},150));
  await scenario('W10 reject duplicate exact source cards',()=>reject({events:[{at:30,replaceCard:'100',duplicate:'100'}]}));
  await scenario('W10 reject account change even with exact replacement',()=>reject({events:[{at:30,replaceCard:'100',profile:'Other'}]}));
  await scenario('R1 valid new dialog despite permanent source unmount',()=>positive({events:[{at:30,removeCard:true}]},150));
  await scenario('R1 hidden opener rejected before dispatch',()=>reject({hideOpener:true},0));
  await scenario('R1 duplicate source cards rejected before dispatch',()=>reject({duplicateAtStart:true},0));
  await scenario('R1 source unmount diagnostic and exact dialog proof remain distinct',async()=>{const f=fixture(source,{events:[{at:30,removeCard:true}]});await f.drive(f.run());check(f.logs.some(x=>x.event==='RENEWAL_SOURCE_DELETE_DIALOG_SHAPE'&&x.details.stage==='poll'&&x.details.sourceCardAttached===false&&x.details.exactSourceCardCount===0&&x.details.deleteDialogCount===1),'missing bounded shape evidence');clean(f);});
  await scenario('W10 diagnostic identifies exact failed context component',async()=>{const f=fixture(source,{events:[{at:30,profile:'Other'}]});try{await f.drive(f.run());}catch{}check(f.logs.some(x=>x.event==='RENEWAL_SOURCE_DELETE_CONTEXT_REJECTED'&&x.details.reason==='profile-changed'),'missing precise rejection reason');clean(f);});
  return results;
}
module.exports=Object.assign(run,{fixture});
if(require.main===module)run(require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../src/content/inventory-delete-operations.js'),'utf8')).then(results=>{for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));if(results.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
