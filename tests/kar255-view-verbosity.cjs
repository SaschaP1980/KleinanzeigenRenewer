'use strict';
// Exact app diagnostic port function, exercised with a mocked runtime transport.
async function run(source, API) {
  function check(v,m){if(!v)throw Error(m);}
  const start=source.indexOf('function logAppEvent(event, details = {}, severity =');
  const end=source.indexOf('function transientTabMessageError(',start);
  check(start>=0&&end>start,'app diagnostic port anchor missing');
  const sent=[];
  const ctl=API.create({document:{getElementById(){return null;}}}),runtimeMessage=async m=>{sent.push(m);return {logged:true};};
  const mode=value=>ctl.onDiagnosticStorageChanged({diagnosticVerbosityV1:{newValue:value}});
  mode('standard');
  const port=new Function('diagnosticsControlsController','runtimeMessage',source.slice(start,end)+';return logAppEvent;')(ctl,runtimeMessage);
  const routine=[
    ['USER_MESSAGE_HISTORY_OPENED',{count:4}],
    ['USER_INVENTORY_SEARCH_CHANGED',{queryLength:3}],
    ['USER_INVENTORY_SORT_CHANGED',{sortKey:'title',direction:'asc'}],
    ['USER_INVENTORY_SORT_DIRECTION_CHANGED',{sortKey:'title',direction:'desc'}],
    ['USER_TRASH_SORT_DIRECTION_CHANGED',{sortKey:'expiresAt',direction:'asc'}],
    ['USER_ARTICLE_DETAILS_OPENED',{inventoryId:'i',adId:'a'}],
    ['USER_ARTICLE_DETAILS_CLOSED',{inventoryId:'i',adId:'a'}],
    ['USER_TRASH_DETAILS_OPENED',{inventoryId:'i',adId:'a'}],
    ['USER_TRASH_DETAILS_CLOSED',{inventoryId:'i',adId:'a'}]
  ];
  for(const [name,details] of routine)await port(name,details);
  if(sent.length)return {pass:false,routineRows:sent.length};
  // Real user-operation and configuration events remain; unknown shape and
  // warning/error never become detail-only.
  await port('USER_VIEW_TRASH',{count:2});await port('USER_GLOBAL_LIST_VIEW_CHANGED',{mode:'compact',currentView:'trash'});
  await port('USER_DELETE_INVENTORY_CLICK',{inventoryId:'i',adId:'a'});
  await port('USER_INVENTORY_SEARCH_CHANGED',{queryLength:3,unexpected:'context'});
  await port('USER_ARTICLE_DETAILS_OPENED',{inventoryId:'i',adId:''});
  await port('USER_INVENTORY_SEARCH_CHANGED',{queryLength:3},'warning');
  await port('USER_INVENTORY_SEARCH_CHANGED',{queryLength:3},'error');
  check(sent.length===7,'Standard lost necessary or anomalous event');
  mode('extended');for(const [name,details] of routine)await port(name,details);
  check(sent.length===16,'Extended missing routine events');
  mode('unknown');await port(...routine[0]);check(sent.length===17,'unknown mode lost detail');
  return {pass:true,routineRows:0,retainedStandard:7,extendedRows:9,unknownRows:1};
}
module.exports=run;
if(require.main===module)run(require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../src/app/app.js'),'utf8'),require('../src/app/diagnostics-controls-controller.js')).then(r=>{console.log(JSON.stringify(r));if(!r.pass)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
