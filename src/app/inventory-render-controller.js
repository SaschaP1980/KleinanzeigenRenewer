(() => {
  'use strict';

  // UI-only lifecycle. All authority comes from the existing persisted capture
  // result and the currently ready, profile-scoped inventory records.
  function createTrashCaptureReveal({ inventoryList, unassignedProfileId, getContext, switchToInventory, capture, schedule = setTimeout }) {
    let target = null;
    let generation = 0;
    function clearHighlight() {
      for (const card of inventoryList.querySelectorAll('.trash-capture-highlight')) card.classList.remove('trash-capture-highlight');
    }
    function cancel() {
      generation += 1;
      target = null;
      clearHighlight();
    }
    function matches(record, candidate) {
      return Boolean(candidate && String(record?.inventoryId || '') === candidate.inventoryId &&
        String(record?.adId || '') === candidate.adId && String(record?.profileId || '') === candidate.profileId);
    }
    function getTarget() {
      const context = getContext();
      return target && String(context.profileId || '') === target.profileId &&
        context.records.filter(record => matches(record, target)).length === 1 ? target : null;
    }
    function advance() {
      const candidate = target;
      if (!candidate) return;
      const context = getContext();
      if (String(context.profileId || '') !== candidate.profileId) { cancel(); return; }
      if (context.load.profileId !== candidate.profileId || context.load.phase === 'loading') return;
      if (context.load.phase !== 'ready' || !getTarget()) { cancel(); return; }
      if (candidate.phase === 'waiting') {
        if (context.view !== 'trash') { cancel(); return; }
        candidate.phase = 'visible';
        switchToInventory();
        return;
      }
      if (context.view !== 'inventory' || context.dialogOpen) return;
      const cards = Array.from(inventoryList.querySelectorAll('[data-inventory-id][data-ad-id]')).filter(card =>
        card.dataset.inventoryId === candidate.inventoryId && card.dataset.adId === candidate.adId);
      if (cards.length !== 1) return;
      const card = cards[0];
      if (candidate.phase === 'visible') {
        candidate.phase = 'revealed';
        candidate.highlight = true;
        card.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        schedule(() => {
          if (target !== candidate) return;
          candidate.highlight = false;
          clearHighlight();
        }, 1600);
      }
      if (candidate.highlight) card.classList.add('trash-capture-highlight');
    }
    async function captureAndReveal(args) {
      cancel();
      const requestGeneration = generation;
      const before = getContext();
      const profileId = String(before.profileId || '');
      const result = await capture(args);
      const after = getContext();
      if (before.view !== 'trash' || requestGeneration !== generation || after.view !== 'trash' ||
          !profileId || profileId === unassignedProfileId || String(after.profileId || '') !== profileId ||
          result?.ok !== true) return result;
      const inventoryId = String(result.saved?.inventoryId || '');
      const adId = String(result.saved?.adId || '');
      if (!inventoryId || !/^\d+$/.test(adId) || adId !== String(args?.adId || '') ||
          String(result.saved?.profileId || '') !== profileId) return result;
      target = { inventoryId, adId, profileId, phase: 'waiting', highlight: false };
      try { advance(); } catch { cancel(); }
      return result;
    }
    return Object.freeze({ cancel, advance, getTarget, capture: captureAndReveal });
  }
  const API = Object.freeze({
    createTrashCaptureReveal,
    create(options = {}) {
      const RecordCardView = options.RecordCardView || globalThis.KRDeps?.optional?.('KRRecordCardView') || (typeof require === 'function' ? require('./record-card-view.js') : null);
      const InventoryCardRenderer = options.InventoryCardRenderer || globalThis.KRDeps?.optional?.('KRInventoryCardRenderer') || (typeof require === 'function' ? require('./inventory-card-renderer.js') : null);
      const TrashCardRenderer = options.TrashCardRenderer || globalThis.KRDeps?.optional?.('KRTrashCardRenderer') || (typeof require === 'function' ? require('./trash-card-renderer.js') : null);
      if (!RecordCardView?.create || !InventoryCardRenderer?.create || !TrashCardRenderer?.create) throw new Error('record/inventory/trash renderer modules must load before inventory rendering');
      const recordCardView = RecordCardView.create(options);
      // The card owns its local busy state; the shared renderer owns the live lock/account overlay.
      // Weak keys plus the actual attached controls avoid retaining old cards after a render.
      const insertionControls = new WeakMap();
      let insertionControlSignature = null;
      function trackInsertionControl(button, descriptor) {
        insertionControls.set(button, descriptor);
        button.dataset.insertionControl = 'true';
      }
      const inventoryRenderer = InventoryCardRenderer.create({ ...options, recordCardView, trackInsertionControl });
      const trashRenderer = TrashCardRenderer.create({ ...options, recordCardView, trackInsertionControl });
      function updateContext(context = {}) {
        inventoryRenderer.updateContext(context);
        trashRenderer.updateContext(context);
        if (!context.syncInsertionControls) return;
        const gate = options.accountGateModel();
        const concrete = Boolean(options.selectedConcreteProfile());
        const profileId = String(context.selectedProfileId || '');
        const locked = options.insertionLockActive(), lockTitle = options.insertionLockUiText();
        const signature = JSON.stringify([gate.allowed, gate.tooltip, concrete, profileId, locked, lockTitle]);
        if (signature === insertionControlSignature) return;
        insertionControlSignature = signature;
        for (const list of [options.elements.inventoryList, options.elements.trashList]) {
          for (const button of list.querySelectorAll('[data-insertion-control]')) {
            const model = insertionControls.get(button);
            if (!model) continue;
            const matches = concrete && model.profileId === profileId;
            const blocked = !model.ready || !gate.allowed || !matches || locked;
            if (button.dataset.originalDisabled !== undefined) button.dataset.originalDisabled = String(blocked);
            button.disabled = blocked || button.dataset.insertionBusy === 'true' || button.classList.contains('is-busy');
            button.title = !gate.allowed ? gate.tooltip : !matches ? model.mismatchTitle : locked ? lockTitle : model.unlockedTitle;
          }
        }
      }
      return Object.freeze({
        updateContext,
        appendDerivedListingDateBadge: (...args) => inventoryRenderer.appendDerivedListingDateBadge(...args),
        cardTargetIsInteractive: (...args) => recordCardView.cardTargetIsInteractive(...args),
        renderCompactInventoryRow: (...args) => inventoryRenderer.renderCompactInventoryRow(...args),
        renderCompactTrashRow: (...args) => trashRenderer.renderCompactTrashRow(...args),
        renderInventories: (...args) => inventoryRenderer.renderInventories(...args),
        renderTrash: (...args) => trashRenderer.renderTrash(...args),
        buildFullImageStrip: (...args) => recordCardView.buildFullImageStrip(...args),
        makeInventoryExportActionButton: (...args) => inventoryRenderer.makeInventoryExportActionButton(...args),
        makeCompactInventoryExportButton: (...args) => inventoryRenderer.makeCompactInventoryExportButton(...args)
      });
    }
  });
  globalThis.KRDeps?.register?.('KRInventoryRenderController', API);
  if (typeof module !== 'undefined' && module?.exports) module.exports = API;
})();
