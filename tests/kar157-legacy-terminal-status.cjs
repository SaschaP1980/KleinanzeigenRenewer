'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const MassController = require(path.join(root, 'src/background/controllers/mass-renewal-controller.js'));
const WatchdogService = require(path.join(root, 'src/background/services/mass-renewal-watchdog-service.js'));
let WorkflowApi;
const context = vm.createContext({
  console, Date, Promise, Set, Map, Object, Array, String, Number, Boolean, RegExp, Error,
  KRDeps: { register(name, api) { if (name === 'KRMassRenewalWorkflowController') WorkflowApi = api; } }
});
vm.runInContext(fs.readFileSync(path.join(root, 'src/background/controllers/mass-renewal-workflow-controller.js'), 'utf8'), context);
assert.equal(typeof WorkflowApi?.create, 'function');

function harness({ preference, failures = [], savedBatch = null, isolatedStatusQuery = false } = {}) {
  const items = ['one', 'two', 'three', 'four', 'five', 'six'].map((id, index) => ({
    inventoryId: id, adId: String(index + 101), profileId: 'p1', title: id,
    price: { displayed: '10 €' }, listingMeta: { endDateDisplay: 'morgen' }
  }));
  const state = new Map();
  const key = 'massRenewalStopOnErrorPreferenceV1';
  if (preference !== undefined) state.set(key, preference);
  if (savedBatch) state.set('massRenewalBatchV1', structuredClone(savedBatch));
  const diagnostics = [];
  let batchWrites = 0;
  const local = {
    async get(k) { return { [k]: isolatedStatusQuery ? structuredClone(state.get(k)) : state.get(k) }; },
    async set(data) { for (const [k, v] of Object.entries(data)) { state.set(k, structuredClone(v)); if (k === 'massRenewalBatchV1') batchWrites++; } },
    async remove(k) { state.delete(k); if (k === 'massRenewalBatchV1') batchWrites++; }
  };
  const logDiagnostic = async (level, event, data) => { if (isolatedStatusQuery) diagnostics.push({ level, event, data }); };
  const controller = MassController.create({
    storageLocal: local, progressFlushMs: 1e9,
    broadcastInventoryChanged: () => {},
    logDiagnostic
  });
  // Match the real classic-script background facade: the workflow resolves this global counter.
  context.massRenewalBatchCounts = controller.massRenewalBatchCounts;
  let count = 0;
  let startCount = 0;
  const scheduled = [];
  let sessions = {};
  const workflow = WorkflowApi.create({
    readRenewalSessions: async () => sessions,
    writeRenewalSessions: async x => { sessions = structuredClone(x); },
    mutateMassRenewalBatch: controller.mutateMassRenewalBatch,
    applyMassRenewalStopState: controller.applyMassRenewalStopState,
    applyMassRenewalFinalState: controller.applyMassRenewalFinalState,
    touchMassRenewalItemProgress: controller.touchMassRenewalItemProgress,
    massRenewalTerminalOutcome: controller.massRenewalTerminalOutcome,
    massRenewalPublicSnapshot: controller.massRenewalPublicSnapshot,
    readMassRenewalBatch: controller.readMassRenewalBatch,
    writeMassRenewalBatch: controller.writeMassRenewalBatch,
    withMassRenewalMutation: controller.withMassRenewalMutation,
    dropMassRenewalProgress: () => {},
    logDiagnostic,
    sessionCorrelationContext: (s, extra = {}) => ({ ...extra }),
    normalizeRenewalPhaseAttempts: n => Number(n || 3),
    startTemplateFillUnlocked: async id => {
      startCount += 1;
      if (failures.includes(id)) throw Error(id === 'four' ? 'Kategorie konnte nicht ausgewählt werden' : 'Failed to start ' + id);
      return { renewalId: 'renewal-' + id, operationId: 'op-' + id };
    },
    withInsertionStartGate: fn => fn(),
    assertInsertionStartAvailable: async () => {},
    getProfileState: async () => ({ selectedProfileId: 'p1', profiles: [{ profileId: 'p1', displayName: 'Example' }] }),
    assertSelectedProfileMatchesLiveAccount: async () => {},
    getInventory: async id => items.find(x => x.inventoryId === id) || null,
    isTrashRecord: () => false,
    assertTemplateSourceReady: () => {},
    getRenewalConfiguration: async () => ({ renewalMode: 'fast', maxPhaseAttempts: 3 }),
    normalizeRenewalMode: x => x === 'fast' ? 'fast' : 'safe',
    finishRenewalReplacement: async () => {},
    retryRenewalVerification: async () => {},
    discardRenewalDraft: async () => {},
    publicAvailabilityPending: () => false,
    readFillSessions: async () => ({}),
    classifyKleinanzeigenInsertionErrorUrl: () => ({ isError: false }),
    terminalizeTemplateFillOnPlatformError: async () => {},
    terminalizeTemplateFillForWatchdog: async () => {},
    persistRenewalSession: async () => {},
    cryptoApi: { randomUUID: () => 'uuid-' + ++count },
    chromeApi: { storage: { local }, tabs: { get: async () => null } },
    queueMicrotaskFn: fn => scheduled.push(fn),
    setTimeoutFn: () => 12345,
    clearTimeoutFn: () => {},
    MASS_RENEWAL_MAX_ITEMS: 10,
    MASS_RENEWAL_WATCHDOG_STALE_MS: 300000,
    MASS_RENEWAL_WATCHDOG_TICK_MS: 20000,
    UNASSIGNED_PROFILE_ID: '__unassigned__',
    massRenewalWatchdogServiceApi: WatchdogService
  });
  return { workflow, controller, local, key, scheduled, diagnostics, get batchWrites() { return batchWrites; }, get starts() { return startCount; } };
}


