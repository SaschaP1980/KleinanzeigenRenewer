# KAR GitHub How-To & Recovery

## Documentation destinations

For each GitHub implementation, route stable product narrative, supported workflows and installation requirements to root `README.md`; **all version-specific changes** to root `CHANGELOG.md`; durable technical procedures and architecture to `docs/`; and in-progress work, exact commit/PR/CI SHA evidence and recovery checkpoints to the owning Issue's unique Rolling Comment. GitHub Release notes record only actually published artifact identity and highlights, not a substitute changelog. Never add new patch/release diaries to README. The existing coverage gate runs `tests/kar170-documentation-contract.cjs` as a lightweight anti-regression. See `docs/DEVELOPMENT_GUIDELINES.md` §12 for the normative ownership rule.

## Bootstrap

The external [W5 startup launcher](BOOTSTRAP_START.md) precedes the first GitHub read; [INITIAL_PROMPT.md](INITIAL_PROMPT.md) is the canonical pinned governance entry point. Use its two-stage contract; a new session can recover from GitHub alone without eagerly ingesting unrelated history.

For configuration, scoped capability fallbacks and recovery scenarios, consult the [DevOps operational runbook](DEV_OPS.md) during task-scoped Stage 2 as applicable; do not expand ordinary Stage 1 reads.

**Stage 1** is read-only and compact: exact current main and pinned Initial Prompt, version metadata, paginated compact open Issue registry, relevant Epic/status/PR/ref/CI metadata, tags/Releases, classification of Work refs and the last-work locator. Verify relevant pointers and escalate uncertainty. For Initial-Prompt-only requests stop after the concise state report. Closed history remains searchable; no eager complete closed index or open bodies/logs in Stage 1.

**Stage 2** is mandatory for the selected task before substantive planning/implementation/recovery/release. Load full selected Issue/comments and canonical Rolling Comment, exact refs and actual CI evidence, applicable normative documents/executable contracts, affected source/tests, safety/coverage/architecture, related Epic, dependencies and historical decisions. Follow the specific routes in INITIAL_PROMPT; escalate to full bootstrap for broad, cross-cutting or ambiguous work. Never use compact summaries as substitutes for required source evidence.

| Scenario | Stage 1 discovery | Stage 2 or escalation before action |
| --- | --- | --- |
| Initial Prompt only | Compact live state, last-work pointers and verified classifications | Stop read-only; targeted ambiguity verification only |
| Concrete new Issue | Same compact state; identify owner-selected task | Full selected Issue/comments, applicable docs/contracts/tests and exact dependencies |
| Interrupted active Work | Identify exact ref/PR and checkpoint pointer; no automatic resume | Full Issue/Rolling Comment, actual Work HEAD/PR/CI evidence, reconcile drift; resume only as authorized |
| Historical branches with closed Issues/draft PRs | Classify from exact Issue/ref/PR and acceptance/archive evidence; flag mismatch | Full targeted evidence if ambiguous or cleanup/recovery requested; never delete from discovery |
| No Work branches | Still recover last substantive/completed/unfinished tasks via locator and exact evidence | Missing ref is not acceptance; inspect relevant closed or interrupted branchless work |
| Release or safety-critical task | Distinguish source/tag/Release, actual CI and native acceptance pointers | Full applicable safety, release/build/CI/source/test/native evidence and authorization; expand uncertain boundaries |

Use compact tool projections at retrieval (number/title/priority/status, SHA/IDs/status/conclusion), not full unrelated bodies or logs in the assistant context. Where a connector returns a full response anyway, project before exposing it; distinguish retrieved backend payload from returned context projection and do not claim token savings from an unmeasured proxy. Paginate required registries, cache only actually read immutable content keyed by SHA/path during the current context, and refresh mutable state before consequential writes. Read full required documents/Issue/comments in Stage 2, but emit only relevant evidence excerpts/metrics for the current decision. A complete scan remains available when safe classification requires it.

### W4 execution discipline — implemented by W5 runner

