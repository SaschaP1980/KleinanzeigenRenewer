'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json'),scope=policy.S11_SCOPE;
const active=policy.assertRestoredBaselineVersion(root);
assert.ok(policy.isS11Version(active));
assert.equal(policy.isS11Version('2.0.8.0'),false);
for(const v of ['2.0.9','2.0.9.1','2.0.10.1','2.0.11.7','2.0.12.1','2.0.13.1','2.0.14.1','2.0.15.1','2.0.16.1','2.0.17.1','2.0.18.1','2.0.19.2','2.0.20.0','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
for(const row of scope.runtimeChanges){
 const original=target.expected.find(x=>x.path===row.path)?.sha;
 assert.equal(policy.expectedRestoredBlob('2.0.8.0',row.path,original)??null,row.before);
 assert.equal(policy.expectedRestoredBlob('2.0.9.0',row.path,original),row.after);
 assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));
}
const before=policy.expectedRestoredPackage('2.0.8.0',target),after=policy.expectedRestoredPackage(active,target);
assert.deepEqual(after.filter(p=>!scope.addedRuntime.includes(p)),before);
assert.equal(before.length,123);assert.equal(after.length,125);
assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent('2.0.8.0',target).filter(p=>!scope.addedRuntime.includes(p)));
assert.equal(scope.performance.status,'pending');
console.log('PASS KAR-232 exact S11 successor scope, two new in-process owners, retained lineage, performance pending');
