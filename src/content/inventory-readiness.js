(() => {
  if (globalThis.__KR_INVENTORY_READINESS_V12318__) return;
  globalThis.__KR_INVENTORY_READINESS_V12318__ = true;
  const KRDeps = globalThis.KRDeps;
  if (!KRDeps) throw new Error('runtime-deps.js must load before KRInventoryReadiness');

  function create(options = {}) {
    const {
      MyAdsReadiness, MY_ADS_READY_TIMEOUT_MS, MY_ADS_ZERO_STABILITY_MS, MY_ADS_SAFETY_RECHECK_MS, normalize, normalizeKey, parseOnlineCount, scanListings, isMyAdsUrl, isMyAdsProjectsUrl, currentPageNumber, isDisabledControl, nextPageButton, detectedProfileName
    } = options;

  function currentMyAdsStatusSnapshot(listings = scanListings()) {
    const parsed = parseOnlineCount(document.body?.innerText || '');
    return {
      isMyAdsPage: isMyAdsUrl(),
      isProjectsTab: isMyAdsProjectsUrl(),
      expectedOnline: parsed?.online ?? null,
      totalAccountAds: parsed?.total ?? null,
      currentPage: currentPageNumber(),
      listingCount: listings.length,
      listingIds: listings.map(item => String(item.adId || '')).filter(Boolean),
      pageFingerprint: listings.map(item => String(item.adId || '')).filter(Boolean).sort().join(','),
      hasNext: !isDisabledControl(nextPageButton()),
      profileName: detectedProfileName(document),
      observedAt: new Date().toISOString()
    };
  }

  function readinessError(evaluation, prefix = '„Meine Anzeigen“ ist nicht startbereit.', snapshot = null, requiredOnline = null) {
    const error = new Error(evaluation?.reason || prefix);
    error.code = evaluation?.state === 'invalid' ? 'KR_MY_ADS_INVALID' : 'KR_MY_ADS_NOT_READY';
    error.reasonCode = evaluation?.reasonCode || null;
    const listingIds = Array.isArray(snapshot?.listingIds)
      ? [...new Set(snapshot.listingIds.map(value => String(value || '')).filter(value => /^\d+$/.test(value)))]
      : [];
    error.details = {
      reasonCode: error.reasonCode,
      expectedOnline: Number.isInteger(snapshot?.expectedOnline) ? snapshot.expectedOnline : null,
      requiredOnline: Number.isInteger(Number(requiredOnline)) && requiredOnline !== null && requiredOnline !== '' ? Number(requiredOnline) : null,
      listingCount: Number.isInteger(snapshot?.listingCount) ? snapshot.listingCount : null,
      listingIds,
      pageFingerprint: String(snapshot?.pageFingerprint || ''),
      hasNext: snapshot?.hasNext === true,
      currentPage: Number.isInteger(snapshot?.currentPage) ? snapshot.currentPage : null,
      profileName: String(snapshot?.profileName || ''),
      observedAt: snapshot?.observedAt || null,
      missingListingIds: null,
      missingIdsKnown: false
    };
    return error;
  }

  async function waitForMyAdsReady({ expectedProfileName = '', expectedOnline = null, timeoutMs = MY_ADS_READY_TIMEOUT_MS, rosterScan = null, inventoryCapture = false } = {}) {
    if (!MyAdsReadiness?.evaluateMyAdsReadiness) throw new Error('Die fachliche „Meine Anzeigen“-Readiness ist nicht verfügbar.');
    const started = Date.now();
    const deadline = started + Math.max(1000, Number(timeoutMs || MY_ADS_READY_TIMEOUT_MS));
    let zeroReadySince = null;
    let captureMismatchKey = null, captureMismatchSince = null;
    let lastSnapshot = null;
    let lastEvaluation = null;
    let settled = false;
    let checkQueued = false;
    let zeroTimer = null;
    let safetyTimer = null;
    let deadlineTimer = null;
    let observer = null;
    let readinessChecks = 0, mutationWakeups = 0, fallbackWakeups = 0, observerAttached = false;

    return new Promise((resolve, reject) => {
      const cleanup = () => {
        observer?.disconnect?.();
        if (rosterScan) globalThis.removeEventListener?.('pagehide', onPageHide);
        if (zeroTimer) clearTimeout(zeroTimer);
        if (safetyTimer) clearInterval(safetyTimer);
        if (deadlineTimer) clearTimeout(deadlineTimer);
      };
      const finishResolve = snapshot => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ ...snapshot, readinessWaitMs: Date.now() - started, ...(rosterScan ? { readinessChecks, mutationWakeups, fallbackWakeups, observerAttached } : {}) });
      };
      const finishReject = error => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      };
      const onPageHide = () => finishReject(new Error('Bestandsprüfung durch Dokumentwechsel abgebrochen.'));
      const scheduleCheck = source => {
        if (settled) return;
        if (Array.isArray(source)) mutationWakeups++;
        else if (source === 'fallback') fallbackWakeups++;
        if (checkQueued) return;
        checkQueued = true;
        queueMicrotask(() => { checkQueued = false; safeCheck(); });
      };
      const check = () => {
        if (settled) return;
        if (globalThis.__KR_PLATFORM_SAFETY_STOP__ || globalThis.__KR_PLATFORM_ACCESS_RESTRICTED__) {
          const error = new Error('Kleinanzeigen hat den Zugriff vorübergehend eingeschränkt. Weitere automatisierte Aktionen wurden gestoppt.');
          error.code = 'KR_PLATFORM_ACCESS_RESTRICTED';
          finishReject(error);
          return;
        }
        readinessChecks++;
        const evidence = rosterScan || inventoryCapture ? { inventoryCapture: inventoryCapture === true } : null;
        const listings = evidence ? scanListings(document, evidence) : scanListings();
        lastSnapshot = currentMyAdsStatusSnapshot(listings);
        if (rosterScan) {
          lastSnapshot.duplicateExplicitIds = evidence.duplicateExplicitIds === true;
          if (rosterScan.targetAdId) {
            const target = listings.find(item => item.adId === rosterScan.targetAdId);
            const card = target?.root;
            lastSnapshot.exactTargetCard = Boolean(card &&
              document.documentElement?.contains(card) &&
              card.getAttribute?.('data-adid') === rosterScan.targetAdId);
          }
        }
        lastEvaluation = MyAdsReadiness.evaluateMyAdsReadiness(lastSnapshot, { expectedProfileName, expectedOnline, rosterScan });
        if (lastEvaluation.state === 'invalid') {
          finishReject(readinessError(lastEvaluation, undefined, lastSnapshot, expectedOnline));
          return;
        }
        // Positive inventory capture is a separate, explicitly scoped admission:
        // a stable partial set can be captured, but is never a completeness proof.
        if (inventoryCapture === true && !rosterScan) {
          const ids = lastSnapshot.listingIds;
          const validIds = ids.length === listings.length && ids.every(id => /^\d+$/.test(id)) &&
            new Set(ids).size === ids.length && evidence?.duplicateExplicitIds !== true && evidence?.unresolvedCardIds !== true;
          if (!normalize(expectedProfileName)) {
            finishReject(readinessError({ state: 'invalid', reasonCode: 'inventory-profile-required', reason: 'Die Inventarisierung benötigt ein gebundenes Kleinanzeigen-Konto.' }, undefined, lastSnapshot));
            return;
          }
          if (!validIds || (!listings.length && lastSnapshot.hasNext)) {
            lastEvaluation = { state: 'waiting', reasonCode: 'inventory-ids-inconsistent', reason: 'Anzeigenkarten oder Anzeigen-IDs sind noch nicht eindeutig.' };
          }
          const positiveMismatch = validIds && listings.length > 0 &&
            ['single-page-incomplete', 'listing-count-ahead', 'zero-not-empty'].includes(lastEvaluation.reasonCode);
          if (positiveMismatch && Date.now() <= deadline) {
            const key = JSON.stringify([lastSnapshot.expectedOnline, lastSnapshot.pageFingerprint, lastSnapshot.hasNext]);
            if (key !== captureMismatchKey) {
              captureMismatchKey = key;
              captureMismatchSince = Date.now();
            }
            if (Date.now() - captureMismatchSince >= MY_ADS_SAFETY_RECHECK_MS) {
              finishResolve({ ...lastSnapshot, listings, readinessEvidence: 'inventory-count-inconclusive' });
              return;
            }
          } else {
            captureMismatchKey = null;
            captureMismatchSince = null;
          }
        }
        if (lastEvaluation.state === 'ready' && (!(rosterScan || inventoryCapture) || Date.now() <= deadline)) {
          if (!rosterScan?.targetOnly && lastEvaluation.evidence !== 'exact-target-card-present' && Number(lastSnapshot.expectedOnline) === 0) {
            if (zeroReadySince === null) zeroReadySince = Date.now();
            const remaining = MY_ADS_ZERO_STABILITY_MS - (Date.now() - zeroReadySince);
            if (remaining > 0) {
              if (rosterScan && Date.now() + remaining > deadline && Date.now() >= deadline) {
                finishReject(readinessError({ state: 'waiting', reasonCode: 'zero-not-stable', reason: 'Leerer Anzeigenbestand nicht rechtzeitig stabil bestätigt.' }, undefined, lastSnapshot, expectedOnline));
                return;
              }
              if (zeroTimer) clearTimeout(zeroTimer);
              zeroTimer = setTimeout(scheduleCheck, rosterScan ? Math.min(remaining, Math.max(1, deadline - Date.now())) : remaining);
              return;
            }
          }
          finishResolve(rosterScan || inventoryCapture ? { ...lastSnapshot, listings, ...(lastEvaluation.evidence ? { readinessEvidence: lastEvaluation.evidence } : {}) } : lastSnapshot);
          return;
        }
        // Only a post-delete verifier may request a different, positive proof.
        // Never reinterpret a count mismatch as a complete roster or absence.
        if (!rosterScan?.targetOnly && rosterScan?.targetAdId && expectedProfileName &&
            !lastSnapshot.listingIds.includes(rosterScan.targetAdId) &&
            lastSnapshot.duplicateExplicitIds !== true &&
            new Set(lastSnapshot.listingIds).size === lastSnapshot.listingIds.length &&
            lastSnapshot.listingIds.every(id => /^\d+$/.test(id) && !rosterScan.priorIds.includes(id)) &&
            ['online-count-pending','online-count-mismatch','listing-count-ahead','zero-not-empty','roster-coverage-inconsistent','roster-count-contradiction'].includes(lastEvaluation.reasonCode)) {
          if (rosterScan.allowExactStatusFallback === true) {
            finishResolve({ ...lastSnapshot, listings, readinessEvidence: 'roster-count-inconclusive' });
            return;
          }
          // Positive search may inspect subsequent pages even when the global
          // counter lags. This is not a complete roster or absence certificate.
          if (lastSnapshot.hasNext === true && lastSnapshot.listingIds.length > 0) {
            finishResolve({ ...lastSnapshot, listings, readinessEvidence: 'exact-target-search-page' });
            return;
          }
        }
        zeroReadySince = null;
        if (Date.now() >= deadline) {
          // A bounded positive search may end without finding its target.
          // This is a no-action result, never an absence certificate.
          if (rosterScan?.targetOnly && lastSnapshot.hasNext === false &&
              ['exact-target-pending','listings-pending'].includes(lastEvaluation?.reasonCode)) {
            finishResolve({ ...lastSnapshot, listings, readinessEvidence: 'exact-target-unconfirmed' });
            return;
          }
          const error = readinessError(lastEvaluation, '„Meine Anzeigen“ wurde nicht rechtzeitig fachlich bereit.', lastSnapshot, expectedOnline);
          error.code = ['single-page-incomplete', 'listing-count-ahead', 'zero-not-empty'].includes(String(lastEvaluation?.reasonCode || ''))
            ? 'KR_MY_ADS_INCONSISTENT'
            : 'KR_MY_ADS_READINESS_TIMEOUT';
          finishReject(error);
        }
      };

      const safeCheck = () => { try { check(); } catch (error) { finishReject(error); } };
      const Observer = globalThis.MutationObserver;
      if (rosterScan) globalThis.addEventListener?.('pagehide', onPageHide, { once: true });
      if (typeof Observer === 'function' && document.documentElement) {
        try {
          observer = new Observer(scheduleCheck);
          observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-disabled', 'disabled', 'href', 'data-adid', 'aria-current', 'data-testid'] });
          observerAttached = true;
        } catch { observer?.disconnect?.(); observer = null; }
      }
      safetyTimer = rosterScan
        ? setInterval(() => scheduleCheck('fallback'), Math.min(MY_ADS_SAFETY_RECHECK_MS, rosterScan.expectedPage === 1 ? 500 : 250))
        : setInterval(scheduleCheck, MY_ADS_SAFETY_RECHECK_MS);
      deadlineTimer = setTimeout(scheduleCheck, Math.max(1, deadline - Date.now()));
      safeCheck();
    });
  }
  function validateFreshBulkSnapshot({ expectedTotal, listings, hasNextPage, detectedProfile, expectedProfile, inventoryCapture = false }) {
    const online = Number(expectedTotal);
    const items = Array.isArray(listings) ? listings : [];
    const detected = normalize(detectedProfile);
    const expected = normalize(expectedProfile);
    if (!Number.isInteger(online) || online < 0) throw new Error('Erwartete Anzahl laufender Anzeigen ist ungültig.');
    if (expected && normalizeKey(detected) !== normalizeKey(expected)) {
      throw new Error('Das nach dem Neuladen erkannte Kleinanzeigen-Konto stimmt nicht mit dem ausgewählten Inventarprofil überein.');
    }
    if (inventoryCapture === true) {
      if (!expected || !detected || !Number.isInteger(expectedTotal)) throw new Error('Inventur-Snapshot ohne verifiziertes Konto oder gültigen Online-Zähler.');
      if (!items.length && hasNextPage) throw new Error('Leere Anzeigenseite mit weiterer Seitennavigation.');
      const ids = items.map(item => String(item?.adId || ''));
      if (ids.some(id => !/^\d+$/.test(id)) || new Set(ids).size !== ids.length) throw new Error('Der Inventur-Snapshot enthält ungültige oder doppelte Anzeigen-IDs.');
      if (online > 0 && !items.length) throw new Error('Keine Anzeigenkarten mit Bearbeiten-Aktion erkannt.');
      return { expectedTotal: online, listingCount: items.length, hasNextPage: Boolean(hasNextPage), profileName: detected,
        captureCountUncertain: items.length > online || (!hasNextPage && items.length !== online) };
    }
    if (online > 0 && !items.length) throw new Error('Keine Anzeigenkarten mit Bearbeiten-Aktion erkannt.');
    const ids = items.map(item => String(item?.adId || '')).filter(Boolean);
    if (new Set(ids).size !== ids.length) throw new Error('Der frisch geladene Anzeigen-Snapshot enthält doppelte Anzeigen-IDs.');
    if (items.length > online) throw new Error(`Der frisch geladene Anzeigen-Snapshot enthält ${items.length} Karten, aber nur ${online} Anzeigen online.`);
    if (!hasNextPage && items.length !== online) {
      throw new Error(`Der frisch geladene Einseiten-Snapshot ist unvollständig: ${items.length} von ${online} Anzeigenkarten erkannt.`);
    }
    return { expectedTotal: online, listingCount: items.length, hasNextPage: Boolean(hasNextPage), profileName: detected || null };
  }

    return Object.freeze({
      currentMyAdsStatusSnapshot, readinessError, waitForMyAdsReady, validateFreshBulkSnapshot
    });
  }

  const API = Object.freeze({ create });
  KRDeps.register('KRInventoryReadiness', API);
  if (typeof module !== 'undefined' && module?.exports) module.exports = API;
})();