W4 independent trial proved ad hoc model orchestration can violate pinning and projection even when the rules are correct. W5 moves the exact projection helpers into [kar243-stage1.cjs](../scripts/kar243-stage1.cjs) and uses the [external launcher](BOOTSTRAP_START.md) before the first read. The launcher measures pin and runner retrieval, checks the owner-approved Git blob, then executes the runner with a read-only path adapter. No automatic execution of a changed blob. The orchestration environment is not a security sandbox; the approved identity is the trust boundary. The runner verifies the ordinary read set, emits the pinned prompt once plus strict metadata and bounded current checkpoint fields, excludes historical ledger lines and computes the prepared-output proxy before emission. It returns ESCALATE on missing/contradictory/oversize/unsupported evidence or attempt budget; do not treat this as completion. Continue targeted read-only verification as necessary, never omit evidence to meet the budget. A legacy URL-first read or host clipping is a deviation, not W5 qualification. No routine extra HOWTO read. The ordinary targets remain <=25000 prepared UTF-8 bytes, <=20 attempts, zero failed/repeated/clipped reads, duplicate document emissions or complete Rolling Comment outputs; report missing telemetry and any external calls separately. Actual independent fresh-chat trials (three) on integrated exact main remain required. Stage 2 and all owner authorization/quality contracts remain unchanged.

Do not use a local Source ZIP as a newer authority than Git.

## Last-work locator (KAR-243)

