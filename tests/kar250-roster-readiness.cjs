'use strict';
// KAR-250 W1/W2: exact production parser/delete operations, synthetic DOM and virtual polling clock.
// No network or live account. Missing/partial roster must never prove absence.
async function run(load, URLClass=URL) {
  const results=[];
  function check(condition,message){if(!condition)throw Error(message);}
  async function scenario(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
  function fixture({pages=[[]],online=null,start=1,profile='Owner',repeat=false}={}) {
    let page=start-1,elapsed=0,scans=0,clicks=0; let timerId=0; const timers=new Map();
    function timer(fn,ms,repeat=false){const id=++timerId;timers.set(id,{fn,at:elapsed+Number(ms),ms:Number(ms),repeat});return id;}
    async function drive(p){let settled=false,value,error;Promise.resolve(p).then(v=>{settled=true;value=v},e=>{settled=true;error=e});for(let i=0;i<500;i++){for(let j=0;j<50;j++)await Promise.resolve();if(settled){if(error)throw error;return value;}const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next)throw Error('fixture stalled without timer');const [id,t]=next;elapsed=Math.max(elapsed,t.at);if(t.repeat)t.at+=t.ms;else timers.delete(id);t.fn();}throw Error('fixture timer bound exceeded');}
    const location={href:'https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS'};
    const cards=pages.map(ids=>ids.map(id=>({getAttribute:k=>k==='data-adid'?id:null,querySelector:()=>null,querySelectorAll:()=>[],textContent:'',innerText:''})));
    const document={body:{innerText:(online===null?'':online+' Anzeigen online')+' angemeldet als: '+profile+' Ausloggen'},documentElement:{},querySelectorAll(s){if(s==='[data-testid="ad-card"][data-adid]'){scans++;return cards[page]||[];}return [];},querySelector(s){if(s.includes('aria-current'))return {textContent:String(page+1)};if(s.includes('Nächste')&&page<pages.length-1)return {getAttribute:()=>null,click(){clicks++;if(!repeat)page++;}};return null;}};
    const g={KRDeps:{register(n,api){g[n]=api;}}};
    const normalize=v=>String(v||'').trim(),normalizeKey=v=>normalize(v).toLowerCase(),sleep=async ms=>{elapsed+=ms;};
    class Clock extends Date { constructor(...args){super(...(args.length?args:[elapsed]));} static now(){return elapsed;} }
    const module={exports:{}};
    new Function('globalThis','module',load('src/shared/my-ads-readiness.js'))(g,module);
    for(const file of ['inventory-roster-parser.js','inventory-readiness.js','inventory-delete-operations.js'])new Function('globalThis','document','location','URL','Date','setTimeout','clearTimeout','setInterval','clearInterval','queueMicrotask',load('src/content/'+file))(g,document,location,URLClass,Clock,(fn,ms)=>timer(fn,ms),id=>timers.delete(id),(fn,ms)=>timer(fn,ms,true),id=>timers.delete(id),fn=>Promise.resolve().then(fn));
    const roster=g.KRInventoryRosterParser.create({MY_ADS_PATH:'/m-meine-anzeigen.html',PAGE_CHANGE_TIMEOUT_MS:1000,normalize,normalizeKey,sleep});
    const readiness=g.KRInventoryReadiness.create({...roster,MyAdsReadiness:module.exports,MY_ADS_READY_TIMEOUT_MS:12000,MY_ADS_ZERO_STABILITY_MS:1200,MY_ADS_SAFETY_RECHECK_MS:1000,normalize,normalizeKey});
    const ops=g.KRInventoryDeleteOperations.create({...roster,MAX_PHASE4_PAGES:5,PAGE_CHANGE_TIMEOUT_MS:1000,waitForMyAdsReady:readiness.waitForMyAdsReady,sleep,normalize,normalizeKey,diagnostic:()=>{}});
    return {ops,roster,drive,elapsed:()=>elapsed,scans:()=>scans,clicks:()=>clicks,timers:()=>timers.size};
  }
  async function noAbsence(f){let value;try{value=await f.drive(f.ops.verifyOwnAdAbsentById('999'));}catch(e){check(!String(e.message).startsWith('fixture '),'fixture failure instead of rejection');check(f.timers()===0,'leaked readiness timer');return;}check(value?.verified!==true,'unsafe verified=true without complete roster evidence');}
  await scenario('exact target presence on complete first page',async()=>{const f=fixture({pages:[['100','200']],online:2});const r=await f.drive(f.ops.findOwnAdById('200'));check(r.found===true&&r.adId==='200','exact target missing');check(f.clicks()===0,'unnecessary page click');});
  await scenario('baseline parser empty timeout is 12 x 500ms, not authoritative zero',async()=>{const f=fixture({online:3});const r=await f.roster.waitForListings();check(r.length===0&&f.elapsed()===6000&&f.scans()===12,'legacy parser characterization changed');});
  await scenario('nonzero counter with no cards must not verify absence',()=>noAbsence(fixture({online:3})));
  await scenario('missing online counter must not verify absence',()=>noAbsence(fixture({online:null})));
  await scenario('partial last page must not verify absence',()=>noAbsence(fixture({pages:[['100']],online:2})));
  await scenario('later-page start must not verify global absence',()=>noAbsence(fixture({pages:[['999'],['100']],online:2,start:2})));
  await scenario('complete two-page roster proves absence',async()=>{const f=fixture({pages:[['100'],['200']],online:2});const r=await f.drive(f.ops.verifyOwnAdAbsentById('999'));check(r.verified===true&&r.pagesScanned===2&&f.clicks()===1,'complete roster not verified');});
  await scenario('cross-page duplicate must not verify absence',()=>noAbsence(fixture({pages:[['100'],['100','200']],online:3})));
  await scenario('explicit zero requires stabilization and releases timers',async()=>{const f=fixture({online:0});const r=await f.drive(f.ops.verifyOwnAdAbsentById('999'));check(r.verified===true&&f.elapsed()===1200&&f.timers()===0,'zero not stabilized or timers leaked');});
  await scenario('wrong expected profile cannot prove presence',async()=>{const f=fixture({pages:[['200']],online:1});let error;try{await f.drive(f.ops.findOwnAdById('200',{}, {expectedProfileName:'Other'}));}catch(e){error=e;}check(error?.reasonCode==='wrong-profile','wrong profile was not rejected by readiness');});
  return results;
}
module.exports=run;
if(require.main===module){
  const fs=require('node:fs'),path=require('node:path');
  run(p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8')).then(results=>{
    for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));
    if(results.some(r=>!r.pass))process.exitCode=1;
  }).catch(e=>{console.error(e);process.exitCode=1;});
}
