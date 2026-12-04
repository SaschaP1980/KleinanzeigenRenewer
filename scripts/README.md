# Build, test, packaging and release scripts

All script filenames in this directory are **public developer/CI command paths**. They are intentionally kept flat when invoked by workflows, package scripts, tests or release orchestration; moving files solely for visual tidiness would break those contracts.

- **Safety/coverage and architecture:** `coverage-gate.sh`, `coverage-no-regression.cjs`, `runtime-api-inventory.cjs`, `js-ast-loader.cjs`, `v12319-coverage-report.cjs`, `v12319-architecture-audit.cjs`, `public-api-probe-child.cjs`. These remain active regardless of historical version prefixes.
- **Product version contract:** `product_version.py` validates Chrome product versions, derived npm metadata, archive labels and numeric release transitions for packaging and hosted CI (KAR-210).
- **S03 offline migration preflight:** `kar213-upgrade-preflight.cjs` checks a local exported storage snapshot without accessing Chrome or changing data. See [KAR-213 procedure](../docs/maintenance/KAR213_UPGRADE_PREFLIGHT.md). It never authorizes activation.
- **Exact Chrome ZIP:** `package.py`, `verify_committed_chrome_zip.py`, `build.sh`.
- **Stage-1 bootstrap:** `kar243-stage1.cjs` runs only via the owner-approved [W5 launcher](../docs/BOOTSTRAP_START.md), with strict read-only projections and measured output; no Chrome runtime dependency.
- **Native Issue status:** `kar_issue_status.py` validates restricted owner-created comments and writes only native status; qualification and operating rules in [GITHUB_HOWTO](../docs/GITHUB_HOWTO.md#native-issue-status-kar-234).
- **GitHub Work/Fast path:** `kar-atomic-patch.py`, `kar-fast-patch.py`, `kar-issue-title.cjs`, `kar-work-pr-contract.cjs`, `kar-work-pr-preflight.cjs`.
- **Release admission and dispatch:** `kar_release_preflight.py` checks the exact authorized main/version, actual product PR and mandatory CI, and dispatches only the official release on a fresh owner command (KAR-259).
- **Release and recovery:** `release_finalize.py`, `release-finalize-gate.sh`, `release-pipeline.sh`, `release-supervisor.sh`, `release-status-heartbeat.py`, `release-notes.sh`, `archive-release-zip.sh`.
- **Historical Windows packaging:** `package-oneclick-setup.py` is retained for legacy evidence only; not part of Generation 2 delivery.
- **Required historical layout contract:** `source-layout.json` is consumed by the release finalizer and historic tests, so it must remain at its exact path.

For **every file's consumer and KEEP/RETIRE decision**, see [KAR-167 S1 audit](../docs/maintenance/SCRIPTS_WORKFLOWS_AUDIT.md) and its [machine-checkable manifest](../docs/maintenance/SCRIPT_WORKFLOW_INVENTORY.json).

The older `coverage-analyze.cjs` stdout-only diagnostic was retired under #167 after the authoritative `v12319-coverage-report.cjs` plus `coverage-no-regression.cjs` replaced its role. Historical Git blobs remain available; no release or application runtime code was changed.

**KAR-255 diagnostic audit:** `kar255-diagnostic-audit.cjs` runs in mandatory `npm test` and verifies the exact runtime source seal and reviewed diagnostic catalog. The optional strict semantic review remains an explicit outstanding acceptance gate until all emission sites are classified. No Chrome runtime dependency.
