const {isRestored}=require('./kar210-historical-contract-context.cjs');
const restored=isRestored(require('node:path').resolve(__dirname,'..'));
const s09 = require('./current-patch-policy.cjs').isS09Version(require('../manifest.json').version);
const fs = require('fs');
const assert = require('assert');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = p => fs.existsSync(path.join(root,p)) ? fs.readFileSync(path.join(root,p),'utf8') : '';
const app = read('src/app/app.js');
const elements = read('src/app/app-elements.js');
const profileUi = read('src/app/profile-account-ui-controller.js');
const bg = read('src/background/background.js');
const router = read('src/background/background-message-router.js');
const policy = read('src/shared/renewal-policy.js');
let pass=0;
function ok(cond,msg){assert.ok(cond,msg);pass++;console.log('PASS',msg)}
const directSelectorMatches = [...app.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*document\.querySelector\((['"])(.*?)\2\)/g)].map(m=>[m[1],m[3]]);
const registrySelectorMatches = [...elements.matchAll(/^\s{6}([A-Za-z_$][\w$]*):\s*(["'])(.*?)\2,?$/gm)].map(m=>[m[1],m[3]]);
const selectors = new Map([...directSelectorMatches, ...registrySelectorMatches]);
const diagnosticOccupancySelectors = ['diagnosticOccupancy', 'diagnosticOccupancyFill', 'diagnosticOccupancyText'];
const addedOccupancy = diagnosticOccupancySelectors.every(key => selectors.get(key) === '#' + key) ? 3 : 0;
const stopOnErrorSelectors = ['massRenewalStopOnError', 'massRenewalStopOnErrorStatus'];
const addedStopOnError = stopOnErrorSelectors.every(key => selectors.get(key) === '#' + key) ? 2 : 0;
const massSearchSelectors = ['massRenewalSearchInput', 'massRenewalSearchClear'];
const addedMassSearch = massSearchSelectors.every(key => selectors.get(key) === '#' + key) ? 2 : 0;
const retentionSelectors = ['trashRetentionRange','trashRetentionValue','trashRetentionDescription'];
const addedRetention = retentionSelectors.filter(key => selectors.get(key) === '#' + key).length;
const descriptions = ['trashIntroFull','trashIntroSticky'];
const addedDescriptionTargets = descriptions.filter((key, i) => selectors.get(key) === ['.trash-intro-full','.trash-intro-sticky'][i]).length;
const trashSortSelectors = ['trashSortAsc','trashSortDesc'];
const addedTrashSort = trashSortSelectors.filter(key => selectors.get(key) === '#' + key).length;
if(!restored || s09){
assert.equal(addedRetention,3,'all seven-stop retention slider DOM bindings exist');
assert.equal(addedDescriptionTargets,2,'both dynamic trash explanatory texts are centrally bound');
assert.equal(addedTrashSort, 2, 'KAR-164 exact selector registry includes both sort directions');
}
const kar233 = require('./current-patch-policy.cjs').isKAR233Version(require('../manifest.json').version);
const filterSelectors=['massRenewalFilterButton','massRenewalFilterPopover','massRenewalLifetimeFilter'];
for(const key of filterSelectors)assert.equal(selectors.get(key),kar233?'#'+key:undefined,'exact successor filter binding '+key);
const count=require('./current-patch-policy.cjs').isKAR233CountVersion(require('../manifest.json').version);
assert.equal(selectors.get('massRenewalResultCount'),count?'#massRenewalResultCount':undefined);
const addedFilter=(kar233?3:0)+(count?1:0);
const s10=require('./current-patch-policy.cjs').isS10Version(require('../manifest.json').version);
if(s10)assert.equal(addedOccupancy,3);
const s08=require('./current-patch-policy.cjs').isS08Version(require('../manifest.json').version);
if(s08){assert.equal(addedStopOnError,2);assert.equal(addedMassSearch,2);}
if(restored){for(const key of [...(s10?[]:diagnosticOccupancySelectors),...(s08?[]:[...stopOnErrorSelectors,...massSearchSelectors]),...(s09?[]:[...retentionSelectors,...descriptions,...trashSortSelectors])])assert.equal(selectors.has(key),false,'deferred binding '+key);ok(selectors.size===(s10?249:s08?246:s09?242:235)+addedFilter,'exact historical DOM bindings plus seven S09-only selectors');}else ok(addedStopOnError === 2 && addedMassSearch === 2 && selectors.size === 235 + addedFilter + addedOccupancy + addedStopOnError + addedMassSearch + addedRetention + addedDescriptionTargets + addedTrashSort,
  `DOM binding contract retains 235 historical selectors plus ${addedOccupancy} occupancy, ${addedStopOnError} stop-on-error and ${addedMassSearch} mass-search plus ${addedTrashSort} trash-sort bindings (got ${selectors.size})`);
const routeSource=bg+'\n'+router;
const routeTypes=[...routeSource.matchAll(/(?:message\?\.type\s*===\s*|['"])(['"])?([A-Z][A-Z0-9_]+)(?:\1)?/g)].map(m=>m[2]);
const required=['PLATFORM_ACCESS_RESTRICTED','GET_PLATFORM_ACCESS_RESTRICTION','CLEAR_PLATFORM_ACCESS_RESTRICTION','OPEN_APP_WINDOW','GET_RENEWAL_CONFIGURATION','SET_RENEWAL_MODE','SET_RENEWAL_PHASE_ATTEMPTS','RECOGNIZE_PROFILE','GET_PROFILE_STATE','SET_SELECTED_PROFILE','DELETE_PROFILE','LIST_INVENTORIES','LIST_TRASH','START_BULK_INVENTORY_OPERATION','START_MASS_RENEWAL_BATCH','START_TEMPLATE_FILL','START_ARCHIVE_INSERTION','GET_DIAGNOSTICS'];
ok(required.every(t=>routeSource.includes(t)), 'background route contract retains critical message types');
ok((bg+policy).includes('normalizeRenewalMode') && (bg+policy).includes('normalizeRenewalPhaseAttempts') && (bg+policy).includes('renewalPhaseRetryDelayMs'), 'renewal mode/attempt/retry policy contract remains present');
ok((app+profileUi).includes('AccountGate.model') && (app+profileUi).includes('AccountGate.transition'), 'account gate model/transition remains authoritative presentation basis');
ok((app+profileUi).includes('SET_SELECTED_PROFILE') && (app+profileUi).includes('DELETE_PROFILE'), 'profile selection/deletion UI contract remains present');
ok((bg+router).includes('MessageContractRegistry') && (bg+router).includes('assertPlatformAccessAllowedForRequest'), 'message contract and platform safety gates remain in routing surface');
console.log(`${pass}/6 PASS v1.23.12 pre-refactor characterization`);