async function runKar157({ originalOnly = false } = {}) {
  // Persisted records use the real controller, status-query normalizer and watchdog.
  // Clone storage reads as Chrome does; a mutation that was not written is not persistence.
  const cases = [
    { name: 'legacy null policy', policy: null, status: 'complete' },
    { name: 'legacy missing policy', status: 'complete' },
    { name: 'frozen true policy', policy: true, status: 'complete' },
    { name: 'frozen false policy', policy: false, status: 'complete' },
    { name: 'cancelled item', policy: null, status: 'stopped', items: ['success', 'success', 'cancelled'] },
    { name: 'failed item', policy: null, status: 'complete-with-attention', items: ['success', 'success', 'error'] },
    { name: 'review item', policy: null, status: 'complete-with-attention', items: ['success', 'success', 'needs-review'] },
    { name: 'cancelled and failed items', policy: null, status: 'stopped-with-attention', items: ['success', 'cancelled', 'error'] },
    { name: 'queued item', policy: null, status: 'running', items: ['success', 'success', 'queued'] },
    { name: 'running item', policy: null, status: 'running', items: ['success', 'success', 'running'] },
    { name: 'blocked legacy outcome', policy: null, status: 'needs-review', items: ['success', 'success', 'needs-review'], blocked: true },
    { name: 'incorrectly stopped successful batch', policy: null, status: 'stopped', expected: 'complete' },
    { name: 'explicit stop request', policy: null, status: 'stopped', explicitStop: true }
  ];
  let passed = 0;
  const failed = [];
  for (const row of originalOnly ? cases.slice(0, 2) : cases) {
    try {
      const now = new Date().toISOString();
      const savedBatch = {
        batchId: 'kar157-fixture', revision: 7, profileId: 'p1', renewalMode: 'fast',
        status: row.status, currentIndex: row.status === 'running' ? 2 : null,
        createdAt: now, updatedAt: now, completedAt: row.status === 'running' ? null : now,
        stopAfterCurrentRequested: row.explicitStop === true, stopOnErrorTriggered: false,
        items: (row.items || ['success', 'success', 'success']).map((status, index) => ({
          index, inventoryId: String(101 + index), sourceAdId: String(101 + index),
          status, stage: row.blocked && index === 2 ? 'source-delete-outcome-unverified' : status
        }))
      };
      if (Object.hasOwn(row, 'policy')) savedBatch.stopOnError = row.policy;
      const h = harness({ savedBatch, isolatedStatusQuery: true });
      const expected = row.expected || row.status;
      const first = await h.workflow.getMassRenewalBatchStatus();
      const second = await h.workflow.getMassRenewalBatchStatus();
      const normalized = await h.workflow.normalizeMassRenewalBatchTopLevelStatus(savedBatch.batchId, 'kar157-repeat');
      const persisted = await h.controller.readMassRenewalBatch();
      assert.equal(first.status, expected, 'first status query');
      assert.equal(second.status, expected, 'repeated status query');
      assert.equal(normalized.status, expected, 'explicit normalization');
      assert.equal(persisted.status, expected, 'persisted status');
      assert.equal(Object.hasOwn(persisted, 'stopOnError'), Object.hasOwn(savedBatch, 'stopOnError'));
      assert.equal(persisted.stopOnError, savedBatch.stopOnError, 'immutable policy');
      assert.deepEqual(persisted.items, savedBatch.items, 'no item changes');
      assert.equal(h.starts, 0, 'no automatic ad start');
      assert.equal(h.scheduled.length, 0, 'no queued work');
      if (row.expected) {
        assert.equal(h.batchWrites, 1, 'one genuine correction');
        assert.equal(persisted.revision, savedBatch.revision + 1);
        assert.equal(h.diagnostics.length, 1, 'one diagnostic only');
        assert.equal(h.diagnostics[0].event, 'MASS_RENEWAL_BATCH_STATUS_NORMALIZED');
        const d = h.diagnostics[0].data;
        assert.equal(d.trigger, 'status-query');
        assert.equal(d.previousStatus, 'stopped');
        assert.equal(d.status, 'complete');
        assert.equal(d.total, 3);
        assert.equal(d.success, 3);
        assert.equal(d.attention, 0);
        assert.equal(d.cancelled, 0);
      } else {
        assert.equal(h.batchWrites, 0, 'read-only stable status');
        assert.deepEqual(persisted, savedBatch, 'stored record unchanged');
        assert.equal(h.diagnostics.length, 0, 'no normalization or swallowed mutation error');
      }
      passed++;
      console.log('PASS KAR-157 ' + row.name);
    } catch (error) {
      failed.push(row.name + ': ' + error.message);
      console.error('FAIL KAR-157 ' + failed[failed.length - 1]);
    }
  }
  assert.equal(failed.length, 0, 'KAR-157 failures: ' + failed.join('; '));
  console.log(passed + ' KAR-157 status-query regression cases PASS');
}

runKar157({ originalOnly: process.argv.includes('--kar157-original-only') })
  .catch(error => { console.error(error); process.exitCode = 1; });
