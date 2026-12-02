#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { validateIssueTitle } = require('./kar-issue-title.cjs');
const BT = String.fromCharCode(96);
const MARKER = '<!-- KAR-ROLLING-COMMENT -->';
const HEADINGS = Object.freeze([
  '### Chat origin',
  '### Authorization and scope',
  '### Current implementation state',
  '### Validation and test-first evidence',
  '### Failures, corrections and risks',
  '### Evidence ledger',
  '### PR / merge / release state',
  '### Recovery checkpoint',
  '### Plan-conformance assessment'
]);

function requireCondition(ok, reason) {
  if (!ok) throw new Error(reason);
}

// KAR-257: one reviewed historical recovery, never a caller-provided allowlist.
// The Work PR workflow executes this validator from the exact reviewed base SHA.
// The saved approval is immutable evidence, not a free-text authorization rule.
const HISTORICAL_RECOVERY = Object.freeze({
  repository: 'SaschaP1980/KleinanzeigenRenewer',
  issue: 253,
  pr: 254,
  head: 'b4d65539d40e47ec11db3eda0e2fe34b03a78a7b',
  originalBase: '02edf0a5993d435dc5e9379ca994f47c458b58e7',
  canonicalId: 7316371268,
  canonicalCreated: '2026-12-01T15:42:29Z',
  bootstrap: '2026-12-01T15:42:27.475Z',
  original: 'KAR253CHAT5E6A10B7D493',
  continuation: 'KAR253CHAT7E4B29D1A6C0',
  ownerId: 75809108,
  approvalId: 7341836091,
  approvalTime: '2026-12-02T10:01:14Z',
  approvalBody: "Owner-approved recovery record (recorded by the agent via the connected owner identity, not a separately typed GitHub comment).\n\nRepository: SaschaP1980/KleinanzeigenRenewer\nIssue: 253\nPR: 254\nAccepted Work SHA: b4d65539d40e47ec11db3eda0e2fe34b03a78a7b\nCanonical comment: 7316371268\nOriginal Work-Chat-ID: KAR253CHAT5E6A10B7D493\nOriginal marker visibly issued: no\nContinuation marker visibly issued in chat: KAR253CHAT7E4B29D1A6C0\nOwner authorization: explicit yes to the controlled recovery rule on 2026-12-02; prior merge/release authorization for 2.0.11.6 retained. No technical-gate waiver.\nGovernance review: KAR-257 must be integrated independently before use."
});

function verifyHistoricalRecovery({ repositoryFullName, number, prNumber, headSha, canonical, comments, field }) {
  const pin = HISTORICAL_RECOVERY;
  const requireRecovery = (ok, detail) => requireCondition(ok, 'KAR-257 historical recovery denied: ' + detail);
  requireRecovery(repositoryFullName === pin.repository && number === pin.issue &&
    prNumber === pin.pr && headSha === pin.head, 'exact repository/Issue/PR/HEAD required');
  requireRecovery(canonical.id === pin.canonicalId && canonical.user?.id === pin.ownerId &&
    canonical.author_association === 'OWNER' && canonical.created_at === pin.canonicalCreated,
    'original canonical comment identity required');
  requireRecovery(field('**Base main:**') === BT + pin.originalBase + BT &&
    field('**Bootstrap creation ISO:**') === pin.bootstrap &&
    field('- Originating Work-Chat-ID:') === BT + pin.original + BT &&
    field('- Marker visibly issued in chat:') === 'no', 'original history must remain truthful');
  const continuation = field('- Additional Work-Chat-IDs:');
  requireRecovery(continuation.split(pin.continuation).length === 2 &&
    continuation.split(BT + pin.continuation + BT + ' (visibly issued for recovery)').length === 2,
    'one exact visible continuation marker required');
  const records = comments.filter(c => c?.id === pin.approvalId);
  requireRecovery(records.length === 1, 'unique saved owner authorization required');
  const record = records[0];
  requireRecovery(record.user?.id === pin.ownerId && record.author_association === 'OWNER' &&
    record.created_at === pin.approvalTime && record.updated_at === pin.approvalTime &&
    record.body === pin.approvalBody, 'authorization identity, time or body changed');
}

