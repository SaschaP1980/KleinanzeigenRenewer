from pathlib import Path
import json,re,subprocess
root=Path.cwd()
base='b44b6da1a336fa17c4e1507073c11abac3e54e64'
version='2.0.11.5'
paths=['manifest.json','src/background/background.js','src/background/services/remote-delete-replacement-service.js']
before=['5af81889dad53bc3ed5fad3a31bb3c4f50b6ee42','2ace777e1740cb1b61ace681756eebe1f733e7f2','4e6d619ebffbcbd42e776aea7d5397e2aa7d6fc9']
after=['27052083fb805f9affc12d5c9294267ace970f4e','b8c6fe72bf8946b7fe928d73264192b5ac6d60d6','2e3db05c233b246cabdaf35c7d86b918ff028ea1']
def git(*args):
    return subprocess.check_output(['git',*args],text=True).strip()
def read(p):return Path(p).read_text(encoding='utf-8')
def write(p,s):Path(p).write_text(s,encoding='utf-8')
def once(s,x,y):
    assert s.count(x)==1,('missing or ambiguous anchor',x[:150],s.count(x))
    return s.replace(x,y,1)
for p,b,a in zip(paths,before,after):
    assert git('rev-parse',base+':'+p)==b
    assert git('rev-parse','HEAD:'+p)==a
meta={'issue':250,'version':version,'directBasis':'2.0.11.4','sourceCommit':base,'archiveSha256':'c3a7efd2c6a0f5d8995c45bd755206afbd0a089c9fd5fd12fbc95b1e881be0c5','runtimeChanges':[{'path':p,'before':b,'after':a} for p,b,a in zip(paths,before,after)]}
literal=json.dumps(meta,separators=(',',':'))
p='package.json';s=read(p)
s=once(s,'"displayVersion": "2.0.11.4"','"displayVersion": "2.0.11.5"')
s=once(s,'node tests/kar250-r1-delete-dialog.cjs &&','node tests/kar250-r1-delete-dialog.cjs && node tests/kar250-r2-http-shadow.cjs &&')
write(p,s)
p='release/release-spec.json';s=json.loads(read(p))
assert s['version']==s['packageVersion']=='2.0.11.4'
s['version']=s['packageVersion']=version
s['kar250R2Hotfix']=meta
write(p,json.dumps(s,indent=2,ensure_ascii=False)+'\n')
p='CHANGELOG.md';s=read(p);s=once(s,'## v2.0.11.4 —', '## v2.0.11.5 — KAR-250 R2 comparative HTTP deletion observation (Work candidate)\n\n- After a fresh Fast source-delete dispatch or BFCache transport interruption and durable pending receipt, perform one bounded public anonymous GET for the exact old listing ID. Statically inspect Legacy literal configuration without executing page scripts; log status candidate, timing, freshness metadata and agreement with the retained independent verifier. The HTTP candidate never authorizes promotion; existing account-bound verifier and exact-ID/no-replay guards remain authoritative. No repeat GET during read-only recovery, no handover or Phase 1/3 change, no release or native acceptance claimed.\n- Detect HTTP 403/429 or known platform-restriction evidence and stop the current attempt without alternate navigation. Existing platform restriction activation retained for its known headline. No new permission, endpoint or remote mutation.\n\n## v2.0.11.4 —')
write(p,s)
p='scripts/build.sh';s=read(p);s=once(s,'  tests/kar250-delete-dialog.cjs\n','  tests/kar250-delete-dialog.cjs\n  tests/kar250-r2-http-shadow.cjs\n');write(p,s)

