'use strict';
// A separate domain witness: sidebar telemetry, not a renewal operation.
function run(load) {
  function check(v,m){if(!v)throw Error(m);}
  let clock=2000,mode='standard',top=90;
  class Clock extends Date { constructor(...args){super(...(args.length?args:[clock]));}static now(){return clock;} }
  const events=[];
  const root={clientHeight:1000,scrollHeight:2000},body={scrollHeight:2000};
  const rect=()=>({top,bottom:top+400,height:400,left:0,width:300});
  const panel={getBoundingClientRect:rect},header={getBoundingClientRect:()=>({bottom:70,height:70})};
  const doc={documentElement:root,body,scrollingElement:root,querySelector:()=>null};
  const win={scrollY:1000,innerHeight:1000,innerWidth:1000,getComputedStyle:()=>({position:'sticky',getPropertyValue:k=>k==='--app-content-sticky-top'?'90px':''})};
  const api=load(Clock);
  const controller=api.create({window:win,document:doc,elements:{controlPanel:panel,appHeader:header},diagnosticVerbosity:()=>mode,logEvent:(name,details,severity)=>events.push({name,details,severity})});
  controller.recordSidebarDiagnostics('startup');
  if(events.length)return {pass:false,routineRows:events.length};
  // Four alternating geometry changes inside the existing detection window.
  for(const x of [92,90,92,90]) {clock+=100;top=x;controller.recordSidebarDiagnostics('scroll');}
  check(events.length===1&&events[0].name==='UI_SIDEBAR_BOTTOM_OSCILLATION_DETECTED','Standard lost anomaly or retained routine samples');
  check(events[0].details.changes.length===4,'oscillation evidence altered');
  mode='extended';clock+=200;top=95;controller.recordSidebarDiagnostics('scroll');
  check(events.some(e=>e.name==='UI_SIDEBAR_SCROLL_SAMPLE')&&events.some(e=>e.name==='UI_SIDEBAR_GEOMETRY_CHANGED'),'Extended detail lost');
  mode='unknown';clock+=200;top=90;controller.recordSidebarDiagnostics('scroll');
  check(events.filter(e=>e.name==='UI_SIDEBAR_SCROLL_SAMPLE').length===2,'unknown mode must retain detail');
  return {pass:true,routineRows:0,anomalyRows:1,extendedAndUnknownRows:events.length-1};
}
module.exports=run;
if(require.main===module){
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const source=fs.readFileSync(path.resolve(__dirname,'../src/app/app-layout-controller.js'),'utf8');
  const result=run(Date=>{let api;vm.runInNewContext(source,{Date,KRDeps:{register(name,value){if(name==='KRAppLayoutController')api=value;}}});return api;});
  console.log(JSON.stringify(result));if(!result.pass)process.exitCode=1;
}
