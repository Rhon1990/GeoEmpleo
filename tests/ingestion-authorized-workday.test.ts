import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorkdayListing} from '../packages/ingestion/src/connectors/workday-official.ts';

test('Workday validates the RQ requisition identity used by BP',()=>{
 const page=parseWorkdayListing({total:1,jobPostings:[{title:'Engineer',bulletFields:['RQ118474'],externalPath:'/job/Madrid/Engineer_RQ118474',locationsText:'Madrid'}]});
 assert.equal(page.offers[0]?.id,'RQ118474');
});

import {fetchFerrovialOffers,fetchBpOffers} from '../packages/ingestion/src/connectors/authorized-workday.ts';
const checkedAt='2026-12-04T12:00:00Z';
const spain='bd34c524a6a04ae6915f5d96fa086199';
const countryFacets=(count:number|null=1,include=true)=>[{facetParameter:'locationMainGroup',values:[{facetParameter:'locationCountry',values:[{id:'foreign',descriptor:'France',count:3},...(include?[{id:spain,descriptor:'Spain',...(count===null?{}:{count})}]:[])]}]}];
const posting=(id='JR20263',location='Madrid')=>({title:'Engineer',externalPath:`/job/Madrid/Engineer_${id}`,locationsText:location,bulletFields:['Ferrovial Headquarters'],postedOn:'Posted 4 Days Ago',timeType:'Full time'});
const json=(value:unknown)=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
const cityResolver=(city:string)=>city==='Madrid'?{city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7038,40.4168] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.test/madrid',sourceUpdatedAt:null,note:'municipal'}}:null;

