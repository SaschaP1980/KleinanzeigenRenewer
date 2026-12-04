# KAR-269 — refresh domain characterization

Source basis: rejected exact Work candidate [2.0.17.0](https://github.com/SaschaP1980/KleinanzeigenRenewer/commit/9d94f5aa6a5cb36f25961b92de0dd3ec7cd8b174). The event producer inventory was inspected in background.js and the background controllers/services/repositories/lib. The existing IPC message type INVENTORY_DATA_CHANGED is retained. The native failure and diagnostic timeline are recorded in [Issue #269](https://github.com/SaschaP1980/KleinanzeigenRenewer/issues/269).

| Reason | Affected record lists | Producer / rationale |
| --- | --- | --- |
| saved | Inventory, also Trash if the exact overwritten ID is in the verified local Trash or membership is unknown | background.js saveInventory/commit; same classification for the direct single-capture callback |
| archive-insertion-saved | Same exact-ID membership rule | archive-insertion-verification-service.js |
| trash-expired-purged, trash-retention-configured, trash-retention-reset, trash-entry-deleted | Trash | background.js purge/retention/delete; explicit Trash-only UI refresh |
| inventory-online-status-confirmed, inventory-online-status-pending | Inventory | background.js online-status record update |
| renewal-draft-created, renewal-draft-discarded, renewal-verified | Inventory | renewal-workflow-controller.js, background.js, renewal-reinventory-flow.js and renewal-verification-flow.js |
| archive-insertion-recovery-complete | Inventory | archive-insertion-recovery-service.js verifies existing saved record; conservative Inventory read |
| renewal-updated | Inventory progress read without list invalidation | renewal-workflow-controller.js; preserve existing progress-only semantics |
| trash-template-updated, trash-template-published, trash-template-superseded, trash-template-inventoried | Neither | template-fill-controller.js and background.js; session updates; saved record has its own capture event |
| archive-insertion-completed | Neither | archive-insertion-verification-service.js completion metadata/notice; saved event separate |
| bulk-stop-requested, bulk-stopped-after-current, bulk-reconciliation-started | Neither | bulk-inventory-controller.js state transitions; storage listener owns bulk status |
| insertion-lock-acquired/released (trash-template, template-tab-closed, template-platform-error, archive-insertion, archive-insertion-platform-error) | Neither | template-fill-controller.js, tab-lifecycle-observer.js, archive-insertion-controller.js; sync lock/account controls in place |
| insertion-lock-acquired (renewal) | Neither | template-fill-controller.js; createRenewalSkeleton emits renewal-draft-created separately |
| insertion-lock-released (renewal, renewal-platform-error) | Inventory | template-fill-controller.js rollback can delete skeleton or change renewal projection; not lock-only |
| moved-to-trash, cleared-to-trash, bulk-reconciliation-to-trash, renewal-abandoned-local, renewal-candidate-removed-local, renewal-replacement-completed | Both | background.js, bulk-inventory-controller.js, bulk-reconciliation-service.js, remote-delete-replacement-service.js; membership changes |
| profile-selected, profile-backup-imported, profile-deleted, profile-migration | Both | profile-management-controller.js; scope/identity changes |
| bulk-finished, bulk-runtime-session-recovered, bulk-worker-timeout, platform-access-restricted, workflow-emergency-reset, renewal-emergency-candidate-recovered | Both (conservative) | background.js, bulk controllers/services, platform-safety-controller.js, workflow-emergency-reset-controller.js, remote-delete-replacement-service.js; mixed/recovery/finalization paths |
| mass-renewal-updated | Existing dedicated storage path, ignored in list event handler | mass-renewal-controller.js |
| Unknown/ambiguous reason or lock kind | Both | Fail-closed fallback; no guesses |

All routed requests still obtain profile, notice and lock state; no claim that zero LIST requests means zero IndexedDB access (profile counts and purge can read storage). Actual known-ID save classification is based on the verified currently selected-profile Trash snapshot and exact event inventory ID; unknown/loading membership and coalesced relevant events fall back to both. The existing purge event is retained. Direct capture merges queued invalidations, and overlapping generations carry unfinished loading views and progress reads; stale results cannot settle a new generation.

Same-profile active ready offsets are saved before invalidation, preserved through loading/error/overlap, restored once at matching ready render, and clamped by the browser. Actual selected profile changes clear offsets. Existing KAR-227 reveal remains intentional and wins over stale restore. In-place insertion controls retain independent local busy and live lock/account/profile readiness; no new IPC/public API or permissions.

Focused source-execution tests: tests/kar269-refresh-scope.cjs (modeled document geometry), plus retained KAR-269 and KAR-227 witnesses. Native timing/performance remains unmeasured.
