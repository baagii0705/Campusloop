import {binding, originOK, readJSON, requireAdmin, response, verifiedUser} from '../../sponsor-api-utils.js';

const start = Date.parse('2026-12-11T00:00:00+08:00');
const day = 86400000;

export async function onRequestPost(context) {
  if (!originOK(context.request)) return response({},403);
  const now = Date.now();
  if (now < start-7*day || now >= start+8*day) return response({},410);
  try {
    const {id,kind,visitor,pickup,created,offerId} = await readJSON(context.request);
    if (!/^[\w-]{1,70}$/.test(id) || !/^[a-f\d-]{36}$/i.test(visitor) ||
        !['offer','view'].includes(kind) || typeof pickup!=='boolean' ||
        !Number.isFinite(Date.parse(created))) return response({},400);
    if (kind==='offer') {
      const user=await verifiedUser(context.request);
      if (!user || typeof offerId!=='string' || !/^[\w-]{1,70}$/.test(offerId)) return response({},403);
      const offer=await fetch('https://sgp.cloud.appwrite.io/v1/databases/public/collections/listing_offers/documents/'+encodeURIComponent(offerId),{
        headers:{'X-Appwrite-Project':'6ae367b80007a4d31918','X-Appwrite-JWT':context.request.headers.get('Authorization').slice(7)},
        signal:AbortSignal.timeout(8000)
      });
      if (!offer.ok) return response({},403);
      const saved=await offer.json();
      if(saved.listing_id!==id||saved.buyer_id!==user.id)return response({},403);
    }
    await binding(context).prepare(`INSERT OR IGNORE INTO book_metrics
      (listing,visitor,kind,pickup,created,observed,offer_id,period) VALUES(?,?,?,?,?,?,?,?)`)
      .bind(id,visitor,kind,Number(pickup),Date.parse(created),now,kind==='offer'?offerId:null,now<start?'baseline':'campaign').run();
    return response({ok:true});
  } catch {return response({},503)}
}

export async function onRequestGet(context) {
  if (!await requireAdmin(context.request)) return response({},403);
  const data=await binding(context).prepare(`SELECT pickup,
    count(CASE WHEN kind='view' THEN 1 END) AS listing_sessions,
    count(CASE WHEN kind='offer' THEN 1 END) AS offer_sessions,
    count(DISTINCT CASE WHEN kind='offer' AND observed-created BETWEEN 0 AND 86400000
      THEN listing END) AS listings_with_offer_in_24h
    FROM book_metrics WHERE observed>=? AND observed<? GROUP BY pickup`).bind(start,start+7*day).all();
  const cohorts=await binding(context).prepare(`SELECT p.period,COUNT(*) AS listings,
    COUNT(DISTINCT CASE WHEN p.first_book=1 THEN p.owner END) AS first_sellers,
    SUM(EXISTS(SELECT 1 FROM book_metrics m WHERE m.listing=p.listing AND m.kind='offer'
      AND m.observed BETWEEN p.created AND p.created+86400000)) AS contacted
    FROM book_publications p GROUP BY p.period`).all();
  return response({items:data.results,cohorts:cohorts.results});
}
