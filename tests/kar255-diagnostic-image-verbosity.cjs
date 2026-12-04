'use strict';
// Store-level matched synthetic progress stream. No browser/account operations.
const KEY = 'diagnosticVerbosityV1';
const PROGRESS = 'TEMPLATE_IMAGE_PROGRESS';
const SUMMARY = 'TEMPLATE_IMAGE_PROGRESS_SUMMARY';
function check(value, message) { if (!value) throw new Error(message); }
function bytes(text) { return encodeURIComponent(text).replace(/%[0-9A-F]{2}/g, 'x').length; }
function storage(initial = {}) {
  const state = JSON.parse(JSON.stringify(initial));
  const listeners = [];
  let failPreference = false;
  return {
    state, events: { addListener(fn) { listeners.push(fn); } },
    failPreference() { failPreference = true; },
    async get(key) {
      if (key === KEY && failPreference) throw new Error('preference unavailable');
      return { [key]: state[key] === undefined ? undefined : JSON.parse(JSON.stringify(state[key])) };
    },
    async set(patch) {
      const changes = {};
      for (const [key, value] of Object.entries(patch)) {
        const oldValue = state[key];
        state[key] = JSON.parse(JSON.stringify(value));
        changes[key] = { oldValue, newValue: state[key] };
      }
      listeners.forEach(fn => fn(changes, 'local'));
    }
  };
}
let sequence = 0;
async function fixture(Service, store = storage(), maxDiagnostics = 2500) {
  const service = Service.create({
    storageLocal: store, storageEvents: store.events,
    randomUUID: () => 'fixture-' + (++sequence),
    maxDiagnostics, batchMaxPending: 120, batchFlushMs: 100000
  });
  // The old exact source lacks the new reader: exercise its real log path
  // anyway, so RED reflects actual retained volume rather than a missing API.
  if (typeof service.verbosity === 'function') await service.verbosity();
  return { service, store };
}
function context(fillId) {
  return { module: 'template-filler', operation: 'template-fill',
    context: { fillId, operationId: 'op-' + fillId, renewalId: 'renew-' + fillId, senderTabId: 7 } };
}
function progress(service, fillId, image, total, phase, detail = phase === 'stable' ? 'CDN-Vorschau' : '', level = 'info', extra = {}) {
  return service.log(level, PROGRESS, { image, total, phase, detail, ...extra }, context(fillId));
}
async function batch(service, sizes) {
  for (const [i, total] of sizes.entries()) {
    const fillId = 'fill-' + i;
    for (let image = 1; image <= total; image++) {
      for (const phase of ['uploading', 'checking', 'stable']) await progress(service, fillId, image, total, phase);
    }
    await service.log('info', 'TEMPLATE_FILL_VERIFIED', { complete: true, imagesComplete: true, imageCount: total }, context(fillId));
    if (i === 1) await service.log('warning', 'RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT', { reason: 'unverified', attempt: 1 }, context(fillId));
    await service.log('info', 'RENEWAL_SOURCE_DELETE_VERIFIED', { proof: 'independent' }, context(fillId));
    await service.log('info', 'RENEWAL_COMPLETED', { complete: true }, context(fillId));
  }
  await service.flush();
  const events = await service.read();
  return { events, rows: events.length, represented: service.representedEventCount(events),
    jsonlBytes: bytes(events.map(e => JSON.stringify(e)).join('\n') + '\n') };
}
async function run(Service) {
  const results = [];
  async function scenario(name, fn) {
    try { results.push({ name, pass: true, ...await fn() }); }
    catch (error) { results.push({ name, pass: false, error: String(error.message || error), ...(error.metrics || {}) }); }
  }
  await scenario('matched Fast-3 Standard default', async () => {
    const { service } = await fixture(Service);
    const start = Date.now(), m = await batch(service, [5, 11, 20]);
    const summaries = m.events.filter(e => e.event === SUMMARY);
    const metrics = { rows: m.rows, represented: m.represented, jsonlBytes: m.jsonlBytes, elapsedMs: Date.now() - start, summaryRows: summaries.length, detailedRows: m.events.filter(e => e.event === PROGRESS).length };
    try {
      check(summaries.length === 3 && metrics.detailedRows === 0, 'expected three operation summaries and zero routine detail rows; observed ' + JSON.stringify(metrics));
      check(m.represented === 118 && m.rows === 13, 'all 118 represented observations must remain truthful');
      for (const [i, total] of [5,11,20].entries()) {
        const row = summaries.find(e => e.context.fillId === 'fill-' + i);
        check(row?.details.expected === total && row.details.uploading === total && row.details.checking === total && row.details.stable === total && row.occurrences === total * 3, 'operation counts/correlation mismatch');
        check(row.diagnosticVerbosity === 'standard' && row.details.evidence === 'progress-only', 'summary is not final image verification');
      }
      check(m.events.filter(e => e.event === 'TEMPLATE_FILL_VERIFIED').length === 3, 'final verification evidence lost');
      check(m.events.filter(e => e.event === 'RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT' && e.level === 'warning').length === 1, 'warning lost');
      check(m.events.filter(e => e.event === 'RENEWAL_SOURCE_DELETE_VERIFIED').length === 3, 'independent proof lost');
    } catch (error) { error.metrics = metrics; throw error; }
    return metrics;
  });
  await scenario('matched Fast-3 Extended preference', async () => {
    const { service } = await fixture(Service, storage({ [KEY]: 'extended' }));
    const start = Date.now(), m = await batch(service, [5,11,20]);
    check(m.rows === 118 && m.represented === 118 && m.events.filter(e => e.event === PROGRESS).length === 108, 'extended detail not preserved');
    return { rows: m.rows, represented: m.represented, jsonlBytes: m.jsonlBytes, elapsedMs: Date.now() - start };
  });
  await scenario('partial, duplicate, warning, fallback and malformed details', async () => {
    const { service } = await fixture(Service);
    await progress(service, 'partial', 1, 5, 'uploading');
    await progress(service, 'partial', 1, 5, 'uploading');
    await progress(service, 'partial', 1, 5, 'checking');
    await progress(service, 'partial', 1, 5, 'stable', 'lokale Vorschau');
    await progress(service, 'partial', 2, 5, 'failed', 'Vorschau nicht stabil', 'warning');
    await progress(service, 'partial', 2, 5, 'stable', 'CDN-Vorschau', 'info', { unexpectedProof: true });
    await progress(service, '', 1, 5, 'checking');
    await service.log('error','TEMPLATE_FILL_EXCEPTION',{ message: 'interrupted' }, context('partial'));
    const events = await service.read(), summary = events.find(e => e.event === SUMMARY);
    check(summary?.details.uploading === 1 && summary.details.checking === 1 && summary.details.stable === 0 && summary.occurrences === 3, 'duplicate or partial counts false');
    check(events.filter(e => e.event === PROGRESS).length === 4, 'anomalous or uncorrelated detail lost');
    check(events.some(e => e.level === 'warning' && e.details.detail === 'Vorschau nicht stabil'), 'failure detail lost');
    check(events.some(e => e.event === 'TEMPLATE_FILL_EXCEPTION' && e.level === 'error'), 'terminal interruption lost');
    check(service.representedEventCount(events) === 8, 'represented count mismatch');
    return { rows: events.length, represented: service.representedEventCount(events) };
  });
  await scenario('mode change and reset preserve preference without retroactive detail', async () => {
    const { service, store } = await fixture(Service);
    await progress(service, 'same', 1, 3, 'uploading');
    await store.set({ [KEY]: 'extended' });
    await progress(service, 'same', 1, 3, 'checking');
    await store.set({ [KEY]: 'standard' });
    await progress(service, 'same', 1, 3, 'stable');
    const before = await service.read();
    check(before.filter(e => e.event === SUMMARY).length === 2 && before.filter(e => e.event === PROGRESS).length === 1, 'mode epochs mixed or historical detail changed');
    await store.set({ [KEY]: 'extended' });
    const reset = await service.reset();
    check(reset.reset && store.state[KEY] === 'extended', 'reset changed verbosity');
    await progress(service, 'new', 1, 1, 'uploading');
    const after = await service.read();
    check(after.some(e => e.event === PROGRESS) && !after.some(e => e.event === SUMMARY), 'reset did not establish new boundary');
    return { beforeRows: before.length, afterRows: after.length };
  });
  await scenario('restart retains incomplete segments without merging sessions', async () => {
    const store = storage();
    const a = await fixture(Service, store);
    await progress(a.service, 'same', 1, 3, 'uploading');
    await a.service.flush();
    const b = await fixture(Service, store);
    await progress(b.service, 'same', 1, 3, 'checking');
    const events = await b.service.read();
    check(events.filter(e => e.event === SUMMARY).length === 2, 'restart merged or discarded partial evidence');
    check(new Set(events.map(e => e.sessionId)).size === 2, 'session boundaries lost');
    return { rows: events.length };
  });
  await scenario('invalid or unavailable preference preserves detail', async () => {
    for (const invalid of [storage({ [KEY]: 'invalid' }), storage()]) {
      if (invalid.state[KEY] === undefined) invalid.failPreference();
      const { service } = await fixture(Service, invalid);
      await progress(service, 'unknown', 1, 1, 'uploading');
      const events = await service.read();
      check(events.length === 1 && events[0].event === PROGRESS && events[0].diagnosticVerbosity === 'unknown', 'unknown preference must retain detail and label uncertainty');
    }
    return {};
  });
  await scenario('large batch and bounded retention', async () => {
    const { service } = await fixture(Service);
    const m = await batch(service, Array(30).fill(20));
    check(m.events.filter(e => e.event === SUMMARY).length === 30 && m.rows === 121 && m.represented === 1891, 'large batch did not remain compact and reconstructable');
    const capped = await fixture(Service, storage(), 3);
    await batch(capped.service, [2,2,2]);
    const occupancy = await capped.service.occupancy();
    check(occupancy.current === 3 && occupancy.maximum === 3, 'retention cap changed');
    return { rows: m.rows, represented: m.represented, jsonlBytes: m.jsonlBytes, cap: occupancy.maximum };
  });
  return results;
}
module.exports = run;
if (require.main === module) {
  run(require('../src/background/services/diagnostics-service.js')).then(results => {
    for (const result of results) console.log((result.pass ? 'PASS' : 'FAIL') + ' KAR-255 ' + JSON.stringify(result));
    if (results.some(result => !result.pass)) process.exitCode = 1;
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
