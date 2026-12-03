'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json'),scope=policy.KAR233_SCOPE;
const active=policy.assertRestoredBaselineVersion(root);
assert.equal(active,scope.version);assert.equal(policy.isKAR233Version(active),true);
for(const v of ['2.0.11.7','2.0.12.1','2.0.13.0','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
assert.deepEqual(j('release/release-spec.json').kar233,scope);
assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.11.6.zip')).digest('hex'),scope.archiveSha256);
for(const row of scope.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(scope.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(active,row.path,original),row.after);assert.equal(blob(read(row.path)),row.after);}
assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(scope.directBasis,target));
assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(scope.directBasis,target));
assert.equal(policy.expectedRestoredPackage(active,target).length,125);
console.log('PASS KAR-233 exact reviewed successor, seven runtime pins, preserved predecessor archive and package membership');
