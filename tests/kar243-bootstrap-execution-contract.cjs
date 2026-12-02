'use strict';
// KAR-243 W4: actual shared projection helpers + normative contract.
// No connector, credentials or runtime dependency; not an LLM execution test.
async function check(initial, how, gate, api) {
  let n=0;
  const ok=(v,msg)=>{if(!v)throw Error(msg);n++};
  const eq=(a,b,msg)=>ok(JSON.stringify(a)===JSON.stringify(b),msg);
  const s=initial.split('## 2. Stage 1')[1]?.split('## 3. Stage 2')[0]||'';
  ok(api&&['B','issuePage','checkpoint','locator','take','wire'].every(k=>typeof api[k]==='function'),'W4 shared bounded read/projection helper missing');
  const {B,issuePage,checkpoint,locator,take,wire}=api;
  eq(B('Aä😀'),7,'UTF-8 length, not JS code units');
  const large='PRIVATE_BODY_SENTINEL'.repeat(10000);
  const page=issuePage([{number:42,title:'[KAR-42] Test',labels:[{name:'priority: high'},{name:'epic: X'},{name:'unrelated'}],status:{name:'In progress'},body:large,parent_issue_url:'parent',sub_issues_summary:{total:2},milestone:{number:3}},{number:43,pull_request:{},body:large},{number:44,title:'Unknown',labels:[],body:large}]);
  eq(page.length,2,'exclude PRs without dropping actual Issues');
  eq(page[0],[42,'[KAR-42] Test',['priority: high','epic: X'],'In progress','parent',2,3],'preserve identity/status/relationship fields');
  eq(page[1][3],null,'unknown status stays unknown');
  const epicPage=issuePage([{number:22,title:'[EPIC-22] Epic delivery',labels:[],sub_issues_summary:{total:2},body:large},{number:23,title:'[EPIC-23] PR',pull_request:{},body:large}]);
  eq(epicPage,[[22,'[EPIC-22] Epic delivery',[],null,null,2,null]],'KAR-24 W9 numbered Epic discovery preserves title and child relationship, excludes PR');
  ok(!JSON.stringify(page).includes('PRIVATE_BODY_SENTINEL'),'no unrelated body leakage');
  const url='https://api.github.com/repos/SaschaP1980/KleinanzeigenRenewer/issues/42';
  const body=['<!-- KAR-ROLLING-COMMENT -->','**Issue:** [KAR-42](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/42)','**Canonical comment ID:** 123','**Agent-State:** STOPPED','**Current phase:** GREEN','**Last safe checkpoint:** exact evidence','**Next action:** review','**Work branch / exact head:** work/KAR-42 / abc','**Target version / class:** 2.0.9.0','### Chat origin',large,'- PR: #99','- Current blockers: none'].join('\n');
  const c={id:123,issue_url:url,body};
  const cp=checkpoint(c,42,123);
  ok(JSON.stringify(cp).includes('exact evidence'),'retain checkpoint evidence');
  ok(JSON.stringify(cp).includes('review'),'retain next safe action');
  ok(!JSON.stringify(cp).includes('PRIVATE_BODY_SENTINEL'),'canonical history not emitted');
  for(const bad of [{...c,id:124},{...c,issue_url:url+'0'},{...c,body:body.replace('**Canonical comment ID:** 123','**Canonical comment ID:** 124')},{...c,body:body+'\n<!-- KAR-ROLLING-COMMENT -->'},{...c,body:body.replace('**Last safe checkpoint:** exact evidence','')}]){
    let rejected=false;try{checkpoint(bad,42,123)}catch{rejected=true}ok(rejected,'reject malformed or mismatched canonical evidence');
  }
  const lb=['<!-- KAR-LAST-WORK-LOCATOR -->','## KAR last-work locator — schema 1','- Latest substantive: KAR-42','- Latest completed: KAR-41','- Unfinished overflow: none','- Unresolved: none','| Latest completed — KAR-41 | evidence |','| Unfinished — KAR-42 | evidence |',large].join('\n');
  const lc={id:7277324909,issue_url:'https://api.github.com/repos/SaschaP1980/KleinanzeigenRenewer/issues/243',body:lb};
  const lp=locator(lc);
  ok(lp.includes('- Latest substantive: KAR-42')&&lp.includes('- Latest completed: KAR-41'),'both latest locator pointers survive projection');
  ok(lp.includes('| Unfinished — KAR-42 | evidence |'),'unfinished row survives');
  ok(!JSON.stringify(lp).includes('PRIVATE_BODY_SENTINEL'),'locator unrelated text not emitted');
  for(const bad of [{...lc,id:1},{...lc,issue_url:url},{...lc,body:lb.replace('schema 1','schema 2')},{...lc,body:lb.replace('- Latest completed: KAR-41','')},{...lc,body:lb+'\n- Latest substantive: KAR-43'},{...lc,body:lb+'\n<!-- KAR-LAST-WORK-LOCATOR -->'},{...lc,body:lb+'\n'+Array.from({length:5},(_,i)=>'| Unfinished — KAR-'+(50+i)+' | evidence |').join('\n')}]){
    let rejected=false;try{locator(bad)}catch{rejected=true}ok(rejected,'invalid locator identity/flags/bounds escalate');
  }
  const a=await take('issues',async()=>({result:{content:JSON.stringify([{number:1,title:'T',body:large}])}}),p=>issuePage(JSON.parse(p)));
  eq(a.m[1],'ok','successful attempt ledger');
  ok(a.m[2]>100000 && a.m[3]>=a.m[2],'raw and serialized byte counts distinguished');
  ok(!JSON.stringify(a).includes('PRIVATE_BODY_SENTINEL'),'take retains projection, not full response');
  const b=await take('failure',async()=>{throw Error('fetch failed')},p=>p);
  eq(b.m[1],'fetch-error','failed attempt counted');
  eq(b.m[2],null,'unavailable bytes not zero');
  const d=await take('bad projection',async()=>({result:{content:'{}'}}),()=>{throw Error('missing identity')});
  eq(d.m[1],'projection-error','projection error distinguished');
  eq(d.m[2],2,'successful fetch byte count survives projection error');
  const w=wire([a,b,d]);const out=JSON.parse(w);
  eq(out.b,B(w),'self-inclusive emitted UTF-8 bytes');
  eq(out.rows.length,3,'every attempt retained');
  ok(B(w)<2000,'large backend body never emitted');
  for(const phrase of ['pin main before reading the prompt','emit each immutable document once','git/matching-refs/tags','branches?per_page=100','25000 UTF-8 bytes','20 logical attempts','zero failed','zero repeated','zero clipped','zero full Rolling Comment','three independent fresh-chat','not actual context','no routine HOWTO read','never omit required evidence','first-to-last','concise state report'])ok(s.toLowerCase().includes(phrase.toLowerCase()),'missing W4 execution rule: '+phrase);
  ok(how.includes('W4 execution discipline')&&how.includes('prepared-output proxy'),'HOWTO reconciliation');
  ok(gate.includes('node tests/kar243-bootstrap-execution-contract.cjs'),'existing mandatory coverage gate invokes W4');
  return n;
}
module.exports={check};
if(require.main===module){
  const fs=require('node:fs'),path=require('node:path');
  const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
  check(read('docs/INITIAL_PROMPT.md'),read('docs/GITHUB_HOWTO.md'),read('scripts/coverage-gate.sh'),require('../scripts/kar243-stage1.cjs'))
    .then(n=>console.log('PASS KAR-243 W4 '+n+' projection and execution-contract assertions'))
    .catch(e=>{console.error(e);process.exitCode=1});
}
