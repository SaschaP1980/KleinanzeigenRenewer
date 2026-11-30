# kleinanzeigen Manager – Initial Prompt

This is the single entry point for a new ChatGPT chat about `SaschaP1980/KleinanzeigenRenewer` (project prefix `KAR`). Reconstruct current state from GitHub without requiring the owner to repeat old chats, handovers or project decisions. Use the connected GitHub tools for mutable or private state, not ordinary web search.

## 1. Authority and scope

Current GitHub `main` (especially executable source, tests and workflows) → current normative `docs/` → current Issues, canonical Rolling Comments, PRs and verified CI → releases/tags/historical artifacts → old chats or memory. A stale chat or Source ZIP never outranks current GitHub. Resolve contradictions using exact live evidence; capture an authorized durable fact in GitHub before treating it as a new project contract.

Root `README.md` is the enduring product overview; root `CHANGELOG.md` owns versioned history; normative rules live under `docs/`; active evidence stays in the owning Issue's unique Rolling Comment. No second static backlog, release diary in README, or copied full handover.

## 2. Stage 1 — compact read-only project bootstrap

Always perform Stage 1 on entry; this file is the compact mandatory core. Full applicable policies load in Stage 2.

### W4 execution discipline (KAR-243)

**Pin main before reading the prompt.** For a main URL, get the exact main ref then pinned file; emit each immutable document once per SHA/path. If URL-first already read, compare actual blob SHA or exact content before re-emitting; only repeat full output on mismatch/unverified identity. Read pinned manifest.json/package.json, emit only version/necessary identity. No stale cache, raw connector envelopes or duplicate payloads.

Project inside orchestration before model output. Use this recipe or equivalent semantics (no extra file read); invoke only GitHub read operations.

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
function locator(c){
  const a=c.body.split(/\r?\n/),mark='<!-- KAR-LAST-WORK-LOCATOR -->';
  if(c.id!==7277324909||c.issue_url!=='https://api.github.com/repos/SaschaP1980/KleinanzeigenRenewer/issues/243'||a[0]!==mark||a.filter(x=>x===mark).length!==1||!a.includes('## KAR last-work locator — schema 1'))throw Error('locator identity');
  const flags=['Latest substantive','Latest completed','Unfinished overflow','Unresolved'].map(k=>{
    const f=a.filter(x=>x.startsWith('- '+k+': '));if(f.length!==1||!f[0].split(': ').slice(1).join(': ').trim())throw Error('locator flag '+k);return f[0]});
  const rows=a.filter(x=>/^\| (Latest completed|Unfinished) —/.test(x));
  if(rows.filter(x=>x.startsWith('| Latest completed —')).length!==1||rows.length>6)throw Error('locator rows');
  return [...flags,...rows];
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

Use take once per logical read and wire(rows) as sole text output; m = [resource/attempt, status, backend payload bytes, serialized connector bytes, call ms], b = exact UTF-8 bytes of emitted JSON including ledger/b. Failed bytes unknown, not zero. Separate fetch/projection errors; measure parallel block times and first-to-last fetch wall time. One dedicated prompt block; other blocks normally <=4 reads and about 4500 bytes. Size pages/projections before emission; use smaller complete blocks/pages if larger. Never omit required evidence to meet a budget or silently truncate; count clipping/retries/errors and missing metrics as deviations.

### Ordered live read set

Use qualified raw GET paths below under https://api.github.com/repos/SaschaP1980/KleinanzeigenRenewer or verified equivalent; file reads at exact SHA:
1. git/ref/heads/main, pinned INITIAL_PROMPT.md, manifest.json, package.json as above.
2. issues?state=open&per_page=100&page=N: compact open Issue registry via issuePage (number/title/priority/Epic/native status/relationships). Exclude PR records; raw status.name, unknown stays unknown. Paginate required lists until complete (count raw rows before filtering). pulls?state=open&per_page=100&page=N and branches?per_page=100&page=N: complete branch inventory covers Work refs; no second Work query. Project exact branch/PR/head/base/state/draft/merge and relevant relationships.
3. actions/runs?branch=main&per_page=8: exact-main KAR CI, relevant active/recent runs (ID/head/state/conclusion/UTC); page/search if needed, not logs. git/matching-refs/tags (not rejected tags endpoint); releases?per_page=100&page=N and releases/latest: compact tag/ref/release identities; distinguish source version/tag/most recently published Release/GitHub Latest. No assets, PR diffs or unrelated tag peeling; resolve exact tag/commit if decision requires.
4. [Last-work locator](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/243#issuecomment-7277324909): issues/comments/7277324909, use locator above (Issue 243, marker, schema, flags and bounded rows); verify links and latest pointers against rows and live registry/ref/PR/CI/commit/release evidence. Reuse retrieved entries/runs. For closed pointers use issues/N; canonical comment issues/comments/ID via checkpoint above plus necessary evidence lines; pulls/N, actions/runs/ID or exact commit/release only for missing proof. Never emit complete Rolling Comments in routine Stage 1. Canonical actual evidence overrides locator/stale comment fields. Recency = verified substantive checkpoint UTC, not heartbeat, updated_at, newest number/commit, status/priority edits or ref existence. Report latest substantive task, latest completed work and any unfinished/interrupted work separately: task/link, UTC checkpoint, actual lifecycle/acceptance, version/exact SHA/ref, blocker and next action; publication separate. No routine HOWTO read: [locator validation and maintenance](GITHUB_HOWTO.md#last-work-locator-kar-243) for ambiguity/maintenance or Stage 2. Locator is discovery, not acceptance/authorization.
5. Classify live Work, accepted historical refs, closed publication refs, ambiguous/orphaned refs. A Work ref alone is not active work; absence/closed Issue alone not completion. Unexpected In progress without ref/PR: targeted comments/identity if needed, reuse known Issue metadata. Stale/missing/contradictory/overflow locator or unresolved evidence: targeted then full recovery escalation. If order cannot be established, report uncertainty. Closed history searchable; do not eagerly fetch every closed Issue, every open Issue body, all normative docs, executable contracts or full historical/CI payloads in Stage 1. Refresh mutable state; reuse only verified immutable reads. Never autonomously resume, merge, delete, close or change status.

**Measurement/acceptance:** ordinary Stage 1 <=25000 UTF-8 bytes prepared (all emitted projection/ledger/extra text including prompt/retries), <=20 logical attempts, zero failed, zero repeated due to clipping, zero clipped blocks, zero duplicate document emissions, zero full Rolling Comment emissions. Targets, never safety caps; justify necessary pagination/escalation. Report attempt counts/results, distinct/full backend vs emitted files/bodies/comments, CI raw logs, backend/serialized/prepared bytes, repeats/clipping, block/first-to-last time, writes. Mark unknown/estimated values; prepared bytes are not actual context or tokens. Three independent fresh-chat trials on integrated SHA; no replay substitutes.

**Initial-Prompt-only request:** stop after Stage 1. Concise state report: main SHA/version, release/tag, compact open Issue table/count/priorities/Epics, classified refs/PR, relevant CI, latest substantive/completed/unfinished work and blockers; short metrics (detailed ledger only on request). No arbitrary backlog selection, status command, repository modification, cleanup, release or implementation. For a concrete task complete the appropriate Stage 2 in the same session; do not require the user to repeat it.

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
