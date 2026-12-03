'use strict';
// Exercise local calendar boundaries in the actual deployment timezone.
if (typeof process !== 'undefined') process.env.TZ = 'Europe/Berlin';
const assert = require('node:assert/strict');
require('../src/shared/runtime-deps.js');
const InventoryView = require('../src/app/inventory-view.js');
const Ui = require('../src/app/mass-renewal-ui-controller.js');
require('../src/app/shared-ui-helpers.js');
const Helpers = globalThis.KRDeps.require('KRSharedUiHelpers').create({inventoryView: InventoryView});
const KEY = 'massRenewalLifetimeFilterV1';
const fixedNow = new Date(2026,2,28,23,59);
const dateAt = days => new Date(Date.UTC(2026,2,28+days)).toISOString().slice(0,10);
function makeStorage(initial = {}) {
  const values = {...initial};
  return {values, async get(key) { return Object.hasOwn(values,key) ? {[key]:values[key]} : {}; },
    async set(patch) { Object.assign(values,patch); }};
}
function element(tag = 'div') {
  const handlers = new Map();
  const classes = new Set();
  const node = {
    tagName: tag.toUpperCase(), children: [], parentElement: null,
    className: '', dataset: {}, attributes: {}, value: '', title: '',
    type: '', hidden: false, disabled: false, checked: false,
    textContent: '', open: false, focused: false,
    classList: {
      add(...names) { names.forEach(name => classes.add(name)); },
      remove(...names) { names.forEach(name => classes.delete(name)); },
      toggle(name, enabled) {
        if (enabled) classes.add(name); else classes.delete(name);
        return Boolean(enabled);
      },
      contains(name) { return classes.has(name); }
    },
    append(...children) {
      for (const child of children) {
        this.children.push(child);
        if (child && typeof child === 'object') child.parentElement = this;
      }
    },
    replaceChildren(...children) { this.children = []; this.append(...children); },
    addEventListener(type, callback) { handlers.set(type, callback); },
    emit(type, overrides = {}) {
      assert.ok(handlers.has(type), 'missing event handler ' + type);
      return handlers.get(type)({
        target: this, preventDefault() {}, stopPropagation() {}, key: '',
        dataTransfer: { getData: () => '', setData() {} },
        ...overrides
      });
    },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    contains(target) { for(let current=target;current;current=current.parentElement) if(current===this)return true; return false; },
    closest(selector) {
      let current = this;
      while (current) {
        if (selector === 'tr' && current.tagName === 'TR') return current;
        if (selector === 'input' && current.tagName === 'INPUT') return current;
        current = current.parentElement;
      }
      return null;
    },
    querySelectorAll(selector) {
      const found = [];
      function scan(parent) {
        for (const child of parent.children || []) {
          if (selector === 'input[type="checkbox"]' && child.tagName === 'INPUT' && child.type === 'checkbox') found.push(child);
          if (selector === 'tr[data-mass-inventory-id]' && child.tagName === 'TR' && child.dataset.massInventoryId) found.push(child);
          if (selector === '.mass-renewal-order-row' && child.className === 'mass-renewal-order-row') found.push(child);
          scan(child);
        }
      }
      scan(this);
      return found;
    },
    querySelector() { return null; },
    focus() { this.focused = true; },
    showModal() { this.open = true; },
    close() { this.open = false; },
    getBoundingClientRect() { return { top: 0, height: 62 }; }
  };
  return node;
}
const document = {
  createElement: tag => element(tag),
  createTextNode: value => ({ textContent: value })
};
function record(id, title, end, ready = true) {
  return {
    inventoryId: id, adId: 'ad-' + id, title, templateReady: ready,
    listingMeta: { endDateIso: end, endDateDisplay: end ? end.split('-').reverse().join('.') : '' }, images: [],
    price: { displayed: '10 €' }
  };
}
function ui(records, { allowed = true, storage = makeStorage() } = {}) {
  const calls = [];
  const keys = [
    'massRenewalButton', 'massRenewalDialog', 'massRenewalClose',
    'massRenewalCancel', 'massRenewalBack', 'massRenewalNext',
    'massRenewalStart', 'massRenewalStopOnError', 'massRenewalSearchInput',
    'massRenewalSearchClear', 'massRenewalFilterButton', 'massRenewalFilterPopover', 'massRenewalLifetimeFilter', 'massRenewalSelectionPanel', 'massRenewalOrderPanel',
    'massRenewalSelectionBody', 'massRenewalOrderList', 'massRenewalSelectionCount', 'massRenewalResultCount'
  ];
  const controls = Object.fromEntries(keys.map(name => [name, element()]));
  controls.massRenewalFilterPopover.hidden = true;
  controls.massRenewalDialog.append(controls.massRenewalFilterButton, controls.massRenewalFilterPopover);
  controls.massRenewalFilterPopover.append(controls.massRenewalLifetimeFilter);
  const errors = [];
  const controller = Ui.create({
    document, elements: controls, inventoryView: InventoryView,
    storageLocal: storage,
    runtimeMessage: async message => {
      if (message.type === 'GET_MASS_RENEWAL_BATCH_STATUS') return null;
      if (message.type === 'START_MASS_RENEWAL_BATCH') {
        calls.push(message);
        return { batchId: 'fixture-batch', status: 'running', renewalMode: 'safe', items: [] };
      }
      throw new Error('Unexpected remote call ' + message.type);
    },
    accountGateModel: () => ({ allowed, tooltip: '' }),
    requireAccountBoundAction: () => allowed,
    templateReady: entry => entry.templateReady === true,
    insertionLockActive: () => false,
    logAppEvent: async () => {},
    setStatus: (...args) => errors.push(args),
    normalizeRenewalMode: mode => mode || 'safe',
    displayPrice: entry => entry.price?.displayed || '',
    remainingCalendarDays: entry => Helpers.remainingCalendarDays(entry, fixedNow),
    endDateWithRelativeLabel: entry => Helpers.endDateWithRelativeLabel(entry, fixedNow)
  });
  controller.updateContext({
    records, trashRecords: [], renewalConfiguration: { renewalMode: 'safe' },
    insertionLock: { locked: false }
  });
  controller.install();
  return { controls, controller, calls, errors, storage };
}
function rows(controls) {
  return controls.massRenewalSelectionBody.querySelectorAll('tr[data-mass-inventory-id]');
}
function ids(controls) { return rows(controls).map(row => row.dataset.massInventoryId); }
function checkbox(row) { return row.querySelectorAll('input[type="checkbox"]')[0]; }
async function filter(controls, value) {
  controls.massRenewalSearchInput.value = value;
  await controls.massRenewalSearchInput.emit('input');
}
async function select(controls, id) {
  const row = rows(controls).find(row => row.dataset.massInventoryId === id);
  assert.ok(row, 'expected visible row: ' + id);
  const check = checkbox(row);
  check.checked = !check.checked;
  await check.emit('change');
}

