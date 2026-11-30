'use strict';
// KAR-243 W5: read-only projection and orchestration. No ambient tools, network or filesystem calls.
const B=s=>encodeURIComponent(s).replace(/%[0-9A-F]{2}/g,'x').length;
const issuePage=xs=>xs.filter(i=>!i.pull_request).map(i=>[
  i.number,i.title,(i.labels??[]).map(l=>typeof l==='string'?l:l.name)
    .filter(l=>/^(priority:|epic\b)/i.test(l)),i.status?.name??null,
  i.parent_issue_url??null,i.sub_issues_summary?.total??null,i.milestone?.number??null]);
const root='https://api.github.com/repos/SaschaP1980/KleinanzeigenRenewer/issues/';
function one(a,p){const f=a.filter(x=>x.startsWith(p));
  if(f.length!==1||!f[0].slice(p.length).trim())throw Error('missing/ambiguous '+p);
  return f[0].slice(p.length)}
function checkpoint(c,n,id){
  const lines=c.body.split(/\r?\n/),mark='<!-- KAR-ROLLING-COMMENT -->';
  const end=lines.indexOf('### Chat origin'),h=lines.slice(0,end);
  if(c.id!==id||c.issue_url!==root+n||lines[0]!==mark||
     lines.filter(x=>x===mark).length!==1||end<0)throw Error('canonical identity');
  const field=k=>one(h,'**'+k+':** ');
  if(field('Canonical comment ID')!==String(id)||
    field('Issue')!=='[KAR-'+n+'](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/'+n+')')
    throw Error('canonical issue/comment mismatch');
  return [id,...['Agent-State','Current phase','Last safe checkpoint','Next action',
    'Work branch / exact head','Target version / class'].map(field)];
}
function locator(c){
  const a=c.body.split(/\r?\n/),mark='<!-- KAR-LAST-WORK-LOCATOR -->';
  if(c.id!==7277324909||c.issue_url!==root+243||a[0]!==mark||a.filter(x=>x===mark).length!==1||!a.includes('## KAR last-work locator — schema 1'))throw Error('locator identity');
  const flags=['Latest substantive','Latest completed','Unfinished overflow','Unresolved'].map(k=>'- '+k+': '+one(a,'- '+k+': '));
  const rows=a.filter(x=>/^\| (Latest completed|Unfinished) —/.test(x));
  if(rows.filter(x=>x.startsWith('| Latest completed —')).length!==1||rows.length>6)throw Error('locator rows');
  return [...flags,...rows];
}
async function take(id,call,project){
  const t=Date.now();let r;
  try{r=await call()}catch(e){return {m:[id,'fetch-error',null,null,Date.now()-t],e:String(e.message??e).slice(0,200)}}
  const p=r?.result?.content??r?.result??r;
  const m=[id,'ok',B(typeof p==='string'?p:JSON.stringify(p)),B(JSON.stringify(r)),Date.now()-t];
  try{return {m,d:project(p,r)}}catch(e){m[1]='projection-error';return {m,e:String(e.message??e).slice(0,200)}}
}
function wire(rows){const o={rows,b:0};for(;;){const s=JSON.stringify(o),n=B(s);if(n===o.b)return s;o.b=n}}

