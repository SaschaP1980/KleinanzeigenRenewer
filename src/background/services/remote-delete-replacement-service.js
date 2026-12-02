(() => {
  'use strict';
  const legacyOutcomeBlocked = row => ['source-delete-outcome-unverified', 'source-delete-status-unverified', 'publish-intent-blocked'].includes(String(row?.stage || '')) || String(row?.status || '') === 'publish-blocked';
  // Accept only the explicit same-request pre-confirmation result. Missing
  // responses, legacy text errors and contradictory flags are not evidence.
  const confirmationNotTriggered = (reply, sourceAdId) =>
    reply?.outcome === 'confirmation-not-triggered' && reply.reason === 'dialog-timeout'
    && reply.adId === String(sourceAdId) && reply.deleted === false
    && reply.actionTriggered === false && reply.confirmed === false
    && !reply.alreadyAbsentCandidate;
  // R2 observation only. A conservative, non-executing subset parser; a positive
  // candidate is NEVER a deletion receipt and cannot authorize local promotion.
  function inspectRenewalShadowHtml(html, wanted) {
    const unknown = reason => ({ status: 'unknown', reason });
    if (typeof html !== 'string' || !/^\d+$/.test(wanted) || html.length > 4 * 1024 * 1024) return unknown('invalid-document');
    const tag = /<!--[\s\S]*?-->|<![^>]*>|<\/?[A-Za-z][\w:-]*(?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>`=]+))?)*\s*\/?>/g;
    const attrs = text => {
      const out = new Map(), head = /^<\/?[\w:-]+/.exec(text);
      if (!head) return out;
      const attr = /\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`=]+)))?/g;
      for (const m of text.slice(head[0].length).matchAll(attr)) {
        const key = m[1].toLowerCase(); if (out.has(key)) return null;
        out.set(key, m[2] ?? m[3] ?? m[4] ?? '');
      }
      return out;
    };
    const bodyIds = [], canonicals = [], detail = [], titles = [], scripts = [], contexts = [], ogUrls = [];
    let bodyEnds = 0, htmlEnds = 0;
    let conflict = false, detailIdConflict = false, astro = false, restricted = false, inert = 0;
    const headingText = s => s.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').replace(/\s+/g,' ').trim().toLowerCase();
    const isRestriction = s => headingText(s).includes('ip-bereich vorübergehend gesperrt') || headingText(s).includes('ip-bereich vor&uuml;bergehend gesperrt');
    for (let m; (m = tag.exec(html));) {
      const t = m[0], match = /^<(\/?)([\w:-]+)/.exec(t);
      if (!match) continue;
      const closing = Boolean(match[1]), name = match[2].toLowerCase();
      if (name === 'template' || name === 'noscript') { inert += closing ? -1 : 1; if (inert < 0) return unknown('invalid-document'); continue; }
      if (closing) {
        if (!inert && name === 'body') bodyEnds++;
        if (!inert && name === 'html') htmlEnds++;
        continue;
      }
      const a = attrs(t); if (!a) return unknown('duplicate-attribute');
      const id = a.get('id'), cls = (a.get('class') || '').split(/\s+/);
      if (['script','style','textarea','title','xmp','iframe','noembed','noframes'].includes(name)) {
        const end = new RegExp('</'+name+'\\s*>','gi'); end.lastIndex = tag.lastIndex;
        const close = end.exec(html); if (!close) return unknown('unterminated-raw-text');
        const raw = html.slice(tag.lastIndex, close.index); tag.lastIndex = end.lastIndex;
        if (inert) continue;
        if (name === 'title' && isRestriction(raw)) restricted = true;
        if (name === 'script') {
          if (id === 'ai-mode-page-context') contexts.push({type:a.get('type'),raw});
          if (raw.includes('ViewAdView') && !a.has('src') && ['', 'text/javascript','application/javascript','module'].includes((a.get('type') || '').trim().toLowerCase())) scripts.push(raw);
        }
        continue;
      }
      if (name === 'plaintext') return unknown('unsupported-document');
      if (inert) continue;
      if (['h1','h2'].includes(name) || a.get('role') === 'heading') {
        const end = new RegExp('</'+name+'\\s*>','i').exec(html.slice(tag.lastIndex));
        if (end && isRestriction(html.slice(tag.lastIndex, tag.lastIndex+end.index))) restricted = true;
      }
      if (name === 'body') bodyIds.push(id);
      if (name === 'astro-island') astro = true;
      if (name === 'link' && (a.get('rel') || '').toLowerCase() === 'canonical') canonicals.push(a.get('href'));
      if (name === 'meta' && (a.get('property') || '').toLowerCase() === 'og:url') ogUrls.push(a.get('content'));
      if (id === 'viewad-title') titles.push({name,hidden:a.has('hidden')||a.get('aria-hidden')==='true'||cls.includes('is-hidden')||cls.includes('hidden')||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.get('style')||'')});
      if (id === 'viewad-ad-id-box') {
        const end = /<\/div\s*>/i.exec(html.slice(tag.lastIndex));
        const raw = end ? html.slice(tag.lastIndex,tag.lastIndex+end.index) : '';
        const observedId = /^\s*<ul\b[^>]*>\s*<li\b[^>]*>\s*Anzeigen-ID\s*<\/li>\s*<li\b[^>]*>\s*(\d+)\s*<\/li>\s*<\/ul>\s*$/i.exec(raw)?.[1];
        if (observedId && observedId!==wanted) detailIdConflict=true;
        detail.push(name==='div' && !a.has('hidden') && a.get('aria-hidden')!=='true' && !cls.includes('is-hidden') && !cls.includes('hidden') && !/display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.get('style')||'') && observedId===wanted);
      }
      if (['pvap-mngad-edit','pvap-mngad-deactivate'].includes(id) || (name==='a' && /(?:^|\/)p-anzeige-bearbeiten\.html(?:\?|$)/i.test(a.get('href')||'')) || cls.includes('pvap-reserved-title') || cls.includes('pvap-reserved-image-veil')) conflict = true;
    }
    if (restricted) return unknown('platform-restricted');
    if (inert || bodyIds.length!==1 || bodyIds[0]!=='vap' || astro) return unknown('unsupported-variant');
    if (canonicals.length!==1 || detail.length!==1 || !detail[0] || titles.length!==1 || titles[0].name!=='h1' || titles[0].hidden || conflict) return {...unknown('identity-or-markup-conflict'),primaryConflict:detailIdConflict||conflict};
    try { const u=new URL(canonicals[0]); if (u.protocol!=='https:' || !/^(?:www\.)?kleinanzeigen\.de$/.test(u.hostname) || u.username || u.password || u.port || u.search || u.hash || /^\/s-anzeige\/[^/]+\/(\d+)-\d+-\d+\/?$/.exec(u.pathname)?.[1]!==wanted) return unknown('canonical-mismatch'); } catch { return unknown('canonical-mismatch'); }
    if (ogUrls.some(url=>url && url!==canonicals[0])) return {...unknown('identity-or-markup-conflict'),primaryConflict:true};
    if (contexts.length>1) return unknown('context-mismatch');
    if (contexts.length===1) { try { const c=JSON.parse(contexts[0].raw); if(contexts[0].type!=='application/json'||c.v!==1||c.pageType!=='vip'||String(c.ad?.id)!==wanted) return unknown('context-mismatch'); } catch {return unknown('context-mismatch');} }
    if (scripts.length!==1 || scripts[0].length>256*1024) return unknown('init-missing-or-ambiguous');
    const script=scripts[0], marker='Belen.Search.ViewAdView.init';
    const pos=script.indexOf(marker);
    if (pos<0 || script.indexOf(marker,pos+marker.length)>=0 || /[\w$.]/.test(script[pos-1]||'')) return unknown('init-missing-or-ambiguous');
    // Lex the prefix to ensure the marker is not inside a string/comment. The
    // restricted grammar intentionally rejects regex/template syntax rather than
    // approximating executable JavaScript semantics.
    const lex=/\s+|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])*'|[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|[{}\[\](),.:?;!<>=+*%&|~^\-]/gy;
    let cursor=0;
    function next() {
      while (cursor<script.length) {
        lex.lastIndex=cursor; const token=lex.exec(script); if(!token) throw Error('unsupported-syntax');
        const start=cursor;cursor=lex.lastIndex;
        if (!/^(?:\s|\/\/|\/\*)/.test(token[0])) return {value:token[0],start};
      }
      throw Error('unexpected-end');
    }
    try {
      let tok, priorToken;
      do { priorToken=tok;tok=next(); } while(tok.start<pos);
      if(tok.start!==pos||tok.value!=='Belen')return unknown('init-not-code');
      const expect=v=>{if(next().value!==v)throw Error('unexpected-token');};
      for(const v of ['.','Search','.','ViewAdView','.','init','(','{'])expect(v);
      const required=new Set(['adId','showDeletedVeil','showPausedVeil','adExpired']), seen=new Map();
      // Strict object-property grammar: static keys only; unrelated values may
      // be primitive literals, literal objects/arrays or a boolean ternary.
      let look=next().value;
      function advance(){const v=look;look=next().value;return v;}
      function key(){const v=advance();if(/^[A-Za-z_$][\w$]*$/.test(v))return v;if(/^(['"])[A-Za-z_$][\w$]*\1$/.test(v))return v.slice(1,-1);throw Error('nonliteral-key');}
      function need(v){if(look!==v)throw Error('unexpected-token');advance();}
      function value(depth=0){if(depth>16)throw Error('depth-limit');const v=advance();if(v==='{'){object(depth+1,false);return null;}if(v==='['){while(look!==']'){value(depth+1);if(look===']')break;need(',');}need(']');return null;}if(!/^(?:true|false|null|\d+(?:\.\d+)?|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')$/.test(v))throw Error('nonliteral-value');if(look==='?'){if(v!=='true'&&v!=='false')throw Error('nonliteral-condition');advance();value(depth+1);need(':');value(depth+1);return null;}return v;}
      function object(depth,top){const keys=new Set();while(look!=='}'){const k=key();if(k==='__proto__'||keys.has(k))throw Error('duplicate-or-unsafe-key');keys.add(k);need(':');const v=value(depth);if(top&&(required.has(k)||k==='isPVAP'))seen.set(k,v);if(look==='}')break;need(',');}need('}');}
      object(0,true);if(look!==')')return unknown('init-argument-mismatch');
      if([...required].some(k=>!seen.has(k))||!/^(['"])\d+\1$/.test(seen.get('adId')||'')||!['true','false'].includes(seen.get('showDeletedVeil'))||!['true','false'].includes(seen.get('showPausedVeil'))||!['true','false'].includes(seen.get('adExpired')))return unknown('nonliteral-required-field');
      if(seen.get('adId').slice(1,-1)!==wanted)return unknown('config-id-mismatch');
      const flags={showDeletedVeil:seen.get('showDeletedVeil')==='true',showPausedVeil:seen.get('showPausedVeil')==='true',adExpired:seen.get('adExpired')==='true'};
      const primaryMarkup = ogUrls.length===1 && ogUrls[0]===canonicals[0] && bodyEnds===1 && htmlEnds===1 &&
        seen.get('isPVAP')==='false' && (!priorToken || [';','{'].includes(priorToken.value)) && /^\s*;/.test(script.slice(cursor));
      return {...(flags.showDeletedVeil&&!flags.showPausedVeil&&!flags.adExpired?{status:'deleted-candidate',reason:null}:unknown('not-explicitly-deleted')),flags,primaryMarkup};
    } catch {return unknown('unsupported-init-syntax');}
  }

  // A single bounded public GET, without cookies, redirects or retry. A result
  // is intentionally not shaped like the authoritative verification receipt.
  async function measureRenewalShadowGet(wanted, fetchPort, timeoutMs = 3000) {
    const started = performance.now();
    const result = { requestStartedMs:Date.now(), ageHeaderValid:false, status:'unknown', reason:'not-started', httpStatus:null, exactUrl:false, decodedBytes:0, headersMs:null, bodyEndMs:null, parserMs:null, ageSeconds:null, serverDateMs:null };
    const elapsed = () => Math.round((performance.now()-started)*10)/10;
    if (!/^\d+$/.test(wanted) || typeof fetchPort !== 'function') return {...result,reason:'invalid-input',totalMs:elapsed()};
    const url = 'https://www.kleinanzeigen.de/s-anzeige/'+wanted;
    const abort = new AbortController();
    const timer = setTimeout(()=>abort.abort(),timeoutMs);
    let reader, drained=false;
    try {
      const response = await fetchPort(url,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:abort.signal});
      result.headersMs=elapsed();result.httpStatus=response.status;result.exactUrl=response.url===url&&!response.redirected;
      const age=response.headers.get('age'), date=response.headers.get('date');
      result.ageHeaderValid=age===null||/^\d{1,9}$/.test(age);
      if(age!==null&&result.ageHeaderValid)result.ageSeconds=Number(age);
      if(date&&Number.isFinite(Date.parse(date)))result.serverDateMs=Date.parse(date);
      if(response.status===403||response.status===429){result.reason='http-blocked';return result;}
      if(response.status!==200||!result.exactUrl||!/^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type')||'')||!response.body){result.reason='http-or-document-mismatch';return result;}
      reader=response.body.getReader();const chunks=[];
      while(true){const {done,value}=await reader.read();if(done){drained=true;break;}result.decodedBytes+=value.byteLength;if(result.decodedBytes>4*1024*1024){result.reason='body-size-limit';return result;}chunks.push(value);}
      result.bodyEndMs=elapsed();const bytes=new Uint8Array(result.decodedBytes);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
      const html=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
      const parserStart=performance.now();Object.assign(result,inspectRenewalShadowHtml(html,wanted));result.parserMs=Math.round((performance.now()-parserStart)*10)/10;
      return result;
    }catch{result.reason=abort.signal.aborted?'timeout':'fetch-or-decode-failed';return result;}
    finally{clearTimeout(timer);if(!drained)abort.abort();if(reader&&!drained)void reader.cancel().catch(()=>{});result.totalMs=elapsed();}
  }

  const API = Object.freeze({
    create(options = {}) {
      const {
        readRenewalSessions, writeRenewalSessions, getBulkRunState, moveInventoryToTrash,
        readFillSessions, writeFillSessions, logDiagnostic, sessionCorrelationContext, broadcastInventoryChanged,
        openDatabase, isTrashRecord, normalizeRenewalMode, trashRecordFrom, getTrashRetentionConfiguration, persistRenewalSession,
        closeRegistryTab, createManagedWorkerTab, correlationContext, waitForTabComplete, ensureContentConnection,
        sendTabRequestWithBootstrap, normalizeProfileName, closeManagedWorkerTab, renewalMaxPhaseAttempts,
        isPhase4DeleteTransportInterruption, assertMassRenewalManualActionAllowed, getInventory, normalBrowserWindowId,
        renewalPhaseAttemptAvailable, renewalAttemptState, delay, renewalPhaseRetryDelayMs, resetRenewalPhaseAttempts, logRenewalPhaseAttemptStarted,
        logRenewalPhaseAttemptFailed, isNonRetryableRenewalSafetyError, renewalAttemptDetails, setAppNotice,
        markMassRenewalItemSucceeded, captureEmergencyResetGeneration, assertEmergencyResetGeneration, assertPlatformAccessAllowed, reloadAutomationTab, updateAutomationTab, directPublicUrlForAdId, waitForRenewalPublicAdComplete
      } = options;
      const TRASH_RETENTION_MS = Number(options.TRASH_RETENTION_MS);
      const INVENTORY_STORE = String(options.INVENTORY_STORE || 'inventories');
      const IMAGE_STORE = String(options.IMAGE_STORE || 'images');
      const RENEWAL_MODE_FAST = String(options.RENEWAL_MODE_FAST || 'fast');
      const MY_ADS_PROJECTS_URL = String(options.MY_ADS_PROJECTS_URL || 'https://www.kleinanzeigen.de/m-meine-anzeigen.html?tab=PROJECTS');
      const TAB_LOAD_TIMEOUT_PHASE4_MS = Number(options.TAB_LOAD_TIMEOUT_PHASE4_MS || 60000);
      const tabRegistry = options.tabRegistry;
      const TabRegistry = options.TabRegistry;
      const chrome = options.chromeApi || globalThis.chrome;
      const IDBKeyRange = options.IDBKeyRangeCtor || globalThis.IDBKeyRange;
      const captureResetGeneration = typeof captureEmergencyResetGeneration === 'function' ? captureEmergencyResetGeneration : (() => 0);
      const assertResetGeneration = typeof assertEmergencyResetGeneration === 'function' ? assertEmergencyResetGeneration : (() => true);
      const replacementInFlight = new Set();
      const primaryHttpReceipts = new WeakMap();

const localRenewalActions = options.localRenewalActions || new Set();

// Local-only cancellation: preserve the exact candidate before releasing the
// source's reconciliation protection. A persisted intent makes recovery safe.
async function abandonFailedRenewalLocal(message) {
  const renewalId = String(message?.renewalId || '');
  const deny = () => { throw new Error('Der fehlgeschlagene Austausch kann nicht eindeutig lokal verworfen werden. Bitte Inventar aktualisieren.'); };
  if (!renewalId || message.confirmed !== true || localRenewalActions.has(renewalId)) deny();
  localRenewalActions.add(renewalId);
  try {
    await assertMassRenewalManualActionAllowed({});
    const active = await getBulkRunState();
    if (active?.status === 'running' || active?.retryAdId) deny();
    const sessions = await readRenewalSessions();
    const session = sessions[renewalId];
    if (!session || session.renewalId !== renewalId || session.status !== 'verification-failed' ||
        !['fast-presence-failed','phase2-failed','phase3-failed'].includes(session.stage) ||
        session.stage !== message.expectedStage ||
        !Number.isFinite(Date.parse(session.newIdConfirmedAt || '')) ||
        legacyOutcomeBlocked(session) || session.remoteVerificationRequired || session.remoteVerification ||
        session.emergencyResetAt || session.platformSafetyStopAt || session.workerTabId || session.metadataTabId ||
        session.phaseAttempts?.['4'] || session.phase4AttemptsExhaustedAt || session.autoReplacementFailedAt ||
        Object.entries(session).some(([key,value]) => key.startsWith('sourceDelete') && Boolean(value)) ||
        (session.massBatchId && session.massBatchTerminal !== true)) deny();
    const sourceId = String(session.sourceInventoryId || '');
    const sourceAdId = String(session.sourceAdId || '');
    const candidateId = String(session.skeletonInventoryId || '');
    const newAdId = String(session.newAdId || '');
    const profileId = String(session.profileId || '');
    if (!sourceId || !profileId || sourceId === candidateId || candidateId !== 'renewal:'+renewalId ||
        !/^\d+$/.test(sourceAdId) || !/^\d+$/.test(newAdId) || sourceAdId === newAdId ||
        message.inventoryId !== candidateId || message.profileId !== profileId ||
        message.sourceAdId !== sourceAdId || message.newAdId !== newAdId) deny();
    const owned = new Set([sourceId,candidateId]);
    for (const other of Object.values(sessions)) {
      if (other?.renewalId === renewalId || ['cancelled','replaced'].includes(other?.status)) continue;
      if ([other?.sourceInventoryId,other?.skeletonInventoryId].some(id=>owned.has(String(id || '')))) deny();
    }
    const fills = await readFillSessions();
    const terminal = new Set(['complete','failed','cancelled','error','needs-review']);
    for (const fill of Object.values(fills)) {
      if (fill?.renewalId === renewalId) {
        if (!terminal.has(fill.status)) deny();
      } else if (!terminal.has(fill?.status) &&
          [fill?.inventoryId,fill?.sourceInventoryId,fill?.skeletonInventoryId].some(id=>owned.has(String(id || '')))) deny();
    }
    const source = await getInventory(sourceId);
    const candidate = await getInventory(candidateId);
    if (!source || source.recordKind !== 'inventory' || isTrashRecord(source) ||
        String(source.inventoryId || '') !== sourceId || String(source.adId || '') !== sourceAdId ||
        String(source.profileId || '') !== profileId ||
        !candidate || String(candidate.inventoryId || '') !== candidateId ||
        String(candidate.adId || '') !== newAdId || String(candidate.profileId || '') !== profileId) deny();
    const alreadyTrashed = isTrashRecord(candidate);
    const priorIntent = session.localAbandonAt;
    if (priorIntent && !Number.isFinite(Date.parse(priorIntent))) deny();
    if (alreadyTrashed) {
      const context = candidate.trash?.context;
      if (!priorIntent || candidate.trash?.reason !== 'renewal-abandoned-local' ||
          context?.renewalId !== renewalId || context?.sourceAdId !== sourceAdId ||
          context?.newAdId !== newAdId || context?.localAbandonAt !== priorIntent) deny();
    } else if (candidate.recordKind !== 'renewal-candidate' ||
        candidate.renewal?.renewalId !== renewalId || candidate.renewal?.sourceAdId !== sourceAdId ||
        candidate.renewal?.newAdId !== newAdId || candidate.renewal?.status !== 'verification-failed' ||
        candidate.renewal?.stage !== session.stage) deny();

    const resetGeneration = captureResetGeneration();
    const intent = priorIntent || new Date().toISOString();
    if (!priorIntent) {
      session.localAbandonAt = intent;
      session.autoReplacementAllowed = false;
      await writeRenewalSessions(sessions);
    }
    const pending = (await readRenewalSessions())[renewalId];
    if (pending?.localAbandonAt !== intent || pending.status !== 'verification-failed' ||
        pending.stage !== session.stage) deny();
    assertResetGeneration(resetGeneration, 'renewal-local-abandon');
    const context = {renewalId,sourceAdId,newAdId,localAbandonAt:intent};
    if (!alreadyTrashed) await moveInventoryToTrash(candidateId,'renewal-abandoned-local',context);
    const saved = await getInventory(candidateId);
    if (!isTrashRecord(saved) || saved?.trash?.reason !== 'renewal-abandoned-local' ||
        saved?.trash?.context?.localAbandonAt !== intent || saved?.trash?.context?.renewalId !== renewalId) deny();
    assertResetGeneration(resetGeneration, 'renewal-local-abandon-trash-saved');
    const latestFills = await readFillSessions();
    let changed = false;
    for (const [id,fill] of Object.entries(latestFills)) {
      if (fill?.renewalId !== renewalId) continue;
      if (!terminal.has(fill.status)) deny();
      delete latestFills[id]; changed = true;
    }
    if (changed) await writeFillSessions(latestFills);
    const latest = await readRenewalSessions();
    if (latest[renewalId]?.localAbandonAt !== intent || latest[renewalId]?.status !== 'verification-failed') deny();
    const completedAt = new Date().toISOString();
    latest[renewalId] = {...latest[renewalId],status:'cancelled',stage:'local-abandon-complete',
      localAbandonCompletedAt:completedAt,updatedAt:completedAt,autoReplacementAllowed:false};
    await writeRenewalSessions(latest);
    const completed = (await readRenewalSessions())[renewalId];
    if (completed?.status !== 'cancelled' || completed.stage !== 'local-abandon-complete' ||
        completed.localAbandonAt !== intent || completed.localAbandonCompletedAt !== completedAt) deny();
    await logDiagnostic('info','RENEWAL_ABANDONED_LOCAL',{renewalId,sourceAdId,newAdId,candidateInventoryId:candidateId},
      {module:'background',operation:'renewal-local-abandon',context:sessionCorrelationContext(session)}).catch(()=>{});
    broadcastInventoryChanged('renewal-abandoned-local',{renewalId,inventoryId:candidateId});
    return {removed:true,trashed:true,renewalId,candidateInventoryId:candidateId,trashExpiresAt:saved.trash?.expiresAt||null};
  } finally { localRenewalActions.delete(renewalId); }
}

async function removeReplacementReadyLocal(message) {
  if (message?.abandonFailed === true) return abandonFailedRenewalLocal(message);
  const renewalId = String(message?.renewalId || '');
  if (!renewalId) throw new Error('Renewal-ID fehlt.');
  const renewals = await readRenewalSessions();
  const renewal = renewals[renewalId];
  if (!renewal) throw new Error('Renewal-Vorgang wurde nicht gefunden.');
  if (legacyOutcomeBlocked(renewal)) throw Object.assign(new Error('Der frühere Löschvorgang ist ungeklärt.'), { code: 'KR_LEGACY_OUTCOME_UNRESOLVED' });
  if (String(renewal.status || '') !== 'verified' && String(renewal.stage || '') !== 'replacement-ready') {
    throw new Error('Nur ein verifizierter, austauschbereiter Renewal-Kandidat kann so aus dem Inventar entfernt werden.');
  }
  const active = await getBulkRunState().catch(() => null);
  if (active?.status === 'running' || active?.retryAdId) throw new Error('Während einer laufenden Erfassung oder einer einzelnen Wiederholung kann diese Anzeige nicht entfernt werden.');

  const candidateId = String(renewal.skeletonInventoryId || '');
  let trashedCandidate = null;
  if (candidateId) trashedCandidate = await moveInventoryToTrash(candidateId, 'renewal-candidate-removed', { renewalId, sourceAdId: renewal.sourceAdId || null, newAdId: renewal.newAdId || null });
  delete renewals[renewalId];
  await writeRenewalSessions(renewals);
  const fills = await readFillSessions().catch(() => ({}));
  let fillsChanged = false;
  for (const [fillId, fill] of Object.entries(fills)) {
    if (String(fill?.renewalId || '') === renewalId) { delete fills[fillId]; fillsChanged = true; }
  }
  if (fillsChanged) await writeFillSessions(fills);
  await logDiagnostic('info', 'RENEWAL_CANDIDATE_REMOVED_LOCAL', {
    renewalId, sourceInventoryId: renewal.sourceInventoryId || null, sourceAdId: renewal.sourceAdId || null, candidateInventoryId: candidateId || null, newAdId: renewal.newAdId || null
  }, { module: 'background', operation: 'renewal-local-remove', context: sessionCorrelationContext(renewal, { renewalId, adId: renewal.newAdId || null }) }).catch(() => {});
  broadcastInventoryChanged('renewal-candidate-removed-local', { inventoryId: candidateId || null, renewalId, sourceAdId: renewal.sourceAdId || null, newAdId: renewal.newAdId || null });
  return { removed: true, renewalId, candidateInventoryId: candidateId || null, trashed: Boolean(trashedCandidate), trashExpiresAt: trashedCandidate?.trash?.expiresAt || null };
}

async function recoverEmergencyResetCandidateAtomic(session) {
  const sourceId=String(session?.sourceInventoryId || '');
  const sourceAdId=String(session?.sourceAdId || '');
  const candidateId=String(session?.skeletonInventoryId || '');
  const targetId=String(session?.newAdId || '');
  const profileId=String(session?.profileId || '');
  if (String(session?.status || '')!=='cancelled'
      || String(session?.stage || '')!=='emergency-reset-unverified'
      || session?.remoteVerificationRequired!==true
      || !String(session?.emergencyResetAt || '')
      || !String(session?.newIdConfirmedAt || '') || !Number.isFinite(Date.parse(session.newIdConfirmedAt))
      || !(session?.comparison?.ownAdsPresence===true
        || (normalizeRenewalMode(session?.renewalMode)!==RENEWAL_MODE_FAST
          && session?.comparison?.status==='match' && session?.lastOwnAdsPresence===true))
      || !/^\d+$/.test(sourceAdId) || !/^\d+$/.test(targetId)
      || sourceAdId===targetId || sourceId===targetId
      || !sourceId || candidateId===sourceId || candidateId!==`renewal:${String(session?.renewalId || '')}`
      || !String(session?.renewalId || '') || !profileId) {
    throw new Error('KAR199_RECOVERY_NOT_ELIGIBLE: Abbruch ist nicht eindeutig als bestätigte neue Anzeige nachgewiesen.');
  }
  const db=await openDatabase();
  const recoveredAt=new Date().toISOString();
  let outcome;
  try {
    outcome=await new Promise((resolve,reject)=>{
      const tx=db.transaction([INVENTORY_STORE,IMAGE_STORE],'readwrite');
      const inventories=tx.objectStore(INVENTORY_STORE);
      const images=tx.objectStore(IMAGE_STORE);
      let failure=null;
      let candidate=null,source=null,destination=null,loaded=0,started=false,result=null;
      const abort=error=>{
        failure=error instanceof Error?error:new Error(String(error));
        try {tx.abort();} catch {} 
      };
      tx.onerror=()=>{failure ||= tx.error;};
      tx.onabort=()=>reject(failure || tx.error || new Error('KAR199_RECOVERY_ATOMIC_ABORT'));
      tx.oncomplete=()=>resolve(result);
      function processLoaded() {
        if (++loaded!==3 || started) return;
        started=true;
        try {
          if (destination) {
            if (!candidate && destination.recordKind==='inventory'
                && destination.recovery?.kind==='emergency-reset-candidate'
                && destination.recovery?.renewalId===String(session.renewalId)
                && destination.recovery?.sourceAdId===sourceAdId
                && String(destination.profileId || '')===profileId
                && String(destination.adId || '')===targetId) {
              result={recovered:true,alreadyRecovered:true,inventoryId:targetId};
              return;
            }
            throw new Error('KAR199_RECOVERY_COLLISION: Für die neue Anzeigen-ID existiert bereits ein anderer Inventareintrag.');
          }
          if (!source || source.recordKind!=='inventory'
              || String(source.adId || '')!==sourceAdId
              || String(source.profileId || '')!==profileId || isTrashRecord(source))
            throw new Error('KAR199_RECOVERY_SOURCE_MISMATCH: Original ist nicht eindeutig als regulärer Inventareintrag vorhanden.');
          if (!candidate || candidate.recordKind!=='renewal-candidate'
              || String(candidate.adId || '')!==targetId
              || String(candidate.profileId || '')!==profileId
              || String(candidate.renewal?.renewalId || '')!==String(session.renewalId)
              || String(candidate.renewal?.sourceAdId || '')!==sourceAdId
              || String(candidate.renewal?.newAdId || '')!==targetId
              || String(candidate.renewal?.status || '')!=='verified')
            throw new Error('KAR199_RECOVERY_CANDIDATE_MISMATCH: Verifizierter Renewal-Kandidat stimmt nicht mit dem Reset überein.');
          const refs=Array.isArray(candidate.images)?candidate.images:[];
          const explicitlyEmpty=Array.isArray(candidate.images) && candidate.images.length===0
            && candidate.extraction?.imageSetExplicitlyEmpty===true
            && Array.isArray(source.images) && source.images.length===0
            && source.extraction?.imageSetExplicitlyEmpty===true;
          if ((!refs.length && !explicitlyEmpty) || refs.some(image=>!String(image?.imageKey || '')))
            throw new Error('KAR199_RECOVERY_IMAGE_MISSING: Bildreferenzen sind nicht vollständig.');
          const fastMode=normalizeRenewalMode(session.renewalMode)===RENEWAL_MODE_FAST;
          const imageOwnerId=fastMode?sourceId:candidateId;
          const rows=[],cursor=images.index('inventoryId').openCursor(IDBKeyRange.only(imageOwnerId));
          cursor.onerror=()=>abort(cursor.error || new Error('KAR199_RECOVERY_IMAGE_READ_FAILED'));
          cursor.onsuccess=()=>{
            try {
              const current=cursor.result;
              if (current) {rows.push(current.value);current.continue();return;}
              const sourceByKey=new Map(rows.map(row=>[String(row.imageKey),row]));
              const targetKeys=new Set();
              const copied=[];
              const nextImages=[];
              for (let i=0;i<refs.length;i++) {
                const ref=refs[i];
                const row=sourceByKey.get(String(ref.imageKey || ''));
                if (!row || row.blob==null)
                  throw new Error('KAR199_RECOVERY_IMAGE_MISSING: Mindestens ein lokales Bild fehlt.');
                const position=Number.isSafeInteger(Number(ref.position)) && Number(ref.position)>=0
                  ? Number(ref.position) : i;
                const key=`${targetId}:${position}`;
                if (targetKeys.has(key))
                  throw new Error('KAR199_RECOVERY_IMAGE_COLLISION: Bildposition ist nicht eindeutig.');
                targetKeys.add(key);
                copied.push({...row,imageKey:key,inventoryId:targetId,position});
                nextImages.push({...ref,imageKey:key,position,locallyStored:true});
              }
              // No stale or foreign image row may be overwritten at the new ID.
              const collision=images.index('inventoryId').openCursor(IDBKeyRange.only(targetId));
              collision.onerror=()=>abort(collision.error || new Error('KAR199_RECOVERY_IMAGE_COLLISION'));
              collision.onsuccess=()=>{
                try {
                  if (collision.result) throw new Error('KAR199_RECOVERY_IMAGE_COLLISION: Zielbildschlüssel ist bereits belegt.');
                  // add, not put: a foreign row with the same primary key must abort too.
                  for (const row of copied) images.add(row);
                  if (!fastMode) for (const row of rows) images.delete(row.imageKey);
                  const independent={
                    ...candidate,
                    inventoryId:targetId,
                    adId:targetId,
                    recordKind:'inventory',
                    images:nextImages,
                    recovery:{
                      kind:'emergency-reset-candidate',
                      renewalId:String(session.renewalId),
                      sourceAdId,
                      recoveredAt,
                      remoteVerification:'unverified'
                    }
                  };
                  delete independent.renewal;
                  inventories.put(independent);
                  inventories.delete(candidateId);
                  result={recovered:true,alreadyRecovered:false,inventoryId:targetId,imageCount:copied.length};
                } catch(error) {abort(error);}
              };
            } catch(error) {abort(error);}
          };
        } catch(error) {abort(error);}
      }
      for(const [key,assign] of [
        [candidateId,value=>{candidate=value;}],
        [sourceId,value=>{source=value;}],
        [targetId,value=>{destination=value;}]
      ]) {
        const request=inventories.get(key);
        request.onerror=()=>abort(request.error || new Error('KAR199_RECOVERY_INVENTORY_READ_FAILED'));
        request.onsuccess=()=>{assign(request.result || null);processLoaded();};
      }
    });
  } finally {db.close();}
  if(outcome?.recovered && !outcome.alreadyRecovered) {
    try {broadcastInventoryChanged('renewal-emergency-candidate-recovered',{
      inventoryId:targetId,sourceInventoryId:sourceId,renewalId:String(session.renewalId)
    });} catch {} // A UI event may fail after a successfully committed IDB transaction.
    void Promise.resolve().then(()=>logDiagnostic('warning','RENEWAL_EMERGENCY_CANDIDATE_RECOVERED',{
      renewalId:String(session.renewalId),sourceAdId,newAdId:targetId,
      imageCount:outcome.imageCount,remoteVerified:false,sourceTrashed:false
    },{module:'background',operation:'renewal-emergency-recovery'})).catch(()=>{});
    await setAppNotice({
      id:crypto.randomUUID(),kind:'warning',event:'renewal-emergency-candidate-recovered',
      title:'Austausch abgebrochen – beide Anzeigen gesichert',
      text:'Original und neue Anzeige sind jetzt getrennte Inventareinträge. Der aktuelle Online-Status beider Anzeigen wurde beim lokalen Reset nicht erneut geprüft. Diese lokale Wiederherstellung löscht keine Anzeigen.',
      renewalId:String(session.renewalId),sourceAdId,newAdId:targetId
    }).catch(()=>{});
  }
  return outcome;
}

async function promoteRenewalCandidateAtomic(session) {
  const primaryReceipt = session?.sourceDeleteEvidence==='explicit-deleted-http-legacy' ? primaryHttpReceipts.get(session) : null;
  if (session?.sourceDeleteEvidence==='explicit-deleted-http-legacy' && !primaryReceipt) throw primaryHttpStop('HTTP-Nachweis ist nicht an diesen Vorgang gebunden');
  const assertPrimaryReset = () => { if(primaryReceipt) assertResetGeneration(primaryReceipt.resetGeneration,'renewal-phase4-http-primary-atomic'); };
  assertPrimaryReset();
  const sourceInventoryId = String(session?.sourceInventoryId || '');
  const candidateInventoryId = String(session?.skeletonInventoryId || '');
  const newAdId = String(session?.newAdId || '');
  if (!sourceInventoryId || !candidateInventoryId || !/^\d+$/.test(newAdId)) throw new Error('Renewal-Daten für den Inventarwechsel sind unvollständig.');
  if (sourceInventoryId === newAdId) throw new Error('Quell- und Ziel-Inventar-ID dürfen beim Austausch nicht identisch sein.');
  const trashedAt = new Date();
  // Retention metadata must not block promotion after independently verified deletion.
  if (typeof getTrashRetentionConfiguration === 'function') await getTrashRetentionConfiguration().catch(() => null);
  let trashExpiresAt = null;
  const db = await openDatabase();
  try {
    assertPrimaryReset();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction([INVENTORY_STORE, IMAGE_STORE], 'readwrite');
      let failure = null;
      let candidate = null;
      let source = null;
      let candidateLoaded = false;
      let sourceLoaded = false;
      let processingStarted = false;
      tx.onerror = () => { failure ||= tx.error; };
      tx.onabort = () => reject(failure || tx.error || new Error('Atomarer Inventarwechsel wurde abgebrochen.'));
      tx.oncomplete = () => resolve({ inventoryId: newAdId, adId: newAdId, trashInventoryId: sourceInventoryId, trashExpiresAt });
      const inventories = tx.objectStore(INVENTORY_STORE);
      const images = tx.objectStore(IMAGE_STORE);

      const maybeProcess = () => {
        if (processingStarted || !candidateLoaded || !sourceLoaded) return;
        processingStarted = true;
        try {
          if (!candidate) throw new Error('Verifizierter Renewal-Kandidat wurde lokal nicht gefunden.');
          if (!source) throw new Error('Quell-Inventareintrag wurde lokal nicht gefunden; Sicherheitskopie im Papierkorb kann nicht erstellt werden.');
          if (isTrashRecord(source)) throw new Error('Quell-Inventareintrag befindet sich bereits im Papierkorb.');
          if (String(candidate.adId || '') !== newAdId) throw new Error('Neue Anzeigen-ID des Kandidaten stimmt nicht mit der Renewal-Sitzung überein.');
          if(primaryReceipt) {assertPrimaryReset();assertPrimaryInventoryBinding(session,source,candidate,primaryReceipt.expectedProfile);}
          const collisionReq = inventories.get(newAdId);
          collisionReq.onerror = () => { failure = collisionReq.error; tx.abort(); };
          collisionReq.onsuccess = () => {
            try {
              assertPrimaryReset();
              if (collisionReq.result && String(collisionReq.result.inventoryId || '') !== candidateInventoryId) throw new Error('Für die neue Anzeigen-ID existiert bereits ein anderer Inventareintrag.');
              const fastMode = normalizeRenewalMode(session?.renewalMode) === RENEWAL_MODE_FAST;
              // Safe-Mode moves the freshly downloaded candidate image rows. Fast-Mode
              // deliberately skips Phase 2, so the candidate still references the immutable
              // source image keys. Clone those blobs for the new inventory id and leave the
              // originals untouched so the 30-day trash copy remains complete.
              const imageOwnerId = fastMode ? sourceInventoryId : candidateInventoryId;
              const imageRows = [];
              const cursorReq = images.index('inventoryId').openCursor(IDBKeyRange.only(imageOwnerId));
              cursorReq.onerror = () => { failure = cursorReq.error; tx.abort(); };
              cursorReq.onsuccess = () => {
                try {
                  assertPrimaryReset();
                  const cursor = cursorReq.result;
                  if (cursor) { imageRows.push(cursor.value); cursor.continue(); return; }
                  const imageKeyMap = new Map();
                  for (const row of imageRows) {
                    const nextKey = `${newAdId}:${Number(row.position || 0)}`;
                    imageKeyMap.set(String(row.imageKey), nextKey);
                    if (!fastMode) images.delete(row.imageKey);
                    images.put({ ...row, imageKey: nextKey, inventoryId: newAdId });
                  }
                  const promoted = {
                    ...candidate,
                    inventoryId: newAdId,
                    recordKind: 'inventory',
                    images: (candidate.images || []).map(image => ({ ...image, imageKey: imageKeyMap.get(String(image.imageKey)) || `${newAdId}:${Number(image.position || 0)}` }))
                  };
                  delete promoted.renewal;
                  const trashedSource = trashRecordFrom(source, 'renewal-replaced', {
                    renewalId: session.renewalId || null,
                    sourceAdId: session.sourceAdId || source.adId || null,
                    replacementAdId: newAdId
                  }, trashedAt);
                  trashExpiresAt = trashedSource.trash?.expiresAt || null;
                  inventories.put(trashedSource);
                  if (candidateInventoryId !== newAdId) inventories.delete(candidateInventoryId);
                  inventories.put(promoted);
                } catch (error) { failure = error; tx.abort(); }
              };
            } catch (error) { failure = error; tx.abort(); }
          };
        } catch (error) { failure = error; tx.abort(); }
      };

      const candidateReq = inventories.get(candidateInventoryId);
      candidateReq.onerror = () => { failure = candidateReq.error; tx.abort(); };
      candidateReq.onsuccess = () => { candidate = candidateReq.result || null; candidateLoaded = true; maybeProcess(); };
      const sourceReq = inventories.get(sourceInventoryId);
      sourceReq.onerror = () => { failure = sourceReq.error; tx.abort(); };
      sourceReq.onsuccess = () => { source = sourceReq.result || null; sourceLoaded = true; maybeProcess(); };
    });
  } finally { db.close(); }
}

function renewalTargetTabStillOwned(tab, session) {
  const expectedId = Number(session?.targetTabId || 0);
  if (!expectedId || Number(tab?.id || 0) !== expectedId) return false;
  try {
    const url = new URL(String(tab?.url || ''));
    if (!/(^|\.)kleinanzeigen\.de$/i.test(url.hostname)) return false;
    return url.pathname.startsWith('/p-anzeige-aufgeben');
  } catch { return false; }
}

function renewalPublishedTargetTabStillOwned(tab, session) {
  const expectedId = Number(session?.targetTabId || 0);
  if (!expectedId || Number(tab?.id || 0) !== expectedId) return false;
  try {
    const url = new URL(String(tab?.url || ''));
    return /(^|\.)kleinanzeigen\.de$/i.test(url.hostname);
  } catch { return false; }
}

async function closePublishedRenewalTargetTab(session) {
  const targetTabId = Number(session?.targetTabId || 0) || null;
  if (!targetTabId || !/^\d+$/.test(String(session?.newAdId || ''))) return { attempted: false, closed: false, reason: 'not-ready' };
  try {
    const tab = await tabRegistry.getTabOrThrow(targetTabId, chrome.tabs, { label: 'Renewal-Zieltab', allowDiscarded: true });
    if (!renewalPublishedTargetTabStillOwned(tab, session)) {
      await logDiagnostic('warning', 'RENEWAL_PUBLISHED_TARGET_TAB_CLEANUP_SKIPPED', {
        renewalId: session?.renewalId || null,
        targetTabId,
        url: tab?.url || null,
        reason: 'tab-no-longer-owned'
      }, { module: 'background', operation: 'renewal-target-cleanup', context: sessionCorrelationContext(session, { renewalId: session?.renewalId || null, targetTabId }) }).catch(() => {});
      return { attempted: true, closed: false, reason: 'tab-no-longer-owned' };
    }
    await closeRegistryTab(targetTabId, 'renewal-target-published', 'Renewal-Zieltab');
    await logDiagnostic('info', 'RENEWAL_PUBLISHED_TARGET_TAB_CLOSED', {
      renewalId: session?.renewalId || null,
      targetTabId,
      newAdId: session?.newAdId || null
    }, { module: 'background', operation: 'renewal-target-cleanup', context: sessionCorrelationContext(session, { renewalId: session?.renewalId || null, targetTabId }) }).catch(() => {});
    return { attempted: true, closed: true, reason: 'new-id-confirmed' };
  } catch (error) {
    const text = String(error?.message || error || '');
    if (TabRegistry.isGoneError(error)) return { attempted: true, closed: false, reason: 'already-closed' };
    await logDiagnostic('warning', 'RENEWAL_PUBLISHED_TARGET_TAB_CLEANUP_FAILED', {
      renewalId: session?.renewalId || null,
      targetTabId,
      message: text.slice(0, 500)
    }, { module: 'background', operation: 'renewal-target-cleanup', context: sessionCorrelationContext(session, { renewalId: session?.renewalId || null, targetTabId }) }).catch(() => {});
    return { attempted: true, closed: false, reason: 'cleanup-error' };
  }
}

async function retirePublishedRenewalTargetTab(session) {
  const targetTabId = Number(session?.targetTabId || 0) || null;
  const cleanup = await closePublishedRenewalTargetTab(session);
  if (!targetTabId || !['new-id-confirmed', 'already-closed'].includes(String(cleanup?.reason || ''))) return cleanup;

  session.targetTabId = null;
  session.targetTabClosedAfterPublishAt = session.targetTabClosedAfterPublishAt || new Date().toISOString();
  await persistRenewalSession(session);

  const fills = await readFillSessions().catch(() => ({}));
  const fill = session.fillId ? fills[session.fillId] : null;
  if (fill && Number(fill.targetTabId || 0) === targetTabId && !['waiting', 'running'].includes(String(fill.status || ''))) {
    fill.targetTabId = null;
    fill.targetTabClosedAfterPublishAt = fill.targetTabClosedAfterPublishAt || session.targetTabClosedAfterPublishAt;
    fill.updatedAt = new Date().toISOString();
    fills[fill.fillId] = fill;
    await writeFillSessions(fills);
  }
  return cleanup;
}

async function closeCompletedRenewalTargetTab(session) {
  const targetTabId = Number(session?.targetTabId || 0) || null;
  if (!targetTabId) return { attempted: false, closed: false, reason: 'no-target-tab' };
  try {
    const tab = await tabRegistry.getTabOrThrow(targetTabId, chrome.tabs, { label: 'Renewal-Zieltab', allowDiscarded: true });
    if (!renewalTargetTabStillOwned(tab, session)) {
      await logDiagnostic('warning', 'RENEWAL_TARGET_TAB_CLEANUP_SKIPPED', { renewalId: session?.renewalId || null, targetTabId, url: tab?.url || null, reason: 'tab-no-longer-on-renewal-flow' }, { module: 'background', operation: 'renewal-target-cleanup', context: sessionCorrelationContext(session, { renewalId: session?.renewalId || null, targetTabId }) }).catch(() => {});
      return { attempted: true, closed: false, reason: 'tab-no-longer-on-renewal-flow' };
    }
    await closeRegistryTab(targetTabId, 'renewal-target-completed', 'Renewal-Zieltab');
    await logDiagnostic('info', 'RENEWAL_TARGET_TAB_CLOSED', { renewalId: session?.renewalId || null, targetTabId }, { module: 'background', operation: 'renewal-target-cleanup', context: sessionCorrelationContext(session, { renewalId: session?.renewalId || null, targetTabId }) }).catch(() => {});
    return { attempted: true, closed: true, reason: 'completed-renewal' };
  } catch (error) {
    const text = String(error?.message || error || '');
    if (TabRegistry.isGoneError(error)) return { attempted: true, closed: false, reason: 'already-closed' };
    await logDiagnostic('warning', 'RENEWAL_TARGET_TAB_CLEANUP_FAILED', { renewalId: session?.renewalId || null, targetTabId, message: text.slice(0, 500) }, { module: 'background', operation: 'renewal-target-cleanup', context: sessionCorrelationContext(session, { renewalId: session?.renewalId || null, targetTabId }) }).catch(() => {});
    return { attempted: true, closed: false, reason: 'cleanup-error' };
  }
}

// R2 shadow comparison is deliberately not an authority port. Keep the
// existing account-bound verifier and promotion receipt unchanged.
async function observeFreshSourceDeletion(session, attemptState, resetGeneration, result) {
  if (typeof options.shadowFetch !== 'function' || normalizeRenewalMode(session.renewalMode) !== RENEWAL_MODE_FAST ||
      result?.deletion?.alreadyAbsentCandidate || !(result?.transportInterrupted || result?.deletion?.actionTriggered === true)) return null;
  const operation = 'renewal-phase4-http-shadow';
  const context = sessionCorrelationContext(session, { renewalId: session.renewalId, adId: session.sourceAdId });
  const report = async (event, data) => logDiagnostic('info', event, {
    renewalId: session.renewalId, sourceAdId: session.sourceAdId, newAdId: session.newAdId,
    attemptId: attemptState?.attemptId || null, attempt: attemptState?.attempt || null,
    comparisonOnly: options.enableHttpPrimary!==true, ...data
  }, { module:'background', operation, context }).catch(()=>{});
  let saved;
  try { saved = (await readRenewalSessions())[session.renewalId]; }
  catch { await report('RENEWAL_SOURCE_DELETE_HTTP_SHADOW_SKIPPED',{reason:'pending-read-unavailable'});return null; }
  if (!saved || saved.status !== 'verified' || saved.stage !== 'source-delete-verification-pending' ||
      saved.platformSafetyStopAt || saved.emergencyResetAt || !attemptState?.attemptId ||
      saved.phaseAttempts?.['4']?.attemptId !== attemptState.attemptId ||
      !Number.isFinite(Date.parse(saved.sourceDeleteVerificationPendingAt || '')) ||
      !/^\d+$/.test(String(session.sourceAdId || '')) || !/^\d+$/.test(String(session.newAdId || '')) ||
      String(session.sourceAdId) === String(session.newAdId) ||
      !['renewalId','operationId','profileId','sourceInventoryId','skeletonInventoryId','sourceAdId','newAdId','sourceDeleteVerificationPendingAt'].every(key=>saved[key]===session[key])) {
    await report('RENEWAL_SOURCE_DELETE_HTTP_SHADOW_SKIPPED',{reason:'pending-binding-unconfirmed'});return null;
  }
  const checkSafety = async () => {
    try { assertResetGeneration(resetGeneration, operation);await assertPlatformAccessAllowed({operation,context});assertResetGeneration(resetGeneration, operation); }
    catch (error) { error.r2ShadowSafetyStop=true;throw error; }
  };
  await checkSafety();
  const pendingToGetMs = Math.max(0,Date.now()-Date.parse(saved.sourceDeleteVerificationPendingAt));
  const measurement = await measureRenewalShadowGet(String(session.sourceAdId), options.shadowFetch);
  await report('RENEWAL_SOURCE_DELETE_HTTP_SHADOW', {...measurement,pendingToGetMs,transportInterrupted:Boolean(result.transportInterrupted),actionTriggered:result.deletion?.actionTriggered??null});
  if (measurement.reason==='platform-restricted'||measurement.reason==='http-blocked') {
    // Never switch to the old navigation route to bypass a detected block.
    // Only the actual known restriction headline admits the existing global stop.
    if (measurement.reason==='platform-restricted'&&typeof options.activatePlatformAccessRestriction==='function') {
      try { await options.activatePlatformAccessRestriction({evidence:{headline:'IP-Bereich vorübergehend gesperrt',url:'https://www.kleinanzeigen.de/s-anzeige/'+session.sourceAdId}}); }
      catch { /* still stop this attempt, without remote fallback */ }
    }
    throw Object.assign(Error('Öffentliche Löschstatus-Diagnose meldet eine Zugriffsbeschränkung; keine weitere automatische Prüfung.'),{code:'KR_PLATFORM_ACCESS_RESTRICTED',r2ShadowSafetyStop:true});
  }
  await checkSafety();
  return measurement;
}

async function logSourceDeleteShadowComparison(session,attemptState,shadow,proof,error) {
  if (!shadow) return;
  await logDiagnostic('info','RENEWAL_SOURCE_DELETE_HTTP_SHADOW_COMPARISON',{
    renewalId:session.renewalId,sourceAdId:session.sourceAdId,newAdId:session.newAdId,attemptId:attemptState?.attemptId||null,
    comparisonOnly:true,shadowStatus:shadow.status,shadowReason:shadow.reason,shadowTotalMs:shadow.totalMs,
    authoritativeVerified:error?null:Boolean(proof?.verified),authoritativeEvidence:proof?.evidence||null,
    comparison:error?'authoritative-error':shadow.status==='deleted-candidate'?(proof?.verified?'both-deleted':'candidate-rejected-by-authority'):(proof?.verified?'authority-only-deleted':'neither-deleted')
  },{module:'background',operation:'renewal-phase4-http-shadow',context:sessionCorrelationContext(session,{renewalId:session.renewalId,adId:session.sourceAdId})}).catch(()=>{});
}

// R3: qualify a fresh independent server statement, not an ownership or
// destructive-action receipt. The previous verifier remains the fallback.
function primaryHttpStop(reason) {
  return Object.assign(Error('HTTP-Löschverifikation: '+reason+'; keine automatische Fortsetzung.'), {
    code:'KR_HTTP_DELETE_PROOF_CONFLICT', r2ShadowSafetyStop:true
  });
}

function assertPrimaryInventoryBinding(session, source, candidate, expectedProfile) {
  const key=value=>normalizeProfileName(value || '').toLocaleLowerCase('de-DE');
  if (!source || !candidate || !session.profileId || !session.operationId ||
      source.inventoryId!==session.sourceInventoryId || candidate.inventoryId!==session.skeletonInventoryId ||
      session.sourceInventoryId===session.skeletonInventoryId ||
      String(source.adId || '')!==String(session.sourceAdId) || String(candidate.adId || '')!==String(session.newAdId) ||
      candidate.recordKind!=='renewal-candidate' || candidate.renewal?.renewalId!==session.renewalId ||
      String(candidate.renewal?.newAdId || '')!==String(session.newAdId) || candidate.renewal?.status!=='verified' ||
      String(source.profileId || '')!==String(session.profileId) || String(candidate.profileId || '')!==String(session.profileId) ||
      !key(expectedProfile) || key(source.profileName)!==key(expectedProfile) || key(candidate.profileName)!==key(expectedProfile) ||
      (typeof isTrashRecord==='function' && (isTrashRecord(source)||isTrashRecord(candidate)))) throw primaryHttpStop('lokale Quell-/Kandidatenbindung geändert');
}

async function assertPrimaryHttpBinding(session, receipt, stage) {
  const operation='renewal-phase4-http-primary';
  const context=sessionCorrelationContext(session,{renewalId:session.renewalId,adId:session.sourceAdId});
  try {
    assertResetGeneration(receipt.resetGeneration,operation);
    await assertPlatformAccessAllowed({operation,context});
    const [renewals,source,candidate,bulk]=await Promise.all([readRenewalSessions(),getInventory(session.sourceInventoryId),getInventory(session.skeletonInventoryId),getBulkRunState()]);
    if (bulk?.status==='running'||bulk?.retryAdId) throw primaryHttpStop('parallele Inventarerfassung');
    assertResetGeneration(receipt.resetGeneration,operation);
    const saved=renewals[session.renewalId];
    if (!saved || saved.status!=='verified' || saved.stage!==stage || saved.localAbandonAt ||
        saved.platformSafetyStopAt || saved.emergencyResetAt || saved.renewalMode!==RENEWAL_MODE_FAST ||
        !Number.isFinite(Date.parse(saved.verifiedAt || '')) || !Number.isFinite(Date.parse(saved.fastModePresenceVerifiedAt || '')) ||
        !saved.phaseAttempts?.['3']?.attemptId || saved.phaseAttempts?.['3']?.attemptId!==session.phaseAttempts?.['3']?.attemptId ||
        saved.phaseAttempts?.['4']?.attemptId!==receipt.attemptId ||
        !['renewalId','operationId','profileId','sourceInventoryId','skeletonInventoryId','sourceAdId','newAdId','verifiedAt','fastModePresenceVerifiedAt','sourceDeleteVerificationPendingAt'].every(k=>saved[k]===session[k]) ||
        saved.sourceDeleteVerificationPendingAt!==receipt.pendingAt ||
        String(saved.sourceAdId)!==receipt.sourceAdId || String(saved.newAdId)!==receipt.newAdId ||
        Boolean(saved.sourceDeleteTransportInterrupted)!==receipt.transportInterrupted ||
        (saved.sourceDeleteAction?.actionTriggered===true)!==receipt.actionTriggered ||
        (stage==='source-delete-verified' && saved.sourceDeleteEvidence!=='explicit-deleted-http-legacy')) throw primaryHttpStop('persistierter Löschvorgang geändert');
    assertPrimaryInventoryBinding(session,source,candidate,receipt.expectedProfile);
    await assertPlatformAccessAllowed({operation,context});
    assertResetGeneration(receipt.resetGeneration,operation);
  } catch (error) {
    if (error?.r2ShadowSafetyStop) throw error;
    if (error?.code==='KR_EMERGENCY_RESET_GENERATION_CHANGED'||error?.code==='KR_PLATFORM_ACCESS_RESTRICTED') {error.r2ShadowSafetyStop=true;throw error;}
    throw primaryHttpStop('Vorgangsbindung nicht bestätigt');
  }
}

async function qualifyPrimaryHttpProof(session,attemptState,resetGeneration,expectedProfile,measurement) {
  if (options.enableHttpPrimary!==true || !measurement) return null;
  const report=async(decision,reason)=>logDiagnostic('info','RENEWAL_SOURCE_DELETE_HTTP_PRIMARY_DECISION',{
    renewalId:session.renewalId,sourceAdId:session.sourceAdId,newAdId:session.newAdId,attemptId:attemptState?.attemptId||null,
    decision,reason,shadowStatus:measurement.status,primaryMarkup:measurement.primaryMarkup===true,ageSeconds:measurement.ageSeconds,
    serverDateMs:measurement.serverDateMs,requestStartedMs:measurement.requestStartedMs,totalMs:measurement.totalMs,
    verificationWorkersAvoided:decision==='accepted'?1:0,verificationNavigationsAvoided:decision==='accepted'?2:0
  },{module:'background',operation:'renewal-phase4-http-primary',context:sessionCorrelationContext(session,{renewalId:session.renewalId,adId:session.sourceAdId})}).catch(()=>{});
  if (measurement.primaryConflict===true || ['config-id-mismatch','canonical-mismatch','context-mismatch'].includes(measurement.reason) ||
      (measurement.flags?.showDeletedVeil===true&&(measurement.flags.showPausedVeil!==false||measurement.flags.adExpired!==false))) {
    await report('rejected','identity-or-status-conflict');
    throw primaryHttpStop('widersprüchliche Identität oder Löschmerkmale');
  }
  const fallback=async reason=>{await report('fallback',reason);return null;};
  if(measurement.status!=='deleted-candidate' || measurement.reason!==null) return fallback(measurement.reason||'status-not-confirmed');
  if(measurement.httpStatus!==200 || measurement.exactUrl!==true || measurement.primaryMarkup!==true ||
      measurement.flags?.showDeletedVeil!==true || measurement.flags.showPausedVeil!==false || measurement.flags.adExpired!==false) return fallback('primary-markup-unconfirmed');
  // Date has one-second precision; tolerate bounded clock skew, but do not
  // accept positive/malformed Age or a response older than the fresh request.
  // This is a conservative freshness check, not an upstream cache guarantee.
  const pending=Date.parse(session.sourceDeleteVerificationPendingAt || ''), started=measurement.requestStartedMs, date=measurement.serverDateMs;
  if (!Number.isFinite(pending)||!Number.isFinite(started)||!Number.isFinite(date)||!Number.isFinite(measurement.totalMs)||
      started<pending||started-pending>30000||date<started-2000||date>started+measurement.totalMs+5000||
      measurement.ageHeaderValid!==true||(measurement.ageSeconds!==null&&measurement.ageSeconds!==0)) return fallback('response-freshness-unconfirmed');
  if (!session.profileId || !session.operationId || !session.phaseAttempts?.['3']?.attemptId ||
      !Number.isFinite(Date.parse(session.verifiedAt || '')) || !Number.isFinite(Date.parse(session.fastModePresenceVerifiedAt || ''))) return fallback('primary-session-binding-unavailable');
  const receipt=Object.freeze({attemptId:attemptState?.attemptId,resetGeneration,expectedProfile,pendingAt:session.sourceDeleteVerificationPendingAt,
    sourceAdId:String(session.sourceAdId),newAdId:String(session.newAdId),transportInterrupted:Boolean(session.sourceDeleteTransportInterrupted),actionTriggered:session.sourceDeleteAction?.actionTriggered===true});
  if (!receipt.attemptId || (!receipt.actionTriggered&&!receipt.transportInterrupted)) return fallback('fresh-dispatch-unconfirmed');
  await assertPrimaryHttpBinding(session,receipt,'source-delete-verification-pending');
  await report('accepted','explicit-deleted-http-legacy');
  await assertPrimaryHttpBinding(session,receipt,'source-delete-verification-pending');
  primaryHttpReceipts.set(session,receipt);
  await logDiagnostic('info','RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT',{
    renewalId:session.renewalId,sourceAdId:session.sourceAdId,newAdId:session.newAdId,attempt:attemptState.attempt,
    maxAttempts:renewalMaxPhaseAttempts(session),attemptId:attemptState.attemptId,verifiedAbsent:true,
    evidence:'explicit-deleted-http-legacy',foundPage:null,pagesScanned:null,purpose:'post-delete',verificationRoute:'http-primary'
  },{module:'background',operation:'renewal-phase-4',context:sessionCorrelationContext(session,{renewalId:session.renewalId,adId:session.sourceAdId})}).catch(()=>{});
  return Object.freeze({verified:true,adId:receipt.sourceAdId,evidence:'explicit-deleted-http-legacy',pagesScanned:null});
}

async function verifyRenewalSourceAbsenceFresh(session, expectedProfile, windowId, attemptState, purpose = 'post-delete') {
  let verificationTabId = null;
  try {
    const workerKind = purpose === 'pre-delete' ? 'renewal-phase4-preverify' : 'renewal-phase4-verify';
    const verifyTab = await createManagedWorkerTab({ ...(windowId ? { windowId } : {}), url: MY_ADS_PROJECTS_URL, active: false }, workerKind, {
      ...correlationContext(session),
      ownerType: 'renewal',
      ownerId: session.renewalId,
      adId: session.sourceAdId,
      phaseAttemptId: attemptState?.attemptId || null
    });
    if (!verifyTab?.id) throw new Error('Löschverifikations-Worker konnte nicht geöffnet werden.');
    verificationTabId = verifyTab.id;
    await waitForTabComplete(verificationTabId, {
      timeoutMs: TAB_LOAD_TIMEOUT_PHASE4_MS,
      purpose: purpose === 'pre-delete' ? 'renewal-phase4-preverify' : 'renewal-phase4-verify',
      label: purpose === 'pre-delete' ? 'Phase-4-Vorprüfung' : 'Phase-4-Verifikations-Worker',
      operation: 'renewal-phase-4',
      context: sessionCorrelationContext(session, {
        renewalId: session.renewalId,
        adId: session.sourceAdId,
        workerTabId: verificationTabId,
        phaseAttempt: attemptState?.attempt || null,
        phaseAttemptId: attemptState?.attemptId || null
      })
    });
    await ensureContentConnection({ tabId: verificationTabId });
    const verifyStatus = await sendTabRequestWithBootstrap(verificationTabId, { type: 'MY_ADS_STATUS' });
    const verifyProfile = normalizeProfileName(verifyStatus?.profileName || '');
    if (!verifyStatus?.isMyAdsPage || !verifyStatus?.isProjectsTab) throw new Error('Die Löschverifikation befindet sich nicht eindeutig in „Meine Anzeigen“ / PROJECTS.');
    if (!verifyProfile) throw new Error('Das Kleinanzeigen-Konto konnte während der Löschverifikation nicht eindeutig erkannt werden.');
    if (expectedProfile.toLocaleLowerCase('de-DE') !== verifyProfile.toLocaleLowerCase('de-DE')) {
      throw new Error('Das aktuell angemeldete Kleinanzeigen-Konto wechselte während der Löschverifikation.');
    }

    const allowExactStatusFallback = purpose === 'post-delete' && Boolean(session.sourceDeleteVerificationPendingAt) &&
      typeof updateAutomationTab === 'function' && typeof directPublicUrlForAdId === 'function' &&
      typeof waitForRenewalPublicAdComplete === 'function' && typeof assertPlatformAccessAllowed === 'function' &&
      typeof chrome?.tabs?.get === 'function';
    let verification = await sendTabRequestWithBootstrap(verificationTabId, {
      type: 'VERIFY_OWN_AD_ABSENT_BY_ID',
      ...(allowExactStatusFallback ? { allowExactStatusFallback: true } : {}),
      expectedProfileName: expectedProfile,
      adId: String(session.sourceAdId),
      correlation: correlationContext(session)
    });

    // For the account-bound post-delete path, neither a matching header nor
    // a roster-only reply (including an older worker reply) proves retirement.
    // Always require fresh positive deleted status for the exact source ID.
    if (allowExactStatusFallback && verification?.adId === String(session.sourceAdId) &&
        (verification.verified === true || (verification.verified === false && verification.requiresExactStatus === true &&
          ['roster-target-unconfirmed','roster-count-inconclusive'].includes(verification.evidence)))) {
      const sourceAdId = String(session.sourceAdId);
      const resetGeneration = captureResetGeneration();
      const operation = 'renewal-phase4-exact-status';
      const context = sessionCorrelationContext(session, { adId: sourceAdId, workerTabId: verificationTabId });
      await assertPlatformAccessAllowed({ operation, context });
      assertResetGeneration(resetGeneration, operation);
      await updateAutomationTab(verificationTabId, { url: directPublicUrlForAdId(sourceAdId) });
      const detailTab = await waitForRenewalPublicAdComplete(verificationTabId, sourceAdId, { timeoutMs: TAB_LOAD_TIMEOUT_PHASE4_MS, purpose: operation, operation, context });
      await ensureContentConnection({ tabId: verificationTabId });
      const detail = await sendTabRequestWithBootstrap(verificationTabId, { type: 'EXTRACT_READONLY_METADATA', statusOnly: true, expectedAdId: sourceAdId, expectedProfileName: expectedProfile, silentFailure: true });
      const liveTab = await chrome.tabs.get(verificationTabId);
      await assertPlatformAccessAllowed({ operation, context });
      assertResetGeneration(resetGeneration, operation);
      const verified = detail?.adId === sourceAdId && detail.status === 'deleted' && detail.evidence === 'explicit-deleted-status' &&
        normalizeProfileName(detail.profileName || '').toLocaleLowerCase('de-DE') === expectedProfile.toLocaleLowerCase('de-DE') &&
        Boolean(detail.sourceUrl) && detail.sourceUrl === detailTab?.url && detail.sourceUrl === liveTab?.url &&
        liveTab?.status === 'complete' && !liveTab.pendingUrl;
      verification = { verified, adId: sourceAdId, evidence: verified ? 'explicit-deleted-status' : 'detail-inconclusive', pagesScanned: verification.pagesScanned };
    }

    if (verification?.verified === true && String(verification.adId || '') !== String(session.sourceAdId)) {
      throw new Error('Die Löschverifikation betrifft nicht die exakte ID der Quellanzeige.');
    }

    await logDiagnostic(verification?.verified ? 'info' : 'warning', purpose === 'pre-delete' ? 'RENEWAL_PHASE4_PREDELETE_VERIFICATION' : 'RENEWAL_SOURCE_DELETE_VERIFICATION_ATTEMPT', {
      renewalId: session.renewalId,
      sourceAdId: session.sourceAdId,
      newAdId: session.newAdId,
      attempt: attemptState?.attempt || null,
      maxAttempts: renewalMaxPhaseAttempts(session),
      attemptId: attemptState?.attemptId || null,
      verifiedAbsent: Boolean(verification?.verified),
      evidence: verification?.evidence || null,
      foundPage: verification?.foundPage ?? null,
      pagesScanned: verification?.pagesScanned ?? null,
      purpose
    }, {
      module: 'background',
      operation: 'renewal-phase-4',
      context: sessionCorrelationContext(session, { renewalId: session.renewalId, adId: session.sourceAdId, workerTabId: verificationTabId })
    }).catch(() => {});
    return verification;
  } finally {
    if (verificationTabId) await closeManagedWorkerTab(verificationTabId).catch(() => {});
  }
}

function handoverSafetyError(error) {
  return ['KR_EMERGENCY_RESET_GENERATION_CHANGED', 'KR_PLATFORM_ACCESS_RESTRICTED', 'KR_HANDOVER_ORIGIN_CHANGED', 'KR_HANDOVER_RETIREMENT_UNCERTAIN'].includes(error?.code);
}

function validHandoverDocument(status, expectedUrl) {
  return status?.isMyAdsPage === true && status.isProjectsTab === true && status.currentPage === 1 &&
    status.documentUrl === expectedUrl && typeof status.documentIdentity === 'string' && Boolean(status.documentIdentity);
}

function assertHandoverProfile(status, expectedProfile) {
  const actual = normalizeProfileName(status?.profileName || '');
  if (actual && actual.toLocaleLowerCase('de-DE') !== expectedProfile.toLocaleLowerCase('de-DE')) {
    throw Error('Worker-Übergabe entspricht nicht dem Inventarprofil der Quellanzeige.');
  }
  if (!actual) throw Error('handover-old-document-changed');
}

async function assertHandoverSessionCurrent(session, attemptState, resetGeneration, expectedProfile) {
  const [renewals, source, candidate] = await Promise.all([readRenewalSessions(), getInventory(session.sourceInventoryId), getInventory(session.skeletonInventoryId)]);
  const persisted = renewals[session.renewalId];
  assertResetGeneration(resetGeneration, 'renewal-phase4-handover-session');
  if (!persisted || persisted.status !== 'verified' || persisted.stage !== 'source-delete-started' ||
      persisted.autoReplacementAllowed !== true || persisted.renewalMode !== 'fast' ||
      persisted.platformSafetyStopAt || persisted.emergencyResetAt ||
      persisted.sourceDeleteAction || persisted.sourceDeleteTransportInterrupted || persisted.sourceDeletedAt ||
      !persisted.sourceDeleteVerificationPendingAt || persisted.phaseAttempts?.['4']?.attemptId !== attemptState?.attemptId ||
      !['operationId', 'sourceInventoryId', 'skeletonInventoryId', 'sourceAdId', 'newAdId', 'verifiedAt', 'fastModePresenceVerifiedAt',
        'sourceDeleteVerificationPendingAt'].every(key => persisted[key] === session[key]) ||
      persisted.phaseAttempts?.['3']?.attemptId !== session.phaseAttempts?.['3']?.attemptId) {
    throw Object.assign(Error('Persistierte Worker-Übergabe hat sich geändert.'), { code: 'KR_HANDOVER_ORIGIN_CHANGED' });
  }
  const profileKey = value => normalizeProfileName(value || '').toLocaleLowerCase('de-DE');
  if (!source || !candidate || source.inventoryId !== session.sourceInventoryId || candidate.inventoryId !== session.skeletonInventoryId ||
      String(source.adId || '') !== String(session.sourceAdId) || String(candidate.adId || '') !== String(session.newAdId) ||
      candidate.recordKind !== 'renewal-candidate' || candidate.renewal?.renewalId !== session.renewalId ||
      String(candidate.renewal?.newAdId || '') !== String(session.newAdId) || candidate.renewal?.status !== 'verified' ||
      profileKey(source.profileName) !== profileKey(expectedProfile) || profileKey(candidate.profileName) !== profileKey(expectedProfile) ||
      String(source.profileId || '') !== String(candidate.profileId || '') ||
      (session.profileId && String(source.profileId || '') !== String(session.profileId)) ||
      (typeof isTrashRecord === 'function' && (isTrashRecord(source) || isTrashRecord(candidate)))) {
    throw Object.assign(Error('Persistierte Quell- oder Kandidatendaten der Worker-Übergabe haben sich geändert.'), { code: 'KR_HANDOVER_ORIGIN_CHANGED' });
  }
  return persisted;
}

async function retireHandoverBeforeFallback(handover) {
  let retired;
  try { retired = await handover.close(); }
  catch { throw Object.assign(Error('Worker-Übergabe konnte vor dem Fallback nicht sicher bereinigt werden.'), { code: 'KR_HANDOVER_RETIREMENT_UNCERTAIN' }); }
  if (retired?.closed !== true && retired?.alreadyGone !== true && retired?.reason !== 'owner-mismatch') {
    throw Object.assign(Error('Worker-Übergabe konnte vor dem Fallback nicht sicher bereinigt werden.'), { code: 'KR_HANDOVER_RETIREMENT_UNCERTAIN' });
  }
}

async function preverifyAndTriggerRenewalSourceDeleteAttempt(session, expectedProfile, windowId, attemptState, resetGeneration, onDispatch, fastHandover = null) {
  let deleteTabId = null;
  let deletion = null;
  let transportInterrupted = false;
  let reused = null, handoverOwnership = false, status = null;
  let handoverReason = fastHandover ? 'ineligible' : 'not-offered', reloadCount = 0, claimAgeMs = null;
  let handoverAdmissionMs = null, reloadMs = null, fallbackRetirementMs = 0, workerCreations = 0, workerNavigations = 0;
  const closeDeleteWorker = () => handoverOwnership ? fastHandover.close() : closeManagedWorkerTab(deleteTabId);
  const started = Date.now();
  const loadWorker = async id => {
    await waitForTabComplete(id, {
      timeoutMs: TAB_LOAD_TIMEOUT_PHASE4_MS,
      purpose: 'renewal-phase4-preverify-delete',
      label: 'Phase-4-Vorprüfungs-/Lösch-Worker',
      operation: 'renewal-phase-4',
      context: sessionCorrelationContext(session, { renewalId: session.renewalId, adId: session.sourceAdId,
        workerTabId: id, phaseAttempt: attemptState?.attempt || null, phaseAttemptId: attemptState?.attemptId || null })
    });
    await ensureContentConnection({ tabId: id });
  };
  const createFreshDeleteWorker = async () => {
    assertResetGeneration(resetGeneration, 'renewal-phase4-fresh-worker');
    workerCreations++;
    workerNavigations++;
      const deleteTab = await createManagedWorkerTab({ ...(windowId ? { windowId } : {}), url: MY_ADS_PROJECTS_URL, active: false }, 'renewal-phase4-delete', {
        ...correlationContext(session),
        ownerType: 'renewal',
        ownerId: session.renewalId,
        adId: session.sourceAdId,
        phaseAttemptId: attemptState?.attemptId || null
      });
      if (!deleteTab?.id) throw new Error('„Meine Anzeigen“-Worker konnte nicht geöffnet werden.');
      deleteTabId = deleteTab.id;
      await loadWorker(deleteTabId);
  };
  const abandonHandover = async () => {
    const retiringAt = Date.now();
    await retireHandoverBeforeFallback(fastHandover);
    fallbackRetirementMs += Date.now() - retiringAt;
    deleteTabId = null;
    handoverOwnership = false;
    reused = null;
    status = null;
  };
  const validateDeleteStatus = observed => {
    const actualProfile = normalizeProfileName(observed?.profileName || '');
    if (!observed?.isMyAdsPage || !observed?.isProjectsTab) throw new Error('Phase 4 konnte die Ansicht „Meine Anzeigen“ / PROJECTS nicht eindeutig bestätigen.');
    if (!actualProfile) throw new Error('Das aktuell angemeldete Kleinanzeigen-Konto konnte für Phase 4 nicht eindeutig erkannt werden.');
    if (expectedProfile.toLocaleLowerCase('de-DE') !== actualProfile.toLocaleLowerCase('de-DE')) {
      throw new Error('Das aktuell angemeldete Kleinanzeigen-Konto entspricht nicht dem Inventarprofil der Quellanzeige.');
    }
  };
  try {
    if (fastHandover) {
      const admissionStarted = Date.now();
      try {
        if (typeof reloadAutomationTab === 'function' && typeof assertPlatformAccessAllowed === 'function') {
          await assertPlatformAccessAllowed({ operation: 'renewal-phase4-handover' });
          const persisted = await assertHandoverSessionCurrent(session, attemptState, resetGeneration, expectedProfile);
          const claim = await fastHandover.claim({ session: persisted, expectedProfile, attemptState, resetGeneration });
          handoverAdmissionMs = Date.now() - admissionStarted;
          if (claim) {
            handoverOwnership = true;
            deleteTabId = claim.tabId;
            claimAgeMs = claim.ageMs;
            if (!await claim.checkCurrent()) throw Error('handover-owner-or-tab-changed');
            const before = await sendTabRequestWithBootstrap(deleteTabId, { type: 'MY_ADS_STATUS', includeDocumentIdentity: true });
            assertHandoverProfile(before, expectedProfile);
            if (!validHandoverDocument(before, MY_ADS_PROJECTS_URL) || before.documentIdentity !== claim.previousDocumentIdentity) throw Error('handover-old-document-changed');
            await assertPlatformAccessAllowed({ operation: 'renewal-phase4-handover-reload' });
            assertResetGeneration(resetGeneration, 'renewal-phase4-handover-reload');
            if (!await claim.checkCurrent()) throw Error('handover-owner-or-tab-changed');
            assertResetGeneration(resetGeneration, 'renewal-phase4-handover-reload');
            reloadCount++;
            const reloadStarted = Date.now();
            try {
              await reloadAutomationTab(deleteTabId, { bypassCache: true });
              await loadWorker(deleteTabId);
            } finally { reloadMs = Date.now() - reloadStarted; }
            const fresh = await sendTabRequestWithBootstrap(deleteTabId, { type: 'MY_ADS_STATUS', includeDocumentIdentity: true });
            assertHandoverProfile(fresh, expectedProfile);
            if (!validHandoverDocument(fresh, MY_ADS_PROJECTS_URL) || fresh.documentIdentity === claim.previousDocumentIdentity) throw Error('handover-fresh-document-unproven');
            if (!await claim.checkCurrent()) throw Error('handover-owner-or-tab-changed');
            assertResetGeneration(resetGeneration, 'renewal-phase4-handover-after-reload');
            reused = { ...claim, documentIdentity: fresh.documentIdentity };
            status = fresh;
            handoverReason = 'fresh-reload-confirmed';
          }
        }
      } catch (error) {
        if (handoverSafetyError(error) || isNonRetryableRenewalSafetyError(error)) throw error;
        handoverReason = ['handover-owner-or-tab-changed', 'handover-old-document-changed', 'handover-fresh-document-unproven'].includes(error?.message)
          ? error.message : 'pre-dispatch-preparation-failed';
      }
      if (handoverAdmissionMs === null) handoverAdmissionMs = Date.now() - admissionStarted;
      if (!reused) await abandonHandover();
    }
    if (!reused) await createFreshDeleteWorker();


    await logDiagnostic('info', 'RENEWAL_PHASE4_ATOMIC_PREVERIFY_DELETE_STARTED', {
      renewalId: session.renewalId,
      sourceAdId: session.sourceAdId,
      newAdId: session.newAdId,
      attempt: attemptState?.attempt || null,
      maxAttempts: renewalMaxPhaseAttempts(session),
      attemptId: attemptState?.attemptId || null,
      safetyModel: 'same-fresh-worker-full-scan-before-delete',
      workerPreparation: reused ? 'handover-fresh-reload' : 'fresh-worker'
    }, {
      module: 'background',
      operation: 'renewal-phase-4',
      context: sessionCorrelationContext(session, { renewalId: session.renewalId, adId: session.sourceAdId, workerTabId: deleteTabId })
    }).catch(() => {});

    status ||= await sendTabRequestWithBootstrap(deleteTabId, { type: 'MY_ADS_STATUS' });
    validateDeleteStatus(status);
    if (reused) {
      // Recheck the durable candidate and account, and the exact transferred
      // owner after every asynchronous preparation step. Before dispatch only,
      // an invalidated tab may be retired in favor of a new worker.
      await assertPlatformAccessAllowed({ operation: 'renewal-phase4-handover-dispatch' });
      await assertHandoverSessionCurrent(session, attemptState, resetGeneration, expectedProfile);
      if (!await reused.checkCurrent()) {
        handoverReason = 'late-owner-or-tab-changed';
        await abandonHandover();
        await assertPlatformAccessAllowed({ operation: 'renewal-phase4-handover-fallback' });
        await assertHandoverSessionCurrent(session, attemptState, resetGeneration, expectedProfile);
        await createFreshDeleteWorker();
        status = await sendTabRequestWithBootstrap(deleteTabId, { type: 'MY_ADS_STATUS' });
        validateDeleteStatus(status);
        await assertHandoverSessionCurrent(session, attemptState, resetGeneration, expectedProfile);
      }
    } else if (fastHandover) {
      // A fallback does not waive the durable evidence bound to this offer.
      await assertHandoverSessionCurrent(session, attemptState, resetGeneration, expectedProfile);
      await assertPlatformAccessAllowed({ operation: 'renewal-phase4-handover-fallback-dispatch' });
    }
    const preparation = { reused: Boolean(reused), reason: handoverReason, claimAgeMs, reloadCount, reloadMs, handoverAdmissionMs, fallbackRetirementMs,
      workerCreations, workerNavigations, workerCreationsAvoided: reused ? 1 : 0, preparationMs: Date.now() - started,
      freshness: reused ? 'new-document-after-reload' : 'fresh-worker' };
    // Diagnostics are not an authorization input; don't insert an awaited
    // diagnostic operation between the final owner check and destructive IPC.
    void logDiagnostic('info', fastHandover ? 'RENEWAL_FAST_WORKER_HANDOVER' : 'RENEWAL_PHASE4_DELETE_WORKER_PREPARED', preparation,
      { module: 'background', operation: 'renewal-phase-4', context: sessionCorrelationContext(session) }).catch(() => {});
    try {
      assertResetGeneration(resetGeneration, 'renewal-phase4-before-delete');
      if (typeof onDispatch === 'function') onDispatch();
      deletion = await sendTabRequestWithBootstrap(deleteTabId, {
        type: 'DELETE_OWN_AD_BY_ID',
        expectedProfileName: expectedProfile,
        ...(reused ? { expectedDocumentIdentity: reused.documentIdentity } : {}),
        adId: String(session.sourceAdId),
        correlation: correlationContext(session)
      });
    } catch (error) {
      if (!isPhase4DeleteTransportInterruption(error)) throw error;
      transportInterrupted = true;
      await logDiagnostic('info', 'RENEWAL_SOURCE_DELETE_TRANSPORT_INTERRUPTED', {
        renewalId: session.renewalId,
        sourceAdId: session.sourceAdId,
        newAdId: session.newAdId,
        attempt: attemptState?.attempt || null,
        maxAttempts: renewalMaxPhaseAttempts(session),
        attemptId: attemptState?.attemptId || null,
        message: String(error.message || error).slice(0, 600),
        interpretation: 'delete-outcome-unknown-verify-independently'
      }, {
        module: 'background',
        operation: 'renewal-phase-4',
        context: sessionCorrelationContext(session, { renewalId: session.renewalId, adId: session.sourceAdId, workerTabId: deleteTabId })
      }).catch(() => {});
    }

    if (!transportInterrupted && confirmationNotTriggered(deletion, session.sourceAdId)) {
      // Retire this worker before admitting a fresh attempt. No additional
      // close or remote request on the normal successful path.
      const close = await closeDeleteWorker();
      deleteTabId = null;
      if (close?.closed !== true && close?.alreadyGone !== true) {
        throw new Error('Lösch-Worker konnte nach fehlender Bestätigung nicht eindeutig geschlossen werden.');
      }
      return { deletion, transportInterrupted, confirmationNotTriggered: true };
    }
    return { deletion, transportInterrupted };
  } finally {
    if (deleteTabId) await closeDeleteWorker().catch(() => {});
  }
}

async function finishRenewalReplacement(message, internalHandover = null) {
  const renewalId = String(message?.renewalId || '');
  if (!renewalId) throw new Error('Renewal-ID fehlt.');
  if (replacementInFlight.has(renewalId)) throw Object.assign(Error('Ein Austausch dieses Renewals läuft bereits.'), { code: 'KR_RENEWAL_REPLACEMENT_IN_FLIGHT' });
  replacementInFlight.add(renewalId);
  try {
  const fastHandover = message?.automatic === true && message?.verificationOnly !== true && message?.massBatchRetry !== true && message?.type !== 'FINISH_RENEWAL_REPLACEMENT' ? internalHandover : null;
  const resetGeneration = captureResetGeneration();
  await assertMassRenewalManualActionAllowed(message);
  assertResetGeneration(resetGeneration, 'renewal-phase4-start');
  const renewals = await readRenewalSessions();
  const session = renewals[renewalId];
  if (!session) throw new Error('Renewal-Vorgang wurde nicht gefunden.');
  if (session.localAbandonAt) throw new Error('Der Austausch wurde lokal verworfen oder wird verworfen.');
  if (legacyOutcomeBlocked(session)) throw Object.assign(new Error('Der frühere Löschvorgang ist ungeklärt. Bitte beide Anzeigen unabhängig prüfen; keine erneute Löschung.'), { code: 'KR_LEGACY_OUTCOME_UNRESOLVED' });
  let readOnlyResolutionRequired = String(session.stage || '').startsWith('source-delete')
    || Boolean(session.sourceDeleteTransportInterrupted || session.sourceDeleteAction
      || session.sourceDeleteVerificationPendingAt || session.sourceDeletedAt);
  // A read-only recovery consent must never be widened by a stale UI snapshot.
  if (message?.verificationOnly === true && !readOnlyResolutionRequired) {
    throw new Error('Der Status der Anzeige hat sich geändert. Bitte das Inventar aktualisieren und die Aktion erneut prüfen.');
  }
  const explicitPhase4Retry = message?.type === 'FINISH_RENEWAL_REPLACEMENT' || message?.massBatchRetry === true;
  if (explicitPhase4Retry && session.phase4AttemptsExhaustedAt && !renewalPhaseAttemptAvailable(session, 4)) {
    resetRenewalPhaseAttempts(session, [4]);
    session.phase4AttemptsExhaustedAt = null;
    session.lastError = null;
    await persistRenewalSession(session);
    await logDiagnostic('info', 'RENEWAL_PHASE4_EXPLICIT_RETRY_RESET', {
      renewalId,
      sourceAdId: session.sourceAdId,
      newAdId: session.newAdId,
      maxAttempts: renewalMaxPhaseAttempts(session),
      source: message?.massBatchRetry === true ? 'mass-batch-retry' : 'user-action'
    }, { module: 'background', operation: 'renewal-phase-4', context: sessionCorrelationContext(session, { renewalId, adId: session.sourceAdId }) }).catch(() => {});
  }
  if (String(session.status || '') !== 'verified' && String(session.stage || '') !== 'replacement-ready' && !String(session.stage || '').startsWith('source-delete')) {
    throw new Error('Austausch kann nur für einen vollständig verifizierten Renewal-Kandidaten abgeschlossen werden.');
  }
  const source = await getInventory(session.sourceInventoryId);
  const candidate = await getInventory(session.skeletonInventoryId);
  if (!source) throw new Error('Quell-Inventareintrag wurde lokal nicht gefunden; der 30-Tage-Papierkorb kann nicht sicher erstellt werden.');
  if (!candidate) throw new Error('Verifizierter Renewal-Kandidat wurde lokal nicht gefunden.');
  if (!/^\d+$/.test(String(session.sourceAdId || '')) || !/^\d+$/.test(String(session.newAdId || candidate.adId || ''))) throw new Error('Quell- oder Ziel-Anzeigen-ID ist ungültig.');
  if (String(candidate.adId || '') !== String(session.newAdId || '')) throw new Error('Kandidat und Renewal-Sitzung besitzen unterschiedliche neue Anzeigen-IDs.');

  const run = await getBulkRunState().catch(() => null);
  if (run?.status === 'running' || run?.retryAdId) throw new Error('Der Austausch kann während einer laufenden Erfassung oder einer einzelnen Wiederholung nicht abgeschlossen werden.');

  const expectedProfile = normalizeProfileName(source?.profileName || candidate?.profileName || '');
  if (!expectedProfile) throw new Error('Die Quellanzeige besitzt keinen bestätigten Profilbezug; Phase 4 wird aus Sicherheitsgründen nicht ausgeführt.');

  if (fastHandover) {
    if (typeof assertPlatformAccessAllowed === 'function') await assertPlatformAccessAllowed({ operation: 'renewal-phase4-handover-admission' });
    if (readOnlyResolutionRequired || renewalAttemptState(session, 4).attempt > 0) await retireHandoverBeforeFallback(fastHandover);
    else fastHandover.assertOrigin({ session, expectedProfile, resetGeneration });
  }
  assertResetGeneration(resetGeneration, 'renewal-phase4-before-pending');

  // A prior dispatch may have succeeded even without a reply or persisted result.
  // Persist the existing pending marker together with the existing pre-dispatch write:
  // a worker restart (or the generic failure handler resetting the stage) cannot erase it.
  session.status = 'verified';
  session.stage = 'source-delete-started';
  session.lastError = null;
  session.autoReplacementFailedAt = null;
  session.sourceDeleteVerificationPendingAt ||= new Date().toISOString();
  await persistRenewalSession(session);

  const windowId = await normalBrowserWindowId();
  let verification = null;
  let deletion = session.sourceDeleteAction || null;
  let deleteTransportInterrupted = Boolean(session.sourceDeleteTransportInterrupted);
  let lastError = null;

  while (renewalPhaseAttemptAvailable(session, 4)) {
    const previousAttempt = renewalAttemptState(session, 4).attempt;
    if (previousAttempt > 0) await delay(renewalPhaseRetryDelayMs(previousAttempt + 1));
    const attemptState = await logRenewalPhaseAttemptStarted(session, 4, 'RENEWAL_PHASE4_ATTEMPT_STARTED', 'renewal-phase-4', {
      safetyModel: 'atomic-preverify-delete-independent-postverify'
    });

    try {
      let shadowMeasurement = null;
      if (!readOnlyResolutionRequired) {
        // DELETE_OWN_AD_BY_ID already performs a fresh full-pagination scan in this
        // worker before it can resolve a delete control. If the source is already
        // absent, it performs no delete action. This makes preverify + delete atomic
        // in one fresh worker while preserving the independent post-delete full scan.
        const result = await preverifyAndTriggerRenewalSourceDeleteAttempt(session, expectedProfile, windowId, attemptState, resetGeneration, () => {
          // Only a failure proven to precede dispatch may retry the destructive path.
          readOnlyResolutionRequired = true;
        }, previousAttempt === 0 ? fastHandover : null);
        assertResetGeneration(resetGeneration, 'renewal-phase4-after-delete');
        if (result.confirmationNotTriggered === true) {
          // A complete reply from this attempt and retired worker prove no
          // final click. Keep the durable pending marker until terminal
          // persistence: a restart during retry remains verification-only.
          readOnlyResolutionRequired = false;
          await logDiagnostic('warning', 'RENEWAL_SOURCE_DELETE_CONFIRMATION_NOT_TRIGGERED', {
            renewalId, sourceAdId: session.sourceAdId, attempt: attemptState.attempt,
            attemptId: attemptState.attemptId, reason: 'dialog-timeout'
          }, { module: 'background', operation: 'renewal-phase-4', context: sessionCorrelationContext(session, { renewalId, adId: session.sourceAdId }) }).catch(() => {});
          throw new Error('Nach dem Löschklick erschien keine eindeutige Löschbestätigung. Keine finale Löschaktion ausgelöst.');
        }
        deletion = result.deletion || deletion || null;
        deleteTransportInterrupted = deleteTransportInterrupted || Boolean(result.transportInterrupted);

        session.stage = 'source-delete-verification-pending';
        session.sourceDeleteAction = deletion || null;
        session.sourceDeleteTransportInterrupted = deleteTransportInterrupted;
        session.sourceDeleteVerificationPendingAt = new Date().toISOString();
        await persistRenewalSession(session);

        await logDiagnostic('info', 'RENEWAL_SOURCE_DELETE_VERIFICATION_PENDING', {
          renewalId,
          sourceAdId: session.sourceAdId,
          newAdId: session.newAdId,
          attempt: attemptState.attempt,
          maxAttempts: renewalMaxPhaseAttempts(session),
          attemptId: attemptState.attemptId,
          actionTriggered: result.deletion?.actionTriggered ?? null,
          alreadyAbsentCandidate: result.deletion?.alreadyAbsentCandidate ?? null,
          transportInterrupted: Boolean(result.transportInterrupted),
          page: result.deletion?.page ?? null,
          pagesScanned: result.deletion?.pagesScanned ?? null,
          localEvidence: result.deletion?.localEvidence || null,
          feedbackType: result.deletion?.feedback?.type || null,
          feedbackMethod: result.deletion?.feedback?.method || null
        }, {
          module: 'background',
          operation: 'renewal-phase-4',
          context: sessionCorrelationContext(session, { renewalId, adId: session.sourceAdId })
        }).catch(() => {});
        shadowMeasurement = await observeFreshSourceDeletion(session, attemptState, resetGeneration, result);

      } else {
        await logDiagnostic('info', 'RENEWAL_SOURCE_DELETE_READONLY_RECOVERY', {
          renewalId, sourceAdId: session.sourceAdId, newAdId: session.newAdId,
          attempt: attemptState.attempt, transportInterrupted: deleteTransportInterrupted,
          interpretation: 'prior-dispatch-possible-verify-only'
        }, {
          module: 'background', operation: 'renewal-phase-4',
          context: sessionCorrelationContext(session, { renewalId, adId: session.sourceAdId })
        }).catch(() => {});
      }

      let proof = await qualifyPrimaryHttpProof(session, attemptState, resetGeneration, expectedProfile, shadowMeasurement);
      if (!proof) {
        try {
          proof = await verifyRenewalSourceAbsenceFresh(session, expectedProfile, windowId, attemptState, 'post-delete');
        } catch (error) {
          await logSourceDeleteShadowComparison(session, attemptState, shadowMeasurement, null, error);
          throw error;
        }
        await logSourceDeleteShadowComparison(session, attemptState, shadowMeasurement, proof, null);
      }
      assertResetGeneration(resetGeneration, 'renewal-phase4-before-promotion');
      verification = proof;

      if (verification?.verified) break;
      const pageText = verification?.foundPage ? ` (gefunden auf Seite ${verification.foundPage})` : '';
      if (verification?.foundPage || verification?.evidence === 'source-still-present') {
        throw new Error(`Quellanzeige ist nach der Löschaktion weiterhin in „Meine Anzeigen“ vorhanden${pageText}. Keine erneute automatische Löschung; bitte beide Anzeigen prüfen.`);
      }
      throw new Error(`Löschung der Quellanzeige ist noch nicht sicher nachgewiesen${pageText}. Keine erneute automatische Löschung; bitte beide Anzeigen prüfen.`);
    } catch (error) {
      if (error?.r2ShadowSafetyStop) throw error;
      // Do not write a stale local copy over a reset, platform-stop or changed
      // origin tombstone. The already persisted pending marker remains safe.
      if (fastHandover && ['KR_EMERGENCY_RESET_GENERATION_CHANGED', 'KR_PLATFORM_ACCESS_RESTRICTED', 'KR_HANDOVER_ORIGIN_CHANGED'].includes(error?.code)) throw error;
      verification = null;
      lastError = error;
      session.stage = 'source-delete-retry-pending';
      session.lastError = String(error.message || error).slice(0, 800);
      await logRenewalPhaseAttemptFailed(session, 4, 'RENEWAL_PHASE4_ATTEMPT_FAILED', 'renewal-phase-4', error, {
        deleteTransportInterrupted
      });
      if (handoverSafetyError(error) || isNonRetryableRenewalSafetyError(error) || !renewalPhaseAttemptAvailable(session, 4)) break;
    }
  }

  if (!verification?.verified) {
    const error = lastError || new Error('Phase 4 konnte innerhalb der konfigurierten Versuche nicht sicher abgeschlossen werden.');
    session.status = 'verified';
    session.stage = 'replacement-ready';
    session.lastError = String(error.message || error).slice(0, 800);
    session.sourceDeleteVerificationFailedAt = new Date().toISOString();
    session.phase4AttemptsExhaustedAt = new Date().toISOString();
    session.sourceDeleteTransportInterrupted = deleteTransportInterrupted;
    // A proven pre-dispatch failure or explicit pre-confirmation timeout has no uncertain mutation.
    if (!readOnlyResolutionRequired) delete session.sourceDeleteVerificationPendingAt;
    await persistRenewalSession(session).catch(() => {});
    await logDiagnostic('error', 'RENEWAL_REPLACEMENT_FAILED', {
      renewalId,
      sourceAdId: session.sourceAdId,
      newAdId: session.newAdId,
      stage: session.stage,
      message: session.lastError,
      ...renewalAttemptDetails(session, 4)
    }, {
      module: 'background',
      operation: 'renewal-phase-4',
      context: sessionCorrelationContext(session, { renewalId, adId: session.sourceAdId })
    }).catch(() => {});
    throw error;
  }

  const primaryReceipt = primaryHttpReceipts.get(session);
  if (verification.evidence==='explicit-deleted-http-legacy') {
    if (!primaryReceipt) throw primaryHttpStop('frischer HTTP-Nachweis fehlt');
    await assertPrimaryHttpBinding(session,primaryReceipt,'source-delete-verification-pending');
  }
  session.stage = 'source-delete-verified';
  session.sourceDeletedAt = new Date().toISOString();
  session.sourceDeleteEvidence = verification.evidence || null;
  session.sourceDeleteVerificationPages = verification.pagesScanned ?? null;
  session.sourceDeleteTransportInterrupted = deleteTransportInterrupted;
  session.phase4AttemptsExhaustedAt = null;
  session.lastError = null;
  await persistRenewalSession(session);

  await logDiagnostic('info', 'RENEWAL_SOURCE_DELETE_VERIFIED', {
    renewalId,
    sourceAdId: session.sourceAdId,
    newAdId: session.newAdId,
    evidence: verification.evidence || null,
    pagesScanned: verification.pagesScanned ?? null,
    actionTriggered: deletion?.actionTriggered ?? null,
    alreadyAbsentCandidate: deletion?.alreadyAbsentCandidate ?? null,
    transportInterrupted: deleteTransportInterrupted,
    ...renewalAttemptDetails(session, 4)
  }, {
    module: 'background',
    operation: 'renewal-phase-4',
    context: sessionCorrelationContext(session, { renewalId, adId: session.sourceAdId })
  }).catch(() => {});

  if (deleteTransportInterrupted) {
    await logDiagnostic('info', 'RENEWAL_SOURCE_DELETE_TRANSPORT_INTERRUPTION_VERIFIED', {
      renewalId,
      sourceAdId: session.sourceAdId,
      newAdId: session.newAdId,
      pagesScanned: verification.pagesScanned ?? null,
      interpretation: 'expected-navigation-interruption-independently-verified'
    }, {
      module: 'background',
      operation: 'renewal-phase-4',
      context: sessionCorrelationContext(session, { renewalId, adId: session.sourceAdId })
    }).catch(() => {});
  }

  if (primaryReceipt) await assertPrimaryHttpBinding(session,primaryReceipt,'source-delete-verified');
  const promoted = await promoteRenewalCandidateAtomic(session);
  const latestRenewals = await readRenewalSessions();
  delete latestRenewals[renewalId];
  await writeRenewalSessions(latestRenewals);

  const fills = await readFillSessions().catch(() => ({}));
  let fillsChanged = false;
  for (const [fillId, fill] of Object.entries(fills)) {
    if (String(fill?.renewalId || '') === renewalId) {
      delete fills[fillId];
      fillsChanged = true;
    }
  }
  if (fillsChanged) await writeFillSessions(fills);

  const notice = await setAppNotice({
    id: crypto.randomUUID(),
    kind: 'success',
    event: 'renewal-replacement-completed',
    title: session.publicAvailabilityPending === true ? 'Neu inseriert – Bald Online' : 'Neu inseriert',
    text: session.publicAvailabilityPending === true ? 'Austausch abgeschlossen · öffentlich noch nicht verfügbar' : 'Die neue Anzeige wurde geprüft und die alte Anzeige entfernt.',
    renewalId,
    renewalMode: normalizeRenewalMode(session.renewalMode),
    sourceAdId: session.sourceAdId,
    newAdId: session.newAdId,
    trashInventoryId: promoted.trashInventoryId || session.sourceInventoryId,
    trashExpiresAt: promoted.trashExpiresAt || null
  });

  const targetTabCleanup = await closeCompletedRenewalTargetTab(session);

  await logDiagnostic('info', 'RENEWAL_REPLACEMENT_COMPLETED', {
    renewalId,
    renewalMode: normalizeRenewalMode(session.renewalMode),
    sourceInventoryId: session.sourceInventoryId,
    sourceAdId: session.sourceAdId,
    newInventoryId: promoted.inventoryId,
    newAdId: session.newAdId,
    trashInventoryId: promoted.trashInventoryId || session.sourceInventoryId,
    trashExpiresAt: promoted.trashExpiresAt || null,
    targetTabClosed: Boolean(targetTabCleanup?.closed),
    targetTabCleanupReason: targetTabCleanup?.reason || null,
    deleteTransportInterrupted,
    phase4Attempt: renewalAttemptState(session, 4).attempt
  }, {
    module: 'background',
    operation: 'renewal-phase-4',
    context: sessionCorrelationContext(session, { renewalId, adId: session.newAdId })
  }).catch(() => {});

  broadcastInventoryChanged('renewal-replacement-completed', {
    renewalId,
    renewalMode: normalizeRenewalMode(session.renewalMode),
    sourceInventoryId: session.sourceInventoryId,
    sourceAdId: session.sourceAdId,
    inventoryId: promoted.inventoryId,
    newAdId: session.newAdId,
    trashInventoryId: promoted.trashInventoryId || session.sourceInventoryId,
    trashExpiresAt: promoted.trashExpiresAt || null
  });
  if (session?.massBatchId) await markMassRenewalItemSucceeded(session, { inventoryId: promoted.inventoryId, adId: session.newAdId }).catch(() => false);

  return {
    completed: true,
    renewalId,
    inventoryId: promoted.inventoryId,
    adId: session.newAdId,
    trashInventoryId: promoted.trashInventoryId || session.sourceInventoryId,
    trashExpiresAt: promoted.trashExpiresAt || null,
    targetTabClosed: Boolean(targetTabCleanup?.closed),
    notice,
    deleteTransportInterrupted
  };
  } finally { replacementInFlight.delete(renewalId); }
}

      return Object.freeze({
        removeReplacementReadyLocal, recoverEmergencyResetCandidateAtomic, promoteRenewalCandidateAtomic, renewalTargetTabStillOwned, renewalPublishedTargetTabStillOwned,
        closePublishedRenewalTargetTab, retirePublishedRenewalTargetTab, closeCompletedRenewalTargetTab,
        verifyRenewalSourceAbsenceFresh, preverifyAndTriggerRenewalSourceDeleteAttempt, finishRenewalReplacement
      });
    }
  });
  globalThis.KRDeps?.register?.('KRRemoteDeleteReplacementService', API);
  if (typeof module !== 'undefined' && module?.exports) module.exports = API;
})();
