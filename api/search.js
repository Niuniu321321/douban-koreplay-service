// GET /search?q=功夫 — keyword search.
// Strategy: 1) movie.douban.com subject_suggest (best for titles),
// 2) search_subjects with tag=q, 3) rexxar search (mixed contents,
// only keep targets that look like a subject).
'use strict';
const lib = require('./_lib');
const { fetchJson, parseQuery, clampLimit, toInt, normalizeList, normalizeItem, listResponse, sendJson, REF_REXXAR, REF_WEB } = lib;

module.exports = async (req, res) => {
  const q = parseQuery(req);
  const keyword = (q.q || q.keyword || q.query || q.key || '').trim();
  const start = toInt(q.start, 0);
  const limit = clampLimit(q.limit || q.count, 20, 100);
  const kind = (q.type || q.kind || '').toLowerCase() === 'movie' ? 'movie' : ((q.type || q.kind || '').toLowerCase() === 'tv' ? 'tv' : '');
  if (!keyword) { sendJson(res, listResponse([], { start, limit, total: 0, message: 'missing q' })); return; }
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
  // 3) rexxar search, keep only subject-like targets
  if (!items.length) {
    try {
      const data = await fetchJson('https://m.douban.com/rexxar/api/v2/search?q=' + encodeURIComponent(keyword), REF_REXXAR);
      const raw = [];
      const contents = (data && data.contents && data.contents.items) || [];
      for (const c of contents) {
        const tg = c.target || {};
        if (tg.id && tg.title && (tg.pic || tg.cover)) raw.push(tg);
      }
      items = normalizeList(raw, kind);
    } catch (e) { /* keep empty */ }
  }
  sendJson(res, listResponse(items.slice(0, limit), { start, limit, total: items.length }));
};
