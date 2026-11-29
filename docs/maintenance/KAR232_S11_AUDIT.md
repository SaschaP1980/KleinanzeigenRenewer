# KAR-232 S11 — Initial exact-head audit and implementation checkpoint

Basis: accepted Work v2.0.8.0, commit `c1afce60ec11b5eb4237cb9e50ff336b5508d823`, exact CI [46282781056](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46282781056), native S10 23/23. Main pinned `d1250624275477018f011f319fc444f76fd7369b`. Matrix [KAR-209](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/209) and parent [KAR-208](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/208). This is an interim assessment, not a closure or successor performance claim.

## Observations

| Area | Exact predecessor evidence | Disposition |
| --- | --- | --- |
| D01 governance | Canonical docs/template and exact S10 Work CI exist | Retain; native status operation is not exposed by connector |
| D02 packaging | Explicit runtime allowlist in scripts/package.py, sealed S10 ZIP and CI parity | Retain; verify after successor changes |
| D03 coverage/architecture | 825/825 dynamic APIs, 46.59% line, 26.86% branch, 102/102 reachable modules; no cycles or missing dependencies | Predecessor evidence; reconcile successor inventory and rerun full gate |
| D05 background ownership | background.js: 196824 UTF-8 bytes, 196696 JS string units, 3321 split lines; existing in-process service/controller architecture | Remaining responsibility audit and characterization before each extraction |
| D06 paths/hygiene | src/app/app.html, src/app/app.css, src/popup/popup.html, src/popup/popup.css, assets/artwork masters all present; root UI counterparts absent from tree and allowlist | No redundant move; verify actual path closure, retain historical inventories |
| D07 documentation | Root README already separates product guidance from history and documents manual ZIP installation; project context incorrectly treats historical P8 diagnostic contracts as current; docs index and Windows index lack clear 2.x applicability | Correct current/historical scope without deleting original contracts; preserve original history |
| Branding | Manifest name and root README already say kleinanzeigen Manager; bootstrap/docs index still use historical name; action.default_title still says Kleinanzeigen Renewal | Documentation alignment now; tooltip is a separate low-risk packaged change requiring version and tests; no identifier or repository rename |

## D05 candidates and characterization order

The donor's diagnostic correlation service has a cohesive read-only responsibility. Exact predecessor functions correlationContextFromBindings and resolveClientDiagnosticCorrelation are in background.js (lines 224–292); existing known-operation early return avoids storage reads; fallback has one read and catches read failures. The existing active characterization tests/kar210-kar175-correlation-url-baseline.cjs exercises those functions directly (early return, one read and safe failure). Before extraction verify that exact test ran on S10, preserve the assertion behavior while rebinding only its structural loader, and add an ownership test; no new storage access, logging, scheduling or IPC. The test corpus includes version-frozen structural witnesses, notably tests/kar210-kar175-budget-schema-baseline.cjs, that must preserve predecessor proof while permitting explicit S11 scope, not be silently weakened.

Other donor candidates (inventory capture/refresh, public URL evidence, renewal verification coordination, Phase-1 retry, manual navigation, trash-template publication detection) require individual consumer and side-effect audit. No automatic donor transplant, especially for code containing excluded schema observation or P8 authorization. The donor's publish-intent authorization service is excluded. Historical background-size target is not automatically proof of actual tooling limits. Do not split merely for size; measure and justify.

## Performance acceptance

Owner explicitly permits delivering the pre-S11 measurement later. Preserve exact v2.0.8.0 installation/ZIP for matched baseline. Native Fast-3 before/after evidence and noise tolerance remain pending; no S11 acceptance, S12 start, or actual performance result is implied. Full hosted gates and native evidence are distinct.

## Checkpoint scope

Initial documentation-only changes separate current 2.x guidance from historical 1.x P8/Windows guidance, preserve all original historical paragraphs, and align current documentation titles. No runtime, manifest, permissions, storage, package script, ZIP, version, tests or release modifications at this checkpoint. The root README change is only a historical link label; it is packaged, so this checkpoint must not be represented as a sealed 2.0.8.0 distribution. Do not publish or install a rebuild under the accepted predecessor version. Successor sealing requires a distinct version if shipped.

## Exact predecessor validation readback

The runtime/coverage job [141408567536](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46282781056/job/141408567536) was read back directly. It confirms both correlation/URL characterization subtests passed (2026-11-29T16:14:17Z), including the early return, one read and safe storage failure contract. The size witness confirms 196696 characters, 196824 bytes and 3321 split lines. KAR-167 historical/file/test/icon/repository gates, KAR-174 four relocation/64 resource closure and KAR-170 README/428 historical sections were all GREEN on the exact accepted S10 head. These results establish characterization and historical path evidence; they do not prove any successor changes GREEN.

