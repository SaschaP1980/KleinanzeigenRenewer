'use strict';
// Exact historical parser semantics: not a URL-policy change or remote authority.
const names=['singleInventorySourceFromUrl','detectPublishedAdFromKnownUrl','publishedAdCandidateFromUrl'];
function load(background,service,URL){
  if(!service){
    const bodies=names.map(name=>{
      const matches=[...background.matchAll(new RegExp('^function '+name+'\\(','gm'))];
      if(matches.length!==1)throw Error('Missing/duplicate '+name);
      const start=matches[0].index,end=background.indexOf('\n}',start);
      if(end<0)throw Error('Unterminated '+name);
      return background.slice(start,end+2);
    });
    return new Function('URL',bodies.join('\n')+'\nreturn {'+names.join(',')+'};')(URL);
  }
  for(const name of names)if(new RegExp('^function '+name+'\\(','m').test(background))throw Error('Duplicate '+name);
  if(!background.split('\n')[0].includes('"services/listing-url-evidence-service.js"'))throw Error('Missing importScripts');
  const binding=background.match(/^const ListingUrlEvidenceService = KRDeps\.require\('KRListingUrlEvidenceService'\);/m)?.[0];
  const compose=background.match(/^const \{ singleInventorySourceFromUrl, detectPublishedAdFromKnownUrl, publishedAdCandidateFromUrl \} = ListingUrlEvidenceService\.create\(\{ URL \}\);/m)?.[0];
  if(!binding||!compose)throw Error('Missing direct composition');
  const registry=new Map(),KRDeps={register(n,v){if(registry.has(n))throw Error('duplicate');registry.set(n,v);},require(n){if(!registry.has(n))throw Error('missing '+n);return registry.get(n);}};
  new Function('globalThis',service)({KRDeps});
  if(registry.size!==1||!registry.has('KRListingUrlEvidenceService'))throw Error('Wrong provider');
  return new Function('URL','KRDeps',binding+'\n'+compose+'\nreturn {'+names.join(',')+'};')(URL,KRDeps);
}
const pub='https://www.kleinanzeigen.de/s-anzeige/demo/456-12-34';
const edit='https://www.kleinanzeigen.de/p-anzeige-bearbeiten.html?adId=123';
const confirm='https://www.kleinanzeigen.de/p-anzeige-aufgeben-bestaetigung.html?addId=789&adId=999';
const item=(id,mode,publicUrl)=>({adId:id,mode,publicUrl});
const detected=(id,kind,publicUrl=null)=>({adId:id,publicUrl,candidateCount:1,kind,detectionSource:'tab-url'});
const candidate=(id,kind,publicUrl,url)=>({adId:id,kind,publicUrl,url});
const cases=[
 [pub,'123',item('456','public',pub),detected('456','public',pub),candidate('456','public',pub,pub)],
 [pub+'?tracking=1#x','123',item('456','public',pub),detected('456','public',pub),candidate('456','public',pub,pub+'?tracking=1#x')],
 [pub,'456',item('456','public',pub),null,null],
 [edit,'',item('123','edit',''),detected('123','edit'),candidate('123','edit','',edit)],
 [edit,'123',item('123','edit',''),null,null],
 [confirm,'',null,detected('789','confirmation'),candidate('789','confirmation','',confirm)],
 [confirm,'789',null,null,null],
 ['https://www.kleinanzeigen.de/p-anzeige-aufgeben-bestaetigung.html?adId=12','',null,detected('12','confirmation'),candidate('12','confirmation','','https://www.kleinanzeigen.de/p-anzeige-aufgeben-bestaetigung.html?adId=12')],
 ['https://www.kleinanzeigen.de/p-anzeige-bearbeiten.html?adId=abc','',null,null,null],
 ['https://evil.invalid/s-anzeige/demo/456-12-34','',null,null,null],
 ['https://kleinanzeigen.de.evil.invalid/s-anzeige/demo/456-12-34','',null,null,null],
 ['http://www.kleinanzeigen.de/s-anzeige/demo/456-12-34','',null,detected('456','public','http://www.kleinanzeigen.de/s-anzeige/demo/456-12-34'),null],
 ['https://sub.kleinanzeigen.de/s-anzeige/demo/456-12-34','',null,detected('456','public','https://sub.kleinanzeigen.de/s-anzeige/demo/456-12-34'),candidate('456','public','https://sub.kleinanzeigen.de/s-anzeige/demo/456-12-34','https://sub.kleinanzeigen.de/s-anzeige/demo/456-12-34')],
 ['not-url','',null,null,null],['','',null,null,null],[null,'',null,null,null],
 ['https://www.kleinanzeigen.de/s-anzeige/demo/456-12','',null,null,null]
];
function run(background,service,URL){
  let parses=0;
  function CountedURL(value){parses++;return new URL(value);}
  const owner=load(background,service,CountedURL);
  if(parses!==0)throw Error('Unexpected initialization parse');
  const results=[];
  for(const [url,source,...expected] of cases){
    for(let i=0;i<names.length;i++){
      const before=parses,actual=owner[names[i]](url,source);
      if(JSON.stringify(actual)!==JSON.stringify(expected[i]))throw Error(names[i]+' '+url+' '+source+': '+JSON.stringify(actual)+' != '+JSON.stringify(expected[i]));
      if(parses-before!==1)throw Error('Parser cost drift');
      results.push({name:names[i],url,source,actual,parses:parses-before});
    }
  }
  return results;
}
module.exports={run,load};
if(require.main===module){
  const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
  const read=p=>fs.readFileSync(path.join(root,p),'utf8'),file='src/background/services/listing-url-evidence-service.js';
  const results=run(read('src/background/background.js'),fs.existsSync(path.join(root,file))?read(file):null,URL);
  console.log('PASS KAR-232 URL evidence: '+results.length+' exact results and one URL parse per call');
}
