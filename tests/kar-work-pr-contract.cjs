'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validateContract } = require('../scripts/kar-work-pr-contract.cjs');
const BT = String.fromCharCode(96);
const ROOT = path.resolve(__dirname, '..');
const template = fs.readFileSync(path.join(ROOT, 'docs/templates/WORK_PATH_ROLLING_COMMENT.md'), 'utf8');
const scaffold = template.match(/~~~markdown\n([\s\S]*?)\n~~~/);
assert.ok(scaffold, 'normative template must contain a complete scaffold');
const headSha = 'a'.repeat(40);
const baseSha = 'b'.repeat(40);
function fixture() {
  let body = scaffold[1].replaceAll('<GitHub Issue number>', '22').replaceAll('<number>', '22');
  function replaceLine(prefix, value) {
    const lines = body.split('\n');
    const idx = lines.findIndex(line => line.startsWith(prefix));
    assert.notEqual(idx, -1, 'template missing ' + prefix);
    lines[idx] = prefix + ' ' + value;
    body = lines.join('\n');
  }
  replaceLine('**Base main:**', BT + baseSha + BT);
  replaceLine('**Work branch / exact head:**', BT + 'work/KAR-22' + BT + ' / ' + BT + headSha + BT);
  replaceLine('**Current phase:**', 'PR');
  replaceLine('**Last safe checkpoint:**', BT + headSha + BT + ' / latest verified checkpoint');
  replaceLine('**Next action:**', 'Verify the current pull request checks.');
  replaceLine('**Canonical comment ID:**', '12345');
  replaceLine('- Originating Work-Chat-ID:', BT + 'KAR22CHATABCDEF012345' + BT);
  replaceLine('- Marker visibly issued in chat:', 'yes');
  return {
    issue: { number: 22, state: 'open', title: '[KAR-22] Contract validation' },
    comments: [{ id: 12345, body }],
    headRef: 'work/KAR-22',
    headSha,
    prBody: 'Implementation of process contract.\n\nCloses #22',
    repositoryFullName: 'SaschaP1980/KleinanzeigenRenewer'
  };
}
assert.doesNotThrow(() => validateContract(fixture()), 'fully instantiated normative scaffold must pass');
let rejected = 0;
function rejects(name, mutate) {
  const input = fixture();
  mutate(input);
  assert.throws(() => validateContract(input), Error, name + ' must fail closed');
  rejected++;
}
rejects('no marked comment', input => { input.comments = []; });
rejects('two marked comments', input => { input.comments.push({ ...input.comments[0], id: 999 }); });
rejects('two markers within one comment', input => { input.comments[0].body += '\n<!-- KAR-ROLLING-COMMENT -->'; });
rejects('closed issue', input => { input.issue.state = 'closed'; });
rejects('missing Issue title prefix', input => { input.issue.title = 'Incorrect'; });
rejects('wrong Issue title prefix', input => { input.issue.title = '[KAR-23] Wrong number'; });
rejects('duplicate Issue title prefix', input => { input.issue.title = '[KAR-22] [KAR-22] Duplicate'; });
// The same title witnesses run through real Work admission; internal work/KAR-N and RC identity are unchanged.
for (const [label, title, allowed] of [
  [
    "ordinary",
    "[KAR-22] Contract validation",
    true
  ],
  [
    "epic",
    "[EPIC-22] Contract validation",
    true
  ],
  [
    "legacy unnumbered Epic",
    "[KAR-22] [EPIC] Historical title",
    true
  ],
  [
    "technical reference",
    "[KAR-22] EPIC-REF-003 architecture",
    true
  ],
  [
    "wrong Epic number",
    "[EPIC-23] Wrong",
    false
  ],
  [
    "dual KAR then EPIC",
    "[KAR-22] [EPIC-22] Duplicate",
    false
  ],
  [
    "dual EPIC then KAR",
    "[EPIC-22] [KAR-22] Duplicate",
    false
  ],
  [
    "duplicate EPIC",
    "[EPIC-22] [EPIC-22] Duplicate",
    false
  ],
  [
    "other-number second EPIC",
    "[KAR-22] [EPIC-99] Duplicate",
    false
  ],
  [
    "leading zero",
    "[EPIC-022] Wrong",
    false
  ],
  [
    "missing marker",
    "No prefix",
    false
  ],
  [
    "wrong case",
    "[epic-22] Wrong",
    false
  ],
  [
    "lowercase secondary",
    "[KAR-22] [epic-22] Wrong",
    false
  ],
  [
    "empty description",
    "[EPIC-22] ",
    false
  ],
  [
    "newline",
    "[EPIC-22] x\nFake",
    false
  ]
]) {
  if (allowed) {
    const input = fixture();
    input.issue.title = title;
    assert.doesNotThrow(() => validateContract(input), label);
  } else {
    rejects(label, input => { input.issue.title = title; });
  }
}
rejects('trailing newline in Issue title', input => { input.issue.title = '[KAR-22] Invalid\n'; });
console.log('PASS KAR-24 W9 Work PR title matrix: 15/15; exact branch/RC gates retained');
rejects('PR masquerading as Issue', input => { input.issue.pull_request = { url: 'https://api.github.com/repos/a/b/pulls/22' }; });
rejects('wrong issue identity', input => { input.issue.number = 23; });
rejects('incorrect heading number', input => { input.comments[0].body = input.comments[0].body.replace('## KAR-22 — Rolling Development State', '## KAR-23 — Rolling Development State'); });
rejects('incorrect canonical Issue URL', input => { input.comments[0].body = input.comments[0].body.replace('/issues/22)', '/issues/23)'); });
rejects('incorrect branch', input => { input.headRef = 'work/KAR-23'; });
rejects('wrong branch in comment', input => { input.comments[0].body = input.comments[0].body.replace(BT + 'work/KAR-22' + BT + ' /', BT + 'work/KAR-23' + BT + ' /'); });
rejects('stale head SHA', input => { input.comments[0].body = input.comments[0].body.replace(headSha, 'c'.repeat(40)); });
rejects('invalid head SHA', input => { input.headSha = 'not-a-sha'; });
rejects('missing PR closing reference', input => { input.prBody = 'Mentions #22'; });
rejects('different PR closing reference', input => { input.prBody = 'Closes #223'; });
rejects('missing exact scope heading', input => { input.comments[0].body = input.comments[0].body.replace('\n### Authorization and scope\n', '\n### Authorization and scope notes\n'); });
rejects('missing exact failure heading', input => { input.comments[0].body = input.comments[0].body.replace('\n### Failures, corrections and risks\n', '\n### Failures, corrections and risks extra\n'); });
rejects('missing Work-Chat-ID', input => { input.comments[0].body = input.comments[0].body.replace('KAR22CHATABCDEF012345', 'unknown'); });
rejects('missing readback ID', input => { input.comments[0].body = input.comments[0].body.replace('**Canonical comment ID:** 12345', '**Canonical comment ID:** pending'); });
rejects('unsafe empty next action', input => { input.comments[0].body = input.comments[0].body.replace('**Next action:** Verify the current pull request checks.', '**Next action:** '); });
rejects('missing visible origin acknowledgement', input => { input.comments[0].body = input.comments[0].body.replace('- Marker visibly issued in chat: yes', '- Marker visibly issued in chat: no'); });

