(function (root, factory) {
  const deps = root?.KRDeps;
  if (deps?.has?.('KRMyAdsReadiness')) {
    const existing = deps.require('KRMyAdsReadiness');
    if (typeof module === 'object' && module.exports) module.exports = existing;
    return;
  }
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root?.KRDeps?.register?.('KRMyAdsReadiness', api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FRESH_SOURCE_MAX_ATTEMPTS = 2;
  const DEFAULT_TIMEOUT_MS = 12000;
  const ZERO_STABILITY_MS = 1200;
  const SAFETY_RECHECK_MS = 1000;

  function normalizeText(value) {
    return String(value ?? '').replace(/\s+/g, ' ').trim();
  }

  function normalizeProfileName(value) {
    return normalizeText(value).toLocaleLowerCase('de-DE');
  }

  function optionalNonNegativeInteger(value) {
    if (value === null || value === undefined || value === '') return null;
    const number = Number(value);
    return Number.isInteger(number) && number >= 0 ? number : null;
  }

  function evaluateMyAdsReadiness(status, { expectedProfileName = '', expectedOnline = null, rosterScan = null } = {}) {
    if (!status || status.isMyAdsPage !== true || status.isProjectsTab !== true) {
      return { state: 'invalid', reasonCode: 'not-projects', reason: '„Meine Anzeigen“ konnte nicht eindeutig im Tab PROJECTS geöffnet werden.' };
    }

    const page = optionalNonNegativeInteger(status.currentPage);
    const expectedPage = rosterScan ? rosterScan.expectedPage : 1;
    if (!Number.isInteger(expectedPage) || expectedPage < 1) return { state: 'invalid', reasonCode: 'invalid-expected-page', reason: 'Ungültige erwartete Bestandsseite.' };
    const transitionPending = Boolean(rosterScan && expectedPage > 1 && page === expectedPage - 1);
    if (page !== expectedPage && !transitionPending) {
      return { state: 'invalid', reasonCode: 'wrong-page', reason: `Der frische „Meine Anzeigen“-Tab muss auf Seite 1 stehen${page ? ` (erkannt: Seite ${page})` : ''}.` };
    }

    const expectedProfile = normalizeProfileName(expectedProfileName);
    const actualProfileRaw = normalizeText(status.profileName);
    const actualProfile = normalizeProfileName(actualProfileRaw);
    if (!actualProfile) {
      return { state: 'waiting', reasonCode: 'profile-pending', reason: 'Das angemeldete Kleinanzeigen-Konto ist noch nicht im Seiteninhalt verfügbar.' };
    }
    if (expectedProfile && actualProfile !== expectedProfile) {
      return { state: 'invalid', reasonCode: 'wrong-profile', reason: `Das angemeldete Kleinanzeigen-Konto „${actualProfileRaw}“ stimmt nicht mit dem ausgewählten Inventarprofil „${normalizeText(expectedProfileName)}“ überein.` };
    }

    if (transitionPending) return { state: 'waiting', reasonCode: 'page-transition-pending', reason: 'Die nächste Bestandsseite wird noch geladen.' };

    // A positive exact-ID observation does not require the account-wide
    // counter to have converged. The content owner attests the exact live card;
    // all identity, page-transition and roster-ID guards still apply below.
    const exactTarget = Boolean(rosterScan && /^\d+$/.test(String(rosterScan.targetAdId || '')) &&
      status.exactTargetCard === true && Array.isArray(status.listingIds) &&
      status.listingIds.includes(rosterScan.targetAdId));
    // Bound target searches are not complete-roster certifications. The header
    // remains diagnostic data only in this mode, even when missing or stale.
    const targetOnly = rosterScan?.targetOnly === true;
    if (targetOnly && (!expectedProfile || !/^\d+$/.test(String(rosterScan.targetAdId || '')))) {
      return { state: 'invalid', reasonCode: 'invalid-target-search', reason: 'Zielsuche benötigt eine eindeutige Anzeigen-ID und ein gebundenes Konto.' };
    }
    const online = optionalNonNegativeInteger(status.expectedOnline);
    if (!targetOnly) {
      if (!exactTarget && online === null) {
        return { state: 'waiting', reasonCode: 'online-count-pending', reason: 'Die Anzahl „Anzeigen online“ ist noch nicht im Seiteninhalt verfügbar.' };
      }

      const wantedOnline = optionalNonNegativeInteger(expectedOnline);
      if (expectedOnline !== null && expectedOnline !== undefined && wantedOnline === null) {
        return { state: 'invalid', reasonCode: 'invalid-expected-online', reason: 'Der erwartete Online-Bestand ist ungültig.' };
      }
      if (!exactTarget && wantedOnline !== null && online !== wantedOnline) {
        return { state: 'waiting', reasonCode: 'online-count-mismatch', reason: `Der Online-Bestand ist noch nicht stabil (${online} statt ${wantedOnline}).` };
      }
    }

    const listingCount = optionalNonNegativeInteger(status.listingCount);
    if (listingCount === null) {
      return { state: 'waiting', reasonCode: 'listing-count-pending', reason: 'Die Anzeigenkarten sind noch nicht vollständig auswertbar.' };
    }
    if (!targetOnly) {
      if (!exactTarget && online > 0 && listingCount === 0) {
        return { state: 'waiting', reasonCode: 'listings-pending', reason: 'Der Online-Zähler ist vorhanden, die Anzeigenkarten sind aber noch nicht geladen.' };
      }
      if (!exactTarget && listingCount > online) {
        return { state: 'waiting', reasonCode: 'listing-count-ahead', reason: `Die Anzeigenkarten und der Online-Zähler sind noch nicht konsistent (${listingCount} Karten bei ${online} online).` };
      }
      if (!exactTarget && online === 0 && listingCount !== 0) {
        return { state: 'waiting', reasonCode: 'zero-not-empty', reason: 'Der Online-Zähler zeigt 0, während noch Anzeigenkarten sichtbar sind.' };
      }
    }

    const hasNext = status.hasNext === true;
    if (rosterScan) {
      const prior = rosterScan.priorIds;
      const ids = status.listingIds;
      const waiting = (reasonCode, reason) => ({ state: 'waiting', reasonCode, reason });
      if (!Array.isArray(prior) || new Set(prior).size !== prior.length || prior.some(id => typeof id !== 'string' || !/^\d+$/.test(id))) {
        return { state: 'invalid', reasonCode: 'invalid-prior-roster', reason: 'Ungültiger bisheriger Bestandsnachweis.' };
      }
      const priorSet = new Set(prior);
      if (!Array.isArray(ids) || ids.length !== listingCount || ids.some(id => typeof id !== 'string' || !/^\d+$/.test(id)) ||
          new Set(ids).size !== ids.length || status.duplicateExplicitIds === true || ids.some(id => priorSet.has(id))) {
        return waiting('roster-ids-inconsistent', 'Anzeigen-IDs sind noch nicht eindeutig oder stammen von einer bereits geprüften Seite.');
      }
      if (exactTarget) {
        return { state: 'ready', reasonCode: null, reason: null, page: expectedPage,
          profileName: actualProfileRaw, onlineCount: online, listingCount, hasNext,
          evidence: 'exact-target-card-present' };
      }
      if (targetOnly) {
        const ready = evidence => ({ state: 'ready', reasonCode: null, reason: null,
          page: expectedPage, profileName: actualProfileRaw, onlineCount: online, listingCount, hasNext, evidence });
        // Not seeing a source card cannot prove deletion, regardless of the header.
        // An independent exact deleted-status observation is required instead.
        if (rosterScan.allowExactStatusFallback === true) return ready('roster-target-unconfirmed');
        if (ids.includes(rosterScan.targetAdId)) {
          return waiting('exact-target-card-pending', 'Die Zielkarte ist noch nicht eindeutig im aktuellen Dokument nachgewiesen.');
        }
        if (typeof status.hasNext !== 'boolean') return waiting('target-navigation-pending', 'Die Seitennavigation ist noch nicht eindeutig.');
        if (hasNext && ids.length > 0) return ready('exact-target-search-page');
        return waiting(ids.length ? 'exact-target-pending' : 'listings-pending', 'Die gesuchte Anzeige ist noch nicht eindeutig nachgewiesen.');
      }
      const accumulated = prior.length + ids.length;
      const total = optionalNonNegativeInteger(status.totalAccountAds);
      if (total !== null && online > total) return waiting('roster-count-contradiction', 'Der Online-Zähler widerspricht dem Gesamtbestand.');
      if (typeof status.hasNext !== 'boolean' || (expectedPage > 1 && !ids.length) ||
          accumulated > online || (hasNext ? accumulated >= online || !ids.length : accumulated !== online)) {
        return waiting('roster-coverage-inconsistent', 'Anzeigenzahl und Seitennavigation ergeben noch keinen vollständigen Bestandsnachweis.');
      }
    } else if (!hasNext && listingCount !== online) {
      return { state: 'waiting', reasonCode: 'single-page-incomplete', reason: `Der Einseiten-Bestand ist noch nicht vollständig (${listingCount} von ${online} Anzeigenkarten).` };
    }

    return {
      state: 'ready',
      reasonCode: null,
      reason: null,
      page: expectedPage,
      profileName: actualProfileRaw,
      onlineCount: online,
      listingCount,
      hasNext
    };
  }

  return Object.freeze({
    FRESH_SOURCE_MAX_ATTEMPTS,
    DEFAULT_TIMEOUT_MS,
    ZERO_STABILITY_MS,
    SAFETY_RECHECK_MS,
    normalizeProfileName,
    evaluateMyAdsReadiness
  });
});
