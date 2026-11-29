'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json');
const active=policy.assertRestoredBaselineVersion(root),scope=policy.S08_SCOPE;
assert.ok(policy.isS08Version(active));
assert.equal(policy.isS08Version('2.0.6.2'),false);
for(const v of ['2.0.7','2.0.7.1','2.0.8.1','2.0.9.1','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
assert.deepEqual(scope.runtimeChanges,[{"path":"manifest.json","before":"7cbef68ee06250bc8743b9e52e276204582060c7","after":"36b781e06ccee7831dac6f64610ff4818a0f9de2"},{"path":"src/app/app-elements.js","before":"2d121279ba96050effd9e213756d7cc86429b108","after":"80fa4b706c16269ca25678ff3e12e746c58a91f0"},{"path":"src/app/app.css","before":"4c73057b298a8df3b10aba834882d899c66446c5","after":"2bd1ad672b4f9afb22d872c90730e611ca92ed31"},{"path":"src/app/app.html","before":"52948a6b9aa7a19ce24bdb8361df8ef7159ba67b","after":"10ff17ecab8e61d2be6f77612ea580347ad2ef39"},{"path":"src/app/app.js","before":"92da0a01864818e5bd8f898ca9feb7f929da4b17","after":"2e9b1bb212edf95835cf58436c3c0aa141911213"},{"path":"src/app/inventory-card-renderer.js","before":"1747404e79e8cac341787cb2906ae5d503ec5fe9","after":"90b5ee0dfaf33e33cedf731cb545f45dbf509d63"},{"path":"src/app/inventory-loading-state.js","before":null,"after":"93244c5bf3e395d3bb3efb12c314e2dc6b273048"},{"path":"src/app/mass-renewal-ui-controller.js","before":"f097b28b3d4ec4500c42a86ea20325f488f148c7","after":"444b01ecc09e305fd29bb6db5e31625397b75aa4"},{"path":"src/app/record-card-view.js","before":"cae0474b517b39354c9d3b3375019861b03a64aa","after":"2e9c7bce7209eefd9ed7efb568f5e331a8817ada"},{"path":"src/app/shared-ui-helpers.js","before":"f70f0db392c3b2e485c19693b97dc8fc7d8745b5","after":"cb6e9736e958dc831384a1f478913ddb8c22d5fd"},{"path":"src/background/controllers/mass-renewal-controller.js","before":"1b00ee86f6d56afdf489699ba6f091928edb1326","after":"460152b4585909d6dd4edd35e443b252957e5865"},{"path":"src/background/controllers/mass-renewal-workflow-controller.js","before":"207e1abd0228e9e4667c493fd7ee171d497c4f81","after":"47bdb5140575fff1ad861dd064b732e50cdb9c29"},{"path":"src/background/services/mass-renewal-watchdog-service.js","before":"6bd805450fad994a4610ff176f3cd173696b2b31","after":"7dff4079f83092c23eb1bc63c5f5020a38a2668b"}]);
for(const row of scope.runtimeChanges){
 const original=target.expected.find(x=>x.path===row.path)?.sha;
 assert.equal(policy.expectedRestoredBlob('2.0.6.2',row.path,original)??null,row.before);
 assert.equal(policy.expectedRestoredBlob('2.0.7.0',row.path,original),row.after);
 assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));
}
const pkg=policy.expectedRestoredPackage('2.0.7.0',target),prior=policy.expectedRestoredPackage('2.0.6.2',target);
assert.deepEqual(pkg.filter(p=>!scope.addedRuntime.includes(p)),prior);
assert.equal(pkg.length,123);
assert.deepEqual(policy.expectedRestoredPackage(active,target).filter(p=>!policy.S11_SCOPE.addedRuntime.includes(p)),pkg);
assert.deepEqual(policy.expectedRestoredAbsent('2.0.7.0',target),policy.expectedRestoredAbsent('2.0.6.2',target).filter(p=>!scope.addedRuntime.includes(p)));
console.log('PASS KAR-228 exact S08 scope, 13 pinned runtime changes, one added module, historical package and safety lineage preserved');
