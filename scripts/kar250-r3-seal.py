from pathlib import Path
import json,re,subprocess
root=Path.cwd()
base='9f79c5136aa18f5267ff4dd555362f4ff8ce3f23'
version='2.0.11.6'
paths=['manifest.json','src/background/background.js','src/background/services/remote-delete-replacement-service.js']
before=['27052083fb805f9affc12d5c9294267ace970f4e','b8c6fe72bf8946b7fe928d73264192b5ac6d60d6','2e3db05c233b246cabdaf35c7d86b918ff028ea1']
after=['8fe0396e223fae2aca08d76c0eff367e88549400','f9bfb3659dfa3c850fd22ab1bb9470f184cb71be','3b255134333ecc9e60fbc3f3ab712e8779d1f614']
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
meta={'issue':250,'version':version,'directBasis':'2.0.11.5','sourceCommit':base,'archiveSha256':'68585791e1c70fafc0613539a3242a3d4a3f9d5da8cbb37cc010663fd97df764','runtimeChanges':[{'path':p,'before':b,'after':a} for p,b,a in zip(paths,before,after)]}
literal=json.dumps(meta,separators=(',',':'))
p='package.json';s=read(p)
s=once(s,'"displayVersion": "2.0.11.5"','"displayVersion": "2.0.11.6"')
s=once(s,'node tests/kar250-r2-http-shadow.cjs &&','node tests/kar250-r2-http-shadow.cjs && node tests/kar250-r3-http-primary.cjs &&')
write(p,s)
p='release/release-spec.json';s=json.loads(read(p))
assert s['version']==s['packageVersion']=='2.0.11.5'
s['version']=s['packageVersion']=version
s['kar250R3Hotfix']=meta
write(p,json.dumps(s,indent=2,ensure_ascii=False)+'\n')
p='CHANGELOG.md';s=read(p);s=once(s,'## v2.0.11.5 —','## v2.0.11.6 — KAR-250 R3 primary public HTTP deletion proof (Work candidate)\n\n- Fresh Fast deletion attempts with a durable verified candidate and possible final dispatch can use one qualified anonymous exact-ID HTTP GET as primary independent deletion evidence. Require literal positive deleted-only Legacy configuration, exact canonical/detail/config/og identity, complete document, nearby Date and no positive or malformed Age, and current persisted operation/profile/attempt/candidate binding. A successful primary proof creates no independent verification worker; no roster absence is claimed. The in-process receipt is rechecked before promotion and source/candidate identity/reset are checked inside the atomic transaction. No authorization from cached/persisted-only HTTP evidence.\n- Unsupported/unknown or freshness-unconfirmed responses retain the existing independent verifier; explicit identity/status conflicts and platform blocks stop. Safe mode, recovery, and already-absent cases retain existing proof. No destructive replay, new permissions or endpoint, worker handover or Phase 1/3 change. Native R3 acceptance and formal PR approval remain pending.\n\n## v2.0.11.5 —')
write(p,s)
p='scripts/build.sh';s=read(p);s=once(s,'  tests/kar250-r2-http-shadow.cjs\n','  tests/kar250-r2-http-shadow.cjs\n  tests/kar250-r3-http-primary.cjs\n');write(p,s)

