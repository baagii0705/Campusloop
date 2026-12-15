import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as SolioSchools from '../schools-data.js';
import { listingQueries } from '../functions/api/public/[collection].js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const feed = html.slice(html.indexOf('function listingFeedQuery()'), html.indexOf('function openListingLink()'));
const search = html.slice(html.indexOf('function renderSolioGlobalSearch()'), html.indexOf('const solioSearchResultsRoot='));

function market({ saved = false, mine = false, global = false, ids = [], rows = [] } = {}) {
  const elements = {};
  const el = id => elements[id] ??= { value: '', setAttribute() {} };
  const document = { getElementById: el, body: { classList: { contains: () => global } } };
  el('sort').value = 'new';
  el('solioListingFilter').value = 'all';
  const Query = new Proxy({}, { get: (_, method) => (...args) => ({ method, args }) });
  const sdk = [], requests = [];
  let offline = false;
  const db = { async listDocuments(database, name, queries) {
    if (offline) throw Error('offline');
    sdk.push(queries);
    let matches = rows;
    for (const {method, args: [field, value]} of queries) {
      if (method === 'equal') matches = matches.filter(x => Array.isArray(value) ? value.includes(x[field]) : x[field] === value);
    }
    const limit = queries.find(query => query.method === 'limit').args[0];
    matches = matches.slice(0, limit);
    return { documents: matches };
  } };
  const fetch = async url => {
    requests.push(url);
    return { ok: !offline, json: async () => ({ documents: rows.slice(0, 24), total: rows.length }) };
  };
  const context = {
    document, SolioSchools, Appwrite: {Query}, APPWRITE_CONFIG: {databaseId:'public'},
    appwriteDatabases: db, fetch, URLSearchParams, savedOnly: saved, onlyMine: mine,
    favorites: new Set(ids), session: { user: {id:'me'} }, school: SolioSchools.ALL_SCHOOLS,
    category: 'Бүх ангилал', isBookDay: () => false, extraListings: new Map(),
    normalizeAppwriteDocument: x => ({ ...x, id:x.$id }), render() {}, console: {error() {}},
    solioSearchRenderTimer: null, observeSolioImages() {}, solioCampusMark: () => '', escapeHTML: String
  };
  const start = new Function(...Object.keys(context), `
    let listingPage=0, moreListings=true, loadingListings=false, listings=[];
    let activeFeedKey='', requestedFeedKey='', feedError=false, feedSequence=0;
    ${feed}
    ${search}
    return { load: loadListings, current: () => listings.map(x => x.id), error: () => feedError };
  `);
  return { ...start(...Object.values(context)), el, sdk, requests, offline: value => offline = value };
}

const rows = Array.from({ length: 53 }, (_, i) => ({ $id: 'ad'+i, user_id: i === 51 ? 'me' : 'someone' }));

test('saved listings include older IDs, skip missing records and use bounded batches', async () => {
  const m = market({saved:true, ids:[...rows.map(x => x.$id), 'gone'], rows});
  await m.load();
  assert.equal(m.error(), false);
  assert.equal(m.current().length, 53);
  assert.equal(m.current()[51], 'ad51');
  assert.equal(m.requests.length, 0);
  assert.equal(m.sdk.length, 2);
  assert.equal(m.el('loadMoreListings').hidden, true);
  const empty = market({saved:true, rows});
  await empty.load();
  assert.equal(empty.sdk.length + empty.requests.length, 0);
});

test('my listings query the owner before pagination and do not use the public cache', async () => {
  const m = market({mine:true, rows});
  await m.load();
  assert.deepEqual(m.current(), ['ad51']);
  assert.equal(m.requests.length, 0);
});

test('price sort and availability reach the server and SDK on every page', async () => {
  for (const sort of ['low', 'high']) {
    const m = market({rows});
    m.el('sort').value = sort;
    m.el('solioListingFilter').value = 'available';
    await m.load();
    await m.load(false);
    assert.equal(m.requests.length, 2);
    for (const [i, url] of m.requests.entries()) {
      const params = new URLSearchParams(url.split('?')[1]);
      assert.equal(params.get('offset'), String(i * 24));
      const q = listingQueries(params, i * 24, 24);
      assert.equal(q.find(x => x.attribute === 'price').method, sort === 'low' ? 'orderAsc' : 'orderDesc');
      const status = q.find(x => x.method === 'or');
      assert.ok(status.values.every(x => x.attribute === 'status'));
      assert.ok(status.values.some(x => x.method === 'isNull'));
    }
    const own = market({mine:true});
    own.el('sort').value = sort;
    own.el('solioListingFilter').value = 'available';
    await own.load();
    assert.ok(own.sdk[0].some(x => x.method === (sort === 'low' ? 'orderAsc' : 'orderDesc') && x.args[0] === 'price'));
    assert.ok(own.sdk[0].some(x => x.method === 'or'));
  }
});

test('failed global search offers retry, then distinguishes an empty result', async () => {
  const m = market({global:true, saved:true, mine:true});
  m.el('solioGlobalSearch').value = 'ном';
  m.offline(true);
  await m.load();
  assert.match(m.el('solioSearchListings').innerHTML, /Дахин оролдох/);
  assert.equal(m.el('solioSearchMore').hidden, true);
  m.offline(false);
  await m.load();
  assert.match(m.el('solioSearchListings').innerHTML, /Тохирох зар олдсонгүй/);
  assert.equal(m.el('solioSearchMore').hidden, true);
  assert.equal(m.requests.length, 2);
});
