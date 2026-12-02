'use strict';
// Execute exact runtime source with source-position V8 evidence in real Node.
function compileRuntime(source, params, relativePath) {
  return typeof require === 'function' && typeof require.resolve === 'function'
    ? require('node:vm').compileFunction(source, params, {filename:require('node:path').resolve(__dirname,'..',relativePath)})
    : new Function(...params, source);
}
// KAR-250 W1/W2: exact production parser/readiness/delete operations; synthetic DOM and virtual timers.
// No network or live account. Fixture-only mutations drive the real shared observer code.
function createFixture(load, URLClass=URL, options={}) {
  const {pages=[[]],online=null,start=1,profile='Owner',repeat=false,observerMode='none',hydrateAt=null,navigationDelay=0,staleCardsMs=0,events=[],countAfterPage=null,profileAfterPage=null}=options;
  let page=start-1,cardPage=hydrateAt===null?page:-1,elapsed=0,scans=0,clicks=0,timerId=0,currentOnline=online,currentProfile=profile;
  const timers=new Map(),observers=new Set(),listeners=new Set(),logs=[];
  function timer(fn,ms,repeat=false){const id=++timerId;timers.set(id,{fn,at:elapsed+Number(ms),ms:Number(ms),repeat});return id;}
  async function drive(p){let settled=false,value,error;Promise.resolve(p).then(v=>{settled=true;value=v},e=>{settled=true;error=e});for(let i=0;i<500;i++){for(let j=0;j<50;j++)await Promise.resolve();if(settled){if(error)throw error;return value;}const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next)throw Error('fixture stalled without timer');const [id,t]=next;elapsed=Math.max(elapsed,t.at);if(t.repeat)t.at+=t.ms;else timers.delete(id);t.fn();}throw Error('fixture timer bound exceeded');}
  const location={href:'https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS'};
  const cards=pages.map(ids=>ids.map(id=>({getAttribute:k=>k==='data-adid'?id:null,querySelector:()=>null,querySelectorAll:()=>[],textContent:'',innerText:''})));
  function emit(){for(const o of [...observers]){o.fn([]);o.fn([]);o.fn([]);}}
  function move(){page++;if(countAfterPage!==null)currentOnline=countAfterPage;if(profileAfterPage!==null)currentProfile=profileAfterPage;emit();if(staleCardsMs)timer(()=>{cardPage=page;emit()},staleCardsMs);else{cardPage=page;emit();}}
  const document={body:{get innerText(){return (currentOnline===null?'':currentOnline+' Anzeigen online')+' angemeldet als: '+currentProfile+' Ausloggen';}},documentElement:{contains:n=>(cards[cardPage]||[]).includes(n)},querySelectorAll(s){if(s==='[data-testid="ad-card"][data-adid]'){scans++;return cards[cardPage]||[];}return [];},querySelector(s){if(s.includes('aria-current'))return {textContent:String(page+1)};if(s.includes('Nächste')&&page<pages.length-1)return {getAttribute:()=>null,click(){clicks++;if(!repeat){if(navigationDelay)timer(move,navigationDelay);else move();}}};return null;}};
  const g={KRDeps:{register(n,api){g[n]=api;}},addEventListener:(type,fn)=>{if(type==='pagehide')listeners.add(fn)},removeEventListener:(type,fn)=>{if(type==='pagehide')listeners.delete(fn)}};
  if(observerMode!=='none')g.MutationObserver=class{constructor(fn){this.fn=fn;}observe(){if(observerMode==='throws')throw Error('fixture observer unavailable');observers.add(this);}disconnect(){observers.delete(this);}};
  if(hydrateAt!==null)timer(()=>{cardPage=page;emit();},hydrateAt);
  for(const event of events)timer(()=>{if('online' in event)currentOnline=event.online;if('profile' in event)currentProfile=event.profile;if(event.platformStop)g.__KR_PLATFORM_SAFETY_STOP__=true;if(event.pagehide)for(const fn of [...listeners])fn();emit();},event.at);
  const normalize=v=>String(v||'').trim(),normalizeKey=v=>normalize(v).toLowerCase(),sleep=async ms=>{elapsed+=ms;};
  class Clock extends Date { constructor(...args){super(...(args.length?args:[elapsed]));} static now(){return elapsed;} }
  const module={exports:{}};
  compileRuntime(load('src/shared/my-ads-readiness.js'),['globalThis','module'],'src/shared/my-ads-readiness.js')(g,module);
  for(const file of ['inventory-roster-parser.js','inventory-readiness.js','inventory-delete-operations.js'])compileRuntime(load('src/content/'+file),['globalThis','document','location','URL','Date','setTimeout','clearTimeout','setInterval','clearInterval','queueMicrotask'],'src/content/'+file)(g,document,location,URLClass,Clock,(fn,ms)=>timer(fn,ms),id=>timers.delete(id),(fn,ms)=>timer(fn,ms,true),id=>timers.delete(id),fn=>Promise.resolve().then(fn));
  const roster=g.KRInventoryRosterParser.create({MY_ADS_PATH:'/m-meine-anzeigen.html',PAGE_CHANGE_TIMEOUT_MS:1000,normalize,normalizeKey,sleep});
  const readiness=g.KRInventoryReadiness.create({...roster,MyAdsReadiness:module.exports,MY_ADS_READY_TIMEOUT_MS:12000,MY_ADS_ZERO_STABILITY_MS:1200,MY_ADS_SAFETY_RECHECK_MS:1000,normalize,normalizeKey});
  const ops=g.KRInventoryDeleteOperations.create({...roster,MAX_PHASE4_PAGES:5,PAGE_CHANGE_TIMEOUT_MS:1000,waitForMyAdsReady:readiness.waitForMyAdsReady,sleep,normalize,normalizeKey,diagnostic:(event,details)=>logs.push({event,details})});
  return {ops,roster,drive,logs,elapsed:()=>elapsed,scans:()=>scans,clicks:()=>clicks,timers:()=>timers.size,observers:()=>observers.size,listeners:()=>listeners.size};
}
async function run(load, URLClass=URL) {
  const results=[],make=opts=>createFixture(load,URLClass,opts);
  function check(condition,message){if(!condition)throw Error(message);}
  function clean(f){check(f.timers()===0&&f.observers()===0&&f.listeners()===0,'leaked readiness timer/observer/listener');}
  async function scenario(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
  async function reject(f,p,reason){let error;try{await f.drive(p);}catch(e){error=e;}check(error&&(error.reasonCode===reason||error.code===reason||String(error.message).includes(reason)),'expected rejection '+reason+', got '+(error?.reasonCode||error?.message||'success'));clean(f);}
  async function noAbsence(f,reason){let value,error;try{value=await f.drive(f.ops.verifyOwnAdAbsentById('999'));}catch(e){error=e;}check(value?.verified!==true,'unsafe verified=true without complete roster evidence');check(error&&(error.reasonCode===reason||String(error.message).includes(reason)),'wrong rejection '+(error?.reasonCode||error?.message||'none'));clean(f);}
  await scenario('exact target presence on complete first page',async()=>{const f=make({pages:[['100','200']],online:2});const r=await f.drive(f.ops.findOwnAdById('200'));check(r.found===true&&r.adId==='200','exact target missing');check(f.clicks()===0&&f.scans()===1,'unnecessary page click or duplicate parse');clean(f);});
  await scenario('baseline parser empty timeout is 12 x 500ms, not authoritative zero',async()=>{const f=make({online:3});const r=await f.roster.waitForListings();check(r.length===0&&f.elapsed()===6000&&f.scans()===12,'legacy parser characterization changed');});
  await scenario('nonzero counter with no cards must not verify absence',()=>noAbsence(make({online:3}),'listings-pending'));
  await scenario('missing online counter must not verify absence',()=>noAbsence(make({online:null}),'online-count-pending'));
  await scenario('partial last page must not verify absence',()=>noAbsence(make({pages:[['100']],online:2}),'roster-coverage-inconsistent'));
  await scenario('later-page start must not verify global absence',()=>noAbsence(make({pages:[['999'],['100']],online:2,start:2}),'Seite 1'));
  await scenario('complete two-page roster proves absence',async()=>{const f=make({pages:[['100'],['200']],online:2});const r=await f.drive(f.ops.verifyOwnAdAbsentById('999'));check(r.verified===true&&r.pagesScanned===2&&f.clicks()===1&&f.scans()===2,'complete roster not verified in two parses');clean(f);});
  await scenario('cross-page duplicate must not verify absence',()=>noAbsence(make({pages:[['100'],['100','200']],online:3}),'roster-ids-inconsistent'));
  await scenario('explicit zero requires stabilization and releases timers',async()=>{const f=make({online:0});const r=await f.drive(f.ops.verifyOwnAdAbsentById('999'));check(r.verified===true&&f.elapsed()===1200,'zero not stabilized');clean(f);});
  await scenario('wrong expected profile cannot prove presence',async()=>{const f=make({pages:[['200']],online:1});await reject(f,f.ops.findOwnAdById('200',{}, {expectedProfileName:'Other'}),'wrong-profile');});
  await scenario('observer wakes at 80ms and coalesces three notifications into one parse',async()=>{const f=make({pages:[['200']],online:1,hydrateAt:80,observerMode:'active'});const r=await f.drive(f.ops.findOwnAdById('200'));const d=f.logs.find(x=>x.event==='RENEWAL_MY_ADS_ROSTER_PAGE_READY')?.details;check(r.found&&f.elapsed()===80&&f.scans()===2&&d?.mutationWakeups===3&&d?.readinessChecks===2&&d?.fallbackWakeups===0&&d?.observerAttached,'observer readiness not proven');clean(f);});
  for(const mode of ['none','throws'])await scenario('polling fallback when observer '+mode,async()=>{const f=make({pages:[['200']],online:1,hydrateAt:80,observerMode:mode});const r=await f.drive(f.ops.findOwnAdById('200'));const d=f.logs.find(x=>x.event==='RENEWAL_MY_ADS_ROSTER_PAGE_READY')?.details;check(r.found&&f.elapsed()===500&&f.scans()===2&&d?.fallbackWakeups===1&&!d?.observerAttached,'fallback not bounded');clean(f);});
  await scenario('page indicator moves before cards; old page rejected until hydration',async()=>{const f=make({pages:[['100'],['200']],online:2,navigationDelay:70,staleCardsMs:90,observerMode:'active'});const r=await f.drive(f.ops.findOwnAdById('200'));check(r.found&&r.page===2&&f.elapsed()===160&&f.clicks()===1&&f.scans()===4,'stale page or delayed transition mishandled');clean(f);});
  await scenario('repeated page times out without proving absence',()=>noAbsence(make({pages:[['100'],['200']],online:2,repeat:true,observerMode:'active'}),'page-transition-pending'));
  await scenario('duplicate explicit IDs within a page denied',()=>noAbsence(make({pages:[['100','100']],online:1,observerMode:'active'}),'roster-ids-inconsistent'));
  await scenario('online count changes across pages; absence denied',()=>noAbsence(make({pages:[['100'],['200']],online:2,countAfterPage:3,observerMode:'active'}),'online-count-mismatch'));
  await scenario('profile changes across pages; absence denied',()=>noAbsence(make({pages:[['100'],['200']],online:2,profileAfterPage:'Other',observerMode:'active'}),'wrong-profile'));
  await scenario('pagehide cancels pending readiness and cleans up',async()=>{const f=make({online:2,observerMode:'active',events:[{at:50,pagehide:true}]});await reject(f,f.ops.verifyOwnAdAbsentById('999'),'Dokumentwechsel');check(f.elapsed()===50,'cancellation delayed');});
  await scenario('platform stop cancels pending readiness and cleans up',async()=>{const f=make({online:2,observerMode:'active',events:[{at:50,platformStop:true}]});await reject(f,f.ops.verifyOwnAdAbsentById('999'),'KR_PLATFORM_ACCESS_RESTRICTED');check(f.elapsed()===50,'platform stop delayed');});
  await scenario('unstable zero restarts stability window',async()=>{const f=make({online:0,observerMode:'active',events:[{at:300,online:1},{at:600,online:0}]});const r=await f.drive(f.ops.verifyOwnAdAbsentById('999'));check(r.verified&&f.elapsed()===1800,'zero stability was not restarted');clean(f);});
  await scenario('checkout full roster uses exact shared complete coverage',async()=>{const f=make({pages:[['100'],['200']],online:2,observerMode:'active'});const r=await f.drive(f.ops.snapshotOwnAdRoster({}, {expectedProfileName:'Owner'}));check(r.complete&&r.onlineCount===2&&r.ids.join(',')==='100,200'&&r.pagesScanned===2,'checkout roster mismatch');clean(f);});
  await scenario('checkout partial roster rejects instead of complete evidence',async()=>{const f=make({pages:[['100']],online:2});await reject(f,f.ops.snapshotOwnAdRoster(),'roster-coverage-inconsistent');});
  await scenario('delete path cannot authorize absence from incomplete roster',async()=>{const f=make({online:3});await reject(f,f.ops.deleteOwnAdById('999'),'listings-pending');check(f.clicks()===0,'unexpected pagination');});
  // W7: an exact positive ID is independent of the eventually consistent online counter.
  for (const [label, online] of [['cards ahead',13],['counter ahead',15],['counter absent',null],['counter zero',0]]) {
    await scenario('W7 positive exact ID: '+label,async()=>{
      const f=make({pages:[Array.from({length:14},(_,i)=>String(100+i))],online,observerMode:'active'});
      const result=await f.drive(f.ops.findOwnAdById('113',{}, {expectedProfileName:'Owner'}));
      check(result.found===true&&result.adId==='113'&&f.elapsed()===0&&f.scans()===1&&f.clicks()===0,'exact-ID lookup waited for global count');
      clean(f);
    });
  }
  await scenario('W7 exact source still present despite stale counter',async()=>{
    const f=make({pages:[['100','200']],online:1});
    const result=await f.drive(f.ops.verifyOwnAdAbsentById('200',{}, {expectedProfileName:'Owner'}));
    check(result.verified===false&&result.adId==='200','present source not explicitly rejected');
    clean(f);
  });
  await scenario('W7 duplicate target still denied with count mismatch',async()=>{
    const f=make({pages:[['100','100']],online:0});
    await reject(f,f.ops.findOwnAdById('100',{}, {expectedProfileName:'Owner'}),'roster-ids-inconsistent');
  });
  await scenario('W7 count mismatch with no target cannot prove absence',()=>noAbsence(make({pages:[['100','200']],online:1}),'listing-count-ahead'));
  await scenario('W7 zero with target cannot bypass account binding',async()=>{
    const f=make({pages:[['100']],online:0});
    await reject(f,f.ops.findOwnAdById('100',{}, {expectedProfileName:'Other'}),'wrong-profile');
  });
  // Evaluate the authoritative shared contract directly, including malformed
  // caller data and contradictory counts not representable by the DOM fixture.
  const evaluatorModule={exports:{}};
  compileRuntime(load('src/shared/my-ads-readiness.js'),['globalThis','module'],'src/shared/my-ads-readiness.js')({},evaluatorModule);
  const evaluate=evaluatorModule.exports.evaluateMyAdsReadiness;
  const ready={isMyAdsPage:true,isProjectsTab:true,currentPage:1,profileName:'Owner',expectedOnline:2,listingCount:2,listingIds:['100','200'],hasNext:false,totalAccountAds:2};
  for(const [name,status,options,state,reason] of [
    ['non-PROJECTS page rejected', {...ready,isProjectsTab:false},{rosterScan:{expectedPage:1,priorIds:[]}},'invalid','not-projects'],
    ['invalid expected page rejected', ready,{rosterScan:{expectedPage:0,priorIds:[]}},'invalid','invalid-expected-page'],
    ['missing account not ready', {...ready,profileName:''},{rosterScan:{expectedPage:1,priorIds:[]}},'waiting','profile-pending'],
    ['invalid expected online rejected', ready,{expectedOnline:-1,rosterScan:{expectedPage:1,priorIds:[]}},'invalid','invalid-expected-online'],
    ['missing listing count not ready', {...ready,listingCount:null},{rosterScan:{expectedPage:1,priorIds:[]}},'waiting','listing-count-pending'],
    ['card count ahead of online not ready', {...ready,expectedOnline:1},{rosterScan:{expectedPage:1,priorIds:[]}},'waiting','listing-count-ahead'],
    ['malformed prior roster rejected', ready,{rosterScan:{expectedPage:1,priorIds:null}},'invalid','invalid-prior-roster'],
    ['duplicate prior IDs rejected', ready,{rosterScan:{expectedPage:1,priorIds:['300','300']}},'invalid','invalid-prior-roster'],
    ['invalid prior ID rejected', ready,{rosterScan:{expectedPage:1,priorIds:['bad']}},'invalid','invalid-prior-roster'],
    ['missing listing IDs not ready', {...ready,listingIds:null},{rosterScan:{expectedPage:1,priorIds:[]}},'waiting','roster-ids-inconsistent'],
    ['malformed listing ID not ready', {...ready,listingIds:['100','bad']},{rosterScan:{expectedPage:1,priorIds:[]}},'waiting','roster-ids-inconsistent'],
    ['contradictory total account count not ready', {...ready,totalAccountAds:1},{rosterScan:{expectedPage:1,priorIds:[]}},'waiting','roster-count-contradiction'],
    ['unknown pagination control not ready', {...ready,hasNext:null},{rosterScan:{expectedPage:1,priorIds:[]}},'waiting','roster-coverage-inconsistent'],
    ['next control after entire roster not ready', {...ready,hasNext:true},{rosterScan:{expectedPage:1,priorIds:[]}},'waiting','roster-coverage-inconsistent'],
    ['accumulated count beyond online not ready', {...ready,currentPage:2},{rosterScan:{expectedPage:2,priorIds:['300']}},'waiting','roster-coverage-inconsistent'],
    ['complete exact roster ready',ready,{expectedProfileName:'owner',rosterScan:{expectedPage:1,priorIds:[]}},'ready',null]
  ])await scenario('shared evaluator: '+name,()=>{const r=evaluate(status,options);check(r.state===state&&r.reasonCode===reason,'incorrect readiness '+JSON.stringify(r));});
  await scenario('post-delete opt-in count mismatch is inconclusive, never absence',async()=>{const f=make({pages:[['100']],online:2});const r=await f.drive(f.ops.verifyOwnAdAbsentById('999',{}, {expectedProfileName:'Owner',allowExactStatusFallback:true}));check(r.verified===false&&r.requiresExactStatus===true&&r.adId==='999'&&f.elapsed()===0,'no immediate safe fallback marker');clean(f);});
  await scenario('post-delete opt-in still rejects wrong account',async()=>{const f=make({pages:[['100']],online:2});await reject(f,f.ops.verifyOwnAdAbsentById('999',{}, {expectedProfileName:'Other',allowExactStatusFallback:true}),'wrong-profile');});
  await scenario('post-delete opt-in still rejects duplicate cards',async()=>{const f=make({pages:[['100','100']],online:3});await reject(f,f.ops.verifyOwnAdAbsentById('999',{}, {expectedProfileName:'Owner',allowExactStatusFallback:true}),'roster-ids-inconsistent');});
  await scenario('post-delete opt-in preserves present source evidence',async()=>{const f=make({pages:[['999']],online:2});const r=await f.drive(f.ops.verifyOwnAdAbsentById('999',{}, {expectedProfileName:'Owner',allowExactStatusFallback:true}));check(r.verified===false&&!r.requiresExactStatus&&r.evidence==='source-still-present','present source not rejected');clean(f);});
  // Privacy-safe projections of the four observed 2026-12-01 DOM structures.
  // Never commit the original account data, URLs, tokens, descriptions or IDs.
  const source = load('src/content/content.js');
  function detailFixture({astro=false,deleted=false,wrongAccount=false,wrongContext=false,wrongBox=false,wrongUrl=false,hiddenDeleted=false,conflict=false,expired=false,pending=false,reserved=false,preview=false,restricted=false,loading=false,duplicate=false,missingFlags=false}={}) {
    const node=(text,attrs={},children=[])=>({
      tagName:attrs.tagName||'DIV',textContent:text,hidden:attrs.hidden===true,children,
      classList:{contains:c=>(attrs.className||'').split(' ').includes(c)},
      getAttribute:k=>attrs[k]??null,parentElement:null,
      css:{display:attrs.display||'block',visibility:attrs.visibility||'visible'}
    });
    const adId='100', url='https://www.kleinanzeigen.de/s-anzeige/'+(astro?'example/':'')+(wrongUrl?'999':'100')+(astro?'-12-34':'');
    const hidden=astro?'hidden':'is-hidden';
    const badges=astro?(deleted?[node('Gelöscht •',{tagName:'SPAN',className:hiddenDeleted?hidden:''})]:[]):[
      node('Reserviert •',{tagName:'SPAN',className:reserved?'':hidden}),
      node('Gelöscht •',{tagName:'SPAN',className:deleted&&!hiddenDeleted?'':hidden})];
    const flags=Object.fromEntries(Object.entries({viewable:true,paused:reserved,pendingAd:pending,expiredAd:expired,deletedOrExpiredAd:deleted&&!conflict,preview}).map(([k,v])=>[k,[0,v]]));
    const selectors={
      '#user-email, [data-testid="logged-in-user"]':[node('angemeldet als: '+(wrongAccount?'Other':'Owner'))],
      '#ai-mode-page-context':[node(JSON.stringify({v:1,pageType:'vip',ad:{id:wrongContext?999:100}}),{type:'application/json'})],
      '#viewad-ad-id-box':[node('Anzeigen-ID '+(wrongBox?'999':'100'))],
      '#viewad-title':[node('Example',{tagName:'H1'},badges)],
      '#pvap-mngad-edit, #seller-vip-box a[href*="anzeige-bearbeiten"]':!deleted||conflict?[node('Bearbeiten',{href:'https://www.kleinanzeigen.de/p-anzeige-bearbeiten.html?adId=100'})]:[],
      'astro-island[component-url*="AppliedFeatureBadges."]':astro&&!missingFlags?[node('',{props:JSON.stringify({adStatus:[0,flags]})})]:[],
      '#viewad-product .pvap-reserved-image-veil':astro?[]:[node('Gelöscht',{className:deleted?'':hidden}),node('Reserviert',{className:reserved?'':hidden})],
      '#pvap-mngad-deactivate':!deleted?[node('Reservieren')]:[]
    };
    if(duplicate)selectors['#viewad-ad-id-box'].push(node('Anzeigen-ID 100'));
    const document={readyState:loading?'loading':'complete',body:{id:astro?'':'vap'},documentElement:{contains:()=>true},querySelectorAll:s=>selectors[s]||[]};
    const globalThis={__KR_PLATFORM_SAFETY_STOP__:restricted,getComputedStyle:n=>n.css};
    const ManagedNavigation={publicAdIdFromUrl:()=>wrongUrl?'999':adId};
    const location={href:url,origin:'https://www.kleinanzeigen.de'};
    // Execute the whole production content script, through its actual existing IPC handler.
    let listener, reply;
    globalThis.KRDeps={require:name=>name==='KRManagedNavigation'?ManagedNavigation:name==='KRMessageContractRegistry'?{route:()=>({action:'handle'})}:{}};
    const chrome={runtime:{onMessage:{addListener:fn=>{listener=fn;}},sendMessage:()=>{}}};
    compileRuntime(source,['document','globalThis','location','URL','chrome'],'src/content/content.js')(document,globalThis,location,URLClass,chrome);
    listener({type:'EXTRACT_READONLY_METADATA',statusOnly:true,expectedAdId:adId,expectedProfileName:'Owner',silentFailure:true},{},value=>{reply=value;});
    if(!reply?.ok)throw Error(reply?.error||'missing status reply');
    return reply.result;
  }
  for(const astro of [false,true])for(const deleted of [false,true])await scenario('W7 projected '+(astro?'Astro':'legacy')+' '+(deleted?'deleted':'active')+' exact status',()=>{const r=detailFixture({astro,deleted});check(r.status===(deleted?'deleted':'active')&&r.adId==='100'&&r.profileName==='Owner','incorrect exact status '+JSON.stringify(r));});
  for(const [name,opts] of [
    ['wrong account',{wrongAccount:true}],['wrong context ID',{wrongContext:true}],['wrong visible ID',{wrongBox:true}],['wrong URL',{wrongUrl:true}],['hidden deleted label',{hiddenDeleted:true}],['contradictory edit control',{conflict:true}],['expired',{astro:true,expired:true}],['pending',{astro:true,pending:true}],['reserved',{reserved:true}],['preview',{astro:true,preview:true}],['platform stop',{restricted:true}],['loading',{loading:true}],['duplicate ID box',{duplicate:true}],['missing Astro flags',{astro:true,missingFlags:true}]
  ])await scenario('W7 detail parser rejects '+name,()=>{const r=detailFixture({deleted:true,...opts});check(r.status==='unknown'&&r.evidence==='detail-inconclusive','unsafe proof '+JSON.stringify(r));});
  await scenario('W7 stale counter on earlier page does not hide exact ID on later page',async()=>{const f=make({pages:[['100'],['200']],online:1});const r=await f.drive(f.ops.findOwnAdById('200',{}, {expectedProfileName:'Owner'}));check(r.found===true&&r.page===2&&f.clicks()===1&&f.elapsed()===0,'later-page exact target blocked');clean(f);});
  await scenario('W7 earlier inconclusive roster page never authorizes absence',async()=>{const f=make({pages:[['100'],['200']],online:1,countAfterPage:2});let r;try{r=await f.drive(f.ops.verifyOwnAdAbsentById('999',{}, {expectedProfileName:'Owner'}));}catch{}check(r?.verified!==true,'incomplete roster accepted');clean(f);});
  // W8: account-bound targeted Renewal searches must be invariant to the global header count.
  for(const online of [null,0,1,7,12]) {
    await scenario('W8 exact target across pages, header '+online,async()=>{
      const f=make({pages:[['100'],['200']],online,observerMode:'active'});
      const r=await f.drive(f.ops.findOwnAdById('200',{}, {expectedProfileName:'Owner'}));
      check(r.found===true&&r.page===2&&f.elapsed()===0&&f.clicks()===1,'target search depends on header');
      clean(f);
    });
    await scenario('W8 missing target is unconfirmed, header '+online,async()=>{
      const f=make({pages:[['100']],online,observerMode:'active'});
      const r=await f.drive(f.ops.findOwnAdById('999',{}, {expectedProfileName:'Owner'}));
      check(r.found===false&&r.evidence==='exact-target-unconfirmed'&&f.elapsed()===6000,'missing target mistaken for complete absence or header-dependent timeout');
      clean(f);
    });
    await scenario('W8 post-delete always requires exact status if no source card, header '+online,async()=>{
      const f=make({pages:[['100']],online,observerMode:'active'});
      const r=await f.drive(f.ops.verifyOwnAdAbsentById('999',{}, {expectedProfileName:'Owner',allowExactStatusFallback:true}));
      check(r.verified===false&&r.requiresExactStatus===true&&r.evidence==='roster-target-unconfirmed'&&f.elapsed()===0,'roster-only or header-dependent retirement proof');
      clean(f);
    });
    await scenario('W8 pre-delete missing source is no-action candidate, header '+online,async()=>{
      const f=make({pages:[['100']],online,observerMode:'active'});
      const r=await f.drive(f.ops.deleteOwnAdById('999',{}, {expectedProfileName:'Owner'}));
      check(r.deleted===false&&r.actionTriggered===false&&r.alreadyAbsentCandidate===true&&r.evidence==='exact-target-unconfirmed'&&f.elapsed()===6000,'missing source should not depend on header or authorize action');
      clean(f);
    });
  }
  await scenario('W8 zero-card post-delete requires positive detail evidence, not zero header',async()=>{
    const f=make({pages:[[]],online:0});
    const r=await f.drive(f.ops.verifyOwnAdAbsentById('999',{}, {expectedProfileName:'Owner',allowExactStatusFallback:true}));
    check(r.verified===false&&r.requiresExactStatus===true&&r.evidence==='roster-target-unconfirmed'&&f.elapsed()===0,'zero header authorized absence');
    clean(f);
  });
  await scenario('W8 stale counter must not hide delayed exact target',async()=>{
    const f=make({pages:[['999']],online:0,hydrateAt:80,observerMode:'active'});
    const r=await f.drive(f.ops.findOwnAdById('999',{}, {expectedProfileName:'Owner'}));
    check(r.found===true&&f.elapsed()===80,'delayed exact card not found');
    clean(f);
  });
  return results;
}
module.exports=Object.assign(run,{createFixture});
if(require.main===module){
  const fs=require('node:fs'),path=require('node:path');
  run(p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8')).then(results=>{
    for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));
    if(results.some(r=>!r.pass))process.exitCode=1;
  }).catch(e=>{console.error(e);process.exitCode=1;});
}
