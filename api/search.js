// GET /search?q=功夫 — keyword search.
// Strategy: 1) movie.douban.com subject_suggest (best for titles),
// 2) search_subjects with tag=q, 3) rexxar search (mixed contents,
// only keep targets that look like a subject).
'use strict';
const lib = require('./_lib');
const { fetchJson, parseQuery, clampLimit, toInt, normalizeList, normalizeItem, listResponse, sendJson, REF_REXXAR, REF_WEB } = lib;

module.exports = async (req, res) => {
  const q = parseQuery(req);
  // The app calls /search?wd=<title>&year=<year>&limit=12&proxy=1
  // (captured from its real requests, issue #121). Accept wd alongside
  // the older q/keyword spellings, and an explicit year param.
  const keyword = (q.q || q.wd || q.keyword || q.query || q.key || '').trim();
  const start = toInt(q.start, 0);
  const limit = clampLimit(q.limit || q.count, 20, 100);
  const kind = (q.type || q.kind || '').toLowerCase() === 'movie' ? 'movie' : ((q.type || q.kind || '').toLowerCase() === 'tv' ? 'tv' : '');
  const yearParam = (q.year || '').trim();
  if (!keyword) { sendJson(res, listResponse([], { start, limit, total: 0, message: 'missing q', channel: 'rexxar', extra: { query: { wd: '', cleanKeyword: '', year: '', isMovie: null }, threshold: 160, matched: null, candidates: [], words: [] } })); return; }
  let items = [];
  // 1) subject_suggest
  try {
    const data = await fetchJson('https://movie.douban.com/j/subject_suggest?q=' + encodeURIComponent(keyword), REF_WEB);
    if (Array.isArray(data)) {
      items = data.map((r) => normalizeItem({ id: r.id, title: r.title, cover: r.img, year: r.year, type: r.type, url: r.url }, kind)).filter(Boolean);
      if (kind) items = items.filter((it) => !it.type || it.type === kind);
    }
  } catch (e) { /* fall through */ }
  // 2) search_subjects tag=q
  if (!items.length) {
    try {
      const t = kind || 'movie';
      const data = await fetchJson('https://movie.douban.com/j/search_subjects?type=' + t + '&tag=' + encodeURIComponent(keyword) + '&sort=recommend&page_limit=' + limit + '&page_start=' + start, REF_WEB);
      items = normalizeList(data.subjects || [], kind || t);
    } catch (e) { /* fall through */ }
  }
  // 3) rexxar search, keep only subject-like targets.
  // Reference hard rule 11: only keep target_type movie/tv.
  if (!items.length) {
    try {
      const data = await fetchJson('https://m.douban.com/rexxar/api/v2/search?q=' + encodeURIComponent(keyword), REF_REXXAR);
      const raw = [];
      const contents = (data && data.contents && data.contents.items) || [];
      for (const c of contents) {
        const tg = c.target || {};
        if (c.target_type && c.target_type !== 'movie' && c.target_type !== 'tv') continue;
        if (tg.id && tg.title && (tg.pic || tg.cover)) raw.push(tg);
      }
      items = normalizeList(raw, kind);
    } catch (e) { /* keep empty */ }
  }
  const sliced = items.slice(0, limit);
  // Reference (douban-review) /search shape: query {wd, cleanKeyword,
  // year, isMovie}, threshold, matched (best single item), candidates,
  // words — alongside the existing list response.
  let cleanKeyword = keyword, year = yearParam;
  const ym = keyword.match(/^(.*?)[\s　]+((?:19|20)\d{2})$/);
  if (ym) { cleanKeyword = ym[1].trim(); year = year || ym[2]; }
  const isMovie = kind === 'movie' ? true : (kind === 'tv' ? false : null);
  const candidates = sliced.map((it, i) => Object.assign({}, it, { score: 300 - i }));
  const matched = candidates[0] || null;
  const words = [...new Set(sliced.map((x) => x.title).filter(Boolean))].slice(0, 10);
  sendJson(res, listResponse(sliced, { start, limit, total: items.length, channel: 'rexxar', extra: { query: { wd: keyword, cleanKeyword, year, isMovie }, threshold: 160, matched, candidates, words } }));
};
