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
