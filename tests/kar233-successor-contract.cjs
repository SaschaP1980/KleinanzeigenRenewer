'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),j=p=>JSON.parse(read(p));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const policy=require('./current-patch-policy.cjs'),target=j('docs/maintenance/KAR210_BASELINE_TARGET.json'),scope=policy.KAR233_SCOPE;
const active=policy.assertRestoredBaselineVersion(root);
assert.ok([scope.version,policy.KAR233_COUNT_SCOPE.version,policy.KAR265_SCOPE.version,policy.KAR252_SCOPE.version,policy.KAR227_SCOPE.version,policy.KAR269_SCOPE.version,policy.KAR269_CORRECTION_SCOPE.version,policy.KAR255_SCOPE.version,policy.KAR255_UX_HOTFIX.version].includes(active));assert.equal(policy.isKAR233Version(active),true);
for(const v of ['2.0.11.7','2.0.12.1','2.0.13.1','2.0.14.1','2.0.15.1','2.0.16.1','2.0.17.1','2.0.18.1','2.0.19.2','2.0.20.0','2.1.0.0'])assert.equal(policy.isReviewedRestoreVersion(v),false);
assert.deepEqual(j('release/release-spec.json').kar233,scope);
assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.11.6.zip')).digest('hex'),scope.archiveSha256);
for(const row of scope.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(scope.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(scope.version,row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(scope.directBasis,target));
assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(scope.directBasis,target));
assert.equal(policy.expectedRestoredPackage(active,target).length,125);
console.log('PASS KAR-233 exact reviewed successor, seven runtime pins, preserved predecessor archive and package membership');

if(policy.isKAR233CountVersion(active)) {
 const count=policy.KAR233_COUNT_SCOPE;
 assert.deepEqual(j('release/release-spec.json').kar233Count,count);
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.12.0.zip')).digest('hex'),count.archiveSha256);
 for(const row of count.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(count.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(count.version,row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
 assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(count.directBasis,target));
 assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(count.directBasis,target));
 assert.equal(count.publicFunctionDelta,0);assert.equal(count.domBindingDelta,1);
 console.log('PASS KAR-233 exact count successor, six runtime pins, sealed 2.0.12.0 archive retained');
}

if(policy.isKAR265Version(active)) {
 const fix=policy.KAR265_SCOPE;
 assert.deepEqual(j('release/release-spec.json').kar265,fix);
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.13.0.zip')).digest('hex'),fix.archiveSha256);
 for(const row of fix.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(fix.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(fix.version,row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
 assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(fix.directBasis,target));
 assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(fix.directBasis,target));
 assert.equal(fix.publicFunctionDelta,0);assert.equal(fix.domBindingDelta,0);
 console.log('PASS KAR-265 exact category readiness successor, three runtime pins, sealed 2.0.13.0 archive retained');
}

if(policy.isKAR252Version(active)) {
 const fix=policy.KAR252_SCOPE;
 assert.deepEqual(j('release/release-spec.json').kar252,fix);
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.14.0.zip')).digest('hex'),fix.archiveSha256);
 for(const row of fix.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(fix.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(fix.version,row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
 assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(fix.directBasis,target));
 assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(fix.directBasis,target));
 assert.equal(fix.publicFunctionDelta,0);assert.equal(fix.domBindingDelta,0);
 console.log('PASS KAR-252 exact inventory readiness successor, eight runtime pins, sealed 2.0.14.0 archive retained');
}

if(policy.isKAR227Version(active)) {
 const fix=policy.KAR227_SCOPE;
 assert.deepEqual(j('release/release-spec.json').kar227,fix);
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.15.0.zip')).digest('hex'),fix.archiveSha256);
 for(const row of fix.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(fix.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(fix.version,row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
 assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(fix.directBasis,target));
 assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(fix.directBasis,target));
 assert.equal(fix.publicFunctionDelta,1);assert.equal(fix.domBindingDelta,0);
 console.log('PASS KAR-227 exact trash capture reveal successor, five runtime pins, sealed 2.0.15.0 archive retained');
}

if(policy.isKAR269Version(active)) {
 const fix=policy.KAR269_SCOPE;
 assert.deepEqual(j('release/release-spec.json').kar269,fix);
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.16.0.zip')).digest('hex'),fix.archiveSha256);
 for(const row of fix.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(fix.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(fix.version,row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
 assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(fix.directBasis,target));
 assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(fix.directBasis,target));
 assert.equal(fix.publicFunctionDelta,0);assert.equal(fix.domBindingDelta,0);
 console.log('PASS KAR-269 exact scroll restoration successor, two runtime pins, sealed 2.0.16.0 archive retained');
}

if(policy.isKAR269CorrectionVersion(active)) {
 const fix=policy.KAR269_CORRECTION_SCOPE;
 assert.deepEqual(j('release/release-spec.json').kar269Correction,fix);
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.17.0.zip')).digest('hex'),fix.archiveSha256);
 for(const row of fix.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(fix.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(fix.version,row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
 assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(fix.directBasis,target));
 assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(fix.directBasis,target));
 assert.equal(fix.publicFunctionDelta,0);assert.equal(fix.domBindingDelta,0);
 console.log('PASS KAR-269 correction: seven runtime pins, rejected 2.0.17.0 archive retained');
}

if(policy.isKAR255Version(active)) {
 const fix=policy.KAR255_SCOPE;
 assert.deepEqual(j('release/release-spec.json').kar255,fix);
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.18.0.zip')).digest('hex'),fix.archiveSha256);
 for(const row of fix.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(fix.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(fix.version,row.path,original),row.after);assert.equal(blob(read(row.path)),policy.expectedRestoredBlob(active,row.path,original));}
 assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(fix.directBasis,target));
 assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(fix.directBasis,target));
 assert.equal(fix.publicFunctionDelta,4);assert.equal(fix.domBindingDelta,3);
 console.log('PASS KAR-255 exact nine runtime pins, sealed 2.0.18.0 archive retained');
}

if(policy.isKAR255UxHotfixVersion(active)) {
 const fix=policy.KAR255_UX_HOTFIX;
 assert.deepEqual(j('release/release-spec.json').kar255UxHotfix,fix);
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.19.0.zip')).digest('hex'),fix.archiveSha256);
 assert.deepEqual(fix.runtimeChanges.map(x=>x.path),['manifest.json','src/app/app.css','src/app/app.html','src/app/diagnostics-controls-controller.js']);
 for(const row of fix.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob(fix.directBasis,row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(active,row.path,original),row.after);assert.equal(blob(read(row.path)),row.after);}
 assert.deepEqual(policy.expectedRestoredPackage(active,target),policy.expectedRestoredPackage(fix.directBasis,target));
 assert.deepEqual(policy.expectedRestoredAbsent(active,target),policy.expectedRestoredAbsent(fix.directBasis,target));
 assert.equal(fix.publicFunctionDelta,0);assert.equal(fix.domBindingDelta,1);
 console.log('PASS KAR-255 UX hotfix exact four runtime pins, sealed 2.0.19.0 archive retained');
}
