// Local test: call the Netlify Function wrappers directly with simulated
// Netlify events, against REAL Douban upstream. No mock data.
// Usage: node test-netlify.js
'use strict';
const path = require('path');

function event(fnPath, query, rawPath) {
  // fnPath: the function file being invoked (e.g. 'hot').
  // rawPath: the original request path as the user/redirect saw it.
  const p = rawPath || ('/' + fnPath);
  const qs = query && Object.keys(query).length
    ? '?' + new URLSearchParams(query).toString() : '';
  return {
    httpMethod: 'GET',
    path: '/.netlify/functions/' + fnPath,
    rawUrl: 'https://example.netlify.app' + p + qs,
    queryStringParameters: query || {},
    multiValueQueryStringParameters: null,
    headers: {},
  };
}
// Event as Netlify delivers it after a 200 rewrite: event.path is the
// ORIGINAL request path, rawUrl is the original full URL.
function eventViaRewrite(originalPath, query) {
  const qs = query && Object.keys(query).length
    ? '?' + new URLSearchParams(query).toString() : '';
  return {
    httpMethod: 'GET',
    path: originalPath,
    rawUrl: 'https://example.netlify.app' + originalPath + qs,
    queryStringParameters: query || {},
    multiValueQueryStringParameters: null,
    headers: {},
  };
}

function j(body) { try { return JSON.parse(body); } catch { return null; } }

(async () => {
  const fn = (n) => require(path.join(__dirname, 'netlify', 'functions', n)).handler;
  const results = [];
  const check = async (name, handler, ev, fnCheck) => {
    let r;
    try { r = await handler(ev); } catch (e) { r = { statusCode: 'threw', body: String(e && e.stack || e) }; }
    const d = j(r.body);
    const line = fnCheck ? fnCheck(d, r) : '';
    console.log(`\n== ${name} ==\nstatus=${r.statusCode} ${line}`);
    if (d && d.list && d.list[0]) console.log('first:', JSON.stringify(d.list[0]).slice(0, 300));
    results.push({ name, ok: !!line && !/FAIL/.test(line) });
  };

  await check('/hot (default tv)', fn('hot'), event('hot', {}), (d) => {
    if (!d) return 'FAIL no json';
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} poster=${f && f.poster ? 'yes' : 'NO'} keys=${['list', 'items', 'subjects', 'data'].map((k) => (k in d ? k : '!' + k)).join(',')} ${n >= 10 && f && f.title && f.poster ? 'PASS' : 'FAIL'}`;
  });
  await check('/hot?category=国产剧', fn('hot'), event('hot', { category: '国产剧' }), (d) => {
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} type=${f ? f.type : '-'} ${n >= 10 ? 'PASS' : 'FAIL'}`;
  });
  await check('/hot?kind=movie', fn('hot'), event('hot', { kind: 'movie' }), (d) => {
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} type=${f ? f.type : '-'} ${n >= 10 ? 'PASS' : 'FAIL'}`;
  });
  await check('/hot/movie via rewrite path (no kind query)', fn('hot'), eventViaRewrite('/hot/movie', {}), (d) => {
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} type=${f ? f.type : '-'} ${n >= 10 && f && f.type === 'movie' ? 'PASS' : 'FAIL'}`;
  });
  await check('/detail?id=35235320', fn('detail'), event('detail', { id: '35235320' }), (d) => {
    return `title=${d && d.title} year=${d && d.year} rate=${d && d.rate} actors=${d && d.actors ? d.actors.length : 0} ${d && d.title ? 'PASS' : 'FAIL'}`;
  });
  await check('/subject/35235320 via path (no id query)', fn('subject'), eventViaRewrite('/subject/35235320', {}), (d) => {
    return `title=${d && d.title} year=${d && d.year} ${d && d.title ? 'PASS' : 'FAIL'}`;
  });
  await check('/search?q=功夫', fn('search'), event('search', { q: '功夫' }), (d) => {
    const n = (d.list || []).length;
    const titles = (d.list || []).map((x) => x.title).join(',');
    return `count=${n} titles=${titles.slice(0, 80)} ${n >= 1 && titles.includes('功夫') ? 'PASS' : 'FAIL'}`;
  });
  await check('/api/douban/movie/hot/华语 via path', fn('hot'), eventViaRewrite('/api/douban/movie/hot/华语', {}), (d) => {
    const n = (d.list || []).length;
    const f = d.list && d.list[0];
    return `count=${n} first_title=${f ? f.title : '-'} type=${f ? f.type : '-'} ${n >= 1 ? 'PASS' : 'FAIL'}`;
  });
  await check('/health (Koreplay test ping)', fn('health'), event('health', {}), (d, r) => {
    const it = d && d.items && d.items[0];
    const subjOk = it && it.subject && typeof it.subject === 'object' && it.subject.id && it.subject.title;
    const photosOk = it && Array.isArray(it.photos) && it.photos.every((p) => typeof p === 'string');
    const cc = r && r.headers ? (r.headers['Cache-Control'] || r.headers['cache-control'] || '') : '';
    return `ok=${d && d.ok} items=${d && d.items ? d.items.length : 0} first_id=${it ? it.id : '-'} nested_subject=${subjOk ? 'yes' : 'NO'} photos_string_array=${photosOk ? 'yes' : 'NO'} cache_control=${cc} ${d && d.ok === true && d.items && d.items.length >= 1 && subjOk && photosOk && cc === 'no-store' ? 'PASS' : 'FAIL'}`;
  });
  await check('//health (double slash)', fn('health'), eventViaRewrite('//health', {}), (d) => {
    const it = d && d.items && d.items[0];
    return `ok=${d && d.ok} items=${d && d.items ? d.items.length : 0} ${d && d.ok === true && it ? 'PASS' : 'FAIL'}`;
  });
  await check('/subject?id=35235320&type=tv (query style)', fn('subject'), event('subject', { id: '35235320', type: 'tv' }), (d) => {
    return `title=${d && d.title} year=${d && d.year} ${d && d.title ? 'PASS' : 'FAIL'}`;
  });
  await check('/ (index function)', fn('index'), event('index', {}), (d, r) => {
    return `ok=${d && d.ok} service=${d && d.service} version=${d && d.version} ${d && d.ok === true && d.service === 'douban-review' ? 'PASS' : 'FAIL'}`;
  });

  console.log('\n--- SUMMARY ---');
  for (const r of results) console.log((r.ok ? 'PASS' : 'CHECK') + '  ' + r.name);
})().catch((e) => { console.error(e); process.exit(1); });
