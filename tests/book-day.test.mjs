import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {claimBook} from '../book-day-server.js';
import {listingQueries} from '../functions/api/public/[collection].js';

test('campaign grants only the first book once, for exactly 24 hours from publication',async t=>{
 const sqlite=new DatabaseSync(':memory:');
 for(const file of ['003-vip.sql','007-book-metrics.sql'])sqlite.exec(readFileSync('migrations/'+file,'utf8'));
 const db={prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...params){return {run:()=>stmt.run(...params),first:()=>stmt.get(...params)}}}},batch:async stmts=>stmts.map(s=>s.run())};
 let first='book1';
 t.mock.method(globalThis,'fetch',async()=>Response.json({documents:[{$id:first}]}));
 const row={$id:first,user_id:'seller',category:'Ном, сурах бичиг',school:'ШУТИС',title:'Ном',$createdAt:'2026-12-10T16:01:00Z'};
 const now=Date.parse(row.$createdAt);
 const claim=async(item,when)=> (await claimBook(db,item,'seller',when)).json();
 assert.equal((await claim({...row,school:'МУИС'},now)).eligible,false);
 assert.equal((await claim(row,now)).eligible,true);
 assert.equal((await claim(row,now+3000)).eligible,true);
 assert.equal(sqlite.prepare('SELECT expires_at FROM vip_requests').get().expires_at,new Date(now+86400000).toISOString());
 first='book2';
 assert.equal((await claim({...row,$id:first},now)).eligible,false);
 assert.equal((await claim(row,now+86400000)).eligible,false);
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM book_grants').get().n,1);
 const baseline={...row,$id:'baseline',$createdAt:'2026-12-03T16:10:00Z'};
 first=baseline.$id;
 assert.equal((await claim(baseline,Date.parse(baseline.$createdAt))).eligible,false);
 assert.equal(sqlite.prepare("SELECT first_book FROM book_publications WHERE period='baseline'").get().first_book,1);
});

test('collection applies the Ulaanbaatar date window to Appwrite pagination and VIP results',()=>{
 for(const ids of [undefined,['promoted']]){
  const query=listingQueries(new URLSearchParams('book_day=1&school=ШУТИС&category=Ном'),24,24,ids);
  assert.deepEqual(query.filter(q=>q.attribute==='$createdAt').map(q=>q.values[0]),['2026-12-10T16:00:00.000Z','2026-12-11T16:00:00.000Z']);
 }
});
