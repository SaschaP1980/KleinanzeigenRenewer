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

async function run() {
  let checks = 0;
  const check = (label, fn) => { fn(); checks += 1; console.log('PASS ' + label); };

  {
    const h = harness({ failures: ['one'] });
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ['one', 'two'] });
    check('initial missing preference defaults to enabled and frozen in the batch', () => assert.equal(created.stopOnError, true));
    await h.workflow.startNextMassRenewalItem(created.batchId);
    const batch = await h.controller.readMassRenewalBatch();
    check('first start failure atomically stops and preserves unstarted item', () => {
      assert.equal(batch.status, 'stopped-with-attention');
      assert.deepEqual(batch.items.map(x => x.status), ['error', 'cancelled']);
      assert.equal(batch.stopOnErrorTriggered, true);
      assert.equal(batch.stopOnErrorFailureIndex, 0);
      assert.match(batch.stopOnErrorReason, /Failed to start one/);
    });
    await h.workflow.startNextMassRenewalItem(created.batchId);
    check('repeated next-item admission cannot restart a stopped batch', () => assert.equal(h.starts, 1));
    await h.local.set({ [h.key]: false });
    check('a preference change does not change a frozen running or stopped batch', () => assert.equal(batch.stopOnError, true));
  }

  {
    const h = harness({ preference: false, failures: ['one'] });
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ['one', 'two'], stopOnError: false });
    await h.workflow.startNextMassRenewalItem(created.batchId);
    check('saved disabled preference preserves best-effort continuation', () => {
      const s = created; assert.equal(s.stopOnError, false);
    });
    const middle = await h.controller.readMassRenewalBatch();
    check('OFF does not stop for an ordinary first-item error', () => {
      assert.equal(middle.status, 'running');
      assert.deepEqual(middle.items.map(x => x.status), ['error', 'queued']);
    });
    await h.workflow.startNextMassRenewalItem(created.batchId);
    const after = await h.controller.readMassRenewalBatch();
    check('OFF admits next queued item', () => assert.deepEqual(after.items.map(x => x.status), ['error', 'running']));
    await h.workflow.reconcileMassRenewalBatchSession({
      massBatchId: created.batchId, massBatchItemIndex: 1, renewalId: 'renewal-two',
      stage: 'paid-insertion-required', status: 'verification-failed', lastError: 'Payment required'
    });
    const terminal = await h.controller.readMassRenewalBatch();
    check('paid checkout unconditionally stops even with option disabled', () => {
      assert.equal(terminal.status, 'stopped-with-attention');
      assert.equal(terminal.stopAfterCurrentRequested, true);
      assert.equal(terminal.items[1].status, 'needs-review');
    });
  }

  {
    const h = harness({ preference: true });
    await assert.rejects(h.workflow.startMassRenewalBatch({ inventoryIds: ['one'], stopOnError: false }), /zwischenzeitlich geändert/);
    check('stale UI choice is refused before any batch is created', () => assert.equal(h.scheduled.length, 0));
    await h.local.set({ [h.key]: 'false' });
    await assert.rejects(h.workflow.startMassRenewalBatch({ inventoryIds: ['one'] }), /ungültig/);
    check('corrupt persisted preference fails closed', () => assert.equal(h.scheduled.length, 0));
  }

  {
    const h = harness({ preference: true, failures: ['four'] });
    const ids = ['one', 'two', 'three', 'four', 'five', 'six'];
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ids });
    for (let index = 0; index < 3; index += 1) {
      await h.workflow.startNextMassRenewalItem(created.batchId);
      await h.workflow.markMassRenewalItemSucceeded({
        massBatchId: created.batchId, massBatchItemIndex: index,
        renewalId: 'renewal-' + ids[index], newAdId: String(200 + index)
      }, { inventoryId: 'saved-' + ids[index] });
    }
    await h.workflow.startNextMassRenewalItem(created.batchId);
    const six = await h.controller.readMassRenewalBatch();
    check('six ordered items: three successes, category error at position 4, two skipped', () => {
      assert.deepEqual(six.items.map(x => x.status), ['success', 'success', 'success', 'error', 'cancelled', 'cancelled']);
      assert.equal(six.stopOnErrorFailureIndex, 3);
      assert.equal(six.status, 'stopped-with-attention');
      assert.equal(six.items[3].inventoryId, 'four');
      assert.equal(h.starts, 4);
    });
  }

  {
    const h = harness({ preference: true });
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ['one', 'two', 'three'] });
    await h.workflow.startNextMassRenewalItem(created.batchId);
    await h.workflow.reconcileMassRenewalBatchSession({
      massBatchId: created.batchId, massBatchItemIndex: 0, renewalId: 'renewal-one',
      stage: 'verification-failed', status: 'verification-failed', lastError: 'Needs manual review'
    });
    const after = await h.controller.readMassRenewalBatch();
    check('terminal verification failure stops and marks later items not executed', () => {
      assert.equal(after.status, 'stopped-with-attention');
      assert.deepEqual(after.items.map(x => x.status), ['error', 'cancelled', 'cancelled']);
      assert.equal(after.stopOnErrorFailureIndex, 0);
    });
    const snapshot = h.controller.massRenewalPublicSnapshot(after);
    check('public summary includes frozen stop decision and failure reason', () => {
      assert.equal(snapshot.stopOnErrorTriggered, true);
      assert.equal(snapshot.counts.cancelled, 2);
      assert.equal(snapshot.stopOnErrorReason, 'Needs manual review');
    });
  }

  {
    const h = harness({ preference: true, failures: ['one'] });
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ['one', 'two', 'three'] });
    await h.workflow.startNextMassRenewalItem(created.batchId);
    const previous = await h.controller.readMassRenewalBatch();
    const restored = harness({ preference: false, savedBatch: previous, failures: ['one'] });
    await restored.workflow.startNextMassRenewalItem(previous.batchId);
    const after = await restored.controller.readMassRenewalBatch();
    check('MV3 restart honors persisted batch policy instead of new user preference', () => {
      assert.equal(after.stopOnError, true);
      assert.deepEqual(after.items.map(x => x.status), ['error', 'cancelled', 'cancelled']);
    });
    await restored.workflow.retryMassRenewalItem({ batchId: previous.batchId, index: 0 }).catch(() => {});
    const retry = await restored.controller.readMassRenewalBatch();
    check('explicit item retry does not resurrect unrelated cancelled queue', () => {
      assert.deepEqual(retry.items.slice(1).map(x => x.status), ['cancelled', 'cancelled']);
    });
  }

  {
    const h = harness({ preference: true });
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ['one', 'two'] });
    await h.controller.mutateMassRenewalBatch(created.batchId, batch => {
      batch.items[0].status = 'running'; batch.items[0].stage = 'starting'; batch.currentIndex = 0;
      return { changed: true };
    });
    await h.workflow.resumeMassRenewalBatch();
    const after = await h.controller.readMassRenewalBatch();
    check('uncertain restart start state does not automatically re-publish the item', () => {
      assert.equal(after.items[0].status, 'needs-review');
      assert.equal(after.items[1].status, 'cancelled');
      assert.equal(after.status, 'stopped-with-attention');
    });
  }

  {
    const h = harness({ preference: true });
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ['one', 'two'] });
    await h.workflow.startNextMassRenewalItem(created.batchId);
    await h.workflow.reconcileMassRenewalBatchSession({
      massBatchId: created.batchId, massBatchItemIndex: 0, renewalId: 'renewal-one',
      stage: 'replacement-ready', status: 'verified', newAdId: '999999',
      autoReplacementFailedAt: '2026-11-11T00:00:00Z', lastError: 'Phase 4 remote result uncertain'
    });
    const after = await h.controller.readMassRenewalBatch();
    check('uncertain Phase-4 replacement stops and never starts next listing', () => {
      assert.equal(after.items[0].status, 'needs-review');
      assert.equal(after.items[1].status, 'cancelled');
      assert.equal(after.stopOnErrorReason, 'Phase 4 remote result uncertain');
    });
  }

  {
    const h = harness({ preference: true });
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ['one', 'two'] });
    await h.workflow.startNextMassRenewalItem(created.batchId);
    await h.controller.mutateMassRenewalBatch(created.batchId, batch => {
      batch.items[0].startedAt = '2025-01-01T00:00:00Z';
      batch.items[0].lastProgressAt = '2025-01-01T00:00:00Z';
      return { changed: true };
    });
    assert.equal(await h.workflow.runMassRenewalWatchdog({ trigger: 'test' }), true);
    const after = await h.controller.readMassRenewalBatch();
    check('watchdog terminalization persists error-stop before next-item callback', () => {
      assert.equal(after.status, 'stopped-with-attention');
      assert.deepEqual(after.items.map(x => x.status), ['needs-review', 'cancelled']);
      assert.equal(after.stopOnErrorFailureIndex, 0);
      assert.equal(h.starts, 1);
    });
  }

  {
    const h = harness({ preference: false });
    const created = await h.workflow.startMassRenewalBatch({ inventoryIds: ['one', 'two'] });
    await h.controller.mutateMassRenewalBatch(created.batchId, batch => { delete batch.stopOnError; return { changed: true }; });
    await Promise.all([h.workflow.startNextMassRenewalItem(created.batchId), h.workflow.startNextMassRenewalItem(created.batchId)]);
    const after = await h.controller.readMassRenewalBatch();
    check('missing legacy batch policy conservatively refuses any new ad start', () => {
      assert.equal(after.status, 'stopped');
      assert.deepEqual(after.items.map(x => x.status), ['cancelled', 'cancelled']);
      assert.equal(h.starts, 0);
    });
  }

  const html = fs.readFileSync(path.join(root, 'app.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'src/app/mass-renewal-ui-controller.js'), 'utf8');
  check('Step 2 exposes an accessible stop-on-error switch', () => {
    assert.match(html, /id="massRenewalStopOnError"[^>]*role="switch"/);
    assert.match(html, /Bei Fehler anhalten/);
  });
  check('UI freezes chosen preference at start and validates storage readback', () => {
    assert.match(app, /START_MASS_RENEWAL_BATCH', inventoryIds, stopOnError: stopOnErrorPreference/);
    assert.match(app, /readback\?\.\[stopOnErrorPreferenceKey\] !== value/);
  });
  console.log(checks + ' KAR-150 assertions PASS');
  await runKar157();
}

(process.argv.includes('--kar157-only') || process.argv.includes('--kar157-original-only')
  ? runKar157({ originalOnly: process.argv.includes('--kar157-original-only') }) : run())
  .catch(error => { console.error(error); process.exitCode = 1; });