const shaOk=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const dateOk=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(s)&&Number.isFinite(Date.parse(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const sized=(s,n,label)=>{check(typeof s==='string'&&B(s)<=n,'oversize/invalid '+label);return s};
const repo='SaschaP1980/KleinanzeigenRenewer';
const ciView=x=>[x.id,x.name,x.head_sha,x.status,x.conclusion,x.updated_at];
const prView=x=>[x.number,x.state,x.draft??null,x.head.ref,x.head.sha,x.base.ref,x.base.sha,x.merged??null,x.merge_commit_sha??null,x.merged_at??null];
const releaseView=x=>[x.id,x.tag_name,x.draft,x.prerelease,x.published_at];
function parseLocator(c){
  const [sub,done,overflow,unresolved,...raw]=locator(c);
  for(const s of [sub,done,overflow,unresolved])sized(s,600,'locator flag');
  check(/^- Unfinished overflow: none(?: known)?(?:;.*)?$/.test(overflow),'locator overflow');
  const ptr=s=>{const m=s.match(/: KAR-(\d+)\b/);check(m,'unsupported/non-Issue pointer; targeted verification required');return Number(m[1])};
  const rows=raw.map(line=>{
    sized(line,1800,'locator row');
    const cells=line.split('|').slice(1,-1).map(s=>s.trim());
    check(cells.length===5&&dateOk(cells[1]),'locator row shape/time');
    const match=cells[0].match(/^(Latest completed|Unfinished) — \[KAR-(\d+)\]\(https:\/\/github\.com\/SaschaP1980\/KleinanzeigenRenewer\/issues\/(\d+)\)/);
    check(match&&match[2]===match[3],'locator Issue link');
    const n=Number(match[2]);
    const links=[...cells[2].matchAll(/https:\/\/github\.com\/SaschaP1980\/KleinanzeigenRenewer\/issues\/(\d+)#issuecomment-(\d+)/g)];
    check(links.length===1&&Number(links[0][1])===n,'locator canonical link');
    return {n,completed:match[1]==='Latest completed',stamp:cells[1],commentId:Number(links[0][2]),state:cells[3],next:cells[4],evidence:cells[2]};
  });
  const nums=rows.map(x=>x.n);
  check(new Set(nums).size===nums.length,'duplicate locator task');
  const latest=ptr(sub),completed=ptr(done),last=rows.find(x=>x.n===latest);
  check(last&&rows.find(x=>x.completed)?.n===completed&&rows.every(x=>Date.parse(x.stamp)<=Date.parse(last.stamp)),'locator ordering/pointers');
  return {flags:[sub,done,overflow,unresolved],rows,latest,completed};
}
function evidenceId(text,pattern,label){
  const ids=[...new Set([...text.matchAll(pattern)].map(x=>Number(x[1])))];
  check(ids.length<=1,'ambiguous '+label);
  return ids[0]??null;
}
function exactCheckpoint(c,row){
  const cp=checkpoint(c,row.n,row.commentId);
  const sizes=[0,80,240,900,650,250,120];
  for(let i=1;i<cp.length;i++)sized(cp[i],sizes[i],'checkpoint field');
  return cp;
}
function serialize(report){let b=0;for(;;){const s=JSON.stringify({...report,b});const n=B(s);if(n===b)return s;b=n}}
function seal(report){
  let s=serialize(report);
  if(B(s)<=25000)return s;
  const reduced={status:'ESCALATE',main:report.main,runnerBlob:report.runnerBlob,
    issues:['Prepared output exceeds 25000 UTF-8 bytes; no completed bootstrap. Retrieve required evidence in bounded follow-up, do not treat omissions as PASS.'],
    attemptedBytes:B(s),ledger:report.ledger,metrics:{...report.metrics,fullPromptEmissions:0}};
  s=serialize(reduced);
  check(B(s)<=25000,'measurement ledger exceeds output limit');
  return s;
}
async function run({main,read,ledger,started,runnerBlob,lastEnd=()=>Date.now()}){
  const result={status:'ESCALATE',main,runnerBlob,issues:[],state:{},ledger};
  const state=result.state,blockTimes=[];
  const block=async calls=>{const start=Date.now();try{const results=await Promise.allSettled(calls.map(f=>f()));const bad=results.find(x=>x.status==='rejected');if(bad)throw bad.reason;return results.map(x=>x.value)}finally{blockTimes.push(Date.now()-start)}};
  const pages=async path=>{
    const all=[];
    for(let page=1;;page++){
      const rows=await read(path+(path.includes('?')?'&':'?')+'per_page=100&page='+page);
      check(Array.isArray(rows),'invalid page '+path);all.push(...rows);
      if(rows.length<100)break;
    }
    return all;
  };
  const dedup=(xs,key,label)=>{check(new Set(xs.map(key)).size===xs.length,'duplicate '+label);return xs};
  try{
    check(shaOk(main)&&shaOk(runnerBlob),'main/runner identity');
    const [prompt,m,p]=await block([()=>read('docs/INITIAL_PROMPT.md',true),()=>read('manifest.json',true),()=>read('package.json',true)]);
    check(typeof prompt.content==='string'&&shaOk(prompt.sha),'prompt identity');
    result.prompt=prompt.content;state.promptBlob=prompt.sha;
    const manifest=JSON.parse(m.content),pkg=JSON.parse(p.content);
    check(typeof manifest.version==='string'&&typeof pkg.version==='string','version metadata');
    state.version=[manifest.version,pkg.version,pkg.displayVersion??null,manifest.manifest_version??null];
    const [rawIssues,rawPrs,branches,runsObj]=await block([()=>pages('issues?state=open'),()=>pages('pulls?state=open'),()=>pages('branches'),()=>read('actions/runs?branch=main&per_page=8')]);
    const issues=dedup(rawIssues.filter(x=>!x.pull_request),x=>x.number,'Issue'),prs=dedup(rawPrs,x=>x.number,'PR');
    dedup(branches,x=>x.name,'branch');
    check(branches.find(x=>x.name==='main')?.commit?.sha===main,'main drift or missing branch');
    state.issues=issuePage(issues);
    state.branches=branches.map(x=>[x.name,x.commit.sha,x.protected??null]);
    state.prs=prs.map(prView);
    const runs=dedup(runsObj.workflow_runs,x=>x.id,'CI run');
    const ci=new Map(runs.map(x=>[x.id,x]));
    const relevant=runs.filter(x=>(x.name==='KAR CI'||x.name.startsWith('KAR CI main @ '))&&x.head_sha===main);
    check(relevant.length>0,'exact-main CI not in compact recent window; targeted verification required');
    state.mainCI=ciView(relevant[0]);
    state.activeRuns=runs.filter(x=>x.status!=='completed').map(ciView);
    const [tags,releases,latest,lraw]=await block([()=>read('git/matching-refs/tags'),()=>pages('releases'),()=>read('releases/latest'),()=>read('issues/comments/7277324909')]);
    state.tags=dedup(tags,x=>x.ref,'tag').map(x=>[x.ref,x.object.type,x.object.sha]);
    state.releases=dedup(releases,x=>x.id,'release').map(releaseView);
    check(releases.some(x=>x.id===latest.id&&x.tag_name===latest.tag_name),'Latest release/list contradiction');
    const published=releases.filter(x=>!x.draft&&x.published_at).sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at));
    state.published=published[0]?releaseView(published[0]):null;state.githubLatest=releaseView(latest);
    const loc=parseLocator(lraw);state.flags=loc.flags;
    state.latestSubstantive=loc.latest;state.latestCompleted=loc.completed;state.continuity=[];
    const issueMap=new Map(issues.map(x=>[x.number,x])),prMap=new Map(prs.map(x=>[x.number,x]));
    const getCI=async id=>{if(!ci.has(id))ci.set(id,await read('actions/runs/'+id));const x=ci.get(id);check(x?.id===id,'CI identity');return x};
    const getPR=async id=>{if(!prMap.has(id))prMap.set(id,await read('pulls/'+id));const x=prMap.get(id);check(x?.number===id,'PR identity');return x};
    for(const row of loc.rows){
      const [issue,c]=await block([()=>issueMap.has(row.n)?Promise.resolve(issueMap.get(row.n)):read('issues/'+row.n),()=>read('issues/comments/'+row.commentId)]);
      check(issue.number===row.n&&!issue.pull_request,'canonical Issue identity');
      const cp=exactCheckpoint(c,row);
      check(row.completed?issue.state==='closed'&&issue.state_reason==='completed'&&issue.status?.name==='Done'&&issue.closed_at===row.stamp:issue.state==='open','locator lifecycle contradiction');
      const ref=branches.find(x=>x.name==='work/KAR-'+row.n);
      const e=row.evidence+' '+row.state+' '+cp[3];
      const id=evidenceId(e,/\b(?:CI|run)\s+(\d{6,})\b/ig,'checkpoint CI ID');
      const prId=evidenceId(row.state+' '+cp[3],/\bPR #(\d+)\b/g,'checkpoint PR ID');
      const hashes=[...new Set(cp[3].match(/\b[a-f0-9]{40}\b/g)??[])];
      check(hashes.length===1,'ambiguous checkpoint SHA');
      const checkpointSha=hashes[0];
      let verifiedCI=null,verifiedPR=null,kind;
      if(ref){
        check(!row.completed&&ref.commit.sha===checkpointSha&&cp[5].includes(checkpointSha),'active Work HEAD contradiction');
        kind='active-work';
        if(prId){const pr=await getPR(prId);check(pr.state==='open'&&pr.head.ref===ref.name&&pr.head.sha===checkpointSha,'active PR mismatch');verifiedPR=prView(pr)}
        if(id){const x=await getCI(id);check(x.head_sha===checkpointSha,'Work CI SHA mismatch');verifiedCI=ciView(x)}
      }else if(row.completed){
        check(id,'completed checkpoint lacks exact CI reference');
        const x=await getCI(id);check(x.head_sha===checkpointSha&&x.status==='completed'&&x.conclusion==='success','completed CI contradiction');verifiedCI=ciView(x);kind='completed';
      }else{
        check(prId&&id,'branchless unfinished checkpoint needs exact merge and CI evidence');
        const [pr,x]=await block([()=>getPR(prId),()=>getCI(id)]);
        check(pr.merged===true&&pr.state==='closed'&&pr.head.ref==='work/KAR-'+row.n&&pr.merge_commit_sha===checkpointSha&&cp[5].includes(pr.head.sha),'branchless PR merge contradiction');
        check(x.head_sha===checkpointSha&&x.status==='completed'&&x.conclusion==='success','merged checkpoint CI contradiction');
        verifiedCI=ciView(x);verifiedPR=prView(pr);kind='merged-acceptance-pending';
      }
      state.continuity.push({n:row.n,title:issue.title,stamp:row.stamp,kind,lifecycle:[issue.state,issue.state_reason??null,issue.status?.name??null],comment:row.commentId,checkpointSha,checkpoint:cp,locatorNext:sized(row.next,650,'locator next action'),ci:verifiedCI,pr:verifiedPR});
    }
    const unmatched=branches.filter(x=>x.name!=='main'&&!loc.rows.some(row=>!row.completed&&x.name==='work/KAR-'+row.n));
    check(unmatched.length===0,'unclassified historical/Work refs; targeted verification required');
    check(prs.every(p=>loc.rows.some(row=>!row.completed&&p.head.ref==='work/KAR-'+row.n&&state.continuity.some(c=>c.n===row.n&&c.pr?.[0]===p.number))),'unclassified PR; targeted verification required');
    const anomalies=issues.filter(x=>x.status?.name==='In progress'&&!loc.rows.some(row=>row.n===x.number));
    state.unresolved=[];
    for(const a of anomalies){
      check(loc.flags[3].includes('KAR-'+a.number+' '),'unexpected active Issue; targeted verification required');
      const comments=await pages('issues/'+a.number+'/comments');
      check(comments.every(x=>typeof x.body==='string'&&!x.body.includes('<!-- KAR-ROLLING-COMMENT -->')),'new canonical evidence for unresolved Issue');
      state.unresolved.push([a.number,comments.length,'No canonical Rolling Comment in complete comment list; no Work ref/PR. Actual execution not established.']);
    }
    check(anomalies.length||/^-\s*Unresolved:\s*(none|none known)\b/i.test(loc.flags[3]),'stale unresolved flag; targeted verification required');
    check(ledger.length<=20&&ledger.every(x=>x[1]==='ok'),'attempt budget or read failure');
    result.status='PASS';
  }catch(e){result.issues.push(String(e.message??e).slice(0,240))}
  result.metrics={attempts:ledger.length,failed:ledger.filter(x=>x[1]==='fetch-error').length,projectionErrors:ledger.filter(x=>x[1]==='projection-error').length,
    payloadBytes:ledger.every(x=>Number.isInteger(x[2]))?ledger.reduce((a,x)=>a+x[2],0):null,
    serializedBytes:ledger.every(x=>Number.isInteger(x[3]))?ledger.reduce((a,x)=>a+x[3],0):null,
    firstToLastMs:lastEnd()-started,runnerParallelBlockTimesMs:blockTimes,rawLogs:0,writeOperations:0,
    distinctBackendFiles:ledger.filter(x=>['scripts/kar243-stage1.cjs','docs/INITIAL_PROMPT.md','manifest.json','package.json'].includes(x[0])&&x[1]==='ok').length,
    backendOpenIssueRecords:state.issues?.length??null,fullIssueBodyEmissions:0,fullRunnerEmissions:0,
    backendCheckpointComments:ledger.filter(x=>/^issues\/comments\/\d+$/.test(x[0])&&x[0]!=='issues/comments/7277324909'&&x[1]==='ok').length,
    fullPromptEmissions:result.prompt?1:0,fullRollingCommentEmissions:0,contextTokens:null,
    note:'Prepared UTF-8 bytes are not actual context or token usage; host clipping must be checked by caller.'};
  return result;
}
module.exports={B,issuePage,checkpoint,locator,take,wire,parseLocator,run,seal};
