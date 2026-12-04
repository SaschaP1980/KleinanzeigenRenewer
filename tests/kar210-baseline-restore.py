#!/usr/bin/env python3
"""Verify the exact KAR-210 historical baseline source snapshot, not a release."""
import ast
import hashlib
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
TARGET = json.loads((ROOT / 'docs/maintenance/KAR210_BASELINE_TARGET.json').read_text(encoding='utf-8'))
VERSION = json.loads((ROOT / 'manifest.json').read_text())['version']
HOTFIX = {'manifest.json': ('d0d3038800b5ebc01ed1e39ea4533beed6fc8089', 'a7376f5782888fac78d51c567cd7699e82705a2c'),
          'src/background/background.js': ('bbdeee5b2c6125545b22de209c4d52fd1bdeb9ad', 'f75e6e9dfb1bb2491c8a7d9bd5932c53baf99998')}



S09 = json.loads((ROOT / 'docs/maintenance/KAR214_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
S09_CHANGES = {row['path']: row for row in S09['runtimeChanges']}
S03 = json.loads((ROOT / 'docs/maintenance/KAR213_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
S03_CHANGES = {row['path']: row for row in S03['runtimeChanges']}
S03_PATHS = ["manifest.json","src/app/profile-backup-controller.js","src/app/profile-backup-storage-service.js","src/background/controllers/mass-renewal-controller.js","src/background/controllers/mass-renewal-workflow-controller.js","src/background/controllers/profile-management-controller.js","src/background/controllers/renewal-workflow-controller.js","src/background/controllers/template-fill-controller.js","src/background/repositories/profile-repository.js","src/background/repositories/renewal-state-repository.js","src/background/services/archive-insertion-recovery-service.js","src/background/services/archive-insertion-service.js","src/background/services/mass-renewal-watchdog-service.js","src/background/services/remote-delete-replacement-service.js","src/background/services/template-fill-service.js"]
S04 = json.loads((ROOT / 'docs/maintenance/KAR217_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
S04_CHANGES = {row['path']: row for row in S04['runtimeChanges']}
S04_REMOVED = {row['path']: row for row in S04['removedRuntime']}
S05 = json.loads((ROOT / 'docs/maintenance/KAR220_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
S05_CHANGES = {row['path']: row for row in S05['runtimeChanges']}
S06 = json.loads((ROOT / 'docs/maintenance/KAR222_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
S06_CHANGES = {row['path']: row for row in S06['runtimeChanges']}
S06_PATHS = ["manifest.json","src/app/app.js","src/app/inventory-card-renderer.js","src/app/inventory-formatting.js","src/app/mass-renewal-ui-controller.js","src/app/renewal-dialog-controller.js","src/background/background.js","src/background/controllers/mass-renewal-controller.js","src/background/controllers/mass-renewal-workflow-controller.js","src/background/controllers/renewal-workflow-controller.js","src/background/controllers/workflow-emergency-reset-controller.js","src/background/repositories/renewal-state-repository.js","src/background/services/remote-delete-replacement-service.js","src/background/services/renewal-verification-flow.js","src/background/services/tab-registry.js","src/content/inventory-delete-operations.js","src/content/template-filler.js","src/content/template-publish-flow.js"]
S06_HOTFIX = {"issue":222,"directBasis":"2.0.5.0","sourceCommit":"90b0999d5f4a2b3caa2c09d7cb5c30bff0edbd12","archiveSha256":"5155f5e3863291994318c54b2f1ec3765c4278de741df9cfe3ebdfba2740024f","fixCommit":"c43502ab6582a3b9ec9229864d2552194f02b8d1","runtimeChanges":[{"path":"manifest.json","before":"348fefe57b548c79ccabe72e5079592aeb34a865","after":"3631798c04bdfa1cc2f0a829f7a41f95e4c1906f"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"f41490351e833568fe11e93f1e53e9765681aea6","after":"042d4c111b7ae32b997727c61bc5aafc32f53e63"},{"path":"src/content/inventory-delete-operations.js","before":"81f94ef16b015193700ed7b2de5edbe67d13c108","after":"c2571309116f2a8c3be6f3dd1d42cc644a1c38d3"}]}
S06_HOTFIX_CHANGES = {row['path']: row for row in S06_HOTFIX['runtimeChanges']}
S07 = {"issue":224,"directBasis":"2.0.5.1","sourceCommit":"6b1e8442c88791b87b826101a66d44fc8053ae09","archiveSha256":"91cd8e6b9219daac26560c5d78ba260d62a34b062b52245a51e451ff81f05f10","fixCommit":"d513b1fe6085799850cd434219f7f5892181c470","runtimeChanges":[{"path":"manifest.json","before":"3631798c04bdfa1cc2f0a829f7a41f95e4c1906f","after":"913d19148f2012a412161e9873b1ff2addd78a95"},{"path":"src/app/archive-insertion-ui-controller.js","before":"08688155593fff5fadf7ea4add280909b7724bac","after":"3c40e94a7763ccc0b6aa74da4ca116df5692163f"},{"path":"src/app/trash-template-ui-controller.js","before":"d8a1858f647e893c02d2bddc94b8bc48fa164677","after":"74762e2da0069716883d084afb959518f6a808ad"},{"path":"src/background/controllers/template-fill-controller.js","before":"cea111834e279b8a3cd6b6e1bfbcc65975a2d97e","after":"c5df136f528117ee10e5a74501c1e3143a01b6ad"},{"path":"src/background/services/archive-insertion-recovery-service.js","before":"5b1e64993f0039465d05da8bdfae44844903ac30","after":"234dbffe0d0f1c4586b15b08f01ac81359399657"},{"path":"src/background/services/template-fill-service.js","before":"50425d9923131ff17ddfb5075c1cab87cb1c8e37","after":"df41d6cb7837fe8153c22043233430580611f894"},{"path":"src/content/template-filler.js","before":"0ff704a8f14a8b700a0de7d62ebe42327cc8ec50","after":"1281e2c514cc7a412bbd5f6fca45d0454cd2d445"},{"path":"src/content/template-publish-flow.js","before":"f4dd2a6b7b0965d8d5a2e28039a40350df9e958b","after":"4b0a100e546113624339c28f762f6d979e896825"}]}
S07_CHANGES = {row['path']: row for row in S07['runtimeChanges']}
S07_HOTFIX = {"issue":224,"directBasis":"2.0.6.0","sourceCommit":"9a5b658a42b204268e92011bf3a43ceb6701db71","archiveSha256":"9ba8b73976143c1e86f899583eece95a6b4fd6db1025c832a13e03d1ebb58609","fixCommit":"a459a30f9dead03c9cd49904ea78a6063506eb8a","runtimeChanges":[{"path":"manifest.json","before":"913d19148f2012a412161e9873b1ff2addd78a95","after":"09e20881e2f71e63efd5c29b9d9c39ae7429e635"},{"path":"src/app/app.js","before":"8b6a58eecabff1a014b2f2d345d50b64372dc90e","after":"92da0a01864818e5bd8f898ca9feb7f929da4b17"}]}
S07_HOTFIX_CHANGES = {row['path']: row for row in S07_HOTFIX['runtimeChanges']}
S07_CLEANUP = {"issue":224,"directBasis":"2.0.6.1","sourceCommit":"4f68509ad2b2e48f3504d4f060821de0353748c8","archiveSha256":"347283ed328c32868311e5591c4a846ea9ade8813ef457abb975544853eb5297","fixCommit":"b70c291600589290b35f9baff507c7eab857fc9f","runtimeChanges":[{"path":"manifest.json","before":"09e20881e2f71e63efd5c29b9d9c39ae7429e635","after":"7cbef68ee06250bc8743b9e52e276204582060c7"},{"path":"src/background/background.js","before":"50adac79bb46c50cccf39c27ace2ee56b20be704","after":"d297144dc09948b61053820e5e9aa197f6aac7ae"},{"path":"src/background/controllers/template-fill-controller.js","before":"c5df136f528117ee10e5a74501c1e3143a01b6ad","after":"9e6e08c7796e801f55b403c344007cbc13195149"}]}
S07_CLEANUP_CHANGES = {row['path']: row for row in S07_CLEANUP['runtimeChanges']}
S08 = json.loads((ROOT / 'docs/maintenance/KAR228_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
S08_CHANGES = {row['path']: row for row in S08['runtimeChanges']}
S10 = json.loads((ROOT / 'docs/maintenance/KAR230_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
S10_CHANGES = {row['path']: row for row in S10['runtimeChanges']}
S11 = json.loads((ROOT / 'docs/maintenance/KAR232_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
S11_CHANGES = {row['path']: row for row in S11['runtimeChanges']}
KAR237 = json.loads((ROOT / 'docs/maintenance/KAR237_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
KAR237_CHANGES = {row['path']: row for row in KAR237['runtimeChanges']}
KAR250 = json.loads((ROOT / 'docs/maintenance/KAR250_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
KAR250_CHANGES = {row['path']: row for row in KAR250['runtimeChanges']}
HAS_KAR250 = VERSION in ('2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR250_HOTFIX = {"issue":250,"version":"2.0.11.1","directBasis":"2.0.11.0","sourceCommit":"22afdd5ebff70777e1d5a1500354bad15262389e","archiveSha256":"4e247759332359a2929ae271ed6f2415872562e2314493edfe9323a2325b3b66","runtimeChanges":[{"path":"manifest.json","before":"84d56f07150fa6f37f3cb199aec6f537883f2812","after":"a798b4fb4839a76e7b08cc99e71712d8a42bd2be"}]}
HAS_KAR250_HOTFIX = VERSION in ('2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR253_HOTFIX = {"issue":253,"version":"2.0.11.2","directBasis":"2.0.11.1","sourceCommit":"cb746ea96916e4476ab1e4f5b723332226c1440a","archiveSha256":"f9e377084817118cec049a4c09c276050a219890e094dc7343ec9db5fe0ffa11","runtimeChanges":[{"path":"manifest.json","before":"a798b4fb4839a76e7b08cc99e71712d8a42bd2be","after":"288900ad9c99fe864c74f3e36c51fab36aab207c"},{"path":"src/app/inventory-card-renderer.js","before":"90b5ee0dfaf33e33cedf731cb545f45dbf509d63","after":"6b85517a520672b5e0b1f4fc349d375b9313148c"},{"path":"src/background/background.js","before":"b7325f36a032bbfac58dfe2aaf19f87e84d5188d","after":"2ace777e1740cb1b61ace681756eebe1f733e7f2"},{"path":"src/background/controllers/renewal-workflow-controller.js","before":"79e92a44499cf0e6c47b840d2c6a614742cac0af","after":"42d2ff83011b329b9aba21599b12fe109612231d"},{"path":"src/background/repositories/renewal-state-repository.js","before":"f0a613b698fb3a22e0799c38e57d1602a3f8414e","after":"7fd175fbbb813d18cdb569c40691566856b5c357"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"5023f7f19fbbaca2c376feb59d2cf0f370812a0d","after":"4e6d619ebffbcbd42e776aea7d5397e2aa7d6fc9"},{"path":"src/background/services/renewal-reinventory-flow.js","before":"e86870f3a224fb74ac5efefccd872b49da4694be","after":"be5f4ddf729209d527caae3f4c7e0c86f8786a76"},{"path":"src/background/services/renewal-verification-flow.js","before":"3254a4334dad338f5b30cd998b97c7743194ea9b","after":"ac770063ac75005c3f7fb0c2682a206a56d5c028"}]}
HAS_KAR253_HOTFIX = VERSION in ('2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR250_DIALOG_HOTFIX = {"issue":250,"version":"2.0.11.3","directBasis":"2.0.11.2","sourceCommit":"948e9cd1d227d26ae83cf969ea601ce968b1cd1f","archiveSha256":"806c395a3a54a23d607c25f824a4053a293f138836919042701bbc4e5bf1304a","runtimeChanges":[{"path":"manifest.json","before":"288900ad9c99fe864c74f3e36c51fab36aab207c","after":"e91e1986ae117dcb27282529db7aa301fd5d8e89"},{"path":"src/content/inventory-delete-operations.js","before":"edfafc91c52cda9986748d16a77217955b2a08e5","after":"77cc01d8f379dfb3fc36db76171874bd7b5d03c2"}]}
HAS_KAR250_DIALOG_HOTFIX = VERSION in ('2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR250_R1_HOTFIX = {"issue":250,"version":"2.0.11.4","directBasis":"2.0.11.3","sourceCommit":"18286668fc55113043b338d68ef8270051a8335a","archiveSha256":"2bb589b3e2d77819e449100596f2ac329c56247928a45332728cd7e90a0a51a9","runtimeChanges":[{"path":"manifest.json","before":"e91e1986ae117dcb27282529db7aa301fd5d8e89","after":"5af81889dad53bc3ed5fad3a31bb3c4f50b6ee42"},{"path":"src/background/services/renewal-verification-flow.js","before":"ac770063ac75005c3f7fb0c2682a206a56d5c028","after":"a703f3a9b031e995b027b605e33781a7cd30f0cf"},{"path":"src/content/inventory-delete-operations.js","before":"77cc01d8f379dfb3fc36db76171874bd7b5d03c2","after":"17b0cc58df8d547e0753af4adc3e74e374ed83cd"}]}
HAS_KAR250_R1_HOTFIX = VERSION in ('2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR250_R2_HOTFIX = {"issue":250,"version":"2.0.11.5","directBasis":"2.0.11.4","sourceCommit":"b44b6da1a336fa17c4e1507073c11abac3e54e64","archiveSha256":"c3a7efd2c6a0f5d8995c45bd755206afbd0a089c9fd5fd12fbc95b1e881be0c5","runtimeChanges":[{"path":"manifest.json","before":"5af81889dad53bc3ed5fad3a31bb3c4f50b6ee42","after":"27052083fb805f9affc12d5c9294267ace970f4e"},{"path":"src/background/background.js","before":"2ace777e1740cb1b61ace681756eebe1f733e7f2","after":"b8c6fe72bf8946b7fe928d73264192b5ac6d60d6"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"4e6d619ebffbcbd42e776aea7d5397e2aa7d6fc9","after":"2e3db05c233b246cabdaf35c7d86b918ff028ea1"}]}
HAS_KAR250_R2_HOTFIX = VERSION in ('2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR250_R3_HOTFIX = {"issue":250,"version":"2.0.11.6","directBasis":"2.0.11.5","sourceCommit":"9f79c5136aa18f5267ff4dd555362f4ff8ce3f23","archiveSha256":"68585791e1c70fafc0613539a3242a3d4a3f9d5da8cbb37cc010663fd97df764","runtimeChanges":[{"path":"manifest.json","before":"27052083fb805f9affc12d5c9294267ace970f4e","after":"8fe0396e223fae2aca08d76c0eff367e88549400"},{"path":"src/background/background.js","before":"b8c6fe72bf8946b7fe928d73264192b5ac6d60d6","after":"f9bfb3659dfa3c850fd22ab1bb9470f184cb71be"},{"path":"src/background/services/remote-delete-replacement-service.js","before":"2e3db05c233b246cabdaf35c7d86b918ff028ea1","after":"3b255134333ecc9e60fbc3f3ab712e8779d1f614"}]}
HAS_KAR250_R3_HOTFIX = VERSION in ('2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_KAR233 = VERSION in ('2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_KAR233_COUNT = VERSION in ('2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_KAR255_UX_HOTFIX = VERSION == '2.0.19.1'
KAR255_UX_HOTFIX = json.loads((ROOT / 'release/release-spec.json').read_text(encoding='utf-8')).get('kar255UxHotfix', {})
KAR255_UX_CHANGES = {entry['path']: entry for entry in KAR255_UX_HOTFIX.get('runtimeChanges', [])}
HAS_KAR255 = VERSION in ('2.0.19.0', '2.0.19.1')
KAR255 = json.loads((ROOT / 'release/release-spec.json').read_text(encoding='utf-8')).get('kar255', {})
KAR255_CHANGES = {entry['path']: entry for entry in KAR255.get('runtimeChanges', [])}
HAS_KAR269_CORRECTION = VERSION in ('2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_KAR269 = VERSION in ('2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR269_CORRECTION = json.loads((ROOT / 'release/release-spec.json').read_text(encoding='utf-8')).get('kar269Correction', {})
KAR269_CORRECTION_CHANGES = {entry['path']: entry for entry in KAR269_CORRECTION.get('runtimeChanges', [])}
KAR269 = json.loads((ROOT / 'release/release-spec.json').read_text(encoding='utf-8')).get('kar269', {})
KAR269_CHANGES = {entry['path']: entry for entry in KAR269.get('runtimeChanges', [])}
HAS_KAR227 = VERSION in ('2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR227 = json.loads((ROOT / 'release/release-spec.json').read_text(encoding='utf-8')).get('kar227', {})
KAR227_CHANGES = {entry['path']: entry for entry in KAR227.get('runtimeChanges', [])}
HAS_KAR252 = VERSION in ('2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR252 = json.loads((ROOT / 'release/release-spec.json').read_text(encoding='utf-8')).get('kar252', {})
KAR252_CHANGES = {entry['path']: entry for entry in KAR252.get('runtimeChanges', [])}
HAS_KAR265 = VERSION in ('2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
KAR265 = json.loads((ROOT / 'release/release-spec.json').read_text(encoding='utf-8')).get('kar265', {})
KAR265_CHANGES = {entry['path']: entry for entry in KAR265.get('runtimeChanges', [])}
KAR233_COUNT = json.loads((ROOT / 'release/release-spec.json').read_text(encoding='utf-8')).get('kar233Count', {})
KAR233_COUNT_CHANGES = {entry['path']: entry for entry in KAR233_COUNT.get('runtimeChanges', [])}
KAR233 = json.loads((ROOT / 'docs/maintenance/KAR233_SUCCESSOR_SCOPE.json').read_text(encoding='utf-8'))
KAR233_CHANGES = {entry['path']: entry for entry in KAR233['runtimeChanges']}
KAR250_R3_CHANGES = {row['path']:row for row in KAR250_R3_HOTFIX['runtimeChanges']}
KAR250_R2_CHANGES = {row['path']:row for row in KAR250_R2_HOTFIX['runtimeChanges']}
KAR250_R1_CHANGES = {row['path']:row for row in KAR250_R1_HOTFIX['runtimeChanges']}
KAR250_DIALOG_CHANGES = {row['path']:row for row in KAR250_DIALOG_HOTFIX['runtimeChanges']}
KAR253_CHANGES = {row['path']:row for row in KAR253_HOTFIX['runtimeChanges']}
HAS_KAR237 = VERSION == '2.0.10.0' or HAS_KAR250
HAS_S11 = VERSION == '2.0.9.0' or HAS_KAR237
HAS_S10 = VERSION in ('2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S08 = VERSION in ('2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S07_CLEANUP = VERSION in ('2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S07_HOTFIX = VERSION in ('2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S07 = VERSION in ('2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S06_HOTFIX = VERSION in ('2.0.5.1', '2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S06 = VERSION in ('2.0.5.0', '2.0.5.1', '2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S05 = VERSION in ('2.0.4.0', '2.0.5.0', '2.0.5.1', '2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S04 = VERSION in ('2.0.3.0', '2.0.4.0', '2.0.5.0', '2.0.5.1', '2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S03 = VERSION in ('2.0.2.0', '2.0.3.0', '2.0.4.0', '2.0.5.0', '2.0.5.1', '2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
HAS_S09 = VERSION in ('2.0.1.0', '2.0.2.0', '2.0.3.0', '2.0.4.0', '2.0.5.0', '2.0.5.1', '2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1')
S09_ADDED = 'src/app/trash-retention-settings-controller.js'
S09_PATHS = ["manifest.json","src/app/app-elements.js","src/app/app.css","src/app/app.html","src/app/app.js","src/app/inventory-card-renderer.js","src/app/inventory-formatting.js","src/app/inventory-view.js","src/app/record-card-view.js","src/app/renewal-dialog-controller.js","src/app/trash-card-renderer.js","src/app/trash-retention-settings-controller.js","src/background/background-message-router.js","src/background/background.js","src/background/repositories/inventory-repository.js","src/background/services/bulk-reconciliation-service.js","src/background/services/remote-delete-replacement-service.js","src/background/services/trash-service.js","src/shared/message-contract-registry.js"]


def blob(path):
    data = path.read_bytes()
    return hashlib.sha1(b'blob ' + str(len(data)).encode('ascii') + b'\0' + data).hexdigest()


class BaselineRestore(unittest.TestCase):
    def test_historical_runtime_blob_identity(self):
        for row in TARGET['expected']:
            with self.subTest(path=row['path']):
                path = ROOT / row['path']
                self.assertIn(VERSION, ('2.0.0.0', '2.0.0.1', '2.0.1.0', '2.0.2.0', '2.0.3.0', '2.0.4.0', '2.0.5.0', '2.0.5.1', '2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1'))
                expected = row['sha']
                if VERSION == '2.0.0.1' and row['path'] in HOTFIX:
                    before, after = HOTFIX[row['path']]
                    self.assertEqual(expected, before)
                    expected = after
                if HAS_S09 and row['path'] in S09_CHANGES:
                    entry = S09_CHANGES[row['path']]
                    self.assertEqual(entry['historicalBlob'], expected)
                    expected = entry['after']
                if HAS_S03 and row['path'] in S03_CHANGES:
                    entry = S03_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S04 and row['path'] in S04_REMOVED:
                    entry = S04_REMOVED[row['path']]
                    self.assertEqual(entry['before'], expected)
                    self.assertFalse(path.exists())
                    self.assertEqual(blob(ROOT / entry['archive']), expected)
                    continue
                if HAS_S04 and row['path'] in S04_CHANGES:
                    entry = S04_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S05 and row['path'] in S05_CHANGES:
                    entry = S05_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S06 and row['path'] in S06_CHANGES:
                    entry = S06_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S06_HOTFIX and row['path'] in S06_HOTFIX_CHANGES:
                    entry = S06_HOTFIX_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S07 and row['path'] in S07_CHANGES:
                    entry = S07_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S07_HOTFIX and row['path'] in S07_HOTFIX_CHANGES:
                    entry = S07_HOTFIX_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S07_CLEANUP and row['path'] in S07_CLEANUP_CHANGES:
                    entry = S07_CLEANUP_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S08 and row['path'] in S08_CHANGES:
                    entry = S08_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S10 and row['path'] in S10_CHANGES:
                    entry = S10_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_S11 and row['path'] in S11_CHANGES:
                    entry = S11_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR237 and row['path'] in KAR237_CHANGES:
                    entry = KAR237_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR250 and row['path'] in KAR250_CHANGES:
                    entry = KAR250_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR250_HOTFIX and row['path'] == 'manifest.json':
                    entry = KAR250_HOTFIX['runtimeChanges'][0]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR253_HOTFIX and row['path'] in KAR253_CHANGES:
                    entry = KAR253_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR250_DIALOG_HOTFIX and row['path'] in KAR250_DIALOG_CHANGES:
                    entry = KAR250_DIALOG_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR250_R1_HOTFIX and row['path'] in KAR250_R1_CHANGES:
                    entry = KAR250_R1_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR250_R2_HOTFIX and row['path'] in KAR250_R2_CHANGES:
                    entry = KAR250_R2_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR250_R3_HOTFIX and row['path'] in KAR250_R3_CHANGES:
                    entry = KAR250_R3_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                self.assertTrue(path.is_file())
                if HAS_KAR233 and row['path'] in KAR233_CHANGES:
                    entry = KAR233_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR233_COUNT and row['path'] in KAR233_COUNT_CHANGES:
                    entry = KAR233_COUNT_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR265 and row['path'] in KAR265_CHANGES:
                    entry = KAR265_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR252 and row['path'] in KAR252_CHANGES:
                    entry = KAR252_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR227 and row['path'] in KAR227_CHANGES:
                    entry = KAR227_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR269 and row['path'] in KAR269_CHANGES:
                    entry = KAR269_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR269_CORRECTION and row['path'] in KAR269_CORRECTION_CHANGES:
                    entry = KAR269_CORRECTION_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR255 and row['path'] in KAR255_CHANGES:
                    entry = KAR255_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                if HAS_KAR255_UX_HOTFIX and row['path'] in KAR255_UX_CHANGES:
                    entry = KAR255_UX_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                self.assertEqual(blob(path), expected)
        if HAS_S09:
            self.assertEqual(S09['version'], '2.0.1.0')
            self.assertEqual(S09['issue'], 214)
            self.assertEqual(sorted(S09_CHANGES), S09_PATHS)
            self.assertEqual(S09['addedRuntime'], [S09_ADDED])
            self.assertEqual(blob(ROOT / S09_ADDED), S09_CHANGES[S09_ADDED]['after'])

        if HAS_S03:
            self.assertEqual(S03['version'], '2.0.2.0')
            self.assertEqual(S03['issue'], 213)
            self.assertEqual(S03['step'], 'S03')
            self.assertEqual(S03['directBasis'], '2.0.1.0')
            self.assertEqual(S03['sourceCommit'], '61f917d384cdce0fc191188e5a99515907967dbe')
            self.assertEqual(S03['archiveSha256'], '15e58983d23a0706a301e161c76bf52c4e2885667fb7214b6f80b8f1209c798a')
            self.assertEqual(sorted(S03_CHANGES), S03_PATHS)
            self.assertEqual(S03['addedRuntime'], [])
            self.assertEqual(S03['reactivatedTests'], [])
            self.assertTrue(set(S03_CHANGES) <= {row['path'] for row in TARGET['expected']})
        if HAS_S04:
            self.assertEqual(S04['version'], '2.0.3.0')
            self.assertEqual(S04['issue'], 217)
            self.assertEqual(S04['step'], 'S04')
            self.assertEqual(S04['directBasis'], '2.0.2.0')
            self.assertEqual(S04['sourceCommit'], 'a88a3446560cb36c87a3ace599a0bbd0549c6f41')
            self.assertEqual(S04['archiveSha256'], '46cb5860015965fee5323dcedd290862672cc97e03e880180afc464ff3bf89ee')
            self.assertEqual(sorted(S04_CHANGES), ['manifest.json','src/app/app.css','src/app/app.html','src/background/background-message-router.js','src/background/background.js','src/shared/message-contract-registry.js'])
            self.assertEqual(sorted(S04_REMOVED), ['src/app/native-update-check-ui.js','src/background/services/native-status-bridge.js','src/background/services/native-update-status-gateway.js'])
            self.assertEqual(S04['addedRuntime'], [])
            self.assertTrue((set(S04_CHANGES) | set(S04_REMOVED)) <= {row['path'] for row in TARGET['expected']})

        if HAS_S05:
            self.assertEqual(S05['version'], '2.0.4.0')
            self.assertEqual(S05['issue'], 220)
            self.assertEqual(S05['step'], 'S05')
            self.assertEqual(S05['directBasis'], '2.0.3.0')
            self.assertEqual(S05['sourceCommit'], '514c3dcdaae09b7e583326089316ada59c229e9f')
            self.assertEqual(S05['archiveSha256'], '36041055ed9c9aec30edda9605bc229251f25bd1e47f796476ff59881460ee43')
            self.assertEqual(sorted(S05_CHANGES), ["manifest.json","src/background/services/template-fill-service.js","src/content/template-filler.js","src/content/template-form-fields.js","src/content/template-verification.js"])
            self.assertEqual(S05['addedRuntime'], [])
            self.assertEqual(S05['removedRuntime'], [])
            self.assertTrue(set(S05_CHANGES) <= {row['path'] for row in TARGET['expected']})

        if HAS_S06:
            self.assertEqual(S06['version'], '2.0.5.0')
            self.assertEqual(S06['issue'], 222)
            self.assertEqual(S06['step'], 'S06')
            self.assertEqual(S06['directBasis'], '2.0.4.0')
            self.assertEqual(S06['sourceCommit'], '5d650e288ef2cea615f17717ebb1531b1cc4b4ae')
            self.assertEqual(S06['archiveSha256'], 'b44c07e1dd19cef1ec5416ab86f621dc12822d22ac6dbd83d72821938c5350cd')
            self.assertEqual(sorted(S06_CHANGES), S06_PATHS)
            self.assertEqual(S06['addedRuntime'], [])
            self.assertEqual(S06['removedRuntime'], [])
            self.assertTrue(set(S06_CHANGES) <= {row['path'] for row in TARGET['expected']})

        if HAS_S06_HOTFIX:
            self.assertEqual(sorted(S06_HOTFIX_CHANGES), ['manifest.json','src/background/services/remote-delete-replacement-service.js','src/content/inventory-delete-operations.js'])
            self.assertTrue(set(S06_HOTFIX_CHANGES) <= set(S06_CHANGES))

        if HAS_S07:
            self.assertEqual(sorted(S07_CHANGES), ["manifest.json","src/app/archive-insertion-ui-controller.js","src/app/trash-template-ui-controller.js","src/background/controllers/template-fill-controller.js","src/background/services/archive-insertion-recovery-service.js","src/background/services/template-fill-service.js","src/content/template-filler.js","src/content/template-publish-flow.js"])
            self.assertTrue(set(S07_CHANGES) <= {row['path'] for row in TARGET['expected']})

        if HAS_S08:
            self.assertEqual(S08['issue'], 228)
            self.assertEqual(S08['version'], '2.0.7.0', '2.0.8.0')
            self.assertEqual(S08['directBasis'], '2.0.6.2')
            self.assertEqual(sorted(S08_CHANGES), ["manifest.json","src/app/app-elements.js","src/app/app.css","src/app/app.html","src/app/app.js","src/app/inventory-card-renderer.js","src/app/inventory-loading-state.js","src/app/mass-renewal-ui-controller.js","src/app/record-card-view.js","src/app/shared-ui-helpers.js","src/background/controllers/mass-renewal-controller.js","src/background/controllers/mass-renewal-workflow-controller.js","src/background/services/mass-renewal-watchdog-service.js"])
            self.assertEqual(S08['addedRuntime'], ['src/app/inventory-loading-state.js'])
            self.assertEqual(S08['removedRuntime'], [])
            self.assertTrue(set(S08_CHANGES) <= ({row['path'] for row in TARGET['expected']} | set(S08['addedRuntime'])))
            for added in S08['addedRuntime']:
                self.assertIsNone(S08_CHANGES[added]['before'])
                expected = S08_CHANGES[added]['after']
                if HAS_KAR269_CORRECTION and added in KAR269_CORRECTION_CHANGES:
                    entry = KAR269_CORRECTION_CHANGES[added]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                self.assertEqual(blob(ROOT / added), expected)

        if HAS_S11:
            self.assertEqual(S11['version'], '2.0.9.0')
            self.assertEqual(S11['issue'], 232)
            self.assertEqual(S11['directBasis'], '2.0.8.0')
            self.assertEqual(S11['sourceCommit'], 'c1afce60ec11b5eb4237cb9e50ff336b5508d823')
            self.assertEqual(S11['archiveSha256'], '2b0af0e08abd3ae6de1f3e6b226adf1faf62fb0478f86463f776f75ef9bbf922')
            self.assertEqual(S11['addedRuntime'], ["src/background/services/diagnostic-correlation-service.js","src/background/services/listing-url-evidence-service.js"])
            self.assertEqual(S11['removedRuntime'], [])
            self.assertEqual(sorted(S11_CHANGES), ["manifest.json","src/background/background.js","src/background/services/diagnostic-correlation-service.js","src/background/services/listing-url-evidence-service.js"])
            for added in S11['addedRuntime']:
                self.assertIn(added, TARGET['absent'])
                self.assertIsNone(S11_CHANGES[added]['before'])
                self.assertEqual(blob(ROOT / added), S11_CHANGES[added]['after'])

    def test_exact_package_and_active_js_scope(self):
        tree = ast.parse((ROOT / 'scripts/package.py').read_text(encoding='utf-8'))
        runtime = next(node for node in tree.body if isinstance(node, ast.Assign)
                       and any(isinstance(t, ast.Name) and t.id == 'runtime' for t in node.targets))
        paths = ast.literal_eval(runtime.value)
        self.assertEqual(len(paths), len(set(paths)))
        expected = list(TARGET['packaged'])
        if HAS_S09:
            expected.insert(expected.index('src/app/renewal-settings-controller.js') + 1, S09_ADDED)
        if HAS_S04:
            expected = [p for p in expected if p not in S04_REMOVED]
        if HAS_S08:
            expected.insert(expected.index('src/app/inventory-render-controller.js') + 1, S08['addedRuntime'][0])
        if HAS_S11:
            index = expected.index('src/background/services/diagnostics-service.js') + 1
            expected[index:index] = S11['addedRuntime']
        self.assertEqual(paths, expected)
        for path in paths:
            self.assertTrue((ROOT / path).is_file(), path)
        active = {p.relative_to(ROOT).as_posix() for folder in ('src', 'lib')
                  for p in (ROOT / folder).rglob('*.js')}
        self.assertEqual(active, {p for p in paths if p.endswith('.js')})
        for path in TARGET['absent']:
            if (HAS_S09 and path == S09_ADDED) or (HAS_S08 and path in S08['addedRuntime']) or (HAS_S11 and path in S11['addedRuntime']):
                self.assertTrue((ROOT / path).is_file(), path)
            else:
                self.assertFalse((ROOT / path).exists(), path)

    def test_product_version_and_metadata(self):
        import sys
        sys.path.insert(0, str(ROOT / 'scripts'))
        import product_version
        documents = {p: json.loads((ROOT / p).read_text(encoding='utf-8')) for p in product_version.META}
        self.assertEqual(TARGET['version'], '2.0.0.0')
        self.assertIn(VERSION, ('2.0.0.0', '2.0.0.1', '2.0.1.0', '2.0.2.0', '2.0.3.0', '2.0.4.0', '2.0.5.0', '2.0.5.1', '2.0.6.0', '2.0.6.1', '2.0.6.2', '2.0.7.0', '2.0.8.0', '2.0.9.0', '2.0.10.0', '2.0.11.0', '2.0.11.1', '2.0.11.2', '2.0.11.3', '2.0.11.4', '2.0.11.5', '2.0.11.6', '2.0.12.0', '2.0.13.0', '2.0.14.0', '2.0.15.0', '2.0.16.0', '2.0.17.0', '2.0.18.0', '2.0.19.0', '2.0.19.1'))
        self.assertEqual(product_version.validate_metadata(documents), VERSION)
        if VERSION == '2.0.0.1':
            self.assertEqual(documents['release/release-spec.json']['hotfix'], {"issue":212,"directBasis":"2.0.0.0","sourceCommit":"f659c85d704d641f07cdd5b1cb89de685c5f0a5d","archiveSha256":"cc9ec37d0e9bf3c7688438ad04e9df0983a71d54b0802833906d8580d5902839","runtimeBlob":"f75e6e9dfb1bb2491c8a7d9bd5932c53baf99998","manifestBlob":"a7376f5782888fac78d51c567cd7699e82705a2c"})
        else:
            self.assertNotIn('hotfix', documents['release/release-spec.json'])
        if HAS_S09:
            self.assertEqual(documents['release/release-spec.json']['s09'], {"issue":214,"step":"S09","directBasis":"2.0.0.1","sourceCommit":"3457cc52fbd90515d47fa4a4c180fde6361b1f27","archiveSha256":"e4ec9da3cb6604e807b640169dd2df849a9a444eb95f268c627e835f8dfe1383"})
            self.assertEqual(documents['release/release-spec.json']['directBasis'], '2.0.19.0' if HAS_KAR255_UX_HOTFIX else '2.0.18.0' if HAS_KAR255 else '2.0.17.0' if HAS_KAR269_CORRECTION else '2.0.16.0' if HAS_KAR269 else '2.0.15.0' if HAS_KAR227 else '2.0.14.0' if HAS_KAR252 else '2.0.13.0' if HAS_KAR265 else '2.0.11.6' if HAS_KAR233 else '2.0.10.0' if HAS_KAR250 else '2.0.9.0' if HAS_KAR237 else '2.0.8.0' if HAS_S11 else '2.0.7.0' if HAS_S10 else '2.0.6.2' if HAS_S08 else '2.0.6.1' if HAS_S07_CLEANUP else '2.0.6.0' if HAS_S07_HOTFIX else '2.0.5.1' if HAS_S07 else '2.0.5.0' if HAS_S06_HOTFIX else '2.0.4.0' if HAS_S06 else '2.0.3.0' if HAS_S05 else '2.0.2.0' if HAS_S04 else '2.0.1.0' if HAS_S03 else '2.0.0.1')
            if HAS_S03:
                self.assertEqual(documents['release/release-spec.json']['s03'], {k:S03[k] for k in ('issue','step','directBasis','sourceCommit','archiveSha256')})
            else:
                self.assertNotIn('s03', documents['release/release-spec.json'])
        else:
            self.assertEqual(documents['release/release-spec.json']['directBasis'], '1.23.48')
        if HAS_S04:
            self.assertEqual(documents['release/release-spec.json']['s04'], {k:S04[k] for k in ('issue','step','directBasis','sourceCommit','archiveSha256')})
        else:
            self.assertNotIn('s04', documents['release/release-spec.json'])

        if HAS_S05:
            self.assertEqual(documents['release/release-spec.json']['s05'], {k:S05[k] for k in ('issue','step','directBasis','sourceCommit','archiveSha256')})
        else:
            self.assertNotIn('s05', documents['release/release-spec.json'])

        if HAS_S06:
            self.assertEqual(documents['release/release-spec.json']['s06'], {k:S06[k] for k in ('issue','step','directBasis','sourceCommit','archiveSha256')})
        else:
            self.assertNotIn('s06', documents['release/release-spec.json'])
        if HAS_S06_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['s06Hotfix'], S06_HOTFIX)
        else:
            self.assertNotIn('s06Hotfix', documents['release/release-spec.json'])
        if HAS_S07:
            self.assertEqual(documents['release/release-spec.json']['s07'], S07)
        else:
            self.assertNotIn('s07', documents['release/release-spec.json'])
        if HAS_S07_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['s07Hotfix'], S07_HOTFIX)
            self.assertEqual(sorted(S07_HOTFIX_CHANGES), ['manifest.json','src/app/app.js'])
            self.assertTrue(set(S07_HOTFIX_CHANGES) <= {row['path'] for row in TARGET['expected']})
        else:
            self.assertNotIn('s07Hotfix', documents['release/release-spec.json'])
        if HAS_S07_CLEANUP:
            self.assertEqual(documents['release/release-spec.json']['s07Cleanup'], S07_CLEANUP)
            self.assertTrue(set(S07_CLEANUP_CHANGES) <= {row['path'] for row in TARGET['expected']})
        else:
            self.assertNotIn('s07Cleanup', documents['release/release-spec.json'])

        if HAS_S08:
            self.assertEqual(documents['release/release-spec.json']['s08'], {k:S08[k] for k in ('issue','step','directBasis','sourceCommit','archiveSha256')})
        else:
            self.assertNotIn('s08', documents['release/release-spec.json'])
        if HAS_S10:
            self.assertEqual(documents['release/release-spec.json']['s10'], {k:S10[k] for k in ('issue','step','directBasis','sourceCommit','archiveSha256')})
            self.assertEqual(S10['version'], '2.0.8.0')
            self.assertEqual(S10['issue'], 230)
            self.assertEqual(S10['addedRuntime'], [])
            self.assertEqual(S10['removedRuntime'], [])
            self.assertTrue(set(S10_CHANGES) <= {row['path'] for row in TARGET['expected']})
        else:
            self.assertNotIn('s10', documents['release/release-spec.json'])

        if HAS_S11:
            self.assertEqual(documents['release/release-spec.json']['s11'], {k:S11[k] for k in ('issue','step','directBasis','sourceCommit','archiveSha256')})
        else:
            self.assertNotIn('s11', documents['release/release-spec.json'])

        if HAS_KAR237:
            self.assertEqual(KAR237['version'], '2.0.10.0')
            self.assertEqual(KAR237['issue'], 237)
            self.assertEqual(KAR237['directBasis'], '2.0.9.0')
            self.assertEqual(sorted(KAR237_CHANGES), ['manifest.json','src/content/template-image-upload.js'])
            self.assertEqual(KAR237['addedRuntime'], [])
            self.assertEqual(KAR237['removedRuntime'], [])
            self.assertEqual(documents['release/release-spec.json']['kar237'], {k:KAR237[k] for k in ('issue','directBasis','sourceCommit','archiveSha256','aOnlyCommit','abCommit')})
        else:
            self.assertNotIn('kar237', documents['release/release-spec.json'])
        if HAS_KAR233:
            self.assertEqual(documents['release/release-spec.json']['kar233'], KAR233)
            self.assertEqual(KAR233['version'], '2.0.12.0')
            self.assertEqual(KAR233['directBasis'], '2.0.11.6')
            self.assertEqual(KAR233['addedRuntime'], [])
            self.assertEqual(KAR233['removedRuntime'], [])
        else:
            self.assertNotIn('kar233', documents['release/release-spec.json'])
        if HAS_KAR233_COUNT:
            self.assertEqual(KAR233_COUNT['version'], '2.0.13.0')
            self.assertEqual(KAR233_COUNT['directBasis'], '2.0.12.0')
            self.assertEqual(KAR233_COUNT['domBindingDelta'], 1)
            self.assertEqual(KAR233_COUNT['publicFunctionDelta'], 0)
        else:
            self.assertNotIn('kar233Count', documents['release/release-spec.json'])
        if HAS_KAR255_UX_HOTFIX:
            self.assertEqual(KAR255_UX_HOTFIX['version'], '2.0.19.1')
            self.assertEqual(KAR255_UX_HOTFIX['directBasis'], '2.0.19.0')
            self.assertEqual(KAR255_UX_HOTFIX['issue'], 255)
            self.assertEqual(KAR255_UX_HOTFIX['publicFunctionDelta'], 0)
            self.assertEqual(KAR255_UX_HOTFIX['domBindingDelta'], 1)
            self.assertEqual(sorted(KAR255_UX_CHANGES), ['manifest.json','src/app/app.css','src/app/app.html','src/app/diagnostics-controls-controller.js','src/background/services/diagnostic-export-service.js'])
        else:
            self.assertNotIn('kar255UxHotfix', documents['release/release-spec.json'])
        if HAS_KAR255:
            self.assertEqual(KAR255['version'], '2.0.19.0')
            self.assertEqual(KAR255['directBasis'], '2.0.18.0')
            self.assertEqual(KAR255['issue'], 255)
            self.assertEqual(KAR255['publicFunctionDelta'], 4)
            self.assertEqual(KAR255['domBindingDelta'], 3)
            self.assertEqual(sorted(KAR255_CHANGES), ['manifest.json','src/app/actions-diagnostics-controller.js','src/app/app-layout-controller.js','src/app/app.html','src/app/app.js','src/app/diagnostics-controls-controller.js','src/background/background.js','src/background/services/diagnostic-export-service.js','src/background/services/diagnostics-service.js'])
        else:
            self.assertNotIn('kar255', documents['release/release-spec.json'])
        if HAS_KAR269_CORRECTION:
            self.assertEqual(KAR269_CORRECTION['version'], '2.0.18.0')
            self.assertEqual(KAR269_CORRECTION['directBasis'], '2.0.17.0')
            self.assertEqual(KAR269_CORRECTION['issue'], 269)
            self.assertEqual(KAR269_CORRECTION['publicFunctionDelta'], 0)
            self.assertEqual(KAR269_CORRECTION['domBindingDelta'], 0)
            self.assertEqual(sorted(KAR269_CORRECTION_CHANGES), ["manifest.json","src/app/app.js","src/app/inventory-capture-controller.js","src/app/inventory-card-renderer.js","src/app/inventory-loading-state.js","src/app/inventory-render-controller.js","src/app/trash-card-renderer.js"])
        else:
            self.assertNotIn('kar269Correction', documents['release/release-spec.json'])
        if HAS_KAR269:
            self.assertEqual(KAR269['version'], '2.0.17.0')
            self.assertEqual(KAR269['directBasis'], '2.0.16.0')
            self.assertEqual(KAR269['issue'], 269)
            self.assertEqual(KAR269['publicFunctionDelta'], 0)
            self.assertEqual(KAR269['domBindingDelta'], 0)
            self.assertEqual(sorted(KAR269_CHANGES), ["manifest.json","src/app/app.js"])
        else:
            self.assertNotIn('kar269', documents['release/release-spec.json'])
        if HAS_KAR227:
            self.assertEqual(KAR227['version'], '2.0.16.0')
            self.assertEqual(KAR227['directBasis'], '2.0.15.0')
            self.assertEqual(KAR227['issue'], 227)
            self.assertEqual(KAR227['publicFunctionDelta'], 1)
            self.assertEqual(KAR227['domBindingDelta'], 0)
            self.assertEqual(sorted(KAR227_CHANGES), ["manifest.json","src/app/app.css","src/app/app.js","src/app/inventory-card-renderer.js","src/app/inventory-render-controller.js"])
        else:
            self.assertNotIn('kar227', documents['release/release-spec.json'])
        if HAS_KAR252:
            self.assertEqual(KAR252['version'], '2.0.15.0', '2.0.16.0')
            self.assertEqual(KAR252['directBasis'], '2.0.14.0')
            self.assertEqual(KAR252['issue'], 252)
            self.assertEqual(KAR252['publicFunctionDelta'], 0)
            self.assertEqual(KAR252['domBindingDelta'], 0)
            self.assertEqual(sorted(KAR252_CHANGES), ["manifest.json","src/app/inventory-capture-controller.js","src/app/inventory-capture-view.js","src/background/controllers/bulk-inventory-controller.js","src/background/services/bulk-reconciliation-service.js","src/content/inventory-readiness.js","src/content/inventory-roster-parser.js","src/content/inventory-run-loop.js"])
        else:
            self.assertNotIn('kar252', documents['release/release-spec.json'])
        if HAS_KAR265:
            self.assertEqual(KAR265['version'], '2.0.14.0')
            self.assertEqual(KAR265['directBasis'], '2.0.13.0')
            self.assertEqual(KAR265['publicFunctionDelta'], 0)
            self.assertEqual(KAR265['domBindingDelta'], 0)
        else:
            self.assertNotIn('kar265', documents['release/release-spec.json'])
        if HAS_KAR250_R3_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['kar250R3Hotfix'], KAR250_R3_HOTFIX)
        else:
            self.assertNotIn('kar250R3Hotfix', documents['release/release-spec.json'])
        if HAS_KAR250_R2_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['kar250R2Hotfix'], KAR250_R2_HOTFIX)
        else:
            self.assertNotIn('kar250R2Hotfix', documents['release/release-spec.json'])
        if HAS_KAR250_R1_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['kar250R1Hotfix'], KAR250_R1_HOTFIX)
        else:
            self.assertNotIn('kar250R1Hotfix', documents['release/release-spec.json'])
        if HAS_KAR250_DIALOG_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['kar250DialogHotfix'], KAR250_DIALOG_HOTFIX)
        else:
            self.assertNotIn('kar250DialogHotfix', documents['release/release-spec.json'])
        if HAS_KAR253_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['kar253Hotfix'], KAR253_HOTFIX)
        else:
            self.assertNotIn('kar253Hotfix', documents['release/release-spec.json'])
        if HAS_KAR250_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['kar250Hotfix'], KAR250_HOTFIX)
        else:
            self.assertNotIn('kar250Hotfix', documents['release/release-spec.json'])
        if HAS_KAR250:
            self.assertEqual(KAR250['version'], '2.0.11.0')
            self.assertEqual(KAR250['issue'], 250)
            self.assertEqual(KAR250['directBasis'], '2.0.10.0')
            self.assertEqual(sorted(KAR250_CHANGES), ["manifest.json","src/background/background.js","src/background/controllers/renewal-workflow-controller.js","src/background/services/managed-tab-worker-service.js","src/background/services/paid-checkout-recovery-service.js","src/background/services/remote-delete-replacement-service.js","src/background/services/renewal-verification-flow.js","src/background/services/tab-registry.js","src/content/content.js","src/content/inventory-delete-operations.js","src/content/inventory-readiness.js","src/content/inventory-roster-parser.js","src/content/inventory-runner.js","src/shared/my-ads-readiness.js"])
            self.assertEqual(KAR250['addedRuntime'], [])
            self.assertEqual(KAR250['removedRuntime'], [])
            self.assertEqual(documents['release/release-spec.json']['kar250'], {k:KAR250[k] for k in ('issue','directBasis','sourceCommit','archiveSha256','implementationCommit')})
        else:
            self.assertNotIn('kar250', documents['release/release-spec.json'])

if __name__ == '__main__':
    unittest.main(verbosity=2)
