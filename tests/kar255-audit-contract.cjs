'use strict';
const assert=require('node:assert/strict');
const {blob,collect,resolve,policyErrors,report}=require('../scripts/kar255-diagnostic-audit.cjs');
const file='src/content/template-filler.js';
const source="diagnostic(fillId, 'START', {id: 1});\n"+
  "diagnostic(fillId, ok ? 'DONE' : 'FAILED', {id: 1}, ok ? 'info' : 'warning');\n"+
  "diagnostic(fillId, event, {}, 'warning');\n"+
  "runtimeMessage({type:'LOG_DIAGNOSTIC_EVENT',event:'DIRECT',severity:'info',details:{}});\n"+
  "runtimeMessage({type:'STORE_GALLERY_DIAGNOSTIC',diagnostics:{}});\n"+
  "const route='LOG_DIAGNOSTIC_EVENT';\nconsole.warn('OTHER');";
const sites=collect(source,file);
assert.equal(sites.length,7);
assert.deepEqual(sites[0].event.values,['START']);
assert.deepEqual(sites[1].event.values,['DONE','FAILED']);
assert.deepEqual(sites[1].severity.values,['info','warning']);
assert.deepEqual(sites[2].event.dynamic,['event']);
assert.equal(sites[3].kind,'message');
assert.equal(sites[4].kind,'alternate');
assert.equal(sites[5].kind,'route');
assert.equal(sites[6].kind,'alternate');
const policy={sourceBlobs:{[file]:blob(source)},eventDecisions:[{file,event:'START',classification:'standard',reason:'lifecycle'}],siteDecisions:[]};
assert.equal(resolve(sites[0],policy,blob(source)).status,'reviewed');
const provisional={...policy,eventDecisions:[{...policy.eventDecisions[0],reviewStatus:'provisional'}]};
assert.equal(resolve(sites[0],provisional,blob(source)).status,'pending');
assert.equal(resolve(sites[1],policy,blob(source)).status,'pending');
assert.equal(resolve(sites[2],policy,blob(source)).classification,'standard');
assert.equal(resolve(sites[2],policy,blob(source)).status,'pending');
assert.equal(resolve(sites[3],policy,blob(source)).status,'pending');
const changed=source.replace('{id: 1}','{id: 2}');
assert.notEqual(collect(changed,file)[0].id,sites[0].id);
assert.equal(resolve(collect(changed,file)[0],policy,blob(changed)).status,'pending');
assert.equal(collect(source+'\ndiagnostic(fillId,"NEW",{});',file).length,8);
const derived=collect("retained.push({event:'INVENTORY_IMAGE_DOWNLOAD_SUMMARY', details:{}, occurrences:3});",'src/background/services/diagnostics-service.js');
assert.equal(derived.length,1);assert.equal(derived[0].kind,'derived');assert.deepEqual(derived[0].event.values,['INVENTORY_IMAGE_DOWNLOAD_SUMMARY']);
console.log('PASS KAR-255 audit AST literal/conditional/dynamic/transport/sink/derived variants and drift detection');

const exact={id:sites[2].id,classification:'standard',reviewStatus:'reviewed',reason:'fixture finite warning route'};
assert.equal(resolve(sites[2],{...policy,siteDecisions:[exact]},blob(source)).status,'reviewed');
for(const siteDecisions of [[{...exact,reviewStatus:'provisional'}],[exact,exact],[{...exact,classification:'extended'}],[{...exact,classification:'bogus'}],[{...exact,reason:''}]])
  assert.equal(resolve(sites[2],{...policy,siteDecisions},blob(source)).status,'pending');
assert.equal(resolve(sites[0],{...policy,eventDecisions:[policy.eventDecisions[0],policy.eventDecisions[0]]},blob(source)).status,'pending');
assert.equal(resolve(sites[0],{...policy,eventDecisions:[{...policy.eventDecisions[0],classification:'bogus'}]},blob(source)).status,'pending');
assert.deepEqual(policyErrors({...policy,siteDecisions:[exact]},sites),[]);
assert.ok(policyErrors({...policy,siteDecisions:[exact,exact]},sites).some(e=>e.startsWith('duplicate site')));
assert.ok(policyErrors({...policy,siteDecisions:[{...exact,id:'stale'}]},sites).some(e=>e.startsWith('stale site')));
assert.ok(policyErrors({...policy,eventDecisions:[{...policy.eventDecisions[0],event:'STALE'}]},sites).some(e=>e.startsWith('stale event')));
assert.ok(policyErrors(provisional,sites).some(e=>e.includes('provisional')));

const aliases=collect("const emit=logDiagnostic; let f; f=logDiagnostic; const { diagnostic: diag } = handlers; logDiagnostic.call(null,'info','UNKNOWN',{});",file);
assert.equal(aliases.length,4);
assert.ok(aliases.every(s=>s.kind==='route' && resolve(s,policy,blob(source)).status==='pending'));
assert.equal(collect("storageLocal.get('diagnostics');", 'src/background/services/diagnostics-service.js')[0].kind,'sink');
assert.equal(collect("storeGalleryDiagnostic('reason',{});", 'src/content/content.js')[0].kind,'route');

const full=report();
assert.equal(full.drift.length,0,JSON.stringify(full.drift));
assert.equal(full.pendingHtml.length,0);
assert.deepEqual(full.policyErrors,[]);
assert.equal(full.pending,0,JSON.stringify(full.entries.filter(s=>s.decision.status!=='reviewed').map(s=>[s.file,s.line,s.decision.reason])));
console.log('PASS KAR-255 strict source closure and fail-closed policy validation: '+full.reviewed+'/'+full.sites+' sites');
