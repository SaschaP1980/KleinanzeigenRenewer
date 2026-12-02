# kleinanzeigen Manager — Documentation map

Copy the [W5 startup launcher](BOOTSTRAP_START.md) into a new chat before any repository read; [INITIAL_PROMPT.md](INITIAL_PROMPT.md) is the authoritative pinned governance document. This index is navigational; it does not replace normative policies, the GitHub Issue backlog or historical evidence.

## Canonical architecture, workflow and safety

- [W5 startup launcher](BOOTSTRAP_START.md) — approved exact-blob, measured read-only bootstrap
- [Initial Prompt](INITIAL_PROMPT.md) — two-stage compact bootstrap, task-scoped loading, last-work continuity and authority order
- [Project context](PROJECT_CONTEXT.md) — architecture, product identity and safety invariants
- [Development guidelines](DEVELOPMENT_GUIDELINES.md) — engineering and test-first rules
- [GitHub How-To](GITHUB_HOWTO.md) — Work branches, single Rolling Comment and recovery
- [Release process](RELEASE_PROCESS.md) — packaging, CI, native acceptance and authorization
- [Rolling Comment template](templates/WORK_PATH_ROLLING_COMMENT.md) — mandatory exact field/headings scaffold
- [DevOps operational runbook](DEV_OPS.md) — setup, verified capabilities and scoped fallbacks, CI/Release, branch lifecycle, recovery and limitations; historical evidence does not substitute for live readback

## Historical Windows update documentation (1.x only)

Generation 2.0 uses verified manual Chrome ZIP delivery. The updater/NativeHost instructions below are historical and must not be used to configure or operate a Generation 2.0 installation.

- [Windows technical documentation index](windows/README.md) — grouped manuals, status/IPC boundaries and historic phases

- [User guide (German)](user-manuals/windows-updater-einrichten.md) — first-time setup and day-to-day use
- [Standalone updater Phase 1](windows/WINDOWS_UPDATER_PHASE1.md) — manual update/install/backup/rollback
- [Native Messaging host Wave 1](windows/WINDOWS_NATIVE_HOST_WAVE1.md) — historical host/IPC integration evidence
- [Read-only native status Phase 2B](windows/WINDOWS_NATIVE_INAPP_WAVE02B.md) — availability check; **not** authorized in-app apply
- [Independent OneClick updater](windows/WINDOWS_ONECLICK_UPDATER.md) — user-triggered Windows shortcut/update workflow

## Historical QA and security evidence (original URLs preserved as compatibility pointers)

- [Historical QA index](history/qa/README.md) — Wave-specific, non-current acceptance evidence

- [KAR-85 updater modal QA](history/qa/KAR85_WINDOWS_UPDATER_MODAL_QA.md)
- [KAR-86 approved-channel QA](history/qa/KAR86_APPROVED_CHANNEL_QA.md)
- [KAR-90 updater modal UX QA](history/qa/KAR90_UPDATER_MODAL_UX_QA.md)
- [KAR-91 English Windows console QA](history/qa/KAR91_WINDOWS_CONSOLE_QA.md)
- [KAR-97 fail-closed candidate-idle policy](history/qa/KAR97_UPDATE_IDLE_POLICY.md) — isolated non-authorizing policy, not a positive updater lease

Historical QA and Windows documents now have **one canonical location** in `docs/history/qa/` or `docs/windows/`. Their original paths remain as **short, non-authoritative compatibility pointers** to preserve existing Issue/PR links without duplicating instructions. See the [old→new relocation map](maintenance/DOCS_RELOCATION_MATRIX.md).

## Emergency local workflow recovery

- [Version-pinned emergency recovery scripts](emergency_reset/README.md) — supported Generation 2.0 in-app recovery plus archival v1.23.48 (owner-confirmed) and v1.25.12 (unverified) DevTools-only snippets; backup, safety constraints and known limitations. The snippets are not compatible with 2.x. **Not part of the normal runtime or Chrome package.**

## Evidence and maintenance

- [Historical v1.23.x architecture evidence](history/architecture/README.md) — immutable versioned progress/baseline JSON records formerly in the repository root
- [Documentation relocation evidence](maintenance/DOCS_RELOCATION_MATRIX.md) — full-text canonical paths, compatibility stubs and link decisions
- [Scripts and workflows S1 audit](maintenance/SCRIPTS_WORKFLOWS_AUDIT.md) — individual owner/usage decisions and safe legacy retirement
- [Scripts/workflows machine inventory](maintenance/SCRIPT_WORKFLOW_INVENTORY.json) — live owned script/workflow inventory
- [I1 icon/media audit](maintenance/ICON_ASSET_AUDIT.md) — exact 22-file inventory, unchanged runtime icon paths and preserved master artwork
- [I1 icon asset manifest](maintenance/ICON_ASSET_INVENTORY.json) — original Git blob SHAs, 13 packaged, 7 retained variants and 2 moved masters
- [Source artwork (PNG masters)](../assets/artwork/README.md) — original high-resolution PNGs, historical filenames and verified image identity
- [Installed icon paths](../icons/README.md) — assets protected by manifest, HTML/CSS and Chrome ZIP
- [T1 tests/coverage audit](maintenance/TEST_COVERAGE_AUDIT.md) — original test ownership, independent Gold and generated coverage boundaries
- [T1 506-file test provenance](maintenance/TEST_COVERAGE_INVENTORY.json) — machine-readable original test path, Git blob SHA and KEEP disposition
- [Test runner/fixture index](../tests/README.md) — tests, Chromium, Windows and safety-critical evidence
- [R1 final repository disposition audit](maintenance/REPOSITORY_FINAL_AUDIT.md) — exact release/src/Windows consumer review, archive retention and tracked file/byte deltas
- [R1 798-file Git-tree disposition matrix](maintenance/REPOSITORY_FINAL_INVENTORY.json) — complete per-file SHA, byte size, KEEP/UNKNOWN reason and old→new map
- [File-hygiene audit and decisions](maintenance/FILE_HYGIENE_AUDIT.md) — root/docs decisions, historical tooling and safety rationale
- [Complete baseline file inventory](maintenance/FILE_INVENTORY_MAIN_A1F7878.json) — all tracked source-tree files and conservative per-file dispositions

## Authority / current state

The actual current version, Work branch, Issue state, PR results and GitHub Releases are read **live** through GitHub. Do not infer current state from an old QA Wave, README release note or versioned architecture snapshot. GitHub Issues preserve implementation decisions and complete history.

## Product documentation and version history

- [Root product README](../README.md): original motivation, durable supported workflows, installation and limitations, not chronological release notes.
- [Canonical changelog](../CHANGELOG.md): historical version/correction details and precise provenance.
- [Legacy README guidance](history/README_GUIDANCE_PRE_KAR170.md): source-preserved passages from before KAR-170, **historical only**.
- [KAR-170 migration ledger](maintenance/KAR170_CHANGELOG_MIGRATION.json): deterministic source-section/checksum audit, not an independent changelog.

Documentation destinations and future edits follow [development guidelines](DEVELOPMENT_GUIDELINES.md) §12.