# Only carry forward exact explicitly reviewed 2.0.11.3 / .4 compatibility
# lists in the previously reviewed R1 successor files. Historical identities,
# scope pins, assertions and unreviewed future versions remain separate.
allowed=['scripts/kar-atomic-patch.py','scripts/verify_committed_chrome_zip.py','tests/current-patch-policy.cjs','tests/kar210-baseline-restore.py','tests/kar210-baseline-version-contract.cjs','tests/kar210-cp38-ingress-product-witness.cjs','tests/kar210-kar175-budget-schema-baseline.cjs','tests/kar210-kar199-baseline-phase4.cjs','tests/kar210-test-disposition-contract.cjs','tests/kar210-test-disposition.cjs','tests/kar232-successor-contract.cjs','tests/kar237-successor-contract.cjs','tests/kar250-successor-contract.cjs','tests/storage.cjs','tests/v1112-contract.cjs','tests/v1114-contract.cjs','tests/v1115-contract.cjs','tests/v1120-contract.cjs','tests/v1171-phase-retries.cjs','tests/v1173-profile-status-ux.cjs','tests/v1177-performance4-phase4.cjs','tests/v12221-modularization.cjs','tests/v12310-version-architecture.cjs','tests/v12315-version-architecture.cjs','tests/v12320c1-version-release.cjs','tests/v12322-version-release.cjs','tests/v1238-version-architecture.cjs','tests/v1239-version-architecture.cjs','tests/v1810-contract.cjs','tests/v1811-contract.cjs','tests/v1812-contract.cjs','tests/v1813-contract.cjs','tests/v185-contract.cjs','tests/v187-contract.cjs','tests/v188-contract.cjs']
pattern=re.compile(r"(?P<q>['\"])2\.0\.11\.3(?P=q)(?P<sep>,\s*)(?P=q)2\.0\.11\.4(?P=q)(?=\s*[\]\)])")
for p in allowed:
    s=read(p)
    new=pattern.sub(lambda m:m.group(0)+m.group('sep')+m.group('q')+version+m.group('q'),s)
    if new!=s:write(p,new)
p='tests/current-patch-policy.cjs';s=read(p)
s=once(s,'function isKAR250Version(version)', 'const KAR250_R2_HOTFIX=Object.freeze('+literal+');\nfunction isKAR250Version(version)')
s=once(s,"  if(version==='2.0.11.4') {", """  if(version==='2.0.11.5') {
    const before=expectedRestoredBlob('2.0.11.4',file,historicalBlob);
    const entry=KAR250_R2_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-250 R2 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(version==='2.0.11.4') {""")
s=once(s,"  if(actual==='2.0.11.4') assert.deepEqual(spec.kar250R1Hotfix,KAR250_R1_HOTFIX);","  if(actual==='2.0.11.5') assert.deepEqual(spec.kar250R2Hotfix,KAR250_R2_HOTFIX);\n  else assert.equal(spec.kar250R2Hotfix,undefined);\n  if(['2.0.11.4','2.0.11.5'].includes(actual)) assert.deepEqual(spec.kar250R1Hotfix,KAR250_R1_HOTFIX);")
s=once(s,'module.exports = { KAR250_R1_HOTFIX,','module.exports = { KAR250_R2_HOTFIX, KAR250_R1_HOTFIX,');write(p,s)

p='tests/kar210-baseline-restore.py';s=read(p)
s=once(s,"HAS_KAR250_R1_HOTFIX = VERSION == '2.0.11.4'","HAS_KAR250_R1_HOTFIX = VERSION in ('2.0.11.4', '2.0.11.5')\nKAR250_R2_HOTFIX = "+literal+"\nHAS_KAR250_R2_HOTFIX = VERSION == '2.0.11.5'\nKAR250_R2_CHANGES = {row['path']:row for row in KAR250_R2_HOTFIX['runtimeChanges']}")
s=once(s,'                self.assertTrue(path.is_file())','''                if HAS_KAR250_R2_HOTFIX and row['path'] in KAR250_R2_CHANGES:
                    entry = KAR250_R2_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                self.assertTrue(path.is_file())''')
s=once(s,'        if HAS_KAR250_R1_HOTFIX:\n','''        if HAS_KAR250_R2_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['kar250R2Hotfix'], KAR250_R2_HOTFIX)
        else:
            self.assertNotIn('kar250R2Hotfix', documents['release/release-spec.json'])
        if HAS_KAR250_R1_HOTFIX:
''')
write(p,s)
# Predecessor contracts previously rejected the now explicitly authorized .5.
for p,expected_count in [('tests/kar232-successor-contract.cjs',1),('tests/kar237-successor-contract.cjs',2)]:
    s=read(p)
    assert s.count("'2.0.11.5','2.0.12.0'")==expected_count
    write(p,s.replace("'2.0.11.5','2.0.12.0'","'2.0.11.6','2.0.12.0'"))
