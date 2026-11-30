# kleinanzeigen Manager – Initial Prompt

This is the single entry point for a new ChatGPT chat about `SaschaP1980/KleinanzeigenRenewer` (project prefix `KAR`). Reconstruct current state from GitHub without requiring the owner to repeat old chats, handovers or project decisions. Use the connected GitHub tools for mutable or private state, not ordinary web search.

## 1. Authority and scope

Current GitHub `main` (especially executable source, tests and workflows) → current normative `docs/` → current Issues, canonical Rolling Comments, PRs and verified CI → releases/tags/historical artifacts → old chats or memory. A stale chat or Source ZIP never outranks current GitHub. Resolve contradictions using exact live evidence; capture an authorized durable fact in GitHub before treating it as a new project contract.

Root `README.md` is the enduring product overview; root `CHANGELOG.md` owns versioned history; normative rules live under `docs/`; active evidence stays in the owning Issue's unique Rolling Comment. No second static backlog, release diary in README, or copied full handover.

## 2. Stage 1 — compact read-only project bootstrap

Always perform Stage 1 on entry, even with a concrete task. This file is the mandatory compact core governance/safety entry point; Stage 2 routes load full applicable policies.

### W4 execution discipline (KAR-243)

**Pin main before reading the prompt.** For a main URL, get the exact main ref first, then fetch this file directly at that SHA; output only its content once. If already read URL-first, verify actual blob SHA or exact content against the pinned file in orchestration; emit a second full copy only if different or identity cannot be established. Emit each immutable document once per verified SHA/path; no stale cache. Read manifest.json and package.json at the same SHA, project only version/necessary identity metadata. Never dump connector envelopes, raw REST responses or duplicate content.

**Project inside orchestration before model output.** A connector may still retrieve full backend bodies. Use this self-contained JavaScript recipe or exactly equivalent semantics, not an extra file read. Only GitHub read operations as call arguments; count every call, even failures. No tool write in Stage 1.

~~~javascript
// KAR_STAGE1_W4
const B=s=>encodeURIComponent(s).replace(/%[0-9A-F]{2}/g,'x').length;
const issuePage=xs=>xs.filter(i=>!i.pull_request).map(i=>[
  i.number,i.title,(i.labels??[]).map(l=>typeof l==='string'?l:l.name)
    .filter(l=>/^(priority:|epic\b)/i.test(l)),i.status?.name??null,
  i.parent_issue_url??null,i.sub_issues_summary?.total??null,i.milestone?.number??null]);
function checkpoint(c,n,id){
  const root='https://api.github.com/repos/SaschaP1980/KleinanzeigenRenewer/issues/';
  const lines=c.body.split(/\r?\n/),mark='<!-- KAR-ROLLING-COMMENT -->';
  const end=lines.indexOf('### Chat origin'),h=lines.slice(0,end);
  if(c.id!==id||c.issue_url!==root+n||lines[0]!==mark||
     lines.filter(x=>x===mark).length!==1||end<0)throw Error('canonical identity');
  function field(k){const pre='**'+k+':** ',a=h.filter(x=>x.startsWith(pre));
    if(a.length!==1||!a[0].slice(pre.length).trim())throw Error('missing/ambiguous '+k);
    return a[0].slice(pre.length);}
  if(field('Canonical comment ID')!==String(id)||
    field('Issue')!=='[KAR-'+n+'](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/'+n+')')
    throw Error('canonical issue/comment mismatch');
  return [id,...['Agent-State','Current phase','Last safe checkpoint','Next action',
    'Work branch / exact head','Target version / class'].map(field)];
}
async function take(id,call,project){
  const t=Date.now();let r;
  try{r=await call()}catch(e){return {m:[id,'fetch-error',null,null,Date.now()-t],e:String(e.message??e).slice(0,200)}}
  const p=r?.result?.content??r?.result??r;
  const m=[id,'ok',B(typeof p==='string'?p:JSON.stringify(p)),B(JSON.stringify(r)),Date.now()-t];
  try{return {m,d:project(p,r)}}catch(e){m[1]='projection-error';return {m,e:String(e.message??e).slice(0,200)}}
}
function wire(rows){const o={rows,b:0};for(;;){const s=JSON.stringify(o),n=B(s);if(n===o.b)return s;o.b=n}}
~~~