async function toggle(c,value) {
  c.massRenewalLifetimeFilter.checked = value;
  await c.massRenewalLifetimeFilter.emit('change');
}
async function run() {
  let checks=0;
  const pass=()=>{checks++;};
  assert.equal(typeof Helpers.remainingCalendarDays,'function','shared calendar-day calculation required');
  for(const days of [-1,0,1,30,59,60,61]) assert.equal(Helpers.remainingCalendarDays(record('x','x',dateAt(days)),fixedNow),days);
  assert.equal(Helpers.remainingCalendarDays(record('x','x','2026-02-30'),fixedNow),null);
  assert.equal(Helpers.remainingCalendarDays(record('x','x',''),fixedNow),null);
  assert.equal(Helpers.remainingCalendarDays({listingMeta:{endDateDisplay:'31.02.2026'}},fixedNow),null);
  assert.equal(Helpers.remainingCalendarDays({listingMeta:{endDateDisplay:'29.03.2026'}},fixedNow),1);
  assert.equal(Helpers.remainingCalendarDays({listingMeta:{endDateDisplay:'25.10.2026'}},new Date(2026,9,24,23,59)),1);
  assert.equal(Helpers.remainingCalendarDays(record('x','x',dateAt(59)),new Date(2026,2,29,0,1)),58);
  assert.ok(Helpers.endDateWithRelativeLabel(record('x','x',dateAt(1)),fixedNow).endsWith('(morgen)'));
  assert.ok(Helpers.endDateWithRelativeLabel(record('x','x','2026-02-30'),fixedNow).includes('30.02.2026'));
  pass();
  const records = [-1,0,1,30,59,60,61].map(n=>record(String(n),n===30?'Schöne Schuhe':'Jacke '+n,dateAt(n)));
  records.push(record('unknown','Jacke ohne Datum',''),record('invalid','Jacke ungültig','2026-02-30'),record('unready','Jacke ohne Vorlage',dateAt(2),false));
  const h=ui(records),c=h.controls;
  h.controller.renderSelection();
  assert.deepEqual(ids(c),[],'no list before preference hydration');
  assert.equal(c.massRenewalResultCount.textContent,'– von 9 Anzeigen angezeigt');
  await c.massRenewalButton.emit('click');
  assert.deepEqual(ids(c),['-1','0','1','30','59']);
  assert.equal(c.massRenewalResultCount.textContent,'5 von 9 Anzeigen angezeigt');
  assert.equal(c.massRenewalLifetimeFilter.checked,true);
  assert.equal(c.massRenewalFilterButton.attributes['aria-label'],'Filter aktiv');
  assert.equal(c.massRenewalFilterButton.attributes['aria-expanded'],'false');
  assert.equal(c.massRenewalFilterButton.classList.contains('active'),true);
  pass();
  await c.massRenewalFilterButton.emit('click');
  assert.equal(c.massRenewalFilterPopover.hidden,false);
  assert.equal(c.massRenewalFilterButton.attributes['aria-expanded'],'true');
  assert.equal(c.massRenewalLifetimeFilter.focused,true);
  await c.massRenewalDialog.emit('keydown',{key:'Escape'});
  assert.equal(c.massRenewalFilterPopover.hidden,true);
  assert.equal(c.massRenewalFilterButton.focused,true);
  await c.massRenewalFilterButton.emit('click');
  await c.massRenewalDialog.emit('click',{target:c.massRenewalSearchInput});
  assert.equal(c.massRenewalFilterPopover.hidden,true);
  pass();
  await filter(c,'SCHONE SCHUHE');
  assert.deepEqual(ids(c),['30']);
  assert.equal(c.massRenewalResultCount.textContent,'1 von 9 Anzeigen angezeigt');
  await filter(c,'no-match');
  assert.equal(ids(c).length,0);
  assert.equal(c.massRenewalResultCount.textContent,'0 von 9 Anzeigen angezeigt');
  assert.ok(c.massRenewalSelectionBody.children[0].children[0].textContent.includes('Filter'));
  await c.massRenewalSearchClear.emit('click');
  assert.deepEqual(ids(c),['-1','0','1','30','59']);
  assert.equal(c.massRenewalResultCount.textContent,'5 von 9 Anzeigen angezeigt');
  assert.equal(c.massRenewalLifetimeFilter.checked,true);
  pass();
  await toggle(c,false);
  assert.equal(h.storage.values[KEY],false);
  assert.equal(c.massRenewalFilterButton.classList.contains('active'),false);
  assert.equal(c.massRenewalFilterButton.attributes['aria-label'],'Filter');
  assert.ok(ids(c).includes('60')&&ids(c).includes('61')&&ids(c).includes('unknown')&&ids(c).includes('invalid'));
  assert.equal(c.massRenewalResultCount.textContent,'9 von 9 Anzeigen angezeigt');
  await select(c,'60');
  await select(c,'1');
  await toggle(c,true);
  assert.deepEqual(h.controller.status().selectedIds,['60','1']);
  assert.equal(c.massRenewalSelectionCount.textContent,'2 von 10 ausgewählt');
  assert.equal(c.massRenewalResultCount.textContent,'5 von 9 Anzeigen angezeigt');
  assert.ok(!ids(c).includes('60'));
  await c.massRenewalNext.emit('click');
  assert.deepEqual(h.controller.status().orderedIds,['1','60']);
  await c.massRenewalBack.emit('click');
  await toggle(c,false);
  assert.equal(checkbox(rows(c).find(row=>row.dataset.massInventoryId==='60')).checked,true);
  await c.massRenewalNext.emit('click');
  await c.massRenewalStart.emit('click');
  assert.deepEqual(h.calls.map(x=>x.inventoryIds),[['1','60']]);
  pass();
  const reopened=ui(records,{storage:h.storage});
  await reopened.controls.massRenewalButton.emit('click');
  assert.equal(reopened.controls.massRenewalLifetimeFilter.checked,false);
  assert.ok(ids(reopened.controls).includes('61'));
  assert.equal(reopened.controls.massRenewalResultCount.textContent,'9 von 9 Anzeigen angezeigt');
  await toggle(reopened.controls,true);
  await reopened.controls.massRenewalCancel.emit('click');
  await reopened.controls.massRenewalButton.emit('click');
  assert.equal(reopened.controls.massRenewalLifetimeFilter.checked,true);
  pass();
  const pending=makeStorage({[KEY]:false});let release;
  const originalGet=pending.get;
  pending.get=key=>key===KEY?new Promise(resolve=>{release=()=>resolve({[KEY]:false});}):originalGet(key);
  const delayed=ui(records,{storage:pending});
  const opening=delayed.controls.massRenewalButton.emit('click');
  await Promise.resolve();await Promise.resolve();
  assert.deepEqual(ids(delayed.controls),[]);
  assert.equal(delayed.controls.massRenewalDialog.open,false);
  assert.ok(typeof release==='function');
  release();await opening;
  assert.ok(ids(delayed.controls).includes('60'));
  pass();
  const badRead=makeStorage({[KEY]:'invalid'});
  const invalid=ui(records,{storage:badRead});await invalid.controls.massRenewalButton.emit('click');
  assert.deepEqual(ids(invalid.controls),[]);
  assert.equal(invalid.controls.massRenewalResultCount.textContent,'– von 9 Anzeigen angezeigt');
  assert.equal(invalid.controls.massRenewalNext.disabled,true);
  assert.ok(invalid.errors.length>0);
  assert.equal(badRead.values[KEY],'invalid');
  const badWrite=makeStorage({[KEY]:true});badWrite.set=async()=>{throw Error('storage error');};
  const failed=ui(records,{storage:badWrite});await failed.controls.massRenewalButton.emit('click');
  await toggle(failed.controls,false);
  assert.equal(badWrite.values[KEY],true);
  assert.ok(failed.errors.length>0);
  assert.deepEqual(ids(failed.controls),[]);
  assert.equal(failed.controls.massRenewalResultCount.textContent,'– von 9 Anzeigen angezeigt');
  assert.equal(failed.controls.massRenewalNext.disabled,true);
  pass();
  const cap=ui(Array.from({length:12},(_,i)=>record(String(i),'Token '+i,dateAt(i===0?60:i))),{storage:makeStorage({[KEY]:false})});
  await cap.controls.massRenewalButton.emit('click');
  for(let i=0;i<10;i++)await select(cap.controls,String(i));
  await toggle(cap.controls,true);
  assert.equal(cap.controller.status().selectedIds.length,10);
  assert.equal(cap.controls.massRenewalResultCount.textContent,'11 von 12 Anzeigen angezeigt');
  assert.equal(checkbox(rows(cap.controls).find(row=>row.dataset.massInventoryId==='10')).disabled,true);
  assert.equal(cap.calls.length,0);
  cap.controller.updateContext({records:[record('other','Other',dateAt(61))]});
  cap.controller.renderSelection();
  assert.deepEqual(cap.controller.status().selectedIds,[]);
  assert.equal(cap.controls.massRenewalResultCount.textContent,'0 von 1 Anzeigen angezeigt');
  assert.ok(cap.controls.massRenewalSelectionBody.children[0].children[0].textContent.includes('Filter'));
  cap.controller.updateContext({records:[record('unready','No template',dateAt(1),false)]});
  cap.controller.renderSelection();
  assert.ok(cap.controls.massRenewalSelectionBody.children[0].children[0].textContent.includes('vollständig gespeicherten'));
  assert.equal(cap.controls.massRenewalResultCount.textContent,'0 von 0 Anzeigen angezeigt');
  pass();
  return checks;
}
module.exports={run};
if(require.main===module)run().then(n=>console.log(n+' KAR-233 behavioral groups PASS')).catch(error=>{console.error(error);process.exitCode=1;});
