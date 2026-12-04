'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json'),scope=policy.KAR237_SCOPE;
const active=policy.assertRestoredBaselineVersion(root);
assert.ok(policy.isKAR237Version(active));
for(const v of ['2.0.9.0','2.0.9.1','2.0.10.1','2.0.11.7','2.0.12.1','2.0.13.1','2.0.14.1','2.0.15.1','2.0.16.1','2.0.17.1','2.0.18.1','2.0.19.2','2.0.20.0','2.1.0.0'])assert.equal(policy.isKAR237Version(v),false);
for(const v of ['2.0.9.1','2.0.10','2.0.10.1','2.0.11.7','2.0.12.1','2.0.13.1','2.0.14.1','2.0.15.1','2.0.16.1','2.0.17.1','2.0.18.1','2.0.19.2','2.0.20.0','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
assert.deepEqual(scope.runtimeChanges,[{"path":"manifest.json","before":"06c4b94ce149cddf335aa7c2e0ab5b15a14f9fba","after":"e1ab6378da634ae9101f576d8d96850c96b9690d"},{"path":"src/content/template-image-upload.js","before":"c0a0a6cb2fda79d4a2e3bd6b161424bba6d556e1","after":"4351840a41040d4387d3d7d279dc8863b63b0fce"}]);
for(const row of scope.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob('2.0.9.0',row.path,original),row.before);assert.equal(policy.expectedRestoredBlob('2.0.10.0',row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage('2.0.9.0',target));
assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent('2.0.9.0',target));
assert.equal(scope.performance.status,'pending');
console.log('PASS KAR-237 exact successor, two pinned paths, unchanged package membership and historical safety lineage');
