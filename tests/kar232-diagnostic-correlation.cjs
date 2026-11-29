'use strict';
// Same behavior contract for the historical owner and extracted service.
function load(background,service,storage){
  function one(re){const m=[...background.matchAll(re)];if(m.length!==1)throw Error('Missing/duplicate '+re);return m[0][0];}
  function declaration(name){
    const start=one(new RegExp('^(?:async )?function '+name+'\\(','gm'));
    const i=background.indexOf(start),end=background.indexOf('\n}',i);
    if(end<0)throw Error('Unterminated '+name);
    return background.slice(i,end+2);
  }
  const fields=one(/^const CORRELATION_CONTEXT_FIELDS = Object\.freeze\(\[[\s\S]*?\]\);/gm);
  const keys=['RENEWAL_SESSIONS_KEY','MASS_RENEWAL_BATCH_KEY','ARCHIVE_INSERTION_SESSIONS_KEY'].map(k=>one(new RegExp('^const '+k+' = "[^"]+";','gm')));
  const shared=[fields,...keys,declaration('correlationContext')].join('\n');
  const chrome={storage:{local:storage}};
  if(!service)return new Function('chrome',shared+'\n'+declaration('correlationContextFromBindings')+'\n'+declaration('resolveClientDiagnosticCorrelation')+'\nreturn resolveClientDiagnosticCorrelation;')(chrome);
  if(/^function correlationContextFromBindings\(|^async function resolveClientDiagnosticCorrelation\(/m.test(background))throw Error('Duplicate background implementation');
  if(!background.split('\n')[0].includes('"services/diagnostic-correlation-service.js"'))throw Error('Missing importScripts');
  const bind=one(/^const DiagnosticCorrelationService = KRDeps\.require\('KRDiagnosticCorrelationService'\);/gm);
  const compose=one(/^const \{ resolveClientDiagnosticCorrelation \} = DiagnosticCorrelationService\.create\(\{[\s\S]*?\n\}\);/gm);
  const registry=new Map();
  const deps={register(name,value){if(registry.has(name))throw Error('Duplicate '+name);registry.set(name,value);},require(name){if(!registry.has(name))throw Error('Missing '+name);return registry.get(name);}};
  new Function('globalThis',service)({KRDeps:deps});
  if(registry.size!==1||!registry.has('KRDiagnosticCorrelationService'))throw Error('Unexpected provider');
  return new Function('chrome','KRDeps',shared+'\n'+bind+'\n'+compose+'\nreturn resolveClientDiagnosticCorrelation;')(chrome,deps);
}
const keys=['bulkInventoryRun','templateFillSessions','renewalSessionsV1','massRenewalBatchV1','archiveInsertionSessionsV1'];
const fixture={
  bulkInventoryRun:{bulkRunId:'b',workerTabId:77,metadataTabId:78,sourceTabId:79},
  templateFillSessions:{f:{fillId:'f',renewalId:'r',targetTabId:77},f2:{fillId:'f2',renewalId:'r2',targetTabId:88}},
  renewalSessionsV1:{r:{renewalId:'r',fillId:'f',massBatchId:'batch'},r2:{renewalId:'r2',fillId:'f2'}},
  massRenewalBatchV1:{batchId:'batch',items:[{renewalId:'r',operationId:'op'}]},
  archiveInsertionSessionsV1:{a:{archiveInsertionId:'a',targetTabId:99,operationId:'ao'}}
};
const cases=[
  ['known operation',{context:{operationId:' known ',fillId:'f'},details:{operationId:'wrong'}},{tab:{id:77}},fixture,false,{operationId:'known',fillId:'f'},0],
  ['details operation',{details:{operationId:'detail'}},{},fixture,false,{operationId:'detail'},0],
  ['fill/mass/bulk',{context:{fillId:'f'}},{tab:{id:77}},fixture,false,{operationId:'op',renewalId:'r',fillId:'f',bulkRunId:'b',massBatchId:'batch'},1],
  ['renewal',{context:{renewalId:'r2'}},{},fixture,false,{renewalId:'r2',fillId:'f2'},1],
  ['archive tab',{}, {tab:{id:99}},fixture,false,{operationId:'ao',archiveInsertionId:'a'},1],
  ['archive ID',{context:{archiveInsertionId:'a'}},{},fixture,false,{operationId:'ao',archiveInsertionId:'a'},1],
  ['bulk metadata',{}, {tab:{id:78}},fixture,false,{bulkRunId:'b'},1],
  ['bulk source',{}, {tab:{id:79}},fixture,false,{bulkRunId:'b'},1],
  ['unknown tab',{}, {tab:{id:100}},fixture,false,{},1],
  ['failed read',{context:{fillId:'f'}},{tab:{id:77}},fixture,true,{fillId:'f'},1],
  ['missing data',{context:{fillId:' absent ',unknown:'ignore'}},{},undefined,false,{fillId:'absent'},1],
  ['null inputs',null,null,{},false,{},1]
];
const sorted=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b)));
function equal(a,b,label){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(label+': '+JSON.stringify(a)+' != '+JSON.stringify(b));}
async function run(background,service){
  const results=[];
  for(const [name,message,sender,data,deny,expected,count] of cases){
    const reads=[];let writes=0;
    const storage={get:async k=>{reads.push([...k]);if(deny)throw Error('fixture');return data;},set:async()=>{writes++;throw Error('unexpected write');},remove:async()=>{writes++;throw Error('unexpected remove');},clear:async()=>{writes++;throw Error('unexpected clear');}};
    const resolve=load(background,service,storage);
    equal(reads.length,0,name+' init reads');
    const actual=await resolve(message,sender);
    equal(sorted(actual),sorted(expected),name+' result');
    equal(reads,Array.from({length:count},()=>keys),name+' read trace');
    equal(writes,0,name+' writes');
    results.push({name,actual:sorted(actual),reads});
  }
  return results;
}
module.exports={run,load};
if(require.main===module){
  const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
  const read=p=>fs.readFileSync(path.join(root,p),'utf8'),file='src/background/services/diagnostic-correlation-service.js';
  run(read('src/background/background.js'),fs.existsSync(path.join(root,file))?read(file):null)
    .then(results=>console.log('PASS KAR-232: '+results.length+' behavioral cases, exact read counts/keys, zero writes'))
    .catch(error=>{console.error(error);process.exitCode=1;});
}
