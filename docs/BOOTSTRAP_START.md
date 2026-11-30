# KAR Stage-1 startup launcher (W5)

Copy the instruction and JavaScript block below together into a **new chat**, rather than giving a GitHub file URL to open first. The external launcher is intentionally the first instruction; the pinned Initial Prompt remains the canonical governance document. This is owner-authorized read-only execution of one reviewed Git blob, not a generic remote-code loader. The ChatGPT orchestration environment is not a security sandbox for evaluated repository JavaScript. The approved blob must be checked before execution; do not execute a different blob, even from main, without owner review and a new approved launcher. No GitHub writes, new credentials, web browsing, arbitrary tool access or hidden output are authorized. Do not copy the repository URL alone.

## Copy into a fresh chat

Run the following JavaScript verbatim in one GitHub-connected orchestration tool call **before any other GitHub read**. Do not open a URL or print the runner. Only the two GitHub read tools in the block are authorized. If unavailable, report the blocker; do not replace the runner with ad hoc raw reads. After the single measured output, check for clipping, follow the returned pinned Initial Prompt, report the compact Stage-1 status and, when requested, the full measurement ledger. Report any prior/outside calls or outputs as deviations; an ESCALATE result requires bounded targeted verification, never a PASS or write. Stop after Stage 1 unless a concrete task was explicitly supplied.

~~~javascript
const approvedBlob='a1f810a1841a65ec0b56b378d9b945dce4dfb671';
const repo='SaschaP1980/KleinanzeigenRenewer';
const base='https://api.github.com/repos/'+repo+'/';
const started=Date.now(),ledger=[],seen=new Set();
let main=null,last=started;
const B=s=>encodeURIComponent(s).replace(/%[0-9A-F]{2}/g,'x').length;
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const allowed=/^(git\/ref\/heads\/main|git\/matching-refs\/tags|releases\/latest|actions\/runs\?branch=main&per_page=8|actions\/runs\/[1-9]\d*|pulls\/[1-9]\d*|issues\/[1-9]\d*|issues\/comments\/[1-9]\d*|(?:issues\?state=open&|pulls\?state=open&|branches\?|releases\?|issues\/[1-9]\d*\/comments\?)per_page=100&page=[1-9]\d*)$/;
const files=new Set(['scripts/kar243-stage1.cjs','docs/INITIAL_PROMPT.md','manifest.json','package.json']);
async function read(path,file=false){
  if(!(file?sha(main)&&files.has(path):allowed.test(path)))throw Error('Read outside Stage-1 allowlist');
  if(seen.has(path))throw Error('Duplicate resource: '+path);
  if(ledger.length>=20)throw Error('20-attempt limit; targeted follow-up required');
  seen.add(path);const t=Date.now(),row=[path,'pending',null,null,null,t-started,null];ledger.push(row);
  try{
    let response;
    try{response=file?await tools.mcp__GitHub__fetch_file({repository_full_name:repo,path,ref:main}):await tools.mcp__GitHub__fetch({url:base+path})}
    catch{row[1]='fetch-error';throw Error('Read failed: '+path)}
    const p=response?.result?.content;
    try{
      if(typeof p!=='string')throw Error('Missing content');
      row[2]=B(p);row[3]=B(JSON.stringify(response));
      const d=file?{content:p,sha:response.result.sha}:JSON.parse(p);
      if(file&&!sha(d.sha))throw Error('Missing file blob');
      row[1]='ok';return d;
    }catch{row[1]='projection-error';throw Error('Invalid read response: '+path)}
  }finally{last=Date.now();row[4]=last-t;row[6]=last-started}
}
function sealFailure(message){
  const o={status:'ESCALATE',main,approvedBlob,issues:[message],ledger,
    firstToLastMs:last-started,fullPromptEmissions:0,b:0};
  for(;;){const s=JSON.stringify(o),n=B(s);if(n===o.b)return s;o.b=n}
}
let output;
try{
  const pin=await read('git/ref/heads/main');main=pin.object?.sha;
  if(!sha(main)||pin.ref!=='refs/heads/main')throw Error('Invalid main ref');
  const source=await read('scripts/kar243-stage1.cjs',true);
  if(source.sha!==approvedBlob)throw Error('Runner blob differs from owner-approved identity; stop for review');
  const module={exports:{}};
  new Function('module','exports',source.content)(module,module.exports);
  const api=module.exports;
  output=api.seal(await api.run({main,read,ledger,started,runnerBlob:source.sha,lastEnd:()=>last}));
  if(B(output)>25000)throw Error('Prepared output exceeds budget');
}catch(e){output=sealFailure(String(e.message??e).slice(0,200))}
text(output);
~~~

The ledger is `[path,status,payloadBytes,serializedConnectorBytes,callMs,startOffsetMs,endOffsetMs]`. The measured `b` is the exact UTF-8 length of the prepared output including the prompt, ledger and its self-count; not model-token telemetry. The first call starts the clock, the last actual read ends it. The launcher stops rather than silently dropping required evidence when the budget is exceeded. The runner is fetched but its source is not emitted. A tool host may still clip output; the receiving chat must independently report this, any external reads or emissions, and actual token telemetry as unavailable unless exposed. The read adapter uses an explicit repository/path allowlist. It is not a security isolation boundary for evaluated code; the owner-approved exact blob is the trust boundary. Future runner edits must update the approved launcher identity and pass the existing CI and owner merge gate. Use the same approved launcher for all three independent post-merge trials.
