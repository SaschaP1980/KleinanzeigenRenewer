'use strict';
// KAR-210: validate reviewed inactive suites statically; no skip-test runner.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const RULES = Object.freeze({
  "tests/kar97-update-idle-policy.cjs": {
    "module": "lib/update-idle-policy.js",
    "matrix": "C02",
    "step": "S04",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v1238-profile-management-controller-runtime.cjs"
    ]
  },
  "tests/kar134-schema-core.cjs": {
    "module": "src/shared/template-schema-core.js",
    "matrix": "A03",
    "step": "S05",
    "status": "deferred-A",
    "owner": "package.json",
    "retained": [
      "tests/v12322-title-field-stability.cjs",
      "tests/kar132-modern-category-modal.cjs",
      "tests/kar132-wearables-attributes.cjs"
    ]
  },
  "tests/kar195-startup-atomic-fairness.cjs": {
    "module": "src/background/services/cross-worker-atomic-admission.js",
    "matrix": "C03/C05",
    "step": "S04/S07",
    "status": "split-C",
    "owner": "scripts/coverage-gate.sh",
    "retained": [
      "tests/v12217-trash-template-ui-recovery-runtime.cjs",
      "tests/v12218-trash-template-recovery-runtime.cjs",
      "tests/v12219-trash-template-session-isolation-runtime.cjs",
      "tests/v12220-trash-template-preview-recovery-runtime.cjs",
      "tests/v12317c2-trash-template-modal-reopen.cjs"
    ]
  },
  "tests/kar103-startup-owner-map.cjs": {
    "module": "lib/update-idle-policy.js",
    "matrix": "C02",
    "step": "S04",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v1156-a1-tab-registry-runtime.cjs",
      "tests/v1183-trash-runtime.cjs",
      "tests/v1194-reconciliation-fresh-source-runtime.cjs"
    ]
  },
  "tests/kar105-persisted-owner-observer.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "C02",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v1238-profile-management-controller-runtime.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs"
    ]
  },
  "tests/kar99-atomic-mv3-admission.cjs": {
    "module": "src/background/services/cross-worker-atomic-admission.js",
    "matrix": "C03",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v1238-profile-management-controller-runtime.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs"
    ]
  },
  "tests/kar99-p8-adversarial-races.cjs": {
    "module": "src/background/services/cross-worker-atomic-admission.js",
    "matrix": "C03",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v1238-profile-management-controller-runtime.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs"
    ]
  },
  "tests/kar99-p9-benign-start-contention.cjs": {
    "module": "src/background/services/cross-worker-atomic-admission.js",
    "matrix": "C03",
    "step": "S04",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v1238-profile-management-controller-runtime.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs"
    ]
  },
  "tests/kar197-publish-intent-contention.cjs": {
    "module": "src/background/services/auto-publish-intent-journal.js",
    "matrix": "C04",
    "step": "S04/S06/S07",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/v12317c1-template-module-public-api.cjs",
      "tests/v12315-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs"
    ]
  },
  "tests/kar199-phase4-journal-contention.cjs": {
    "module": "src/background/services/phase4-uncertainty-journal.js",
    "matrix": "C04",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v12318-inventory-module-public-api.cjs",
      "tests/v12019-phase3-edit-authority.cjs",
      "tests/v12315-runtime.cjs",
      "tests/v1194-reconciliation-fresh-source-runtime.cjs"
    ]
  },
  "tests/kar148-article-type.cjs": {
    "module": "src/app/inventory-card-renderer.js",
    "matrix": "B01",
    "step": "S08",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-baseline-retained-behavior.cjs",
      "tests/v12314-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "makeInfoLine('Artikeltyp'",
      "baselineBlob": "f3cc492f85469cc62a33f812fe5a5b2dcd2db726",
      "donorBlob": "d4381c4aa64f8532484daa5992a25249244cf774",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar150-ui-preference.cjs": {
    "module": "src/app/mass-renewal-ui-controller.js",
    "matrix": "B04",
    "step": "S08",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/v1233-mass-renewal-workflow-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v12226-paid-insertion-regression.cjs"
    ],
    "featureAbsence": {
      "marker": "massRenewalStopOnErrorPreferenceV1",
      "baselineBlob": "813aedc109538d3afb387f6f47648bdfe12fe303",
      "donorBlob": "1c22cb5bd91623337164744046fbc03622839c68",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar164-trash-sort.cjs": {
    "module": "src/app/inventory-view.js",
    "matrix": "B07",
    "step": "S09",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-baseline-retained-behavior.cjs",
      "tests/v12314-runtime.cjs",
      "tests/v1183-trash-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "deriveTrashView",
      "baselineBlob": "da0c66d512f939c1acf5285995ca6f6057154826",
      "donorBlob": "932da5bec1449715771a53221912e025ad001928",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar165-trash-retention-warning.cjs": {
    "module": "src/app/app.css",
    "matrix": "B06",
    "step": "S09",
    "status": "deferred-B",
    "owner": "scripts/coverage-gate.sh",
    "retained": [
      "tests/kar210-baseline-retained-behavior.cjs",
      "tests/v1183-trash-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "trash-retention-countdown-urgent",
      "baselineBlob": "4d69502577fd25ad94ac7a6dd80c9cc3a45afbe0",
      "donorBlob": "39248c01f41a7a1410411c7965624e525926b2ac",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar147-diagnostic-occupancy.cjs": {
    "module": "src/background/services/diagnostics-service.js",
    "matrix": "B10",
    "step": "S10",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-baseline-retained-behavior.cjs",
      "tests/v1177-performance1-diagnostics.cjs",
      "tests/v1200-diagnostic-reset.cjs",
      "tests/v1237-diagnostic-export-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "async function occupancy",
      "baselineBlob": "5c7f8f8d74a9fdbb47843a69a70a32fc1e7a7d94",
      "donorBlob": "7200c95284718a167013aabd045be4789b7c0c75",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar201-legacy-options.cjs": {
    "module": "src/shared/template-schema-core.js",
    "matrix": "A04",
    "step": "S05/S07",
    "status": "deferred-A",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar132-wearables-attributes.cjs",
      "tests/v12022-optional-images.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/v1234-template-fill-controller-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/v12317c1-template-module-public-api.cjs"
    ]
  },
  "tests/kar201-native-display-only.cjs": {
    "module": "src/shared/template-schema-core.js",
    "matrix": "A04",
    "step": "S05/S07",
    "status": "deferred-A",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar132-wearables-attributes.cjs",
      "tests/v12022-optional-images.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/v1234-template-fill-controller-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/v12317c1-template-module-public-api.cjs"
    ]
  },
  "tests/kar201-partial-archive-prefill.cjs": {
    "module": "src/shared/template-schema-core.js",
    "matrix": "B12",
    "step": "S05/S07",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar132-wearables-attributes.cjs",
      "tests/v12022-optional-images.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/v1234-template-fill-controller-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/v12317c1-template-module-public-api.cjs"
    ]
  },
  "tests/kar201-session-evidence.cjs": {
    "module": "src/content/template-publish-flow.js",
    "matrix": "A04/B12",
    "step": "S05/S07",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar132-wearables-attributes.cjs",
      "tests/v12022-optional-images.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/v1234-template-fill-controller-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/v12317c1-template-module-public-api.cjs"
    ],
    "featureAbsence": {
      "marker": "proof?.verified === true",
      "baselineBlob": "b4cb626bc91ca9389f9d997f9f161ef88ebdd16d",
      "donorBlob": "4aae30251e836646e595010619f4876fb7f7f635",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar201-manual-standalone.cjs": {
    "module": "src/background/controllers/template-fill-controller.js",
    "matrix": "B12",
    "step": "S05/S07",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar132-wearables-attributes.cjs",
      "tests/v12022-optional-images.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/v1234-template-fill-controller-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/v12317c1-template-module-public-api.cjs"
    ],
    "featureAbsence": {
      "marker": "async function approveManualStandaloneRelease",
      "baselineBlob": "c01b419766420bf1ed9b0e8cccb5d4a91e867cdd",
      "donorBlob": "d773395115da20d8ef3520b64decd20260aff2d9",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar199-emergency-reset-candidate-recovery.cjs": {
    "module": "src/background/services/remote-delete-replacement-service.js",
    "matrix": "B14",
    "step": "S06",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/v12230-global-emergency-reset.cjs",
      "tests/v12315-runtime.cjs",
      "tests/v12019-phase3-edit-authority.cjs"
    ],
    "featureAbsence": {
      "marker": "async function recoverEmergencyResetCandidateAtomic",
      "baselineBlob": "0d89fea2632e2135f72deca3fbc03514630762c5",
      "donorBlob": "b7bf8f08a43b46d36a85ef370c460203a168b687",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar199-phase4-ui-runtime.cjs": {
    "module": "src/app/inventory-formatting.js",
    "matrix": "A14/B16/C04",
    "step": "S06",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/v12019-phase3-edit-authority.cjs",
      "tests/v12315-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "source-delete-status-unverified",
      "baselineBlob": "45bd6f6aa9d10ade0079719d3976f976f06d05f1",
      "donorBlob": "7d8e5a43f6515649f9513c71ba487fc6c2c428ef",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar197-blocked-archive-runtime.cjs": {
    "module": "src/app/archive-insertion-ui-controller.js",
    "matrix": "B15/C04",
    "step": "S06/S07",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/v1237-diagnostic-export-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "publish-blocked",
      "baselineBlob": "08688155593fff5fadf7ea4add280909b7724bac",
      "donorBlob": "c8739f29bfb334a299cb3a36a800a59aa8d970e7",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar197-blocked-fill-runtime.cjs": {
    "module": "src/background/controllers/template-fill-controller.js",
    "matrix": "A10/B15/C04",
    "step": "S06/S07",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/v1234-template-fill-controller-runtime.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "publishBlockReason",
      "baselineBlob": "c01b419766420bf1ed9b0e8cccb5d4a91e867cdd",
      "donorBlob": "d773395115da20d8ef3520b64decd20260aff2d9",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar188-loading-state.cjs": {
    "module": "src/app/inventory-loading-state.js",
    "matrix": "B08/D",
    "step": "S08",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-loading-retention-baseline.cjs",
      "tests/v1192-inventory-scope-runtime.cjs",
      "tests/v1238-profile-management-controller-runtime.cjs"
    ]
  },
  "tests/kar186-retention-hydration.cjs": {
    "module": "src/app/trash-retention-settings-controller.js",
    "matrix": "B05/B09/D",
    "step": "S09",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-loading-retention-baseline.cjs",
      "tests/v1183-trash-runtime.cjs",
      "tests/kar210-baseline-retained-behavior.cjs"
    ]
  },
  "tests/kar191-diagnostic-recovery.cjs": {
    "module": "src/background/background-message-router.js",
    "matrix": "B10/B11/C03/C05",
    "step": "S04/S10",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-diagnostics-baseline.cjs",
      "tests/kar210-baseline-retained-behavior.cjs",
      "tests/v1237-diagnostic-export-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "withWorkflowAdmission",
      "baselineBlob": "4e016a82054d8647b7a9fc5fd24d47c394d58b46",
      "donorBlob": "a736990f5b93c13b93b37de92fca3b6f24432f29",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar191-diagnostic-zip-integrity.cjs": {
    "module": "src/app/diagnostics-controls-controller.js",
    "matrix": "B10/B11/C05",
    "step": "S10",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-diagnostic-zip-integrity.cjs",
      "tests/kar210-diagnostics-baseline.cjs",
      "tests/v1237-diagnostic-export-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "function boundedRequest",
      "baselineBlob": "c1bc81088780eb534d57cb939f6a211e8b52ee68",
      "donorBlob": "555aa5b606379a25ec4fc1fe62cd284ea215ad8a",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar193-diagnostic-reset.cjs": {
    "module": "src/app/diagnostics-controls-controller.js",
    "matrix": "B11/C03/C05",
    "step": "S04/S10",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-diagnostics-baseline.cjs",
      "tests/v1200-diagnostic-reset.cjs",
      "tests/kar210-baseline-retained-behavior.cjs"
    ],
    "featureAbsence": {
      "marker": "resetTimeoutMs",
      "baselineBlob": "c1bc81088780eb534d57cb939f6a211e8b52ee68",
      "donorBlob": "555aa5b606379a25ec4fc1fe62cd284ea215ad8a",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar185-startup-inventory-regression.cjs": {
    "module": "src/app/inventory-loading-state.js",
    "matrix": "B08",
    "step": "S08",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-loading-retention-baseline.cjs",
      "tests/v1238-profile-management-controller-runtime.cjs"
    ]
  },
  "tests/kar161-trash-retention.cjs": {
    "module": "src/background/services/trash-service.js",
    "matrix": "B05/B09/D",
    "step": "S03/S09",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-bootstrap-schema-boundaries.cjs",
      "tests/kar210-loading-retention-baseline.cjs",
      "tests/v1183-trash-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "async function previewRetentionChange",
      "baselineBlob": "a5cb8f0b7fbca13b27b7eba6f3cd0303d56bedf9",
      "donorBlob": "123b7e2c89b3ce101a23c1e29c819a480574a254",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar134-l15-automatic-schema.cjs": {
    "module": "src/shared/template-schema-core.js",
    "matrix": "A03/A04/D05",
    "step": "S05/S07/S11",
    "status": "deferred-A",
    "owner": "package.json",
    "retained": [
      "tests/kar210-bootstrap-schema-boundaries.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/v12317c1-template-module-public-api.cjs",
      "tests/v12226-paid-insertion-regression.cjs"
    ]
  },
  "tests/kar175-inventory-capture.cjs": {
    "module": "src/background/services/inventory-capture-service.js",
    "matrix": "A03/D05",
    "step": "S05/S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-inventory-save-refresh-baseline.cjs",
      "tests/jpeg.cjs",
      "tests/v1160-inventory-capture-runtime.cjs",
      "tests/v12313-inventory-capture-runtime.cjs"
    ]
  },
  "tests/kar175-inventory-refresh.cjs": {
    "module": "src/background/services/inventory-refresh-service.js",
    "matrix": "A01/A13/D05",
    "step": "S06/S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-inventory-save-refresh-baseline.cjs",
      "tests/v12019-phase3-edit-authority.cjs",
      "tests/v12315-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs"
    ]
  },
  "tests/kar175-renewal-public-evidence.cjs": {
    "module": "src/background/services/renewal-public-evidence-coordinator.js",
    "matrix": "A11/D05",
    "step": "S06/S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/v12010-managed-navigation-runtime.cjs",
      "tests/v1236-public-listing-evidence-runtime.cjs"
    ]
  },
  "tests/kar175-renewal-phase1-retry.cjs": {
    "module": "src/background/services/renewal-phase1-retry-service.js",
    "matrix": "A10/D05",
    "step": "S06/S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-phase1-retry-baseline.cjs",
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/kar210-kar197-baseline-safety.cjs"
    ]
  },
  "tests/kar175-manual-navigation.cjs": {
    "module": "src/background/controllers/manual-listing-navigation-controller.js",
    "matrix": "D05",
    "step": "S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/v1236-public-listing-evidence-runtime.cjs"
    ]
  },
  "tests/kar175-diagnostic-correlation.cjs": {
    "module": "src/background/services/diagnostic-correlation-service.js",
    "matrix": "D05",
    "step": "S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-correlation-url-baseline.cjs",
      "tests/v1150-correlation-runtime.cjs",
      "tests/v1153-correlation-propagation.cjs"
    ]
  },
  "tests/kar175-listing-url-evidence.cjs": {
    "module": "src/background/services/listing-url-evidence-service.js",
    "matrix": "A11/D05",
    "step": "S06/S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-correlation-url-baseline.cjs",
      "tests/v12010-managed-navigation-runtime.cjs",
      "tests/v1236-public-listing-evidence-runtime.cjs"
    ]
  },
  "tests/kar175-publish-intent-authorization.cjs": {
    "module": "src/background/services/publish-intent-authorization-service.js",
    "matrix": "A08/A09/A10/A11/C04/D05",
    "step": "S04/S06/S11",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar175-phase1-retry-baseline.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v12226-paid-insertion-regression.cjs"
    ]
  },
  "tests/kar175-background-budget.cjs": {
    "module": "src/background/services/inventory-capture-service.js",
    "matrix": "C04/D05",
    "step": "S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-budget-schema-baseline.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/kar210-inventory-save-refresh-baseline.cjs"
    ]
  },
  "tests/kar175-trash-template-publish-detection.cjs": {
    "module": "src/background/services/trash-template-publish-detection-service.js",
    "matrix": "A15/D05",
    "step": "S07/S11",
    "status": "deferred-D",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-trash-template-baseline.cjs",
      "tests/v12217-trash-template-recovery-runtime.cjs",
      "tests/v12219-trash-template-session-isolation-runtime.cjs",
      "tests/kar210-kar175-correlation-url-baseline.cjs"
    ]
  },
  "tests/kar134-runtime-cleanup.cjs": {
    "module": "src/shared/template-schema-core.js",
    "matrix": "A03/A06/D05",
    "step": "S03/S05/S11",
    "status": "deferred-A",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-budget-schema-baseline.cjs",
      "tests/kar210-bootstrap-schema-boundaries.cjs",
      "tests/kar210-kar201-baseline-safety.cjs"
    ]
  },
  "tests/kar134-schema-preflight.cjs": {
    "module": "src/content/template-schema-preflight.js",
    "matrix": "A02/A03/A04/A05/A06",
    "step": "S03/S05/S07",
    "status": "deferred-A",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar175-budget-schema-baseline.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/v12317-template-filler-runtime.cjs",
      "tests/v12317c1-template-module-public-api.cjs"
    ]
  },
  "tests/kar99-p13-persisted-owner-callback-closure.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "A08/A14/C02/C03",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1236-bulk-controller-runtime.cjs",
      "tests/v12313c1-bulk-reentry-rehydration-regression.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/kar210-kar199-baseline-reset.cjs"
    ]
  },
  "tests/kar99-p13-native-transaction-closure.cjs": {
    "module": "src/background/services/additional-owner-observer.js",
    "matrix": "C01/C02",
    "step": "S04",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/kar210-kar175-budget-schema-baseline.cjs"
    ]
  },
  "tests/kar99-p13-managed-tabs-closure.cjs": {
    "module": "src/background/services/additional-owner-observer.js",
    "matrix": "A08/A14/C02/C03",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1156-a1-tab-registry-runtime.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/kar210-kar199-baseline-reset.cjs"
    ]
  },
  "tests/kar99-p13-emergency-recovery-closure.cjs": {
    "module": "src/background/services/additional-owner-observer.js",
    "matrix": "A14/C02/C03/C05",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/v12223c2-reset-recovery-archive-regression.cjs",
      "tests/v12230-global-emergency-reset.cjs",
      "tests/v12213-bulk-deadlock-runtime.cjs"
    ]
  },
  "tests/kar99-p13-profile-account-closure.cjs": {
    "module": "src/background/services/additional-owner-observer.js",
    "matrix": "A08/A16/C02/C03",
    "step": "S03/S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/v1238-profile-management-controller-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v12010-account-gate-runtime.cjs",
      "tests/v1181-profile-backup-zip-runtime.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs"
    ]
  },
  "tests/kar158-compact-category.cjs": {
    "module": "src/app/record-card-view.js",
    "matrix": "B01/B02",
    "step": "S08",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar158-compact-baseline.cjs",
      "tests/kar210-baseline-retained-behavior.cjs",
      "tests/v12314-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "categoryLine.title = categoryLine.textContent",
      "baselineBlob": "6e9974cedd71c092df0a09b3b49f6502073e18a5",
      "donorBlob": "2e9c7bce7209eefd9ed7efb568f5e331a8817ada",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar151-mass-title-search.cjs": {
    "module": "src/app/mass-renewal-ui-controller.js",
    "matrix": "B03",
    "step": "S08",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar151-selection-baseline.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs"
    ],
    "featureAbsence": {
      "marker": "massRenewalSearchInput",
      "baselineBlob": "813aedc109538d3afb387f6f47648bdfe12fe303",
      "donorBlob": "1c22cb5bd91623337164744046fbc03622839c68",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar150-stop-on-error.cjs": {
    "module": "src/app/mass-renewal-ui-controller.js",
    "matrix": "A07/A09/A14/B04/C05",
    "step": "S06/S08",
    "status": "deferred-B",
    "owner": "package.json",
    "retained": [
      "tests/kar210-kar150-mass-baseline.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/v12227-paid-insertion-lock-reset-regression.cjs"
    ],
    "featureAbsence": {
      "marker": "massRenewalStopOnErrorPreferenceV1",
      "baselineBlob": "813aedc109538d3afb387f6f47648bdfe12fe303",
      "donorBlob": "1c22cb5bd91623337164744046fbc03622839c68",
      "donorCommit": "4d7ae5130730776927748e2517fdf9aadaf098cd"
    }
  },
  "tests/kar99-workflow-fence.cjs": {
    "module": "src/background/services/update-workflow-fence.js",
    "matrix": "C02/C03",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/kar68-native-status-gateway.cjs",
      "tests/kar69-native-check.cjs",
      "tests/v12312-background-message-router-runtime.cjs"
    ]
  },
  "tests/kar101-autonomous-admission.cjs": {
    "module": "src/background/services/update-workflow-fence.js",
    "matrix": "A08/A14/C03",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs",
      "tests/kar210-kar175-phase1-retry-baseline.cjs",
      "tests/kar210-kar199-baseline-reset.cjs"
    ]
  },
  "tests/kar107-autonomous-owner-coverage.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "A08/A14/C02/C03",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/v1233-mass-renewal-workflow-runtime.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/v1236-bulk-controller-runtime.cjs"
    ]
  },
  "tests/kar109-routed-owner-inflight.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "A08/C02/C03",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v12312-background-message-router-runtime.cjs",
      "tests/v12225-message-contract-enforcement-runtime.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs"
    ]
  },
  "tests/kar111-identity-uncertainty.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "A08/A16/C02/C03",
    "step": "S03/S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/v1238-profile-management-controller-runtime.cjs"
    ]
  },
  "tests/kar113-renewal-detached-admission.cjs": {
    "module": "src/background/services/update-workflow-fence.js",
    "matrix": "A07/A08/A14/C03",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs",
      "tests/kar210-kar175-phase1-retry-baseline.cjs"
    ]
  },
  "tests/kar115-automatic-phase4-admission.cjs": {
    "module": "src/background/services/update-workflow-fence.js",
    "matrix": "A07/A12/A14/C03",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/v1231-renewal-workflow-runtime.cjs"
    ]
  },
  "tests/kar117-uncertain-phase4-journal.cjs": {
    "module": "src/background/services/phase4-uncertainty-journal.js",
    "matrix": "A12/A14/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs"
    ]
  },
  "tests/kar124-phase4-journal-owner-observer.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "A08/A14/C02/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs",
      "tests/v1238-account-session-controller-runtime.cjs"
    ]
  },
  "tests/kar128-manual-phase4-journal-boundary.cjs": {
    "module": "src/background/services/phase4-uncertainty-journal.js",
    "matrix": "A08/A12/A14/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-kar199-baseline-reset.cjs",
      "tests/v1238-account-session-controller-runtime.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs"
    ]
  },
  "tests/kar99-phase4-resolution-observer.cjs": {
    "module": "src/background/services/phase4-uncertainty-journal.js",
    "matrix": "A12/A14/C02/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs"
    ]
  },
  "tests/kar99-phase4-journal-atomic.cjs": {
    "module": "src/background/services/phase4-uncertainty-journal.js",
    "matrix": "A08/A12/A14/C03/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs"
    ]
  },
  "tests/kar99-phase4-outcome-reconciliation.cjs": {
    "module": "src/background/services/phase4-uncertainty-journal.js",
    "matrix": "A11/A12/A13/A14/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1177-performance4-phase4.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs"
    ]
  },
  "tests/kar99-p13f2e2d2b2a-real-publish-route.cjs": {
    "module": "src/background/services/cross-worker-atomic-admission.js",
    "matrix": "A08/A09/A10/C03/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs"
    ]
  },
  "tests/kar99-p13f2e2d2b1-token-witness.cjs": {
    "module": "src/background/services/cross-worker-atomic-admission.js",
    "matrix": "A08/A10/A12/A14/C03/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs"
    ]
  },
  "tests/kar99-p13f2e2d2a-remote-admission-lineage.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "A08/A10/A12/A14/C02/C03/C04",
    "step": "S03/S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs"
    ]
  },
  "tests/kar99-p13f2e2d1-admission-history.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "A08/A14/C02/C03",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs"
    ]
  },
  "tests/kar99-p13f2e2c-remote-source-evidence.cjs": {
    "module": "src/background/services/persisted-owner-observer.js",
    "matrix": "A08/A10/A12/A14/C02/C04",
    "step": "S03/S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs",
      "tests/kar210-kar199-baseline-phase4.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs"
    ]
  },
  "tests/kar99-auto-publish-intent.cjs": {
    "module": "src/background/services/auto-publish-intent-journal.js",
    "matrix": "A08/A09/A10/C03/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp38-ingress-product-witness.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs"
    ]
  },
  "tests/kar99-publish-outcome.cjs": {
    "module": "src/background/services/auto-publish-intent-journal.js",
    "matrix": "A08/A10/A11/A14/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp38-ingress-product-witness.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs"
    ]
  },
  "tests/kar99-p6-adversarial.cjs": {
    "module": "src/background/services/auto-publish-intent-journal.js",
    "matrix": "A08/A09/A10/A11/A14/C03/C04",
    "step": "S03/S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp38-ingress-product-witness.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/kar210-kar175-public-navigation-baseline.cjs"
    ]
  },
  "tests/kar99-p6-ingress-closure.cjs": {
    "module": "src/background/services/auto-publish-intent-journal.js",
    "matrix": "A09/A10/A11/A12/A14/C03/C04",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp38-ingress-product-witness.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1177-performance4-phase4.cjs",
      "tests/kar210-cp36-phase4-product-witness.cjs"
    ]
  },
  "tests/kar99-additional-owner-producers.cjs": {
    "module": "src/background/services/additional-owner-observer.js",
    "matrix": "A08/A14/C01/C02/C03",
    "step": "S04/S06",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp38-ingress-product-witness.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1238-account-session-controller-runtime.cjs"
    ]
  },
  "tests/kar99-p7-integrated-owner-authority.cjs": {
    "module": "src/background/services/additional-owner-observer.js",
    "matrix": "A08/A14/C02/C03",
    "step": "S04/S06",
    "status": "excluded-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp38-ingress-product-witness.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1234-insertion-lock-runtime.cjs"
    ]
  },
  "tests/kar130-archive-detached-admission.cjs": {
    "module": "src/background/services/update-workflow-fence.js",
    "matrix": "A07/A08/A14/C03",
    "step": "S04/S06/S07",
    "status": "split-C",
    "owner": "package.json",
    "retained": [
      "tests/kar210-cp38-ingress-product-witness.cjs",
      "tests/kar210-kar197-baseline-safety.cjs",
      "tests/kar210-kar201-baseline-safety.cjs",
      "tests/kar210-cp37-outcome-product-witness.cjs",
      "tests/kar210-cp35-owner-product-witness.cjs",
      "tests/v12226-paid-insertion-regression.cjs",
      "tests/kar210-p13-persisted-owner-baseline.cjs",
      "tests/v1235-archive-insertion-controller-runtime.cjs",
      "tests/v12223c2-reset-recovery-archive-regression.cjs"
    ]
  }
});
// Owner scope reset: exact later-only RED sources, not a test runner or generic skip.
const SCOPE_RESET_DEFERRED = Object.freeze([
  {
    "test": "tests/kar199-phase4-no-transport-replay.cjs",
    "blob": "c5a2fe989cd5777d18bf4c79aa3930cd87da9b94",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06",
    "redRun": 45709808541,
    "redCommandIndex": 6,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar199-phase4-bounded-runtime.cjs",
    "blob": "706b7e9495c5e8ffaaf8f92b74ede2afd09f3fe7",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06",
    "redRun": 45709808541,
    "redCommandIndex": 7,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar199-phase4-unverified-state-runtime.cjs",
    "blob": "6ad7e4d1351fe3d71f3f62b8bbaeaad489cf47aa",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06",
    "redRun": 45709808541,
    "redCommandIndex": 8,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-cp36-phase4-unknown-witness.cjs",
    "blob": "70d3c91e46d114e6111340c8d32f97b65b76faec",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06",
    "redRun": 45709808541,
    "redCommandIndex": 11,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-cp38-publish-uncertainty-witness.cjs",
    "blob": "40c5fec6b7f45fc2367118d9669be3dad65f4d3a",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06/S07",
    "redRun": 45709808541,
    "redCommandIndex": 14,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-diagnostic-reset-unknown.cjs",
    "blob": "a6f9f3c726f979add3531ae9d34c55a7d876ffe1",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S10",
    "redRun": 45709808541,
    "redCommandIndex": 19,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-startup-isolation-witness.cjs",
    "blob": "b31f4079d028c4691395986e70269e73e6ef0717",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S08",
    "redRun": 45709808541,
    "redCommandIndex": 20,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-kar134-legacy-session-witness.cjs",
    "blob": "3a9cfca5c9561f7d729fdf1de8cc60352b888d0b",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S03/S05",
    "redRun": 45709808541,
    "redCommandIndex": 28,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-p13-lock-read-uncertainty.cjs",
    "blob": "02cefe5a571a6258a21affade7c9f341e5732677",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06",
    "redRun": 45709808541,
    "redCommandIndex": 31,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-kar150-uncertain-start-witness.cjs",
    "blob": "e2ec86af500c9df5450d198b64d747f9569be090",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06/S08",
    "redRun": 45709808541,
    "redCommandIndex": 35,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar99-p9-tab-gone-monotonic.cjs",
    "blob": "ae811891b93f36b57ec3dc47dafc4a7029fe46aa",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06",
    "redRun": 45709808541,
    "redCommandIndex": 39,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-p9-independent-tab-lifecycle.cjs",
    "blob": "3062c31fc4ec9b69a831216012982a8c9ccdff18",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S06",
    "redRun": 45709808541,
    "redCommandIndex": 40,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  },
  {
    "test": "tests/kar210-kar132-independent-modal.cjs",
    "blob": "e7abd647a48c4755ccd1b23d670bfea7d75b1d1b",
    "status": "deferred-post-baseline",
    "owner": "package.json",
    "step": "S05",
    "redRun": 45709808541,
    "redCommandIndex": 43,
    "reason": "Absent from original v1.23.48 test suite and tree; owner scope reset retains historical safeguards unchanged. Original later RED and source preserved; no PASS credit or future implementation approval."
  }
]);
const OWNERS = Object.freeze(["package.json","scripts/build.sh","scripts/coverage-gate.sh",".github/workflows/kar-work-pr.yml",".github/workflows/kar-ci.yml",".github/workflows/kar-release.yml"]);
const LEDGER = 'docs/maintenance/KAR210_ACTIVE_TEST_DISPOSITIONS.json';
const WITNESS = 'tests/kar210-trash-template-recovery-coalescing.cjs';
const ORIGINAL = 'tests/kar195-startup-atomic-fairness.cjs';
const gitBlob = b => crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const normalize = s => s.replace(/\\/g,'/').replace(/\/{2,}/g,'/');
const references = s => new Set([...normalize(s).matchAll(/tests\/[A-Za-z0-9_.\/-]+\.(?:cjs|mjs|js|py|ps1|json|sh|txt)/g)].map(m=>m[0]));

