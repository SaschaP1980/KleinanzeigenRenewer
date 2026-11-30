# KAR Development Operations — Configuration Record

> **Historical scope/status (2026-10-12):** This is an initial, narrowly scoped repository-configuration record. The fuller setup/runbook work was subsequently tracked and the corresponding Issues closed in [KAR-35](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/35) and [KAR-36](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/36). This archived configuration record does not itself prove completion or current settings; consult those Issues and read current GitHub configuration. The authoritative development and safety contracts remain in [DEVELOPMENT_GUIDELINES.md](DEVELOPMENT_GUIDELINES.md), [GITHUB_HOWTO.md](GITHUB_HOWTO.md), and the current workflows.

## GitHub main-branch ruleset — owner-selected baseline

**Repository:** [SaschaP1980/KleinanzeigenRenewer](https://github.com/SaschaP1980/KleinanzeigenRenewer)

**Evidence and verification boundary:** On **2026-10-12**, the owner showed the **New branch ruleset** configuration form and selected branch-rule checkboxes in the GitHub UI. The screenshots establish the **selected values before submission**, not that GitHub successfully saved, activated or enforces the resulting ruleset. Independent post-save ruleset readback is **PENDING**; **do not report branch protection as confirmed active** on the basis of those screenshots alone.

| Ruleset setting | Owner-selected configuration | Verification |
| --- | --- | --- |
| Ruleset name | `main protection` | Selected in creation form; saved state unverified |
| Enforcement status | `Active` | Selected in creation form; effective enforcement unverified |
| Target branches | `Default` (currently `main`) | Selected in creation form; saved target unverified |
| Bypass list | Empty | Visible in creation form; saved state unverified |
| `Restrict deletions` | **Enabled** | Checkbox selected; enforcement unverified |
| `Block force pushes` | **Enabled** | Checkbox selected; enforcement unverified |
| `Restrict creations` / `Restrict updates` | Disabled | Checkbox not selected |
| `Require a pull request before merging` | **Disabled for now** | Checkbox not selected |
| `Require status checks to pass` | **Disabled for now** | Checkbox not selected |
| Other rules displayed in the screenshots | Not enabled | Includes linear history, deployments, signed commits, code scanning, code quality, code coverage and Copilot review |

### Operational meaning and limitations

When saved and actually enforced for the default branch, this **baseline** is intended to prevent branch deletion and forced history rewrites. It **does not require PRs or passing CI checks** before a normal push to `main`; it does **not** by itself prohibit ordinary direct updates to `main`.

This limited initial policy deliberately preserves the existing development/release workflow:

- The normative [Fast Path](DEVELOPMENT_GUIDELINES.md) supports small, bounded, branchless changes directly on a freshly verified `main`, with its existing validation requirements.
- [`kar-release.yml`](../.github/workflows/kar-release.yml) calls [`scripts/archive-release-zip.sh`](../scripts/archive-release-zip.sh), which validates the released Chrome ZIP and then performs a normal `git push origin HEAD:refs/heads/main` to archive the identical binary under `release/`.
- Enabling mandatory PRs or branch-update status checks **without first adapting and validating these paths** could break release archiving or the agreed Fast Path. Such a change requires a separately scoped, authorized implementation, actual hosted tests and an explicit decision about the future direct-push contract.
- **Never** bypass or weaken release verification, main CI evidence, product safety checks or owner publication authorization merely to satisfy a ruleset.

### Remaining validation and future hardening

1. **PENDING:** Independently confirm that the `main protection` ruleset was actually created and is `Active`, matches the `Default`/`main` target, has no bypass actors, and enforces exactly the two selected protections. Read back saved configuration or effective rules via an actually supported GitHub settings/API interface. Do not infer success from the unsaved form or connector permissions.
2. **PENDING, separate authorization:** Evaluate full protection (mandatory PRs and/or status checks) together with a compatible release-archive and Fast-Path migration; change no settings until a tested approach is agreed.
3. **NOT NEEDED for the limited baseline:** New personal access tokens, broad administration bypasses or third-party integrations.

**Owner-side setup boundary:** This specific ruleset configuration was performed via the owner's GitHub UI because the available GitHub connector does not expose a verified ruleset-settings mutation/readback action. All routine code, Issue, PR, CI and supported GitHub operations remain agent-managed. The owner should not be asked to perform routine repository work merely because a connector operation is missing; evaluate narrowly scoped, auditable least-privilege alternatives first.

**Tracking:** [KAR-35 — DEV_OPS bootstrap](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/35) and [KAR-36 — autonomous runbook](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/36). This record captures the settings decision now; it does not mark either Wave complete.


## Historical branch retirement — verified operational record

**Current verification (2026-11-30, KAR-24 W6):** The repository API reports default branch `main` and `delete_branch_on_merge: true`. [Ruleset 24914830](https://github.com/SaschaP1980/KleinanzeigenRenewer/rules/24914830) was independently read through the ruleset API: name `main protection`, enforcement active, include `~DEFAULT_BRANCH`, exclude empty, bypass actors empty, exactly deletion and non_fast_forward rules. This supersedes the earlier *unverified saved-state* status for these settings, not the historical record of initial selection. Direct normal updates remain consistent with the observed rule list; mandatory PR/check rules are not configured in that ruleset. No settings mutation was performed; this is configuration readback, not a destructive enforcement probe. Broader setup/runbook and separate future hardening remain pending.

**Verified capability and boundaries:** The GitHub connector supports ordinary reads, Issue/comment writes, Git objects and expected-head branch updates, but does not expose direct branch deletion or archive tag creation. The KAR-24 authorized GitHub-native workflow used the repository's built-in token with scoped contents:write and necessary read access. Actual remote stale-lease rejection and disposable fixture deletion, twelve integrated branch deletions, five archive-tag creations and six archived branch deletions were verified. No PAT, settings changes, product mutations or Release publication. Native Issue status automation is tracked separately under [KAR-234](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/234); the handler/workflow implementation is not itself proof of live qualification. No claim of global atomicity across unrelated metadata or immutable archive tags. Follow the [normative retirement procedure](GITHUB_HOWTO.md#branch-retirement-and-no-debris-policy-kar-145--kar-24). The owner-approved prospective [mandatory completion gate](DEVELOPMENT_GUIDELINES.md#mandatory-branch-lifecycle-and-no-debris-completion-gate) makes verified absence of the final matching Work branch part of every completed Work/PR lifecycle. Repository auto-delete is the first mechanism, not the proof. Final merge authorization covers routine safe cleanup of the matching ref; preserve active work and unique history, independently verify absence, and document any pending/blocking cleanup instead of claiming full completion. This is a process rule, not a new automated workflow or permission change.

| Evidence | Actual hosted run |
| --- | --- |
| W2 dry-run, stale lease and twelve positive dry-run targets | [46388057863](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46388057863) |
| W2 real fixture deletion and stale lease refusal | [46388907672](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46388907672) |
| W3 actual twelve integrated branch deletions | [46390578232](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46390578232) |
| W4 actual five archive-tag creations and existing tag ancestry | [46391497665](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46391497665) |
| W5 actual six archived branch deletions | [46401153279](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46401153279) |

All eighteen historic target refs were removed and independently verified absent. Twelve integrated tips remain ancestors of main. The five exact `archive/KAR-73`, `archive/KAR-75`, `archive/KAR-77`, `archive/KAR-206`, `archive/KAR-235` tags preserve divergent histories; KAR-171 is reachable through peeled `v1.25.36`. All 112 historical ZIP path/blob pairs on the KAR-206 tip match the existing v1.25.36 tree; main retained its 102 ZIP paths. Six original version tags and six GitHub Releases were retained. No product version change. W6 final helper disposition, exact-main CI and inventory acceptance are recorded only upon verification in [KAR-24's canonical Rolling Comment](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/24#issuecomment-7273563703). Temporary administrative workflow sources must not become production workflows. This scoped update does not close the remaining comprehensive DEV_OPS governance/runbook requirements.


## Native Issue status adapter — KAR-234

Raw REST GET on an existing Issue exposes `status.name`, independently confirmed in KAR; normalized connector Issue reads omit it and the connector has no direct status write parameter. [LBS-293 donor](https://github.com/SaschaP1980/LenovoBootSelector/issues/293) demonstrates the API/token approach, not KAR readiness. The restricted KAR workflow and Python handler implement exact owner-created `/kar-status start` and `/kar-status backlog` commands, ephemeral job token, native status-only PATCH and independent readback. Offline positive/negative and workflow tests are invoked by the mandatory coverage gate. **Live KAR qualification PASS (2026-11-30):** on the owner-authorized disposable [KAR-245](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/245), actual default-branch start [46408577981](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46408577981), fresh repeated start/no-op [46408683136](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46408683136) and backlog [46408772975](https://github.com/SaschaP1980/KleinanzeigenRenewer/actions/runs/46408772975) all completed SUCCESS at exact main `0ead105082fa826727a255da2e247163fe1fee93`. Exact owner comment/Issue/run identities, structured PASS, independent raw status and unrelated metadata parity were verified for all three. Fixture returned to Backlog before ordinary closure, which was separately verified. Full evidence in [KAR-234](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/234). Productive use is qualified within the restricted scope; no productive status changes were made for qualification. Follow [the normative procedure and fallback](GITHUB_HOWTO.md#native-issue-status-kar-234). No PAT, settings changes, product ZIP/version changes or Release. Same-Issue concurrency is not a CAS or a durable replay ledger; fail closed on observed drift, reconcile uncertain results, coordinate manual edits and never blindly retry.