// KAR-141 M4: several work sessions and internal Waves remain inside ONE Issue/comment.
const multiSession = fixture();
multiSession.prBody = 'Interim phase checkpoint; keep owning Issue OPEN.\n\nRefs #22';
multiSession.comments[0].body = multiSession.comments[0].body
  .replace('- Additional Work-Chat-IDs: none',
    '- Additional Work-Chat-IDs: ' + BT + 'KAR22CHAT123456ABCDEF' + BT + ', ' + BT + 'KAR22CHATABCDEF987654' + BT)
  .replace('### Current implementation state',
    '### Current implementation state\n\n- Internal Wave P1: source GREEN on a verified earlier SHA.\n- Internal Wave P2: source RED pending correction, same Issue and recovery record.')
  .replace('**Current phase:** PR', '**Current phase:** P2 CHECKPOINT / PR');
assert.doesNotThrow(() => validateContract(multiSession),
  'multiple sessions and internal Waves with Refs must reuse one Issue and one canonical comment');
const manyComments = fixture();
manyComments.prBody = 'Refs #22';
manyComments.comments.push({ id: 67890, body: 'Ordinary noncanonical review discussion.' });
assert.doesNotThrow(() => validateContract(manyComments),
  'ordinary discussion comments must not invalidate one canonical recovery comment');
