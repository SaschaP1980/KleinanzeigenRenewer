'use strict';
// Developer-only source audit. Never used by the extension runtime.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { loadAcorn } = require('./js-ast-loader.cjs');
const ROOT = path.resolve(__dirname, '..');
const POLICY = 'docs/maintenance/kar255-audit/review-decisions.json';
const CALLS = new Set(['logDiagnostic', 'logAppEvent', 'logEvent', 'reportDiagnosticEvent', 'diagnostic', 'logRenewalPhaseAttemptStarted', 'logRenewalPhaseAttemptFailed', 'logSourceDeleteShadowComparison']);
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
function blob(text) { const data = Buffer.from(text, 'utf8'); return crypto.createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex'); }
function walk(node, visit, parent = null) {
  if (!node || typeof node.type !== 'string') return;
  visit(node, parent);
  for (const [key, value] of Object.entries(node)) {
    if (['start','end','loc','range'].includes(key)) continue;
    if (Array.isArray(value)) for (const item of value) walk(item, visit, node);
    else walk(value, visit, node);
  }
}
function member(node) {
  if (node?.type === 'ChainExpression') return member(node.expression);
  if (node?.type === 'Identifier') return node.name;
  if (node?.type === 'MemberExpression') return node.computed ? (typeof node.property?.value === 'string' ? node.property.value : '') : node.property?.name || '';
  return '';
}
function property(object, key) {
  if (object?.type !== 'ObjectExpression') return null;
  return object.properties.find(p => p.type === 'Property' && (p.computed ? p.key?.value : p.key?.name ?? p.key?.value) === key)?.value || null;
}
function choices(node, source, fallback = null) {
  const values = [], dynamic = [];
  function visit(n) {
    if (!n) { if (fallback !== null) values.push(fallback); else dynamic.push('<missing>'); }
    else if (n.type === 'Literal' && typeof n.value === 'string') values.push(n.value);
    else if (n.type === 'TemplateLiteral' && n.expressions.length === 0) values.push(n.quasis[0].value.cooked);
    else if (n.type === 'ConditionalExpression') { visit(n.consequent); visit(n.alternate); }
    else if (n.type === 'LogicalExpression' && ['||','??'].includes(n.operator)) { visit(n.left); visit(n.right); }
    else dynamic.push(source.slice(n.start,n.end));
  }
  visit(node);
  return { values: [...new Set(values)].sort(), dynamic: [...new Set(dynamic)] };
}
function collect(source, file, acorn = loadAcorn()) {
  const ast = acorn.parse(source, { ecmaVersion:'latest', sourceType:'script', locations:true, allowHashBang:true });
  const sites = [], ordinal = new Map(), directMessageNodes = new Set();
  function add(node, kind, callee, event, severity, note = '') {
    const code = source.slice(node.start,node.end), fingerprint = hash(code);
    const count = (ordinal.get(fingerprint)||0)+1; ordinal.set(fingerprint,count);
    sites.push({ id:file+':'+fingerprint+':'+count, file, line:node.loc.start.line, column:node.loc.start.column+1, kind, callee, event, severity, note, code });
  }
  const fixed = values => ({ values, dynamic:[] });
  const diagnosticReference=n=>CALLS.has(member(n)) || ['storeGallery','storeGalleryDiagnostic','logClientDiagnostic'].includes(member(n));
  walk(ast,(node,parent)=>{
    // An alias requires explicit binding review; never treat it as a literal event.
    if(node.type==='VariableDeclarator' && node.id?.type==='Identifier' && diagnosticReference(node.init) && node.id.name!==member(node.init))
      add(node,'route','logger-alias',fixed([]),fixed([]),'renamed logger requires explicit binding review');
    if(node.type==='AssignmentExpression' && diagnosticReference(node.right) && member(node.left)!==member(node.right))
      add(node,'route','logger-alias',fixed([]),fixed([]),'assigned logger requires explicit binding review');
    if(node.type==='ObjectPattern')for(const prop of node.properties||[])
      if(prop.type==='Property' && diagnosticReference(prop.key) && prop.value?.type==='Identifier' && member(prop.key)!==member(prop.value))
        add(prop,'route','logger-alias',fixed([]),fixed([]),'destructured logger requires explicit binding review');
    if (node.type !== 'CallExpression') return;
    const callee = member(node.callee), args = node.arguments;
    if (['bind','call','apply'].includes(callee) && diagnosticReference(node.callee?.object)) {
      add(node,'route','logger-indirect',fixed([]),fixed([]),'indirect logger invocation requires explicit binding review'); return;
    }
    if (['storeGallery','storeGalleryDiagnostic','logClientDiagnostic'].includes(callee)) {
      add(node,'route',callee,fixed([]),fixed([]),'diagnostic receiver/gallery forwarding route'); return;
    }
    if (callee === 'logSourceDeleteShadowComparison') {
      add(node,'route',callee,fixed(['RENEWAL_SOURCE_DELETE_HTTP_SHADOW_COMPARISON']),fixed(['info']),'wrapper invocation'); return;
    }
    if (CALLS.has(callee) || (callee === 'log' && (file.endsWith('/diagnostics-service.js') || file.endsWith('/content-connection-manager.js') || file.endsWith('/published-inventory-resolver.js') || file.endsWith('/background.js'))) || (callee === 'report' && file.endsWith('/remote-delete-replacement-service.js'))) {
      let eventIndex=0, severityIndex=2, fixedSeverity=null;
      if (callee === 'logDiagnostic' || (callee === 'log' && !file.endsWith('/published-inventory-resolver.js'))) { eventIndex=1; severityIndex=0; }
      if (callee === 'diagnostic' && /\/template-[^/]+\.js$/.test(file)) { eventIndex=1; severityIndex=3; }
      if (callee === 'logRenewalPhaseAttemptStarted' || callee === 'logRenewalPhaseAttemptFailed') { eventIndex=2; fixedSeverity=callee.endsWith('Failed')?'warning':'info'; }
      if (callee === 'log' && file.endsWith('/published-inventory-resolver.js')) fixedSeverity='info';
      if (callee === 'report') fixedSeverity='info';
      add(node, 'emission', callee, choices(args[eventIndex],source), fixedSeverity?fixed([fixedSeverity]):choices(args[severityIndex],source,'info'));
    }
    if (node.callee?.type === 'MemberExpression' && node.callee.object?.name === 'console' && ['log','warn','error','debug','info'].includes(callee)) {
      add(node,'alternate','console.'+callee,choices(args[0],source),fixed([callee==='warn'?'warning':callee==='error'?'error':'info']),'console sink; not assumed to be retained ZIP evidence');
    }
    for (const arg of args) {
      const type=property(arg,'type');
      if (type?.type !== 'Literal' || !['LOG_DIAGNOSTIC_EVENT','STORE_GALLERY_DIAGNOSTIC'].includes(type.value)) continue;
      directMessageNodes.add(type);
      if (type.value === 'LOG_DIAGNOSTIC_EVENT') add(node,'message',callee,choices(property(arg,'event'),source),choices(property(arg,'severity'),source,'info'),'client diagnostic transport');
      else add(node,'alternate',callee,fixed(['STORE_GALLERY_DIAGNOSTIC']),fixed([]),'gallery capture sink; inspect failure/retention semantics');
    }
    if (callee==='push' && file.endsWith('/diagnostics-service.js')) {
      for(const arg of args){const event=property(arg,'event');if(event?.type==='Literal')add(node,'derived',callee,choices(event,source),fixed(['info']),'derived retained summary, not a new raw observation');}
    }
    if (['get','set','remove'].includes(callee) && (/(?:diagnosticsKey|galleryKey|diagnosticsV2|galleryDiagnosticsV1|boundaryKey)/.test(source.slice(node.start,node.end)) || args[0]?.value==='diagnostics')) {
      add(node,'sink',callee,fixed([]),fixed([]),'diagnostic store access');
    }
  });
  walk(ast,(node)=>{
    if(node.type==='Literal'&&['LOG_DIAGNOSTIC_EVENT','STORE_GALLERY_DIAGNOSTIC'].includes(node.value)&&!directMessageNodes.has(node))add(node,'route','message-contract',fixed([node.value]),fixed([]),'registry or indirect message route; verify source');
  });
  return sites.sort((a,b)=>a.line-b.line||a.column-b.column||a.kind.localeCompare(b.kind));
}
const EVENT_CLASSES=new Set(['standard','extended','aggregate','conditional','derived']);
const SITE_CLASSES=new Set([...EVENT_CLASSES,'route','sink','alternate']);
function validDecision(d, classes, exact=false) {
  return !!d && classes.has(d.classification) && typeof d.reason==='string' && !!d.reason.trim()
    && (exact ? d.reviewStatus==='reviewed' : d.reviewStatus===undefined || d.reviewStatus==='reviewed');
}
function resolve(site, policy, sourceBlob) {
  const source = policy.sourceBlobs?.[site.file];
  if (!source || source !== sourceBlob) return { status:'pending', reason:'source changed or not reviewed' };
  const exact = (policy.siteDecisions||[]).filter(d=>d.id===site.id);
  const hardSeverity=site.severity.values.some(s=>['warning','error'].includes(s));
  if (exact.length) {
    if (exact.length!==1 || !validDecision(exact[0],SITE_CLASSES,true)
      || (hardSeverity && !['standard','route','alternate'].includes(exact[0].classification)))
      return {status:'pending',reason:'invalid, duplicate or unsafe exact-site decision'};
    return {...exact[0],status:'reviewed'};
  }
  if (!['emission','derived'].includes(site.kind) || site.event.dynamic.length || !site.event.values.length || site.severity.dynamic.length)
    return { status:'pending', ...(hardSeverity?{classification:'standard'}:{}), reason:'routing, alternate sink or dynamic variant requires explicit review' };
  const matches=site.event.values.map(event=>(policy.eventDecisions||[]).filter(d=>d.file===site.file&&d.event===event));
  if(matches.some(ds=>ds.length>1 || ds.some(d=>!validDecision(d,EVENT_CLASSES))))
    return {status:'pending',reason:'invalid, duplicate or provisional event decision'};
  if (site.kind==='emission' && site.severity.values.length && site.severity.values.every(s=>['warning','error'].includes(s))) {
    // All warning/error rows are literal; named source variants remain in the inventory.
    return {status:'reviewed',classification:'standard',reason:'all warning/error evidence retained; never aggregate or suppress by severity'};
  }
  if(matches.some(ds=>ds.length!==1))return {status:'pending',reason:'one or more event variants lack an explicit decision'};
  return {status:'reviewed',variants:matches.map(ds=>ds[0])};
}
function policyErrors(policy, sites) {
  const errors=[], eventKeys=new Set(),siteKeys=new Set();
  const actualIds=new Set(sites.map(s=>s.id));
  const actualEvents=new Set(sites.flatMap(s=>s.event.values.map(e=>s.file+'\x00'+e)));
  for(const d of policy.eventDecisions||[]){
    const key=d.file+'\x00'+d.event;
    if(eventKeys.has(key))errors.push('duplicate event decision: '+d.file+' '+d.event);
    eventKeys.add(key);
    if(!validDecision(d,EVENT_CLASSES))errors.push('invalid or provisional event decision: '+d.file+' '+d.event);
    if(!actualEvents.has(key))errors.push('stale event decision: '+d.file+' '+d.event);
  }
  for(const d of policy.siteDecisions||[]){
    if(siteKeys.has(d.id))errors.push('duplicate site decision: '+d.id);
    siteKeys.add(d.id);
    if(!validDecision(d,SITE_CLASSES,true))errors.push('invalid site decision: '+d.id);
    if(!actualIds.has(d.id))errors.push('stale site decision: '+d.id);
  }
  return errors;
}
function runtimeFiles(root) {
  const files=['manifest.json'];
  function visit(dir){ for(const ent of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){const rel=dir+'/'+ent.name;if(ent.isDirectory())visit(rel);else if(ent.isFile()&&/\.(?:js|html)$/.test(ent.name))files.push(rel);} }
  visit('src');return files.sort();
}
function report(root=ROOT, policy=JSON.parse(fs.readFileSync(path.join(root,POLICY),'utf8'))) {
  const files=runtimeFiles(root), current={}, sites=[], pendingHtml=[];
  const acorn=loadAcorn();
  for(const file of files){const source=fs.readFileSync(path.join(root,file),'utf8');current[file]=blob(source);
    if(file.endsWith('.js'))for(const site of collect(source,file,acorn))sites.push({...site,decision:resolve(site,policy,current[file])});
    else if(file.endsWith('.html') && /<script\b(?![^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script>/i.test(source))pendingHtml.push(file);
  }
  const drift=[...new Set([...Object.keys(policy.sourceBlobs||{}),...files])].filter(file=>policy.sourceBlobs?.[file]!==current[file] && !(file==='manifest.json' && typeof policy.prospectiveManifestBlob==='string' && policy.prospectiveManifestBlob===current[file]));
  const missing=sites.filter(s=>s.decision.status!=='reviewed');
  return {files:files.length,sites:sites.length,reviewed:sites.length-missing.length,pending:missing.length,drift,pendingHtml,policyErrors:policyErrors(policy,sites),entries:sites};
}
module.exports={blob,collect,resolve,report,policyErrors};
if(require.main===module){const output=report();if(process.argv.includes('--report'))console.log(JSON.stringify(output,null,2));else console.log(JSON.stringify({...output,entries:undefined}));if(output.drift.length||output.pendingHtml.length||output.policyErrors.length||(process.argv.includes('--strict')&&output.pending))process.exitCode=1;}