test('Ferrovial and BP implement their authorized Workday entry points',()=>{
 assert.equal(typeof fetchFerrovialOffers,'function');assert.equal(typeof fetchBpOffers,'function');
});
test('Ferrovial reads every Spanish page and uses requisition path rather than organization bullet',async()=>{
 const calls:number[]=[];
 const fake:typeof fetch=async(url,options)=>{
  assert.equal(String(url),'https://ferrovial.wd3.myworkdayjobs.com/wday/cxs/ferrovial/Ferrovial_Career_Site/jobs');
  const body=JSON.parse(String(options?.body));assert.deepEqual(body.appliedFacets,{locationCountry:[spain]});calls.push(body.offset);
  return json({total:21,facets:countryFacets(21),jobPostings:Array.from({length:body.offset?1:20},(_,i)=>posting(`JR${20263+body.offset+i}`))});
 };
 const jobs=await fetchFerrovialOffers(checkedAt,cityResolver,fake);
 assert.deepEqual(calls,[0,20]);assert.equal(jobs.length,21);assert.equal(new Set(jobs.map(x=>x.id)).size,21);
 assert.equal(jobs[0]?.sourceId,'ferrovial-oficial');assert.equal(jobs[0]?.employer,'Ferrovial');
 assert.match(jobs[0]?.sourceUrl??'',/^https:\/\/ferrovial\.wd3\.myworkdayjobs\.com\/es\/Ferrovial_Career_Site\/job\//);
 assert.equal(jobs[0]?.publishedAt,'2026-12-04');assert.equal(jobs[0]?.dateKind,'observed');
 assert.equal(jobs[0]?.location?.point[1],40.4168);assert.match(jobs[0]?.location?.note??'',/municipal/i);
 assert.match(jobs[0]?.paragraphs.join(' ')??'',/Full time/);assert.doesNotMatch(jobs[0]?.paragraphs.join(' ')??'',/Posted 4 Days Ago/);
});
test('ambiguous, remote and internal locations never acquire an invented municipal point',async()=>{
 const rows=[posting('JR20263','2 Locations'),posting('JR20264','Spain - Remote'),posting('JR20265','ESP - CONST - HQ RdL ILOM (Madrid)')];
 const jobs=await fetchFerrovialOffers(checkedAt,()=>{throw Error('must not resolve');},async()=>json({total:3,facets:countryFacets(3),jobPostings:rows}));
 assert.ok(jobs.every(x=>x.location===null));
});
test('BP accepts zero only after filtered and global country evidence agree',async()=>{
 const filters:unknown[]=[];
 const jobs=await fetchBpOffers(checkedAt,cityResolver,async(_url,options)=>{
  const body=JSON.parse(String(options?.body));filters.push(body.appliedFacets);
  return Object.keys(body.appliedFacets).length?json({total:0,facets:countryFacets(null),jobPostings:[]}):json({total:3,facets:countryFacets(0,false),jobPostings:[posting('RQ118474')]});
 });
 assert.deepEqual(jobs,[]);assert.deepEqual(filters,[{locationCountry:[spain]},{}]);
});
test('BP does not accept a missing or unknown Spain facet as verified zero',async()=>{
 await assert.rejects(()=>fetchBpOffers(checkedAt,cityResolver,async()=>json({total:0,facets:[],jobPostings:[]})),/España|país/);
 await assert.rejects(()=>fetchBpOffers(checkedAt,cityResolver,async(_url,options)=>{
  const body=JSON.parse(String(options?.body));return json(Object.keys(body.appliedFacets).length?{total:0,facets:countryFacets(null),jobPostings:[]}:{total:1,facets:countryFacets(1),jobPostings:[posting('RQ118474')]});
 }),/España|cambió/);
});
test('BP supports a real future Spanish requisition without descriptions or fabricated dates',async()=>{
 const jobs=await fetchBpOffers(checkedAt,cityResolver,async()=>json({total:1,facets:countryFacets(1),jobPostings:[posting('RQ118474','Spain - Madrid')]}));
 assert.equal(jobs[0]?.sourceId,'bp-oficial');assert.equal(jobs[0]?.location?.point[1],40.4168);
 assert.match(jobs[0]?.sourceUrl??'',/bpCareers\/job\/Madrid\/Engineer_RQ118474$/);
});
for(const [name,mutate] of [
 ['foreign country', (d:any)=>{d.facets=countryFacets(1,false);} ],
 ['foreign URL', (d:any)=>{d.jobPostings[0].externalPath='https://evil.test/job/Engineer_JR20263';}],
 ['wrong requisition', (d:any)=>{d.jobPostings[0].externalPath='/job/Madrid/Engineer_invalid';}],
 ['duplicated identity', (d:any)=>{d.total=2;d.facets=countryFacets(2);d.jobPostings.push({...d.jobPostings[0],externalPath:'/job/Madrid/Other_JR20263'});}],
 ['truncated page', (d:any)=>{d.total=21;d.facets=countryFacets(21);}],
] as const){
 test(`authorized snapshot rejects ${name}`,async()=>{
  const data={total:1,facets:countryFacets(1),jobPostings:[posting()]};mutate(data);
  await assert.rejects(()=>fetchFerrovialOffers(checkedAt,cityResolver,async()=>json(data)));
 });
}
test('a failed later page never returns a partial snapshot',async()=>{
 let requests=0;
 await assert.rejects(()=>fetchFerrovialOffers(checkedAt,cityResolver,async(_url,options)=>{
  requests++;const {offset}=JSON.parse(String(options?.body));
  return offset?new Response('',{status:503}):json({total:21,facets:countryFacets(21),jobPostings:Array.from({length:20},(_,i)=>posting(`JR${20263+i}`))});
 }),/HTTP 503/);
 assert.equal(requests,3);
});
test('HTTP 429 without Retry-After waits before one bounded retry and then fails',async()=>{
 let requests=0;
 await assert.rejects(()=>fetchBpOffers(checkedAt,cityResolver,async()=>{requests++;return new Response('',{status:429,headers:{'retry-after':'0'}});}),/HTTP 429/);
 assert.equal(requests,2);
});
test('Workday difiere un Retry-After mayor que su presupuesto sin repetir antes de tiempo',async()=>{
 let requests=0;
 await assert.rejects(()=>fetchBpOffers(checkedAt,cityResolver,async()=>{
  requests++;return new Response('',{status:429,headers:{'retry-after':'600'}});
 }),/HTTP 429/);
 assert.equal(requests,1);
});
test('Workday resumes one 429 response after Retry-After before continuing pagination',async()=>{
 let requests=0;const offsets:number[]=[];
 const jobs=await fetchFerrovialOffers(checkedAt,cityResolver,async(_url,options)=>{
  requests++;const {offset}=JSON.parse(String(options?.body));offsets.push(offset);
  if(offset===20&&requests===2)return new Response('',{status:429,headers:{'retry-after':'0'}});
  return json({total:21,facets:offset===0?countryFacets(21):[],jobPostings:Array.from({length:offset?1:20},(_,i)=>posting(`JR${20263+offset+i}`))});
 });
 assert.deepEqual(offsets,[0,20,20]);assert.equal(jobs.length,21);
});
test('country descriptors cannot masquerade as Spain through a prefix',async()=>{
 const facets=countryFacets(1);facets[0]!.values[0]!.values[1]!.descriptor='SpainUnknown';
 await assert.rejects(()=>fetchBpOffers(checkedAt,cityResolver,async()=>json({total:1,facets,jobPostings:[posting('RQ118474')]})),/España/);
});
test('continuation total=0 is accepted only with the exact remaining page',async()=>{
 const jobs=await fetchFerrovialOffers(checkedAt,cityResolver,async(_url,options)=>{
  const {offset}=JSON.parse(String(options?.body));
  return json({total:offset?0:21,facets:offset?[]:countryFacets(21),jobPostings:Array.from({length:offset?1:20},(_,i)=>posting(`JR${20263+offset+i}`))});
 });
 assert.equal(jobs.length,21);
});
test('the same requisition on different pages fails even if the public slug differs',async()=>{
 await assert.rejects(()=>fetchFerrovialOffers(checkedAt,cityResolver,async(_url,options)=>{
  const {offset}=JSON.parse(String(options?.body));
  return json({total:offset?0:21,facets:offset?[]:countryFacets(21),jobPostings:offset?[{...posting(),externalPath:'/job/Madrid/Renamed_JR20263'}]:Array.from({length:20},(_,i)=>posting(`JR${20263+i}`))});
 }),/duplicado/);
});
