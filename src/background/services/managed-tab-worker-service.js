(() => {
  'use strict';

  const API = Object.freeze({
    create(options = {}) {
      const tabRegistry = options.tabRegistry;
      const chromeTabs = options.chromeTabs;
      const createAutomationTab = options.createAutomationTab;
      const updateAutomationTab = options.updateAutomationTab;
      if (!tabRegistry || !chromeTabs || typeof createAutomationTab !== 'function' || typeof updateAutomationTab !== 'function') {
        throw new Error('KRManagedTabWorkerService requires tabRegistry, chromeTabs and automation tab functions');
      }

      const now = typeof options.now === 'function' ? options.now : Date.now;
      let startupRetirement = null;
      const offeredAttempts = new Set();

      function retireInterruptedFastHandovers() {
        if (!startupRetirement) startupRetirement = (async () => {
          const entries = await tabRegistry.snapshot();
          let retired = 0, failed = 0;
          for (const entry of entries) {
            if (entry?.managed !== true || entry.lifecycleState === 'gone' || !entry.owner?.handoverId ||
                !['renewal-fast-presence', 'renewal-phase4-delete'].includes(entry.kind)) continue;
            try {
              const result = await tabRegistry.closeTab(entry.tabId, chromeTabs, {
                reason: 'interrupted-fast-handover', expectedHandover: { kind: entry.kind, owner: entry.owner }, resumeClose: true
              });
              if (result.closed || result.alreadyGone) retired++; else failed++;
            } catch { failed++; }
          }
          return { retired, failed };
        })();
        return startupRetirement;
      }

      function createFastPresenceHandover({ session, expectedProfile, workerTabId, phaseAttemptId, documentIdentity, resetGeneration, expectedUrl } = {}) {
        const fields = ['renewalId', 'operationId', 'sourceInventoryId', 'skeletonInventoryId', 'sourceAdId', 'newAdId', 'verifiedAt', 'fastModePresenceVerifiedAt'];
        if (!session || session.renewalMode !== 'fast' || session.autoReplacementAllowed !== true ||
            session.status !== 'verified' || session.stage !== 'replacement-ready' || session.workerTabId ||
            session.sourceDeleteVerificationPendingAt || session.sourceDeleteAction || session.sourceDeleteTransportInterrupted ||
            session.sourceDeletedAt || session.platformSafetyStopAt || session.emergencyResetAt ||
            !fields.every(key => typeof session[key] === 'string' && session[key]) ||
            !/^\d+$/.test(session.sourceAdId) || !/^\d+$/.test(session.newAdId) || session.sourceAdId === session.newAdId ||
            !Number.isInteger(workerTabId) || workerTabId <= 0 || !Number.isInteger(resetGeneration) ||
            typeof phaseAttemptId !== 'string' || !phaseAttemptId || session.phaseAttempts?.['3']?.attemptId !== phaseAttemptId ||
            typeof documentIdentity !== 'string' || !documentIdentity || !expectedProfile ||
            expectedUrl !== 'https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS') return null;
        const offerKey = session.renewalId + ':' + phaseAttemptId;
        if (offeredAttempts.has(offerKey)) return null;
        // Bound memory independently of the number of historical renewals.
        // Old attempts cannot become eligible again because their exact owner is retired.
        if (offeredAttempts.size >= 1000) offeredAttempts.delete(offeredAttempts.values().next().value);
        offeredAttempts.add(offerKey);
        const binding = Object.freeze(Object.fromEntries(fields.map(key => [key, session[key]])));
        const profile = String(expectedProfile).trim().toLocaleLowerCase('de-DE');
        const original = Object.freeze({ kind: 'renewal-fast-presence', owner: Object.freeze({
          ownerType: 'renewal', ownerId: binding.renewalId, renewalId: binding.renewalId, operationId: binding.operationId,
          adId: binding.newAdId, phaseAttemptId, handoverId: phaseAttemptId
        }) });
        const offeredAt = now();
        let used = false, disposed = false, claiming = null, closing = null, transferred = null, attemptedTransfer = null;
        function assertOrigin({ session: current, expectedProfile: currentProfile, resetGeneration: generation } = {}) {
          if (generation !== resetGeneration) throw Object.assign(Error('Worker-Übergabe durch Notfall-Reset beendet.'), { code: 'KR_EMERGENCY_RESET_GENERATION_CHANGED' });
          if (String(currentProfile || '').trim().toLocaleLowerCase('de-DE') !== profile) throw Error('Worker-Übergabe entspricht nicht dem Inventarprofil der Quellanzeige.');
          if (!current || current.status !== 'verified' || current.stage !== 'replacement-ready' || current.renewalMode !== 'fast' ||
              current.autoReplacementAllowed !== true || current.platformSafetyStopAt || current.emergencyResetAt ||
              !fields.every(key => current[key] === binding[key]) || current.phaseAttempts?.['3']?.attemptId !== phaseAttemptId) {
            throw Object.assign(Error('Ursprung der Worker-Übergabe hat sich geändert.'), { code: 'KR_HANDOVER_ORIGIN_CHANGED' });
          }
        }
        async function checkCurrent() {
          if (disposed || !transferred) return false;
          const entry = await tabRegistry.get(workerTabId);
          if (entry?.managed !== true || entry.kind !== transferred.kind || entry.role !== 'renewal-worker' ||
              entry.lifecycleState !== 'active' || entry.closeIntentAt ||
              !Object.entries(transferred.owner).every(([key, value]) => entry.owner?.[key] === value)) return false;
          let tab;
          try { tab = await chromeTabs.get(workerTabId); }
          catch (error) { if (options.isGoneError?.(error)) return false; throw error; }
          return !disposed && Boolean(tab?.id === workerTabId && !tab.active && !tab.discarded && !tab.pendingUrl && tab.status === 'complete' && tab.url === expectedUrl);
        }
        function claim({ session: current, expectedProfile: currentProfile, attemptState, resetGeneration: generation } = {}) {
          if (used || disposed) return Promise.resolve(null);
          used = true;
          claiming = (async () => {
            if (generation !== resetGeneration) throw Object.assign(Error('Worker-Übergabe durch Notfall-Reset beendet.'), { code: 'KR_EMERGENCY_RESET_GENERATION_CHANGED' });
            if (String(currentProfile || '').trim().toLocaleLowerCase('de-DE') !== profile) throw Error('Worker-Übergabe entspricht nicht dem Inventarprofil der Quellanzeige.');
            if (now() - offeredAt > 10000 || now() < offeredAt ||
                !current || current.renewalMode !== 'fast' || current.autoReplacementAllowed !== true ||
                current.status !== 'verified' || current.stage !== 'source-delete-started' || !current.sourceDeleteVerificationPendingAt ||
                current.sourceDeleteAction || current.sourceDeleteTransportInterrupted || current.sourceDeletedAt ||
                current.platformSafetyStopAt || current.emergencyResetAt ||
                !fields.every(key => current[key] === binding[key]) ||
                current.phaseAttempts?.['3']?.attemptId !== phaseAttemptId ||
                attemptState?.attempt !== 1 || !attemptState.attemptId || attemptState.attemptId === phaseAttemptId) return null;
            let tab;
            try { tab = await chromeTabs.get(workerTabId); }
            catch (error) { if (options.isGoneError?.(error)) return null; throw error; }
            if (!tab || tab.id !== workerTabId || tab.active || tab.discarded || tab.pendingUrl ||
                tab.status !== 'complete' || tab.url !== expectedUrl || disposed || now() - offeredAt > 10000) return null;
            attemptedTransfer = Object.freeze({ kind: 'renewal-phase4-delete', owner: Object.freeze({
              ...original.owner, adId: binding.sourceAdId, phaseAttemptId: attemptState.attemptId
            }) });
            const entry = await tabRegistry.transferFastPresenceWorker(workerTabId, original, attemptedTransfer.owner);
            if (!entry) return null;
            transferred = attemptedTransfer;
            if (disposed || !await checkCurrent()) return null;
            return Object.freeze({ tabId: workerTabId, previousDocumentIdentity: documentIdentity, ageMs: now() - offeredAt, checkCurrent });
          })();
          return claiming;
        }
        async function close() {
          disposed = true;
          if (closing) return closing;
          closing = (async () => {
            if (claiming) await claiming.catch(() => {});
            const closeOwned = expectedHandover => tabRegistry.closeTab(workerTabId, chromeTabs, {
              reason: 'fast-handover-retired', expectedHandover
            });
            // After a storage acknowledgement failure, check both possible exact
            // owners, never close an unrelated/reassigned/user tab by ID alone.
            let result = await closeOwned(transferred || attemptedTransfer || original);
            if (result.reason === 'owner-mismatch' && attemptedTransfer && !transferred) result = await closeOwned(original);
            if (result.reason === 'missing') {
              try { await chromeTabs.get(workerTabId); }
              catch (error) { if (options.isGoneError?.(error)) return { closed: false, alreadyGone: true }; throw error; }
              throw Object.assign(Error('Worker-Eigentümerschaft nach Übergabe nicht mehr nachweisbar.'), { code: 'KR_HANDOVER_RETIREMENT_UNCERTAIN' });
            }
            return result;
          })();
          try { return await closing; } finally { closing = null; }
        }
        return Object.freeze({ assertOrigin, claim, close });
      }

      async function registerManagedWorkerTab(tabId, kind = 'worker', owner = {}) {
        return tabRegistry.registerManagedWorker(tabId, kind, owner);
      }
      async function markManagedWorkerTabClosed(tabId) {
        return tabRegistry.markGone(tabId, 'managed-worker-closed');
      }
      async function getManagedWorkerTabIds() { return tabRegistry.managedTabIds(); }
      async function getTabRegistrySnapshot() { return tabRegistry.snapshot(); }

      async function createManagedWorkerTab(createOptions, kind, owner = {}) {
        if (owner?.handoverId) {
          const retirement = await retireInterruptedFastHandovers();
          if (retirement.failed) throw Object.assign(Error('Unterbrochene Worker-Übergabe konnte nicht vollständig bereinigt werden.'), { code: 'KR_HANDOVER_RETIREMENT_UNCERTAIN' });
        }
        const initial = { ...createOptions, url: 'about:blank', active: false };
        const targetUrl = String(createOptions?.url || '');
        const tab = await createAutomationTab(initial);
        if (!tab?.id) throw new Error('Hintergrund-Worker konnte nicht geöffnet werden.');
        try {
          await registerManagedWorkerTab(tab.id, kind, owner);
          if (owner?.handoverId) {
            const entry = await tabRegistry.get(tab.id);
            const fields = ['ownerType', 'ownerId', 'renewalId', 'operationId', 'adId', 'phaseAttemptId', 'handoverId'];
            if (entry?.managed !== true || entry.kind !== kind || entry.lifecycleState !== 'active' ||
                !fields.every(key => owner[key] && entry.owner?.[key] === owner[key])) throw Error('Registrierung des Übergabe-Workers konnte nicht bestätigt werden.');
          }
          if (targetUrl && targetUrl !== 'about:blank') await updateAutomationTab(tab.id, { url: targetUrl });
          return await tabRegistry.getTabOrThrow(tab.id, chromeTabs, { label: 'Hintergrund-Worker', owner });
        } catch (error) {
          await tabRegistry.closeTab(tab.id, chromeTabs, { label: 'Hintergrund-Worker', reason: 'managed-worker-create-failed' }).catch(() => {});
          throw error;
        }
      }

      async function closeRegistryTab(tabId, reason = 'workflow-close', label = 'Kleinanzeigen-Tab') {
        const id = Number(tabId || 0);
        if (!id) return { closed: false, alreadyGone: true, entry: null };
        return tabRegistry.closeTab(id, chromeTabs, { label, reason });
      }
      async function closeRegistryTabs(tabIds, reason = 'workflow-close', label = 'Kleinanzeigen-Tab') {
        return Promise.all([...new Set((tabIds || []).map(value => Number(value || 0)).filter(Boolean))]
          .map(tabId => closeRegistryTab(tabId, reason, label).catch(() => null)));
      }
      async function closeManagedWorkerTab(tabId, expectedHandover = null) {
        if (expectedHandover) return tabRegistry.closeTab(tabId, chromeTabs, { reason: 'managed-worker-closed', expectedHandover });
        return closeRegistryTab(tabId, 'managed-worker-closed', 'Hintergrund-Worker');
      }
      async function registerShadowTab(tabId, role, owner = {}, registrationOptions = {}) {
        const id = Number(tabId || 0);
        if (!id) return null;
        const tab = await chromeTabs.get(id).catch(() => null);
        return tabRegistry.register(id, {
          role,
          owner,
          managed: registrationOptions.managed === true,
          kind: registrationOptions.kind || null,
          url: tab?.url || registrationOptions.url || null,
          windowId: tab?.windowId ?? registrationOptions.windowId ?? null
        });
      }
      function isKleinanzeigenTabUrl(rawUrl) {
        try {
          const url = new URL(String(rawUrl || ''));
          return url.protocol === 'https:' && /^(?:www\.)?kleinanzeigen\.de$/i.test(url.hostname);
        } catch { return false; }
      }
      async function reactivateDiscardedTabs(message = {}) {
        const tabIds = [...new Set((Array.isArray(message.tabIds) ? message.tabIds : []).map(value => Number(value || 0)).filter(Boolean))].slice(0, 50);
        const results = [];
        for (const tabId of tabIds) {
          try {
            const entry = await tabRegistry.get(tabId).catch(() => null);
            const tab = await tabRegistry.getTabOrThrow(tabId, chromeTabs, { label: entry?.managed ? 'Hintergrund-Worker' : 'Kleinanzeigen-Tab', allowDiscarded: true });
            if (!isKleinanzeigenTabUrl(tab?.url)) { results.push({ tabId, ok: false, skipped: true, reason: 'not-kleinanzeigen' }); continue; }
            if (!tab.discarded) { results.push({ tabId, ok: true, reloaded: false, reason: 'already-active' }); continue; }
            await tabRegistry.reloadTabOrThrow(tabId, chromeTabs, { label: 'Pausierter Kleinanzeigen-Tab' });
            results.push({ tabId, ok: true, reloaded: true, reason: 'reload-started' });
          } catch (error) {
            results.push({
              tabId, ok: false, skipped: false,
              reason: options.isGoneError?.(error) ? 'gone' : options.isDiscardedError?.(error) ? 'discarded' : 'reload-failed',
              error: String(error?.message || error).slice(0, 300)
            });
          }
        }
        return {
          requested: tabIds.length,
          succeeded: results.filter(item => item.ok).length,
          failed: results.filter(item => !item.ok && !item.skipped).length,
          skipped: results.filter(item => item.skipped).length,
          results
        };
      }

      return Object.freeze({
        registerManagedWorkerTab, markManagedWorkerTabClosed, getManagedWorkerTabIds, getTabRegistrySnapshot,
        createManagedWorkerTab, closeRegistryTab, closeRegistryTabs, closeManagedWorkerTab, registerShadowTab,
        isKleinanzeigenTabUrl, reactivateDiscardedTabs, createFastPresenceHandover, retireInterruptedFastHandovers
      });
    }
  });
  globalThis.KRDeps?.register?.('KRManagedTabWorkerService', API);
})();
