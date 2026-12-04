(() => {
  'use strict';

  const API = Object.freeze({
    create(options = {}) {
      const doc = options.document || globalThis.document;
      const elements = options.elements || {};
      const runtimeMessage = typeof options.runtimeMessage === 'function' ? options.runtimeMessage : async () => ({});
      const logEvent = typeof options.logEvent === 'function' ? options.logEvent : async () => {};
      const DiagnosticZip = options.DiagnosticZip;
      const objectUrlApi = options.objectUrlApi || globalThis.URL;
      const profileTransferLocked = typeof options.profileTransferLocked === 'function' ? options.profileTransferLocked : () => false;
      const insertionLockActive = typeof options.insertionLockActive === 'function' ? options.insertionLockActive : () => false;
      const getInsertionLock = typeof options.getInsertionLock === 'function' ? options.getInsertionLock : () => ({ locked: false });
      const getBulkState = typeof options.getBulkState === 'function' ? options.getBulkState : () => ({ startInFlight: false, state: null });
      const singleInventoryBusy = typeof options.singleInventoryBusy === 'function' ? options.singleInventoryBusy : () => false;
      const onEmergencyReset = typeof options.onEmergencyReset === 'function' ? options.onEmergencyReset : async () => {};
      const occupancy = elements.occupancy || doc?.getElementById?.('diagnosticOccupancy');
      const occupancyFill = elements.occupancyFill || doc?.getElementById?.('diagnosticOccupancyFill');
      const occupancyText = elements.occupancyText || doc?.getElementById?.('diagnosticOccupancyText');
      const occupancyRetry = elements.occupancyRetry || doc?.getElementById?.('diagnosticOccupancyRetry');
      const occupancyStatus = elements.occupancyStatus || doc?.getElementById?.('diagnosticOccupancyStatus');
      const accordion = elements.accordion || doc?.getElementById?.('diagnosticsAccordion');
      const verbosityKey = 'diagnosticVerbosityV1';
      const verbosityStandard = elements.verbosityStandard || doc?.getElementById?.('diagnosticVerbosityStandardButton');
      const verbosityExtended = elements.verbosityExtended || doc?.getElementById?.('diagnosticVerbosityExtendedButton');
      const hasVerbosityControls = Boolean(verbosityStandard && verbosityExtended);
      const verbosityStatus = elements.verbosityStatus || doc?.getElementById?.('diagnosticVerbosityStatus');
      const verbosityRetry = elements.verbosityRetry || doc?.getElementById?.('diagnosticVerbosityRetry');
      let verbosityMode = 'unknown';
      let verbosityRevision = 0;
      let verbosityBusy = false;
      function diagnosticVerbosity() { return verbosityMode; }
      function shouldEmitAppEvent(event, details = {}, severity = 'info') {
        try {
          // Explicit read-only presentation events, not user operation requests or
          // outcomes. An unexpected payload or severity stays diagnostic in Standard.
          if (verbosityMode === 'standard' && severity === 'info' && details && typeof details === 'object' && !Array.isArray(details)) {
            const keys = Object.keys(details).sort().join(',');
            const nonnegative = n => Number.isSafeInteger(n) && n >= 0;
            const validDirection = ['asc', 'desc'].includes(details.direction);
            const validSort = typeof details.sortKey === 'string' && details.sortKey.trim() !== '' && validDirection;
            const validIdentity = typeof details.inventoryId === 'string' && details.inventoryId.trim() !== ''
              && typeof details.adId === 'string' && details.adId.trim() !== '';
            const routine =
              (event === 'USER_MESSAGE_HISTORY_OPENED' && keys === 'count' && nonnegative(details.count))
              || (event === 'USER_INVENTORY_SEARCH_CHANGED' && keys === 'queryLength' && nonnegative(details.queryLength))
              || (['USER_INVENTORY_SORT_CHANGED', 'USER_INVENTORY_SORT_DIRECTION_CHANGED'].includes(event) && keys === 'direction,sortKey' && validSort)
              || (event === 'USER_TRASH_SORT_DIRECTION_CHANGED' && keys === 'direction,sortKey' && details.sortKey === 'expiresAt' && validDirection)
              || (['USER_ARTICLE_DETAILS_OPENED', 'USER_ARTICLE_DETAILS_CLOSED', 'USER_TRASH_DETAILS_OPENED', 'USER_TRASH_DETAILS_CLOSED'].includes(event)
                && keys === 'adId,inventoryId' && validIdentity);
            if (routine) return false;
          }
        } catch { /* uncertain payloads retain diagnostic detail */ }
        return true;
      }
      function syncVerbosityBusy() {
        if (verbosityStandard) verbosityStandard.disabled = verbosityBusy;
        if (verbosityExtended) verbosityExtended.disabled = verbosityBusy;
        if (verbosityRetry) verbosityRetry.disabled = verbosityBusy;
      }
      function displayVerbosity(value, message = '') {
        verbosityMode = value === undefined ? 'standard' : ['standard', 'extended'].includes(value) ? value : 'unknown';
        verbosityStandard?.setAttribute('aria-pressed', String(verbosityMode === 'standard'));
        verbosityExtended?.setAttribute('aria-pressed', String(verbosityMode === 'extended'));
        syncVerbosityBusy();
        if (verbosityStatus) verbosityStatus.textContent = message || (verbosityMode === 'unknown'
          ? 'Diagnosemodus nicht bestätigt. Details werden vorsorglich beibehalten.'
          : verbosityMode === 'standard'
            ? 'Standard: Kompakte Diagnosedaten mit allen relevanten Ereignissen, Warnungen und Fehlern.'
            : 'Erweitert: Zusätzliche technische Detailinformationen zur Tiefendiagnose. Erhöhtes Protokollvolumen.');
        if (verbosityRetry) verbosityRetry.hidden = verbosityMode !== 'unknown';
      }
      async function refreshVerbosity() {
        if (!hasVerbosityControls || verbosityBusy) return;
        const revision = ++verbosityRevision;
        verbosityBusy = true;
        syncVerbosityBusy();
        try {
          const result = await boundedTask(() => options.storageLocal.get(verbosityKey), occupancyTimeoutMs);
          if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('Invalid preference');
          if (revision === verbosityRevision) displayVerbosity(result[verbosityKey]);
        } catch {
          if (revision === verbosityRevision) displayVerbosity('unknown');
        } finally {
          verbosityBusy = false;
          syncVerbosityBusy();
        }
      }
      async function saveVerbosity(value) {
        if (!hasVerbosityControls || verbosityBusy || value === verbosityMode) return;
        if (!['standard', 'extended'].includes(value)) return;
        const revision = ++verbosityRevision;
        verbosityBusy = true;
        syncVerbosityBusy();
        try {
          await boundedTask(() => options.storageLocal.set({ [verbosityKey]: value }), occupancyTimeoutMs);
          const result = await boundedTask(() => options.storageLocal.get(verbosityKey), occupancyTimeoutMs);
          if (result?.[verbosityKey] !== value) throw new Error('Preference unverified');
          if (revision === verbosityRevision) displayVerbosity(value);
        } catch {
          displayVerbosity('unknown', 'Diagnosemodus konnte nicht bestätigt werden. Bitte erneut prüfen.');
        } finally {
          verbosityBusy = false;
          syncVerbosityBusy();
        }
      }
      let occupancyMaximum = null;
      let occupancyRevision = 0;
      let occupancyRequest = null;
      let pendingStorageCount = null;
      const occupancyTimeoutMs = Number.isSafeInteger(options.occupancyTimeoutMs) && options.occupancyTimeoutMs > 0 ? options.occupancyTimeoutMs : 12000;
      const exportTimeoutMs = Number.isSafeInteger(options.exportTimeoutMs) && options.exportTimeoutMs > 0 ? options.exportTimeoutMs : 45000;
      const resetTimeoutMs = Number.isSafeInteger(options.resetTimeoutMs) && options.resetTimeoutMs > 0 ? options.resetTimeoutMs : 45000;

      function reportDiagnosticEvent(...args) {
        try { Promise.resolve(logEvent(...args)).catch(() => {}); } catch {}
      }

      function diagnosticFailure(error) {
        const code = String(error?.code || error?.message || '');
        if (code.includes('KR_DIAGNOSTIC_RESET_OUTCOME_UNVERIFIED')) return 'Reset-Ergebnis unbestätigt (KR_DIAGNOSTIC_RESET_OUTCOME_UNVERIFIED)';
        if (code.includes('KR_DIAGNOSTIC_REQUEST_TIMEOUT')) return 'Zeitüberschreitung (KR_DIAGNOSTIC_REQUEST_TIMEOUT)';
        if (code.includes('KR_DIAGNOSTIC_RESET_BUSY')) return 'Ein laufender Vorgang blockiert den Diagnose-Reset (KR_DIAGNOSTIC_RESET_BUSY)';
        if (code.includes('KR_DIAGNOSTIC_INVALID_EXPORT')) return 'Ungültige Exportdaten (KR_DIAGNOSTIC_INVALID_EXPORT)';
        if (code.includes('KR_DIAGNOSTIC_INVALID_OCCUPANCY')) return 'Ungültige Belegungsdaten (KR_DIAGNOSTIC_INVALID_OCCUPANCY)';
        if (/Extension context invalidated|Receiving end does not exist|Could not establish connection/i.test(code)) return 'Verbindung zum Erweiterungsdienst unterbrochen';
        const safeCode = code.match(/\bKR_[A-Z0-9_]{3,64}\b/)?.[0];
        return safeCode ? `Fehlercode: ${safeCode}` : 'Diagnosedienst nicht erreichbar oder Antwort ungültig';
      }

      function boundedTask(task, timeoutMs) {
        let timer;
        const deadline = new Promise((_, reject) => {
          timer = setTimeout(() => reject(Object.assign(new Error('KR_DIAGNOSTIC_REQUEST_TIMEOUT'), { code: 'KR_DIAGNOSTIC_REQUEST_TIMEOUT' })), timeoutMs);
        });
        return Promise.race([Promise.resolve().then(task), deadline]).finally(() => {
          if (typeof clearTimeout === 'function') clearTimeout(timer);
        });
      }

      function boundedRequest(message, timeoutMs) {
        return boundedTask(() => runtimeMessage(message), timeoutMs);
      }

      function displayOccupancy(current, maximum) {
        const valid = Number.isSafeInteger(current) && Number.isSafeInteger(maximum) && maximum > 0 && current >= 0;
        occupancyMaximum = valid ? maximum : null;
        const used = valid ? Math.min(current, maximum) : null;
        if (occupancyText) occupancyText.textContent = valid
          ? `${used.toLocaleString('de-DE')} / ${maximum.toLocaleString('de-DE')} Einträge`
          : '— / — Einträge';
        if (occupancyFill) occupancyFill.style.width = valid ? `${(used / maximum) * 100}%` : '0%';
        if (occupancyRetry) occupancyRetry.hidden = valid;
        if (occupancyStatus && valid) occupancyStatus.textContent = '';
        if (occupancy) {
          if (valid) {
            occupancy.setAttribute('aria-valuenow', String(used));
            occupancy.setAttribute('aria-valuemax', String(maximum));
            occupancy.setAttribute('aria-valuetext', `${used} von ${maximum} Diagnoseeinträgen belegt`);
          } else {
            occupancy.removeAttribute('aria-valuenow');
            occupancy.removeAttribute('aria-valuemax');
            occupancy.setAttribute('aria-valuetext', 'Diagnosespeicher nicht verfügbar');
          }
          occupancy.setAttribute('aria-busy', 'false');
        }
      }

      function refreshOccupancy() {
        if (!occupancy) return Promise.resolve();
        if (occupancyRequest) return occupancyRequest;
        const revision = ++occupancyRevision;
        pendingStorageCount = null;
        occupancy.setAttribute('aria-busy', 'true');
        occupancyRequest = (async () => {
          try {
            const result = await boundedRequest({ type: 'GET_DIAGNOSTIC_OCCUPANCY' }, occupancyTimeoutMs);
            if (!Number.isSafeInteger(result?.current) || !Number.isSafeInteger(result?.maximum) || result.current < 0 || result.maximum <= 0)
              throw new Error('KR_DIAGNOSTIC_INVALID_OCCUPANCY');
            if (revision === occupancyRevision) displayOccupancy(pendingStorageCount ?? result.current, result.maximum);
          } catch (error) {
            if (revision === occupancyRevision) {
              displayOccupancy(null, null);
              if (occupancyStatus) occupancyStatus.textContent = `Diagnosebelegung konnte nicht geladen werden: ${diagnosticFailure(error)}. Erneut prüfen.`;
            }
          } finally {
            if (revision === occupancyRevision) occupancy.setAttribute('aria-busy', 'false');
            pendingStorageCount = null;
            occupancyRequest = null;
          }
        })();
        return occupancyRequest;
      }

      function onDiagnosticStorageChanged(changes) {
        if (Object.prototype.hasOwnProperty.call(changes || {}, verbosityKey)) {
          verbosityRevision += 1;
          displayVerbosity(changes[verbosityKey]?.newValue);
        }
        if (!occupancy || !Object.prototype.hasOwnProperty.call(changes || {}, 'diagnosticsV2')) return;
        const next = changes.diagnosticsV2?.newValue;
        if (!Array.isArray(next)) {
          occupancyRevision += 1;
          displayOccupancy(null, null);
          if (occupancyStatus) occupancyStatus.textContent = 'Diagnosebelegung nicht verfügbar. Erneut prüfen.';
          return;
        }
        // Once the configured cap is known, storage events update the count directly.
        // Never start a read/flush/log loop in response to our own storage event.
        if (Number.isSafeInteger(occupancyMaximum)) {
          occupancyRevision += 1;
          displayOccupancy(next.length, occupancyMaximum);
        } else if (occupancyRequest) pendingStorageCount = next.length;
      }

      let exportInFlight = false;
      let resetInFlight = false;
      let emergencyConfirmUntil = 0;
      let emergencyConfirmationRevision = 0;
      let emergencyStatusRevision = 0;
      const NORMAL_TEXT = 'Laufende Vorgänge zurücksetzen';
      const CONFIRM_TEXT = 'Zur Bestätigung erneut klicken';
      const NORMAL_TOOLTIP = 'Beendet aktive oder festhängende lokale Vorgänge und bereinigt Laufzeitreferenzen. Gespeicherte Anzeigen, Papierkorb, Profile, Bilder und Einstellungen bleiben erhalten; auf Kleinanzeigen wird nichts gelöscht oder verändert.';
      const CONFIRM_TOOLTIP = 'Innerhalb von 10 Sekunden erneut klicken, um laufende Vorgänge zurückzusetzen.';

      function resetBlockReason() {
        if (resetInFlight) return 'Diagnose-Reset läuft bereits.';
        if (exportInFlight) return 'Diagnose-Reset blockiert: Ein Diagnoseexport läuft.';
        if (profileTransferLocked()) return 'Diagnose-Reset blockiert: Eine Profilübertragung läuft.';
        if (insertionLockActive()) {
          const lock = getInsertionLock() || {};
          const kind = String(lock.kind || 'Inserierung');
          const owner = String(lock.ownerId || '').trim();
          const status = String(lock.status || '').trim();
          const stage = String(lock.stage || '').trim();
          const details = [kind, owner ? `Owner ${owner}` : '', status || stage ? `${status || 'ohne Status'} / ${stage || 'ohne Stage'}` : ''].filter(Boolean).join(' · ');
          return `Diagnose-Reset blockiert durch Inserierungs-Lock: ${details}.`;
        }
        const bulk = getBulkState() || {};
        if (bulk.startInFlight || String(bulk.state?.status || '') === 'running' || Boolean(bulk.state?.retryAdId)) return 'Diagnose-Reset blockiert: Eine Erfassung läuft.';
        if (singleInventoryBusy()) return 'Diagnose-Reset blockiert: Die Erfassung der geöffneten Anzeige läuft.';
        return '';
      }

      function resetBusy() { return Boolean(resetBlockReason()); }

      function syncResetUi() {
        if (!elements.resetButton) return;
        const reason = resetBlockReason();
        const busy = Boolean(reason);
        elements.resetButton.disabled = busy;
        elements.resetButton.title = reason || 'Diagnose für einen neuen Messlauf zurücksetzen';
        if (elements.resetBlockReason) elements.resetBlockReason.textContent = reason;
      }

      function syncEmergencyUi() {
        if (!elements.emergencyButton) return;
        const confirming = emergencyConfirmUntil > Date.now();
        elements.emergencyButton.textContent = confirming ? CONFIRM_TEXT : NORMAL_TEXT;
        elements.emergencyButton.title = confirming ? CONFIRM_TOOLTIP : NORMAL_TOOLTIP;
        elements.emergencyButton.setAttribute('aria-label', confirming ? CONFIRM_TOOLTIP : NORMAL_TOOLTIP);
      }

      function setEmergencyStatus(text) {
        emergencyStatusRevision += 1;
        if (elements.status) elements.status.textContent = String(text || '');
        return emergencyStatusRevision;
      }

      function clearEmergencyConfirmationStatus(confirmationRevision, statusRevision) {
        if (confirmationRevision !== emergencyConfirmationRevision || statusRevision !== emergencyStatusRevision) return false;
        if (elements.status) elements.status.textContent = '';
        emergencyStatusRevision += 1;
        return true;
      }

      async function exportZip() {
        if (!elements.zipButton || exportInFlight || resetInFlight) return;
        exportInFlight = true;
        elements.zipButton.disabled = true;
        syncResetUi();
        setEmergencyStatus('Diagnosedaten werden erstellt …');
        let url = null, link = null;
        // Record the user action once, without waiting on the diagnostic writer.
        reportDiagnosticEvent('USER_DIAGNOSTIC_ZIP_CLICK', {});
        try {
          const exported = await boundedRequest({ type: 'GET_DIAGNOSTIC_EXPORT' }, exportTimeoutMs);
          if (!Array.isArray(exported?.files) || !exported.files.length) throw new Error('KR_DIAGNOSTIC_INVALID_EXPORT');
          const names = new Set();
          const entries = exported.files.map(file => {
            if (typeof file?.name !== 'string' || !file.name.trim() || /[\\/]/.test(file.name) || file.name === '.' || file.name === '..' || names.has(file.name) || typeof file.text !== 'string')
              throw new Error('KR_DIAGNOSTIC_INVALID_EXPORT');
            names.add(file.name);
            return { name: file.name, data: file.text };
          });
          const blob = await boundedTask(() => DiagnosticZip.createZip(entries), exportTimeoutMs);
          url = objectUrlApi.createObjectURL(blob);
          link = doc.createElement('a');
          link.href = url;
          link.download = typeof exported.filename === 'string' && exported.filename.trim() ? exported.filename : `kleinanzeigen-renewal-diagnose-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;
          doc.body.append(link);
          link.click();
          link.remove();
          link = null;
          const downloadUrl = url;
          setTimeout(() => objectUrlApi.revokeObjectURL(downloadUrl), 5000);
          url = null;
          setEmergencyStatus(`${entries.length} Diagnosedateien als ZIP erstellt.`);
          reportDiagnosticEvent('USER_DIAGNOSTIC_ZIP_SUCCEEDED', { fileCount: entries.length, bytes: blob.size });
        } catch (error) {
          setEmergencyStatus(`Diagnosedaten konnten nicht erstellt werden: ${diagnosticFailure(error)}. Erneut versuchen; die Diagnose wurde nicht zurückgesetzt.`);
          reportDiagnosticEvent('USER_DIAGNOSTIC_ZIP_FAILED', { code: String(error?.code || 'UNKNOWN').slice(0, 80) }, 'error');
        } finally {
          if (link) { try { link.remove(); } catch {} }
          if (url) { try { objectUrlApi.revokeObjectURL(url); } catch {} }
          exportInFlight = false;
          elements.zipButton.disabled = false;
          syncResetUi();
        }
      }

      async function resetDiagnostics() {
        if (resetBusy()) { syncResetUi(); return; }
        resetInFlight = true;
        syncResetUi();
        if (elements.zipButton) elements.zipButton.disabled = true;
        setEmergencyStatus('Diagnose wird zurückgesetzt …');
        try {
          const result = await boundedRequest({ type: 'RESET_DIAGNOSTICS' }, resetTimeoutMs);
          if (result?.reset !== true || typeof result.diagnosticBoundaryId !== 'string' || !result.diagnosticBoundaryId.trim())
            throw Object.assign(new Error('KR_DIAGNOSTIC_RESET_OUTCOME_UNVERIFIED'), { code: 'KR_DIAGNOSTIC_RESET_OUTCOME_UNVERIFIED' });
          setEmergencyStatus('Diagnose zurückgesetzt. Der nächste Export enthält nur Daten ab jetzt.');
          reportDiagnosticEvent('USER_DIAGNOSTIC_RESET_SUCCEEDED', {});
          // Do not allow an earlier in-flight count to overwrite the reset boundary.
          if (occupancyRequest) { occupancyRevision += 1; await occupancyRequest; }
          await refreshOccupancy();
        } catch (error) {
          const knownBlocked = String(error?.code || error?.message || '').includes('KR_DIAGNOSTIC_RESET_BUSY');
          setEmergencyStatus(knownBlocked
            ? `Diagnose nicht zurückgesetzt: ${diagnosticFailure(error)}. Später erneut versuchen.`
            : `Diagnose-Reset nicht bestätigt: ${diagnosticFailure(error)}. Bitte erst die Belegung oder ein Diagnose-ZIP prüfen, bevor du erneut zurücksetzt.`);
          reportDiagnosticEvent('USER_DIAGNOSTIC_RESET_FAILED', { code: String(error?.code || 'UNKNOWN').slice(0, 80) }, 'error');
        } finally {
          resetInFlight = false;
          if (elements.zipButton) elements.zipButton.disabled = false;
          syncResetUi();
        }
      }

      async function emergencyReset() {
        const now = Date.now();
        if (now > emergencyConfirmUntil) {
          emergencyConfirmUntil = now + 10000;
          const confirmationRevision = ++emergencyConfirmationRevision;
          syncEmergencyUi();
          const statusRevision = setEmergencyStatus('Notfall-Reset: Noch einmal klicken. Gespeicherte Anzeigen, Papierkorb, Profile, Bilder und Einstellungen bleiben erhalten; auf Kleinanzeigen wird nichts gelöscht.');
          setTimeout(() => {
            if (confirmationRevision !== emergencyConfirmationRevision || Date.now() < emergencyConfirmUntil) return;
            emergencyConfirmUntil = 0;
            syncEmergencyUi();
            clearEmergencyConfirmationStatus(confirmationRevision, statusRevision);
          }, 10100);
          return;
        }
        emergencyConfirmUntil = 0;
        emergencyConfirmationRevision += 1;
        syncEmergencyUi();
        if (elements.emergencyButton) elements.emergencyButton.disabled = true;
        setEmergencyStatus('Laufende Vorgänge werden zurückgesetzt …');
        try {
          const result = await runtimeMessage({ type: 'RESET_ACTIVE_WORKFLOWS' });
          setEmergencyStatus(`Laufende Vorgänge zurückgesetzt${Number(result?.affected || 0) ? ` (${result.affected} Zustand/Zustände)` : ''}. Gespeicherte Daten blieben erhalten.`);
          void logEvent('USER_ACTIVE_WORKFLOWS_RESET_SUCCEEDED', { affected: Number(result?.affected || 0) });
          await onEmergencyReset(result || {});
        } catch (error) {
          setEmergencyStatus(String(error?.message || 'Laufende Vorgänge konnten nicht zurückgesetzt werden.'));
          void logEvent('USER_ACTIVE_WORKFLOWS_RESET_FAILED', { message: error?.message || String(error) }, 'error');
        } finally {
          if (elements.emergencyButton) elements.emergencyButton.disabled = false;
          syncEmergencyUi();
        }
      }

      accordion?.addEventListener('toggle', () => { if (accordion.open) void refreshOccupancy(); });
      occupancyRetry?.addEventListener('click', () => { void refreshOccupancy(); });
      if (accordion?.open) void refreshOccupancy();
      elements.zipButton?.addEventListener('click', () => { void exportZip(); });
      elements.resetButton?.addEventListener('click', () => { void resetDiagnostics(); });
      elements.emergencyButton?.addEventListener('click', () => { void emergencyReset(); });
      verbosityStandard?.addEventListener('click', () => saveVerbosity('standard'));
      verbosityExtended?.addEventListener('click', () => saveVerbosity('extended'));
      verbosityRetry?.addEventListener('click', refreshVerbosity);
      // Load at construction only when the actual control is present.
      if (hasVerbosityControls) void refreshVerbosity();
      syncEmergencyUi();
      syncResetUi();
      return Object.freeze({ resetBlockReason, syncResetUi, resetDiagnostics, refreshOccupancy, onDiagnosticStorageChanged, refreshVerbosity, diagnosticVerbosity, shouldEmitAppEvent });
    }
  });

  globalThis.KRDeps?.register('KRDiagnosticsControlsController', API);
  if (typeof module !== 'undefined' && module?.exports) module.exports = API;
})();