p='tests/kar250-successor-contract.cjs';s=read(p)
# .5 is the only newly accepted exact version; .6 remains rejected.
assert s.count("'2.0.11','2.0.11.5','2.0.12.0'")==2
s=s.replace("'2.0.11','2.0.11.5','2.0.12.0'","'2.0.11','2.0.11.6','2.0.12.0'")
# All earlier expectations are evaluated unchanged, then overlay the exact
# R2 pin only for affected runtime paths in the reviewed new version.
s=s.replace("const expected=active==='2.0.11.4'?","const r1=['2.0.11.4','2.0.11.5'].includes(active)?")
s,n=re.subn(r"(const r1=\['2\.0\.11\.4','2\.0\.11\.5'\]\.includes\(active\)\?[^;\n]+;)",lambda m:m.group(0)+"const expected=active==='2.0.11.5'?(policy.KAR250_R2_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??r1):r1;",s)
assert n==3,n
s=once(s,"if(active==='2.0.11.4'){","if(['2.0.11.4','2.0.11.5'].includes(active)){")
s=once(s,"assert.equal(policy.expectedRestoredBlob(active,row.path,original),row.after);assert.equal(blob(read(row.path)),row.after);","const expected=active==='2.0.11.5'?(policy.KAR250_R2_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??row.after):row.after;assert.equal(policy.expectedRestoredBlob('2.0.11.4',row.path,original),row.after);assert.equal(policy.expectedRestoredBlob(active,row.path,original),expected);assert.equal(blob(read(row.path)),expected);")
s=once(s,"console.log('PASS KAR-250 exact successor", """if(active==='2.0.11.5'){
 assert.deepEqual(policy.KAR250_R2_HOTFIX,"""+literal+""");
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.11.4.zip')).digest('hex'),policy.KAR250_R2_HOTFIX.archiveSha256);
 for(const row of policy.KAR250_R2_HOTFIX.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob('2.0.11.4',row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(active,row.path,original),row.after);assert.equal(blob(read(row.path)),row.after);}
 assert.ok(j('package.json').scripts.test.includes('node tests/kar250-r2-http-shadow.cjs'));
}
console.log('PASS KAR-250 exact successor""")
write(p,s)
# Retain the strict ordering check across the R2 try/catch observation wrapper.
p='tests/v1811-contract.cjs';s=read(p)
s=once(s,"const verify = phase4.indexOf(require('./current-patch-policy.cjs').isS06Version(manifest.version)?'const proof = await verifyRenewalSourceAbsenceFresh(session':'verification = await verifyRenewalSourceAbsenceFresh(session', persist);","const verify = phase4.indexOf(manifest.version==='2.0.11.5'?'proof = await verifyRenewalSourceAbsenceFresh(session':require('./current-patch-policy.cjs').isS06Version(manifest.version)?'const proof = await verifyRenewalSourceAbsenceFresh(session':'verification = await verifyRenewalSourceAbsenceFresh(session', persist);\n  if(manifest.version==='2.0.11.5') { const shadow=phase4.indexOf('shadowMeasurement = await observeFreshSourceDeletion(session',persist);assert.ok(shadow>persist&&verify>shadow,'shadow observation must follow persistence and precede authoritative proof');assert.match(phase4.slice(verify),/verification = proof;/); }")
write(p,s)
# Exact background composition delta: one injected private observation port.
p='tests/kar210-kar175-budget-schema-baseline.cjs';s=read(p)
s=once(s,"assert.deepEqual({chars,bytes,lines},","assert.deepEqual({chars,bytes,lines},version==='2.0.11.5'?{chars:191814,bytes:191942,lines:3205}:")
write(p,s)
for p in ['tests/v12310-version-architecture.cjs','tests/v1239-version-architecture.cjs']:
    s=read(p)
    s=once(s,"['2.0.11.2','2.0.11.3','2.0.11.4','2.0.11.5'].includes(manifest.version)?3203:","manifest.version==='2.0.11.5'?3204:['2.0.11.2','2.0.11.3','2.0.11.4'].includes(manifest.version)?3203:")
    write(p,s)
# Review the exact runtime paths before any package is produced. All previous
# runtime members, permissions and archived ZIPs are preserved.
assert sorted(git('diff','--name-only',base,'--','src','manifest.json').splitlines())==sorted(paths)
print('PASS R2 exact runtime scope and version contract preparation')
