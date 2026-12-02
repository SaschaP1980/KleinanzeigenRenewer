# KAR Development Guidelines

Follow the [two-stage Initial Prompt](INITIAL_PROMPT.md): compact read-only Stage 1, then mandatory task-scoped Stage 2 before substantive planning or implementation. Load the complete applicable normative, exact-ref, recovery, safety, test and executable contracts. Escalate ambiguous or broad scope to full bootstrap; no compact summary overrides the requirements below.

## 1. Design baseline

Use Clean Code and SOLID pragmatically.

Refactor by:

- ownership;
- lifecycle;
- policy;
- reason to change;
- failure semantics;
- state authority.

Do **not** refactor by file size alone.

Prefer narrow explicit dependencies and small public interfaces. Apply DRY to duplicated rules/knowledge/responsibility, not merely similar syntax. Limited duplication is preferable to a false abstraction that couples unrelated lifecycles or safety domains.

## 1a. Risk-based intake for reconstructible local inventory

The owner explicitly decided in [KAR-140](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/140) (closed as **not planned**, 2026-11-09) that **local inventory records are a reconstructible cache of listings hosted on Kleinanzeigen**. When a local inventory becomes inconsistent or a user interrupts or damages its state, **running inventory capture again is an accepted recovery path**.

Do not proactively create Issues, add implementation scope, or hold an otherwise accepted bug fix open for merely hypothetical hardening of this reconstructible local inventory. In particular, do not invent standalone work for speculative IndexedDB race windows, MV3-worker interruption/recovery, repeated completeness stress tests, or extra inventory-summary UX after the real-world workflow has passed its agreed acceptance. Do not insist on further proof against every theoretical case where a new inventory capture restores the state.

Prioritize **observed and reproducible defects**, direct owner-requested functionality, and demonstrated meaningful risks. Open follow-up Issues for local-inventory resilience only upon a new explicit owner request or concrete defect evidence; otherwise accept re-inventory as the recovery mechanism and close the completed Issue.

This is **not** permission to remove existing validated guards, delete remote Kleinanzeigen listings, weaken controls around irreversible remote account mutations, ignore demonstrated security/privacy risks, or bypass mandatory test/CI/release checks on code actually changed. Keep the distinction between a reconstructible **local cache** and **real remotely hosted advertisement data**.

## 2. Two development paths only

### Fast Path — Patch / Hotfix

Default for small bounded corrective work.

- Issue optional.
- Branchless from freshly verified `main`.
- No PR required by project process.
- Keep the diff atomic and minimal.
- Confirmed bug/regression: focused permanent test RED on the unfixed exact basis, then smallest fix, then same test GREEN.
- Run relevant syntax/runtime checks and mandatory release gates.
- If an Issue already exists or is intentionally created, use the Issue and canonical Rolling Comment; do not ignore it merely because the change is small.

Escalate a Patch/Hotfix to Work/PR only when the user explicitly chooses that path or the scope is no longer small/bounded.

### Work / PR Path — Feature / Minor / Major

Mandatory for:

- new product functionality;
- Minor version work;
- Major version work;
- architecture Epics/steps explicitly defined as Issue-backed Work;
- substantial or interruption-prone change when the owner selects Work/PR.

Sequence:

1. verify current `main`;
2. create/read the GitHub Issue;
3. create the canonical Rolling Comment from `docs/templates/WORK_PATH_ROLLING_COMMENT.md`;
4. read that same saved comment back;
5. confirm `main` is still the pinned SHA;
6. only then create `work/KAR-<issue-number>`;
7. update the same Rolling Comment after branch creation and throughout development;
8. develop in coherent recoverable checkpoints;
9. open PR to `main`;
10. require `KAR Work PR` GREEN;
11. merge only against the expected exact Work HEAD;
12. update the same Rolling Comment with merge/main state and require actual exact-main CI GREEN;
13. release separately when authorized;
14. close the Issue only when its acceptance is actually satisfied;
15. verify final Work branch retirement, perform safe cleanup if still necessary, and record/read back the final Rolling Comment. The Work/PR path is not fully complete until the branch is independently verified absent.

There is no Candidate branch/layer.

### Mandatory branch lifecycle and no-debris completion gate

