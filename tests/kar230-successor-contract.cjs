'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json');
const active=policy.assertRestoredBaselineVersion(root),scope=policy.S10_SCOPE;
assert.ok(policy.isS10Version(active));
assert.equal(policy.isS10Version('2.0.7.0'),false);
for(const v of ['2.0.8','2.0.8.1','2.0.9.1','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
assert.deepEqual(scope.runtimeChanges,[{"path":"manifest.json","before":"36b781e06ccee7831dac6f64610ff4818a0f9de2","after":"1f9d339e6137e7e5621ad6032abbfadd54a25b3a"},{"path":"src/app/app-elements.js","before":"80fa4b706c16269ca25678ff3e12e746c58a91f0","after":"4359e8b5b911b80de4db1139b4f64325c9eb18bf"},{"path":"src/app/app.css","before":"2bd1ad672b4f9afb22d872c90730e611ca92ed31","after":"8e33f9044e0ce188e983fe8113fea510523c788b"},{"path":"src/app/app.html","before":"10ff17ecab8e61d2be6f77612ea580347ad2ef39","after":"7beb417815b2a937b92fde70d5c8cf621ce92491"},{"path":"src/app/app.js","before":"2e9b1bb212edf95835cf58436c3c0aa141911213","after":"3fa8dda7f2c08fa7503b5b31c4105fecf41bccb3"},{"path":"src/app/diagnostics-controls-controller.js","before":"c1bc81088780eb534d57cb939f6a211e8b52ee68","after":"735e49f9e50999045bd1a16ade8b23033eb403e9"},{"path":"src/background/background-message-router.js","before":"a64a1efb5fbbfd643e7241a137579eb360dcf1b3","after":"4c1c59c4d47129d149b2d932ff0d37d4ca290c22"},{"path":"src/background/background.js","before":"d297144dc09948b61053820e5e9aa197f6aac7ae","after":"4b20fda2e41e952610180a71bc249909772110e4"},{"path":"src/background/services/diagnostics-service.js","before":"5c7f8f8d74a9fdbb47843a69a70a32fc1e7a7d94","after":"1094a660ab964047fe6f043e6d32c9caae757f6d"},{"path":"src/shared/message-contract-registry.js","before":"c895efeeaaa7d7c918c7c1367d5a62eed7d861f4","after":"f57e256f7de15fcfcbcc990f12cf6e46d41a77d4"}]);
for(const row of scope.runtimeChanges){
 const original=target.expected.find(x=>x.path===row.path)?.sha;
 assert.equal(policy.expectedRestoredBlob('2.0.7.0',row.path,original),row.before);
 assert.equal(policy.expectedRestoredBlob('2.0.8.0',row.path,original),row.after);
 assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));
}
assert.deepEqual(policy.expectedRestoredPackage('2.0.8.0',target),policy.expectedRestoredPackage('2.0.7.0',target));
assert.equal(policy.expectedRestoredPackage('2.0.8.0',target).length,123);
assert.deepEqual(policy.expectedRestoredAbsent('2.0.8.0',target),policy.expectedRestoredAbsent('2.0.7.0',target));
console.log('PASS KAR-230 exact S10 scope, ten pinned runtime changes, unchanged package membership and historical safety lineage');
