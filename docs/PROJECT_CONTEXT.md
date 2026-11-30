# KAR Project Context, Architecture & Safety

This document captures durable project facts needed by a fresh engineering session. Dynamic state must be read live through the two-stage [Initial Prompt](INITIAL_PROMPT.md). Stage 1 is compact read-only metadata and continuity discovery; Stage 2 loads full applicable project context, safety/architecture evidence and relevant open/closed Issue history before substantive work. This document remains the full authoritative product/safety context; do not weaken its contracts through selective bootstrap.

## Product

- Product: **kleinanzeigen Manager** (historical product name: Kleinanzeigen Renewer; the repository slug and `KAR` prefix retain their original identity).
- Repository: `SaschaP1980/KleinanzeigenRenewer`
- Prefix: `KAR`
- Platform: Chrome Manifest V3 extension
- Stable Extension ID: `hafahjhhgiipdegfkgacchmnacgblnah`
- Canonical sources: Git `main`
- Source ZIPs are not release authority and are no longer published as repository/release artifacts.

The initial Git source import was v1.23.22 RELEASE_GREEN. The exact live version must always be read from `manifest.json` and `package.json`.

## Current durable baselines

- Long-term Gold baseline: **v1.21.15**.
- v1.23.x architecture closure established:
  - 100 runtime modules reachable;
  - zero missing KRDeps providers;
  - zero dependency cycles;
  - 805 implemented Public Functions;
  - 805/805 dynamically executed = **100%**.
- The permanent quality policy is:
  - Dynamic Public Function Coverage remains **100%**;
  - aggregate and area line/branch coverage may not regress below the checked-in Gold contract used by `scripts/coverage-gate.sh`;
  - architecture/reachability/cycle gates may not regress.

The latest values must be read from the current checked-in architecture/coverage contracts and current CI output rather than copied from an old chat.

## Architectural model

KAR deliberately uses in-process modularization.

- `src/app/app.js` is an application/UI composition and lifecycle root.
- `src/background/background.js` is the MV3 service-worker router/lifecycle root.
- `src/content/content.js` is the content entry point.
- `src/shared/runtime-deps.js` / `KRDeps` provides in-process dependency registration/composition.
- Controllers orchestrate use cases and lifecycle.
- Services own coherent infrastructure/sub-use-case responsibilities.
- Repositories own persistence primitives.
- Views/renderers render.
- Policies should preferably be pure/stateless when practical.

A refactor must follow ownership/lifecycle/policy boundaries, not file length. Do not add a Chrome message, tab, worker or IPC boundary merely because code moved files.

## Renewal safety model

### Global mutation/identity safety

- The selected local profile and live Kleinanzeigen account must be bound/verified for account-sensitive operations.
- The insertion lock prevents competing insert/renewal workflows.
- Uncertain identity/evidence fails closed.
- Stale events/runs must not gain authority over newer state.
- Recovery must survive MV3 service-worker restarts and expected managed-tab lifecycle changes.

### Publish safety

- Do not introduce direct form `.submit()` or `requestSubmit()` bypasses.
- Publish actions use the existing guarded UI/action path.
- Template fields are verified before publication.
- Title verification is exact; v1.23.22 additionally stabilizes title readback against Controlled-Input/DOM resets and still fails closed on mismatch.
- Paid insertion/checkout paths remain guarded and may require user intervention/recovery.

### Safe Mode replacement safety

Safe Mode means the four-phase guarded replacement workflow:

1. create/publish the new ad and confirm its new Ad ID;
2. freshly inventory the new ad;
3. independently verify presence under the correct account and semantic match;
4. only then retire the old ad by authoritative source Ad ID/profile binding and prove absence through a fresh independent verification.

Local promotion occurs only after the source-delete boundary is verified. The old item remains in the local trash according to the configured policy (10/30/60/90/180/360 days or indefinite; default 30 days). Shortening retention must not silently delete currently stored records without user confirmation.

Never delete or replace based only on title, price, image or similarity.

### Emergency/reset safety

Emergency reset may terminate local workflow state/locks, but must not fabricate remote success. When a remote mutation boundary might have been crossed, uncertainty remains explicit and later reconciliation is read-only/fail-closed.

## Inventory and image safety

- Category/attribute capture is semantic and generic; do not hardcode one category layout.
- Image sources are validated and stored with integrity metadata.
- Trusted URL/CDN policy, MIME/dimension/size validation and hashing remain safety boundaries.
- Inventory commits involving metadata/images are atomic where defined by current repository contracts.

## Generation 2.0 scope and diagnostic safety

Generation 2.0 follows the owner-approved [KAR-208](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/208) and [KAR-209](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/209) Baseline First matrix: v1.23.48 is the primary runtime/product-safety reference; v1.25.36 is a selective donor, not the target architecture. The updater/NativeHost, P8 cross-worker admission/owner census, update fences and updater-coupled journals are explicitly excluded by the owner-approved matrix. Automatic form fingerprint/version monitoring and schema-reference adoption are also excluded. Preserve actual form/value compatibility and existing product-level identity, lock, paid-insertion, publication, deletion, recovery and data-safety boundaries. Do not introduce new IPC or additional safety mechanisms merely to restore a donor implementation. New safeguards require the recorded relevant defect, test-first evidence, simpler alternatives, performance assessment and explicit owner approval.

