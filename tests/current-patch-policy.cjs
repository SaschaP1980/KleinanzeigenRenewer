'use strict';
// Test-only policy. Do not import from the Chrome extension runtime.
// Historical version lists remain historical facts; this policy only validates
// compatible *regular* PATCH releases of the approved 1.23, 1.24 and 1.25 series.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

const CURRENT_MINOR = '1.23';
const CURRENT_FEATURE_MINOR = '1.24';
const FIRST_CORRECTED_PATCH = 22;
const MANIFEST_KEY_SHA256 = '70507977688f3465a60227cd0261bd07d92fad620625cd7ebff8f0856d9c5ed3';
const PERMISSIONS = ['activeTab', 'scripting', 'storage', 'unlimitedStorage'];
const HOST_PERMISSIONS = [
  'https://www.kleinanzeigen.de/*',
  'https://kleinanzeigen.de/*',
  'https://img.kleinanzeigen.de/*'
];

function isCurrentPatchVersion(version) {
  if (typeof version !== 'string' || !/^1\.(23|24|25)\.(0|[1-9]\d*)$/.test(version)) return false;
  const minor = version.split('.').slice(0, 2).join('.');
  const patch = Number(version.slice(minor.length + 1));
  return Number.isSafeInteger(patch) &&
    (minor === CURRENT_MINOR ? patch >= FIRST_CORRECTED_PATCH :
      (minor === CURRENT_FEATURE_MINOR || minor === '1.25') && patch >= 1);
}

function assertCompatibleCurrentPatch({ manifest, pkg, lock, spec } = {}) {
  assert.ok(isCurrentPatchVersion(manifest?.version),
    'Only strict, regular 1.23.22+, 1.24.1+ or 1.25.1+ PATCH versions qualify; not a correction or another minor');
  const version = manifest.version;
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version_name, undefined,
    'Corrections require their historical, explicitly versioned compatibility path');
  assert.equal(pkg?.version, version, 'package version must match manifest');
  assert.equal(pkg?.displayVersion, version, 'display version must match manifest');
  assert.equal(lock?.version, version, 'lock version must match manifest');
  assert.equal(lock?.packages?.['']?.version, version, 'lock root version must match manifest');
  assert.equal(spec?.version, version, 'release spec version must match manifest');
  assert.equal(spec?.packageVersion, version, 'release package version must match manifest');
  assert.equal(spec?.directBasis, '1.23.20_c1', 'correction direct basis must not drift');
  assert.equal(spec?.directBasisNativeGreen, true, 'verified direct basis must remain GREEN');
  if (version.startsWith(CURRENT_MINOR + '.')) {
    assert.equal(spec?.nextPlannedBuild, '1.24.0', 'historical next-minor scope must remain pinned');
    assert.match(spec?.nextPlannedBuildGoal || '', /EPIC-REF-003|Mass Renewal Lifecycle Separation/);
  } else {
    assert.equal(spec?.nextPlannedBuild, 'TBD', 'future minor scope must not be silently scheduled');
    assert.match(spec?.nextPlannedBuildGoal || '', /Determined by separately authorized open GitHub Issues/);
  }
  assert.equal(spec?.goldBaseline, '1.21.15', 'historical Gold baseline must not drift');
  if (version.startsWith(CURRENT_MINOR + '.')) {
    assert.equal(spec?.performanceRunRequired, true);
    assert.match(spec?.performanceRule || '', /1\.23\.22|Fast-3er/,
      'correction-series performance comparison must stay relevant');
  } else {
    assert.equal(spec?.performanceRunRequired, false);
    assert.match(spec?.performanceRule || '', /KAR-161 trash retention/,
      'the 1.24 source safety/performance baseline must remain unchanged');
  }
  const minor = Number(version.split('.')[1]);
  const requiredPermissions = minor >= 24 || Number(version.split('.')[2]) >= 30
    ? [...PERMISSIONS, 'nativeMessaging'].sort()
    : PERMISSIONS;
  assert.deepEqual([...(manifest.permissions || [])].sort(), requiredPermissions);
  assert.deepEqual([...(manifest.host_permissions || [])].sort(), [...HOST_PERMISSIONS].sort());
  assert.equal(createHash('sha256').update(Buffer.from(manifest.key || '', 'base64')).digest('hex'),
    MANIFEST_KEY_SHA256, 'extension identity key must remain unchanged');
  assert.equal(spec?.safety?.runtimeSubmitCalls, 0);
  assert.equal(spec?.safety?.runtimeRequestSubmitCalls, 0);
  assert.equal(spec?.safety?.noNewRuntimeBoundary, true);
  assert.equal(spec?.safety?.publishViaVisibleGuardedControlOnly, true);
  assert.equal(spec?.safety?.unsafePostPublishRemainsFailClosed, true);
  assert.equal(spec?.coverage?.publicFunctions?.percent, 100);
  assert.equal(spec?.coverage?.publicFunctions?.covered,
    spec?.coverage?.publicFunctions?.total, 'all public functions require execution evidence');
  return version;
}

// Historical 1.23 correction gates must not classify approved 1.24.x
// feature-series releases as part of the older correction/performance run.
function includesSupportedRelease(knownVersions, version) {
  return includesActivePatch(knownVersions, version) || version === '1.24.0' || version === '1.25.0' ||
    (typeof version === 'string' && (version.startsWith('1.24.') || version.startsWith('1.25.')) &&
      isCurrentPatchVersion(version));
}

function expectedManifestPermissions(version) {
  const historic = ['activeTab', 'storage', 'unlimitedStorage', 'scripting'];
  if(isS04Version(version)) return historic;
  return (version === '1.24.0' || version === '1.25.0' || (isCurrentPatchVersion(version) &&
    (Number(version.split('.')[1]) >= 24 || Number(version.split('.')[2]) >= 30)))
    ? [...historic, 'nativeMessaging'] : historic;
}

function includesActivePatch(knownVersions, version) {
  assert.ok(Array.isArray(knownVersions), 'historical release predicate must remain an array');
  return knownVersions.includes(version) ||
    (knownVersions.includes('1.23.24') && isCurrentPatchVersion(version));
}

