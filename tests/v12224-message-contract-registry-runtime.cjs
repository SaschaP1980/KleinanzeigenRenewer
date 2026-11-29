const root = require('node:path').resolve(__dirname, '..');
const restored = require('./kar210-historical-contract-context.cjs').isRestored(root);
const policy = require('./current-patch-policy.cjs');
const version = JSON.parse(require('node:fs').readFileSync('manifest.json','utf8')).version;
const s09=policy.isS09Version(version),s04=policy.isS04Version(version);
const assert=require('assert'),fs=require('fs'),vm=require('vm');
const deps=new Map();
const KRDeps={register(n,v){deps.set(n,v);return v;},require(n){if(!deps.has(n))throw new Error('missing '+n);return deps.get(n);}};
const ctx={globalThis:null,KRDeps,module:{exports:{}},Object,Map,Set,String};ctx.globalThis=ctx;
vm.runInNewContext(fs.readFileSync('message-contract-registry.js','utf8'),ctx,{filename:'message-contract-registry.js'});
const r=deps.get('KRMessageContractRegistry');
if (restored) {
  const crypto=require('node:crypto');
  const bytes=fs.readFileSync(require('node:path').join(root,'src/shared/message-contract-registry.js'));
  assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),policy.expectedRestoredBlob(version,'src/shared/message-contract-registry.js','cc5a72fd6614034b73f2547550aa9b3cc93e1f88'));
  for (const type of ['AUTHORIZE_AUTOMATIC_PUBLISH','GET_DIAGNOSTIC_OCCUPANCY','GET_TRASH_RETENTION_CONFIGURATION','PREVIEW_TRASH_RETENTION_CHANGE','COMMIT_TRASH_RETENTION_CHANGE']) assert.equal(r.has(type,'background'),(type==='GET_DIAGNOSTIC_OCCUPANCY' && policy.isS10Version(version)) || (s09 && ['GET_TRASH_RETENTION_CONFIGURATION','PREVIEW_TRASH_RETENTION_CHANGE','COMMIT_TRASH_RETENTION_CHANGE'].includes(type)),type);
  assert.equal(r.has('GET_NATIVE_UPDATE_STATUS','background'),!s04);
  if(s04)assert.equal(r.route('GET_NATIVE_UPDATE_STATUS','background').action,'reject');
}
let n=0; const ok=(name,fn)=>{fn();n++;console.log('PASS',name)};
ok('registry snapshot preserves v1.22.24 contract inventory',()=>{const s=JSON.parse(JSON.stringify(r.snapshot()));assert.equal(s.schemaVersion,1);const ver=JSON.parse(fs.readFileSync('manifest.json','utf8')).version;const newer=(restored && !s04) || /^1\.23\.(?:3\d|[4-9]\d|[1-9]\d{2,})$/.test(ver) || /^1\.(?:24|25)\.(?:0|[1-9]\d*)$/.test(ver);const added=newer?1:0;const publishIntent=r.has('AUTHORIZE_AUTOMATIC_PUBLISH','background')?1:0;const occupancyAdded=r.has('GET_DIAGNOSTIC_OCCUPANCY','background')?1:0;const retentionMessages=['GET_TRASH_RETENTION_CONFIGURATION','PREVIEW_TRASH_RETENTION_CHANGE','COMMIT_TRASH_RETENTION_CHANGE'];const retentionAdded=retentionMessages.filter(type=>r.has(type,'background')).length;assert.equal(retentionAdded,restored && !s09 ? 0 : 3,'exact scope-specific configurable retention contract inventory');assert.equal(s.totalTypes,102+added+publishIntent+occupancyAdded+retentionAdded);assert.deepStrictEqual(s.byTarget,{background:82+added+publishIntent+occupancyAdded+retentionAdded,content:10,'my-ads-content':7,app:3});if(newer) assert.equal(r.has('GET_NATIVE_UPDATE_STATUS','background'),true);if(publishIntent){assert.equal(r.route('AUTHORIZE_AUTOMATIC_PUBLISH','background').action,'accept');assert.equal(r.route('AUTHORIZE_AUTOMATIC_PUBLISH','content').action,'ignore');}assert.equal(typeof s.mode,'string');assert.equal(typeof s.enforcement,'boolean')});
ok('known background contract resolves for intended target',()=>{const v=r.inspect('RESET_ACTIVE_WORKFLOWS','background');assert.equal(v.registered,true);assert.equal(v.targetRegistered,true)});
ok('cross-target lookup is observable but not accepted as target contract',()=>{const v=r.inspect('RESET_ACTIVE_WORKFLOWS','content');assert.equal(v.registered,true);assert.equal(v.targetRegistered,false)});
ok('unknown contract is diagnostic data and does not throw',()=>{const v=r.inspect('UNKNOWN_TEST_MESSAGE','background');assert.equal(v.registered,false);assert.equal(v.targetRegistered,false)});
ok('background router types are covered by registry',()=>{let src=fs.readFileSync('background.js','utf8');if(require('./current-patch-policy.cjs').isS06Version(require('../manifest.json').version)){const guard="if (message?.type === 'DELETE_OWN_AD_BY_ID') throw error;";assert.equal(src.split(guard).length,2);assert.equal(r.has('DELETE_OWN_AD_BY_ID','my-ads-content'),true);src=src.replace(guard,'');}const routed=[...src.matchAll(/message\?\.type\s*===\s*['"]([A-Z0-9_]+)['"]/g)].map(m=>m[1]);for(const type of new Set(routed))assert.equal(r.has(type,'background'),true,type)});
ok('content and my-ads router types are covered by registry',()=>{for(const [file,target] of [['content.js','content'],['inventory-runner.js','my-ads-content']]){const src=fs.readFileSync(file,'utf8');const routed=[...src.matchAll(/message\?\.type\s*===\s*['"]([A-Z0-9_]+)['"]/g)].map(m=>m[1]);for(const type of new Set(routed))assert.equal(r.has(type,target),true,`${file}:${type}`)}});
console.log(`${n}/${n} PASS v1.22.24 message-contract registry runtime`);