function validateContract({ issue, comments, headRef, headSha, prBody, repositoryFullName, prNumber }) {
  const number = Number(issue?.number);
  requireCondition(Number.isSafeInteger(number) && number > 0, 'invalid issue number');
  requireCondition(validateIssueTitle(issue).kind === 'issue', 'Work PR owner must be a GitHub Issue');
  requireCondition(issue?.state === 'open', 'KAR issue must be open');
  requireCondition(typeof repositoryFullName === 'string' &&
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repositoryFullName), 'invalid repository identity');
  requireCondition(headRef === 'work/KAR-' + number, 'PR head must be work/KAR-' + number);
  requireCondition(typeof headSha === 'string' && /^[a-f0-9]{40}$/.test(headSha), 'invalid PR HEAD SHA');
  // Refs #N keeps a multi-checkpoint Issue open; closing keywords belong to the final accepted PR.
  const issueReference = new RegExp('(?:Closes|Fixes|Resolves|Refs)\\s+#' + number + '(?!\\d)', 'i');
  requireCondition(issueReference.test(String(prBody || '')),
    'PR body must reference exact KAR issue #' + number + ' (Refs for intermediate, Closes/Fixes/Resolves for final)');

  requireCondition(Array.isArray(comments), 'issue comments must be supplied');
  const marked = comments.filter(c => typeof c?.body === 'string' && c.body.includes(MARKER));
  requireCondition(marked.length === 1, 'Issue requires exactly one canonical Rolling Comment');
  const canonical = marked[0];
  const body = canonical.body;
  requireCondition(body.split(MARKER).length === 2, 'canonical comment marker must appear exactly once');
  const lines = body.split(/\r?\n/);
  const headings = new Set(lines);
  requireCondition(headings.has('## KAR-' + number + ' — Rolling Development State'),
    'exact KAR issue heading required');

  function field(label) {
    const matches = lines.filter(line => line.startsWith(label));
    requireCondition(matches.length === 1, 'missing or duplicate canonical field: ' + label);
    const value = matches[0].slice(label.length).trim();
    requireCondition(value.length > 0, 'empty canonical field: ' + label);
    return value;
  }

  const issueUrl = 'https://github.com/' + repositoryFullName + '/issues/' + number;
  requireCondition(field('**Issue:**') === '[KAR-' + number + '](' + issueUrl + ')',
    'canonical Issue URL/identity mismatch');
  requireCondition(new RegExp('^' + BT + '[a-f0-9]{40}' + BT + '$').test(field('**Base main:**')),
    'base main must be an exact SHA');
  const requiredHead = BT + headRef + BT + ' / ' + BT + headSha + BT;
  requireCondition(field('**Work branch / exact head:**') === requiredHead,
    'Rolling Comment must contain exact PR HEAD and issue-bound Work branch');
  field('**Current phase:**');
  field('**Last safe checkpoint:**');
  field('**Next action:**');
  requireCondition(field('**Canonical comment ID:**') === String(canonical.id),
    'canonical comment ID must match saved GitHub comment');
  const originMarker = field('- Marker visibly issued in chat:');
  // Do not allow rewriting the known omitted historical origin to "yes".
  if (repositoryFullName === HISTORICAL_RECOVERY.repository && number === HISTORICAL_RECOVERY.issue) {
    verifyHistoricalRecovery({ repositoryFullName, number, prNumber, headSha, canonical, comments, field });
  } else {
    requireCondition(originMarker === 'yes',
      'Work-Chat-ID must be visibly issued before the Rolling Comment');
  }
  requireCondition(new RegExp('^' + BT + 'KAR' + number + 'CHAT[0-9A-F]{12}' + BT + '$')
    .test(field('- Originating Work-Chat-ID:')), 'invalid originating Work-Chat-ID');
  for (const heading of HEADINGS) {
    requireCondition(headings.has(heading), 'missing exact normative heading: ' + heading);
  }
  return { issueNumber: number, commentId: canonical.id, headSha, headings: HEADINGS.length };
}

function main() {
  const [issueFile, commentsFile] = process.argv.slice(2);
  if (!issueFile || !commentsFile) throw new Error('Usage: node scripts/kar-work-pr-contract.cjs <issue.json> <comments.json>');
  const issue = JSON.parse(fs.readFileSync(issueFile, 'utf8'));
  const pages = JSON.parse(fs.readFileSync(commentsFile, 'utf8'));
  const comments = Array.isArray(pages) ? pages.flat(1) : null;
  const result = validateContract({
    issue,
    comments,
    headRef: process.env.HEAD_REF,
    headSha: process.env.HEAD_SHA,
    prBody: process.env.PR_BODY,
    repositoryFullName: process.env.GITHUB_REPOSITORY,
    prNumber: Number(process.env.PR_NUMBER)
  });
  process.stdout.write('PASS KAR Work PR canonical Rolling Comment: #' + result.issueNumber +
    ', comment ' + result.commentId + ', head ' + result.headSha + '\n');
}

if (require.main === module) {
  try { main(); }
  catch (error) {
    console.error('KAR_WORK_PR_CONTRACT_FAILED: ' + error.message);
    process.exitCode = 1;
  }
}
module.exports = { validateContract };
