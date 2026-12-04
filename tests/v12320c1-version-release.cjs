const { includesSupportedRelease, assertRestoredBaselineVersion } = require('./current-patch-policy.cjs');
const assert = require('assert');
const fs = require('fs');
const manifest = JSON.parse(fs.readFileSync('manifest.json','utf8'));
const pkg = JSON.parse(fs.readFileSync('package.json','utf8'));
const lock = JSON.parse(fs.readFileSync('package-lock.json','utf8'));
const spec = JSON.parse(fs.readFileSync('release/release-spec.json','utf8'));
const arch = JSON.parse(fs.readFileSync('docs/history/architecture/architecture-progress-v1.23.20_c1.json','utf8'));
function pass(name, fn) { fn(); console.log(`PASS ${name}`); }
pass('v1.23.20_c1 release evidence remains explicit under later correction builds',()=>{
  assert.equal(arch.packageVersion,'1.23.20_c1');
  if (require('./current-patch-policy.cjs').isReviewedRestoreVersion(manifest.version)) {
    assertRestoredBaselineVersion();
    assert.equal(spec.directBasis,manifest.version==='2.0.19.1'?'2.0.19.0':manifest.version==='2.0.19.0'?'2.0.18.0':manifest.version==='2.0.18.0'?'2.0.17.0':manifest.version==='2.0.17.0'?'2.0.16.0':manifest.version==='2.0.16.0'?'2.0.15.0':version==='2.0.15.0'?'2.0.14.0':manifest.version==='2.0.14.0'?'2.0.13.0':(['2.0.12.0','2.0.13.0'].includes(manifest.version))?'2.0.11.6':['2.0.11.0','2.0.11.1','2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5','2.0.11.6'].includes(manifest.version)?'2.0.10.0':manifest.version==='2.0.10.0'?'2.0.9.0':manifest.version==='2.0.9.0'?'2.0.8.0':manifest.version==='2.0.8.0'?'2.0.7.0':manifest.version==='2.0.7.0'?'2.0.6.2':manifest.version==='2.0.6.2'?'2.0.6.1':manifest.version==='2.0.6.1'?'2.0.6.0':manifest.version==='2.0.6.0'?'2.0.5.1':manifest.version==='2.0.5.1'?'2.0.5.0':manifest.version==='2.0.5.0'?'2.0.4.0':manifest.version==='2.0.4.0'?'2.0.3.0':manifest.version==='2.0.3.0'?'2.0.2.0':manifest.version==='2.0.2.0'?'2.0.1.0':manifest.version==='2.0.1.0'?'2.0.0.1':'1.23.48');
  } else if (manifest.version === '1.23.20') {
    assert.equal(manifest.version_name,'1.23.20_c1');
    assert.equal(pkg.version,'1.23.20');
    assert.equal(pkg.displayVersion,'1.23.20');
    assert.equal(lock.version,'1.23.20');
    assert.equal(lock.packages[''].version,'1.23.20');
    assert.equal(spec.packageVersion,'1.23.20_c1');
  } else {
    assert.ok(includesSupportedRelease(['1.23.22','1.23.23','1.23.24'], manifest.version));
    assert.equal(spec.directBasis,'1.23.20_c1');
  }
});
pass('correction basis and native-red cause remain archived',()=>{
  assert.equal(arch.directBasis,'1.23.20');
  assert.equal(arch.directBasisNativePerformancePreparationRed,true);
  assert.equal(arch.nativeEvidence.exportedEntries,35);
  assert.equal(arch.nativeEvidence.representedEvents,39);
  assert.equal(arch.nativeEvidence.startedEventPresent,false);
  assert.equal(arch.nativeEvidence.staleBatchId,'19b07d73-85fc-48f8-ab3c-df3c7ee80fcb');
});
pass('c1 series-final evidence remains archived',()=>{
  assert.equal(arch.seriesFinal,true);
  assert.equal(arch.nextPlannedBuild,null);
  assert.equal(arch.performanceRunRequired,true);
  assert.equal(arch.performanceGateVersion,'1.23.20_c1');
});
pass('correction remains narrowly scoped and fail-closed',()=>{
  assert.equal(arch.fix.newRuntimeBoundary,false);
  assert.equal(arch.fix.newMessageType,false);
  assert.equal(arch.fix.autoPublishChanged,false);
  assert.equal(arch.fix.draftWorkflowPersisted,false);
  assert.equal(arch.fix.sameTrackedBatchTerminalTransitionPreserved,true);
});

pass('public API coverage evidence is deterministic for release checkpoints',()=>{
  const report = fs.readFileSync('scripts/v12319-coverage-report.cjs','utf8');
  assert.match(report,/executionCount:runtimeExecuted\?1:0/,
    'public API report must normalize run-dependent V8 counts to binary execution evidence');
});
console.log('PASS v1.23.20_c1 version/release contract');