# Exact reviewed successor lists only. Keep earlier historical identities
# and immutable scope pins; never admit arbitrary future patch versions.
allowed=['scripts/kar-atomic-patch.py','scripts/verify_committed_chrome_zip.py','tests/current-patch-policy.cjs','tests/kar210-baseline-restore.py','tests/kar210-baseline-version-contract.cjs','tests/kar210-cp38-ingress-product-witness.cjs','tests/kar210-kar175-budget-schema-baseline.cjs','tests/kar210-kar199-baseline-phase4.cjs','tests/kar210-test-disposition-contract.cjs','tests/kar210-test-disposition.cjs','tests/kar232-successor-contract.cjs','tests/kar237-successor-contract.cjs','tests/kar250-successor-contract.cjs','tests/storage.cjs','tests/v1112-contract.cjs','tests/v1114-contract.cjs','tests/v1115-contract.cjs','tests/v1120-contract.cjs','tests/v1171-phase-retries.cjs','tests/v1173-profile-status-ux.cjs','tests/v1177-performance4-phase4.cjs','tests/v12221-modularization.cjs','tests/v12310-version-architecture.cjs','tests/v12315-version-architecture.cjs','tests/v12320c1-version-release.cjs','tests/v12322-version-release.cjs','tests/v1238-version-architecture.cjs','tests/v1239-version-architecture.cjs','tests/v1810-contract.cjs','tests/v1811-contract.cjs','tests/v1812-contract.cjs','tests/v1813-contract.cjs','tests/v185-contract.cjs','tests/v187-contract.cjs','tests/v188-contract.cjs']
pattern=re.compile(r"(?P<q>['\"])2\.0\.11\.4(?P=q)(?P<sep>,\s*)(?P=q)2\.0\.11\.5(?P=q)(?=\s*[\]\)])")
for p in allowed:
    s=read(p)
    new=pattern.sub(lambda m:m.group(0)+m.group('sep')+m.group('q')+version+m.group('q'),s)
    if new!=s:write(p,new)
for p,expected_count in [('tests/kar232-successor-contract.cjs',1),('tests/kar237-successor-contract.cjs',2),('tests/kar250-successor-contract.cjs',2)]:
    s=read(p)
    assert s.count("'2.0.11.6','2.0.12.0'")==expected_count
    write(p,s.replace("'2.0.11.6','2.0.12.0'","'2.0.11.7','2.0.12.0'"))
p='tests/current-patch-policy.cjs';s=read(p)
s=once(s,'function isKAR250Version(version)', 'const KAR250_R3_HOTFIX=Object.freeze('+literal+');\nfunction isKAR250Version(version)')
s=once(s,"  if(version==='2.0.11.5') {", """  if(version==='2.0.11.6') {
    const before=expectedRestoredBlob('2.0.11.5',file,historicalBlob);
    const entry=KAR250_R3_HOTFIX.runtimeChanges.find(row=>row.path===file);
    if(!entry)return before;
    assert.equal(entry.before,before,'KAR-250 R3 exact predecessor blob changed: '+file);
    return entry.after;
  }
  if(version==='2.0.11.5') {""")
s=once(s,"  if(actual==='2.0.11.5') assert.deepEqual(spec.kar250R2Hotfix,KAR250_R2_HOTFIX);","  if(actual==='2.0.11.6') assert.deepEqual(spec.kar250R3Hotfix,KAR250_R3_HOTFIX);\n  else assert.equal(spec.kar250R3Hotfix,undefined);\n  if(['2.0.11.5','2.0.11.6'].includes(actual)) assert.deepEqual(spec.kar250R2Hotfix,KAR250_R2_HOTFIX);")
s=once(s,'module.exports = { KAR250_R2_HOTFIX,','module.exports = { KAR250_R3_HOTFIX, KAR250_R2_HOTFIX,');write(p,s)
p='tests/kar210-baseline-restore.py';s=read(p)
s=once(s,"HAS_KAR250_R2_HOTFIX = VERSION == '2.0.11.5'","HAS_KAR250_R2_HOTFIX = VERSION in ('2.0.11.5', '2.0.11.6')\nKAR250_R3_HOTFIX = "+literal+"\nHAS_KAR250_R3_HOTFIX = VERSION == '2.0.11.6'\nKAR250_R3_CHANGES = {row['path']:row for row in KAR250_R3_HOTFIX['runtimeChanges']}")
s=once(s,'                self.assertTrue(path.is_file())','''                if HAS_KAR250_R3_HOTFIX and row['path'] in KAR250_R3_CHANGES:
                    entry = KAR250_R3_CHANGES[row['path']]
                    self.assertEqual(entry['before'], expected)
                    expected = entry['after']
                self.assertTrue(path.is_file())''')