After final authorized integration into `main` and actual Issue acceptance, the corresponding `work/KAR-N` ref must not remain as historical debris. The final Work/PR completion gate is: exact-head merged PR evidence, actual exact-main CI GREEN, all Issue-specific acceptance (including release/native requirements when applicable), verified Issue closure, independent exact-ref absence, and the final canonical Rolling Comment updated and read back with those results. GitHub may auto-delete the branch (or auto-close the Issue) at merge time before the remaining checks; verify actual state rather than treating event order as acceptance. If post-merge acceptance is still outstanding, use a nonclosing PR reference where appropriate; an already closed Issue is not proof of completion.

Final merge authorization includes routine safe retirement of **only the matching final Work branch** under the existing verified procedure; no separate owner approval is required for that ordinary cleanup. Before final merge, verify the expected head and preservation of required history, especially if automatic deletion or a squash/rebase merge could remove the sole durable reference. If the branch still exists after acceptance, revalidate its exact expected head, main CI, durable history, closed Issue/PR and absence of active dependencies, then retire it safely and independently verify absence. Never assume auto-delete succeeded. If drift, unique unpreserved history, an open dependency, or a genuine capability blocker prevents cleanup, record the remaining ref, reason and next action as pending/blocked; do not report the Work lifecycle fully complete or delete unrelated refs. Separate authorization is still required for exceptional historical/bulk cleanup, new archive tags, permission/settings changes or release publication. No new product change is authorized by cleanup.

Preserve genuinely active work, intermediate checkpoints and Draft/open PR dependencies. If GitHub automatically deletes an intermediate merged head, verify the accepted checkpoint and retained history, and resume the same open Issue from the verified appropriate base when necessary; do not delete/recreate an already retired final branch. Branchless Fast Path and documentation-only changes do not create cleanup branches merely to satisfy this rule. Follow the operational checks and exact-ref evidence in [GITHUB_HOWTO.md](GITHUB_HOWTO.md#branch-retirement-and-no-debris-policy-kar-145--kar-24).

### Issue ownership and timeboxed internal Waves

**One coherent technical/product outcome = one Issue.** Keep the original GitHub Issue OPEN as the source of truth for a coherent feature, architecture/security outcome or reproducible defect, even across many sessions, commits, internal Waves and separately verified checkpoints. The Issue's life cycle is controlled by real acceptance, **not** the time taken to complete an individual chunk.

Before each active implementation chunk, estimate the focused work and tests; target **at most 15 minutes planned active work**, leaving about **5 minutes** for CI/recovery and interruptions. This is an observed continuity target, not a guaranteed deadline or a reason to weaken test, safety, exact-head CI, release or owner-approval gates. An Issue may remain active for days or multiple sessions without generating another Issue.

If the work is larger, split it into **internal Phase/Wave checklists within the same Issue**. Each internal Wave has its own independently reviewable scope, dependency/stop gate, acceptance and exact commit/CI result, all recovered through the **same existing canonical Rolling Comment** and the existing `work/KAR-N` branch/PR when feasible. Stop safely, update/read back the Rolling Comment and resume the same Issue; do **not** auto-create a Wave Issue because a chunk exceeded the estimate.

Create a separate Issue **only** for a separately valuable feature, independently reproducible defect, materially distinct scope/ownership/lifecycle/priority, or the owner's explicit request. When a Work Issue spans intermediate PRs, use `Refs #N` (nonclosing) rather than `Closes #N` until final Issue acceptance; every PR must still pass exact issue/branch/HEAD and quality gates. Historical multiple-Issue projects are legitimate provenance, **not** a template to copy: do not mass-close, rewrite, reassign or auto-migrate them without an independently approved no-loss evidence plan (KAR-141 covers only the named KAR-99 descendants).


### Native GitHub Issue status — Backlog versus active implementation

Use GitHub's native Issue status field (not a label, a Project-only surrogate, or the Rolling Comment's agent-state) to make actual implementation work visible in the repository.