The single explicitly mutable [last-work locator comment](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/243#issuecomment-7277324909) belongs to KAR-243 as DevOps discovery infrastructure. It is not the Issue's canonical Rolling Comment, not a second backlog or handover, and is intentionally maintained even after KAR-243 closes. The distinct marker is `<!-- KAR-LAST-WORK-LOCATOR -->`; never add the Rolling Comment marker to it or create additional locators. Do not edit historical Issue bodies or other historical comments for this purpose.

### Read and verify

- Fetch the exact locator comment by ID 7277324909; verify its Issue, unique marker, schema 1 and links. Read the latest substantive and latest completed pointers separately and reconcile bounded unfinished rows against live compact Issue/status/ref/PR metadata. Read compact canonical evidence for each relevant pointer: actual checkpoint timestamp, Issue lifecycle/acceptance, exact version and SHA/ref (when applicable), PR/run or commit/release identity, blocker and next action. The canonical Issue/commit/PR/CI/release evidence wins over locator text, and stale fields inside a historical comment do not override independently verified actual closure/CI.
- Recency is the UTC of a verified substantive development, validation, release, owner-authorized substantive decision or durable non-Issue task checkpoint, not Issue updated_at, new backlog intake, priority/status/label edits, heartbeat, automated comment, arbitrary newest commit or branch existence. A heartbeat may refresh verification but must not advance substantive recency. A branch deletion must not erase the task: follow the preserved commit/PR/tag and canonical comment. Keep completed, unfinished/interrupted and most recently published Release distinct.
- Show a compact summary even with no Work refs. Missing/stale/malformed locator, contradictory state, missing exact evidence, concurrent updates, an unexpected active status/ref/PR, or overflow requires targeted verification and escalation. Search relevant closed Issues, actual commit/PR/CI/release evidence, canonical comments and archived refs as needed; full bootstrap if necessary. Do not guess order or completion. A read-only session never fixes a locator or changes task state.

### Maintain at substantive boundaries

- The agent performing an explicitly authorized task owns its pointer, not unrelated workstreams. After writing and reading back the canonical checkpoint (or independently verifying a non-Issue commit/CI/release or explicitly authorized durable administrative record), refresh the locator after each meaningful substantive checkpoint, acceptance/closure and safe interruption. Record the actual evidence UTC, not the locator edit time. If interruption precedes any durable checkpoint, report that limitation; do not invent non-Issue activity from chat memory. No timer-only locator update, new commit, Issue or branch is required.
- Keep the heading/schema and a bounded table: latest substantive points to a recorded task row; one latest completed row; at most five unfinished rows (including stopped/blocked work). Each row has task title and Issue link or durable non-Issue evidence link, actual substantive checkpoint UTC, canonical evidence link(s), lifecycle/acceptance state, version/exact SHA/ref when applicable, blocker and exact next safe action. Reuse a task row as its checkpoint advances. Record an explicit unresolved/overflow flag (with count or unknown) rather than silently dropping unfinished work; use live registry and targeted evidence to recover additional streams. Keep the locator under approximately 6 KiB; never copy full Issue bodies, Rolling Comments, logs or backlog lists.
- Before a locator write re-pin main and freshly read the locator and relevant mutable evidence, merge only the authorized task row while preserving newer verified checkpoints and unrelated rows; compare actual checkpoint times, not edit time. When a task completes remove it from unfinished and replace latest completed only if its actual substantive completion is newer. If an older task checkpoint is written later, it must not displace a newer verified latest substantive/completed record. Use actual evidence to resolve ties or mark ambiguity. Read back the exact saved body and verify relevant canonical pointers. Serialize writers where possible; the connector comment update has no atomic CAS. If a race, readback mismatch or drift occurs, re-read/reconcile rather than blindly retry; mark unresolved in the canonical evidence and report limitations. This is a bounded recovery locator, not a lock or guaranteed exhaustive activity journal.
- Authorized branchless/non-Issue work uses the same pointer with exact durable commit/CI/release or authorized administrative evidence, not a synthetic Issue. An owner-authorized read-only analysis may be reported in chat; without authorization to persist it and actual durable evidence it cannot be claimed as the latest durable substantive task. A pure Initial-Prompt-only request never mutates the locator.
- Initial population was verified against KAR-234 completion and KAR-243 characterization. Pre-initialization history is not exhaustively indexed. If this locator is unavailable, targeted GitHub evidence remains authoritative; never invent or silently recreate a missing anchor. Future repair needs explicit scope and readback.

## GitHub Issues are the backlog

There is no competing in-memory/local backlog after GitHub migration. Stage 1 queries the compact open Issue registry. Stage 2 searches/reads relevant closed Issues for implemented/declined historical decisions and full selected open Issue bodies/comments. Closed Issues remain searchable and readable for regressions and follow-up. Broad/ambiguous scope escalates to the full closed index and full relevant evidence, not a second static backlog.

For a concrete task, read its Issue body and all comments in full. For an Epic step, also read the parent Epic and relevant predecessor Issue(s).

## One Issue per outcome; timeboxed internal Waves

**One coherent technical/product outcome = one Issue.** Use one numbered Issue as the active execution, scope, dependency and acceptance record for its coherent feature, defect or technical/security objective. The Issue may carry many **internal** phases/Waves, sessions, commits, tests and PRs. The former `one new GitHub Issue for each <=15-minute Wave` pattern is **retired**; timeboxing does not grant reason to create child Issues.

- **Work chunk budget:** plan a bounded implementation/checkpoint of up to approximately **15 minutes** of active work and about **5 minutes** for verification, CI latency and safe recovery. These are continuity planning targets, **not** an Issue duration limit, deadline, achievement claim or permission to omit mandatory tests.
- **Internal Wave contract:** inside the **same Issue**, record each phase's scope, specific dependencies, checklist/acceptance, exact tested SHA, previous RED/GREEN, observed CI status, risk/unknowns and next action. Reuse its single `<!-- KAR-ROLLING-COMMENT -->` recovery record; keep that record updated/read back after meaningful steps and at least every three minutes while actively executing.
- **Safe interruption:** if the session, CI or scope exceeds the chunk budget, checkpoint the live branch/ref/PR and all actual results, mark `STOPPED` or `BLOCKED`, and resume another chunk **within the same Issue**. Never manufacture GREEN, force incomplete work through CI, or create a new Issue as a timeout workaround.
- **Multiple PRs:** for genuinely distinct reviewable checkpoints inside one Issue, retain active work on the issue-bound `work/KAR-N` branch and one canonical comment. Use `Refs #N` for **nonfinal** PRs; it must not imply Issue closure. `Closes #N`, `Fixes #N` and `Resolves #N` are reserved for a final PR whose merge is eligible to close the Issue. Repository auto-delete may remove the head even after an intermediate merge; verify the accepted checkpoint and durable history, and resume the same open Issue from the verified appropriate base if needed. Each PR still requires real exact-head Work PR CI and distinct readback; do not imply that a successful intermediate PR satisfies final acceptance.
- **New Issue decision:** only create an Issue for an independently valuable feature, reproducible defect, materially separate ownership/lifecycle/priority/scope or a specific owner request. A new chat, longer estimate, internal Wave or test failure **alone** never justifies a new Issue. An Epic may coordinate distinct independent product deliverables, but a single technical goal should not be represented as a chain of timebox child Issues.
- **Historical projects:** old multi-Issue graphs (for example KAR-24 and its old KAR-25–37 Waves) are preserved as searchable evidence, not new policy. Do not automatically close, merge, retitle or delete unrelated historical work. Only an expressly authorized, lossless migration may consolidate a named legacy stack; KAR-141 governs KAR-99's 19 specifically named children.
- **CI/recovery waits:** CI and service waits can exceed the estimate. Record actual status, keep active heartbeats while working, and do not promise unattended continuation without separately supported and authorized automation.

No timebox overrides account/Ad-ID safety, the test-first RED→GREEN contract, exact Work PR/main CI, the approved ZIP/version contract, genuine native acceptance or release authorization.


## English-only GitHub and Issue identity

GitHub-facing text is **English by default and required for new or edited material**: Issue/PR titles and bodies, canonical Rolling Comments, commit messages, process documentation, workflow names, diagnostic release notes and GitHub metadata. Do not translate code literals, stable product identifiers, URLs, technical identifiers, proper nouns or user-facing product UI strings when their semantics would change.

Every actual GitHub Issue has exactly one leading numbered title identity: `[KAR-N] <English descriptive title>` for an ordinary Issue, or `[EPIC-N] <English descriptive title>` for an Epic. N is the Issue's own actual GitHub number, not a separate Epic sequence. Never combine or repeat numbered identity markers, even with different numbers. Use actual assigned labels for type and priority rather than redundant secondary title tags: for example, use the existing `bug`, `enhancement`, `dev-ops` or applicable priority label instead of `[BUG]`, `[FEATURE]`, `[DEV_OPS]` or `[VERY HIGH]`. Only omit a redundant marker if the equivalent label is actually assigned. Preserve meaningful technical scope (UI, architecture, PoC, historical Epic references such as EPIC-REF-003) in descriptive English when no equivalent actual label exists; do not invent, merge or delete labels to simplify titles. After creation, read back the assigned number, correct and independently verify the title. PRs share the number sequence but are not Issue-title targets. The shared read-only `scripts/kar-issue-title.cjs` validates exact identity and description, rejects duplicate numbered markers and deliberately skips PR records; Work PR admission uses that same validator and independently verifies the owning Issue, and Fast authorization checks the actual Issue number and excludes PRs before invoking it. Permanent title, Work and Fast tests run in the mandatory coverage gate. The title rule does not rename the project, internal `work/KAR-N` branches, Rolling Comment headings/Issue links, Work-Chat-IDs, locator identities, build markers, commands or archive tags. Parent/child relationships use actual GitHub Issue numbers. Historical titles (including unnumbered legacy `[EPIC]` markers) remain readable; no automatic historical retitling or closed-body/comment rewrite. The executable validator checks identity syntax, not whether the owner chose the correct Issue type or whether the prose is English; determine type from the authorized scope/relationships, and validate label assignments and prose separately. Historical migration evidence: [KAR-26](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/26), [KAR-27](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/27).

New or edited Issue bodies use English; any translation/retitling of existing Issues requires separate authorized scope, with exact readback and preservation of historical evidence. Closed Issue bodies and comments remain unchanged. Preserve technical facts, links and historical comments; do not repeat retired historical migrations automatically.

## Owner-directed, agent-operated GitHub workflow

The owner directs priorities, acceptance and explicit authorizations through Issues/chat. The agent handles routine GitHub creation, reading, editing, labeling, branch/PR/CI work, supported workflow dispatch, merge, cleanup and closure end-to-end **without instructing the owner to perform routine GitHub UI steps**. Use the connected GitHub tools first and confirm every consequential write by reading it back; if a required operation is not exposed, evaluate a narrowly scoped, auditable GitHub-native action with minimum permissions. Record actual technical blockers transparently; do not invent successful operations, broaden tokens/permissions, bypass branch/CI/safety checks or silently delegate work to the owner.

Issue-directed autonomy does **not** preauthorize a GitHub Release, account mutation, new product scope, unsupported unattended execution or a weakening of owner approval gates. A ChatGPT session cannot continue running GitHub work after the interactive run ends unless separately supported/authorized automation is configured.

## Native Issue status (KAR-234)

- For an existing Issue, independently read raw REST GET `/repos/SaschaP1980/KleinanzeigenRenewer/issues/<number>`, specifically `status.name`. The normalized connector Issue response may omit this native field; labels, Projects, assignments, PRs and close/reopen are not substitutes.
- **Qualified 2026-11-30:** [KAR-234](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/234) records actual scoped-token/default-branch fixture success for start, fresh repeated start/no-op and backlog on disposable [KAR-245](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/245). Independent raw status and unrelated metadata readback passed in every case. The adapter may be used for authorized productive transitions; the connector still has no direct native status write parameter. Retain the qualification gate for material changes to this mutation mechanism.
- When the owner authorizes actual implementation, read status first. If already In progress, no write is needed. If Backlog or an explicitly present raw `status: null` within the qualified W8a transition, use the connected owner identity to create a fresh top-level Issue comment whose entire body is exactly `/kar-status start`. For an explicitly authorized return of genuinely unstarted work from In progress to Backlog, use exactly `/kar-status backlog`. A pause or interrupted active session is not demotion authorization. Do not send unsupported review/Done/close/reopen commands or issue a command based on status alone. Read the actual comment back, verify author/ID/timestamp and correlate the actual default-branch workflow run, terminal success and `ISSUE_STATUS_RESULT` PASS containing matching Issue/comment IDs, before/status/changed. Independently re-read raw status and preserve acceptance evidence in the one canonical Rolling Comment. The command comment is not a second Rolling Comment.
- The restricted [workflow](../.github/workflows/kar-issue-status.yml) and [handler](../scripts/kar_issue_status.py) accept only created, unedited owner commands on open non-PR Issues in this repository; max age 900 seconds, no future timestamps or reruns, exact author identity and live Issue/comment checks, source/target allowlist, bounded scan rejecting superseded commands and conservative observed timestamp drift guard. The job uses only built-in token, contents: read and issues: write, status-only PATCH, independent GET and metadata parity; no arbitrary command/path, PAT or product actions. Same-Issue concurrency serializes running jobs but GitHub can cancel pending jobs and does not guarantee FIFO. No status compare-and-swap or durable replay ledger; simultaneous manual changes, deleted commands, same-second updates and duplicate first-attempt delivery have residual limitations. Coordinate quiescence; re-read state before issuing a new command. Do not claim exactly-once/global transaction semantics.
- **Legacy initialization (KAR-24 W8a), live-qualified:** distinguish explicit raw REST `status: null` from absent or malformed status. Explicit null is accepted only for a fresh authorized `/kar-status start`, with all owner/Issue/command/drift guards, strict PATCH response, independent In progress readback and unrelated metadata parity. `/kar-status backlog` cannot initialize null. The owner separately authorized bounded first use on KAR-24 because a disposable explicit-null fixture could not be created; [actual run 46895645935](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46895645935) and independent readback verified `before: null`, `changed: true`, matching command and Issue, and In progress. This qualifies the narrow transition; it is not permission to probe productive backlog items, invent a fixture, broaden permissions or use close/reopen as a workaround. See [DevOps evidence](DEV_OPS.md#native-issue-status-adapter--kar-234).
- If missing/malformed/unsupported status (other than the qualified explicit-null start), blocked delivery, permission, stale/changed input, timeout, failure or ambiguous response: fail closed, do not rerun or blindly retry. Inspect actual run and raw Issue status/metadata, record blocker, and use an explicitly authorized manual native status adjustment only if necessary; independently verify its result. Do not use productive backlog items to qualify automation. A separate disposable fixture and main integration require their respective owner authorizations. Status never overrides normal acceptance or release/safety gates.

## Branch naming

Issue-backed Work branch:

`work/KAR-<GitHub Issue number>`

Do not use the LBS or RHC prefixes.

A Work branch may only be created after the canonical Issue Rolling Comment exists and has been read back.

## Canonical Rolling Comment

Template:

`docs/templates/WORK_PATH_ROLLING_COMMENT.md`

Marker:

`<!-- KAR-ROLLING-COMMENT -->`

Exactly one marked comment belongs to an active Issue-backed development run. Update it in place.

The current workflow enforces a core subset mechanically; the full template is the normative recovery contract.

## Connector/write discipline

For GitHub connector/API work:

1. read the object/ref first;
2. pin the expected SHA/state;
3. perform one bounded mutation;
4. read the result back;
5. reconcile before retrying after any timeout/error.

Examples:

- branch movement: use expected SHA/lease where supported;
- merge: require expected PR head SHA;
- comment edit: re-fetch the comment after update;
- Issue close: re-fetch state and closure result;
- uncertain create/write: GET/search before retrying.

Never overwrite concurrent GitHub work by assumption.

## Recovery after stream/chat interruption

For Fast Path:

1. read current `main`;
2. inspect latest commits/diff;
3. read any owning Issue if one exists;
4. inspect relevant failed/running CI;
5. determine whether the intended atomic change already landed before retrying.

For Work/PR Path:

1. read current `main`;
2. read Issue;
3. locate the one `KAR-ROLLING-COMMENT`;
4. read Work branch exact head;
5. read PR exact head/base/state if present;
6. read referenced CI run/jobs/logs;
7. compare all SHAs to the Rolling Comment;
8. continue from the last verified safe checkpoint;
9. update/read back the same Rolling Comment before the next consequential write.

## Issue lifecycle

### New Feature / Minor / Major

- create Issue;
- write clear objective/scope/non-goals/acceptance;
- instantiate Rolling Comment;
- read it back;
- create Work branch;
- develop/PR;
- close only after acceptance/merge and any release/native requirement that belongs to that Issue is actually complete; use a nonclosing PR reference when closure is not yet eligible;
- verify actual final Work branch absence and safely retire the matching ref if it remains; record/read back the final canonical Rolling Comment. A closed Issue with cleanup pending is not a fully completed Work lifecycle. See [the mandatory completion gate](DEVELOPMENT_GUIDELINES.md#mandatory-branch-lifecycle-and-no-debris-completion-gate).

### Regression of completed Issue

If a defect is a direct regression or incomplete implementation of a closed Issue, prefer reopening that original Issue when it remains the correct owner. Record the new root cause and corrective evidence there instead of creating disconnected history.

### Independent new defect

A narrow Patch/Hotfix may be Issue-less. If an Issue is created, use the Rolling Comment contract.

## Pull Requests

Work/PR changes target `main`.

Before merge verify:

- PR belongs to the matching `work/KAR-N`;
- Issue is correct;
- Rolling Comment contains exact current PR HEAD;
- PR body references the exact Issue with `Refs #N` for an intermediate nonclosing checkpoint or `Closes #N` / `Fixes #N` / `Resolves #N` only for a final accepted result;
- complete diff is expected;
- `KAR Work PR` is genuinely GREEN;
- no unresolved review/CI blocker remains;
- `main` has not changed in a way that invalidates the work;
- automatic head deletion must not discard required unique history: verify the exact head, merge method/preservation and active dependencies before the merge; do not proceed if necessary durable preservation is unresolved.

Use expected-head merge protection where supported.

## Actions

KAR intentionally minimizes workflows.

- `KAR Work PR`: Issue/Rolling contract + runtime/safety/coverage + package smoke.
- `KAR CI`: autonomous read-only workflow on every push to `main` (and optional manual dispatch); full runtime/safety/100% public-function coverage and architecture gates, Chrome ZIP integrity and packaged browser E2E against local fixtures. No tag, GitHub Release, source ZIP publication or live-account mutation. The workflow is intentionally cancellable on a newer `main` push; only actually completed GREEN runs count as evidence.
- `KAR Release`: explicitly owner-authorized workflow_dispatch release verification/package/E2E/publication with exact main/version/product PR inputs. Never automatically published from `KAR CI`.
- `KAR owner release dispatch`: restricted owner Issue-comment command for the connector gap; invokes only the existing official Release workflow after exact source/provenance/CI and authorization checks. See [Release Process](RELEASE_PROCESS.md#kar-259-exact-publication-admission-and-connector-compatible-dispatch).
- `Native Issue status command` (KAR-234): restricted created owner-comment adapter; live-qualified within its restricted scope (KAR-234). This is separate from build, PR, release and Issue closure.

**Autonomous correction loop:** On the Fast Path, an authorized GitHub-connected agent commits the smallest test-/source-corrective change to `main`; the resulting `push` event starts a fresh `KAR CI` run for the new SHA. Inspect that exact run and first failure, apply a bounded fix, commit and repeat until the complete hosted gate is GREEN. Do not rerun an old SHA-bound run after changing source. The agent cannot continue acting after the current interactive session ends unless separately scheduled/authorized. GitHub App push events must be confirmed by actual Actions evidence; do not equate a committed YAML trigger with a successfully launched run.

Publication is a distinct, owner-authorized step. A GREEN nonpublishing `KAR CI` run cannot implicitly authorize `KAR Release`.

Do not assume workflow success from YAML. Read the actual run, jobs and logs.

Do not create a second Candidate/Stage/Postrelease system unless an observed failure mode proves it is necessary.

## Permissions

Use the built-in `GITHUB_TOKEN` and explicit least-privilege workflow `permissions:`.

Do not introduce a long-lived PAT or broad secret merely to make the normal KAR release path work.

The current design does not require GitHub Actions to create/approve PRs.

## Source and releases

- Git is the source authority.
- Do not store new Source ZIPs in the repository.
- Do not attach Source ZIPs to KAR GitHub Releases.
- Published GitHub Release asset is the lean Chrome ZIP only.
- The same verified Chrome ZIP must also be committed under `main/release/kleinanzeigen-renewal-chrome-vX.Y.Z.zip`. A GitHub Release asset alone does **not** place a file into this directory. `scripts/archive-release-zip.sh` checks the published SHA-256/bytes, version, tag and single-asset identity and uses `git add -f` to override the global `*.zip` ignore for this path only.
- GitHub Actions pushes made with `GITHUB_TOKEN` may not trigger ordinary push CI. For automatic repository binary commits, dispatch `KAR CI` on the new main ref and require that actual run GREEN before marking acceptance.
- Keep its SHA-256 in release notes/evidence.

## Living-document rule

When engineering work establishes a new durable rule about:

- development path;
- safety boundary;
- architecture ownership;
- GitHub/recovery behaviour;
- release process;
- CI capability/limitation;
- performance Gold line;

update the appropriate file under `docs/` in the same workstream.

A fresh session that reads only GitHub must be able to recover the rule. Do not leave durable project knowledge only in chat memory.

## Branch retirement and no-debris policy (KAR-145 / KAR-24)

**Mandatory routine completion, not optional maintenance:** GitHub's verified `delete_branch_on_merge: true` may remove the Work head immediately at merge. For every final authorized Work/PR integration, record the exact merged PR/head, verify actual exact-main CI GREEN and Issue acceptance/closure, then independently check the final Work ref. Require exact-ref not-found (HTTP 404 with verified repository access) and branch inventory readback; if absent, no further mutation is needed. If still present at the expected SHA, perform the safe scoped retirement below and read back absence. If cleanup is blocked, retain and document the ref, exact SHA, reason and next action in the same canonical Rolling Comment; do not report the Work lifecycle fully complete. Final merge authorization covers safe routine retirement of that one matching Work ref (including the previously verified narrowly scoped temporary-helper mechanism and its cleanup if necessary); no new approval round is required for this ordinary case. It does not cover unrelated or historical/bulk deletion, creation of archival tags, broader permissions/settings, a novel mutation mechanism or release publication. Do not recreate an already retired final Work branch. A branchless Fast Path or docs-only update needs no new Work branch.

Automatic deletion and automatic Issue closure are event side effects, not completion evidence. Before merge ensure that required unique history has a durable reference even for squash/rebase; otherwise stop for preservation. Preserve active intermediate work, open/Draft PRs and dependencies. For intermediate merges, inspect auto-deletion and safely resume the same open Issue if its branch disappeared. Closed-unmerged temporary PRs and superseded branches can remain and require separately scoped cleanup. Never delete solely to demonstrate cleanup. Do not equate squash/rebase/patch-equivalent trees with commit ancestry.

- Inventory exact branch and tag SHAs, owning Issue and PR dispositions (including closed-unmerged PRs), open PR references, active Actions runs, branch protection, release identities and relevant archived ZIP path/blob identities. Record a scoped owner authorization and the precise deletion allowlist (the final merge authorization suffices for the one matching ordinary final Work ref; exceptional cleanup requires its own authorization). If a target is a main ancestor, its commits remain reachable; otherwise establish exact durable reachability through a verified peeled existing tag or an explicitly authorized minimal non-version archive tag. Identical final trees do not prove unique commit history is preserved.
- Recheck main and its actual exact-SHA GREEN CI, target heads, protection, durable references, and dependencies immediately before the operation. Fail closed on drift or ambiguous results. No deletion of main, unlisted refs, active work or unpreserved unique product history. Never force-move a branch to main and call it deletion.
- Direct connector ref deletion and tag creation were not exposed in the verified KAR-24 environment. A bounded GitHub-native alternative was proven: one-shot push-triggered workflow on an explicitly authorized temporary helper, exact repository/ref/parent/diff/authorization/first-attempt checks, built-in token with contents:write and only necessary read scopes, literal allowlist and explicit per-ref expected-SHA leases. Use `git push --atomic --force-with-lease=refs/heads/<branch>:<expected-sha> origin :refs/heads/<branch>` (one lease and deletion refspec per authorized target), never unconditional force, prune, mirror or broad ref patterns. For archive creation use explicit absent-ref leases and exact commit-to-tag refspecs, not overwrite or release publication. Validate actual runner capability and permission on a disposable fixture when not established. Dry-run alone is not proof of real mutation permission. If the safe alternative is unavailable, stop and document the blocker.
- Verify actual job logs/receipts and independent exact-ref 404 for every retired branch, complete before/after inventory, unchanged preserved tag/release identities and archive reachability. SHA leases guard the target refs, not a global metadata lock; coordinated quiescence and fresh pre/post checks are required. External unpublished consumers cannot be inferred. No retry until ambiguous results are reconciled.
- Temporary administrative helpers must not be merged into product main or left behind. Before retirement, demonstrate their unique changes are disposable tooling only, preserve actual execution evidence and exact identities in the owning Issue, explicitly authorize disposition, and verify exact absence after retirement. Do not archive disposable tooling merely to retain branch count. Do not claim immutable protection for archive tags absent a verified policy.

Verified operational evidence and configuration: [DEV_OPS.md](DEV_OPS.md#historical-branch-retirement--verified-operational-record). Broader KAR-24 governance/runbook acceptance is independent of branch cleanup.

The current normative scaffold is `docs/templates/WORK_PATH_ROLLING_COMMENT.md`. The executable `scripts/kar-work-pr-contract.cjs` is used by `KAR Work PR`; its positive and fail-closed regression tests are `tests/kar-work-pr-contract.cjs`. The validator requires the scaffold's **exact** field labels/headings, saved comment ID, issued Work-Chat-ID, open Issue, one marker, matching branch and PR HEAD, and an exact owning-Issue reference (`Refs #N` for intermediate integration; closing keywords only for eligible final acceptance). Do not maintain a separate independent list of legacy headings in the workflow.

For the narrowly reviewed historical omission recovery, see [Development Guidelines §4](DEVELOPMENT_GUIDELINES.md#4-work-chat-id). The exact base SHA owns admission policy; the PR's code is still tested by the mandatory exact-head technical jobs. Do not edit the historical marker to yes, accept a caller-provided authorization, or bypass a blocked formal PR.

## KAR-52 reusable ZIP-only Work build and PR preflight

The new generic Work builder is scripts/kar-atomic-patch.py, with read-only --mode plan and explicitly dispatched --mode build. It reads the current four-file metadata version and calculates the next compatible regular 1.23.x PATCH; it has no embedded source SHA, issue number, prior ZIP checksum, or next version literal. It verifies the current archived ZIP against exact main and rejects metadata drift, source/main ref changes, duplicate-version ZIPs, and foreign branches. An authorized build stages exactly four version JSON files and a new ZIP, independently rebuilds the ZIP and requires full safety/regression/coverage; only then does it commit one five-path Git commit.

**Sequence:** create/open the issue, save one complete normative Rolling Comment and read back its ID, create work/KAR-N from the exact main SHA, update/read back its exact current Work HEAD. Once the generic workflow exists on the default branch, use GitHub Actions workflow_dispatch targeting **that issue Work branch** on .github/workflows/kar-atomic-patch.yml with issue_number, expected_work_sha and expected_main_sha. It never runs on push or PR creation. The runner checks the unique canonical comment before writing, and after its five-path Work commit it synchronizes the same comment to the new SHA with a fresh GitHub readback.

**PR signal:** Only after the comment matches the exact new Work SHA should a person/agent with appropriate GitHub credentials run the preflight: node scripts/kar-work-pr-preflight.cjs --issue N --head-sha EXACT_SHA (GH_TOKEN and GITHUB_REPOSITORY required). Open a Draft PR via the normal PR action **after** this passes. Never substitute GITHUB_TOKEN-created PRs or bot pushes for a real pull_request CI trigger; they can silently skip it. The regular KAR Work PR contract performs up to six bounded GitHub re-reads (8 seconds apart) and executes the same strict validation on every attempt; permanent invalid state remains RED. Require all three Work PR jobs, ZIP parity and 9 real Chromium E2Es, then authorized merge and exact-main CI.

This is a nonpublishing KAR-52 tooling change. It does not build or commit v1.23.26. The KAR-50 issue-scoped builder/workflow remain preserved as historical proof. Existing releases/tags are not removed or modified.

### KAR-58: Branchless ZIP-only Fast PATCH readback

For a requested version-only Fast PATCH (generation-aware; see [Release Process](RELEASE_PROCESS.md#12-generation-two-product-version-and-explicit-hotfix-kar-176--kar-210)), pin the latest successful `main` SHA and the owning Issue + unique active canonical Rolling Comment. Authorize exactly one empty `ci(KAR-N): fast PATCH base=<exact main sha>` main marker, then verify the GitHub-triggered `KAR Fast atomic PATCH ZIP-only builder` actually executed. The runner must produce one and only one additional five-path metadata+ZIP commit, read it back on main and explicitly dispatch existing `KAR CI` using its bounded GitHub Actions token. The resulting real main CI (workflow_dispatch event) must run to `completed/success` on the exact five-path SHA with 100% public API closure, stable line/branch coverage, exact ZIP source rebuild parity, and 9/9 Chromium tests. A marker push or a build-success message does not substitute for final CI GREEN.

Any user-facing timing comparison must separate first observed chat/orchestration interval, runner phase windows, ZIP creation, safety gate, GitHub commit/push, explicit CI queue/start, full main CI and independent final archive readback. Stale ref, rerun, duplicate new ZIP, absent CI, or inconsistent comment state must fail closed. No Work branch/PR or GitHub Release/tag.