// KAR-210 exact baseline and KAR-212 explicitly authorized one-line successor.
const REVIEWED_HOTFIX = Object.freeze({"issue":212,"directBasis":"2.0.0.0","sourceCommit":"f659c85d704d641f07cdd5b1cb89de685c5f0a5d","archiveSha256":"cc9ec37d0e9bf3c7688438ad04e9df0983a71d54b0802833906d8580d5902839","runtimeBlob":"f75e6e9dfb1bb2491c8a7d9bd5932c53baf99998","manifestBlob":"a7376f5782888fac78d51c567cd7699e82705a2c"});
const S09_VERSION = '2.0.1.0';
const S09_SCOPE = require('../docs/maintenance/KAR214_SUCCESSOR_SCOPE.json');
const S09_ALLOWED = Object.freeze(["manifest.json","src/app/app-elements.js","src/app/app.css","src/app/app.html","src/app/app.js","src/app/inventory-card-renderer.js","src/app/inventory-formatting.js","src/app/inventory-view.js","src/app/record-card-view.js","src/app/renewal-dialog-controller.js","src/app/trash-card-renderer.js","src/app/trash-retention-settings-controller.js","src/background/background-message-router.js","src/background/background.js","src/background/repositories/inventory-repository.js","src/background/services/bulk-reconciliation-service.js","src/background/services/remote-delete-replacement-service.js","src/background/services/trash-service.js","src/shared/message-contract-registry.js"]);
const S09_ADDED = 'src/app/trash-retention-settings-controller.js';
assert.equal(S09_SCOPE.schemaVersion,1);
assert.equal(S09_SCOPE.version,S09_VERSION);
assert.equal(S09_SCOPE.issue,214);
assert.equal(S09_SCOPE.step,'S09');
assert.equal(S09_SCOPE.directBasis,'2.0.0.1');
assert.equal(S09_SCOPE.sourceCommit,'3457cc52fbd90515d47fa4a4c180fde6361b1f27');
assert.equal(S09_SCOPE.archiveSha256,'e4ec9da3cb6604e807b640169dd2df849a9a444eb95f268c627e835f8dfe1383');
assert.deepEqual(S09_SCOPE.runtimeChanges.map(r=>r.path).sort(),S09_ALLOWED);
assert.deepEqual(S09_SCOPE.addedRuntime,[S09_ADDED]);
const S09_METADATA=Object.freeze({"issue":214,"step":"S09","directBasis":"2.0.0.1","sourceCommit":"3457cc52fbd90515d47fa4a4c180fde6361b1f27","archiveSha256":"e4ec9da3cb6604e807b640169dd2df849a9a444eb95f268c627e835f8dfe1383"});
const S03_VERSION = '2.0.2.0';
const S03_SCOPE = require('../docs/maintenance/KAR213_SUCCESSOR_SCOPE.json');
const S03_METADATA=Object.freeze({"issue":213,"step":"S03","directBasis":"2.0.1.0","sourceCommit":"61f917d384cdce0fc191188e5a99515907967dbe","archiveSha256":"15e58983d23a0706a301e161c76bf52c4e2885667fb7214b6f80b8f1209c798a"});
const S03_ALLOWED=Object.freeze(["manifest.json","src/app/profile-backup-controller.js","src/app/profile-backup-storage-service.js","src/background/controllers/mass-renewal-controller.js","src/background/controllers/mass-renewal-workflow-controller.js","src/background/controllers/profile-management-controller.js","src/background/controllers/renewal-workflow-controller.js","src/background/controllers/template-fill-controller.js","src/background/repositories/profile-repository.js","src/background/repositories/renewal-state-repository.js","src/background/services/archive-insertion-recovery-service.js","src/background/services/archive-insertion-service.js","src/background/services/mass-renewal-watchdog-service.js","src/background/services/remote-delete-replacement-service.js","src/background/services/template-fill-service.js"]);
assert.equal(S03_SCOPE.schemaVersion,1);
assert.equal(S03_SCOPE.version,S03_VERSION);
for(const [key,value] of Object.entries(S03_METADATA))assert.equal(S03_SCOPE[key],value);
assert.equal(S03_SCOPE.sourceCheckpoint,'89d225a48c5c863687fecbabc910693b5e1a1fd1');
assert.deepEqual(S03_SCOPE.runtimeChanges.map(r=>r.path).sort(),S03_ALLOWED);
assert.deepEqual(S03_SCOPE.addedRuntime,[]);
assert.deepEqual(S03_SCOPE.reactivatedTests,[]);
// Explicit S04 successor, retaining S03 and S09 capability contracts.
const S04_VERSION = '2.0.3.0';
const S04_SCOPE = require('../docs/maintenance/KAR217_SUCCESSOR_SCOPE.json');
const S04_METADATA=Object.freeze({"issue":217,"step":"S04","directBasis":"2.0.2.0","sourceCommit":"a88a3446560cb36c87a3ace599a0bbd0549c6f41","archiveSha256":"46cb5860015965fee5323dcedd290862672cc97e03e880180afc464ff3bf89ee"});
const S04_CHANGED=Object.freeze(['manifest.json','src/app/app.css','src/app/app.html','src/background/background-message-router.js','src/background/background.js','src/shared/message-contract-registry.js']);
const S04_REMOVED=Object.freeze(['src/app/native-update-check-ui.js','src/background/services/native-status-bridge.js','src/background/services/native-update-status-gateway.js']);
assert.equal(S04_SCOPE.schemaVersion,1);
assert.equal(S04_SCOPE.version,S04_VERSION);
for(const [key,value] of Object.entries(S04_METADATA))assert.equal(S04_SCOPE[key],value);
assert.equal(S04_SCOPE.sourceCheckpoint,'2a59e9c670845760e4df3ac71b01fde48ecb206f');
assert.deepEqual(S04_SCOPE.runtimeChanges.map(r=>r.path).sort(),S04_CHANGED);
assert.deepEqual(S04_SCOPE.removedRuntime.map(r=>r.path).sort(),S04_REMOVED);
assert.deepEqual(S04_SCOPE.addedRuntime,[]);
assert.deepEqual(S04_SCOPE.reactivatedTests,[]);
// Exact reviewed S05 successor; no generic future version admission.
const S05_VERSION = '2.0.4.0';
const S05_SCOPE = require('../docs/maintenance/KAR220_SUCCESSOR_SCOPE.json');
const S05_METADATA=Object.freeze({"issue":220,"step":"S05","directBasis":"2.0.3.0","sourceCommit":"514c3dcdaae09b7e583326089316ada59c229e9f","archiveSha256":"36041055ed9c9aec30edda9605bc229251f25bd1e47f796476ff59881460ee43"});
const S05_CHANGED=Object.freeze(["manifest.json","src/background/services/template-fill-service.js","src/content/template-filler.js","src/content/template-form-fields.js","src/content/template-verification.js"]);
assert.equal(S05_SCOPE.schemaVersion,1);
assert.equal(S05_SCOPE.version,S05_VERSION);
for(const [key,value] of Object.entries(S05_METADATA))assert.equal(S05_SCOPE[key],value);
assert.equal(S05_SCOPE.sourceCheckpoint,'3ddfe8aa513a899c38b6e3768ca1f710ec33496d');
assert.deepEqual(S05_SCOPE.runtimeChanges.map(r=>r.path).sort(),S05_CHANGED);
assert.deepEqual(S05_SCOPE.addedRuntime,[]);
assert.deepEqual(S05_SCOPE.removedRuntime,[]);
assert.deepEqual(S05_SCOPE.reactivatedTests,[]);
// Exact S06 Work successor; do not admit arbitrary future versions.
const S06_VERSION = '2.0.5.0';
const S06_SCOPE = require('../docs/maintenance/KAR222_SUCCESSOR_SCOPE.json');
const S06_METADATA=Object.freeze({"issue":222,"step":"S06","directBasis":"2.0.4.0","sourceCommit":"5d650e288ef2cea615f17717ebb1531b1cc4b4ae","archiveSha256":"b44c07e1dd19cef1ec5416ab86f621dc12822d22ac6dbd83d72821938c5350cd"});
const S06_CHANGED=Object.freeze(["manifest.json","src/app/app.js","src/app/inventory-card-renderer.js","src/app/inventory-formatting.js","src/app/mass-renewal-ui-controller.js","src/app/renewal-dialog-controller.js","src/background/background.js","src/background/controllers/mass-renewal-controller.js","src/background/controllers/mass-renewal-workflow-controller.js","src/background/controllers/renewal-workflow-controller.js","src/background/controllers/workflow-emergency-reset-controller.js","src/background/repositories/renewal-state-repository.js","src/background/services/remote-delete-replacement-service.js","src/background/services/renewal-verification-flow.js","src/background/services/tab-registry.js","src/content/inventory-delete-operations.js","src/content/template-filler.js","src/content/template-publish-flow.js"]);
assert.equal(S06_SCOPE.schemaVersion,1);
assert.equal(S06_SCOPE.version,S06_VERSION);
for(const [key,value] of Object.entries(S06_METADATA))assert.equal(S06_SCOPE[key],value);
assert.equal(S06_SCOPE.sourceCheckpoint,'7301f1a914a30659362b33ffa03b817326c3f0f8');
assert.deepEqual(S06_SCOPE.runtimeChanges.map(r=>r.path).sort(),S06_CHANGED);
assert.deepEqual(S06_SCOPE.addedRuntime,[]);
assert.deepEqual(S06_SCOPE.removedRuntime,[]);
  assert.deepEqual(S06_SCOPE.backgroundBudget,{chars:196573,bytes:196701,lines:3320});
