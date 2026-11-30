'use strict';
// KAR-237: deterministic public uploadImages contract with virtual time and local
// browser primitives. No live account, endpoint, or external upload is exercised.
async function scenario(source, config = {}) {
  const timers = new Map(), observers = new Set(), events = new Map();
  let time = 0, serial = 0, serverCount = 0, activeTransfers = 0, maxTransfers = 0;
  let peakObservers = 0, callbacksAfterDisconnect = 0;
  const dispatches = [], confirmations = [], transfers = [], previews = [];
  const schedule = (fn, ms = 0) => { const id = ++serial; timers.set(id, { fn, at: time + Number(ms) }); return id; };
  const cancel = id => timers.delete(id);
  const sleep = ms => new Promise(resolve => schedule(resolve, ms));
  const root = {};
  const images = [{ position: 0, imageKey: 'first', bytes: [1, 2] },
    { position: 1, imageKey: 'duplicate', bytes: [1, 2] },
    { position: 2, imageKey: 'third', bytes: [3, 4, 5] }];
  const payload = config.images || images;
  const template = { images: [...payload].reverse().map(x => ({
    position: x.position, imageKey: x.imageKey, size: x.size ?? x.bytes.length, mimeType: 'image/jpeg'
  })) };
  const scope = { querySelectorAll: () => previews };
  const input = {
    parentElement: {}, classList: { contains: () => false }, closest: () => scope, files: [],
    dispatchEvent(event) {
      if (event.type !== 'change') return true;
      if (this.files.length !== 1) throw Error('native dispatch must contain exactly one file');
      const file = this.files[0], position = Number(file.name.match(/-(\d+)\.jpg$/)[1]) - 1;
      dispatches.push({ position, bytes: file.bytes, at: time, serverCount });
      const delay = config.delays?.[position] === undefined ? 40 : config.delays[position];
      const confirm = () => {
        serverCount++; confirmations.push({ position, at: time }); previews.push(makePreview());
        const node = matchingInput();
        if (config.replacement) {
          notify(root, [{ type: 'childList', target: root, addedNodes: [{ querySelector: () => node }], removedNodes: [{ querySelector: () => node }] }]);
        } else if (config.attributeConfirmation) {
          notify(root, [{ type: 'attributes', target: node }]);
        } else {
          notify(root, [{ type: 'childList', target: root, addedNodes: [node], removedNodes: [] }]);
        }
      };
      if (delay === 0) confirm();
      else if (delay !== null) schedule(confirm, delay);
      if (config.unrelated) schedule(() => notify(root, [{ type: 'childList', target: root, addedNodes: [{}], removedNodes: [] }]), 5);
      if (config.cancelAt !== undefined && dispatches.length === 1) schedule(() => {
        for (const fn of [...(events.get('pagehide') || [])]) fn();
        world.__KR_PLATFORM_SAFETY_STOP__ = true;
        notify(root, [{ type: 'childList', target: root, addedNodes: [{}], removedNodes: [] }]);
      }, config.cancelAt);
      return true;
    }
  };
  const matchingInput = () => ({ tagName: 'INPUT', matches: selector => selector.includes('adImages['), querySelector: () => null });
  const makePreview = () => ({
    isConnected: true, complete: true, naturalWidth: 10, naturalHeight: 10,
    currentSrc: 'https://fixture.invalid/image', src: 'https://fixture.invalid/image',
    dataset: {}, addEventListener() {}, removeEventListener() {}
  });
  const doc = { documentElement: root, querySelectorAll(selector) {
    if (selector.includes('type="file"')) return [input];
    if (selector.includes('type="hidden"')) return Array.from({ length: serverCount }, (_, index) => ({
      name: 'adImages[' + index + '].url', value: 'https://fixture.invalid/server/' + index
    }));
    return [];
  }};
  function notify(target, records) {
    if (config.silentMutations) return;
    for (const ob of [...observers]) {
      if (ob.target !== target && ob.target !== doc) continue;
      Promise.resolve().then(() => { if (ob.active) ob.callback(records); else callbacksAfterDisconnect++; });
    }
  }
  class Observer {
    constructor(callback) { this.callback = callback; this.active = false; }
    observe(target) { if (config.observeThrows && target === doc) throw Error('observer unavailable'); this.target = target; this.active = true; observers.add(this); peakObservers = Math.max(peakObservers, observers.size); }
    disconnect() { this.active = false; observers.delete(this); }
  }
  class Transfer { constructor() { this.files = []; this.items = { add: file => this.files.push(file) }; } }
  class FakeEvent { constructor(type) { this.type = type; } }
  class FakeBlob {
    constructor(parts, options = {}) { this.bytes = parts.flatMap(part => Array.from(part.bytes || part)); this.size = this.bytes.length; this.type = options.type; }
  }
  class FakeFile extends FakeBlob { constructor(parts, name, options) { super(parts, options); this.name = name; } }
  class FakeURL {
    constructor() { this.origin = 'https://fixture.invalid'; this.pathname = '/image'; }
    static createObjectURL() { return 'blob:fixture'; }
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const encode = bytes => { let out = ''; for (let i=0;i<bytes.length;i+=3) {
    const a=bytes[i], b=bytes[i+1]||0, c=bytes[i+2]||0, v=(a<<16)|(b<<8)|c;
    out+=alphabet[(v>>18)&63]+alphabet[(v>>12)&63]+(i+1<bytes.length?alphabet[(v>>6)&63]:'=')+(i+2<bytes.length?alphabet[v&63]:'=');
  } return out; };
  const decode = s => { let out='', bits=0, value=0; for(const c of s){if(c==='=')break;value=(value<<6)|alphabet.indexOf(c);bits+=6;if(bits>=8){bits-=8;out+=String.fromCharCode((value>>bits)&255);}}return out; };
  const world = {
    KRDeps: { register() {} },
    addEventListener(type, fn) { if (!events.has(type)) events.set(type, new Set()); events.get(type).add(fn); },
    removeEventListener(type, fn) { events.get(type)?.delete(fn); }
  };
  const module = { exports: {} };
  const VirtualDate = { now: () => time };
  // Only the pinned, reviewed upload module is loaded; all browser primitives are local fixtures.
  const params=['globalThis','module','document','MutationObserver','DataTransfer','Event','File','Blob','Date','setTimeout','clearTimeout','atob','URL'];
  const compile=typeof require==='function' ? require('node:vm').compileFunction(source,params,{filename:require('node:path').resolve(__dirname,'../src/content/template-image-upload.js')}) : new Function(...params,source);
  compile(
    world, module, doc, config.noObserver ? undefined : Observer, Transfer, FakeEvent, FakeFile, FakeBlob, VirtualDate, schedule, cancel, decode, FakeURL);
  for (let i=0;i<(config.existing||0);i++) { serverCount++; previews.push(makePreview()); }
  const api = module.exports.create({
    CHUNK_SIZE: 2, IMAGE_PREVIEW_SERVER_TIMEOUT_MS: 20000, IMAGE_PREVIEW_RETRY_DELAY_MS: 1200,
    IMAGE_PREVIEW_STABLE_MS: 500, IMAGE_PREVIEW_INITIAL_WAIT_MS: 4500, IMAGE_PREVIEW_RETRY_WAIT_MS: 3000,
    IMAGE_PREVIEW_FALLBACK_WAIT_MS: 5000, IMAGE_PROGRESS_HOLD_MS: 140,
    LOCAL_PREVIEW_URLS: new Set(), sleep, visible: () => true, updatePanel() {}, diagnostic() {},
    runtimeMessage: async message => {
      if (message.type !== 'GET_TEMPLATE_IMAGE_CHUNK') return {};
      const item = payload.find(x => x.imageKey === message.imageKey);
      transfers.push({ position: item.position, offset: message.offset, at: time, serverCount });
      activeTransfers++; maxTransfers=Math.max(maxTransfers,activeTransfers);
      try {
        if (config.transferDelay) await sleep(config.transferDelay);
        if (config.failPosition === item.position) throw Error('fixture local transfer failed');
        const bytes = item.bytes.slice(message.offset, message.offset + message.length);
        return { offset: message.offset, base64: encode(bytes), totalSize: item.bytes.length, mimeType: 'image/jpeg' };
      } finally { activeTransfers--; }
    },
    // Exact baseline waitFor semantics from template-filler.js; virtual time
    // replaces only its sleep and Date.now dependencies.
    waitFor: async (getter, { timeout = 15000, interval = 120, description = 'Element' } = {}) => {
      const deadline = time + timeout; let lastError = null;
      while(time < deadline) { try { const value = getter(); if(value) return value; } catch(error) { lastError=error; } await sleep(interval); }
      throw lastError || Error(description + ' wurde nicht rechtzeitig verfügbar.');
    }
  });
  let done = false, result, failure;
  api.uploadImages('fixture-fill', template).then(value => {result=value;done=true;}, error => {failure=error.message;done=true;});
  for (let step=0;step<5000;step++) {
    for(let i=0;i<100;i++) await Promise.resolve();
    if(done) break;
    if(!timers.size) throw Error('fixture deadlock');
    const [id,timer]=[...timers].sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];
    timers.delete(id);time=timer.at;timer.fn();
  }
  if(!done) throw Error('fixture did not terminate');
  if(config.drainLate) {
    for(let step=0;timers.size && step<100;step++){
      const [id,timer]=[...timers].sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];
      timers.delete(id);time=timer.at;timer.fn();
      for(let i=0;i<100;i++)await Promise.resolve();
    }
  }
  return {result,failure,dispatches,confirmations,transfers,maxTransfers,activeTransfers,
    time,pendingTimers:timers.size,activeObservers:observers.size,peakObservers,callbacksAfterDisconnect,
    activeLifecycleListeners:[...events.values()].reduce((n,s)=>n+s.size,0)};
}
async function characterize(source, assert, expectEvent = false, expectPrefetch = false) {
  const cases = [];
  const ok = (condition, name) => { assert.ok(condition,name); cases.push(name); };
  const main = await scenario(source,{delays:[40,110,0],unrelated:true});
  assert.deepEqual(main.dispatches.map(x=>[x.position,x.bytes,x.serverCount]),[[0,[1,2],0],[1,[1,2],1],[2,[3,4,5],2]]);
  ok(main.result?.complete && !main.result.issues.length,'ordered exact bytes, duplicates and unequal sizes; final stable');
  const residual = main.dispatches.slice(1).map((x,i)=>x.at-main.confirmations[i].at);
  assert.deepEqual(residual,expectEvent?[0,0]:[210,140]);
  ok(true,'confirmation residual measured on virtual clock');
  ok(main.activeObservers===0 && main.pendingTimers===0 && main.activeLifecycleListeners===0,'success cleanup');
  const sync=await scenario(source,{delays:[0,0,0]});
  ok(sync.result?.complete && sync.dispatches.every(x=>x.serverCount===x.position),'synchronous confirmation and ordered consumer');
  const silent=await scenario(source,{delays:[40,110,0],silentMutations:true});
  assert.deepEqual(silent.dispatches.slice(1).map((x,i)=>x.at-silent.confirmations[i].at),[210,140]);
  ok(silent.result?.complete,'250ms polling fallback on silent mutations');
  const absent=await scenario(source,{delays:[40,110,0],noObserver:true});
  ok(absent.result?.complete && absent.dispatches[1].at-absent.confirmations[0].at===210,'poll fallback without observer');
  if(expectEvent) {
    const replaced=await scenario(source,{delays:[40,110,0],replacement:true,unrelated:true});
    ok(replaced.result?.complete && replaced.dispatches[1].at===replaced.confirmations[0].at,'hidden-input subtree replacement wakes authoritative check');
    const attr=await scenario(source,{delays:[40,110,0],attributeConfirmation:true});
    ok(attr.result?.complete && attr.dispatches[1].at===attr.confirmations[0].at,'selector-relevant attribute mutation wakes authoritative check');
    const unavailable=await scenario(source,{delays:[40,110,0],observeThrows:true});
    ok(unavailable.result?.complete && unavailable.dispatches[1].at-unavailable.confirmations[0].at===210,'observer installation failure retains polling');
    const cancelled=await scenario(source,{delays:[40,0,0],cancelAt:10,drainLate:true});
    ok(cancelled.result?.complete===false && cancelled.dispatches.length===1 && cancelled.activeObservers===0 && cancelled.activeLifecycleListeners===0 && cancelled.pendingTimers===0,'pagehide interruption prevents additional dispatch and disposes resources');
    const late=await scenario(source,{delays:[90001,0,0],drainLate:true});
    ok(late.result?.complete===false && late.dispatches.length===1 && late.activeObservers===0 && late.pendingTimers===0,'late confirmation after deadline cannot resume or duplicate dispatch');
  }
  const existing=await scenario(source,{existing:1,delays:[40,110,0]});
  assert.deepEqual(existing.dispatches.map(x=>x.position),[1,2]);
  ok(existing.result?.complete,'existing server object does not cause duplicate dispatch (baseline semantics)');
  const timeout=await scenario(source,{delays:[null,0,0],unrelated:true});
  ok(timeout.result?.complete===false && timeout.dispatches.length===1 && timeout.activeObservers===0 && timeout.pendingTimers===0,'timeout fails closed, no later dispatch, cleanup');
  const missing=await scenario(source,{images:[{position:0,imageKey:'',bytes:[1]}]});
  ok(Boolean(missing.failure) && missing.dispatches.length===0,'missing image metadata prevents dispatch');
  const broken=await scenario(source,{images:[{position:0,imageKey:'broken',bytes:[1],size:2}]});
  ok(Boolean(broken.failure) && broken.dispatches.length===0,'short/invalid chunk prevents dispatch');
  const transferFailure=await scenario(source,{failPosition:0});
  ok(Boolean(transferFailure.failure) && transferFailure.dispatches.length===0 && transferFailure.activeTransfers===0,'local failure prevents dispatch');
  const perf=await scenario(source,{delays:[200,200,0],transferDelay:80});
  const prefetchTiming = {
    dispatches:perf.dispatches.map(x=>x.at), confirmations:perf.confirmations.map(x=>x.at),
    transfers:perf.transfers, fixtureTotalMs:perf.time, maxTransfers:perf.maxTransfers
  };
  if(expectEvent) {
    assert.deepEqual(prefetchTiming.dispatches,expectPrefetch?[80,280,480]:[80,360,720]);
    ok(perf.result?.complete && perf.dispatches.every(x=>x.position===x.serverCount),'transfer timing witness preserves authoritative sequential dispatch');
  }
  if(expectPrefetch) {
    ok(perf.transfers.find(x=>x.position===1).at<perf.confirmations[0].at
      && perf.transfers.find(x=>x.position===2).at<perf.confirmations[1].at,'next local transfer overlaps current confirmation');
    ok(perf.maxTransfers===1 && perf.activeTransfers===0 && perf.transfers.length===4,'one bounded look-ahead, no duplicate chunk reads');
    const syncSlow=await scenario(source,{delays:[0,0,0],transferDelay:80});
    ok(syncSlow.result?.complete && syncSlow.dispatches.length===3 && syncSlow.transfers.length===4,'slow local transfer after synchronous confirmation waits without duplicate reads');
    const failed=await scenario(source,{failPosition:1,transferDelay:20,delays:[100,0,0]});
    ok(Boolean(failed.failure) && failed.dispatches.length===1 && failed.confirmations.length===1 && failed.activeTransfers===0 && failed.activeObservers===0 && failed.pendingTimers===0 && failed.activeLifecycleListeners===0,'prefetch rejection observed, no next dispatch, previous preview joined');
    const cancelled=await scenario(source,{cancelAt:10,transferDelay:100,delays:[150,0,0],drainLate:true,
      images:[{position:0,imageKey:'first',bytes:[1,2]},{position:1,imageKey:'next',bytes:[3,4,5,6,7]},{position:2,imageKey:'third',bytes:[8,9]}]});
    ok(cancelled.result?.complete===false && cancelled.dispatches.length===1 && cancelled.transfers.filter(x=>x.position===1).length===1
      && !cancelled.transfers.some(x=>x.position===2) && cancelled.activeTransfers===0 && cancelled.activeObservers===0
      && cancelled.activeLifecycleListeners===0 && cancelled.pendingTimers===0,'cancelled in-flight prefetch stops before another chunk or later position');
    const stoppedLate=await scenario(source,{cancelAt:100,delays:[0,0,0],drainLate:true});
    ok(stoppedLate.result?.complete===false && stoppedLate.activeObservers===0,'lifecycle stop during final preview stability cannot return success');
  }
  return {cases,residual,dispatches:main.dispatches.map(x=>x.at),confirmationTimes:main.confirmations.map(x=>x.at),fixtureTotalMs:main.time,timeoutMs:timeout.time,prefetchTiming};
}
module.exports={scenario,characterize};
if(typeof require!=='undefined' && require.main===module){
  const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
  const source=fs.readFileSync(path.join(__dirname,'../src/content/template-image-upload.js'),'utf8');
  const baseline=process.argv.includes('--baseline'), eventOnly=process.argv.includes('--event')&&!process.argv.includes('--prefetch');
  characterize(source,assert,!baseline,!baseline&&!eventOnly).then(result=>{
    console.log(JSON.stringify(result));console.log('PASS KAR-237 '+result.cases.length+' deterministic public upload contracts');
  },error=>{console.error(error);process.exitCode=1;});
}