rejects('wrong intermediate PR issue reference', input => { input.prBody = 'Refs #223'; });
rejects('intermediate PR lacking exact issue reference', input => { input.prBody = 'Part of the next phase'; });
rejects('intermediate PR for different issue', input => { input.prBody = 'Refs #23'; });
rejects('wrong interim PR branch', input => { input.prBody = 'Refs #22'; input.headRef = 'work/KAR-23'; });
rejects('stale interim PR HEAD', input => { input.prBody = 'Refs #22'; input.headSha = 'd'.repeat(40); });
rejects('duplicate canonical after separate session', input => {
  input.prBody = 'Refs #22';
  input.comments.push({ id: 67890, body: input.comments[0].body });
});
for (const file of [
  'docs/INITIAL_PROMPT.md',
  'docs/DEVELOPMENT_GUIDELINES.md',
  'docs/GITHUB_HOWTO.md',
  'docs/templates/WORK_PATH_ROLLING_COMMENT.md'
]) {
  const policy = fs.readFileSync(path.join(ROOT, file), 'utf8');
  assert.match(policy, /One coherent technical\/product outcome = one Issue/,
    file + ' must specify one technical outcome per Issue');
  assert.doesNotMatch(policy, /separately tracked, independently acceptable Wave Issues|Each independently accepted \*\*Wave\*\* has its own issue|Every Wave must specify its own Issue/i,
    file + ' must not revive mandatory child Issues for timeboxed Waves');
}

