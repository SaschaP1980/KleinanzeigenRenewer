'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json'),scope=policy.KAR250_SCOPE;
const active=policy.assertRestoredBaselineVersion(root);
assert.ok(['2.0.11.0','2.0.11.1'].includes(active));
assert.equal(policy.isKAR250Version(active),true);
for(const v of ['2.0.10.0','2.0.10.1','2.0.11','2.0.11.2','2.0.12.0','2.1.0.0'])assert.equal(policy.isKAR250Version(v),false);
for(const v of ['2.0.10.1','2.0.11','2.0.11.2','2.0.12.0','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
for(const row of scope.runtimeChanges){
 const original=target.expected.find(x=>x.path===row.path)?.sha;
 assert.equal(policy.expectedRestoredBlob('2.0.10.0',row.path,original),row.before);
 assert.equal(policy.expectedRestoredBlob('2.0.11.0',row.path,original),row.after);
 const expected=active==='2.0.11.1'&&row.path==='manifest.json'?policy.KAR250_HOTFIX.runtimeChanges[0].after:row.after;
 assert.equal(policy.expectedRestoredBlob(active,row.path,original),expected);
 assert.equal(blob(read(row.path)),expected);
}
assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage('2.0.10.0',target));
assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent('2.0.10.0',target));
assert.equal(blob(read('src/content/template-image-upload.js')),policy.KAR237_SCOPE.runtimeChanges.find(r=>r.path==='src/content/template-image-upload.js').after);
assert.equal(scope.performance.status,'pending');
if(active==='2.0.11.1'){
 assert.deepEqual(policy.KAR250_HOTFIX,{"issue":250,"version":"2.0.11.1","directBasis":"2.0.11.0","sourceCommit":"22afdd5ebff70777e1d5a1500354bad15262389e","archiveSha256":"4e247759332359a2929ae271ed6f2415872562e2314493edfe9323a2325b3b66","runtimeChanges":[{"path":"manifest.json","before":"84d56f07150fa6f37f3cb199aec6f537883f2812","after":"a798b4fb4839a76e7b08cc99e71712d8a42bd2be"}]});
 assert.equal(j('release/release-spec.json').version,active);
 assert.equal(j('package.json').displayVersion,active);
 assert.equal(j('package.json').version,'2.0.11');
 assert.equal(j('package-lock.json').version,'2.0.11');
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.11.0.zip')).digest('hex'),policy.KAR250_HOTFIX.archiveSha256);
}
console.log('PASS KAR-250 exact successor, pinned runtime paths, unchanged image upload, package membership and historical safety lineage');
