'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json'),scope=policy.KAR250_SCOPE;
const active=policy.assertRestoredBaselineVersion(root);
assert.ok(['2.0.11.0','2.0.11.1','2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5'].includes(active));
assert.equal(policy.isKAR250Version(active),true);
for(const v of ['2.0.10.0','2.0.10.1','2.0.11','2.0.11.6','2.0.12.0','2.1.0.0'])assert.equal(policy.isKAR250Version(v),false);
for(const v of ['2.0.10.1','2.0.11','2.0.11.6','2.0.12.0','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
for(const row of scope.runtimeChanges){
 const original=target.expected.find(x=>x.path===row.path)?.sha;
 assert.equal(policy.expectedRestoredBlob('2.0.10.0',row.path,original),row.before);
 assert.equal(policy.expectedRestoredBlob('2.0.11.0',row.path,original),row.after);
 const predecessor=active!=='2.0.11.0'&&row.path==='manifest.json'?policy.KAR250_HOTFIX.runtimeChanges[0].after:row.after;
 const combined=['2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5'].includes(active)?(policy.KAR253_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??predecessor):predecessor;
 const dialog=['2.0.11.3','2.0.11.4','2.0.11.5'].includes(active)?(policy.KAR250_DIALOG_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??combined):combined;
 const r1=['2.0.11.4','2.0.11.5'].includes(active)?(policy.KAR250_R1_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??dialog):dialog;const expected=active==='2.0.11.5'?(policy.KAR250_R2_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??r1):r1;
 assert.equal(policy.expectedRestoredBlob(active,row.path,original),expected);
 assert.equal(blob(read(row.path)),expected);
}
assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage('2.0.10.0',target));
assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent('2.0.10.0',target));
assert.equal(blob(read('src/content/template-image-upload.js')),policy.KAR237_SCOPE.runtimeChanges.find(r=>r.path==='src/content/template-image-upload.js').after);
assert.equal(scope.performance.status,'pending');
if(['2.0.11.1','2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5'].includes(active)){
 assert.deepEqual(policy.KAR250_HOTFIX,{"issue":250,"version":"2.0.11.1","directBasis":"2.0.11.0","sourceCommit":"22afdd5ebff70777e1d5a1500354bad15262389e","archiveSha256":"4e247759332359a2929ae271ed6f2415872562e2314493edfe9323a2325b3b66","runtimeChanges":[{"path":"manifest.json","before":"84d56f07150fa6f37f3cb199aec6f537883f2812","after":"a798b4fb4839a76e7b08cc99e71712d8a42bd2be"}]});
 assert.equal(j('release/release-spec.json').version,active);
 assert.equal(j('package.json').displayVersion,active);
 assert.equal(j('package.json').version,'2.0.11');
 assert.equal(j('package-lock.json').version,'2.0.11');
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.11.0.zip')).digest('hex'),policy.KAR250_HOTFIX.archiveSha256);
}
if(['2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5'].includes(active)){
 assert.deepEqual(policy.KAR253_HOTFIX,{"issue":253,"version":"2.0.11.2","directBasis":"2.0.11.1","sourceCommit":"cb746ea96916e4476ab1e4f5b723332226c1440a","archiveSha256":"f9e377084817118cec049a4c09c276050a219890e094dc7343ec9db5fe0ffa11","runtimeChanges":[{"path":"manifest.json","before":"a798b4fb4839a76e7b08cc99e71712d8a42bd2be","after":"288900ad9c99fe864c74f3e36c51fab36aab207c"},{"path":"src/app/inventory-card-renderer.js","before":"90b5ee0dfaf33e33cedf731cb545f45dbf509d63","after":"6b85517a520672b5e0b1f4fc349d375b9313148c"},{"path":"src/background/background.js","before":"b7325f36a032bbfac58dfe2aaf19f87e84d5188d","after":"2ace777e1740cb1b61ace681756eebe1f733e7f2"},{"path":"src/background/controllers/renewal-workflow-controller.js","before":"79e92a44499cf0e6c47b840d2c6a614742cac0af","after":"42d2ff83011b329b9aba21599b12fe109612231d"},{"path":"src/background/repositories/renewal-state-repository.js","before":"f0a613b698fb3a22e0799c38e57d1602a3f8414e","after":"7fd175fbbb813d18cdb569c40691566856b5c357"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"5023f7f19fbbaca2c376feb59d2cf0f370812a0d","after":"4e6d619ebffbcbd42e776aea7d5397e2aa7d6fc9"},{"path":"src/background/services/renewal-reinventory-flow.js","before":"e86870f3a224fb74ac5efefccd872b49da4694be","after":"be5f4ddf729209d527caae3f4c7e0c86f8786a76"},{"path":"src/background/services/renewal-verification-flow.js","before":"3254a4334dad338f5b30cd998b97c7743194ea9b","after":"ac770063ac75005c3f7fb0c2682a206a56d5c028"}]});
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.11.1.zip')).digest('hex'),policy.KAR253_HOTFIX.archiveSha256);
 for(const row of policy.KAR253_HOTFIX.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob('2.0.11.1',row.path,original),row.before);assert.equal(policy.expectedRestoredBlob('2.0.11.2',row.path,original),row.after);const dialog=['2.0.11.3','2.0.11.4','2.0.11.5'].includes(active)?(policy.KAR250_DIALOG_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??row.after):row.after;const r1=['2.0.11.4','2.0.11.5'].includes(active)?(policy.KAR250_R1_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??dialog):dialog;const expected=active==='2.0.11.5'?(policy.KAR250_R2_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??r1):r1;assert.equal(policy.expectedRestoredBlob(active,row.path,original),expected);assert.equal(blob(read(row.path)),expected);}
}
if(['2.0.11.3','2.0.11.4','2.0.11.5'].includes(active)){
 assert.deepEqual(policy.KAR250_DIALOG_HOTFIX,{"issue":250,"version":"2.0.11.3","directBasis":"2.0.11.2","sourceCommit":"948e9cd1d227d26ae83cf969ea601ce968b1cd1f","archiveSha256":"806c395a3a54a23d607c25f824a4053a293f138836919042701bbc4e5bf1304a","runtimeChanges":[{"path":"manifest.json","before":"288900ad9c99fe864c74f3e36c51fab36aab207c","after":"e91e1986ae117dcb27282529db7aa301fd5d8e89"},{"path":"src/content/inventory-delete-operations.js","before":"edfafc91c52cda9986748d16a77217955b2a08e5","after":"77cc01d8f379dfb3fc36db76171874bd7b5d03c2"}]});
 for(const row of policy.KAR250_DIALOG_HOTFIX.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob('2.0.11.2',row.path,original),row.before);assert.equal(policy.expectedRestoredBlob('2.0.11.3',row.path,original),row.after);const r1=['2.0.11.4','2.0.11.5'].includes(active)?(policy.KAR250_R1_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??row.after):row.after;const expected=active==='2.0.11.5'?(policy.KAR250_R2_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??r1):r1;assert.equal(policy.expectedRestoredBlob(active,row.path,original),expected);assert.equal(blob(read(row.path)),expected);}
}
if(['2.0.11.4','2.0.11.5'].includes(active)){
 assert.deepEqual(policy.KAR250_R1_HOTFIX,{"issue":250,"version":"2.0.11.4","directBasis":"2.0.11.3","sourceCommit":"18286668fc55113043b338d68ef8270051a8335a","archiveSha256":"2bb589b3e2d77819e449100596f2ac329c56247928a45332728cd7e90a0a51a9","runtimeChanges":[{"path":"manifest.json","before":"e91e1986ae117dcb27282529db7aa301fd5d8e89","after":"5af81889dad53bc3ed5fad3a31bb3c4f50b6ee42"},{"path":"src/background/services/renewal-verification-flow.js","before":"ac770063ac75005c3f7fb0c2682a206a56d5c028","after":"a703f3a9b031e995b027b605e33781a7cd30f0cf"},{"path":"src/content/inventory-delete-operations.js","before":"77cc01d8f379dfb3fc36db76171874bd7b5d03c2","after":"17b0cc58df8d547e0753af4adc3e74e374ed83cd"}]});
 for(const row of policy.KAR250_R1_HOTFIX.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob('2.0.11.3',row.path,original),row.before);const expected=active==='2.0.11.5'?(policy.KAR250_R2_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??row.after):row.after;assert.equal(policy.expectedRestoredBlob('2.0.11.4',row.path,original),row.after);assert.equal(policy.expectedRestoredBlob(active,row.path,original),expected);assert.equal(blob(read(row.path)),expected);}
 assert.equal(j('release/release-spec.json').packageVersion,active);
 assert.ok(j('package.json').scripts.test.includes('node tests/kar250-r1-delete-dialog.cjs'));
}
if(active==='2.0.11.5'){
 assert.deepEqual(policy.KAR250_R2_HOTFIX,{"issue":250,"version":"2.0.11.5","directBasis":"2.0.11.4","sourceCommit":"b44b6da1a336fa17c4e1507073c11abac3e54e64","archiveSha256":"c3a7efd2c6a0f5d8995c45bd755206afbd0a089c9fd5fd12fbc95b1e881be0c5","runtimeChanges":[{"path":"manifest.json","before":"5af81889dad53bc3ed5fad3a31bb3c4f50b6ee42","after":"27052083fb805f9affc12d5c9294267ace970f4e"},{"path":"src/background/background.js","before":"2ace777e1740cb1b61ace681756eebe1f733e7f2","after":"b8c6fe72bf8946b7fe928d73264192b5ac6d60d6"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"4e6d619ebffbcbd42e776aea7d5397e2aa7d6fc9","after":"2e3db05c233b246cabdaf35c7d86b918ff028ea1"}]});
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.11.4.zip')).digest('hex'),policy.KAR250_R2_HOTFIX.archiveSha256);
 for(const row of policy.KAR250_R2_HOTFIX.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob('2.0.11.4',row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(active,row.path,original),row.after);assert.equal(blob(read(row.path)),row.after);}
 assert.ok(j('package.json').scripts.test.includes('node tests/kar250-r2-http-shadow.cjs'));
}
console.log('PASS KAR-250 exact successor, pinned runtime paths, unchanged image upload, package membership and historical safety lineage');