Use take for each logical read; project parsed REST content or file content/identity; emit only wire(rows) as text. Ledger m = [resource/attempt ID, status, backend payload bytes, serialized connector bytes, call elapsed ms]; b counts the exact UTF-8 bytes of the emitted JSON string including ledger and b field. Failed fetch bytes are unknown, not zero. Distinguish projection failure from fetch failure. Measure block start/end separately (parallel calls overlap), first-to-last fetch wall time and extra output bytes. One dedicated prompt block; other blocks normally at most four logical reads and about 4500 emitted bytes. Size pages/projections before emission, keep safely below actual tool output limits. If larger, use smaller complete projections/pages or justified escalation; never omit required evidence to meet a budget, never silently truncate. A clipped block is a deviation, not PASS; retain attempt counts and unavailable metrics.

### Ordered live read set

Use qualified raw REST GET paths under https://api.github.com/repos/SaschaP1980/KleinanzeigenRenewer (or equivalent verified reads), and exact-SHA file reads:
1. git/ref/heads/main; pinned INITIAL_PROMPT.md, manifest.json, package.json as above.
2. issues?state=open&per_page=100&page=N: complete compact open Issue registry via issuePage (number/title/priority/Epic/native status/relationships). Exclude PR records. Native status comes from raw status.name; unknown is not a fabricated status. Paginate required lists until complete; count raw page rows before filtering. pulls?state=open&per_page=100&page=N and branches?per_page=100&page=N: one complete branch inventory covers Work refs; no duplicate Work-only query. Project branch/PR identity, exact head/base, state and draft/merge disposition; inspect relevant relationships.
3. actions/runs?branch=main&per_page=8: find exact-main KAR CI, relevant active runs and summaries (ID, name, head SHA, state/conclusion, evidence UTC); page/search if needed, not full CI logs. git/matching-refs/tags (not rejected tags-list endpoint); releases?per_page=100&page=N and releases/latest: compact tag/ref and release identities, source version, existing tag, most recently published Release vs GitHub Latest. No assets, PR diffs or unrelated annotated tag peeling; resolve exact tag/commit if needed for a decision.
4. Read the [last-work locator](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/243#issuecomment-7277324909) via issues/comments/7277324909. Verify exact ID, owning Issue 243, distinct marker <!-- KAR-LAST-WORK-LOCATOR -->, schema 1, links, latest substantive/completed pointers, bounded unfinished rows (at most five) and overflow/unresolved flags. Emit only relevant rows/flags. Verify against live Issue/status/ref/PR/CI/commit or release evidence; reuse registry entries and runs already retrieved. For referenced closed Issues use issues/N; for canonical checkpoints use issues/comments/ID and checkpoint above, adding only exact relevant evidence lines when necessary. Use pulls/N, actions/runs/ID or exact commit/release reads only for missing relevant proof. Full Rolling Comments may be retrieved by the connector but must not be emitted in routine Stage 1. Canonical evidence wins over locator/stale comment fields. Recency is actual substantive checkpoint UTC, not updated_at, newest number/commit, status/priority edits, heartbeat or ref existence. Report latest substantive task, latest completed work and any unfinished/interrupted work separately: task/link, checkpoint UTC, actual lifecycle/acceptance, version and exact SHA/ref when applicable, blocker and next safe action. The latest published Release is separate. There is no routine HOWTO read: these read-side locator rules suffice for ordinary discovery; use [locator validation and maintenance](GITHUB_HOWTO.md#last-work-locator-kar-243) for ambiguity/maintenance or Stage 2. Locator is not authority, acceptance proof or authorization.
5. Classify live Work, accepted historical references, closed publication refs and ambiguous/orphaned refs from actual evidence. A Work ref alone is not active work; absence or closed Issue alone is not completion. An unexpected In progress without ref/PR may require targeted comments/identity inspection; do not reread its full Issue just to repeat known registry metadata. If locator stale, incomplete, missing, contradictory, overflowed or required evidence does not fit, expand targeted evidence, then full recovery if necessary. If order cannot be established, report uncertainty. Keep closed history searchable; do not eagerly fetch every closed Issue, every open Issue body, all normative documents, executable contracts or full historical/CI payloads in Stage 1. Refresh mutable state; reuse only actually verified immutable reads. Do not autonomously resume, merge, delete, close or change statuses.

**Acceptance and measurement:** ordinary unambiguous Stage 1 target <=25000 UTF-8 bytes prepared for model output (all emitted GitHub/projection/ledger text, including prompt and retries), <=20 logical attempts, zero failed, zero repeated due to clipping, zero clipped blocks, zero duplicate document emissions, zero full Rolling Comment emissions. Targets, not safety caps; paginate/escalate as required and record why. Measure actual attempts (success/fetch-error/projection-error, duplicate/repeat, clipping), distinct/full backend files/bodies/comments vs emitted full items, CI raw logs, backend and serialized bytes and prepared-output proxy, block and first-to-last time, writes. Label missing/estimated data explicitly; prepared bytes are not actual context or token usage; no token claim without telemetry. For qualification run three independent fresh-chat trials on the same integrated SHA using these metrics; no simulation counts as native chat acceptance.

**Initial-Prompt-only request:** stop after Stage 1. Return a concise state report (one compact registry table and short status/continuity summary, not full logs, archive inventories or diagnostic narratives): main SHA, product version, release/tag state, open Issue count/priorities/Epics, classified Work/PR state, latest relevant CI, latest substantive/completed/unfinished work and blockers. Include short metrics; detailed per-attempt ledger and deviations on request. No arbitrary backlog selection, status command, repository modification, branch cleanup, release or implementation. For a concrete task supplied together with this prompt, complete the appropriate Stage 2 in the same session; do not require the user to repeat the request.

## 3. Stage 2 — mandatory task-scoped bootstrap

Before substantive task planning, implementation, recovery or release, load the complete evidence and normative rules applicable to the selected scope:

- Read the selected Issue body and all comments in full (including its unique canonical Rolling Comment if present), exact main/Work/PR refs, actual native status, dependencies, applicable Epic/predecessor and relevant closed Issues/comments. For non-Issue work establish explicit task scope and exact durable evidence. Review the relevant section of `CHANGELOG.md`. A status, locator or summary does not replace these reads.
- For substantive implementation, read [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [DEVELOPMENT_GUIDELINES.md](DEVELOPMENT_GUIDELINES.md) and [GITHUB_HOWTO.md](GITHUB_HOWTO.md) in full. Read the complete [Rolling Comment template](templates/WORK_PATH_ROLLING_COMMENT.md) for Issue-backed work. For other tasks read applicable full normative sections/documents; expand to the full documents when a decision depends on their context.
- For changes subject to CI/build/packaging/release, read [RELEASE_PROCESS.md](RELEASE_PROCESS.md) and the applicable executable contracts at exact SHA: `.github/workflows/kar-work-pr.yml`, `.github/workflows/kar-ci.yml`, `.github/workflows/kar-release.yml`, `scripts/coverage-gate.sh`, `scripts/package.py`, `tests/e2e/README.md`, `tests/e2e/gold-v1.21.15.json`, and any relevant additional workflows/scripts. Release tasks require full release/safety/native/coverage evidence; read actual exact-SHA CI outcomes and packaging/asset identity rather than relying on summaries.
- Read affected source/tests, current applicable coverage/architecture closure evidence (including relevant `architecture-progress-*.json` and current contracts), safety boundaries, historical decisions and regressions. Use targeted retrieval and compact evidence output, not selective omission of necessary evidence. Expand scope whenever uncertainty, dependencies, cross-cutting risk or safety require it.
- Reconstruct interrupted Work first: current main, full Issue and canonical comment, exact Work HEAD or verified absence, PR, directly verified referenced CI and last safe checkpoint. Never retry an ambiguous write blindly; read back state first. Full bootstrap (all normative documents, executable contracts, complete open bodies, closed index and relevant history, all active recovery evidence) is the escalation path for ambiguous/broad or cross-cutting tasks. Do not proceed when a required fact or safety contract is unresolved.
- Re-read main immediately before any consequential write; if it advanced, refresh affected basis and evidence. Re-read mutable Issue/ref/PR/CI/locator state as appropriate and verify every consequential write. Reuse unchanged exact-SHA documents only when actually read; do not substitute stale summaries.

See [GitHub How-To — Bootstrap](GITHUB_HOWTO.md#bootstrap) for decision routing, compact retrieval and scenario examples. Stage 1 does not grant authorization or weaken Stage 2, test, recovery, release or safety gates.

## 4. Core development and continuity contracts

Two product development paths only (no Candidate layer). **Fast Path — Patch / Hotfix:** bounded correction on freshly verified main; Issue optional, no Work branch/PR required, focused RED→GREEN for confirmed bugs and applicable mandatory gates. Issue-backed Fast Path still requires the canonical Rolling Comment. **Work / PR Path — Feature / Minor / Major:** Issue → complete Rolling Comment BOOTSTRAP and readback → `work/KAR-N` → development/checkpoints → PR → exact-head KAR Work PR GREEN → authorized merge/acceptance/cleanup → release only when authorized. Never create Work before the canonical comment readback. Apply the actual docs-only policy in Development Guidelines §9; no automatic product version bump for governance changes.

**One coherent technical/product outcome = one Issue.** Use internal phases/Waves, approximately 15 minutes focused work plus approximately 5 minutes verification/recovery buffer, not Issue deadlines or excuses to skip gates. Intermediate PRs use `Refs #N`; final closing reference only for complete acceptance. Preserve historical evidence and final verified branch retirement policy. New GitHub-facing writing is English; every actual Issue title starts with its actual `[KAR-N]` prefix (not PRs); do not rewrite historic closed Issue bodies. Owner directs scope, implementation, merge, release and account actions; agent handles authorized routine GitHub operations with readback, not fabricated success or unsupported unattended execution.

Native status: discussion/planning stays Backlog; authorized implementation requires In progress before substantive work. Read raw `status.name`; the live-qualified KAR-234 adapter accepts only fresh exact owner comments `/kar-status start` or `/kar-status backlog` for authorized lifecycle transitions. Follow [native status procedure](GITHUB_HOWTO.md#native-issue-status-kar-234), correlate actual Issue/comment/run and structured PASS, independently read status, reconcile uncertainty; no surrogate labels, no paused-work demotion, no status-only authorization.

Use exactly one Issue comment with `<!-- KAR-ROLLING-COMMENT -->`, the full normative template and visible Work-Chat-ID. During active Issue-backed work update and read back that same comment **at least every three minutes** and immediately after meaningful milestones, failures and phase changes; record verified UTC, exact refs/run IDs, blockers and next action. Use WAITING_FOR_GITHUB only for observed queued/running runs, never premature GREEN. Keep the [last-work locator](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/243#issuecomment-7277324909) current at verified substantive checkpoints (including non-Issue work), acceptance and safe interruption, after canonical evidence readback; do not advance substantive recency for heartbeat or unrelated metadata alone. Follow its maintenance rules; Stage 1 never updates it. No promise of background work or heartbeats after session ends.

## 5. Hard engineering, safety and quality invariants

Clean Code/SOLID; explicit state ownership, cohesive narrow public contracts, DRY shared rules not superficial similarity, no new Chrome IPC boundary merely for modularization. Test public observable behavior; characterize before refactoring; confirmed defects require focused failing regression on unfixed basis, smallest fix and same test GREEN. Preserve all applicable quality gates.

- Fail-closed live Account/Profile binding, global insertion/workflow locks and exact Ad-ID-bound replacement/deletion; independent proof before source retirement; unknown outcome never silently replayed.
- No unsafe `.submit()` or `requestSubmit()` bypass; exact title/template/scalar verification, paid-insertion guards and worker/tab recovery.
- Local trash retention 10/30/60/90/180/360 days or indefinite (legacy default 30 days); explicit consent for destructive changes; preserve inventory/images/profiles and integrity.
- Stable Chrome extension identity, no real Kleinanzeigen mutation from hosted CI; Dynamic Public Function Coverage = **100%**, line/branch/architecture no-regression, exact package/browser/native gates when applicable. Generation 2.x Baseline First and excluded updater/P8 scope remain in [Project Context](PROJECT_CONTEXT.md).
- No release or live account action without separate owner authorization. Carry hardware-specific Gold lines separately into relevant release/recovery records (reference PC 61.277 s total / 20.426 s average; old PC 110.340 s / 36.771 s; each 3/3 success, zero warnings/errors; v1.23.20_c1). Never average them or compare unlike hardware as equivalent.

GitHub Issue registry: [open](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues?q=is%3Aissue%20state%3Aopen), [closed](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues?q=is%3Aissue%20state%3Aclosed), [all](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues?q=is%3Aissue). Historical decisions remain searchable. Do not create a static shadow backlog.
