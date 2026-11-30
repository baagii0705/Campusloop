import {canonicalSchool} from './schools-data.js';
import {response} from './sponsor-api-utils.js';

const start = Date.parse('2026-12-11T00:00:00+08:00');
const day = 86400000;
export async function claimBook(db, listing, owner, now = Date.now()) {
  const created = Date.parse(listing.$createdAt);
  const id = listing.$id;
  if (listing.user_id !== owner || canonicalSchool(listing.school) !== 'ШУТИС' ||
      listing.category !== 'Ном, сурах бичиг' || listing.status === 'sold' ||
      !(created <= now && now < created + day &&
        ((created >= start && created < start + day) || (created >= start-7*day && created < start-6*day)))) {
    return response({eligible:false});
  }
  const url = new URL('https://sgp.cloud.appwrite.io/v1/databases/public/collections/listings/documents');
  for (const query of [
    {method:'equal',attribute:'user_id',values:[owner]},
    {method:'equal',attribute:'category',values:[listing.category]},
    {method:'orderAsc',attribute:'$createdAt'}, {method:'limit',values:[1]}
  ]) url.searchParams.append('queries[]', JSON.stringify(query));
  const check = await fetch(url,{headers:{'X-Appwrite-Project':'6ae367b80007a4d31918'},signal:AbortSignal.timeout(8000)});
  if (!check.ok) throw Error('Cannot verify first book');
  const first = (await check.json()).documents?.[0]?.$id === id;
  const period = created < start ? 'baseline' : 'campaign';
  const publication = db.prepare(`INSERT OR IGNORE INTO book_publications
    (listing,owner,period,created,first_book) VALUES(?,?,?,?,?)`)
    .bind(id,owner,period,created,Number(first));
  if (!first || period === 'baseline') {
    await publication.run();
    return response({eligible:false});
  }
  const stamp = new Date(created).toISOString(), end = new Date(created + day).toISOString();
  await db.batch([publication, db.prepare(`INSERT OR IGNORE INTO book_grants(owner,listing) VALUES(?,?)`).bind(owner,id),
    db.prepare(`INSERT INTO vip_requests(listing_id,owner_id,title,status,requested_at,expires_at)
      SELECT ?,?,?,'active',?,? WHERE EXISTS (SELECT 1 FROM book_grants WHERE owner=? AND listing=?)
      ON CONFLICT(listing_id) DO NOTHING`).bind(id,owner,listing.title,stamp,end,owner,id)]);
  const existing = await db.prepare('SELECT status,expires_at FROM vip_requests WHERE listing_id=?').bind(id).first();
  return response({eligible:existing?.status==='active' && existing.expires_at===end});
}