assert.deepEqual(S06_SCOPE.reactivatedTests,["tests/kar199-emergency-reset-candidate-recovery.cjs","tests/kar199-phase4-no-transport-replay.cjs","tests/kar199-phase4-ui-runtime.cjs","tests/kar210-cp36-phase4-unknown-witness.cjs","tests/kar210-kar150-uncertain-start-witness.cjs","tests/kar210-p9-independent-tab-lifecycle.cjs"]);
assert.deepEqual(S06_SCOPE.partialTests,[{"path":"tests/kar210-cp38-publish-uncertainty-witness.cjs","blob":"40c5fec6b7f45fc2367118d9669be3dad65f4d3a","total":7,"deferred":[{"name":"Fast presence must not authorize replacement if live account changes during roster read","step":"D2","redRun":45908677324},{"name":"historical submitted archive recovery detects existing publication without republishing","step":"S07","redRun":45908677324}]},{"path":"tests/kar222-publication-identity-witness.cjs","blob":"9ebbcf7a7e0282fc62b94ccea72bd815a1531fba","total":21,"deferred":[{"name":"S06 content-side account change during listing scan must not reach simulated delete click","step":"D2","redRun":45908677324},{"name":"S06 content-side account change during absence scan cannot provide positive absence evidence","step":"D2","redRun":45908677324}]}]);
const S06_HOTFIX_VERSION = '2.0.5.1';
const S06_HOTFIX = Object.freeze({"issue":222,"directBasis":"2.0.5.0","sourceCommit":"90b0999d5f4a2b3caa2c09d7cb5c30bff0edbd12","archiveSha256":"5155f5e3863291994318c54b2f1ec3765c4278de741df9cfe3ebdfba2740024f","fixCommit":"c43502ab6582a3b9ec9229864d2552194f02b8d1","runtimeChanges":[{"path":"manifest.json","before":"348fefe57b548c79ccabe72e5079592aeb34a865","after":"3631798c04bdfa1cc2f0a829f7a41f95e4c1906f"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"f41490351e833568fe11e93f1e53e9765681aea6","after":"042d4c111b7ae32b997727c61bc5aafc32f53e63"},{"path":"src/content/inventory-delete-operations.js","before":"81f94ef16b015193700ed7b2de5edbe67d13c108","after":"c2571309116f2a8c3be6f3dd1d42cc644a1c38d3"}]});
const S07_VERSION='2.0.6.0';
const S07_SCOPE=Object.freeze({"issue":224,"directBasis":"2.0.5.1","sourceCommit":"6b1e8442c88791b87b826101a66d44fc8053ae09","archiveSha256":"91cd8e6b9219daac26560c5d78ba260d62a34b062b52245a51e451ff81f05f10","fixCommit":"d513b1fe6085799850cd434219f7f5892181c470","runtimeChanges":[{"path":"manifest.json","before":"3631798c04bdfa1cc2f0a829f7a41f95e4c1906f","after":"913d19148f2012a412161e9873b1ff2addd78a95"},{"path":"src/app/archive-insertion-ui-controller.js","before":"08688155593fff5fadf7ea4add280909b7724bac","after":"3c40e94a7763ccc0b6aa74da4ca116df5692163f"},{"path":"src/app/trash-template-ui-controller.js","before":"d8a1858f647e893c02d2bddc94b8bc48fa164677","after":"74762e2da0069716883d084afb959518f6a808ad"},{"path":"src/background/controllers/template-fill-controller.js","before":"cea111834e279b8a3cd6b6e1bfbcc65975a2d97e","after":"c5df136f528117ee10e5a74501c1e3143a01b6ad"},{"path":"src/background/services/archive-insertion-recovery-service.js","before":"5b1e64993f0039465d05da8bdfae44844903ac30","after":"234dbffe0d0f1c4586b15b08f01ac81359399657"},{"path":"src/background/services/template-fill-service.js","before":"50425d9923131ff17ddfb5075c1cab87cb1c8e37","after":"df41d6cb7837fe8153c22043233430580611f894"},{"path":"src/content/template-filler.js","before":"0ff704a8f14a8b700a0de7d62ebe42327cc8ec50","after":"1281e2c514cc7a412bbd5f6fca45d0454cd2d445"},{"path":"src/content/template-publish-flow.js","before":"f4dd2a6b7b0965d8d5a2e28039a40350df9e958b","after":"4b0a100e546113624339c28f762f6d979e896825"}]});
const S07_HOTFIX=Object.freeze({"issue":224,"directBasis":"2.0.6.0","sourceCommit":"9a5b658a42b204268e92011bf3a43ceb6701db71","archiveSha256":"9ba8b73976143c1e86f899583eece95a6b4fd6db1025c832a13e03d1ebb58609","fixCommit":"a459a30f9dead03c9cd49904ea78a6063506eb8a","runtimeChanges":[{"path":"manifest.json","before":"913d19148f2012a412161e9873b1ff2addd78a95","after":"09e20881e2f71e63efd5c29b9d9c39ae7429e635"},{"path":"src/app/app.js","before":"8b6a58eecabff1a014b2f2d345d50b64372dc90e","after":"92da0a01864818e5bd8f898ca9feb7f929da4b17"}]});
const S07_CLEANUP=Object.freeze({"issue":224,"directBasis":"2.0.6.1","sourceCommit":"4f68509ad2b2e48f3504d4f060821de0353748c8","archiveSha256":"347283ed328c32868311e5591c4a846ea9ade8813ef457abb975544853eb5297","fixCommit":"b70c291600589290b35f9baff507c7eab857fc9f","runtimeChanges":[{"path":"manifest.json","before":"09e20881e2f71e63efd5c29b9d9c39ae7429e635","after":"7cbef68ee06250bc8743b9e52e276204582060c7"},{"path":"src/background/background.js","before":"50adac79bb46c50cccf39c27ace2ee56b20be704","after":"d297144dc09948b61053820e5e9aa197f6aac7ae"},{"path":"src/background/controllers/template-fill-controller.js","before":"c5df136f528117ee10e5a74501c1e3143a01b6ad","after":"9e6e08c7796e801f55b403c344007cbc13195149"}]});
const S08_SCOPE = require('../docs/maintenance/KAR228_SUCCESSOR_SCOPE.json');
const S08_METADATA = Object.freeze({"issue":228,"step":"S08","directBasis":"2.0.6.2","sourceCommit":"2a1d243707b9765cf0858a46b4fab2dd9cd34703","archiveSha256":"23ad712693192932028b87a87ad184a112e4f4f935a57b78502b60a3ff540cf2"});
assert.equal(S08_SCOPE.schemaVersion,1);
assert.equal(S08_SCOPE.version,'2.0.7.0');
for(const [key,value] of Object.entries(S08_METADATA))assert.equal(S08_SCOPE[key],value);
assert.deepEqual(S08_SCOPE.runtimeChanges.map(r=>r.path).sort(),["manifest.json","src/app/app-elements.js","src/app/app.css","src/app/app.html","src/app/app.js","src/app/inventory-card-renderer.js","src/app/inventory-loading-state.js","src/app/mass-renewal-ui-controller.js","src/app/record-card-view.js","src/app/shared-ui-helpers.js","src/background/controllers/mass-renewal-controller.js","src/background/controllers/mass-renewal-workflow-controller.js","src/background/services/mass-renewal-watchdog-service.js"]);
assert.deepEqual(S08_SCOPE.addedRuntime,['src/app/inventory-loading-state.js']);
assert.deepEqual(S08_SCOPE.removedRuntime,[]);
assert.deepEqual(S08_SCOPE.reactivatedTests,["tests/kar148-article-type.cjs","tests/kar150-stop-on-error.cjs","tests/kar150-ui-preference.cjs","tests/kar151-mass-title-search.cjs","tests/kar158-compact-category.cjs","tests/kar185-startup-inventory-regression.cjs","tests/kar188-loading-state.cjs"]);
assert.deepEqual(S08_SCOPE.retainedAffectedTests,['tests/kar165-trash-retention-warning.cjs']);
const S10_SCOPE=require('../docs/maintenance/KAR230_SUCCESSOR_SCOPE.json');
const S10_METADATA=Object.freeze({"issue":230,"step":"S10","directBasis":"2.0.7.0","sourceCommit":"0855e649f29a60c63b0a39843a6a70023e29c2a2","archiveSha256":"0202965b5d89c79095f446325719da7a1687e9cdfcfd815dadc2b74e655925f8"});
assert.equal(S10_SCOPE.schemaVersion,1);
assert.equal(S10_SCOPE.version,'2.0.8.0');
for(const [key,value] of Object.entries(S10_METADATA))assert.equal(S10_SCOPE[key],value);
assert.deepEqual(S10_SCOPE.runtimeChanges.map(r=>r.path).sort(),["manifest.json","src/app/app-elements.js","src/app/app.css","src/app/app.html","src/app/app.js","src/app/diagnostics-controls-controller.js","src/background/background-message-router.js","src/background/background.js","src/background/services/diagnostics-service.js","src/shared/message-contract-registry.js"]);
assert.deepEqual(S10_SCOPE.addedRuntime,[]);
assert.deepEqual(S10_SCOPE.removedRuntime,[]);
assert.deepEqual(S10_SCOPE.reactivatedTests,["tests/kar147-diagnostic-occupancy.cjs"]);
assert.deepEqual(S10_SCOPE.reactivatedPartialTests,["tests/kar210-diagnostic-reset-unknown.cjs"]);
assert.deepEqual(S10_SCOPE.retainedAffectedTests,["tests/kar165-trash-retention-warning.cjs"]);
assert.deepEqual(S10_SCOPE.splitExcludedTests,["tests/kar191-diagnostic-recovery.cjs","tests/kar191-diagnostic-zip-integrity.cjs","tests/kar193-diagnostic-reset.cjs"]);
const S11_SCOPE=require('../docs/maintenance/KAR232_SUCCESSOR_SCOPE.json');
const S11_METADATA=Object.freeze({"issue":232,"step":"S11","directBasis":"2.0.8.0","sourceCommit":"c1afce60ec11b5eb4237cb9e50ff336b5508d823","archiveSha256":"2b0af0e08abd3ae6de1f3e6b226adf1faf62fb0478f86463f776f75ef9bbf922"});
assert.equal(S11_SCOPE.schemaVersion,1);
assert.equal(S11_SCOPE.version,'2.0.9.0');
for(const [key,value] of Object.entries(S11_METADATA))assert.equal(S11_SCOPE[key],value);
assert.deepEqual(S11_SCOPE.runtimeChanges,[{"path":"manifest.json","before":"1f9d339e6137e7e5621ad6032abbfadd54a25b3a","after":"06c4b94ce149cddf335aa7c2e0ab5b15a14f9fba"},{"path":"src/background/background.js","before":"4b20fda2e41e952610180a71bc249909772110e4","after":"eb58b52b993048abae52b11ae3eb4763342b9b0d"},{"path":"src/background/services/diagnostic-correlation-service.js","before":null,"after":"20d34540ce17244359310997b09ba12ad54881ce"},{"path":"src/background/services/listing-url-evidence-service.js","before":null,"after":"f9af29aa563a2eec17a5453e73a5ee8a5e3273bc"}]);
assert.deepEqual(S11_SCOPE.addedRuntime,["src/background/services/diagnostic-correlation-service.js","src/background/services/listing-url-evidence-service.js"]);
assert.deepEqual(S11_SCOPE.removedRuntime,[]);
assert.deepEqual(S11_SCOPE.replacementWitnesses,[{"original":"tests/kar175-diagnostic-correlation.cjs","module":"src/background/services/diagnostic-correlation-service.js","witness":"tests/kar232-diagnostic-correlation.cjs"},{"original":"tests/kar175-listing-url-evidence.cjs","module":"src/background/services/listing-url-evidence-service.js","witness":"tests/kar232-listing-url-evidence.cjs"}]);
assert.deepEqual(S11_SCOPE.backgroundBudget,{"chars":190753,"bytes":190881,"lines":3197});
assert.equal(S11_SCOPE.publicFunctionDelta,6);
assert.deepEqual(S11_SCOPE.performance,{"status":"pending","baseline":"2.0.8.0","candidate":"2.0.9.0","mode":"fast","comparison":"matched native Fast-3 per hardware line; no unresolved regression"});
const KAR237_SCOPE=require('../docs/maintenance/KAR237_SUCCESSOR_SCOPE.json');
const KAR237_METADATA=Object.freeze({"issue":237,"directBasis":"2.0.9.0","sourceCommit":"418498e0adfbacc5221dce5d3ab5875c9a127bb6","archiveSha256":"36d886e92d478c468a4fd2aefe05531d7dfa1d205dde29f1f4b4c9ca6f918fc1","aOnlyCommit":"af3f95e92a3c971dbf5838a2b24f7597ceeef7f0","abCommit":"500927da396f718478cbb099440c2933b4cf7daf"});
assert.deepEqual(KAR237_SCOPE,{"schemaVersion":1,"version":"2.0.10.0","issue":237,"directBasis":"2.0.9.0","sourceCommit":"418498e0adfbacc5221dce5d3ab5875c9a127bb6","archiveSha256":"36d886e92d478c468a4fd2aefe05531d7dfa1d205dde29f1f4b4c9ca6f918fc1","aOnlyCommit":"af3f95e92a3c971dbf5838a2b24f7597ceeef7f0","abCommit":"500927da396f718478cbb099440c2933b4cf7daf","runtimeChanges":[{"path":"manifest.json","before":"06c4b94ce149cddf335aa7c2e0ab5b15a14f9fba","after":"e1ab6378da634ae9101f576d8d96850c96b9690d"},{"path":"src/content/template-image-upload.js","before":"c0a0a6cb2fda79d4a2e3bd6b161424bba6d556e1","after":"4351840a41040d4387d3d7d279dc8863b63b0fce"}],"addedRuntime":[],"removedRuntime":[],"performance":{"status":"pending","comparison":"matched native baseline/A-only/A+B on each hardware line; no unresolved regression"}});
const KAR250_SCOPE=require('../docs/maintenance/KAR250_SUCCESSOR_SCOPE.json');
const KAR250_METADATA=Object.freeze({"issue":250,"directBasis":"2.0.10.0","sourceCommit":"02edf0a5993d435dc5e9379ca994f47c458b58e7","archiveSha256":"496a875a52e1d67a3c036ff700261c2ede7768e2ba3514e1b90ce8fba06578ba","implementationCommit":"8aa6a0e6035532d322e1e5ff2e2340c211315bc0"});
assert.deepEqual(KAR250_SCOPE,{"schemaVersion":1,"version":"2.0.11.0","issue":250,"directBasis":"2.0.10.0","sourceCommit":"02edf0a5993d435dc5e9379ca994f47c458b58e7","archiveSha256":"496a875a52e1d67a3c036ff700261c2ede7768e2ba3514e1b90ce8fba06578ba","implementationCommit":"8aa6a0e6035532d322e1e5ff2e2340c211315bc0","runtimeChanges":[{"path":"manifest.json","before":"e1ab6378da634ae9101f576d8d96850c96b9690d","after":"84d56f07150fa6f37f3cb199aec6f537883f2812"},{"path":"src/background/background.js","before":"eb58b52b993048abae52b11ae3eb4763342b9b0d","after":"b7325f36a032bbfac58dfe2aaf19f87e84d5188d"},{"path":"src/background/controllers/renewal-workflow-controller.js","before":"6c9605e418a494d315cedae5301883daf9dc2e2f","after":"79e92a44499cf0e6c47b840d2c6a614742cac0af"},{"path":"src/background/services/managed-tab-worker-service.js","before":"128a7b48ac95c9c1212c7d4bbf905fdb840fc31d","after":"131956418875e8c21de6b2da9d86317fa298fa9b"},{"path":"src/background/services/paid-checkout-recovery-service.js","before":"2ad0a1667c7f2437d48d66442ea84181ef934bb7","after":"6f8c7b38b570669390c580d9550ccdbbf7b55cbf"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"042d4c111b7ae32b997727c61bc5aafc32f53e63","after":"5023f7f19fbbaca2c376feb59d2cf0f370812a0d"},{"path":"src/background/services/renewal-verification-flow.js","before":"18dacdf05f48f2193a90fdcc039b467e4c8775cb","after":"3254a4334dad338f5b30cd998b97c7743194ea9b"},{"path":"src/background/services/tab-registry.js","before":"72eaf94254e83c54b4bfa75b31af7147f2246b9e","after":"ea4cbd85fdd4bb4285f65fb35251dd4931e35bfe"},{"path":"src/content/content.js","before":"9f33ecf4e5b9329c19aadfc6b15b6b85dd63a258","after":"34b422c69efc64a0b37dfe023aebbd7ce9eae18c"},{"path":"src/content/inventory-delete-operations.js","before":"c2571309116f2a8c3be6f3dd1d42cc644a1c38d3","after":"edfafc91c52cda9986748d16a77217955b2a08e5"},{"path":"src/content/inventory-readiness.js","before":"2edb08c42cb9d07aca84eda05610f66c7c76ac57","after":"34c9e8b1550fbb7ae8055a0baf6c030f98f336cf"},{"path":"src/content/inventory-roster-parser.js","before":"614ccf5d2c553c1fc17ea40f8d6ff21188432ec8","after":"d0e73a0bcb1f8f9b14113ccf89fb9f9b61d2a36e"},{"path":"src/content/inventory-runner.js","before":"5096d1bbe55c7f460476a7cb038aed17709fa8ca","after":"206dccf6564812c04e5c63b6b2c60b56ec6d8797"},{"path":"src/shared/my-ads-readiness.js","before":"71117b2646bfab61453eaad2599fe40e44c40ffa","after":"b9520a478a274681f98103837e7f914def117c5e"}],"addedRuntime":[],"removedRuntime":[],"backgroundBudget":{"chars":191612,"bytes":191740,"lines":3203},"performance":{"status":"pending","comparison":"matched native Fast-3 per hardware line; independently assess roster readiness, dialog recognition and fresh-reload handover; no unresolved regression"}});
const KAR250_HOTFIX=Object.freeze({"issue":250,"version":"2.0.11.1","directBasis":"2.0.11.0","sourceCommit":"22afdd5ebff70777e1d5a1500354bad15262389e","archiveSha256":"4e247759332359a2929ae271ed6f2415872562e2314493edfe9323a2325b3b66","runtimeChanges":[{"path":"manifest.json","before":"84d56f07150fa6f37f3cb199aec6f537883f2812","after":"a798b4fb4839a76e7b08cc99e71712d8a42bd2be"}]});
const KAR253_HOTFIX=Object.freeze({"issue":253,"version":"2.0.11.2","directBasis":"2.0.11.1","sourceCommit":"cb746ea96916e4476ab1e4f5b723332226c1440a","archiveSha256":"f9e377084817118cec049a4c09c276050a219890e094dc7343ec9db5fe0ffa11","runtimeChanges":[{"path":"manifest.json","before":"a798b4fb4839a76e7b08cc99e71712d8a42bd2be","after":"288900ad9c99fe864c74f3e36c51fab36aab207c"},{"path":"src/app/inventory-card-renderer.js","before":"90b5ee0dfaf33e33cedf731cb545f45dbf509d63","after":"6b85517a520672b5e0b1f4fc349d375b9313148c"},{"path":"src/background/background.js","before":"b7325f36a032bbfac58dfe2aaf19f87e84d5188d","after":"2ace777e1740cb1b61ace681756eebe1f733e7f2"},{"path":"src/background/controllers/renewal-workflow-controller.js","before":"79e92a44499cf0e6c47b840d2c6a614742cac0af","after":"42d2ff83011b329b9aba21599b12fe109612231d"},{"path":"src/background/repositories/renewal-state-repository.js","before":"f0a613b698fb3a22e0799c38e57d1602a3f8414e","after":"7fd175fbbb813d18cdb569c40691566856b5c357"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"5023f7f19fbbaca2c376feb59d2cf0f370812a0d","after":"4e6d619ebffbcbd42e776aea7d5397e2aa7d6fc9"},{"path":"src/background/services/renewal-reinventory-flow.js","before":"e86870f3a224fb74ac5efefccd872b49da4694be","after":"be5f4ddf729209d527caae3f4c7e0c86f8786a76"},{"path":"src/background/services/renewal-verification-flow.js","before":"3254a4334dad338f5b30cd998b97c7743194ea9b","after":"ac770063ac75005c3f7fb0c2682a206a56d5c028"}]});
const KAR250_DIALOG_HOTFIX=Object.freeze({"issue":250,"version":"2.0.11.3","directBasis":"2.0.11.2","sourceCommit":"948e9cd1d227d26ae83cf969ea601ce968b1cd1f","archiveSha256":"806c395a3a54a23d607c25f824a4053a293f138836919042701bbc4e5bf1304a","runtimeChanges":[{"path":"manifest.json","before":"288900ad9c99fe864c74f3e36c51fab36aab207c","after":"e91e1986ae117dcb27282529db7aa301fd5d8e89"},{"path":"src/content/inventory-delete-operations.js","before":"edfafc91c52cda9986748d16a77217955b2a08e5","after":"77cc01d8f379dfb3fc36db76171874bd7b5d03c2"}]});
const KAR250_R1_HOTFIX=Object.freeze({"issue":250,"version":"2.0.11.4","directBasis":"2.0.11.3","sourceCommit":"18286668fc55113043b338d68ef8270051a8335a","archiveSha256":"2bb589b3e2d77819e449100596f2ac329c56247928a45332728cd7e90a0a51a9","runtimeChanges":[{"path":"manifest.json","before":"e91e1986ae117dcb27282529db7aa301fd5d8e89","after":"5af81889dad53bc3ed5fad3a31bb3c4f50b6ee42"},{"path":"src/background/services/renewal-verification-flow.js","before":"ac770063ac75005c3f7fb0c2682a206a56d5c028","after":"a703f3a9b031e995b027b605e33781a7cd30f0cf"},{"path":"src/content/inventory-delete-operations.js","before":"77cc01d8f379dfb3fc36db76171874bd7b5d03c2","after":"17b0cc58df8d547e0753af4adc3e74e374ed83cd"}]});
const KAR250_R2_HOTFIX=Object.freeze({"issue":250,"version":"2.0.11.5","directBasis":"2.0.11.4","sourceCommit":"b44b6da1a336fa17c4e1507073c11abac3e54e64","archiveSha256":"c3a7efd2c6a0f5d8995c45bd755206afbd0a089c9fd5fd12fbc95b1e881be0c5","runtimeChanges":[{"path":"manifest.json","before":"5af81889dad53bc3ed5fad3a31bb3c4f50b6ee42","after":"27052083fb805f9affc12d5c9294267ace970f4e"},{"path":"src/background/background.js","before":"2ace777e1740cb1b61ace681756eebe1f733e7f2","after":"b8c6fe72bf8946b7fe928d73264192b5ac6d60d6"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"4e6d619ebffbcbd42e776aea7d5397e2aa7d6fc9","after":"2e3db05c233b246cabdaf35c7d86b918ff028ea1"}]});
const KAR250_R3_HOTFIX=Object.freeze({"issue":250,"version":"2.0.11.6","directBasis":"2.0.11.5","sourceCommit":"9f79c5136aa18f5267ff4dd555362f4ff8ce3f23","archiveSha256":"68585791e1c70fafc0613539a3242a3d4a3f9d5da8cbb37cc010663fd97df764","runtimeChanges":[{"path":"manifest.json","before":"27052083fb805f9affc12d5c9294267ace970f4e","after":"8fe0396e223fae2aca08d76c0eff367e88549400"},{"path":"src/background/background.js","before":"b8c6fe72bf8946b7fe928d73264192b5ac6d60d6","after":"f9bfb3659dfa3c850fd22ab1bb9470f184cb71be"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"2e3db05c233b246cabdaf35c7d86b918ff028ea1","after":"3b255134333ecc9e60fbc3f3ab712e8779d1f614"}]});
const KAR233_SCOPE=require('../docs/maintenance/KAR233_SUCCESSOR_SCOPE.json');
assert.deepEqual(KAR233_SCOPE,{"schemaVersion":1,"version":"2.0.12.0","issue":233,"directBasis":"2.0.11.6","sourceCommit":"373cf15d6e1207eced12047a3646e306c32a55d7","archiveSha256":"66631d1690e7f5c07dff8be357018f295ae3f579faef18357f737ad4c315bb67","implementationCommit":"0e5ec891748d5e9257cd21881a8c0734cb12ec72","runtimeChanges":[{"path":"manifest.json","before":"8fe0396e223fae2aca08d76c0eff367e88549400","after":"013cd1fee2b81cfbee5d44b97dd2ae13979c1e80"},{"path":"src/app/app-elements.js","before":"4359e8b5b911b80de4db1139b4f64325c9eb18bf","after":"43781b6cd84dc2121e9d5ce2c07f80b60b48e42b"},{"path":"src/app/app.css","before":"8e33f9044e0ce188e983fe8113fea510523c788b","after":"4cdec2365b62e4616d2c1459e8097a25442aaec5"},{"path":"src/app/app.html","before":"7beb417815b2a937b92fde70d5c8cf621ce92491","after":"54634079366c43896157de7dadf0b4500ee1b103"},{"path":"src/app/app.js","before":"3fa8dda7f2c08fa7503b5b31c4105fecf41bccb3","after":"26c4e6da7342e638c0a077cf0a0ad5a1aca36858"},{"path":"src/app/mass-renewal-ui-controller.js","before":"444b01ecc09e305fd29bb6db5e31625397b75aa4","after":"1944a0314e93321169ca83d8d1b4293294402dd9"},{"path":"src/app/shared-ui-helpers.js","before":"cb6e9736e958dc831384a1f478913ddb8c22d5fd","after":"3bafdef7262fa5ef98bf837ac3b41aac915d2143"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":1,"domBindingDelta":3});
const KAR233_COUNT_SCOPE=Object.freeze({"schemaVersion":1,"version":"2.0.13.0","issue":233,"directBasis":"2.0.12.0","sourceCommit":"08ae3a321a7137094ceaae05c04215bf39f85600","archiveSha256":"14605cc9c1f4635468d6337d12eed13fc0466801c64a04db37fc22519e8b5aba","implementationCommit":"634f91045bd28e7b96f7eca2a834e85c35841f29","runtimeChanges":[{"path":"manifest.json","before":"013cd1fee2b81cfbee5d44b97dd2ae13979c1e80","after":"28e5ca1152652cfd3c800717e332cc17ab87ec78"},{"path":"src/app/app-elements.js","before":"43781b6cd84dc2121e9d5ce2c07f80b60b48e42b","after":"2ae50b108a625e347597418d61ef9f873cd71151"},{"path":"src/app/app.css","before":"4cdec2365b62e4616d2c1459e8097a25442aaec5","after":"16fd05aeb5398b9e6b3c2e447f30b2b26cd84589"},{"path":"src/app/app.html","before":"54634079366c43896157de7dadf0b4500ee1b103","after":"85001c89cd17d8685d70b98852d5cf2847c0a1ca"},{"path":"src/app/app.js","before":"26c4e6da7342e638c0a077cf0a0ad5a1aca36858","after":"1c2ac2a393b4defd2ad7de9a9b9b5b7c70c33692"},{"path":"src/app/mass-renewal-ui-controller.js","before":"1944a0314e93321169ca83d8d1b4293294402dd9","after":"1b18919ec954489ced74043ef31658f314251981"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":0,"domBindingDelta":1});
const KAR265_SCOPE=Object.freeze({"schemaVersion":1,"version":"2.0.14.0","issue":265,"directBasis":"2.0.13.0","sourceCommit":"b761581b3e8403e018f3bb0537b8fc37cd9efcdf","archiveSha256":"aec6cce02bb52738e3095cea0723c6a60433754a99ee1544971331a94eb9851c","implementationCommit":"a059eb49de7fc2d4fffc4979901357758c78ccf8","runtimeChanges":[{"path":"manifest.json","before":"28e5ca1152652cfd3c800717e332cc17ab87ec78","after":"566a86622165aafa183f2295e14c740d914b7cc7"},{"path":"src/content/template-category-flow.js","before":"241708472828576096c2d936061116c1dfc6c056","after":"6e8310cf46d2ac112283b164357db24227ff4f60"},{"path":"src/content/template-filler.js","before":"1281e2c514cc7a412bbd5f6fca45d0454cd2d445","after":"ab373801313643a3b67b8adbe7325698a53d7041"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":0,"domBindingDelta":0});
const KAR252_SCOPE=Object.freeze({"schemaVersion":1,"version":"2.0.15.0","issue":252,"directBasis":"2.0.14.0","sourceCommit":"dabcc04617a310f7dc2b80eca646910105a7aacc","archiveSha256":"33b14b9e06af25de95eb660823ec9f5507ae382a96310ee3fb47cf1103089356","implementationCommit":"904e53fe160731058c33a491bb3139c04e666922","runtimeChanges":[{"path":"manifest.json","before":"566a86622165aafa183f2295e14c740d914b7cc7","after":"5d253defc7430774cb2cb89b95035c0789da0c7b"},{"path":"src/app/inventory-capture-controller.js","before":"f901a3234ce5e7f8a539d06d3ff0a4de2562ab36","after":"58a806e2ca3463838e8a1523d648c469891e518a"},{"path":"src/app/inventory-capture-view.js","before":"e315c6b991459d7dc678fe5cf10407764ea6cca2","after":"8a147194bd8d83f96713aef037129983c22438b5"},{"path":"src/background/controllers/bulk-inventory-controller.js","before":"71e76db0be0b11a2d99d5a493a7d433b4fb9c8cc","after":"e1f00ed6ad1bd03584cc6160d9039e2849b87535"},{"path":"src/background/services/bulk-reconciliation-service.js","before":"ac8d89df11c7b2df397a042c10b59784c04a3078","after":"d8aed82ad4a938614305476cb8b4e12fd1d15383"},{"path":"src/content/inventory-readiness.js","before":"34c9e8b1550fbb7ae8055a0baf6c030f98f336cf","after":"4046579e7b26d901b12ba1c81a2c09722b44b0bd"},{"path":"src/content/inventory-roster-parser.js","before":"d0e73a0bcb1f8f9b14113ccf89fb9f9b61d2a36e","after":"da31ad0005e8b3d93910002b9b6b6d783074b298"},{"path":"src/content/inventory-run-loop.js","before":"10e34eb6d092873decb948d913bf9a32eade295e","after":"0b65b8aff88eb96eb4586ea87231ade9bed5935c"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":0,"domBindingDelta":0});
const KAR227_SCOPE=Object.freeze({"schemaVersion":1,"version":"2.0.16.0","issue":227,"directBasis":"2.0.15.0","sourceCommit":"28386272b5d7cbfa0bc64dcb11a3bb6586fe4f20","archiveSha256":"02b62512749257335128e0a96ae1f464a70c61f421771777b58fd85d7cd4441f","implementationCommit":"1dcd7f982e53d26d3df87d9c960e7a7d207e93db","runtimeChanges":[{"path":"manifest.json","before":"5d253defc7430774cb2cb89b95035c0789da0c7b","after":"02cbaad99d620cb4c60fef19ad0519ffcdedea53"},{"path":"src/app/app.css","before":"16fd05aeb5398b9e6b3c2e447f30b2b26cd84589","after":"af286582daf5884608570d119fc7245b139aa045"},{"path":"src/app/app.js","before":"1c2ac2a393b4defd2ad7de9a9b9b5b7c70c33692","after":"04d71f5c3ea59b4b699caed841f31f8b97bf201a"},{"path":"src/app/inventory-card-renderer.js","before":"6b85517a520672b5e0b1f4fc349d375b9313148c","after":"a62d9ddd9e2e5deab1169ce03927f41715d00a29"},{"path":"src/app/inventory-render-controller.js","before":"e336b2900d8982393ae5f0d8b276dd486bb3ef95","after":"fbf7e87778f49daa2bf2816de9c9420166d451bd"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":1,"domBindingDelta":0});
const KAR269_SCOPE=Object.freeze({"schemaVersion":1,"version":"2.0.17.0","issue":269,"directBasis":"2.0.16.0","sourceCommit":"d4500cd6fcb244cae1a67950dbedab6f2ce41f97","archiveSha256":"2c4a257cb831b7dba87a11566dc114ee087dbd74bdae64026beee3d66aa8f95a","implementationCommit":"a3d5df21dcaf58747557b18d08dbc5e79c3116b9","runtimeChanges":[{"path":"manifest.json","before":"02cbaad99d620cb4c60fef19ad0519ffcdedea53","after":"29de244c5bfc76dcdf8be4cc53e9520b4129675e"},{"path":"src/app/app.js","before":"04d71f5c3ea59b4b699caed841f31f8b97bf201a","after":"1f35cef9718de7bacecb37a25dd76cc9fa931449"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":0,"domBindingDelta":0});
const KAR269_CORRECTION_SCOPE=Object.freeze({"schemaVersion":1,"version":"2.0.18.0","issue":269,"directBasis":"2.0.17.0","sourceCommit":"9d94f5aa6a5cb36f25961b92de0dd3ec7cd8b174","archiveSha256":"b1b48a01d8c4fd5c434898b42947c0148ce8b8df5e6b8a751519c6538d2e8c9c","implementationCommit":"cf6b0c525a358facc7ab85e000d18e861c8b82e6","runtimeChanges":[{"path":"manifest.json","before":"29de244c5bfc76dcdf8be4cc53e9520b4129675e","after":"7149e1524afa52e312ff2de893baabce646d96b1"},{"path":"src/app/app.js","before":"1f35cef9718de7bacecb37a25dd76cc9fa931449","after":"26916b638534c3dc3a85f6e06fcf84dfd4284229"},{"path":"src/app/inventory-loading-state.js","before":"93244c5bf3e395d3bb3efb12c314e2dc6b273048","after":"c3b486f4506806ab0003bc230c6e8c99672bc481"},{"path":"src/app/inventory-render-controller.js","before":"fbf7e87778f49daa2bf2816de9c9420166d451bd","after":"b1b8854532303799a205e5f4d106b65451fee66d"},{"path":"src/app/inventory-card-renderer.js","before":"a62d9ddd9e2e5deab1169ce03927f41715d00a29","after":"b87c64d8ddacd20ee506cce05dfff53ddce78e82"},{"path":"src/app/trash-card-renderer.js","before":"40edf09ad56a9928334c5d31f5e2df2ff432b492","after":"327c76862ccff0723a936ba564114b261dd73135"},{"path":"src/app/inventory-capture-controller.js","before":"58a806e2ca3463838e8a1523d648c469891e518a","after":"19a087608ce6f0d7a473704f7c0dc4bdb07af6fb"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":0,"domBindingDelta":0});
const KAR255_SCOPE=Object.freeze({"schemaVersion":1,"version":"2.0.19.0","issue":255,"directBasis":"2.0.18.0","sourceCommit":"e47e72ee8681d8d5b40a3917ecafb8932ab9e83a","archiveSha256":"dd3a1892955491eed7d413da02ea63c413820cfa4f61ea6e7b6037f308440f10","implementationCommit":"aae69cf1574b7735f38d5cc85596decd51d6c393","runtimeChanges":[{"path":"manifest.json","before":"7149e1524afa52e312ff2de893baabce646d96b1","after":"bc7dbde1ef424a3eae804d9f1444572f9a7dee6f"},{"path":"src/app/actions-diagnostics-controller.js","before":"17c8702ed828e21bbe29dd73acb7f15986788515","after":"bdd71d60c358acbaf34aa187bade7b9ae1633fb5"},{"path":"src/app/app-layout-controller.js","before":"d92a3cdcbce91c71b546266d65f20551e8e04d97","after":"e3c814cc393f9936ae672a2f4155fb388255cb09"},{"path":"src/app/app.html","before":"85001c89cd17d8685d70b98852d5cf2847c0a1ca","after":"27df9ff9466046f3893ca035d73382d16fc15d82"},{"path":"src/app/app.js","before":"26916b638534c3dc3a85f6e06fcf84dfd4284229","after":"42b23d6d080f83b52d3e0ba94fa7899842a6dee4"},{"path":"src/app/diagnostics-controls-controller.js","before":"735e49f9e50999045bd1a16ade8b23033eb403e9","after":"142c56f4c5fefea41f9a08f6ba00367ea2a43d87"},{"path":"src/background/background.js","before":"f9bfb3659dfa3c850fd22ab1bb9470f184cb71be","after":"01bdc56e09fa97902195376bafa3ba0206c17365"},{"path":"src/background/services/diagnostic-export-service.js","before":"9895c405bbc2e466cd07b9e07986be47056df24b","after":"513c3a8d43655227813999f6a41daf7072d5cc0b"},{"path":"src/background/services/diagnostics-service.js","before":"1094a660ab964047fe6f043e6d32c9caae757f6d","after":"e6240cb3db0985b9f1985313fe0196d21b561ddc"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":4,"domBindingDelta":3,"backgroundBudget":{"chars":191961,"bytes":192089,"lines":3207},"appLines":3639});
const KAR255_UX_HOTFIX=Object.freeze({"schemaVersion":1,"issue":255,"version":"2.0.19.1","directBasis":"2.0.19.0","sourceCommit":"60ac7a858d2cfb3cea886f950a85b6f3a4f924f4","implementationCommit":"43f7398f55e5cfb0756247cfb5c158373350012f","archiveSha256":"6314cec9af9caf65ec720c0b6ac2231bad18a0573f25877634579895582ff875","runtimeChanges":[{"path":"manifest.json","before":"bc7dbde1ef424a3eae804d9f1444572f9a7dee6f","after":"5ad5043d7cfb8b5de8402aab23a01cd984b09dc5"},{"path":"src/app/app.css","before":"af286582daf5884608570d119fc7245b139aa045","after":"2469dbd20dcefa50b937de1625ed4967ca77b000"},{"path":"src/app/app.html","before":"27df9ff9466046f3893ca035d73382d16fc15d82","after":"e8406be78d77424e200a834c47ff4ba0017cecec"},{"path":"src/app/diagnostics-controls-controller.js","before":"142c56f4c5fefea41f9a08f6ba00367ea2a43d87","after":"0398ae693492510311923095308ff47a8db17fef"},{"path":"src/background/services/diagnostic-export-service.js","before":"513c3a8d43655227813999f6a41daf7072d5cc0b","after":"3234d94bed9dff2025d3ffc87ec485d79d1b3c06"}],"addedRuntime":[],"removedRuntime":[],"publicFunctionDelta":0,"domBindingDelta":1});
function isKAR255UxHotfixVersion(version) { return version === '2.0.19.1'; }
function isKAR255Version(version) { return version === '2.0.19.0' || isKAR255UxHotfixVersion(version); }
function isKAR269CorrectionVersion(version) { return version === '2.0.18.0' || isKAR255Version(version); }
function isKAR269Version(version) { return version === '2.0.17.0' || isKAR269CorrectionVersion(version); }
function isKAR227Version(version) { return version === '2.0.16.0' || isKAR269Version(version); }
function isKAR252Version(version) { return version === '2.0.15.0' || isKAR227Version(version); }
function isKAR265Version(version) { return version === '2.0.14.0' || isKAR252Version(version); }
function isKAR233CountVersion(version) { return version === '2.0.13.0' || isKAR265Version(version); }
function isKAR233Version(version) { return version === '2.0.12.0' || isKAR233CountVersion(version); }
function isKAR250Version(version) { return ['2.0.11.0','2.0.11.1','2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5','2.0.11.6'].includes(version) || isKAR233Version(version); }
function isKAR237Version(version) { return version === '2.0.10.0' || isKAR250Version(version); }
function isS11Version(version) { return version === '2.0.9.0' || isKAR237Version(version); }
function isS10Version(version) { return version === '2.0.8.0' || isS11Version(version); }
function isS08Version(version) { return version === '2.0.7.0' || isS10Version(version); }
function isS07CleanupVersion(version) { return version === '2.0.6.2' || isS08Version(version); }
function isS07HotfixVersion(version) { return version === '2.0.6.1' || isS07CleanupVersion(version); }
function isS07Version(version) { return version === S07_VERSION || isS07HotfixVersion(version); }
function isS06HotfixVersion(version) { return version === S06_HOTFIX_VERSION || isS07Version(version); }
function isS06Version(version) { return version === S06_VERSION || isS06HotfixVersion(version); }
function isS05Version(version) { return version === S05_VERSION || isS06Version(version); }
function isS04Version(version) { return version === S04_VERSION || isS05Version(version); }
// These predicates denote reviewed capability lineage, never arbitrary future versions.
function isS03Version(version) { return version === S03_VERSION || isS04Version(version); }
function isS09Version(version) { return version === S09_VERSION || isS03Version(version); }
function isReviewedRestoreVersion(version) { return version === '2.0.0.0' || version === '2.0.0.1' || isS09Version(version); }
function expectedRestoredPackage(version,target) {
  if(!isS09Version(version)) return target.packaged;
  assert.ok(target.absent.includes(S09_ADDED));
  const paths=[...target.packaged], index=paths.indexOf('src/app/renewal-settings-controller.js');
  assert.ok(index>=0&&!paths.includes(S09_ADDED));
  paths.splice(index+1,0,S09_ADDED);
  const restored = isS04Version(version)?paths.filter(p=>!S04_REMOVED.includes(p)):paths;
  if(isS08Version(version)) restored.splice(restored.indexOf('src/app/inventory-render-controller.js')+1,0,...S08_SCOPE.addedRuntime);
  if(isS11Version(version)) restored.splice(restored.indexOf('src/background/services/diagnostics-service.js')+1,0,...S11_SCOPE.addedRuntime);
  return restored;
}
function expectedRestoredAbsent(version,target) {
  const paths=isS09Version(version)?target.absent.filter(p=>p!==S09_ADDED):target.absent;
  const restored = isS04Version(version)?[...paths,...S04_REMOVED]:paths;
  const s08=isS08Version(version)?restored.filter(p=>!S08_SCOPE.addedRuntime.includes(p)):restored;
  return isS11Version(version)?s08.filter(p=>!S11_SCOPE.addedRuntime.includes(p)):s08;
}
function expectedRestoredBlob(version, file, historicalBlob) {
  assert.ok(isReviewedRestoreVersion(version), 'unreviewed restored runtime');
  if(isKAR255UxHotfixVersion(version)) {
    const before=expectedRestoredBlob('2.0.19.0',file,historicalBlob);
    const entry=KAR255_UX_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry) return before;
    assert.equal(before,entry.before,`KAR-255 UX hotfix predecessor mismatch ${file}`);
    return entry.after;
  }
  if(isKAR255Version(version)) {
    const before=expectedRestoredBlob('2.0.18.0',file,historicalBlob);
    const entry=KAR255_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry) return before;
    assert.equal(before,entry.before,`KAR-255 exact predecessor mismatch ${file}`);
    return entry.after;
  }
  if(isKAR269CorrectionVersion(version)) {
    const before=expectedRestoredBlob('2.0.17.0',file,historicalBlob);
    const entry=KAR269_CORRECTION_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry) return before;
    assert.equal(before,entry.before,`KAR-269 correction predecessor mismatch ${file}`);
    return entry.after;
  }
  if(isKAR269Version(version)) {
    const before=expectedRestoredBlob('2.0.16.0',file,historicalBlob);
    const entry=KAR269_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-269 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isKAR227Version(version)) {
    const before=expectedRestoredBlob('2.0.15.0',file,historicalBlob);
    const entry=KAR227_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-227 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isKAR252Version(version)) {
    const before=expectedRestoredBlob('2.0.14.0',file,historicalBlob);
    const entry=KAR252_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-252 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isKAR265Version(version)) {
    const before=expectedRestoredBlob('2.0.13.0',file,historicalBlob);
    const entry=KAR265_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-265 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isKAR233CountVersion(version)) {
    const before=expectedRestoredBlob('2.0.12.0',file,historicalBlob);
    const entry=KAR233_COUNT_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-233 count exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isKAR233Version(version)) {
    const before=expectedRestoredBlob('2.0.11.6',file,historicalBlob);
    const entry=KAR233_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-233 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(version==='2.0.11.6') {
    const before=expectedRestoredBlob('2.0.11.5',file,historicalBlob);
    const entry=KAR250_R3_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-250 R3 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(version==='2.0.11.5') {
    const before=expectedRestoredBlob('2.0.11.4',file,historicalBlob);
    const entry=KAR250_R2_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-250 R2 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(version==='2.0.11.4') {
    const before=expectedRestoredBlob('2.0.11.3',file,historicalBlob);
    const entry=KAR250_R1_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-250 R1 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(version==='2.0.11.3') {
    const before=expectedRestoredBlob('2.0.11.2',file,historicalBlob);
    const entry=KAR250_DIALOG_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-250 dialog HOTFIX predecessor changed: '+file);
    return entry.after;
  }
  if(version==='2.0.11.2') {
    const before=expectedRestoredBlob('2.0.11.1',file,historicalBlob);
    const entry=KAR253_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-253 HOTFIX exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(version==='2.0.11.1') {
    const before=expectedRestoredBlob('2.0.11.0',file,historicalBlob);
    const entry=KAR250_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-250 HOTFIX exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isKAR250Version(version)) {
    const before=expectedRestoredBlob('2.0.10.0',file,historicalBlob);
    const entry=KAR250_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before??null,'KAR-250 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isKAR237Version(version)) {
    const before=expectedRestoredBlob('2.0.9.0',file,historicalBlob);
    const entry=KAR237_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before??null,'KAR-237 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isS11Version(version)) {
    const before=expectedRestoredBlob('2.0.8.0',file,historicalBlob);
    const entry=S11_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before??null,'S11 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isS10Version(version)) {
    const before=expectedRestoredBlob('2.0.7.0',file,historicalBlob);
    const entry=S10_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before??null,'S10 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isS08Version(version)) {
    const before=expectedRestoredBlob('2.0.6.2',file,historicalBlob);
    const entry=S08_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before??null,'S08 exact predecessor blob changed: '+file);
    assert.match(entry.after,/^[a-f0-9]{40}$/);
    return entry.after;
  }
  if(isS07CleanupVersion(version)) {
    const before=expectedRestoredBlob('2.0.6.1',file,historicalBlob);
    const entry=S07_CLEANUP.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'S07 cleanup exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isS07HotfixVersion(version)) {
    const before=expectedRestoredBlob(S07_VERSION,file,historicalBlob);
    const entry=S07_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'S07 hotfix exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isS07Version(version)) {
    const before=expectedRestoredBlob(S06_HOTFIX_VERSION,file,historicalBlob);
    const entry=S07_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'S07 exact predecessor blob changed: '+file);
    assert.match(entry.after,/^[a-f0-9]{40}$/);
    return entry.after;
  }
  if(isS06HotfixVersion(version)) {
    const before=expectedRestoredBlob(S06_VERSION,file,historicalBlob);
    const entry=S06_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'S06 hotfix exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(isS06Version(version)) {
    const before=expectedRestoredBlob(S05_VERSION,file,historicalBlob);
    const entry=S06_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'S06 exact predecessor blob changed: '+file);
    assert.match(entry.after,/^[a-f0-9]{40}$/);
    return entry.after;
  }
  if(isS05Version(version)) {
    const before=expectedRestoredBlob(S04_VERSION,file,historicalBlob);
    const entry=S05_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'S05 exact predecessor blob changed: '+file);
    assert.match(entry.after,/^[a-f0-9]{40}$/);
    return entry.after;
  }
  if(isS04Version(version)) {
    const before=expectedRestoredBlob(S03_VERSION,file,historicalBlob);
    const removed=S04_SCOPE.removedRuntime.find(row=>row.path===file);
    if(removed){assert.equal(removed.before,before,'S04 exact retired blob changed: '+file);return null;}
    const entry=S04_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'S04 exact predecessor blob changed: '+file);
    assert.match(entry.after,/^[a-f0-9]{40}$/);
    return entry.after;
  }
  if(isS03Version(version)) {
    const before=expectedRestoredBlob(S09_VERSION,file,historicalBlob);
    const entry=S03_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'S03 exact predecessor blob changed: '+file);
    assert.match(entry.after,/^[a-f0-9]{40}$/);
    return entry.after;
  }
  if(isS09Version(version)) {
    const entry=S09_SCOPE.runtimeChanges.find(row=>row.path===file);
    if(entry) {
      assert.equal(historicalBlob,entry.historicalBlob ?? undefined,'historical source pin changed: '+file);
      assert.match(entry.after,/^[a-f0-9]{40}$/);
      return entry.after;
    }
    return historicalBlob;
  }
  if(version==='2.0.0.1' && file==='src/background/background.js') {
    assert.equal(historicalBlob,'bbdeee5b2c6125545b22de209c4d52fd1bdeb9ad');
    return REVIEWED_HOTFIX.runtimeBlob;
  }
  if(version==='2.0.0.1' && file==='manifest.json') {
    assert.equal(historicalBlob,'d0d3038800b5ebc01ed1e39ea4533beed6fc8089');
    return REVIEWED_HOTFIX.manifestBlob;
  }
  return historicalBlob;
}
// Never alias to legacy PATCH or authorize arbitrary successors.
function assertRestoredBaselineVersion(root = require('node:path').resolve(__dirname,'..')) {
  const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
  const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
  const manifest=read('manifest.json'), pkg=read('package.json'), spec=read('release/release-spec.json');
  const actual=execFileSync('python3',[path.join(root,'scripts/product_version.py'),'--root',root],{encoding:'utf8'}).trim();
  assert.ok(isReviewedRestoreVersion(actual),'Only exact KAR-210 baseline or KAR-212 reviewed hotfix qualifies');
  if(actual==='2.0.0.1') assert.deepEqual(spec.hotfix,REVIEWED_HOTFIX);
  else assert.equal(spec.hotfix,undefined,'baseline must not carry active hotfix metadata');
  if(isS09Version(actual)) assert.deepEqual(spec.s09,S09_METADATA);
  else assert.equal(spec.s09,undefined,'baseline must not carry S09 successor metadata');
  if(isS03Version(actual)) assert.deepEqual(spec.s03,S03_METADATA);
  else assert.equal(spec.s03,undefined,'older baseline must not carry S03 successor metadata');
  if(isS04Version(actual)) assert.deepEqual(spec.s04,S04_METADATA);
  else assert.equal(spec.s04,undefined,'older baseline must not carry S04 successor metadata');
  if(isS05Version(actual)) assert.deepEqual(spec.s05,S05_METADATA);
  else assert.equal(spec.s05,undefined,'older baseline must not carry S05 successor metadata');
  if(isS06Version(actual)) assert.deepEqual(spec.s06,S06_METADATA);
  else assert.equal(spec.s06,undefined,'older baseline must not carry S06 successor metadata');
  if(isS06HotfixVersion(actual)) assert.deepEqual(spec.s06Hotfix,S06_HOTFIX);
  else assert.equal(spec.s06Hotfix,undefined,'earlier source must not carry S06 hotfix metadata');
  if(isS07Version(actual)) assert.deepEqual(spec.s07,S07_SCOPE);
  else assert.equal(spec.s07,undefined,'earlier source must not carry S07 metadata');
  if(isS07HotfixVersion(actual)) assert.deepEqual(spec.s07Hotfix,S07_HOTFIX);
  else assert.equal(spec.s07Hotfix,undefined,'earlier source must not carry S07 hotfix metadata');
  if(isS07CleanupVersion(actual)) assert.deepEqual(spec.s07Cleanup,S07_CLEANUP);
  else assert.equal(spec.s07Cleanup,undefined,'earlier source must not carry S07 cleanup metadata');
  if(isKAR255UxHotfixVersion(actual)) {
    assert.deepEqual(spec.kar255UxHotfix,KAR255_UX_HOTFIX);
    assert.equal(spec.directBasisNativeGreen,false);assert.equal(spec.directBasisNativeRed,true);assert.equal(spec.directBasisNativePending,false);
  } else assert.equal(spec.kar255UxHotfix,undefined);
  if(isKAR255Version(actual)) {
    assert.deepEqual(spec.kar255,KAR255_SCOPE);
    if(!isKAR255UxHotfixVersion(actual)) { assert.equal(spec.directBasisNativeGreen,true);assert.equal(spec.directBasisNativeRed,false);assert.equal(spec.directBasisNativePending,false); }
  } else assert.equal(spec.kar255,undefined);
  if(isKAR269CorrectionVersion(actual)) {
    assert.deepEqual(spec.kar269Correction,KAR269_CORRECTION_SCOPE);
    if(!isKAR255Version(actual)) { assert.equal(spec.directBasisNativeGreen,false);assert.equal(spec.directBasisNativeRed,true);assert.equal(spec.directBasisNativePending,false); }
  } else assert.equal(spec.kar269Correction,undefined);
  if(isKAR269Version(actual)) assert.deepEqual(spec.kar269,KAR269_SCOPE);
  else assert.equal(spec.kar269,undefined,'earlier source must not carry view scroll metadata');
  if(isKAR227Version(actual)) assert.deepEqual(spec.kar227,KAR227_SCOPE);
  else assert.equal(spec.kar227,undefined,'earlier source must not carry reveal metadata');
  if(isKAR252Version(actual)) assert.deepEqual(spec.kar252,KAR252_SCOPE);
  else assert.equal(spec.kar252,undefined,'earlier source must not carry inventory-readiness metadata');
  if(isKAR265Version(actual)) assert.deepEqual(spec.kar265,KAR265_SCOPE);
  else assert.equal(spec.kar265,undefined,'earlier source must not carry category-readiness metadata');
  if(isKAR233CountVersion(actual)) assert.deepEqual(spec.kar233Count,KAR233_COUNT_SCOPE);
  else assert.equal(spec.kar233Count,undefined,'earlier source must not carry count metadata');
  if(isKAR233Version(actual)) assert.deepEqual(spec.kar233,KAR233_SCOPE);
  else assert.equal(spec.kar233,undefined,'earlier source must not carry KAR-233 metadata');
  if(actual==='2.0.11.6'||isKAR233Version(actual)) assert.deepEqual(spec.kar250R3Hotfix,KAR250_R3_HOTFIX);
  else assert.equal(spec.kar250R3Hotfix,undefined);
  if(['2.0.11.5','2.0.11.6','2.0.12.0','2.0.13.0','2.0.14.0','2.0.15.0','2.0.16.0','2.0.17.0','2.0.18.0','2.0.19.0','2.0.19.1'].includes(actual)) assert.deepEqual(spec.kar250R2Hotfix,KAR250_R2_HOTFIX);
  else assert.equal(spec.kar250R2Hotfix,undefined);
  if(['2.0.11.4','2.0.11.5','2.0.11.6','2.0.12.0','2.0.13.0','2.0.14.0','2.0.15.0','2.0.16.0','2.0.17.0','2.0.18.0','2.0.19.0','2.0.19.1'].includes(actual)) assert.deepEqual(spec.kar250R1Hotfix,KAR250_R1_HOTFIX);
  else assert.equal(spec.kar250R1Hotfix,undefined);
  if(['2.0.11.3','2.0.11.4','2.0.11.5','2.0.11.6','2.0.12.0','2.0.13.0','2.0.14.0','2.0.15.0','2.0.16.0','2.0.17.0','2.0.18.0','2.0.19.0','2.0.19.1'].includes(actual)) assert.deepEqual(spec.kar250DialogHotfix,KAR250_DIALOG_HOTFIX);
  else assert.equal(spec.kar250DialogHotfix,undefined);
  if(['2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5','2.0.11.6','2.0.12.0','2.0.13.0','2.0.14.0','2.0.15.0','2.0.16.0','2.0.17.0','2.0.18.0','2.0.19.0','2.0.19.1'].includes(actual)) assert.deepEqual(spec.kar253Hotfix,KAR253_HOTFIX);
  else assert.equal(spec.kar253Hotfix,undefined,'earlier source must not carry KAR-253 metadata');
  if(['2.0.11.1','2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5','2.0.11.6','2.0.12.0','2.0.13.0','2.0.14.0','2.0.15.0','2.0.16.0','2.0.17.0','2.0.18.0','2.0.19.0','2.0.19.1'].includes(actual)) assert.deepEqual(spec.kar250Hotfix,KAR250_HOTFIX);
  else assert.equal(spec.kar250Hotfix,undefined,'earlier source must not carry KAR-250 identity HOTFIX metadata');
  if(isKAR250Version(actual)) assert.deepEqual(spec.kar250,KAR250_METADATA);
  else assert.equal(spec.kar250,undefined,'earlier source must not carry KAR-250 metadata');
  if(isKAR237Version(actual)) assert.deepEqual(spec.kar237,KAR237_METADATA);
  else assert.equal(spec.kar237,undefined,'earlier source must not carry KAR-237 metadata');
  if(isS11Version(actual)) assert.deepEqual(spec.s11,S11_METADATA);
  else assert.equal(spec.s11,undefined,'earlier source must not carry S11 metadata');
  if(isS10Version(actual)) assert.deepEqual(spec.s10,S10_METADATA);
  else assert.equal(spec.s10,undefined,'earlier source must not carry S10 metadata');
  if(isS08Version(actual)) assert.deepEqual(spec.s08,S08_METADATA);
  else assert.equal(spec.s08,undefined,'earlier source must not carry S08 metadata');
  assert.equal(manifest.version,actual);
  assert.equal(manifest.manifest_version,3);
  assert.equal(manifest.version_name,undefined);
  assert.equal(pkg.version,isKAR255Version(actual)?'2.0.19':isKAR269CorrectionVersion(actual)?'2.0.18':isKAR269Version(actual)?'2.0.17':isKAR227Version(actual)?'2.0.16':isKAR252Version(actual)?'2.0.15':isKAR265Version(actual)?'2.0.14':isKAR233CountVersion(actual)?'2.0.13':isKAR233Version(actual)?'2.0.12':isKAR250Version(actual)?'2.0.11':isKAR237Version(actual)?'2.0.10':isS11Version(actual)?'2.0.9':isS10Version(actual)?'2.0.8':isS08Version(actual)?'2.0.7':isS07Version(actual)?'2.0.6':isS06Version(actual)?'2.0.5':isS05Version(actual)?'2.0.4':isS04Version(actual)?'2.0.3':isS03Version(actual)?'2.0.2':isS09Version(actual)?'2.0.1':'2.0.0');
  assert.equal(pkg.displayVersion,actual);
  assert.equal(spec.directBasis,isKAR255UxHotfixVersion(actual)?'2.0.19.0':isKAR255Version(actual)?'2.0.18.0':isKAR269CorrectionVersion(actual)?'2.0.17.0':isKAR269Version(actual)?'2.0.16.0':isKAR227Version(actual)?'2.0.15.0':isKAR252Version(actual)?'2.0.14.0':isKAR265Version(actual)?'2.0.13.0':isKAR233Version(actual)?'2.0.11.6':isKAR250Version(actual)?'2.0.10.0':isKAR237Version(actual)?'2.0.9.0':isS11Version(actual)?'2.0.8.0':isS10Version(actual)?'2.0.7.0':isS08Version(actual)?'2.0.6.2':isS07CleanupVersion(actual)?'2.0.6.1':isS07HotfixVersion(actual)?'2.0.6.0':isS07Version(actual)?'2.0.5.1':isS06HotfixVersion(actual)?'2.0.5.0':isS06Version(actual)?'2.0.4.0':isS05Version(actual)?'2.0.3.0':isS04Version(actual)?'2.0.2.0':isS03Version(actual)?'2.0.1.0':isS09Version(actual)?'2.0.0.1':'1.23.48');
  assert.equal(spec.goldBaseline,'1.21.15');
  assert.equal(spec.performanceRunRequired,true);
  assert.deepEqual([...manifest.permissions].sort(),(isS04Version(actual)?[...PERMISSIONS]:[...PERMISSIONS,'nativeMessaging']).sort());
  assert.deepEqual([...manifest.host_permissions].sort(),[...HOST_PERMISSIONS].sort());
  assert.equal(createHash('sha256').update(Buffer.from(manifest.key||'','base64')).digest('hex'),MANIFEST_KEY_SHA256);
  assert.equal(spec.safety.runtimeSubmitCalls,0);
  assert.equal(spec.safety.runtimeRequestSubmitCalls,0);
  assert.equal(spec.safety.noNewRuntimeBoundary,true);
  assert.equal(spec.safety.publishViaVisibleGuardedControlOnly,true);
  assert.equal(spec.safety.unsafePostPublishRemainsFailClosed,true);
  // Real coverage and native acceptance are separate gates, never inferred from a version.
  return actual;
}

module.exports = { KAR255_UX_HOTFIX, isKAR255UxHotfixVersion, KAR255_SCOPE, isKAR255Version, KAR269_CORRECTION_SCOPE, isKAR269CorrectionVersion, KAR269_SCOPE, isKAR269Version, KAR227_SCOPE, isKAR227Version, KAR252_SCOPE, isKAR252Version, KAR265_SCOPE, isKAR265Version, KAR233_COUNT_SCOPE, isKAR233CountVersion, KAR233_SCOPE, isKAR233Version, KAR250_R3_HOTFIX, KAR250_R2_HOTFIX, KAR250_R1_HOTFIX, KAR250_DIALOG_HOTFIX, KAR253_HOTFIX, KAR250_HOTFIX, KAR250_SCOPE, isKAR250Version, KAR237_SCOPE, isKAR237Version, S11_SCOPE, isS11Version, S10_SCOPE, isS10Version, S08_SCOPE, isS08Version, S07_CLEANUP, isS07CleanupVersion, S07_HOTFIX, isS07HotfixVersion, S07_SCOPE, isS07Version, S06_HOTFIX, isS06HotfixVersion, S06_SCOPE, isS06Version, S05_SCOPE, isS05Version, S04_SCOPE, isS04Version, S03_SCOPE, isS03Version, S09_SCOPE, isS09Version, expectedRestoredPackage, expectedRestoredAbsent, isReviewedRestoreVersion, expectedRestoredBlob, assertRestoredBaselineVersion, isCurrentPatchVersion, assertCompatibleCurrentPatch, includesActivePatch, includesSupportedRelease, expectedManifestPermissions };
