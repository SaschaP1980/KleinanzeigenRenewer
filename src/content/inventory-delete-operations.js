(() => {
  if (globalThis.__KR_INVENTORY_DELETE_OPERATIONS_V12318__) return;
  globalThis.__KR_INVENTORY_DELETE_OPERATIONS_V12318__ = true;
  const KRDeps = globalThis.KRDeps;
  if (!KRDeps) throw new Error('runtime-deps.js must load before KRInventoryDeleteOperations');

  function create(options = {}) {
    const {
      MAX_PHASE4_PAGES, PAGE_CHANGE_TIMEOUT_MS, sleep, normalize, normalizeKey, diagnostic, isMyAdsProjectsUrl, scanListings, currentPageNumber, nextPageButton, isDisabledControl, waitForMyAdsReady, detectedProfileName
    } = options;

  function exactDeleteControls(root) {
    if (!root) return [];
    return [...root.querySelectorAll('button,a')].filter(element => {
      const text = normalizeKey(element.textContent);
      const hasTrashIcon = Boolean(element.querySelector?.('svg[data-title="trashOutline"]'));
      return text === 'löschen' || text === 'anzeige löschen' || hasTrashIcon;
    });
  }

  function deleteControlEvidence(element) {
    if (!element) return null;
    return {
      tag: String(element.tagName || '').toLowerCase(),
      text: normalize(element.textContent).slice(0, 120),
      hasTrashIcon: Boolean(element.querySelector?.('svg[data-title="trashOutline"]')),
      disabled: isDisabledControl(element)
    };
  }

  function resolveDeleteSuccessFeedback() {
    const successText = 'anzeige wurde gelöscht';
    const liveRegions = [...document.querySelectorAll('[role="status"], [role="alert"], [aria-live="polite"], [aria-live="assertive"]')];
    const toast = liveRegions.find(element => normalizeKey(element.textContent).includes(successText));
    if (toast) {
      return {
        type: 'toast',
        method: 'live-region',
        text: normalize(toast.textContent).slice(0, 180)
      };
    }

    const dialogs = [...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"], [aria-modal="true"]')];
    for (const dialog of dialogs) {
      const headings = [...dialog.querySelectorAll('h1,h2,h3,[role="heading"]')].map(element => normalizeKey(element.textContent));
      const text = normalizeKey(dialog.textContent);
      const hasDoneTitle = headings.some(value => value === 'erledigt!' || value === 'erledigt');
      const hasObservedBody = text.includes('schön, dass du eine lösung gefunden hast') || text.includes('weitere anzeige aufgeben');
      if (hasDoneTitle && hasObservedBody) {
        return {
          type: 'modal',
          method: 'done-dialog',
          title: headings.find(value => value === 'erledigt!' || value === 'erledigt') || 'erledigt',
          text: normalize(dialog.textContent).slice(0, 240)
        };
      }
    }

    const bodyText = normalizeKey(document.body?.innerText || '');
    if (bodyText.includes(successText)) {
      return {
        type: 'toast',
        method: 'body-text-fallback',
        text: 'Anzeige wurde gelöscht'
      };
    }
    return null;
  }

  async function waitForDeletePostAction(adId, listingRoot, timeoutMs = 5000, correlation = {}) {
    const started = Date.now();
    let localEvidence = 'listing-still-present';
    let localChangedAt = 0;
    while (Date.now() - started < timeoutMs) {
      const stillPresent = scanListings().some(item => String(item.adId) === String(adId));
      if (!stillPresent) {
        localEvidence = 'listing-absent';
        if (!localChangedAt) localChangedAt = Date.now();
      } else if (listingRoot && !document.documentElement.contains(listingRoot)) {
        localEvidence = 'listing-root-removed';
        if (!localChangedAt) localChangedAt = Date.now();
      }

      const feedback = resolveDeleteSuccessFeedback();
      if (feedback) {
        diagnostic(feedback.type === 'modal' ? 'RENEWAL_SOURCE_DELETE_SUCCESS_MODAL' : 'RENEWAL_SOURCE_DELETE_SUCCESS_TOAST', {
          adId: String(adId || ''),
          method: feedback.method,
          localEvidence
        }, 'info', correlation);
        return { feedback, localEvidence };
      }

      // A vanished card is useful local evidence, but success feedback is optional.
      // Give a toast/modal a short chance to appear and then let the background
      // perform the authoritative fresh full-pagination verification.
      if (localChangedAt && Date.now() - localChangedAt >= 750) break;
      await sleep(200);
    }
    diagnostic('RENEWAL_SOURCE_DELETE_NO_FEEDBACK', {
      adId: String(adId || ''),
      localEvidence,
      waitedMs: Date.now() - started
    }, 'info', correlation);
    return { feedback: null, localEvidence };
  }

  function resolveDeleteConfirmation(dialog) {
    if (!dialog) return { button: null, method: null, reason: 'dialog-missing', evidence: null };

    const title = dialog.querySelector?.('#delete-container-title');
    const titleText = normalizeKey(title?.textContent);
    const dialogText = normalizeKey(dialog.textContent);
    const expectedQuestion = 'bist du sicher, dass du die anzeige löschen möchtest?';
    const evidence = {
      title: normalize(title?.textContent).slice(0, 120),
      questionMatched: dialogText.includes(expectedQuestion),
      primaryIdCount: dialog.querySelectorAll?.('button#delete-celebration-sbmt')?.length || 0
    };

    if (titleText !== 'anzeige löschen') {
      return { button: null, method: null, reason: 'title-mismatch', evidence };
    }
    if (!evidence.questionMatched) {
      return { button: null, method: null, reason: 'question-mismatch', evidence };
    }

    const primary = [...dialog.querySelectorAll('button#delete-celebration-sbmt')];
    if (primary.length > 1) {
      return { button: null, method: null, reason: 'multiple-primary-controls', evidence };
    }
    if (primary.length === 1) {
      const button = primary[0];
      evidence.primaryText = normalize(button.textContent).slice(0, 120);
      evidence.primaryDisabled = isDisabledControl(button);
      if (normalizeKey(button.textContent) !== 'ja, anzeige löschen') {
        return { button: null, method: null, reason: 'primary-text-mismatch', evidence };
      }
      if (isDisabledControl(button)) {
        return { button: null, method: null, reason: 'primary-disabled', evidence };
      }
      return { button, method: 'id', reason: null, evidence };
    }

    const fallback = [...dialog.querySelectorAll('button')].filter(button =>
      normalizeKey(button.textContent) === 'ja, anzeige löschen' && !isDisabledControl(button)
    );
    evidence.fallbackCount = fallback.length;
    if (fallback.length !== 1) {
      return { button: null, method: null, reason: fallback.length ? 'multiple-fallback-controls' : 'confirmation-control-missing', evidence };
    }
    return { button: fallback[0], method: 'exact-text-fallback', reason: null, evidence };
  }

  const DELETE_DIALOG_SELECTOR = '[role="dialog"], dialog, [aria-modal="true"]';
  const DELETE_DIALOG_TIMEOUT_MS = 5000;
  const DELETE_DIALOG_POLL_MS = 150;
  let deleteRequestActive = false;
  // A managed delete worker remains single-use once an opener was attempted.
  let deleteOpenerAttempted = false;

  function visibleDeleteNode(node) {
    if (!node || node.hidden === true || node.getAttribute?.('aria-hidden') === 'true' ||
        node.closest?.('[hidden], [aria-hidden="true"]')) return false;
    if (String(node.tagName || '').toUpperCase() === 'DIALOG' && node.open !== true) return false;
    if (typeof node.getClientRects === 'function' && node.getClientRects().length === 0) return false;
    const style = globalThis.getComputedStyle?.(node);
    return !style || (style.display !== 'none' && style.visibility !== 'hidden' && style.visibility !== 'collapse');
  }

  function assertDeleteContext(context, correlation, afterOpener = false) {
    const reject = reason => {
      diagnostic('RENEWAL_SOURCE_DELETE_CONTEXT_REJECTED', {
        adId: context.adId, page: context.page, reason, afterOpener
      }, 'warning', correlation);
      const error = new Error('Löschprüfung: Kontext nicht eindeutig (' + reason + ').');
      error.code = 'KR_DELETE_CONTEXT_CHANGED';
      throw error;
    };
    if (globalThis.__KR_PLATFORM_SAFETY_STOP__ || globalThis.__KR_PLATFORM_ACCESS_RESTRICTED__) {
      diagnostic('RENEWAL_SOURCE_DELETE_CONTEXT_REJECTED', { adId: context.adId, reason: 'platform-restricted', afterOpener }, 'warning', correlation);
      const error = new Error('Kleinanzeigen hat den Zugriff vorübergehend eingeschränkt. Weitere automatisierte Aktionen wurden gestoppt.');
      error.code = 'KR_PLATFORM_ACCESS_RESTRICTED';
      throw error;
    }
    if (!isMyAdsProjectsUrl()) reject('projects-page-changed');
    if (location.href !== context.url) reject('url-changed');
    if (currentPageNumber() !== context.page) reject('page-changed');
    if (!normalizeKey(context.profileName) || normalizeKey(detectedProfileName(document)) !== normalizeKey(context.profileName)) reject('profile-changed');
    if (document.documentElement !== context.documentRoot) reject('document-changed');
    const attached = context.documentRoot.contains(context.listingRoot);
    const currentId = attached ? String(context.listingRoot.getAttribute?.('data-adid') || '') : '';
    if (attached && ((context.cardAdId && currentId !== context.adId) || (currentId && currentId !== context.adId))) reject('source-id-changed');
    let matches = null;
    try {
      matches = scanListings().filter(item => String(item.adId) === context.adId &&
        item.root && context.documentRoot.contains(item.root));
    } catch (error) {
      if (!afterOpener) throw error;
    }
    if (matches && matches.length > 1) reject('source-card-ambiguous');
    if (!afterOpener) {
      if (!attached) reject('source-card-detached');
      if (!matches || matches.length !== 1 || matches[0].root !== context.listingRoot) reject('source-id-unconfirmed');
    } else if (attached && matches?.length === 1 && matches[0].root !== context.listingRoot) {
      reject('source-card-ambiguous');
    }
    // A card can unmount when a dialog opens. The prior exact opener, unchanged
    // live context, and unique new exact dialog are the authority, not card liveness.
    return { sourceCardAttached: attached, exactSourceCardCount: matches?.length ?? null,
      originalCardIdPresent: Boolean(currentId), originalCardIdMatches: Boolean(currentId && currentId === context.adId) };
  }

  function assertDialogIdentity(node, context, correlation) {
    for (const attr of ['data-adid', 'data-ad-id', 'data-listing-id']) {
      const explicitId = String(node.getAttribute?.(attr) || '').trim();
      if (explicitId && explicitId !== context.adId) {
        diagnostic('RENEWAL_SOURCE_DELETE_CONTEXT_REJECTED', {
          adId: context.adId, reason: 'dialog-source-id-conflict', marker: attr, afterOpener: true
        }, 'warning', correlation);
        const error = new Error('Löschprüfung: Dialog gehört nicht eindeutig zur Quellanzeige.');
        error.code = 'KR_DELETE_CONTEXT_CHANGED';
        throw error;
      }
    }
  }

  function confirmDeleteDialog(adId, correlation, context, opener, onOpen) {
    const preexisting = new Set(document.querySelectorAll(DELETE_DIALOG_SELECTOR));
    const isDeleteDialog = dialog => normalizeKey(dialog.textContent).includes('lösch');
    if ([...preexisting].some(isDeleteDialog)) throw new Error('Bereits vorhandener Löschdialog; Abbruch aus Sicherheitsgründen.');
    assertDeleteContext(context, correlation);
    return new Promise((resolve, reject) => {
      let pollTimer = null, deadlineTimer = null, settled = false, finalAttempted = false;
      let started = null, deadline = null, checks = 0, lastDialogCount = preexisting.size;
      let firstDialogObservedAt = null, lastShape = null;
      const cleanup = () => {
        if (pollTimer !== null) clearInterval(pollTimer);
        if (deadlineTimer !== null) clearTimeout(deadlineTimer);
        globalThis.removeEventListener?.('pagehide', onPageHide);
      };
      const settle = (error, value) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error); else resolve(value);
      };
      const onPageHide = () => settle(new Error('Löschdialogprüfung durch Dokumentwechsel abgebrochen.'));
      const timing = source => ({
        recognitionSource: source, elapsedSinceOpenerMs: Date.now() - started,
        observerAttached: false, checks, mutationWakeups: 0, fallbackWakeups: Math.max(0, checks - 1),
        mutationCallbackToCheckMs: null, firstDialogObservedMs: firstDialogObservedAt === null ? null : firstDialogObservedAt - started
      });
      const observeShape = (stage, state, candidates, dialogs) => {
        const shape = { stage, ...state, candidateCount: candidates.length, deleteDialogCount: dialogs.length,
          newCandidateCount: candidates.filter(node => !preexisting.has(node)).length,
          visibleDeleteDialogCount: dialogs.filter(visibleDeleteNode).length };
        const key = JSON.stringify({ ...shape, stage: null });
        if (stage !== 'poll' || key !== lastShape) {
          diagnostic('RENEWAL_SOURCE_DELETE_DIALOG_SHAPE', { adId, ...shape, elapsedSinceOpenerMs: started === null ? null : Date.now() - started }, 'info', correlation);
          lastShape = key;
        }
      };
      const check = source => {
        if (settled || finalAttempted) return;
        checks++;
        try {
          const state = assertDeleteContext(context, correlation, true);
          const candidates = [...document.querySelectorAll(DELETE_DIALOG_SELECTOR)];
          lastDialogCount = candidates.length;
          const dialogs = candidates.filter(isDeleteDialog);
          observeShape(source === 'immediate' ? 'after-opener' : source === 'deadline' ? 'deadline' : 'poll', state, candidates, dialogs);
          if (Date.now() >= deadline) {
            diagnostic('RENEWAL_SOURCE_DELETE_DIALOG_TIMEOUT', {
              adId, waitedMs: Date.now() - started, lastDialogCount, finalConfirmationTriggered: false, ...timing(source)
            }, 'warning', correlation);
            settle(null, false);
            return;
          }
          if (dialogs.length > 1) throw new Error('Mehrere Löschdialoge erkannt; Abbruch aus Sicherheitsgründen.');
          const unrelated = candidates.filter(node => !preexisting.has(node) && !dialogs.includes(node) && visibleDeleteNode(node));
          if (unrelated.length) throw new Error('Nicht eindeutig zugeordneter Dialog nach dem Löschklick; Abbruch aus Sicherheitsgründen.');
          if (!dialogs.length) return;
          const dialog = dialogs[0];
          if (firstDialogObservedAt === null) firstDialogObservedAt = Date.now();
          if (preexisting.has(dialog)) throw new Error('Vor dem Löschklick vorhandener Dialog; Abbruch aus Sicherheitsgründen.');
          if (!context.documentRoot.contains(dialog) || !visibleDeleteNode(dialog)) throw new Error('Löschdialog ist nicht eindeutig im aktuellen Dokument verfügbar.');
          assertDialogIdentity(dialog, context, correlation);
          const resolved = resolveDeleteConfirmation(dialog);
          diagnostic('RENEWAL_SOURCE_DELETE_CONFIRMATION_RESOLVED', {
            adId, method: resolved.method, reason: resolved.reason, evidence: resolved.evidence
          }, resolved.button ? 'info' : 'warning', correlation);
          if (!resolved.button) throw new Error('Löschbestätigung ist nicht eindeutig; Abbruch aus Sicherheitsgründen.');
          assertDialogIdentity(resolved.button, context, correlation);
          assertDeleteContext(context, correlation, true);
          if (Date.now() >= deadline || settled || !context.documentRoot.contains(dialog) ||
              !visibleDeleteNode(dialog) || !dialog.contains(resolved.button) ||
              !visibleDeleteNode(resolved.button) || isDisabledControl(resolved.button)) {
            throw new Error('Löschbestätigung ist nicht mehr eindeutig im aktuellen Dokument verfügbar.');
          }
          const measured = timing(source);
          // The irreversible boundary precedes click: a throw or pagehide is
          // an unknown outcome, never an explicit no-confirmation receipt.
          finalAttempted = true;
          resolved.button.click();
          diagnostic('RENEWAL_SOURCE_DELETE_CONFIRMED', { adId, method: resolved.method }, 'info', correlation);
          diagnostic('RENEWAL_SOURCE_DELETE_DIALOG_RECOGNITION', measured, 'info', correlation);
          settle(null, true);
        } catch (error) { settle(error); }
      };
      try {
        globalThis.addEventListener?.('pagehide', onPageHide, { once: true });
        const state = assertDeleteContext(context, correlation);
        observeShape('before-opener', state, [...preexisting], []);
        if (settled) return;
        if (!context.listingRoot.contains(opener) || !visibleDeleteNode(opener) || isDisabledControl(opener)) throw new Error('Löschaktion ist nicht mehr eindeutig verfügbar.');
        started = Date.now();
        deadline = started + DELETE_DIALOG_TIMEOUT_MS;
        onOpen();
        if (settled) return;
        assertDeleteContext(context, correlation);
        deleteOpenerAttempted = true;
        opener.click();
        if (settled) return;
        pollTimer = setInterval(() => check('poll'), DELETE_DIALOG_POLL_MS);
        deadlineTimer = setTimeout(() => check('deadline'), Math.max(0, deadline - Date.now()));
        check('immediate');
      } catch (error) { settle(error); }
    });
  }

  async function scanOwnAdsAcrossPages(adId, expectedProfileName = '', correlation = {}, allowExactStatusFallback = false, targetOnly = false) {
    const wanted = String(adId || '');
    const ids = new Set();
    const pages = [];
    let profileName = expectedProfileName;
    let onlineCount = null;
    let inconclusiveSearchPage = false;
    if (!isMyAdsProjectsUrl() || currentPageNumber() !== 1) throw new Error('Bestandsprüfung muss auf Seite 1 von „Meine Anzeigen“ / PROJECTS beginnen.');
    for (let pageGuard = 0; pageGuard < MAX_PHASE4_PAGES; pageGuard += 1) {
      const page = pageGuard + 1;
      const snapshot = await waitForMyAdsReady({
        expectedProfileName: profileName, expectedOnline: targetOnly ? null : onlineCount,
        timeoutMs: pageGuard === 0 ? 6000 : PAGE_CHANGE_TIMEOUT_MS,
        rosterScan: { expectedPage: page, priorIds: [...ids], ...(wanted ? { targetAdId: wanted } : {}), ...(targetOnly ? { targetOnly: true } : {}), ...(allowExactStatusFallback ? { allowExactStatusFallback: true } : {}) }
      });
      if (globalThis.__KR_PLATFORM_SAFETY_STOP__ || globalThis.__KR_PLATFORM_ACCESS_RESTRICTED__ ||
          !isMyAdsProjectsUrl() || currentPageNumber() !== page ||
          normalizeKey(detectedProfileName(document)) !== normalizeKey(snapshot.profileName)) {
        throw new Error('Bestandsprüfung: Konto, Seite oder Plattformstatus hat sich geändert.');
      }
      if (['roster-count-inconclusive','roster-target-unconfirmed'].includes(snapshot.readinessEvidence)) {
        return { found: false, requiresExactStatus: true, pagesScanned: pages.length + 1, evidence: snapshot.readinessEvidence };
      }
      if (snapshot.readinessEvidence === 'exact-target-unconfirmed') {
        return { found: false, targetUnconfirmed: true, pagesScanned: pages.length + 1, evidence: snapshot.readinessEvidence };
      }
      if (snapshot.readinessEvidence === 'exact-target-search-page') inconclusiveSearchPage = true;
      profileName = snapshot.profileName;
      onlineCount = snapshot.expectedOnline;
      const listings = snapshot.listings;
      for (const id of snapshot.listingIds) ids.add(id);
      pages.push({ page, fingerprint: snapshot.pageFingerprint, listingCount: listings.length });
      diagnostic('RENEWAL_MY_ADS_ROSTER_PAGE_READY', { page, listingCount: listings.length, onlineCount, scannedCount: ids.size, hasNext: snapshot.hasNext, readinessWaitMs: snapshot.readinessWaitMs ?? null, readinessChecks: snapshot.readinessChecks ?? null, mutationWakeups: snapshot.mutationWakeups ?? null, fallbackWakeups: snapshot.fallbackWakeups ?? null, observerAttached: snapshot.observerAttached === true }, 'info', correlation);
      const listing = wanted && listings.find(item => String(item.adId) === wanted);
      if (snapshot.readinessEvidence === 'exact-target-card-present' &&
          (!listing?.root || !document.documentElement?.contains(listing.root) ||
           listing.root.getAttribute?.('data-adid') !== wanted)) {
        throw new Error('Bestandsprüfung: Zielkarte ist nicht mehr eindeutig im aktuellen Dokument vorhanden.');
      }
      if (listing) return { found: true, listing, page, pagesScanned: pages.length, pages, profileName,
        ...(snapshot.readinessEvidence ? { readinessEvidence: snapshot.readinessEvidence } : {}) };
      const next = nextPageButton();
      if (!snapshot.hasNext) {
        if (inconclusiveSearchPage) throw new Error('Bestandsprüfung: vorheriger Seitennachweis war nicht vollständig.');
        if (!isDisabledControl(next) || ids.size !== onlineCount) throw new Error('Bestandsprüfung: letzter Seitennachweis ist nicht vollständig.');
        return { found: false, exhausted: true, pagesScanned: pages.length, pages, ids: [...ids], onlineCount, profileName };
      }
      if (isDisabledControl(next)) throw new Error('Bestandsprüfung: nächste Seite ist nicht mehr verfügbar.');
      next.click();
    }
    throw new Error(`Mehr als ${MAX_PHASE4_PAGES} Seiten in „Meine Anzeigen“ erkannt; Abbruch aus Sicherheitsgründen.`);
  }

  async function snapshotOwnAdRoster(correlation = {}, { expectedProfileName = '' } = {}) {
    const scan = await scanOwnAdsAcrossPages('', expectedProfileName, correlation);
    const result = { complete: true, onlineCount: scan.onlineCount, ids: scan.ids, pagesScanned: scan.pagesScanned, pages: scan.pages, profileName: scan.profileName, evidence: 'full-my-ads-pagination-scan' };
    diagnostic('RENEWAL_CHECKOUT_RECOVERY_ROSTER_SCANNED', { complete: true, onlineCount: result.onlineCount, observedIds: result.ids.length, pagesScanned: result.pagesScanned, evidence: result.evidence }, 'info', correlation);
    return result;
  }

  async function deleteOwnAdById(adId, correlation = {}, { expectedProfileName = '' } = {}) {
    const wanted = String(adId || '');
    if (!/^\d+$/.test(wanted)) throw new Error('Quell-Anzeigen-ID ist ungültig.');
    if (!isMyAdsProjectsUrl()) throw new Error('Quellanzeige kann nur aus „Meine Anzeigen“ mit tab=PROJECTS gelöscht werden.');

    if (deleteRequestActive) throw new Error('Eine Löschanforderung wird in diesem Dokument bereits verarbeitet.');
    if (deleteOpenerAttempted) throw new Error('In diesem Dokument wurde bereits eine Löschaktion versucht. Ein frischer Prüfworker ist erforderlich.');
    deleteRequestActive = true;
    try {
      const scan = await scanOwnAdsAcrossPages(wanted, expectedProfileName, correlation, false, Boolean(expectedProfileName));
      if (!scan.found) {
        diagnostic('RENEWAL_SOURCE_DELETE_ALREADY_ABSENT_CANDIDATE', { adId: wanted, pagesScanned: scan.pagesScanned }, 'info', correlation);
        return { deleted: false, actionTriggered: false, alreadyAbsentCandidate: true, adId: wanted, pagesScanned: scan.pagesScanned, ...(scan.targetUnconfirmed ? { evidence: scan.evidence } : {}) };
      }

      if (globalThis.__KR_PLATFORM_SAFETY_STOP__ || globalThis.__KR_PLATFORM_ACCESS_RESTRICTED__ || !isMyAdsProjectsUrl() ||
          currentPageNumber() !== scan.page || normalizeKey(detectedProfileName(document)) !== normalizeKey(scan.profileName)) throw new Error('Löschprüfung: Konto oder Seite hat sich geändert.');
      const listing = scan.listing;
      if (!listing.root || !document.documentElement?.contains(listing.root)) throw new Error('Quell-Anzeigenkarte ist nicht mehr im aktuellen Dokument vorhanden.');
      const cardAdId = String(listing.root?.getAttribute?.('data-adid') || '');
      if (cardAdId && cardAdId !== wanted) throw new Error('Gefundene Anzeigenkarte gehört nicht zur erwarteten Quell-Anzeigen-ID.');
      const deleteControls = exactDeleteControls(listing.root).filter(element => !isDisabledControl(element));
      const candidateEvidence = deleteControls.map(deleteControlEvidence);
      diagnostic('RENEWAL_SOURCE_DELETE_TARGET_RESOLVED', {
        adId: wanted,
        page: scan.page,
        pagesScanned: scan.pagesScanned,
        matchedCardAdId: cardAdId || null,
        cardSelector: '[data-testid="ad-card"][data-adid]',
        deleteCandidateCount: deleteControls.length,
        deleteCandidateEvidence: candidateEvidence
      }, 'info', correlation);
      if (deleteControls.length !== 1) {
        throw new Error(deleteControls.length ? 'Mehrere Löschaktionen für die Quellanzeige erkannt.' : 'Keine eindeutige Löschaktion für die Quellanzeige gefunden.');
      }

      const context = { adId: wanted, cardAdId, listingRoot: listing.root, documentRoot: document.documentElement,
        page: scan.page, profileName: scan.profileName, url: location.href };
      const confirmed = await confirmDeleteDialog(wanted, correlation, context, deleteControls[0], () => {
        diagnostic('RENEWAL_SOURCE_DELETE_CLICKED', { adId: wanted, page: scan.page, pagesScanned: scan.pagesScanned, deleteCandidateEvidence: candidateEvidence[0] || null }, 'info', correlation);
      });
      // Only the normal timeout return from confirmDeleteDialog proves that
      // this invocation never reached the final confirmation click. Exceptions
      // (including a click throwing after dispatch) remain ambiguous.
      if (!confirmed) return {
        deleted: false, actionTriggered: false, confirmed: false, adId: wanted,
        outcome: 'confirmation-not-triggered', reason: 'dialog-timeout',
        page: scan.page, pagesScanned: scan.pagesScanned
      };
      const postAction = await waitForDeletePostAction(wanted, context.listingRoot, 5000, correlation);
      diagnostic('RENEWAL_SOURCE_DELETE_LOCAL_OUTCOME', {
        adId: wanted,
        evidence: postAction.localEvidence,
        confirmed,
        feedbackType: postAction.feedback?.type || null,
        feedbackMethod: postAction.feedback?.method || null,
        page: scan.page
      }, 'info', correlation);
      return {
        deleted: true,
        actionTriggered: true,
        adId: wanted,
        page: scan.page,
        pagesScanned: scan.pagesScanned,
        confirmed,
        feedback: postAction.feedback,
        localEvidence: postAction.localEvidence
      };
    } finally { deleteRequestActive = false; }
  }

  async function findOwnAdById(adId, correlation = {}, { notFoundSeverity = 'warning', expectedAbsent = false, expectedProfileName = '', allowExactStatusFallback = false } = {}) {
    const wanted = String(adId || '');
    if (!/^\d+$/.test(wanted)) throw new Error('Anzeigen-ID ist ungültig.');
    if (!isMyAdsProjectsUrl()) throw new Error('Anzeige kann nur über „Meine Anzeigen“ mit tab=PROJECTS gesucht werden.');
    const exactStatus = expectedAbsent === true && allowExactStatusFallback === true;
    const targetOnly = Boolean(expectedProfileName) && (!expectedAbsent || exactStatus);
    const scan = await scanOwnAdsAcrossPages(wanted, expectedProfileName, correlation, exactStatus, targetOnly);
    if (scan.requiresExactStatus) return { found: false, adId: wanted, requiresExactStatus: true, pagesScanned: scan.pagesScanned, evidence: scan.evidence };
    if (scan.targetUnconfirmed) return { found: false, adId: wanted, pagesScanned: scan.pagesScanned, evidence: scan.evidence };
    if (!scan.found) {
      diagnostic('RENEWAL_MY_ADS_FALLBACK_NOT_FOUND', { adId: wanted, pagesScanned: scan.pagesScanned, expectedAbsent: Boolean(expectedAbsent) }, notFoundSeverity, correlation);
      return { found: false, adId: wanted, pagesScanned: scan.pagesScanned, evidence: 'not-in-my-ads-full-pagination-scan' };
    }
    const listing = scan.listing || {};
    const result = {
      found: true,
      adId: wanted,
      page: scan.page,
      pagesScanned: scan.pagesScanned,
      title: String(listing.title || ''),
      editUrl: String(listing.editUrl || ''),
      publicUrl: String(listing.publicUrl || ''),
      endDateDisplay: String(listing.endDateDisplay || ''),
      endDateIso: String(listing.endDateIso || ''),
      evidence: scan.readinessEvidence === 'exact-target-card-present' ? 'found-in-my-ads-exact-id' : 'found-in-my-ads-full-pagination-scan'
    };
    diagnostic('RENEWAL_MY_ADS_FALLBACK_FOUND', result, 'info', correlation);
    return result;
  }

  async function verifyOwnAdAbsentById(adId, correlation = {}, { expectedProfileName = '', allowExactStatusFallback = false } = {}) {
    const wanted = String(adId || '');
    if (!/^\d+$/.test(wanted)) throw new Error('Quell-Anzeigen-ID ist ungültig.');
    if (!isMyAdsProjectsUrl()) throw new Error('Quellanzeige kann nur über „Meine Anzeigen“ mit tab=PROJECTS verifiziert werden.');
    const found = await findOwnAdById(wanted, correlation, { notFoundSeverity: 'info', expectedAbsent: true, expectedProfileName, allowExactStatusFallback });
    if (found.requiresExactStatus) return { verified: false, adId: wanted, requiresExactStatus: true, pagesScanned: found.pagesScanned, evidence: found.evidence };
    if (found.found) {
      diagnostic('RENEWAL_SOURCE_DELETE_VERIFICATION_FAILED', { adId: wanted, foundPage: found.page, pagesScanned: found.pagesScanned }, 'warning', correlation);
      return { verified: false, adId: wanted, foundPage: found.page, pagesScanned: found.pagesScanned, evidence: 'source-still-present' };
    }
    const evidence = 'not-in-my-ads-full-pagination-scan';
    diagnostic('RENEWAL_SOURCE_DELETE_VERIFIED', { adId: wanted, evidence, pagesScanned: found.pagesScanned }, 'info', correlation);
    return { verified: true, adId: wanted, evidence, pagesScanned: found.pagesScanned };
  }

    return Object.freeze({
      snapshotOwnAdRoster, deleteOwnAdById, findOwnAdById, verifyOwnAdAbsentById
    });
  }

  const API = Object.freeze({ create });
  KRDeps.register('KRInventoryDeleteOperations', API);
  if (typeof module !== 'undefined' && module?.exports) module.exports = API;
})();
