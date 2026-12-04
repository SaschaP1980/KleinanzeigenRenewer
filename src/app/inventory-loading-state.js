// KAR-188: profile-bound, per-view read status; no data storage or remote mutation.
(() => {
  'use strict';
  const KINDS = Object.freeze(['inventory', 'trash']);
  const normalize = value => String(value || '__no_profile_selected__');
  const API = Object.freeze({
    create({ onChange = () => {} } = {}) {
      if (typeof onChange !== 'function') throw new TypeError('onChange must be callable');
      let generation = 0;
      let profileId = normalize(null);
      const views = {
        inventory: { phase: 'loading', lastVerifiedCount: null },
        trash: { phase: 'loading', lastVerifiedCount: null }
      };
      function snapshot(kind) {
        if (!KINDS.includes(kind)) throw new Error('Unknown inventory view');
        return Object.freeze({ ...views[kind], profileId, generation });
      }
      function begin(nextProfileId, requestedKinds = KINDS) {
        const next = normalize(nextProfileId);
        const sameProfile = next === profileId;
        if (!Array.isArray(requestedKinds) || requestedKinds.some(kind => !KINDS.includes(kind))) throw new TypeError('Unknown refresh domain');
        // A superseded loading view still needs a verified result in the new generation.
        const kinds = KINDS.filter(kind => !sameProfile || requestedKinds.includes(kind) || views[kind].phase === 'loading');
        profileId = next;
        generation++;
        for (const kind of kinds) {
          views[kind] = {
            phase: 'loading',
            lastVerifiedCount: sameProfile ? views[kind].lastVerifiedCount : null
          };
        }
        for (const kind of kinds) onChange(kind, snapshot(kind));
        return Object.freeze({ generation, profileId, kinds: Object.freeze(kinds) });
      }
      function isCurrent(ticket) {
        return Boolean(ticket && ticket.generation === generation && ticket.profileId === profileId);
      }
      function settle(ticket, kind, { records, error } = {}) {
        if (!KINDS.includes(kind)) throw new Error('Unknown inventory view');
        if (!isCurrent(ticket) || !ticket.kinds?.includes(kind)) return false;
        if (error) {
          views[kind] = { phase: 'error', lastVerifiedCount: views[kind].lastVerifiedCount };
        } else if (Array.isArray(records)) {
          views[kind] = { phase: 'ready', lastVerifiedCount: records.length };
        } else {
          throw new TypeError('Inventory read must return a verified array');
        }
        onChange(kind, snapshot(kind));
        return true;
      }
      return Object.freeze({ begin, isCurrent, settle, snapshot });
    }
  });
  globalThis.KRDeps?.register?.('KRInventoryLoadingState', API);
  if (typeof module !== 'undefined' && module?.exports) module.exports = API;
})();
