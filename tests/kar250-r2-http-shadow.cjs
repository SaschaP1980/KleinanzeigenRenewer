'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),relative='src/background/services/remote-delete-replacement-service.js',filename=path.join(root,relative);
const source=fs.readFileSync(process.argv[2]||filename,'utf8');
assert.ok(source.includes('function inspectRenewalShadowHtml(')&&source.includes('async function measureRenewalShadowGet('),'R2 private observation helper missing');
const g={},mod={exports:{}};
const injected=source.replace(/\}\)\(\);\s*$/, 'globalThis.__r2test={inspectRenewalShadowHtml,measureRenewalShadowGet};})();');
assert.notEqual(injected,source,'private test injection anchor missing');
vm.compileFunction(injected,['globalThis','module'],{filename})(g,mod);
const {inspectRenewalShadowHtml:inspect,measureRenewalShadowGet:measure}=g.__r2test;
const load=p=>fs.readFileSync(path.join(root,p),'utf8'),flow=require('./kar250-handover-flow.cjs');
const id='1234567890',url='https://www.kleinanzeigen.de/s-anzeige/'+id;
const config="Belen.Search.ViewAdView.init({adId:'"+id+"',adExpired:false,showPausedVeil:false,showDeletedVeil:true,other:true ? 'https://example.test/a' : '',messages:{},});";
const html=(code=config)=>'<!DOCTYPE html><html><head><title>Listing</title><link rel="canonical" href="https://www.kleinanzeigen.de/s-anzeige/item/'+id+'-25-100"><script>'+code+'</script></head><body id="vap"><h1 id="viewad-title">Listing</h1><div id="viewad-ad-id-box"><ul class="items"><li>Anzeigen-ID</li><li>'+id+'</li></ul></div></body></html>';
const tests=[
 ['literal deleted',html(),'deleted-candidate'],
 ['active',html(config.replace('showDeletedVeil:true','showDeletedVeil:false')),'unknown'],
 ['paused',html(config.replace('showPausedVeil:false','showPausedVeil:true')),'unknown'],
 ['expired',html(config.replace('adExpired:false','adExpired:true')),'unknown'],
 ['missing flag',html(config.replace('adExpired:false,','')),'unknown'],
 ['duplicate key',html(config.replace('adExpired:false,','adExpired:false,adExpired:false,')),'unknown'],
 ['dynamic flag',html(config.replace('showDeletedVeil:true','showDeletedVeil:!false')),'unknown'],
 ['dynamic unrelated value',html(config.replace('messages:{}','messages:unknown()')),'unknown'],
 ['computed key',html(config.replace('showDeletedVeil:true',"['showDeletedVeil']:true")),'unknown'],
 ['spread',html(config.replace('messages:{}','...other')),'unknown'],
 ['wrong config ID',html(config.replace(id,'999')),'unknown'],
 ['wrong canonical ID',html().replace(id+'-25','999-25'),'unknown'],
 ['wrong visible ID',html().replace('<li>'+id+'</li>','<li>999</li>'),'unknown'],
 ['duplicate canonical',html().replace('<script>','<link rel="canonical" href="https://www.kleinanzeigen.de/s-anzeige/item/'+id+'-25-100"><script>'),'unknown'],
 ['duplicate init',html(config+config),'unknown'],
 ['comment init',html('// '+config+'\nvar harmless=true;'),'unknown'],
 ['string init',html('var text='+JSON.stringify(config)+';'),'unknown'],
 ['astro',html().replace('<body id="vap">','<body><astro-island></astro-island>'),'unknown'],
 ['edit conflict',html().replace('</body>','<a id="pvap-mngad-edit">Edit</a></body>'),'unknown'],
 ['reserved markup conflict',html().replace('</body>','<span class="pvap-reserved-title">Reserviert •</span></body>'),'unknown'],
 ['restriction',html().replace('<title>Listing</title>','<title>IP-Bereich vorübergehend gesperrt</title>'),'unknown'],
 ['context conflict',html().replace('</head>','<script id="ai-mode-page-context" type="application/json">{"v":1,"pageType":"vip","ad":{"id":"999"}}</script></head>'),'unknown'],
 ['valid context',html().replace('</head>','<script id="ai-mode-page-context" type="application/json">{"v":1,"pageType":"vip","ad":{"id":"'+id+'"}}</script></head>'),'deleted-candidate'],
 ['hidden title',html().replace('id="viewad-title"','id="viewad-title" hidden'),'unknown'],
 ['duplicate detail',html().replace('</body>','<div id="viewad-ad-id-box"><ul><li>Anzeigen-ID</li><li>'+id+'</li></ul></div></body>'),'unknown'],
 ['inert fake body',html().replace('<h1 id="viewad-title">Listing</h1>','<template><h1 id="viewad-title">Listing</h1></template>'),'unknown']
];
let count=0;
for(const [name,fixture,expected] of tests){assert.equal(inspect(fixture,id).status,expected,name);count++;console.log('PASS',name);}
assert.equal(inspect(tests[20][1],id).reason,'platform-restricted');
async function run(){
 const response=(body=html(),patch={})=>({status:200,url,redirected:false,headers:new Headers({'content-type':'text/html','age':'0'}),body:new Response(body).body,...patch});
 const check=async(name,fn,expected,reason)=>{let calls=0;const actual=await measure(id,async(u,o)=>{calls++;assert.equal(u,url);assert.equal(o.method,'GET');assert.equal(o.credentials,'omit');assert.equal(o.cache,'no-store');assert.equal(o.redirect,'error');assert.equal(o.referrerPolicy,'no-referrer');return fn(o);},25);assert.equal(calls,1);assert.equal(actual.status,expected,name);if(reason)assert.equal(actual.reason,reason,name);assert.ok(actual.totalMs>=0);console.log('PASS',name);count++;};
 await check('one GET',()=>response(),'deleted-candidate');
 await check('wrong response URL',()=>response(html(),{url:'https://example.test/'}),'unknown','http-or-document-mismatch');
 await check('redirect',()=>response(html(),{redirected:true}),'unknown','http-or-document-mismatch');
 await check('HTTP 429',()=>response('',{status:429}),'unknown','http-blocked');
 await check('HTTP 404',()=>response('',{status:404}),'unknown','http-or-document-mismatch');
 await check('non-HTML',()=>response('',{headers:new Headers({'content-type':'text/plain'})}),'unknown','http-or-document-mismatch');
 await check('network error',()=>{throw Error('network');},'unknown','fetch-or-decode-failed');
 await check('timeout',o=>new Promise((resolve,reject)=>o.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true})),'unknown','timeout');
 await check('body limit',()=>response('x'.repeat(4*1024*1024+1)),'unknown','body-size-limit');
 const oldId='100',oldUrl='https://www.kleinanzeigen.de/s-anzeige/'+oldId;
 const oldHtml=html().replaceAll(id,oldId);
 async function scenario(name,opts,reply,verify){
   let requests=0,activation=0;
   const f=await flow.fixture(load,{handoverPolicy:false,...opts,
     shadowFetch:async(u,o)=>{requests++;assert.equal(u,oldUrl);assert.equal(o.credentials,'omit');assert.equal(o.method,'GET');assert.equal(o.redirect,'error');assert.equal(o.cache,'no-store');
       const body=reply==='active'?oldHtml.replace('showDeletedVeil:true','showDeletedVeil:false'):reply==='blocked'?'':reply==='restriction'?oldHtml.replace('<title>Listing</title>','<title>IP-Bereich vorübergehend gesperrt</title>'):oldHtml;
       return {status:reply==='blocked'?429:200,url:oldUrl,redirected:false,headers:new Headers({'content-type':'text/html'}),body:new Response(body).body};},
     activatePlatformAccessRestriction:async()=>{activation++;}});
   const state=await f.run(),obs=state.logs.filter(x=>x.event==='RENEWAL_SOURCE_DELETE_HTTP_SHADOW'),comparison=state.logs.filter(x=>x.event==='RENEWAL_SOURCE_DELETE_HTTP_SHADOW_COMPARISON');
   verify(state,{requests,activation,obs,comparison});
   assert.ok(state.remaining.includes(99),'user tab must survive');count++;console.log('PASS',name);
 }
 await scenario('fresh BFCache pending -> one GET -> old exact detail proof -> promotion',{outcome:'bfcache',exactStatus:{}},'deleted',(s,d)=>{
   assert.deepEqual([s.deleteCount,s.proofCount,s.promotions,d.requests],[1,1,1,1]);assert.equal(d.obs[0].details.status,'deleted-candidate');assert.equal(d.comparison[0].details.comparison,'both-deleted');assert.ok(s.logs.findIndex(x=>x.event==='RENEWAL_SOURCE_DELETE_VERIFICATION_PENDING')<s.logs.findIndex(x=>x.event==='RENEWAL_SOURCE_DELETE_HTTP_SHADOW'));assert.ok(s.logs.findIndex(x=>x.event==='RENEWAL_SOURCE_DELETE_HTTP_SHADOW')<s.logs.findIndex(x=>x.event==='RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT'));
 });
 await scenario('positive HTTP candidate cannot override old active detail; no repeated GET or DELETE in recovery',{outcome:'bfcache',exactStatus:{status:'active'},attempts4:2},'deleted',(s,d)=>{assert.deepEqual([s.deleteCount,s.proofCount,s.promotions,d.requests],[1,2,0,1]);assert.equal(d.comparison[0].details.comparison,'candidate-rejected-by-authority');assert.ok(s.row.sourceDeleteVerificationPendingAt);});
 await scenario('HTTP active result cannot replace old proof; later exact proof authorizes',{outcome:'normal',exactStatus:{}},'active',(s,d)=>{assert.deepEqual([s.deleteCount,s.proofCount,s.promotions,d.requests],[1,1,1,1]);assert.equal(d.comparison[0].details.comparison,'authority-only-deleted');});
 await scenario('confirmed no final click gets no GET until successful retry',{outcome:'timeout',attempts4:2,exactStatus:{}},'deleted',(s,d)=>{assert.deepEqual([s.deleteCount,s.proofCount,s.promotions,d.requests],[2,1,1,1]);assert.equal(d.obs[0].details.attempt,2);});
 await scenario('HTTP block stops before alternative verifier',{outcome:'bfcache'},'blocked',(s,d)=>{assert.deepEqual([s.deleteCount,s.proofCount,s.promotions,d.requests],[1,0,0,1]);assert.ok(s.row.sourceDeleteVerificationPendingAt);assert.equal(d.activation,0);});
 await scenario('explicit restriction headline invokes existing safety port and stops',{outcome:'bfcache'},'restriction',(s,d)=>{assert.deepEqual([s.deleteCount,s.proofCount,s.promotions,d.requests,d.activation],[1,0,0,1,1]);});
 await scenario('candidate persistence failure never triggers HTTP shadow',{failCandidate:true},'deleted',(s,d)=>{assert.deepEqual([s.deleteCount,s.promotions,d.requests],[0,0,0]);});
 console.log('PASS '+count+'/'+count+' synthetic checks');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
