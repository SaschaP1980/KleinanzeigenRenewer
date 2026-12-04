'use strict';
function run(API) {
  function assert(v,m){if(!v)throw Error(m);}
  let mode='standard', blocked=false, overlay=false, mismatch=false, forced=0, sanitized=0, hitStacks=0;
  const events=[];
  function element(id){return {id,tagName:'BUTTON',disabled:false,handlers:{},addEventListener(n,f){this.handlers[n]=f;},getBoundingClientRect(){return {left:0,top:0,right:10,bottom:10,width:10,height:10};},contains(el){return el===this;},closest(s){return s==='button'||s==='#actionsAccordion'?this:null;},getAttribute(){return null;}};}
  const button=element('capture'), outside=element('overlay'), accordion=element('actionsAccordion'), primary=element('primary'), doc=element('doc');
  primary.contains=x=>x===button;accordion.contains=x=>x===button||x===accordion;accordion.querySelector=()=>null;
  doc.elementFromPoint=()=>overlay?outside:button;doc.elementsFromPoint=()=>{hitStacks++;return [button];};
  const controller=API.create({document:doc,window:{getComputedStyle(){return {pointerEvents:'auto',visibility:'visible',display:'block',opacity:'1'};}},primaryActions:primary,actionsAccordion:accordion,sidebarActionEntries:()=>[['capture',button]],actionDisableModel:()=>({disabled:blocked||mismatch,reason:blocked?'blocked':''}),attemptContext:()=>({gateAllowed:!blocked,expectedDisabled:blocked||mismatch}),diagnosticVerbosity:()=>mode,logEvent:(name,details,severity)=>{events.push({name,details,severity});},sanitizeAccordionAnimations:()=>{sanitized++;}});
  controller.install();
  const press=()=>{const event={target:button,clientX:5,clientY:5};doc.handlers.pointerdown(event);primary.handlers.pointerdown(event);};
  controller.recordSnapshot('routine');press();
  const baseline=events.length;
  if(baseline!==0)return {pass:false,routineRows:baseline,hitStacks};
  assert(sanitized===1&&hitStacks===0,'healthy pointer must still sanitize; avoid expensive hit stack');
  controller.recordSnapshot('forced',{force:true});
  assert(events.some(e=>e.name==='UI_ACTIONS_STATE_SNAPSHOT'),'forced snapshot lost');
  mismatch=true;controller.recordSnapshot('desync');
  assert(events.some(e=>e.name==='UI_ACTION_STATE_DESYNC_DETECTED'&&e.severity==='warning'),'desync warning lost');
  mismatch=false;blocked=true;button.disabled=true;press();
  assert(events.some(e=>e.name==='UI_ACTION_ATTEMPT'&&e.details.disabled),'disabled attempt lost');
  blocked=false;button.disabled=false;overlay=true;press();
  assert(events.some(e=>e.name==='UI_ACTIONS_POINTER_CAPTURE'&&e.details.possibleOverlay),'occlusion lost');
  overlay=false;mode='extended';const n=events.length;press();
  assert(events.slice(n).some(e=>e.name==='UI_ACTION_ATTEMPT')&&events.slice(n).some(e=>e.name==='UI_ACTIONS_POINTER_CAPTURE'),'Extended detail lost');
  mode='unknown';const n2=events.length;press();
  assert(events.length>n2,'unknown mode must retain detail');
  return {pass:true,routineRows:baseline,hitStacks,sanitized,retainedRows:events.length};
}
module.exports=run;
if(require.main===module){const r=run(require('../src/app/actions-diagnostics-controller.js'));console.log(JSON.stringify(r));if(!r.pass)process.exitCode=1;}
