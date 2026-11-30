// Local test: call the Vercel handlers directly with mock req/res
// against REAL Douban upstream. No mock data.
'use strict';
const path = require('path');

function mockReq(url, query) {
  return { url, query: query || {} };
}
function call(handler, url, query) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200, headers: {}, body: '',
      setHeader(k, v) { this.headers[k] = v; },
      end(b) { this.body = b; resolve({ status: this.statusCode, body: b }); },
    };
    Promise.resolve(handler(mockReq(url, query), res)).catch((e) => resolve({ status: 'threw', body: String(e && e.stack || e) }));
  });
}
function j(body) { try { return JSON.parse(body); } catch { return null; } }

(async () => {
  const api = (n) => require(path.join(__dirname, 'api', n));
  const results = [];
  const check = async (name, handler, url, query, fn) => {
    const r = await call(handler, url, query);
    const d = j(r.body);
    const line = fn ? fn(d, r) : '';
    console.log(`\n== ${name} ==\nstatus=${r.status} ${line}`);
    if (d && d.list && d.list[0]) console.log('first:', JSON.stringify(d.list[0]).slice(0, 300));
    results.push({ name, ok: !!line && !/FAIL/.test(line) });
  };

  await check('/hot (default tv)', api('hot'), '/api/hot', {}, (d) => {
    if (!d) return 'FAIL no json';
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} poster=${f && f.poster ? 'yes' : 'NO'} rate=${f ? f.rate : '-'} keys=${['list','items','subjects','data'].map(k => k in d ? k : '!'+k).join(',')} ${n >= 10 && f && f.title && f.poster ? 'PASS' : 'FAIL'}`;
  });
  await check('/hot?category=国产剧', api('hot'), '/api/hot?category=国产剧', { category: '国产剧' }, (d) => {
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} type=${f ? f.type : '-'} ${n >= 10 ? 'PASS' : 'FAIL'}`;
  });
  await check('/hot?kind=movie', api('hot'), '/api/hot?kind=movie', { kind: 'movie' }, (d) => {
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} type=${f ? f.type : '-'} ${n >= 10 ? 'PASS' : 'FAIL'}`;
  });
  await check('/detail?id=35235320', api('detail'), '/api/detail?id=35235320', { id: '35235320' }, (d) => {
    return `title=${d && d.title} year=${d && d.year} rate=${d && d.rate} actors=${d && d.actors ? d.actors.length : 0} ${d && d.title ? 'PASS' : 'FAIL'}`;
  });
  await check('/interests?id=35235320', api('interests'), '/api/interests?id=35235320', { id: '35235320' }, (d) => {
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_comment=${f ? String(f.comment || '').slice(0, 40) : '-'} author=${f && f.author ? f.author.name : '-'} ${n >= 1 && f && f.comment ? 'PASS' : 'FAIL'}`;
  });
  await check('/reviews?id=35235320', api('reviews'), '/api/reviews?id=35235320', { id: '35235320' }, (d) => {
    const n = (d.list || []).length;
    return `count=${n} ${n >= 1 ? 'PASS' : 'FAIL'}`;
  });
  await check('/search?q=功夫', api('search'), '/api/search?q=功夫', { q: '功夫' }, (d) => {
    const n = (d.list || []).length;
    const titles = (d.list || []).map((x) => x.title).join(',');
    return `count=${n} titles=${titles.slice(0, 80)} ${n >= 1 && titles.includes('功夫') ? 'PASS' : 'FAIL'}`;
  });
  await check('/recommend?type=tv', api('recommend'), '/api/recommend?type=tv', { type: 'tv' }, (d) => {
    const n = (d.list || []).length;
    return `count=${n} ${n >= 1 ? 'PASS' : 'FAIL'}`;
  });
  await check('/categories?type=tv', api('categories'), '/api/categories?type=tv', { type: 'tv' }, (d) => {
    const n = (d.list || []).length;
    return `count=${n} names=${(d.list || []).map((x) => x.name).join(',')} ${n >= 3 ? 'PASS' : 'FAIL'}`;
  });
  await check('/top250', api('top250'), '/api/top250', {}, (d) => {
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} (empty is acceptable here, best-effort)`;
  });
  await check('/health (Koreplay test ping)', api('health'), '/api/health', {}, (d) => {
    const it = d && d.items && d.items[0];
    const subjOk = it && it.subject && typeof it.subject === 'object' && it.subject.id && it.subject.title;
    const photosOk = it && Array.isArray(it.photos) && it.photos.every((p) => typeof p === 'string');
    return `ok=${d && d.ok} items=${d && d.items ? d.items.length : 0} first_id=${it ? it.id : '-'} nested_subject=${subjOk ? 'yes' : 'NO'} photos_string_array=${photosOk ? 'yes' : 'NO'} ${d && d.ok === true && d.items && d.items.length >= 1 && subjOk && photosOk ? 'PASS' : 'FAIL'}`;
  });
  await check('/reviews?id=35235320&start=40 (empty page cap)', api('reviews'), '/api/reviews?id=35235320&start=40', { id: '35235320', start: '40' }, (d) => {
    const n = (d.list || []).length;
    return `count=${n} hasMore=${d && d.hasMore} total=${d && d.total} ${n === 0 && d && d.hasMore === false ? 'PASS' : 'FAIL'}`;
  });
  await check('/search?wd=功夫 (app param)', api('search'), '/api/search?wd=功夫', { wd: '功夫' }, (d) => {
    const n = (d.list || []).length;
    const titles = (d.list || []).map((x) => x.title).join(',');
    return `count=${n} matched=${d && d.matched ? d.matched.title : '-'} ${n >= 1 && titles.includes('功夫') ? 'PASS' : 'FAIL'}`;
  });
  await check('/ (index)', api('index'), '/', {}, (d, r) => `ok=${d && d.ok} service=${d && d.service} version=${d && d.version} ${d && d.ok === true && d.service === 'douban-review' ? 'PASS' : 'FAIL'}`);

  console.log('\n--- SUMMARY ---');
  for (const r of results) console.log((r.ok ? 'PASS' : 'CHECK') + '  ' + r.name);
})().catch((e) => { console.error(e); process.exit(1); });