For Generation 2.0, local diagnostic occupancy is read-only and distinguishes unavailable data from an authoritative zero; ZIP export is non-destructive, bounded and truthfully reports failure; diagnostic reset preserves the existing active-workflow blockers, requires explicit user intent, and reports success only with the verified new diagnostic boundary. Unknown outcomes are not automatically replayable; use read-only verification and an explicit subsequent decision. Reset must not modify inventory, images, trash, profiles or unrelated workflow state. Supported local emergency recovery is documented in [emergency_reset/README.md](emergency_reset/README.md). These are the retained S10 product contracts, not authorization to reinstate updater-specific machinery.

## Historical 1.x diagnostic read versus durable MV3 owner admission (KAR-191)

The following two subsections document the historical 1.x updater-linked implementation only. Their P8 admission, receipt, fence and retry requirements do not apply to Generation 2.0. Preserve this history as evidence, not as current 2.x engineering instructions.

Local diagnostic occupancy (`GET_DIAGNOSTIC_OCCUPANCY`) is a strictly read-only observation and must remain accessible during transient contention for the updater/workflow admission Web Lock. It still passes the normal platform/extension message-contract checks and must distinguish a failed or unavailable read from an authoritative zero retained events. A denied read must never erase the diagnostic buffer or fabricate a healthy zero.

The diagnostic ZIP export (`GET_DIAGNOSTIC_EXPORT`) is **not** equivalent to a free read: it is already a durable, P8-journaled `diagnosticExport` owner. Keep its exact origin-worker start/finish receipts and the fail-closed lease safety barrier; do not exempt its handler from admission to make the download appear to work. The UI may retry only brief `KR_UPDATE_FENCE_ATOMIC_BUSY` contention a bounded number of times, without pre-export logging that competes for the same lock. Any other unavailable, timed-out or corrupt state remains explicit and recoverable without clearing diagnostic data. These constraints preserve KAR-99/KAR-171 update safety while fixing KAR-191.

## Historical 1.x diagnostic reset admission and outcome uncertainty (KAR-193)

A manually requested `RESET_DIAGNOSTICS` clears local diagnostic entries and starts a new persisted diagnostic boundary; it is **not** a read-only route. Keep the exact P8 cross-worker atomic admission, durable owner receipts, existing active-workflow blockers and updater lease safety. Do not exempt this route from admission, force-release its lock or use the unrelated emergency workflow reset as a workaround.

The UI may retry only a bounded number of explicit `KR_UPDATE_FENCE_ATOMIC_BUSY` denials that occurred **before its reset handler started**. If the handler started and durable admission *completion* later fails with the same contention code, the router must mark the reset outcome `KR_DIAGNOSTIC_RESET_OUTCOME_UNVERIFIED`, not the pre-admission retryable error. A timeout, disconnected worker, missing authenticated `reset: true` and new diagnostic boundary ID, held lease, corrupt journal or other unknown outcome is not automatically repeatable. Show visible, persistent failure/uncertainty and allow read-only occupancy/ZIP verification before another manual decision. Do not claim reset success without the authenticated boundary; do not reset inventories, trash, profiles or unrelated workflow state. These are fail-closed P8 semantics, not a change to the updater's safety policy.

A successful diagnostic reset does not establish that broad cross-route Web Lock contention has ended. Investigate repeated admission denials and concurrent startup requests independently, with bounded privacy-safe timing evidence and no weakening of the lock or P8 receipt contract.

## Hosted CI boundary

GitHub-hosted CI must **never** perform real Kleinanzeigen account publication, deletion, replacement or other live mutation.

Hosted CI may use local fixtures and packaged-browser E2E. Real-account native acceptance remains separate evidence and must be recorded honestly as PASS/PENDING/NOT VERIFIED.

## Performance Gold lines

Two hardware-specific Fast-3 references must remain distinct:

| Hardware line | Version | Total | Average | Result |
| --- | --- | ---: | ---: | --- |
| Reference computer | v1.23.20_c1 | 61.277 s | 20.426 s | 3/3, 0 warnings, 0 errors |
| Old computer | v1.23.20_c1 | 110.340 s | 36.771 s | 3/3, 0 warnings, 0 errors |

Performance comparisons are primarily within one hardware line. Cross-machine differences alone are not regressions.

These Gold lines belong in relevant release/recovery evidence and future project handovers/Issue records.

## Current architecture program

The authoritative backlog is GitHub Issues.

EPIC-REF-003 – Lifecycle Boundaries & Interface Segregation is tracked in Issue #1 with implementation Issues #2–#13. The Epic must not be started merely because a fresh chat discovers it; each implementation requires user authorization.

A3a Renewal Mutation Boundary is independently tracked and is not automatically part of the Epic unless explicitly scheduled.

Native/product QA items are tracked as Issues as well. Always read the live Issue index; do not rely on numbers in this paragraph remaining the complete backlog forever.

## Historical authority

The current repository contains extensive version-specific characterization/regression tests and architecture progress files. Do not remove or rewrite historical contracts merely to make a new refactor easier. When a historical test is structure-coupled rather than behaviour-coupled, first prove that and replace/version the contract deliberately.

Root `README.md` is a stable product overview, root `CHANGELOG.md` is the canonical version history, and normative process rules live under `docs/`. Older non-version README excerpts are preserved as explicitly non-current evidence under `docs/history/README_GUIDANCE_PRE_KAR170.md`.
