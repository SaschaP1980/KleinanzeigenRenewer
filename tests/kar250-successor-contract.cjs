'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json'),scope=policy.KAR250_SCOPE;
const active=policy.assertRestoredBaselineVersion(root);
assert.equal(active,'2.0.11.0');
assert.equal(policy.isKAR250Version(active),true);
for(const v of ['2.0.10.0','2.0.10.1','2.0.11','2.0.11.1','2.0.12.0','2.1.0.0'])assert.equal(policy.isKAR250Version(v),false);
for(const v of ['2.0.10.1','2.0.11','2.0.11.1','2.0.12.0','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
for(const row of scope.runtimeChanges){
 const original=target.expected.find(x=>x.path===row.path)?.sha;
 assert.equal(policy.expectedRestoredBlob('2.0.10.0',row.path,original),row.before);
 assert.equal(policy.expectedRestoredBlob(active,row.path,original),row.after);
 assert.equal(blob(read(row.path)),row.after);
}
assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage('2.0.10.0',target));
assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent('2.0.10.0',target));
assert.equal(blob(read('src/content/template-image-upload.js')),policy.KAR237_SCOPE.runtimeChanges.find(r=>r.path==='src/content/template-image-upload.js').after);
assert.equal(scope.performance.status,'pending');
console.log('PASS KAR-250 exact successor, pinned runtime paths, unchanged image upload, package membership and historical safety lineage');
