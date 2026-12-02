'use strict';

const assert = require('node:assert/strict');
const { validateIssueTitle } = require('../scripts/kar-issue-title.cjs');

const good = { number: 26, title: '[KAR-26] [Wave 02] Issue title validation', state: 'open', body: 'unchanged' };
assert.deepEqual(validateIssueTitle(good), { kind: 'issue', number: 26 });
assert.equal(good.title, '[KAR-26] [Wave 02] Issue title validation', 'validation must be read-only');

let failures = 0;
function rejects(label, issue) {
  assert.throws(() => validateIssueTitle(issue), Error, label + ' must fail closed');
  failures++;
}
rejects('missing prefix', { number: 26, title: 'Issue title validation' });
rejects('wrong number', { number: 26, title: '[KAR-25] Issue title validation' });
rejects('non-leading prefix', { number: 26, title: '[UI] [KAR-26] Issue title validation' });
rejects('duplicate same prefix', { number: 26, title: '[KAR-26] [KAR-26] Duplicate' });
rejects('duplicate other prefix', { number: 26, title: '[KAR-26] [KAR-999] Duplicate' });
rejects('empty title', { number: 26, title: '' });
rejects('prefix only', { number: 26, title: '[KAR-26]' });
rejects('blank suffix', { number: 26, title: '[KAR-26]   ' });
rejects('leading zero', { number: 26, title: '[KAR-026] Bad canonical number' });
rejects('missing issue number', { title: '[KAR-26] Missing issue identity' });
rejects('non-numeric issue number', { number: 'oops', title: '[KAR-26] Bad issue identity' });
rejects('newline injection', { number: 26, title: '[KAR-26] Valid\nFake title' });
rejects('leading whitespace', { number: 26, title: ' [KAR-26] Not at start' });
rejects('missing separator', { number: 26, title: '[KAR-26]No separator' });

// KAR-24 W9: one exact numbered title identity; historical unnumbered tags remain readable.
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
  const issue = { number: 22, title };
  const snapshot = JSON.stringify(issue);
  if (allowed) assert.deepEqual(validateIssueTitle(issue), { kind: 'issue', number: 22 }, label);
  else rejects(label, issue);
  assert.equal(JSON.stringify(issue), snapshot, 'title validation is read-only');
}
rejects('trailing newline', { number: 22, title: '[KAR-22] Invalid\n' });
assert.deepEqual(validateIssueTitle({ number: 23, title: '[EPIC-23] PR', pull_request: {} }),
  { kind: 'pull_request', checked: false });
console.log('PASS KAR-24 W9 ordinary/Epic title matrix: 15/' + 15 + ', trailing-newline rejection and PR exclusion');

const pr = { number: 38, title: 'docs: free-form PR title', pull_request: { url: 'https://api.github.com/repos/a/b/pulls/38' }, body: 'do not alter' };
const before = JSON.stringify(pr);
assert.deepEqual(validateIssueTitle(pr), { kind: 'pull_request', checked: false },
  'GitHub Pull Requests share issue numbers but must not be subject to Issue-title validation');
assert.equal(JSON.stringify(pr), before, 'PR metadata must remain unchanged');
assert.throws(() => validateIssueTitle(null), /invalid/i);

console.log('PASS KAR-26 issue-title validator: valid Issue, PR excluded, ' + failures + ' strict negative cases');