At the first documentation checkpoint (`d975df84d18449c74487e9d370004dc35dccee8f`), comparison of both complete recursive Git trees verified that only the six named documentation files changed. No src, manifest, icon, script, release or test blobs changed. All historical diagnostic paragraphs from the pinned S10 context are retained byte-for-byte as text; only applicability headings and new 2.x guidance differ. The exact predecessor installation ZIP remains immutable. Local full-repository test execution is blocked: the container cannot resolve github.com and the available connector has no command execution or Actions dispatch operation. Continue through existing authorized Work/CI path; do not pretend successor gates ran.

Next technical work: classify remaining D05 owners by actual consumers; use the verified S10 correlation characterization as the initial bounded extraction candidate; plan explicit successor scope and test/API manifest changes before moving runtime code.


## W2 focused extraction checkpoint

- Test first: `5d2f6453ebd571b1c932551d648e58531b5855b4`, exact test blob `0c935c9c8282b6b93f14090eb4e9d4bcad1684a7`; 12 cases against the unchanged source.
- Extraction: `f1e28b1c0870c3e9de2bb1eb0711c23a62d2ddf7` moves the exact two function bodies to `src/background/services/diagnostic-correlation-service.js`. Only storage dependency injection and indentation differ in the moved bodies. Direct composition preserves both original call sites, without extra per-call wrappers, awaits, reads, writes, timers or IPC. The service is registered in importScripts and the explicit packager list.
- Witness integration: `67309191d57f85a681cfa0442ea9e7bb6c6baf03`; existing v1150/v1153/KAR-210 behavioral assertions preserved, actual owner loading rebound; new test in npm test/build; standard KRDeps/CommonJS export and legacy isolated VM test bridge. Final background blob `7051ac448e7a0676f97c929eeeeac6f9a8a6a186`, service blob `20d34540ce17244359310997b09ba12ad54881ce`.
- Background size: 196696 → 193211 JavaScript string units; 196824 → 193339 UTF-8 bytes; 3321 → 3258 split lines. This is entrypoint size reduction, not a runtime speed measurement.
- Native Node focused execution on exact reconstructed pre/post blobs and original sealed S10 ZIP (SHA-256 `2b0af0e08abd3ae6de1f3e6b226adf1faf62fb0478f86463f776f75ef9bbf922`) verified locally, 12/12 both. The local browser smoke failed on the unchanged S10 baseline with ERR_BLOCKED_BY_CLIENT, and a headed retry timed out. No browser PASS inferred.
- Hosted read-only focused audit [46308228629](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46308228629), head `22e53b71e3a7e660844fcd6b06c04756970095aa`, job 141488413028 GREEN. Same unchanged 12/12 before and after, six retained test invocations (including original URL/correlation 2/2), 103/103 runtime JS syntax checks. Temporary workflow removed in `a709104b375cf1541ce717920a72ea5b0fbfa65f`; exact tree equals witness integration commit. The audit is not full Work PR/coverage/package/Chromium validation.

## Remaining D05 candidate inventory

Directly compared the donor v1.25.36 source with the current exact background. All function names below except publish-intent authorization already exist in the baseline; no new product feature is implied.

| Candidate | Existing responsibilities | Assessment / next evidence |
| --- | --- | --- |
| Listing URL evidence | singleInventorySourceFromUrl, detectPublishedAdFromKnownUrl, publishedAdCandidateFromUrl | Pure parser candidate; no network/storage. Existing exact URL behavior assertions GREEN. Preserve distinct historical protocol/host policies and exact source-ID exclusion; do not broaden them under refactoring. |
| Inventory capture | Seven image URL/MIME/size/download/save functions | Donor has templateSchema/schemaObservationStatus; never copy those. Only extract actual current bodies after characterization of image integrity and atomic persistence, if justified. |
| Inventory refresh | checkInventoryOnlineStatus, refreshInventoryRecord | Read-only/account-bound workflow; audit actual current dependencies and tab/read timings before moving. |
| Renewal Phase 1 retry | phase1PublishBoundaryReached, canRetryRenewalPhase1, restartRenewalPhase1Attempt | Safety-sensitive; preserve existing no-blind-replay and retry semantics. No extra storage/locks; characterize negative cases first. |
| Public verification | Ten existing readiness/evidence/worker helpers | Larger cohesive read-only candidate; audit actual dependency ports and exact tab/navigation sequence, then test-first; no extra worker or network request. |
| Trash-template publication detection | maybeDetectTrashTemplatePublishedAd | Safety-sensitive single existing function; preserve terminal-state guards, actual new-ID evidence and cleanup. Avoid isolated relocation solely for size. |
| Manual listing navigation | openEditAd, openReadOnlyAd | Audit current navigation ownership, real URL/ID policy and consumers; no new tab choreography. |
| Publish-intent authorization | No corresponding owner in current background | Excluded C; donor contains publish-intent journal/update-fence mechanisms. Do not restore. |

Remaining work: explicit successor version/scope/test policy (2.0.9.0), active disposition and public API/coverage reconciliation, evidence-based selection of remaining candidates, full technical gates and native matched performance acceptance. Current Work still identifies as 2.0.8.0 for the unsealed development intermediate; historical version-bound full tests must be updated before full validation; do not build, distribute or install this intermediate as 2.0.8.0. The accepted S10 ZIP remains unchanged.
