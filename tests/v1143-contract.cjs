const { includesSupportedRelease } = require('./current-patch-policy.cjs');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const restored = require('./kar210-historical-contract-context.cjs').isRestored(root);
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const bg = require('./v12215-source-surface.cjs');
const filler = fs.readFileSync(path.join(root, 'template-filler.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'mass-renewal-ui-controller.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'archive-trash-insertion-ui-controller.js'), 'utf8');

assert.ok((restored || includesSupportedRelease(['1.14.2', '1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], manifest.version)));
assert.ok((restored || includesSupportedRelease(['1.14.2', '1.14.3','1.14.4','1.14.5','1.15.0','1.15.1','1.15.2','1.15.3','1.15.4','1.15.5','1.15.6','1.15.7','1.16.0','1.16.1','1.16.2','1.16.3','1.16.4','1.16.5','1.16.6','1.16.7','1.16.8','1.16.9','1.17.0','1.17.1','1.17.2','1.17.3','1.17.4','1.17.5','1.17.6','1.17.7','1.17.8','1.17.9','1.17.10','1.18.0','1.18.1','1.18.2','1.18.3','1.18.4','1.19.0','1.19.1','1.19.2','1.19.3','1.19.4','1.19.5','1.19.6','1.19.7','1.19.8','1.20.0','1.20.1','1.20.2','1.20.3','1.20.4','1.20.5','1.20.7','1.20.8','1.20.9','1.20.10','1.20.11','1.20.12','1.20.13','1.20.14','1.20.15','1.20.16','1.20.17','1.20.18','1.20.19','1.20.20','1.20.21','1.20.22','1.21.0','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.21.11','1.21.12','1.21.13','1.21.14','1.21.15','1.22.0','1.22.1','1.22.2','1.22.3','1.22.4','1.22.5','1.22.6','1.22.7','1.22.8','1.22.9','1.22.10','1.22.11','1.22.12','1.22.13','1.22.14','1.22.15','1.22.16','1.22.17','1.22.18','1.22.19','1.22.20','1.22.21','1.22.22','1.22.23','1.22.24','1.22.25','1.22.26','1.22.27','1.22.28','1.22.29','1.22.30','1.23.0','1.23.1','1.23.2','1.23.3','1.23.4','1.23.5','1.23.6','1.23.7','1.23.8','1.23.9','1.23.10','1.23.11','1.23.12','1.23.13','1.23.14','1.23.15','1.23.16','1.23.17','1.23.18','1.23.19','1.23.20','1.23.22','1.23.23','1.23.24'], pkg.version)));

// The real Kleinanzeigen insertion error page from the v1.14.2 deadlock is a first-class page kind.
assert.match(filler, /anzeige-aufgeben-fehler\.html/);
assert.match(filler, /platform-error/);
assert.match(filler, /KLEINANZEIGEN_ERROR_PAGE_DETECTED/);
assert.match(filler, /platform-error-page/);

// Background detection does not depend on the content script completing successfully.
assert.match(bg, /function classifyKleinanzeigenInsertionErrorUrl/);
assert.match(bg, /async function terminalizeTemplateFillOnPlatformError/);
assert.match(bg, /KLEINANZEIGEN_ERROR_PAGE_DETECTED/);
assert.match(bg, /platform-error-page/);
assert.match(bg, /chrome\.tabs\?\.onUpdated\?\.addListener[\s\S]*terminalizeTemplateFillOnPlatformError/);

// A bound active fill is made terminal, which also terminalizes the renewal and therefore the mass-batch item.
assert.match(bg, /session\.status = ['"]error['"]/);
assert.match(bg, /session\.stage = ['"]platform-error-page['"]/);
assert.match(bg, /renewal\.status = ['"]verification-failed['"]/);
assert.match(bg, /renewal\.stage = ['"]platform-error-page['"]/);
assert.match(bg, /await persistRenewalSession\(renewal\)/);

// The existing reconciliation path must still mark attention and schedule the next decision point.
assert.match(bg, /MASS_RENEWAL_ITEM_ATTENTION_REQUIRED/);
if (bg.includes("withAutonomousAdmission('mass-renewal-next-item'")) {
  assert.match(bg, /queueMicrotask(?:Fn)?\(\(\) => \{ void withAutonomousAdmission\('mass-renewal-next-item', \(\) => startNextMassRenewalItem\(batchId\)/);
  assert.match(bg, /KR_UPDATE_FENCE_UNAVAILABLE/);
} else {
  assert.match(bg, /queueMicrotask(?:Fn)?\(\(\) => \{ void startNextMassRenewalItem\(batchId\)/);
}
assert.match(bg, require('./current-patch-policy.cjs').isS08Version(manifest.version) ? /if \(batch\.stopAfterCurrentRequested \|\| batch\.stopOnErrorTriggered\) return stopMassRenewalBatchBeforeNext\(id\)/ : /if \(batch\.stopAfterCurrentRequested\)[\s\S]*stopMassRenewalBatchBeforeNext/);
assert.match(bg, /stopped-with-attention/);
assert.match(bg, /not-started-after-stop/);

// User-facing state identifies the platform failure instead of leaving a generic draft/deadlock impression.
assert.match(app, /platform-error-page/);
assert.match(app, /Kleinanzeigen-Fehler|Kleinanzeigen antwortet nicht/);

const digest = crypto.createHash('sha256').update(Buffer.from(manifest.key, 'base64')).digest('hex');
assert.strictEqual(digest, '70507977688f3465a60227cd0261bd07d92fad620625cd7ebff8f0856d9c5ed3');
assert.deepStrictEqual(manifest.permissions, require('./current-patch-policy.cjs').expectedManifestPermissions(restored && !require('./current-patch-policy.cjs').isS04Version(manifest.version) ? '1.23.48' : manifest.version));
assert.deepStrictEqual(manifest.host_permissions, [
  'https://www.kleinanzeigen.de/*',
  'https://kleinanzeigen.de/*',
  'https://img.kleinanzeigen.de/*'
]);

console.log('PASS v1.14.3 Kleinanzeigen insertion-error deadlock contract');
