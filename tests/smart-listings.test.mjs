import test from 'node:test';
import assert from 'node:assert/strict';
import {listingSearchPlan,matchesListingPlan,listingRelevance,listingRisk} from '../schools-data.js';
import {listingQueries} from '../functions/api/public/[collection].js';
import {reviewListing,redact,onRequestPost} from '../functions/api/admin/listing-review.js';

test('Mongolian and English aliases with a budget',()=>{
  const plan=listingSearchPlan('laptop 500k доош');
  assert.equal(plan.maxPrice,500000);
  assert.ok(matchesListingPlan({title:'Зөөврийн компьютер Dell',price:450000},plan));
  assert.ok(!matchesListingPlan({title:'Notebook',price:600000},plan));
  assert.ok(!matchesListingPlan({title:'iPhone',price:200000},plan));
  assert.equal(listingSearchPlan('ном 1.5 сая хүртэл').maxPrice,1500000);
  assert.equal(listingSearchPlan('free book').maxPrice,0);
  assert.ok(matchesListingPlan({title:'Сурах бичиг',price:0},listingSearchPlan('nom үнэгүй')));
});
test('query filters are enforced by public backend, ranking prefers title',()=>{
  const query=listingQueries(new URLSearchParams({q:'laptop 500k доош'}),0,24);
  assert.ok(query.some(x=>x.attribute==='price'&&x.method==='lessThanEqual'&&x.values[0]===500000));
  assert.ok(query.some(x=>x.method==='or'&&x.values.some(v=>v.values[0]==='нөүтбүүк')));
  const plan=listingSearchPlan('phone');
  assert.ok(listingRelevance({title:'Утас'},plan)>listingRelevance({description:'Утас'},plan));
});
test('rule review identifies risk but ordinary listings are not automatically condemned',()=>{
  assert.ok(listingRisk({title:'Ном',description:'Урьдчилгаа данс руу шилжүүл'}).length);
  assert.deepEqual(listingRisk({title:'Математикийн ном',description:'Хичээлд хэрэглэж байсан'}),[]);
});
test('AI review is admin protected; no keys means transparent fallback',async()=>{
  const r=await onRequestPost({request:new Request('https://sol1o.me/api/admin/listing-review',{method:'POST',body:'{}'}),env:{}});
  assert.equal(r.status,403);
  assert.equal((await reviewListing({title:'Ном'})).source,'rules');
});
test('NVIDIA result is validated, identifiers redacted, failures fall back',async()=>{
  const row={title:'Ном',description:'mail me a@b.com 99112233 https://example.com'};
  const env={NVIDIA_API_KEY:'dummy',NVIDIA_MODEL:'test'};
  const review=await reviewListing(row,env,async(url,opts)=>{
    assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');
    assert.ok(!opts.body.includes('99112233')&&!opts.body.includes('a@b.com'));
    return Response.json({choices:[{message:{content:'["fraud"]'}}]});
  });
  assert.equal(review.source,'nvidia');
  assert.ok(review.reasons.includes('Залилангийн эрсдэл'));
  assert.equal((await reviewListing(row,env,async()=>Response.json({choices:[{message:{content:'not json'}}]}))).source,'rules');
  assert.equal(redact('https://example.com'),'[link]');
});