s=once(s,'        if HAS_KAR250_R2_HOTFIX:\n','''        if HAS_KAR250_R3_HOTFIX:
            self.assertEqual(documents['release/release-spec.json']['kar250R3Hotfix'], KAR250_R3_HOTFIX)
        else:
            self.assertNotIn('kar250R3Hotfix', documents['release/release-spec.json'])
        if HAS_KAR250_R2_HOTFIX:
''')
write(p,s)
p='tests/kar250-successor-contract.cjs';s=read(p)
# All exact predecessor assertions remain; overlay the new pinned successor only.
s,n=re.subn(r"const expected=active==='2\.0\.11\.5'\?([^;\n]+);",lambda m:"const r2=['2.0.11.5','2.0.11.6'].includes(active)?"+m.group(1)+";const expected=active==='2.0.11.6'?(policy.KAR250_R3_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??r2):r2;",s)
assert n==4,n
s=once(s,"if(active==='2.0.11.5'){","if(['2.0.11.5','2.0.11.6'].includes(active)){")
s=once(s,"assert.equal(policy.expectedRestoredBlob(active,row.path,original),row.after);assert.equal(blob(read(row.path)),row.after);","const expected=active==='2.0.11.6'?(policy.KAR250_R3_HOTFIX.runtimeChanges.find(x=>x.path===row.path)?.after??row.after):row.after;assert.equal(policy.expectedRestoredBlob('2.0.11.5',row.path,original),row.after);assert.equal(policy.expectedRestoredBlob(active,row.path,original),expected);assert.equal(blob(read(row.path)),expected);")
s=once(s,"console.log('PASS KAR-250 exact successor", """if(active==='2.0.11.6'){
 assert.deepEqual(policy.KAR250_R3_HOTFIX,"""+literal+""");
 assert.equal(crypto.createHash('sha256').update(read('release/kleinanzeigen-renewal-chrome-v2.0.11.5.zip')).digest('hex'),policy.KAR250_R3_HOTFIX.archiveSha256);
 for(const row of policy.KAR250_R3_HOTFIX.runtimeChanges){const original=target.expected.find(x=>x.path===row.path)?.sha;assert.equal(policy.expectedRestoredBlob('2.0.11.5',row.path,original),row.before);assert.equal(policy.expectedRestoredBlob(active,row.path,original),row.after);assert.equal(blob(read(row.path)),row.after);}
 assert.ok(j('package.json').scripts.test.includes('node tests/kar250-r3-http-primary.cjs'));
}
console.log('PASS KAR-250 exact successor""")
write(p,s)
# Preserve source ordering proof through the explicitly new primary/fallback
# branch. Do not remove the historical no-promotion-without-proof checks.
p='tests/v1811-contract.cjs';s=read(p)
assert s.count("manifest.version==='2.0.11.5'")==2
s=s.replace("manifest.version==='2.0.11.5'","['2.0.11.5','2.0.11.6'].includes(manifest.version)")
s=once(s,"  const reject = phase4.indexOf('if (!verification?.verified)', verify);","  if(manifest.version==='2.0.11.6'){const qualify=phase4.indexOf('let proof = await qualifyPrimaryHttpProof(session',persist);const fallback=phase4.indexOf('if (!proof)',qualify);assert.ok(qualify>persist&&fallback>qualify&&verify>fallback);assert.match(phase4.slice(qualify),/assertPrimaryHttpBinding\\(session,primaryReceipt,'source-delete-verified'\\)/);}\n  const reject = phase4.indexOf('if (!verification?.verified)', verify);")
write(p,s)
p='tests/kar210-kar175-budget-schema-baseline.cjs';s=read(p)
s=once(s,"assert.deepEqual({chars,bytes,lines},","assert.deepEqual({chars,bytes,lines},version==='2.0.11.6'?{chars:191839,bytes:191967,lines:3205}:")
write(p,s)
for p in ['tests/v12310-version-architecture.cjs','tests/v1239-version-architecture.cjs']:
    s=read(p)
    s=once(s,"manifest.version==='2.0.11.5'?3204:","['2.0.11.5','2.0.11.6'].includes(manifest.version)?3204:")
    write(p,s)
assert sorted(git('diff','--name-only',base,'--','src','manifest.json').splitlines())==sorted(paths)
print('PASS R3 exact runtime scope and version contract preparation')
