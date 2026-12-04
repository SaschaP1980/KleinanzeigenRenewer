(() => {
  'use strict';

  const API = Object.freeze({
    create(options = {}) {
      const storageLocal = options.storageLocal;
      if (!storageLocal?.get || !storageLocal?.set) throw new Error('KRDiagnosticsService requires storageLocal');
      const randomUUID = typeof options.randomUUID === 'function'
        ? options.randomUUID
        : () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
      const correlationContext = typeof options.correlationContext === 'function' ? options.correlationContext : () => ({});
      const getResetBlocker = typeof options.getResetBlocker === 'function' ? options.getResetBlocker : async () => '';
      const config = {
        maxDiagnostics: Math.max(1, Number(options.maxDiagnostics || 2500)),
        diagnosticsKey: String(options.diagnosticsKey || 'diagnosticsV2'),
        retentionMs: Math.max(1, Number(options.retentionMs || 14 * 24 * 60 * 60 * 1000)),
        galleryKey: String(options.galleryKey || 'galleryDiagnosticsV1'),
        boundaryKey: String(options.boundaryKey || 'diagnosticBoundaryV1'),
        galleryRetentionMs: Math.max(1, Number(options.galleryRetentionMs || 24 * 60 * 60 * 1000)),
        maxGalleryDiagnostics: Math.max(1, Number(options.maxGalleryDiagnostics || 8)),
        batchFlushMs: Math.max(1, Number(options.batchFlushMs || 1200)),
        batchMaxPending: Math.max(1, Number(options.batchMaxPending || 120))
      };

      let sessionId = randomUUID();
      let writeChain = Promise.resolve();
      let pendingEntries = [];
      let flushTimer = null;
      let storedCache = null;
      const verbosityKey = 'diagnosticVerbosityV1';
      let mode = 'unknown';
      let modeEpoch = 0;
      const normalizeMode = value => value === undefined ? 'standard'
        : value === 'standard' || value === 'extended' ? value : 'unknown';
      const applyMode = value => {
        const next = normalizeMode(value);
        if (next !== mode) { mode = next; modeEpoch += 1; }
      };
      let preferenceRevision = 0;
      options.storageEvents?.addListener?.((changes, area) => {
        if (area !== 'local' || !Object.prototype.hasOwnProperty.call(changes || {}, verbosityKey)) return;
        preferenceRevision += 1;
        applyMode(changes[verbosityKey]?.newValue);
      });
      const initialRevision = preferenceRevision;
      const preferenceReady = Promise.resolve().then(() => storageLocal.get(verbosityKey)).then(result => {
        if (preferenceRevision === initialRevision && result && typeof result === 'object' && !Array.isArray(result)) applyMode(result[verbosityKey]);
      }).catch(() => {});
      async function verbosity() {
        await preferenceReady;
        return { mode, effective: mode === 'unknown' ? 'extended' : mode };
      }

      function redactUrl(raw) {
        try {
          const url = new URL(String(raw));
          if (!/^https?:$/.test(url.protocol)) return String(raw).slice(0, 1000);
          url.search = '';
          url.hash = '';
          return url.toString();
        } catch {
          return String(raw).slice(0, 1000);
        }
      }

      function redactEmbeddedSecrets(text) {
        let output = String(text || '');
        output = output.replace(/https?:\/\/[^\s\"'<>]+/gi, match => redactUrl(match));
        output = output.replace(/\b(csrf|token|access[_-]?token|refresh[_-]?token|session[_-]?token|tracking[_-]?token|authorization|bearer|password|secret)=([^\s&;,]+)/gi, '$1=[REDACTED]');
        return output;
      }

      function sanitize(value, key = '', depth = 0) {
        if (depth > 6) return '[MAX_DEPTH]';
        const normalizedKey = String(key || '').toLocaleLowerCase('en-US');
        if (normalizedKey === 'token' || /csrf|cookie|password|authorization|bearer|sessiontoken|trackingtoken|accesstoken|refreshtoken|secret/.test(normalizedKey)) return '[REDACTED]';
        if (value === null || value === undefined || typeof value === 'number' || typeof value === 'boolean') return value;
        if (typeof value === 'string') {
          if (/profilename|displayname/.test(normalizedKey)) return `[REDACTED_PROFILE length=${value.length}]`;
          if (/description|contact|email|phone|street|addressline/.test(normalizedKey)) return `[REDACTED_TEXT length=${value.length}]`;
          if (/url|href|source/i.test(normalizedKey) || /^https?:\/\//i.test(value)) return redactUrl(value);
          return redactEmbeddedSecrets(value).slice(0, 1000);
        }
        if (Array.isArray(value)) return value.slice(0, 100).map(item => sanitize(item, key, depth + 1));
        if (typeof value === 'object') {
          const out = {};
          for (const [childKey, childValue] of Object.entries(value).slice(0, 100)) out[childKey] = sanitize(childValue, childKey, depth + 1);
          return out;
        }
        return String(value).slice(0, 300);
      }

      function aggregationRule(event, details = {}, meta = {}) {
        const name = String(event || '');
        if (name === 'INVENTORY_LIVE_REFRESH_APPLIED') {
          const reason = String(details?.reason || 'changed');
          const progressOnly = details?.progressOnly === true ? '1' : '0';
          const correlation = correlationContext(details, meta?.context || {});
          const scopeId = correlation.operationId || correlation.bulkRunId || correlation.runId || correlation.fillId || correlation.renewalId || '';
          return { windowMs: 30 * 1000, key: `${name}|${scopeId}|${reason}|${progressOnly}` };
        }
        if (name === 'PROFILE_RECOGNIZED') {
          const profileId = String(details?.profileId || meta?.context?.profileId || '');
          const unprofiledCount = Number(details?.unprofiledCount || 0);
          return { windowMs: 60 * 1000, key: `${name}|${profileId}|${unprofiledCount}` };
        }
        return null;
      }

      function aggregationKeyForStoredEvent(item) {
        return aggregationRule(item?.event, item?.details || {}, { context: item?.context || {} })?.key || null;
      }

      function representedEventCount(events) {
        return (Array.isArray(events) ? events : []).reduce((sum, event) => sum + Math.max(1, Number(event?.occurrences || 1)), 0);
      }

      function requiresImmediateFlush(level, event) {
        const severity = String(level || 'info').toLowerCase();
        if (severity === 'warning' || severity === 'error') return true;
        const name = String(event || '').toUpperCase();
        return /(?:SAFETY|INVARIANT|RECOVERY|GONE|DISCARDED|PUBLISHED|DELETE_VERIFIED|SOURCE_DELETE|REPLACED|COMPLETED|STOPPED|TERMINAL)/.test(name);
      }

      function createEntry(level, event, details = {}, meta = {}, now = new Date()) {
        const timestamp = now.toISOString();
        const eventName = String(event || 'UNKNOWN_EVENT').slice(0, 120);
        const sanitizedDetails = sanitize(details || {});
        const rawContext = sanitize(meta.context || {});
        const sanitizedContext = sanitize({ ...rawContext, ...correlationContext(sanitizedDetails, rawContext) });
        return {
          timestamp,
          time: timestamp,
          sessionId,
          diagnosticVerbosity: mode,
          verbosityEpoch: modeEpoch,
          severity: String(level || 'info'),
          level: String(level || 'info'),
          event: eventName,
          module: String(meta.module || 'background').slice(0, 80),
          operation: String(meta.operation || '').slice(0, 120),
          context: sanitizedContext,
          details: sanitizedDetails
        };
      }

      // Only a positively identified successful progress observation is compacted.
      // Warnings, fallback, unknown shapes and final verification remain separate.
      function routineImageProgress(entry) {
        const d = entry.details;
        return entry.diagnosticVerbosity === 'standard' && entry.level === 'info'
          && entry.event === 'TEMPLATE_IMAGE_PROGRESS'
          && entry.module === 'template-filler' && entry.operation === 'template-fill'
          && typeof entry.context?.fillId === 'string' && entry.context.fillId.trim() !== ''
          && d && Object.keys(d).sort().join(',') === 'detail,image,phase,total'
          && Number.isInteger(d.image) && Number.isInteger(d.total)
          && d.image >= 1 && d.image <= d.total && d.total <= 100
          && ((['uploading', 'checking'].includes(d.phase) && d.detail === '')
            || (d.phase === 'stable' && d.detail === 'CDN-Vorschau'));
      }

      function imageScope(context) {
        return JSON.stringify(Object.keys(context || {}).sort().map(key => [key, context[key]]));
      }

      function appendImageProgress(retained, entry) {
        const { image, total, phase } = entry.details;
        const phases = ['uploading', 'checking', 'stable'];
        const scope = imageScope(entry.context);
        const index = retained.findLastIndex(row =>
          row?.event === 'TEMPLATE_IMAGE_PROGRESS_SUMMARY'
          && row.sessionId === entry.sessionId && row.verbosityEpoch === entry.verbosityEpoch
          && row.diagnosticVerbosity === 'standard' && row.level === 'info' && row.severity === 'info'
          && row.details?.expected === total && imageScope(row.context) === scope
          && phases.every(p => Array.isArray(row.details?.observedImages?.[p])
            && row.details.observedImages[p].length <= total
            && row.details.observedImages[p].every(n => Number.isInteger(n) && n >= 1 && n <= total))
          && Number.isSafeInteger(row.occurrences) && row.occurrences > 0
          && row.occurrences < Number.MAX_SAFE_INTEGER);
        const prior = index < 0 ? null : retained.splice(index, 1)[0];
        const observedImages = Object.fromEntries(phases.map(p => [p, [...(prior?.details.observedImages[p] || [])]]));
        if (!observedImages[phase].includes(image)) observedImages[phase].push(image);
        const firstTimestamp = prior?.firstTimestamp || entry.timestamp;
        const previous = retained.at(-1);
        retained.push({
          ...entry, event: 'TEMPLATE_IMAGE_PROGRESS_SUMMARY',
          details: {
            evidence: 'progress-only', expected: total,
            uploading: observedImages.uploading.length,
            checking: observedImages.checking.length, stable: observedImages.stable.length,
            observedImages, lastImage: image, lastPhase: phase,
            durationMs: Math.max(0, Date.parse(entry.timestamp) - Date.parse(firstTimestamp))
          },
          previousEvent: previous ? { timestamp: previous.timestamp || previous.time || null, event: previous.event || null, module: previous.module || null, operation: previous.operation || null } : null,
          occurrences: (prior?.occurrences || 0) + 1,
          firstTimestamp, lastTimestamp: entry.timestamp
        });
      }

      function routineInventoryImage(entry) {
        const d = entry.details;
        if (entry.diagnosticVerbosity !== 'standard' || entry.level !== 'info'
          || entry.module !== 'background' || entry.operation !== 'inventory-image'
          || typeof entry.context?.adId !== 'string' || !entry.context.adId
          || !d || typeof d.inventoryId !== 'string' || !d.inventoryId
          || !Number.isInteger(d.image) || !Number.isInteger(d.total)
          || d.image < 1 || d.image > d.total || d.total > 100) return false;
        const keys = Object.keys(d).sort().join(',');
        if (entry.event === 'INVENTORY_IMAGE_DOWNLOAD_STARTED') {
          return keys === 'image,imageId,inventoryId,total' && (d.imageId === null || typeof d.imageId === 'string');
        }
        const dimension = n => n === null || Number.isSafeInteger(n) && n > 0;
        return entry.event === 'INVENTORY_IMAGE_DOWNLOAD_SUCCEEDED'
          && keys === 'height,image,inventoryId,mimeType,size,total,width'
          && typeof d.mimeType === 'string' && /^image\/[a-z0-9.+-]+$/i.test(d.mimeType)
          && Number.isSafeInteger(d.size) && d.size > 0 && dimension(d.width) && dimension(d.height);
      }

      function validInventoryObservations(rows, total, download) {
        if (!Array.isArray(rows) || rows.length > total) return false;
        const seen = new Set();
        const dimension = n => n === null || Number.isSafeInteger(n) && n > 0;
        return rows.every(row => {
          if (!row || typeof row !== 'object' || !Number.isInteger(row.image) || row.image < 1 || row.image > total || seen.has(row.image)) return false;
          seen.add(row.image);
          const keys = Object.keys(row).sort().join(',');
          return download
            ? keys === 'height,image,mimeType,size,width' && typeof row.mimeType === 'string' && /^image\/[a-z0-9.+-]+$/i.test(row.mimeType)
              && Number.isSafeInteger(row.size) && row.size > 0 && dimension(row.width) && dimension(row.height)
            : keys === 'image,imageId' && (row.imageId === null || typeof row.imageId === 'string');
        });
      }

      // Inventory IDs may be reused on refresh. Only aggregate observations
      // within a retained, matching save-start boundary; a missing/terminal
      // boundary or conflicting per-image facts remains detailed.
      function appendInventoryImage(retained, entry) {
        const d = entry.details;
        let boundary = -1;
        for (let i = retained.length - 1; i >= 0; i--) {
          const row = retained[i];
          if (row?.details?.inventoryId !== d.inventoryId) continue;
          if (row.event === 'INVENTORY_SAVED' || row.event === 'INVENTORY_IMAGE_DOWNLOAD_FAILED') return false;
          if (row.event !== 'INVENTORY_SAVE_STARTED') continue;
          if (row.sessionId !== entry.sessionId || row.level !== 'info' || row.severity !== 'info'
            || row.module !== 'background' || row.operation !== 'inventory-save'
            || row.details.adId !== entry.context.adId || row.context?.adId !== entry.context.adId
            || row.details.imageCount !== d.total) return false;
          boundary = i;
          break;
        }
        if (boundary < 0) return false;
        const scope = imageScope(entry.context);
        let index = -1;
        for (let i = retained.length - 1; i > boundary; i--) {
          const row = retained[i];
          if (row?.event === 'INVENTORY_IMAGE_DOWNLOAD_SUMMARY' && row.sessionId === entry.sessionId
            && row.diagnosticVerbosity === 'standard' && row.verbosityEpoch === entry.verbosityEpoch
            && row.level === 'info' && row.severity === 'info' && row.details?.inventoryId === d.inventoryId
            && row.details.expected === d.total && imageScope(row.context) === scope
            && validInventoryObservations(row.details.startedImages, d.total, false)
            && validInventoryObservations(row.details.downloads, d.total, true)
            && Number.isSafeInteger(row.occurrences) && row.occurrences > 0
            && row.occurrences < Number.MAX_SAFE_INTEGER) { index = i; break; }
        }
        const prior = index < 0 ? null : retained[index];
        const startedImages = [...(prior?.details.startedImages || [])];
        const downloads = [...(prior?.details.downloads || [])];
        const isStart = entry.event === 'INVENTORY_IMAGE_DOWNLOAD_STARTED';
        const observations = isStart ? startedImages : downloads;
        const observation = isStart
          ? { image: d.image, imageId: d.imageId }
          : { image: d.image, mimeType: d.mimeType, size: d.size, width: d.width, height: d.height };
        const previousObservation = observations.find(item => item.image === d.image);
        if (previousObservation && JSON.stringify(previousObservation) !== JSON.stringify(observation)) return false;
        if (!previousObservation) observations.push(observation);
        const totalBytes = downloads.reduce((sum, item) => sum + item.size, 0);
        if (!Number.isSafeInteger(totalBytes)) return false;
        if (index >= 0) retained.splice(index, 1);
        const firstTimestamp = prior?.firstTimestamp || entry.timestamp;
        const previous = retained.at(-1);
        retained.push({
          ...entry, event: 'INVENTORY_IMAGE_DOWNLOAD_SUMMARY',
          details: {
            evidence: 'download-only', inventoryId: d.inventoryId, expected: d.total,
            started: startedImages.length, succeeded: downloads.length, totalBytes,
            startedImages, downloads, lastImage: d.image,
            lastPhase: isStart ? 'started' : 'succeeded',
            durationMs: Math.max(0, Date.parse(entry.timestamp) - Date.parse(firstTimestamp))
          },
          previousEvent: previous ? { timestamp: previous.timestamp || previous.time || null, event: previous.event || null, module: previous.module || null, operation: previous.operation || null } : null,
          occurrences: (prior?.occurrences || 0) + 1,
          firstTimestamp, lastTimestamp: entry.timestamp
        });
        return true;
      }

      function routineConnectionReady(entry) {
        const d = entry.details;
        if (entry.diagnosticVerbosity !== 'standard' || entry.level !== 'info' || entry.severity !== 'info'
          || entry.event !== 'CONTENT_CONNECTION_READY' || entry.module !== 'background'
          || entry.operation !== 'content-bootstrap' || !d
          || Object.keys(d).sort().join(',') !== 'bootstrapped,discarded,durationMs,modules,path,status,tabId,windowId'
          || d.bootstrapped !== false || d.discarded !== false || d.status !== 'complete'
          || !Number.isSafeInteger(d.tabId) || d.tabId <= 0 || String(entry.context?.tabId) !== String(d.tabId)
          || !Number.isSafeInteger(d.windowId) || d.windowId <= 0
          || typeof d.path !== 'string' || !d.path.startsWith('/')
          || !Number.isSafeInteger(d.durationMs) || d.durationMs < 0
          || !d.modules || Object.keys(d.modules).sort().join(',') !== 'form,images,inventoryRun,templateFill') return false;
        return Object.values(d.modules).every(value => value === true);
      }

      // Each timing observation is still individually available. This is a
      // bounded group of repeated observations, not proof of document identity.
      function appendConnectionReady(retained, entry) {
        const d = entry.details;
        const scope = imageScope(entry.context);
        let index = -1;
        for (let i = retained.length - 1; i >= 0; i--) {
          const row = retained[i];
          if (String(row?.context?.tabId ?? row?.details?.tabId ?? '') !== String(d.tabId)) continue;
          // Do not cross any later evidence concerning the same tab.
          if (row.event !== 'CONTENT_CONNECTION_READY_SUMMARY'
            || row.sessionId !== entry.sessionId || row.verbosityEpoch !== entry.verbosityEpoch
            || row.diagnosticVerbosity !== 'standard' || row.level !== 'info' || row.severity !== 'info'
            || imageScope(row.context) !== scope || row.details?.path !== d.path
            || row.details.windowId !== d.windowId
            || !Array.isArray(row.details.timingSamples) || row.details.timingSamples.length < 1
            || row.details.timingSamples.length >= 32 || row.occurrences !== row.details.timingSamples.length
            || !row.details.timingSamples.every(sample => sample && typeof sample.timestamp === 'string'
              && Number.isFinite(Date.parse(sample.timestamp)) && Number.isSafeInteger(sample.durationMs) && sample.durationMs >= 0)
            || !Number.isFinite(Date.parse(row.firstTimestamp))
            || Date.parse(entry.timestamp) - Date.parse(row.firstTimestamp) > 30000
            || Date.parse(entry.timestamp) < Date.parse(row.lastTimestamp)) break;
          index = i; break;
        }
        const prior = index < 0 ? null : retained.splice(index, 1)[0];
        const timingSamples = [...(prior?.details.timingSamples || []), { timestamp: entry.timestamp, durationMs: d.durationMs }];
        const firstTimestamp = prior?.firstTimestamp || entry.timestamp;
        const previous = retained.at(-1);
        retained.push({
          ...entry, event: 'CONTENT_CONNECTION_READY_SUMMARY',
          details: { ...d, evidence: 'repeated-ready-observations', timingSamples },
          previousEvent: previous ? { timestamp: previous.timestamp || previous.time || null, event: previous.event || null, module: previous.module || null, operation: previous.operation || null } : null,
          occurrences: timingSamples.length, firstTimestamp, lastTimestamp: entry.timestamp
        });
      }

      function appendEntry(retained, entry) {
        if (routineImageProgress(entry)) { appendImageProgress(retained, entry); return; }
        if (routineInventoryImage(entry) && appendInventoryImage(retained, entry)) return;
        if (routineConnectionReady(entry)) { appendConnectionReady(retained, entry); return; }
        const eventName = String(entry?.event || 'UNKNOWN_EVENT');
        const aggregation = entry.diagnosticVerbosity === 'standard' && entry.level === 'info' && entry.severity === 'info'
          ? aggregationRule(eventName, entry?.details || {}, { context: entry?.context || {} })
          : null;
        let aggregateIndex = -1;
        if (aggregation) {
          const nowMs = Date.parse(entry?.timestamp || entry?.time || '') || Date.now();
          for (let index = retained.length - 1; index >= 0; index -= 1) {
            const candidate = retained[index];
            if (String(candidate?.sessionId || '') !== sessionId) continue;
            if (String(candidate?.event || '') !== eventName) continue;
            if (candidate.level !== 'info' || candidate.severity !== 'info') continue;
            if (candidate.diagnosticVerbosity !== entry.diagnosticVerbosity || candidate.verbosityEpoch !== entry.verbosityEpoch) continue;
            if (aggregationKeyForStoredEvent(candidate) !== aggregation.key) continue;
            // Legacy repeat aggregation must not discard a changed observation or
            // cross a producer/context boundary; Extended and unknown stay literal.
            if (candidate.module !== entry.module || candidate.operation !== entry.operation
              || imageScope(candidate.context) !== imageScope(entry.context)
              || JSON.stringify(candidate.details) !== JSON.stringify(entry.details)) continue;
            const candidateTime = Date.parse(candidate?.lastTimestamp || candidate?.timestamp || candidate?.time || '');
            if (!Number.isFinite(candidateTime) || nowMs < candidateTime || nowMs - candidateTime > aggregation.windowMs) break;
            aggregateIndex = index;
            break;
          }
        }
        if (aggregateIndex >= 0) {
          const prior = retained.splice(aggregateIndex, 1)[0];
          const previous = retained.length ? retained[retained.length - 1] : null;
          retained.push({
            ...prior,
            ...entry,
            previousEvent: previous ? { timestamp: previous.timestamp || previous.time || null, event: previous.event || null, module: previous.module || null, operation: previous.operation || null } : null,
            occurrences: Math.max(1, Number(prior?.occurrences || 1)) + 1,
            firstTimestamp: prior?.firstTimestamp || prior?.timestamp || prior?.time || entry.timestamp,
            lastTimestamp: entry.timestamp
          });
        } else {
          const previous = retained.length ? retained[retained.length - 1] : null;
          retained.push({
            ...entry,
            previousEvent: previous ? { timestamp: previous.timestamp || previous.time || null, event: previous.event || null, module: previous.module || null, operation: previous.operation || null } : null
          });
        }
      }

      async function loadStoredCache() {
        if (Array.isArray(storedCache)) return storedCache;
        const stored = await storageLocal.get(config.diagnosticsKey);
        storedCache = Array.isArray(stored[config.diagnosticsKey]) ? stored[config.diagnosticsKey] : [];
        return storedCache;
      }

      function scheduleFlush() {
        if (flushTimer || !pendingEntries.length) return;
        if (typeof setTimeout !== 'function') { void flush().catch(() => {}); return; }
        flushTimer = setTimeout(() => {
          flushTimer = null;
          void flush().catch(() => {});
        }, config.batchFlushMs);
      }

      function flush() {
        if (flushTimer) {
          if (typeof clearTimeout === 'function') clearTimeout(flushTimer);
          flushTimer = null;
        }
        if (!pendingEntries.length) return writeChain;
        const pending = pendingEntries.splice(0, pendingEntries.length);
        const task = async () => {
          const now = new Date();
          const existing = await loadStoredCache();
          const cutoff = now.getTime() - config.retentionMs;
          const retained = existing.filter(item => {
            const time = Date.parse(item?.timestamp || item?.time || '');
            return !Number.isFinite(time) || time >= cutoff;
          });
          for (const entry of pending) appendEntry(retained, entry);
          const next = retained.slice(-config.maxDiagnostics);
          await storageLocal.set({ [config.diagnosticsKey]: next });
          storedCache = next;
        };
        writeChain = writeChain.then(task, task);
        return writeChain;
      }

      function log(level, event, details = {}, meta = {}) {
        pendingEntries.push(createEntry(level, event, details, meta));
        if (requiresImmediateFlush(level, event) || pendingEntries.length >= config.batchMaxPending) return flush();
        scheduleFlush();
        return Promise.resolve();
      }

      // Only a user-facing read: no new events or periodic flushing.
      async function occupancy() {
        await flush();
        const retained = await loadStoredCache();
        return { current: Math.min(retained.length, config.maxDiagnostics), maximum: config.maxDiagnostics };
      }

      async function read() {
        await flush().catch(() => {});
        const current = await loadStoredCache();
        if (current.length) return current;
        const stored = await storageLocal.get('diagnostics');
        return Array.isArray(stored.diagnostics) ? stored.diagnostics.map(entry => ({
          timestamp: entry.time || new Date().toISOString(),
          time: entry.time || new Date().toISOString(),
          severity: entry.level || 'info',
          level: entry.level || 'info',
          event: entry.event || 'LEGACY_EVENT',
          module: 'legacy',
          operation: '',
          details: sanitize(entry.details || {})
        })) : [];
      }

      async function storeGallery(message, sender) {
        const now = new Date();
        const cutoff = now.getTime() - config.galleryRetentionMs;
        const stored = await storageLocal.get(config.galleryKey);
        const previous = Array.isArray(stored[config.galleryKey]) ? stored[config.galleryKey] : [];
        const retained = previous.filter(item => {
          const parsed = Date.parse(item?.capturedAt || '');
          return Number.isFinite(parsed) && parsed >= cutoff;
        });
        const capture = sanitize({
          capturedAt: now.toISOString(),
          sessionId,
          reason: String(message?.reason || 'gallery-extraction-failed').slice(0, 120),
          senderTabId: sender?.tab?.id ?? null,
          pageUrl: message?.pageUrl || sender?.tab?.url || null,
          diagnostics: message?.diagnostics || null
        });
        retained.push(capture);
        const next = retained.slice(-config.maxGalleryDiagnostics);
        await storageLocal.set({ [config.galleryKey]: next });
        await log('error', 'IMAGE_GALLERY_DIAGNOSTIC_CAPTURED', {
          reason: capture.reason || null,
          strategy: capture.diagnostics?.strategy || null,
          pageCandidateCount: capture.diagnostics?.pageCandidateCount || 0,
          rawDomSourceCount: capture.diagnostics?.rawDomSourceCount || 0,
          captureCountRetained: next.length
        }, { module: 'background', operation: 'gallery-diagnostics', context: { senderTabId: sender?.tab?.id ?? null } });
        return { stored: true, retained: next.length };
      }

      async function readRecentGallery() {
        const stored = await storageLocal.get(config.galleryKey);
        const entries = Array.isArray(stored[config.galleryKey]) ? stored[config.galleryKey] : [];
        const cutoff = Date.now() - config.galleryRetentionMs;
        return entries.filter(item => {
          const parsed = Date.parse(item?.capturedAt || '');
          return Number.isFinite(parsed) && parsed >= cutoff;
        }).slice(-config.maxGalleryDiagnostics).map(item => sanitize(item));
      }

      async function reset() {
        const blocker = await getResetBlocker();
        if (blocker) {
          const error = new Error(blocker);
          error.code = 'KR_DIAGNOSTIC_RESET_BUSY';
          throw error;
        }
        await flush();
        if (flushTimer) {
          if (typeof clearTimeout === 'function') clearTimeout(flushTimer);
          flushTimer = null;
        }
        pendingEntries = [];
        const now = new Date();
        const diagnosticBoundaryId = randomUUID();
        const diagnosticBoundaryStartedAt = now.toISOString();
        sessionId = diagnosticBoundaryId;
        await storageLocal.set({
          [config.diagnosticsKey]: [],
          diagnostics: [],
          [config.galleryKey]: [],
          [config.boundaryKey]: { diagnosticBoundaryId, diagnosticBoundaryStartedAt }
        });
        storedCache = [];
        await log('info', 'DIAGNOSTIC_SESSION_RESET', { diagnosticBoundaryId, diagnosticBoundaryStartedAt }, { module: 'background', operation: 'diagnostic-reset' });
        await flush();
        return { reset: true, diagnosticBoundaryId, diagnosticBoundaryStartedAt };
      }

      function state() {
        return Object.freeze({
          sessionId,
          pendingCount: pendingEntries.length,
          hasScheduledFlush: Boolean(flushTimer),
          cachedCount: Array.isArray(storedCache) ? storedCache.length : null
        });
      }

      return Object.freeze({
        sessionId: () => sessionId,
        state,
        redactUrl,
        sanitize,
        representedEventCount,
        verbosity,
        read,
        occupancy,
        flush,
        log,
        storeGallery,
        readRecentGallery,
        reset
      });
    }
  });
  globalThis.KRDeps?.register?.('KRDiagnosticsService', API);
  if (typeof module !== 'undefined' && module?.exports) module.exports = API;
})();
