'use strict';
// KAR-222 cost contracts retained and re-bound to KAR-250's strict shared readiness.
// The historical empty-roster timeout is characterized separately; it is not absence proof.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {createFixture}=require('./kar250-roster-readiness.cjs');
function fixture(pages,opts={}){
 return createFixture(p=>fs.readFileSync(p,'utf8'),URL,{pages,online:pages.flat().length,...opts});
}
test('Fast presence on a complete nonempty first page parses the roster exactly once',async()=>{
 const h=fixture([['300','200','100']]);const result=await h.drive(h.ops.findOwnAdById('200'));
 assert.equal(result.found,true);assert.equal(result.adId,'200');assert.equal(result.pagesScanned,1);assert.equal(h.scans(),1);assert.equal(h.clicks(),0);
});
test('independent source absence exhausts complete pages with one parse per immediately ready page',async()=>{
 const h=fixture([['300','200'],['400']]);const result=await h.drive(h.ops.verifyOwnAdAbsentById('100'));
 assert.equal(result.verified,true);assert.equal(result.adId,'100');assert.equal(result.pagesScanned,2);assert.equal(h.clicks(),1);assert.equal(h.scans(),2);
});
test('target on the second page retains exact identity and page transition proof',async()=>{
 const h=fixture([['100'],['200','300']]);const result=await h.drive(h.ops.findOwnAdById('200'));
 assert.equal(result.found,true);assert.equal(result.adId,'200');assert.equal(result.page,2);assert.equal(h.clicks(),1);assert.equal(h.scans(),2);
});
test('repeated page still fails rather than declaring source absent',async()=>{
 const h=fixture([['100'],['200']],{repeat:true});await assert.rejects(h.drive(h.ops.verifyOwnAdAbsentById('999')),e=>e.reasonCode==='page-transition-pending');assert.equal(h.clicks(),1);
});
test('empty roster requires explicit stable zero; unknown count never proves absence',async()=>{
 const h=fixture([[]]);const result=await h.drive(h.ops.verifyOwnAdAbsentById('999'));assert.equal(result.verified,true);assert.equal(result.adId,'999');assert.equal(h.elapsed(),1200);
 const unknown=fixture([[]],{online:null});await assert.rejects(unknown.drive(unknown.ops.verifyOwnAdAbsentById('999')),e=>e.reasonCode==='online-count-pending');
});
test('normal standalone fingerprint continues to read the live DOM and sorts exact IDs',()=>{
 const h=fixture([['300','100','200']]);assert.equal(h.roster.pageFingerprint(),'100,200,300');assert.equal(h.scans(),1);
});