const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/kar-work-pr.yml'), 'utf8');
assert.match(workflow, /node scripts\/kar-work-pr-contract\.cjs/, 'PR workflow must execute shared validator');
const contractJob=workflow.split('\n  validation:')[0];
assert.match(contractJob, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/, 'admission must load reviewed base policy');
assert.match(contractJob, /EXPECTED_BASE_SHA: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
assert.match(contractJob, /test "\$\(git rev-parse HEAD\)" = "\$EXPECTED_BASE_SHA"/);
assert.match(contractJob, /PR_NUMBER: \$\{\{ github\.event\.pull_request\.number \}\}/);
assert.doesNotMatch(contractJob, /ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/, 'PR cannot supply its own admission policy');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
assert.ok(pkg.scripts.test.includes('node tests/kar-work-pr-contract.cjs'), 'contract test must run in mandatory coverage gate');
// KAR-134: the canonical Rolling Comment can exceed Linux's per-argument
// size limit (MAX_ARG_STRLEN). The GitHub CLI PATCH must stream JSON via stdin,
// never pass a >128 KiB comment as a single process argument.
const preflightScript = fs.readFileSync(path.join(ROOT, 'scripts/kar-work-pr-preflight.cjs'), 'utf8');
assert.match(preflightScript, /'--input','-'/,
  'large canonical Rolling Comment must be uploaded through stdin');
assert.match(preflightScript, /JSON\.stringify\(\{\s*body:\s*changed\s*\}\)/,
  'preflight must serialize the entire unchanged comment as JSON request body');
assert.doesNotMatch(preflightScript, /'body='\s*\+\s*changed/,
  'never put an oversized canonical comment in process argv');


// KAR-257: independently reviewed, exact historical origin recovery.
// This witness must be RED on the original unconditional marker check.
function recoveryFixture() {
  const x = fixture();
  x.issue = { number:253, state:'open', title:'[KAR-253] Accepted recovery target' };
  x.headRef='work/KAR-253'; x.headSha='b4d65539d40e47ec11db3eda0e2fe34b03a78a7b'; x.prNumber=254; x.prBody='Refs #253';
  const lines=x.comments[0].body.replaceAll('KAR-22','KAR-253').replaceAll('/issues/22)','/issues/253)').split('\n');
  const set=(prefix,value)=>{const j=lines.findIndex(l=>l.startsWith(prefix));assert.ok(j>=0,prefix);lines[j]=prefix+' '+value;};
  set('**Base main:**',BT+'02edf0a5993d435dc5e9379ca994f47c458b58e7'+BT);
  set('**Work branch / exact head:**',BT+x.headRef+BT+' / '+BT+x.headSha+BT);
  set('**Bootstrap creation ISO:**','2026-12-01T15:42:27.475Z');
  set('**Canonical comment ID:**','7316371268');
  set('- Originating Work-Chat-ID:',BT+'KAR253CHAT5E6A10B7D493'+BT);
  set('- Marker visibly issued in chat:','no');
  set('- Additional Work-Chat-IDs:',BT+'KAR253CHAT7E4B29D1A6C0'+BT+' (visibly issued for recovery)');
  x.comments=[{id:7316371268,created_at:'2026-12-01T15:42:29Z',user:{id:75809108},author_association:'OWNER',body:lines.join('\n')},
    {id:7341836091,created_at:'2026-12-02T10:01:14Z',updated_at:'2026-12-02T10:01:14Z',user:{id:75809108},author_association:'OWNER',body:"Owner-approved recovery record (recorded by the agent via the connected owner identity, not a separately typed GitHub comment).\n\nRepository: SaschaP1980/KleinanzeigenRenewer\nIssue: 253\nPR: 254\nAccepted Work SHA: b4d65539d40e47ec11db3eda0e2fe34b03a78a7b\nCanonical comment: 7316371268\nOriginal Work-Chat-ID: KAR253CHAT5E6A10B7D493\nOriginal marker visibly issued: no\nContinuation marker visibly issued in chat: KAR253CHAT7E4B29D1A6C0\nOwner authorization: explicit yes to the controlled recovery rule on 2026-12-02; prior merge/release authorization for 2.0.11.6 retained. No technical-gate waiver.\nGovernance review: KAR-257 must be integrated independently before use."}];
  return x;
}
assert.doesNotThrow(()=>validateContract(recoveryFixture()),'KAR-257 exact owner-approved recovery must pass without rewriting historical no');
const rejectRecovery=(name,mutate)=>{const x=recoveryFixture();mutate(x);assert.throws(()=>validateContract(x),Error,name);};
const alter=(x,from,to)=>{x.comments[0].body=x.comments[0].body.replace(from,to);};
rejectRecovery('no approval',x=>x.comments.pop());
rejectRecovery('wrong approval ID',x=>x.comments[1].id++);
rejectRecovery('duplicate approval',x=>x.comments.push({...x.comments[1]}));
rejectRecovery('wrong approver',x=>x.comments[1].user.id++);
rejectRecovery('non-owner',x=>x.comments[1].author_association='MEMBER');
rejectRecovery('edited approval',x=>x.comments[1].updated_at='2026-12-02T10:01:15Z');
rejectRecovery('altered approval body',x=>x.comments[1].body+='\nextra');
rejectRecovery('unapproved repo',x=>{x.repositoryFullName='Another/Repo';alter(x,'SaschaP1980/KleinanzeigenRenewer','Another/Repo');});
rejectRecovery('wrong PR number',x=>x.prNumber=255);
rejectRecovery('no actual PR number',x=>delete x.prNumber);
rejectRecovery('stale head even if comment synchronized',x=>{alter(x,x.headSha,'d'.repeat(40));x.headSha='d'.repeat(40);});
rejectRecovery('wrong canonical ID',x=>{x.comments[0].id++;alter(x,'**Canonical comment ID:** 7316371268','**Canonical comment ID:** 7316371269');});
rejectRecovery('wrong canonical creator',x=>x.comments[0].user.id++);
rejectRecovery('different canonical creation time',x=>x.comments[0].created_at='2026-12-02T10:01:14Z');
rejectRecovery('changed original base',x=>alter(x,'02edf0a5993d435dc5e9379ca994f47c458b58e7','a'.repeat(40)));
rejectRecovery('changed bootstrap timestamp',x=>alter(x,'2026-12-01T15:42:27.475Z','2026-12-02T10:01:14Z'));
rejectRecovery('changed origin ID',x=>alter(x,'KAR253CHAT5E6A10B7D493','KAR253CHATAAAAAAAAAAAA'));
rejectRecovery('historical no must not be rewritten yes',x=>alter(x,'- Marker visibly issued in chat: no','- Marker visibly issued in chat: yes'));
rejectRecovery('historical no must not become unverified',x=>alter(x,'- Marker visibly issued in chat: no','- Marker visibly issued in chat: unverified'));
rejectRecovery('missing continuation marker',x=>alter(x,'KAR253CHAT7E4B29D1A6C0','KAR253CHATAAAAAAAAAAAA'));
rejectRecovery('duplicate continuation marker',x=>alter(x,BT+'KAR253CHAT7E4B29D1A6C0'+BT,BT+'KAR253CHAT7E4B29D1A6C0'+BT+', '+BT+'KAR253CHAT7E4B29D1A6C0'+BT));
rejectRecovery('missing required heading',x=>alter(x,'### Failures, corrections and risks','### Failure notes'));
rejectRecovery('no exact issue reference',x=>x.prBody='Refs #257');
console.log('PASS KAR-257 exact recovery witness and 23 fail-closed cases');

console.log('PASS KAR-22 normative rolling scaffold and ' + rejected + ' strict fail-closed cases');