- **Backlog:** Newly captured or unstarted Issues remain in `Backlog`. Discussion, requirements clarification, planning, prioritization, read-only analysis, diagnostic findings and additions to Issue bodies/comments alone do not start implementation and must not promote a Backlog Issue. Restore Backlog if an incidental automatic status change incorrectly suggests implementation has begun.
- **In progress:** When the owner explicitly authorizes implementation (for example, “Implementiere Issue #N”) and the agent begins the authorized work, set the owning Issue to `In progress` as part of intake, before implementation/Work branch creation. This includes authorized characterization, test-first RED, coding, validation and CI/recovery work within that implementation scope. Apply this rule to both Issue-backed development paths. Resume interrupted authorized work under the same Issue and verify its status again. Merely discussing an already active Issue does not demote it.
- Read the actual native status using raw REST GET `/repos/SaschaP1980/KleinanzeigenRenewer/issues/<number>`, field `status.name`; normalized connector Issue responses can omit it. Read back the actual native status after each deliberate change and check it on recovery. GitHub may update status automatically on assignment, PR linking/review or closure; do not rely on those side effects as evidence that the owner authorized implementation. A status is a visibility aid, not authorization or proof of acceptance.
- Use `In review` only for genuine review handoff when applicable, and `Done` only on actual completed acceptance/closure under the existing project gates. Do not mark unfinished work Done. Preserve existing explicit owner decisions on other statuses; no blanket migration of historical Issues is implied.
- If the native status operation is not exposed by the connected GitHub tooling, investigate an approved, narrowly scoped GitHub-native alternative (see [GitHub Issue statuses](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses)). Record the actual blocker and unverified status transparently; never claim an unwritten status change or silently substitute a label. Do not introduce a workflow, new credentials or broader permissions solely as a workaround without appropriate authorization.

The existing canonical Rolling Comment, heartbeat cadence, exact-head CI, scope and release/acceptance rules remain independently mandatory. This status rule applies prospectively to Issue intake and authorized implementation, not to ordinary read-only backlog discussions.

KAR-234 implements a restricted owner-comment adapter for `/kar-status start` and `/kar-status backlog` only. Follow [the native status procedure](GITHUB_HOWTO.md#native-issue-status-kar-234). The adapter is **live-qualified for productive use** within its restricted scope: actual default-branch fixture start, fresh repeated start/no-op and backlog all passed on 2026-11-30, with independent native status readback and unrelated metadata parity; see [KAR-234](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/234). KAR-24 W8a additionally live-qualified authorized explicit-null start ([run 46895645935](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46895645935)); absent or malformed status remains fail-closed. For authorized transitions, use the qualified procedure when direct native status write is unavailable; retain the documented manual fallback for blocked or failed automation. Never send backlog merely because work pauses. Never use a status command to authorize implementation, review, Done, closure/reopening, release or account actions.

## 3. Canonical Rolling Comment

Every Issue-backed development run has exactly one canonical comment containing:

`<!-- KAR-ROLLING-COMMENT -->`

The full template under `docs/templates/WORK_PATH_ROLLING_COMMENT.md` is normative.

The Rolling Comment exists for recovery, not ceremony. It must answer:

- what was authorized;
- exact base `main`;
- exact Work branch/head;
- current version/target class;
- what has already changed;
- latest safe checkpoint;
- RED/GREEN and broader validation status;
- failures/unknowns;
- active PR/CI state;
- the exact next action.

Update the **same** comment. Do not create a stream of replacement status comments.

### Heartbeat and immediate evidence updates

While an authorized development session is **actively executing**, update and read back a heartbeat in the **same** canonical Rolling Comment **at least once every three minutes**, including when no meaningful progress has occurred. Carry forward the verified UTC timestamp, agent-state/phase, exact known GitHub refs/IDs, last safe checkpoint, uncertainties/blockers and the next action. During known CI waits use `WAITING_FOR_GITHUB`, never invent results. The heartbeat cadence does not imply an agent can run unattended when the session has ended; an unattended scheduler requires separate supported configuration and authorization.

In addition to timed heartbeats, **immediately** update and read back that same comment after **every successful meaningful intermediate step that advances the Issue or changes recoverable state**: e.g. Issue/branch/commit/PR/CI/merge/release/cleanup completion, confirmed RED or GREEN, recovered failure, authoritative decision, and new next action. Store the exact result SHA/ID, URL, failure evidence, scope changes and follow-up needed. A heartbeat alone does not replace a milestone checkpoint, and a milestone does not abolish later timed heartbeats. Preserve all real failures and only mark PASS on independently verified evidence. Never create timer-only Git commits.

After a verified substantive checkpoint, acceptance/closure or safe interruption, maintain and read back the separate [last-work locator](GITHUB_HOWTO.md#last-work-locator-kar-243) from canonical evidence (also for authorized non-Issue work). Heartbeat-only and unrelated metadata edits do not advance substantive recency. The locator neither replaces the canonical Rolling Comment nor grants authorization.


### Update points

Update/read back the Rolling Comment at least:

- BOOTSTRAP before Work branch creation;
- immediately after branch creation;
- after each coherent checkpoint commit;
- after focused RED and after GREEN;
- before a long GitHub/CI wait;
- after any failed gate or unexpected result;
- before opening the PR;
- after PR head changes;
- after merge;
- before Issue closure.

Do not make timer-only Git commits. If active uncommitted work would be painful to reconstruct after a stream loss, checkpoint the code and update the comment before continuing.

## 4. Work-Chat-ID

For Issue #N use:

`KAR<N>CHAT<12 uppercase hexadecimal characters>`

A new working chat creates a new marker after the Issue number is known. The marker should be shown visibly in the chat before being written into the Rolling Comment. Do not invent an internal ChatGPT conversation ID.

Additional chats append their Work-Chat-ID to the same Rolling Comment.

### Historical origin omission recovery (KAR-257)

An omitted original Work-Chat-ID must remain recorded as `no`; a later visible continuation marker does not retroactively repair history. A narrowly scoped exception is possible only through a separately owner-authorized and independently reviewed governance change integrated into trusted `main` before the affected PR is admitted. The executable policy pins repository, Issue, PR, exact sealed Work HEAD, canonical comment identity/creation time, original base/bootstrap/marker, continuation marker and immutable owner authorization comment (identity, timestamps and exact body). The original Rolling Comment, all historical failures and one-comment rule are retained. The Work PR admission job checks out and verifies the exact event base SHA, and obtains PR number from the GitHub event, not free text. The affected PR cannot supply its own authorization; changes to the pinned head, missing or altered authorization or historical marker, and unknown recovery requests fail closed. Ordinary original-marker `yes` admission remains unchanged outside the one recorded historical case. All mandatory technical CI, package parity, browser, native (when applicable), merge and release requirements remain in force. No general recovery switch, automatic approval or release bypass.

## 5. Test-first defect contract

For every confirmed bug/regression:

1. freeze the unfixed exact basis SHA;
2. add the smallest permanent regression test that expresses corrected behaviour;
3. run it against the unfixed basis and require RED for the expected reason;
4. record RED evidence in the active Issue/Rolling Comment when Issue-backed;
5. implement the smallest fix;
6. rerun the same test and require GREEN;
7. run directly affected consumer/runtime checks;
8. run broader mandatory gates before release.

If the defect cannot be reproduced, say so. Do not fabricate RED evidence and do not weaken an exact/fail-closed assertion merely to make the test pass.

## 6. Public API / coverage rule

Tests should call public module contracts wherever practical.

- Private helpers are implementation details.
- Before adding a public method, identify its real consumer.
- Before retaining an existing export, verify it is actually a contract.
- Dynamic Public Function Coverage must remain **100%**.
- Line/branch and architecture gates may not regress.
- Safety-critical negative/fail-closed behaviour requires explicit evidence.

## 7. Refactor rules

For architecture work:

- first characterize current observable behaviour;
- introduce the new ownership boundary without product functionality;
- preserve the same runtime/IPC topology unless separately justified;
- shrink broad facades only when consumers actually use narrower interfaces;
- keep one authoritative owner for state;
- remove obsolete bridges only after consumer search proves they are unused;
- do not silently implement unrelated backlog items while touching nearby code.

EPIC-REF-003 explicitly forbids pulling future Epic steps forward opportunistically.

## 8. Git/write safety

Before consequential writes:

- read current `main`;
- read current Work head if applicable;
- inspect exact diff/scope;
- use exact expected SHA/lease when the connector/API supports it.

After a write:

- read the result back;
- do not infer success from an ambiguous timeout;
- never retry a possibly successful Issue/comment/branch/merge write without reconciliation.

## 9. Documentation-only changes

Pure Markdown/process documentation that does not change executable source, tests, workflows, validators or machine-consumed build/release inputs may be committed atomically to freshly verified `main` without opening a product Issue/Work branch.

If the documentation change also changes executable workflow/tooling behaviour, it is no longer docs-only and must use the appropriate development path.

## 10. English and Issue-identity requirements

All **new or changed GitHub-facing writing** is in English, including Issues, PRs, Rolling Comments, commit messages, workflow titles, release notes and process documentation. Preserve code/UI literals, URLs, fixed identifiers, proper names and technical semantics where translation would distort evidence.

Every actual GitHub Issue has exactly one leading numbered title identity: `[KAR-N] <English descriptive title>` for an ordinary Issue, or `[EPIC-N] <English descriptive title>` for an Epic. N is the Issue's own actual GitHub number, not a separate Epic sequence. Never combine or repeat numbered identity markers, even with different numbers. Use actual assigned labels for type and priority rather than redundant secondary title tags: for example, use the existing `bug`, `enhancement`, `dev-ops` or applicable priority label instead of `[BUG]`, `[FEATURE]`, `[DEV_OPS]` or `[VERY HIGH]`. Only omit a redundant marker if the equivalent label is actually assigned. Preserve meaningful technical scope (UI, architecture, PoC, historical Epic references such as EPIC-REF-003) in descriptive English when no equivalent actual label exists; do not invent, merge or delete labels to simplify titles. Read back the assigned number after creation, apply the correct identity and independently verify. PRs are not Issues. The title rule does not rename the project, internal `work/KAR-N` branches, Rolling Comment headings/Issue links, Work-Chat-IDs, locator identities, build markers, commands or archive tags. Parent/child relationships use actual GitHub Issue numbers. Historical titles (including unnumbered legacy `[EPIC]` markers) remain readable; no automatic historical retitling or closed-body/comment rewrite. See [the shared title and hygiene contract](GITHUB_HOWTO.md#english-only-github-and-issue-identity).

## 11. Agent ownership and approval boundaries

The owner governs development through Issues and explicit chat authorizations. The agent performs routine GitHub Issue, comment, branch, PR, check, label and cleanup operations autonomously using verified available permissions and readback, without assigning manual GitHub UI work to the owner. An unavailable connector operation must be explicitly investigated for a least-privilege, scoped GitHub-native alternative; a real permission/tool blocker must be documented, never hidden behind an unexecuted claim.

Preserve all existing release, product-safety, external mutation and owner-approval gates. Autonomous routine GitHub management neither authorizes release publication nor guarantees work after the interactive session stops. See `docs/GITHUB_HOWTO.md` for the normative timebox, Wave and operating policy. The [DevOps operational runbook](DEV_OPS.md) records verified setup/capability, bounded fallbacks, operational recovery and remaining limitations; use it for applicable task-scoped Stage 2 work. It does not replace normative contracts or authorize unattended execution.

## 12. Documentation ownership and destination policy (KAR-170)

- Root `README.md`: stable public-facing product purpose, original motivation, implemented workflows, installation, security/privacy limitations and links. Edit only when **lasting user-facing behavior, requirements or setup guidance** changes. Never append version-by-version histories, patch stories, Issue/Wave reports, internal CI progress or SHA diaries.
- Root `CHANGELOG.md`: the **single canonical version-specific feature, fix, compatibility and correction history**, distinguishing implementation/source versions from actually published GitHub Releases. Preserve distinct facts from multiple notes of one version and technical/display correction suffixes.
- `docs/`: authoritative architecture, safety boundaries, developer processes, operational instructions and detailed manuals. Preserve older unique guidance as explicitly marked historical provenance when necessary; historical notes do not override current contracts.
- GitHub Issues and their one canonical Rolling Comment: active scope, checkpoints, exact SHA/CI evidence, blockers and next actions. These are not README sections.
- GitHub Release notes: published ZIP asset, source SHA, bytes, SHA-256 and concise release highlights; never substitute for canonical changelog entries.
- At feature/fix/release checkpoints, update the **CHANGELOG** for truthful versioned changes and update README only if the enduring public product explanation changed. The lightweight `tests/kar170-documentation-contract.cjs` regression is part of the existing coverage gate; it rejects chronological release headings in README while allowing ordinary version pointers.
