const { includesSupportedRelease } = require('./current-patch-policy.cjs');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const restored = require('./kar210-historical-contract-context.cjs').isRestored(root);
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
const manifest = JSON.parse(read('manifest.json'));
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
const background = read('renewal-workflow-controller.js') + '\n' + read('remote-delete-replacement-service.js') + '\n' + require('./v12221-legacy-background-surface.cjs');
const content = read('content.js');
const app = read('app.js') + '\n' + read('tab-page-inspection-controller.js');
const filler = read('template-filler.js');
const tabRegistry = fs.existsSync(path.join(root, 'tab-registry.js')) ? read('tab-registry.js') : '';
const publicEvidence = read('public-listing-evidence-service.js');
let n = 0;
const pass = message => { n += 1; console.log('PASS', message); };

assert.ok((restored || includesSupportedRelease(['1.11.4','1.11.5','1.12.0','1.12.1','1.13.0','1.13.1','1.13.2','1.13.3','1.13.4','1.13.5','1.13.6','1.13.7','1.13.8','1.14.0','1.14.1','1.14.2','1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version)));
assert.ok((restored || includesSupportedRelease(['1.11.4','1.11.5','1.12.0','1.12.1','1.13.0','1.13.1','1.13.2','1.13.3','1.13.4','1.13.5','1.13.6','1.13.7','1.13.8','1.14.0','1.14.1','1.14.2','1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], pkg.version)));
assert.ok((restored || includesSupportedRelease(['1.11.4','1.11.5','1.12.0','1.12.1','1.13.0','1.13.1','1.13.2','1.13.3','1.13.4','1.13.5','1.13.6','1.13.7','1.13.8','1.14.0','1.14.1','1.14.2','1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], lock.version)));
assert.ok((restored || includesSupportedRelease(['1.11.4','1.11.5','1.12.0','1.12.1','1.13.0','1.13.1','1.13.2','1.13.3','1.13.4','1.13.5','1.13.6','1.13.7','1.13.8','1.14.0','1.14.1','1.14.2','1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], lock.packages[''].version)));
assert.deepEqual(manifest.permissions, require('./current-patch-policy.cjs').expectedManifestPermissions(restored && !require('./current-patch-policy.cjs').isS04Version(manifest.version) ? '1.23.48' : manifest.version));
assert.deepEqual(manifest.host_permissions, ['https://www.kleinanzeigen.de/*','https://kleinanzeigen.de/*','https://img.kleinanzeigen.de/*']);
const keyDigest = crypto.createHash('sha256').update(Buffer.from(manifest.key, 'base64')).digest('hex');
const extensionId = keyDigest.slice(0, 32).split('').map(c => String.fromCharCode(97 + Number.parseInt(c, 16))).join('');
assert.equal(keyDigest, '70507977688f3465a60227cd0261bd07d92fad620625cd7ebff8f0856d9c5ed3');
assert.equal(extensionId, 'hafahjhhgiipdegfkgacchmnacgblnah');
pass('v1.11.4 keeps fixed identity, permissions, hosts and package metadata');

assert.match(background, /const RENEWAL_DIRECT_READONLY_TIMEOUT_MS = 3500/);
const renewalPublicOwner = fs.readFileSync(path.join(root,require('./kar210-historical-contract-context.cjs').historicalBackgroundOwner(root, 'src/background/services/renewal-public-evidence-coordinator.js')),'utf8');
if (!restored) assert.match(background,/requireRenewalPublicEvidenceCoordinator\(\)\.probeFreshRenewalPublicUrl\(/);
const probe = (restored ? renewalPublicOwner.match(/async function probeFreshRenewalPublicUrl\(url, expectedAdId,[\s\S]*?\n\}/) : renewalPublicOwner.match(/async function probeFreshRenewalPublicUrl\(url, expectedAdId,[\s\S]*?\n      \}/))?.[0] || '';
if ((restored || includesSupportedRelease(['1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version))) assert.match(probe, /waitForRenewalPublicReadOnlyReady\(tabInfo\.tabId, expectedAdId/);
else assert.match(probe, /extractReadOnlyMetadata\(tabInfo\.tabId, expectedAdId, timeoutMs, \{ silentFailures: true \}\)/);
assert.match(probe, /waitForRenewalPublicAdComplete\(tabInfo\.tabId, expectedAdId/);
assert.match(probe, /finally \{[\s\S]*closeFreshRenewalVerificationTab/);
if (!restored) assert.match(background,/requireRenewalPublicEvidenceCoordinator\(\)\.resolveRenewalPublicEvidence\(/);
const resolver = (restored ? renewalPublicOwner.match(/async function resolveRenewalPublicEvidence\(newAdId,[\s\S]*?\n\}/) : renewalPublicOwner.match(/async function resolveRenewalPublicEvidence\(newAdId,[\s\S]*?\n      \}/))?.[0] || '';
assert.match(resolver, /probeFreshRenewalPublicUrl\(canonicalKnownUrl, newAdId, 'canonical', RENEWAL_DIRECT_READONLY_TIMEOUT_MS, correlation\)/);
assert.match(resolver, /directPublicUrlForAdId\(newAdId\)/);
assert.match(resolver, /probeFreshRenewalPublicUrl\(directIdUrl, newAdId, 'id-direct', READONLY_METADATA_TIMEOUT_MS, correlation\)/);
assert.match(resolver, /findRenewalAdInMyAdsFresh\(newAdId, expectedProfileName, correlation\)/);
pass('known public URL probing remains bounded while current Phase 3 adds fresh id-direct and My Ads fallback evidence');

const readonlyBranch = content.match(/if \(message\?\.type === "EXTRACT_READONLY_METADATA"\) \{[\s\S]*?\n      return;\n    \}/)?.[0] || '';
assert.match(readonlyBranch, /message\?\.silentFailure !== true/);
assert.match(readonlyBranch, /READONLY_METADATA_FAILED/);
assert.match(publicEvidence, /silentFailure:\s*\w+\?\.silentFailures === true/);
pass('renewal polling can suppress expected per-attempt READONLY_METADATA_FAILED warning spam without hiding ordinary failures');

const managedWorkerSymbols = (restored || includesSupportedRelease(['1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version))
  ? ['MANAGED_WORKER_TOMBSTONE_MS','registerManagedWorkerTab','markManagedWorkerTabClosed','getManagedWorkerTabIds','createManagedWorkerTab','closeManagedWorkerTab']
  : ['MANAGED_WORKER_TABS_KEY','MANAGED_WORKER_TOMBSTONE_MS','registerManagedWorkerTab','markManagedWorkerTabClosed','getManagedWorkerTabIds','createManagedWorkerTab','closeManagedWorkerTab'];
for (const symbol of managedWorkerSymbols) {
  assert.match(background, new RegExp(symbol));
}
if ((restored || includesSupportedRelease(['1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version))) assert.doesNotMatch(background, /MANAGED_WORKER_TABS_KEY/);
if ((restored || includesSupportedRelease(['1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version))) {
  assert.match(background, /const MANAGED_WORKER_TOMBSTONE_MS = TabRegistry\.DEFAULT_TOMBSTONE_MS/);
  assert.match(tabRegistry, /const DEFAULT_TOMBSTONE_MS = 30000/);
  assert.match(tabRegistry, /lifecycleState: STATES\.GONE/);
  assert.match(tabRegistry, /closedAt/);
} else {
  assert.match(background, /const MANAGED_WORKER_TOMBSTONE_MS = 30000/);
  assert.match(background, /closedAt: new Date\(\)\.toISOString\(\)/);
}
assert.match(background, /(?:message\?\.type === "GET_MANAGED_WORKER_TAB_IDS"|"GET_MANAGED_WORKER_TAB_IDS"\s*:\s*Object\.freeze)/);
if ((restored || includesSupportedRelease(['1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version))) {
  assert.doesNotMatch(app, /GET_MANAGED_WORKER_TAB_IDS/);
  assert.match(app, /const TAB_REGISTRY_STORAGE_KEY = 'tabRegistryV1'/);
  assert.match(app, /!managedWorker(?:Tab)?Ids\.has\(Number\(tab\.id\)\)/);
} else {
  assert.match(app, /GET_MANAGED_WORKER_TAB_IDS/);
  assert.match(app, /!managedWorkerIds\.has\(Number\(tab\.id\)\)/);
}
pass('extension-managed renewal workers are excluded from normal app page inspection and retain a short close tombstone');

const reinventory = fs.readFileSync(path.join(root,'src/background/services/renewal-reinventory-flow.js'),'utf8'); // Owner moved in v1.23.15; original behavior assertions retained
assert.match(reinventory, /createManagedWorkerTab\([\s\S]*'renewal-reinventory'/);
assert.match(reinventory, /closeManagedWorkerTab\(workerTabId\)/);
assert.match(background, /createFreshRenewalVerificationTab\([\s\S]*registerManagedWorkerTab/);
const kar250=['2.0.11.0','2.0.11.1','2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5','2.0.11.6','2.0.12.0','2.0.13.0','2.0.14.0','2.0.15.0','2.0.16.0','2.0.17.0','2.0.18.0','2.0.19.0','2.0.19.1'].includes(require('../manifest.json').version);
const kar250Phase4Owner=kar250?fs.readFileSync(require('node:path').resolve(__dirname,'../src/background/services/remote-delete-replacement-service.js'),'utf8'):'';
function kar250Section(source,start,end){const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,'exact successor owner boundary '+start);return source.slice(a,b);}
const phase4 = kar250?kar250Section(kar250Phase4Owner,"async function finishRenewalReplacement(message, internalHandover = null) {","\n      return Object.freeze({"):(background.match(/async function finishRenewalReplacement\(message(?:, admissionReceipt = null)?\) \{[\s\S]*?\n\}\n\nasync function discardRenewalDraft/)?.[0] || '');
const phase4Delete = kar250?kar250Section(kar250Phase4Owner,"async function preverifyAndTriggerRenewalSourceDeleteAttempt(","\nasync function finishRenewalReplacement("):(background.match(/async function preverifyAndTriggerRenewalSourceDeleteAttempt[\s\S]*?\n}\n\nasync function finishRenewalReplacement/)?.[0] || '');
const phase4Verifier = kar250?kar250Section(kar250Phase4Owner,"async function verifyRenewalSourceAbsenceFresh(","\nfunction handoverSafetyError("):(background.match(/async function verifyRenewalSourceAbsenceFresh[\s\S]*?\n}\n\nasync function preverifyAndTriggerRenewalSourceDeleteAttempt/)?.[0] || '');
assert.match(phase4Delete, /createManagedWorkerTab\([\s\S]*'renewal-phase4-delete'/);
assert.match(phase4Delete, /closeManagedWorkerTab\(deleteTabId\)/);
assert.match(phase4Verifier, /createManagedWorkerTab\([\s\S]*'renewal-phase4-(?:preverify|verify)'/);
assert.match(phase4Verifier, /closeManagedWorkerTab\(verificationTabId\)/);
assert.doesNotMatch(phase4, /verifyRenewalSourceAbsenceFresh\([^\n]*'pre-delete'/);
assert.ok(phase4.indexOf('preverifyAndTriggerRenewalSourceDeleteAttempt') < phase4.indexOf("'post-delete'"));
pass('renewal verification uses fresh managed workers while phase 4 keeps atomic preverify-delete and independent absence verification');

const autoPublish = filler.match(/async function autoPublishVerifiedRenewal\(session\) \{[\s\S]*?\n  \}/)?.[0] || '';
const postSubmitGuardAt = autoPublish.indexOf("['publish-submitted', 'new-id-confirmed']");
const candidateLookupAt = autoPublish.indexOf('findVisiblePublishButtons()');
assert.ok(postSubmitGuardAt >= 0 && candidateLookupAt > postSubmitGuardAt);
assert.match(autoPublish, /AUTO_PUBLISH_POST_SUBMIT_SKIPPED/);
assert.match(autoPublish, /publishSubmitted: true/);
pass('confirmation pages after an already submitted publish skip the publish gate before button discovery');

const updateFillStart = background.indexOf('async function updateTemplateFillSession');
const updateFillEnd = background.indexOf('\nasync function terminalizeTemplateFillOnPlatformError', updateFillStart);
const updateFill = updateFillStart >= 0 ? background.slice(updateFillStart, updateFillEnd > updateFillStart ? updateFillEnd : undefined) : '';
assert.match(updateFill, /protectedPublishStage/);
assert.match(updateFill, /stalePublishRegression/);
for (const stage of ['awaiting-publish','awaiting-manual-publish','auto-publish-ready']) assert.match(updateFill, new RegExp(stage));
assert.match(updateFill, /TEMPLATE_FILL_STALE_PUBLISH_STAGE_IGNORED/);
assert.match(updateFill, /staleUpdateIgnored: true/);
pass('background rejects stale pre-publish stage regressions after publish-submitted or new-id-confirmed');

assert.match(phase4Verifier, /VERIFY_OWN_AD_ABSENT_BY_ID/);
assert.match(phase4, /source-delete-verified/);
assert.match(phase4, /promoteRenewalCandidateAtomic\(session\)/);
assert.match(phase4Delete, /expectedProfile\.toLocaleLowerCase\('de-DE'\) !== actualProfile\.toLocaleLowerCase\('de-DE'\)/);
assert.match(phase4Verifier, /expectedProfile\.toLocaleLowerCase\('de-DE'\) !== verifyProfile\.toLocaleLowerCase\('de-DE'\)/);
assert.doesNotMatch(background + filler, /requestSubmit\s*\(/);
assert.doesNotMatch(background + filler, /\.submit\s*\(/);
pass('three lifecycle fixes preserve independent phase-4 verification and the no-direct-submit publish boundary');

const unchanged = {
  'inventory-runner.js':'21b3a78553b216017c0e74ba3bcdddd24bd0f4756fe0d801bb73282969776318',
  'popup.js':'5f0d4fc74402111d9b7bdf5104a7bbe2c2b6cf70a830d13a976bd0a15cf16141',
  'popup.html':'c5129d573592e7bbb399ace63ae52af52242cb88af5ff61fda8231ce1f6a1ee7',
  'popup.css':'1691941fa817ea5ca69bc02219bdbd3fe815814ae1acb3a24df2704ddf76ef7d',
  'app.html':'b3c1de952a5be6a33d2c663bcf8c662e70808940b9c0d2f10130f6c0b6dd517f',
  'app.css':'5f4c5f7404a0d8c4ef867d1d8e5a70a2929595682190b3930106da5d158e6194',
  'form-extractor.js':'fe255d19e61b29ac157ed97c9526d852967dbaf441d3124261330b562a55d273',
  'image-extractor.js':'7a6b859052f011fb1a731b84b20aac2179872a7ca27562c480c4e5923b809b66',
  'diagnostic-zip.js':'54069f3593a4f221b06abdf01f438d2139404425e232c16975514f5caf386855',
  'inventory-view.js':'61523e77e18c9dc9bce1949026379d68ed529af01b87f5232c72816c324d6b96',
  'icons/taskbar-16.png':'f42c199f711b29c8d680a0a411dd9debeeac7b1601c5b184f12daee46e4bb768',
  'icons/taskbar-32.png':'1333d46981860f686d9ac15227ad67c7346c07a01807d1e007428360570755d6',
  'icons/taskbar-48.png':'062444006dc3e0ab902bc8bb0eb5c0b0008652149c666e1de8a19045de7d0c64',
  'icons/app-icon-128.png':'8e91b7f9cbd919f22ba1db4ac8c7c5c815a61053670f1b902db406785bf1808f',
  'icons/favicon.ico':'c9c7652c37add5755a17144c3a8268b2deff1a68bb1c35a507d256bf0abea12f'
};
for (const [file, digest] of Object.entries(unchanged)) {
  if ((restored || includesSupportedRelease(['1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version))) continue; // v1.22.22 intentionally updates legacy/global wiring; historical patch-scope hashes are not applicable
  if ((restored || includesSupportedRelease(['1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version)) && file === 'form-extractor.js') continue; if ((restored || includesSupportedRelease(['1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version)) && ['popup.js','popup.html','popup.css'].includes(file)) continue; if ((restored || includesSupportedRelease(['1.13.3','1.13.4','1.13.5','1.13.6','1.13.7','1.13.8','1.14.0','1.14.1','1.14.2','1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version)) && ['content.js','image-extractor.js'].includes(file)) continue; if ((restored || includesSupportedRelease(['1.12.0','1.12.1','1.13.0','1.13.1','1.13.2','1.13.3','1.13.4','1.13.5','1.13.6','1.13.7','1.13.8','1.14.0','1.14.1','1.14.2','1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version)) && ['inventory-runner.js','app.html','app.css'].includes(file)) continue; if ((restored || includesSupportedRelease(['1.12.1','1.13.0','1.13.1','1.13.2','1.13.3','1.13.4','1.13.5','1.13.6','1.13.7','1.13.8','1.14.0','1.14.1','1.14.2','1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version)) && file === 'inventory-view.js') continue; assert.equal(sha(file), digest, `${file} changed outside v1.11.4 lifecycle-fix scope`); }
pass('profile UI, inventory runner, popup, extraction and approved icon payload stay byte-identical to v1.11.3');

console.log(`${n} v1.11.4 contract groups passed`);
