const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
const root = path.join(__dirname, '..');
const historical = require('./kar210-historical-contract-context.cjs');
let parse;
const s11Owner=historical.loadS11ListingUrlEvidence(root,bg);
if(s11Owner) parse=s11Owner.singleInventorySourceFromUrl;
else if (historical.isRestored(root)) {
  const ownerSource = fs.readFileSync(path.join(root, historical.historicalBackgroundOwner(root, 'src/background/services/listing-url-evidence-service.js')), 'utf8');
  const method = ownerSource.match(/function singleInventorySourceFromUrl\(rawUrl\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(method, 'actual historical source router required');
  parse = vm.runInNewContext(method + '\nsingleInventorySourceFromUrl;', {URL});
} else {
  const ownerSource = fs.readFileSync(path.join(__dirname, '..','src/background/services/listing-url-evidence-service.js'),'utf8');
  assert.match(bg,/requireListingUrlEvidenceService\(\)\.singleInventorySourceFromUrl\(rawUrl\)/);
  let owner=null;
  const context = { URL, KRDeps:{register(name,api){
    assert.equal(name,'KRListingUrlEvidenceService');owner=api;
  }}};
  vm.createContext(context);
  vm.runInContext(ownerSource, context);
  assert.equal(typeof owner?.create,'function');
  parse = owner.create({URL}).singleInventorySourceFromUrl;
}

const pub = parse('https://www.kleinanzeigen.de/s-anzeige/kulturtasche/3514237118-156-1759');
assert.equal(pub.adId, '3514237118');
assert.equal(pub.mode, 'public');
assert.equal(pub.publicUrl, 'https://www.kleinanzeigen.de/s-anzeige/kulturtasche/3514237118-156-1759');

const edit = parse('https://www.kleinanzeigen.de/p-anzeige-bearbeiten.html?adId=3514237118');
assert.equal(edit.adId, '3514237118');
assert.equal(edit.mode, 'edit');
assert.equal(edit.publicUrl, '');

assert.equal(parse('https://www.kleinanzeigen.de/p-anzeige-bearbeiten.html'), null);
assert.equal(parse('https://www.kleinanzeigen.de/p-anzeige-aufgeben-schritt2.html'), null);
assert.equal(parse('https://example.com/s-anzeige/x/3514237118-156-1759'), null);
console.log('PASS v1.16.1 single inventory source routing runtime');
