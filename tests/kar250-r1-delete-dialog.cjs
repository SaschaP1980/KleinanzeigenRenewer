'use strict';
// KAR-250 R1: functional polling reference, exact opener authority survives card unmount.
async function run(source, fixture) {
  const results=[];
  const check=(v,m)=>{if(!v)throw Error(m);};
  async function scenario(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
  const clean=f=>{const s=f.stats();check(!s.observers&&!s.listeners&&!s.timers,'request resources leaked');};
  async function positive(opts){const f=fixture(source,opts);const result=await f.drive(f.run());const s=f.stats();check(result.confirmed&&s.opens===1&&s.finals===1,'expected one guarded confirmation');check(s.finalAt===150&&s.observerAtOpen===0,'expected polling-only recognition at 150ms');clean(f);}
  await scenario('R1 valid new dialog survives permanent source-card unmount',()=>positive({events:[{at:30,removeCard:true}]}));
  await scenario('R1 unchanged card uses polling reference rather than observer',()=>positive({}));
  await scenario('R1 card unmount does not authorize a click without dialog',async()=>{const f=fixture(source,{delay:null,events:[{at:30,removeCard:true}]});try{await f.drive(f.run());}catch{}const s=f.stats();check(s.opens===1&&s.finals===0&&s.now>=5000&&s.now<5200,'unexpected dispatch or deadline');clean(f);});
  for(const [name,event] of [['wrong account',{profile:'Other'}],['changed page',{page:2}],['changed URL',{navigate:true}],['changed document',{replaceDocument:true}],['platform stop',{platform:true}],['pagehide',{hide:true}]])await scenario('R1 reject '+name+' after source card unmount',async()=>{const f=fixture(source,{events:[{at:30,removeCard:true},{at:40,...event}]});let error;try{await f.drive(f.run());}catch(e){error=e;}const s=f.stats();check(error&&s.opens===1&&s.finals===0,'context change did not fail closed');clean(f);});
  return results;
}
module.exports=run;
if(require.main===module)run(require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../src/content/inventory-delete-operations.js'),'utf8'),require('./kar250-delete-dialog.cjs').fixture).then(results=>{for(const r of results)console.log((r.pass?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));if(results.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
