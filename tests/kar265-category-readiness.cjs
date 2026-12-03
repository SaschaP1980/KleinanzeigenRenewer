'use strict';
// KAR-265: deterministic exact-state fixtures; no browser/account/network writes.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const categoryFile='src/content/template-category-flow.js';
const fillerFile='src/content/template-filler.js';
const noop=()=>{};
const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
const target='/p-anzeige-aufgeben-schritt2.html';
const path=['Familie, Kind & Baby','Fixture-Merkmal','Fixture-Endkategorie'];
function load(source, env) {
  const module={exports:{}};
  const globals={addEventListener:noop,KRDeps:env.deps};
  new Function('globalThis','document','location','module','chrome','setTimeout','setInterval','getComputedStyle','URL',source)(
    globals,env.document,{hostname:'www.kleinanzeigen.de',pathname:target,href:'https://www.kleinanzeigen.de'+target},module,
    env.chrome,fn=>{fn();return 1;},()=>1,()=>({display:'block',visibility:'visible'}),URL);
  return module.exports;
}
function modalFixture(source, config={}) {
  const hidden={value:'0'}, activity={opens:0,clicks:[],confirms:0,polls:0,logs:[]};
  let opened=false,level=0,selected=false,hydrated=!config.delayLevels?.includes(0);
  const expected=config.path||path;
  const label=textContent=>({textContent});
  const chooser={isConnected:true,tagName:'A',textContent:'Wähle deine Kategorie',getAttribute:()=>null,
    click(){opened=true;activity.opens++;}};
  const form={querySelector:s=>s.includes('categoryId')?hidden:null,querySelectorAll:s=>s==='a,button'?[chooser]:[]};
  const btn=(name,leaf,disabled=false)=>({
    tagName:'BUTTON',isConnected:true,disabled,textContent:name,
    getAttribute:key=>key==='aria-pressed'&&leaf?String(selected):key==='aria-disabled'?String(disabled):null,
    hasAttribute:key=>key==='aria-pressed'&&leaf,
    querySelector:key=>key==='span.flex-1'?label(name):key.includes('arrowRight')&&!leaf?{}:null,
    click(){activity.clicks.push(name);if(config.noTransition===level)return;if(leaf)selected=true;else{level++;hydrated=!config.delayLevels?.includes(level);}}
  });
  const list={tagName:'UL',get children(){
    if(!hydrated||config.absentLevel===level)return [];
    const leaf=level===expected.length-1,button=btn(expected[level],leaf,config.disabledLevel===level);
    const rows=[{tagName:'LI',children:[button]}];
    if(config.duplicateLevel===level)rows.push({tagName:'LI',children:[btn(expected[level],leaf)]});
    return rows;
  }};
  const nav={querySelectorAll:()=>['Alle Kategorien',...expected.slice(0,level)].map(x=>({querySelector:()=>label(x)})),nextElementSibling:list};
  const region={querySelector:s=>s==='ul'?list:s.startsWith('nav')&&level?nav:null};
  const confirm={textContent:'Übernehmen',disabled:false,getAttribute:key=>key==='aria-disabled'?String(!selected):null,
    click(){activity.confirms++;opened=false;hidden.value=config.committedId||'22';}};
  const dialog={querySelector:()=>region,querySelectorAll:s=>s==='h2'?[label('Kategorie wählen')]:s==='footer button'?[confirm]:[]};
  const document={querySelector:s=>s==='form'?form:null,querySelectorAll:s=>s==='form'?[form]:s.startsWith('dialog')?(opened?[dialog]:[]):s==='form input[name="categoryId"]'?[hidden]:[],getElementById:()=>null};
  const deps={register:noop};
  const api=load(source,{document,deps});
  const flow=api.create({CATEGORY_PATH:'/p-kategorie-aendern.html',LEGACY_ACTION_DELAY_MS:1,INTERACTION_SETTLE_MS:1,
    CATEGORY_OPEN_LOCAL_CONFIRM_MS:1,CATEGORY_OPEN_LOCAL_RETRY_DELAY_MS:1,LOCAL_INTERACTION_ATTEMPTS_DEFAULT:2,
    clean,sleep:async()=>{},actionText:/^$/,runtimeMessage:async()=>({}),diagnostic:(_id,event,details)=>activity.logs.push({event,details}),
    visible:()=>true,visibleText:e=>clean(e?.textContent),updatePanel:noop,
    waitFor:async(getter,opts={})=>{for(let n=0;n<5;n++){const value=getter();if(value)return value;activity.polls++;if(opened&&!hydrated)hydrated=true;}
      throw new Error(opts.description||'fixture timeout');}
  });
  return {activity,run:()=>flow.setCategory({categoryId:22,categoryPath:config.storedPath||expected,dynamicAttributes:config.attributes||[]},'fixture')};
}
function fillerFixture(source,config={}) {
  const events=[],updates=[],activity={uploads:0,publish:0,paid:0};
  const node=()=>({style:{},isConnected:true,addEventListener:noop,append:noop,replaceChildren:noop,setAttribute:noop,getBoundingClientRect:()=>({width:1,height:1})});
  const title={...node(),value:''},hidden={...node(),value:config.initialId||'0'},description={...node(),value:''},price={...node(),value:''};
  const form={querySelector:s=>s.includes('title')?title:s.includes('categoryId')?hidden:s.includes('description')?description:s.includes('priceAmount')?price:null,querySelectorAll:()=>[]};
  const panel=node(),document={title:'',querySelector:s=>s==='form'?form:null,querySelectorAll:s=>s==='form'?[form]:s==='input[name="title"]'?[title]:[],getElementById:()=>panel,createElement:node,documentElement:node()};
  const session={fillId:'fixture',renewalId:'renewal-fixture',template:{categoryId:22,title:'fixture',description:'fixture',price:{value:'1'},images:config.noImages?[]:[{}],dynamicAttributes:[]}};
  const modules={
    KRPaidInsertionGuard:{},KRTemplateCategoryFlow:{create:()=>({setCategory:async()=>{if(config.fail)throw new Error('0 Treffer');if(config.pending)return{pendingNavigation:true};hidden.value=config.wrongId?'999':'22';return{confirmed:!config.unconfirmed,pendingNavigation:false};},settleAfterInteraction:async()=>{}})},
    KRTemplateFormFields:{create:()=>({setTextField:(e,v)=>{e.value=v;},chooseRadio:()=>true,fillDynamicAttributes:async()=>[],fillShipping:async()=>[],fillBuyNow:async()=>[],fillPriceType:async()=>[],fillLocation:async()=>{if(config.lateDrift)hidden.value='999';return[];}})},
    KRTemplateImageUpload:{create:()=>({uploadImages:async()=>{activity.uploads++;return{complete:true,issues:[],states:[]};}})},
    KRTemplateVerification:{create:()=>({verify:()=>[],verifyArchiveTemplate:()=>[]})},
    KRTemplatePublishFlow:{create:()=>({armPublishDetection:()=>true,paidInsertionDetection:()=>({required:!!config.paid}),stopForPaidInsertion:async()=>{activity.paid++;return{paid:true};},advanceAfterVerifiedFill:async()=>{activity.publish++;return{};}})}
  };
  const chrome={runtime:{sendMessage(msg,cb){if(msg.type==='LOG_DIAGNOSTIC_EVENT')events.push(msg);if(msg.type==='UPDATE_TEMPLATE_FILL_SESSION')updates.push(msg);
    cb({ok:true,result:msg.type==='GET_TEMPLATE_FILL_SESSION'?session:{status:msg.status,stage:msg.stage}});}}};
  const api=load(source,{document,chrome,deps:{optional:()=>null,require:n=>modules[n],register:noop}});
  return {activity,events,updates,run:()=>api.runPendingFill()};
}
async function run(categorySource,fillerSource) {
  const results=[];
  async function check(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
  for(const [name,delayLevels] of [['root hydration',[0]],['child hydration',[1]],['leaf hydration',[2]],['already ready',[]]])await check(name,async()=>{
    const f=modalFixture(categorySource,{delayLevels});const out=await f.run();
    assert.equal(out.confirmed,true);assert.deepEqual(f.activity.clicks,path);assert.equal(f.activity.opens,1);assert.equal(f.activity.confirms,1);
    assert.equal(f.activity.polls,delayLevels.length);
  });
  await check('delayed exact terminal attribute',async()=>{
    const f=modalFixture(categorySource,{delayLevels:[2],storedPath:path.slice(0,2),attributes:[{label:'Art',displayValue:path[2]}]});
    assert.equal((await f.run()).confirmed,true);assert.deepEqual(f.activity.clicks,path);assert.equal(f.activity.confirms,1);
  });
  for(const [name,config,clicks,confirms] of [
    ['permanent absence',{absentLevel:0},0,0],['duplicate exact option',{duplicateLevel:1},1,0],
    ['disabled exact option',{disabledLevel:1},1,0],['unconfirmed click no replay',{noTransition:0},1,0],
    ['wrong committed numeric ID',{committedId:'999'},3,1]])await check(name,async()=>{
    const f=modalFixture(categorySource,config);await assert.rejects(f.run());assert.equal(f.activity.clicks.length,clicks);assert.equal(f.activity.confirms,confirms);
  });
  for(const [name,config] of [['terminal category error',{fail:true}],['false confirmation despite matching ID',{unconfirmed:true}],['wrong ID after confirmation',{wrongId:true}],['late ID drift',{lateDrift:true}],['unconfirmed zero-image template',{fail:true,noImages:true}]])await check(name,async()=>{
    const f=fillerFixture(fillerSource,config),out=await f.run();assert.equal(f.activity.uploads,0);assert.equal(f.activity.publish,0);
    assert.equal(out.complete,false);assert.equal(f.updates.at(-1).status,'needs-review');assert.equal(f.updates.at(-1).stage,'verified');
    assert.equal(f.events.some(e=>e.event==='TEMPLATE_IMAGE_UPLOAD_SKIPPED_CATEGORY_UNCONFIRMED'),true);
  });
  for(const [name,config] of [['pending legacy navigation',{pending:true}],['paid guard',{paid:true}]])await check(name,async()=>{
    const f=fillerFixture(fillerSource,config),out=await f.run();assert.equal(f.activity.uploads,0);assert.equal(f.activity.publish,0);assert.equal(Boolean(out.pending||out.paid),true);
  });
  await check('confirmed category uploads and advances once',async()=>{
    const f=fillerFixture(fillerSource);const out=await f.run();assert.equal(out.complete,true);assert.equal(f.activity.uploads,1);assert.equal(f.activity.publish,1);
  });
  return results;
}
module.exports={run};
if(require.main===module)run(fs.readFileSync(categoryFile,'utf8'),fs.readFileSync(fillerFile,'utf8')).then(results=>{
  for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));
  const failed=results.filter(r=>!r.pass).length;
  console.log((results.length-failed)+'/'+results.length+' KAR-265 category readiness and upload gating');
  if(failed)process.exitCode=1;
}).catch(e=>{console.error(e);process.exitCode=1;});
