'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/background/controllers/template-fill-controller.js'),'utf8');
const start=source.indexOf('async function completeTrashTemplateFlow('),end=source.indexOf('\nasync function getTrashTemplateFillStatus(',start);
assert.ok(start>=0&&end>start);
function fixture({stage='template-only-published',templateOnly=true,entry={},url='https://www.kleinanzeigen.de/p-anzeige-bearbeiten.html?adId=200',pendingUrl,saveFails=false,closeFails=false,missingTab=false,missingInventory=false}={}){
 const calls=[],session={fillId:'f',templateOnly,stage,status:'complete',targetTabId:42,newAdId:'200'};
 const registry={role:'template-target',lifecycleState:'active',owner:{ownerType:'trash-template',ownerId:'f',fillId:'f'},...entry};
 const context={URL,isTrashRecord:()=>false,readFillSessions:async()=>({f:session}),writeFillSessions:async()=>{if(saveFails)throw Error('save failed');calls.push('persist')},withTemplateFillMutation:fn=>fn(),broadcastInventoryChanged:()=>calls.push('broadcast'),getInventory:async()=>missingInventory?null:{adId:'200',inventoryId:'200'},tabRegistry:{get:async()=>registry},TAB_ROLES:{TEMPLATE_TARGET:'template-target'},chromeApi:{tabs:{get:async()=>{if(missingTab)throw Error('No tab with id');return {id:42,url,pendingUrl}}}},closeRegistryTab:async(id)=>{assert.equal(id,42);assert.equal(session.stage,'template-only-inventoried');assert.ok(calls.includes('persist'));calls.push('close');if(closeFails)throw Error('close failed');return {closed:true}},logDiagnostic:async()=>{},sessionCorrelationContext:()=>({})};
 const complete=vm.runInNewContext(source.slice(start,end)+'\ncompleteTrashTemplateFlow;',context);
 return {complete,calls,session};
}
const invoke=f=>f.complete({fillId:'f',adId:'200'});
test('completed published trash capture closes its exact workflow edit tab only after persistence',async()=>{const f=fixture();assert.equal(await invoke(f),true);assert.equal(f.session.stage,'template-only-inventoried');assert.ok(f.calls.includes('close'));assert.ok(f.calls.indexOf('persist')<f.calls.indexOf('close'));});
test('other navigation, foreign owner, wrong role, or pending navigation never closes the tab',async()=>{
 for(const opts of [{url:'https://example.com/'},{url:'https://kleinanzeigen.de/p-anzeige-bearbeiten.html?adId=201'},{url:'https://kleinanzeigen.de/p-anzeige-bearbeiten.html?adId=200&adId=201'},{entry:{owner:{ownerType:'trash-template',ownerId:'other',fillId:'other'}}},{entry:{role:'user'}},{entry:{lifecycleState:'gone'}},{pendingUrl:'https://example.com/'}]){
  const f=fixture(opts);assert.equal(await invoke(f),true);assert.ok(!f.calls.includes('close'));
 }
});
test('missing tab and close failure cannot undo the persisted successful inventory completion',async()=>{
 for(const opts of [{missingTab:true},{closeFails:true}]){const f=fixture(opts);assert.equal(await invoke(f),true);assert.equal(f.session.stage,'template-only-inventoried');assert.ok(f.calls.includes('persist'));}
});
test('failed terminal persistence and invalid identity never close',async()=>{const f=fixture({saveFails:true});await assert.rejects(invoke(f));assert.ok(!f.calls.includes('close'));const g=fixture();assert.equal(await g.complete({fillId:'f',adId:'201'}),false);assert.deepEqual(g.calls,[]);});
test('non-published, already finalized or missing inventory cannot start cleanup',async()=>{for(const opts of [{stage:'template-only-complete'},{stage:'template-only-inventoried'},{templateOnly:false},{missingInventory:true}]){const f=fixture(opts);assert.ok(!await invoke(f));assert.ok(!f.calls.includes('close'));}});