function validateDispositions(root) {
  const file = rel => path.join(root,rel);
  const read = rel => fs.readFileSync(file(rel));
  const json = rel => JSON.parse(read(rel));
  const version = execFileSync('python3',[file('scripts/product_version.py'),'--root',root],{encoding:'utf8'}).trim();
  const {assertRestoredBaselineVersion,expectedRestoredBlob,expectedRestoredPackage,isS09Version,S09_SCOPE,isS03Version,S03_SCOPE,isS04Version,S04_SCOPE,isS06Version,S06_SCOPE,isS07Version,isS08Version,S08_SCOPE,isS10Version,S10_SCOPE,isS11Version,S11_SCOPE}=require('./current-patch-policy.cjs');
  assert.equal(assertRestoredBaselineVersion(root),version,'Only reviewed restored baseline or exact hotfix');
  const ledger=json(LEDGER);
  assert.equal(ledger.schema,2);
  assert.equal(ledger.issue,210);
  assert.equal(ledger.version,'2.0.0.0');
  assert.deepEqual(ledger.entries.map(e=>e.test).sort(),Object.keys(RULES).sort(),'Missing, duplicate or unreviewed disposition');
  const source=json('docs/maintenance/KAR210_BASELINE_RESTORE_LEDGER.json');
  const target=json('docs/maintenance/KAR210_BASELINE_TARGET.json');
  assert.equal(source.issue,210);
  assert.equal(target.issue,210);
  assert.equal(target.version,'2.0.0.0');
  const safety=json('coverage/safety-critical-public-apis.json');
  assert.ok(Array.isArray(safety.apis)&&safety.apis.length>=15,'Missing safety reference evidence');
  const commands=json('package.json').scripts.test.split(' && ');
  const ownerRefs=new Map(OWNERS.map(owner=>[owner,references(read(owner).toString())]));
  const allowlist=read('scripts/package.py').toString().split(/\r?\n/).find(s=>s.startsWith('runtime='));
  assert.ok(allowlist,'Missing explicit runtime packaging array');
  const packaged=[...allowlist.matchAll(/'([^']+)'/g)].map(m=>m[1]);
  assert.deepEqual(packaged,expectedRestoredPackage(version,target),'Reviewed package scope drift');
  const reactivated = new Set(isS09Version(version) ? S09_SCOPE.reactivatedTests : []);
  const s08Active = new Set(isS08Version(version)?S08_SCOPE.reactivatedTests:[]);
  if(isS08Version(version)){
    assert.deepEqual(json('docs/maintenance/KAR228_SUCCESSOR_SCOPE.json'),S08_SCOPE,'S08 exact successor ledger changed');
    const changed=new Set(S08_SCOPE.runtimeChanges.map(r=>r.path));
    assert.deepEqual(ledger.entries.filter(e=>changed.has(e.module)).map(e=>e.test).sort(),[...s08Active,...S08_SCOPE.retainedAffectedTests].sort(),'Every affected historical disposition reviewed');
    for(const test of S08_SCOPE.retainedAffectedTests)assert.ok(reactivated.has(test),'S08 must preserve affected S09 witness');
    for(const test of [...s08Active,'tests/kar228-startup-isolation.cjs','tests/kar228-successor-contract.cjs']){
      assert.ok(commands.includes('node '+test),'S08 test must run in mandatory npm test: '+test);
      assert.ok(ownerRefs.get('scripts/build.sh').has(test),'S08 test must run in build: '+test);
    }
  }
  const s10Active=new Set(isS10Version(version)?S10_SCOPE.reactivatedTests:[]);
  const s10Partial=new Set(isS10Version(version)?S10_SCOPE.reactivatedPartialTests:[]);
  if(isS10Version(version)){
    assert.deepEqual(json('docs/maintenance/KAR230_SUCCESSOR_SCOPE.json'),S10_SCOPE,'S10 exact successor ledger changed');
    const changed=new Set(S10_SCOPE.runtimeChanges.map(r=>r.path));
    assert.deepEqual(ledger.entries.filter(e=>changed.has(e.module)).map(e=>e.test).sort(),[...s10Active,...S10_SCOPE.retainedAffectedTests,...S10_SCOPE.splitExcludedTests].sort(),'Every affected S10 historical disposition reviewed');
    for(const test of S10_SCOPE.retainedAffectedTests)assert.ok(reactivated.has(test),'S10 must preserve affected S09 witness');
    for(const test of [...s10Active,'tests/kar230-successor-contract.cjs']){
      assert.ok(commands.includes('node '+test));assert.ok(ownerRefs.get('scripts/build.sh').has(test));
    }
    for(const test of [...s10Partial,'tests/kar230-diagnostics.cjs']){
      assert.ok(commands.includes('node --test '+test));assert.ok(ownerRefs.get('scripts/build.sh').has(test));
    }
  }
  if(isS11Version(version)){
    assert.deepEqual(json('docs/maintenance/KAR232_SUCCESSOR_SCOPE.json'),S11_SCOPE,'S11 exact successor ledger changed');
    for(const test of [...S11_SCOPE.replacementWitnesses.map(r=>r.witness),'tests/kar232-successor-contract.cjs']){
      assert.ok(commands.includes('node '+test),'S11 witness must run in mandatory npm test');
      assert.ok(ownerRefs.get('scripts/build.sh').has(test),'S11 witness must run in build');
    }
    assert.deepEqual(ledger.entries.filter(e=>S11_SCOPE.addedRuntime.includes(e.module)).map(e=>e.test).sort(),S11_SCOPE.replacementWitnesses.map(r=>r.original).sort(),'Every restored owner disposition reviewed');
  }
  const s06Active = new Set(isS06Version(version)?S06_SCOPE.reactivatedTests:[]);
  if(isS06Version(version)){
    assert.deepEqual(json('docs/maintenance/KAR222_SUCCESSOR_SCOPE.json'),S06_SCOPE,'S06 exact source and disposition ledger changed');
    assert.ok(commands.includes('node tests/kar222-focused-gate.cjs'),'S06 partial witness gate required');
    assert.ok(ownerRefs.get('scripts/build.sh').has('tests/kar222-focused-gate.cjs'));
    for(const entry of S06_SCOPE.partialTests)assert.equal(gitBlob(read(entry.path)),['2.0.11.0','2.0.11.1','2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5','2.0.11.6','2.0.12.0','2.0.13.0','2.0.14.0','2.0.15.0','2.0.16.0','2.0.17.0','2.0.18.0','2.0.19.0','2.0.19.1'].includes(version)&&entry.path==='tests/kar222-publication-identity-witness.cjs'?'148d63c9c12d248a06e1ed02044e36c969e738fd':entry.blob,'S06 exact partial witness source changed');
    for(const test of s06Active){
      assert.ok(commands.includes('node '+test),'S06 reactivated test must run in mandatory npm test: '+test);
      assert.ok(ownerRefs.get('scripts/build.sh').has(test),'S06 reactivated test must run in build: '+test);
    }
  }
  if(isS03Version(version)) {
    const changed = new Set(S03_SCOPE.runtimeChanges.map(r=>r.path));
    const affected=ledger.entries.filter(e=>changed.has(e.module)&&e.featureAbsence).map(e=>({test:e.test,module:e.module,marker:e.featureAbsence.marker})).sort((a,b)=>a.test.localeCompare(b.test));
    assert.deepEqual(affected,[...S03_SCOPE.retainedDeferredCapabilityChecks].sort((a,b)=>a.test.localeCompare(b.test)),'S03 must review every affected historical absence check');
  }
  if (isS09Version(version)) assert.deepEqual([...reactivated].sort(), ["tests/kar161-trash-retention.cjs","tests/kar164-trash-sort.cjs","tests/kar165-trash-retention-warning.cjs","tests/kar186-retention-hydration.cjs"]);
  if(isS04Version(version)) {
    const changed=new Set(S04_SCOPE.runtimeChanges.map(r=>r.path));
    const affected=ledger.entries.filter(e=>changed.has(e.module)&&e.featureAbsence).map(e=>({test:e.test,module:e.module,marker:e.featureAbsence.marker,state:reactivated.has(e.test)?'retained-active':'retained-deferred'})).sort((a,b)=>a.test.localeCompare(b.test));
    assert.deepEqual(affected,[...S04_SCOPE.affectedHistoricalCapabilityChecks].sort((a,b)=>a.test.localeCompare(b.test)),'S04 review of every affected historical capability check');
  }
  const retiredS04=isS04Version(version)?require('./kar217-updater-test-disposition.cjs').validateS04Dispositions(root):new Map();
  const inactive=new Map();
  for(const e of ledger.entries) {
    const expected=RULES[e.test];
    for(const key of ['module','matrix','step','status','owner']) assert.equal(e[key],expected[key],'Unreviewed '+key+' for '+e.test);
    assert.deepEqual(e.retained,expected.retained);
    assert.ok(typeof e.reason==='string'&&e.reason.length>40);
    const record=source.tests.find(r=>r.path===e.test);
    assert.equal(record?.workBlob,e.blob,'Original test provenance mismatch');
    assert.match(e.blob,/^[a-f0-9]{40}$/);
    assert.equal(gitBlob(read(e.test)),['2.0.18.0','2.0.19.0','2.0.19.1'].includes(version)&&e.test==='tests/kar185-startup-inventory-regression.cjs'?'1bc83d99b7f9a4fc7d777d84ba8dd6099566677e':e.blob,'Historical test source changed');
    assert.deepEqual(e.featureAbsence,expected.featureAbsence,'Unreviewed feature absence evidence');
    if(s08Active.has(e.test)||s10Active.has(e.test)){
      assert.ok(packaged.includes(e.module),'S08 reactivated capability must be packaged');
      const historical=target.expected.find(r=>r.path===e.module)?.sha;
      assert.equal(gitBlob(read(e.module)),expectedRestoredBlob(version,e.module,historical),'S08 exact capability source changed');
      if(e.featureAbsence)assert.ok(read(e.module).toString().includes(e.featureAbsence.marker),'S08 capability absent');
      for(const retained of e.retained)assert.ok(commands.includes('node '+retained)||commands.includes('node --test '+retained),'Retained witness not invoked: '+retained);
      continue;
    }
    if(s06Active.has(e.test)){
      assert.ok(e.featureAbsence&&packaged.includes(e.module),'S06 reactivated capability must be packaged');
      assert.equal(gitBlob(read(e.module)),expectedRestoredBlob(version,e.module,e.featureAbsence.baselineBlob),'S06 exact reactivated capability source changed');
      assert.ok(read(e.module).toString().includes(e.featureAbsence.marker),'S06 reactivated capability absent');
      for(const retained of e.retained)assert.ok(commands.includes('node '+retained)||commands.includes('node --test '+retained),'Retained baseline test not invoked: '+retained);
      continue;
    }
    if (reactivated.has(e.test)) {
      assert.ok(packaged.includes(e.module),'Reactivated S09 module must be packaged');
      const historical = target.expected.find(r=>r.path===e.module)?.sha;
      assert.equal(gitBlob(read(e.module)),expectedRestoredBlob(version,e.module,historical),'Exact S09 reactivation source changed');
      if(e.featureAbsence) assert.ok(read(e.module).toString().includes(e.featureAbsence.marker),'Reactivated capability absent');
      assert.ok(commands.includes('node '+e.test),'Reactivated S09 test must run in mandatory npm test');
      assert.ok(ownerRefs.get('scripts/build.sh').has(e.test),'Reactivated S09 test must run in build');
      for(const retained of e.retained) assert.ok(commands.includes('node '+retained)||commands.includes('node --test '+retained),'Retained baseline test not invoked: '+retained);
      continue;
    }
    if(e.featureAbsence) {
      const proof=e.featureAbsence;
      assert.ok(['deferred-B','split-C'].includes(e.status),'Unexpected disposition for a packaged module');
      assert.equal(target.expected.find(r=>r.path===e.module)?.sha,proof.baselineBlob,'Missing exact historical feature source');
      assert.equal(gitBlob(read(e.module)),expectedRestoredBlob(version,e.module,proof.baselineBlob),'Baseline capability source changed; re-evaluate disposition');
      assert.ok(packaged.includes(e.module)&&!target.absent.includes(e.module));
      if(isS10Version(version)&&S10_SCOPE.splitExcludedTests.includes(e.test)) {
        assert.equal(read(e.module).toString().includes(proof.marker),e.test!=='tests/kar191-diagnostic-recovery.cjs','S10 only restores product capability, not updater admission');
        assert.ok(commands.includes('node --test tests/kar230-diagnostics.cjs'));
      } else if(isS07Version(version)&&e.test==='tests/kar201-manual-standalone.cjs') {
        // S07 implements the behavior independently of the donor's token/schema contracts.
        assert.ok(read(e.module).toString().includes(proof.marker));
        assert.ok(commands.includes('node --test tests/kar224-s07.cjs'));
        assert.ok(ownerRefs.get('scripts/build.sh').has('tests/kar224-s07.cjs'));
      } else assert.ok(!read(e.module).toString().includes(proof.marker),'Deferred capability already present');
      assert.match(proof.donorBlob,/^[a-f0-9]{40}$/);
      assert.equal(proof.donorCommit,'4d7ae5130730776927748e2517fdf9aadaf098cd');
    } else if(isS11Version(version)&&S11_SCOPE.replacementWitnesses.some(r=>r.original===e.test&&r.module===e.module)) {
      assert.ok(target.absent.includes(e.module)&&packaged.includes(e.module),'S11 reviewed extracted owner must be packaged');
      assert.equal(gitBlob(read(e.module)),expectedRestoredBlob(version,e.module,undefined),'S11 exact extracted owner changed');
      // Original donor structural tests remain immutable and inactive; equivalent actual-owner behavior witnesses are mandatory.
    } else {
      assert.ok(target.absent.includes(e.module)&&source.laterPackageEntries.some(r=>r.path===e.module),'Excluded implementation lacks exact source disposition');
      assert.ok(!fs.existsSync(file(e.module))&&!packaged.includes(e.module),'Excluded or deferred implementation present');
    }
    assert.ok(!safety.apis.some(api=>api.tests.includes(e.test)),'Safety-critical negative cannot be dispositioned');
    for(const [owner,refs] of ownerRefs) assert.ok(!refs.has(e.test),'Inactive test still referenced by '+owner+': '+e.test);
    for(const retained of e.retained) {
      assert.ok(fs.statSync(file(retained)).isFile(),'Retained baseline test absent: '+retained);
      if(retiredS04.has(retained)) {
        assert.equal(e.test,'tests/kar99-workflow-fence.cjs');
        assert.ok(['tests/kar68-native-status-gateway.cjs','tests/kar69-native-check.cjs'].includes(retained));
        assert.ok(commands.includes('node tests/kar217-updater-removal.cjs'));
      } else assert.ok(commands.includes('node '+retained)||commands.includes('node --test '+retained),'Retained baseline test not invoked: '+retained);
    }
    inactive.set(e.test,e);
  }
  assert.equal(ledger.deferredWitnesses.length,1,'Unexpected deferred product witnesses');
  const witness=ledger.deferredWitnesses[0];
  assert.equal(witness.test,WITNESS);
  assert.equal(witness.sourceTest,ORIGINAL);
  assert.equal(witness.status,'deferred-product');
  assert.equal(witness.step,'S07');
  assert.equal(witness.redRun,45499893107);
  assert.equal(witness.redJob,138820077250);
  assert.equal(witness.expected,1); assert.equal(witness.actual,8);
  assert.equal(gitBlob(read(WITNESS)),witness.blob,'Deferred witness source changed');
  const original=read(ORIGINAL).toString();
  const block=original.match(/test\('KAR-195 duplicate passive[\s\S]*?(?=\ntest\('KAR-195 P8 timing)/)?.[0];
  assert.ok(block && read(WITNESS).toString().endsWith(block),'Exact independent product witness lost');
  assert.ok(!safety.apis.some(api=>api.tests.includes(WITNESS)),'Safety-critical witness cannot be inactive');
  if(isS07Version(version)) {
    assert.ok(commands.includes('node --test '+WITNESS),'S07 original recovery witness required');
    assert.ok(ownerRefs.get('scripts/build.sh').has(WITNESS));
  } else {
    for(const [owner,refs] of ownerRefs) assert.ok(!refs.has(WITNESS),'Deferred witness is still active: '+owner);
    inactive.set(WITNESS,witness);
  }
  assert.deepEqual(ledger.scopeResetDeferred,SCOPE_RESET_DEFERRED,'Unreviewed post-baseline disposition');
  for(const e of ledger.scopeResetDeferred) {
    assert.equal(gitBlob(read(e.test)),e.blob,'Deferred RED evidence changed: '+e.test);
    if(s06Active.has(e.test)||s10Partial.has(e.test))continue;
    assert.ok(!inactive.has(e.test),'Duplicate disposition: '+e.test);
    assert.ok(!safety.apis.some(api=>api.tests.includes(e.test)),'Historical safety-critical negative cannot be deferred');
    for(const [owner,refs] of ownerRefs) assert.ok(!refs.has(e.test),'Deferred witness still active: '+owner+' '+e.test);
    inactive.set(e.test,e);
  }
  if(isS04Version(version)) for(const [test,e] of retiredS04){
    assert.ok(!inactive.has(test),'S04 disposition overlaps historical inactive entry: '+test);
    inactive.set(test,e);
  }
  return inactive;
}
if(require.main===module) {
  assert.equal(process.argv.length,2,'Scope validator does not run or skip product tests');
  const inactive=validateDispositions(path.resolve(__dirname,'..'));
  const retired=[...inactive.values()].filter(e=>e.status==='retired-updater-S04').length;
  const coalescingActive=!inactive.has(WITNESS);
  console.log('PASS KAR-210 inactive suite scope: '+inactive.size+' reviewed inactive entries including '+retired+' S04 retired updater tests; no product execution credit');
}
module.exports={validateDispositions};
