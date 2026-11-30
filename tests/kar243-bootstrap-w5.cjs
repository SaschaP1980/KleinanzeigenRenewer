'use strict';
// KAR-243 W5: exercise the exact executable runner and launcher, not an LLM.
async function check(api, launch, approved, runnerSource) {
  let n=0;
  const ok=(v,m)=>{if(!v)throw Error(m);n++};
  ok(api&&typeof api.run==='function'&&typeof api.seal==='function','W5 executable runner missing');
  const main='a'.repeat(40), prev='b'.repeat(40), work='c'.repeat(40), url='https://api.github.com/repos/SaschaP1980/KleinanzeigenRenewer/';
  const big='HISTORICAL_SENTINEL'.repeat(5000);
  const marker='<!-- KAR-ROLLING-COMMENT -->';
  function rc(num,id,cp,phase,ref){return {id,issue_url:url+'issues/'+num,body:[marker,
    '**Issue:** [KAR-'+num+'](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/'+num+')',
    '**Canonical comment ID:** '+id,'**Agent-State:** STOPPED','**Current phase:** '+phase,
    '**Last safe checkpoint:** '+cp,'**Next action:** review','**Work branch / exact head:** '+ref,
    '**Target version / class:** 2.0.9.0 unchanged','### Chat origin',big].join('\n')}}
  function loc(){return {id:7277324909,issue_url:url+'issues/243',body:[
    '<!-- KAR-LAST-WORK-LOCATOR -->','## KAR last-work locator — schema 1',
    '- Latest substantive: KAR-243 (merged)','- Latest completed: KAR-234.',
    '- Unfinished overflow: none known','- Unresolved: KAR-14 has native In progress without a Work ref, PR or canonical Rolling Comment;',
    '| Latest completed — [KAR-234](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/234) Completed | 2026-11-30T11:28:09Z | [Rolling Comment](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/234#issuecomment-2340), [main CI 12345678](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/12345678) | Closed/completed; '+prev+' | None |',
    '| Unfinished — [KAR-243](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/243) W5 | 2026-11-30T12:38:15Z | [Rolling Comment](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/243#issuecomment-2430) | In progress; PR #247 merged; main '+main+'; CI 12345679 SUCCESS | review |'
  ].join('\n')}}
  const run=(id,head,stamp)=>({id,name:'KAR CI main @ '+head,head_sha:head,status:'completed',conclusion:'success',updated_at:stamp});
  const data={
    'docs/INITIAL_PROMPT.md':'CORE GOVERNANCE PROMPT',
    'manifest.json':JSON.stringify({version:'2.0.9.0',manifest_version:3,unrelated:big}),
    'package.json':JSON.stringify({version:'2.0.9',displayVersion:'2.0.9.0',unrelated:big}),
    'issues?state=open&per_page=100&page=1':[{number:243,title:'[KAR-243] W5',status:{name:'In progress'},state:'open',labels:[{name:'priority: high'}],body:big},{number:14,title:'[KAR-14] Unknown',state:'open',status:{name:'In progress'},labels:[],body:big},{number:99,pull_request:{},body:big}],
    'pulls?state=open&per_page=100&page=1':[],
    'branches?per_page=100&page=1':[{name:'main',commit:{sha:main},protected:true}],
    'actions/runs?branch=main&per_page=8':{workflow_runs:[run(12345679,main,'2026-11-30T12:38:15Z'),run(12345678,prev,'2026-11-30T11:20:00Z')]},
    'git/matching-refs/tags':[{ref:'refs/tags/v2.0.8.0',object:{type:'tag',sha:prev}}],
    'releases?per_page=100&page=1':[{id:1,tag_name:'v2.0.8.0',draft:false,prerelease:false,published_at:'2026-11-29T21:09:29Z',body:big}],
    'releases/latest':{id:1,tag_name:'v2.0.8.0',draft:false,prerelease:false,published_at:'2026-11-29T21:09:29Z',body:big},
    'issues/comments/7277324909':loc(),
    'issues/234':{number:234,state:'closed',state_reason:'completed',status:{name:'Done'},title:'[KAR-234] Completed',closed_at:'2026-11-30T11:28:09Z',body:big},
    'issues/comments/2340':rc(234,2340,'Final main '+prev+' CI 12345678 GREEN','COMPLETE','retired'),
    'issues/comments/2430':rc(243,2430,main+' / PR #247 merged; exact-main CI 12345679 SUCCESS','W5 MAIN_CI_GREEN','work/KAR-243 / '+work),
    'pulls/247':{number:247,state:'closed',merged:true,merged_at:'2026-11-30T12:35:58Z',merge_commit_sha:main,head:{ref:'work/KAR-243',sha:work},base:{ref:'main',sha:prev}},
    'issues/14/comments?per_page=100&page=1':[],
  };
  async function trial(change={}) {
    const d={...data,...change},ledger=[['git/ref/heads/main','ok',12,20,1],['scripts/kar243-stage1.cjs','ok',100,110,1]],seen=new Set();
    const read=async(path,file=false)=>{if(seen.has(path))throw Error('duplicate read');seen.add(path);if(!(path in d))throw Error('unexpected resource '+path);const v=d[path];ledger.push([path,'ok',api.B(JSON.stringify(v)),api.B(JSON.stringify(v)),1]);return file?{content:v,sha:prev}:v};
    const report=await api.run({main,read,ledger,started:Date.now(),runnerBlob:approved||prev});
    return {report,ledger,seen};
  }
  const good=await trial(),g=good.report;
  ok(g.status==='PASS','ordinary run must PASS: '+JSON.stringify(g.issues));
  ok(g.prompt==='CORE GOVERNANCE PROMPT','single mandatory prompt');
  ok(g.state.issues.length===2,'registry complete, PR excluded');
  ok(g.state.continuity.length===2,'completed and unfinished verified');
  ok(g.state.flags.some(x=>x.includes('KAR-14')),'known unresolved preserved');
  ok(!JSON.stringify(g).includes('HISTORICAL_SENTINEL'),'no historical payload leakage');
  ok(g.ledger.length===good.ledger.length&&good.ledger.length<=20,'complete bounded attempts');
  ok(!good.seen.has('docs/GITHUB_HOWTO.md'),'no extra normative read');
  const s=api.seal(g),p=JSON.parse(s);
  ok(p.b===api.B(s)&&p.b<=25000,'pre-emission total byte check including ledger');
  ok(s.split('CORE GOVERNANCE PROMPT').length===2,'no duplicate prompt emission');
  const over=JSON.parse(api.seal({...g,prompt:big}));
  ok(over.status==='ESCALATE'&&over.attemptedBytes>25000&&!JSON.stringify(over).includes('HISTORICAL_SENTINEL'),'over-budget report refuses bulk output, not synthetic PASS');
  const broken=await trial({'branches?per_page=100&page=1':[{name:'main',commit:{sha:prev}}]});
  ok(broken.report.status==='ESCALATE','main drift fails closed');
  const malformed=await trial({'issues/comments/2430':{...data['issues/comments/2430'],body:marker+'\n'+big}});
  ok(malformed.report.status==='ESCALATE','malformed canonical checkpoint fails closed');
  const badPr=await trial({'pulls/247':{...data['pulls/247'],merged:false}});
  ok(badPr.report.status==='ESCALATE','unmerged PR cannot be claimed merged');
  const noCi=await trial({'actions/runs?branch=main&per_page=8':{workflow_runs:[{...run(12345679,main,'2026-11-30T12:38:15Z'),conclusion:'failure'},run(12345678,prev,'2026-11-30T11:20:00Z')]}});
  ok(noCi.report.status==='ESCALATE','non-GREEN CI cannot establish accepted checkpoint');
  const dup=await trial({'issues/comments/7277324909':{...loc(),body:loc().body+'\n- Latest substantive: KAR-234'}});
  ok(dup.report.status==='ESCALATE','duplicate locator flag fails closed');
  const overflow=await trial({'issues/comments/7277324909':{...loc(),body:loc().body.replace('none known','1 unfinished omitted')}});
  ok(overflow.report.status==='ESCALATE','overflow requires further verification');
  const newWork=await trial({'branches?per_page=100&page=1':[{name:'main',commit:{sha:main}},{name:'work/KAR-99',commit:{sha:work}}]});
  ok(newWork.report.status==='ESCALATE','unclassified work ref requires escalation');
  const knownUnexpected=await trial({'issues/14/comments?per_page=100&page=1':[{id:5,body:marker}]});
  ok(knownUnexpected.report.status==='ESCALATE','new canonical evidence invalidates unresolved assumption');
  const largeCheckpoint=await trial({'issues/comments/2430':rc(243,2430,big,'W5 MAIN_CI_GREEN','retired')});
  ok(largeCheckpoint.report.status==='ESCALATE'&&!JSON.stringify(largeCheckpoint.report).includes('HISTORICAL_SENTINEL'),'oversize field rejected without leaking history');
  ok(typeof launch==='string'&&launch.includes('approvedBlob')&&launch.includes(approved),'launcher pins approved blob');
  if(runnerSource){
    const block=launch.match(/~~~javascript\n([\s\S]*?)\n~~~/)?.[1];
    ok(block,'copyable executable launcher');
    const toolCalls=[],emitted=[];
    const fakeTools={
      mcp__GitHub__fetch:async({url:request})=>{const key=request.slice(url.length);toolCalls.push(key);if(key==='git/ref/heads/main')return {result:{content:JSON.stringify({ref:'refs/heads/main',object:{sha:main}})}};if(!(key in data))throw Error('unexpected GET');return {result:{content:JSON.stringify(data[key])}}},
      mcp__GitHub__fetch_file:async({repository_full_name,path,ref})=>{toolCalls.push(path);if(repository_full_name!=='SaschaP1980/KleinanzeigenRenewer'||ref!==main)throw Error('wrong file pin');return {result:{content:path==='scripts/kar243-stage1.cjs'?runnerSource:data[path],sha:path==='scripts/kar243-stage1.cjs'?approved:prev}}}
    };
    const execute=source=>new Function('tools','text','return (async()=>{'+source+'\n})()')(fakeTools,x=>emitted.push(x));
    await execute(block);
    const out=JSON.parse(emitted[0]);
    ok(emitted.length===1&&out.status==='PASS','real launcher fixture single output: '+JSON.stringify(out.issues));
    ok(toolCalls[0]==='git/ref/heads/main'&&toolCalls[1]==='scripts/kar243-stage1.cjs','pin before runner before prompt');
    ok(toolCalls.length===out.ledger.length&&out.ledger.every(x=>x[1]==='ok'&&Number.isInteger(x[5])&&Number.isInteger(x[6])),'all launcher reads and offsets recorded');
    ok(out.b===api.B(emitted[0])&&out.b<=25000&&!emitted[0].includes('HISTORICAL_SENTINEL'),'bounded actual emitted fixture text');
    ok(new Set(toolCalls).size===toolCalls.length,'no repeated resource');
    toolCalls.length=0;emitted.length=0;
    await execute(block.replace(approved,'f'.repeat(40)));
    const wrong=JSON.parse(emitted[0]);
    ok(wrong.status==='ESCALATE'&&toolCalls.length===2&&!wrong.prompt&&wrong.ledger.length===2,'unapproved blob refuses before executing or reading prompt');
  }
  return n;
}
module.exports={check};
if(require.main===module){
  const fs=require('node:fs'),path=require('node:path');
  const base=path.resolve(__dirname,'..');
  const api=require('../scripts/kar243-stage1.cjs');
  const launch=fs.readFileSync(path.join(base,'docs/BOOTSTRAP_START.md'),'utf8');
  const approved=launch.match(/const approvedBlob='([a-f0-9]{40})'/)?.[1];
  const source=fs.readFileSync(path.join(base,'scripts/kar243-stage1.cjs'));
  const computed=require('node:crypto').createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex');
  if(computed!==approved)throw Error('launcher approved blob does not match checked-in runner');
  check(api,launch,approved,source.toString('utf8')).then(n=>console.log('PASS KAR-243 W5 '+n+' deterministic execution assertions')).catch(e=>{console.error(e);process.exitCode=1});
}
