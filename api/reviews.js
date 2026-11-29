// GET /reviews?id=123 — long reviews (长评).
// Upstream: m.douban.com rexxar subject/{id}/reviews?count=&start=
'use strict';
const lib = require('./_lib');
const { fetchJson, parseQuery, clampLimit, toInt, listResponse, sendJson, REF_REXXAR } = lib;

function normalizeReview(r) {
  if (!r || typeof r !== 'object') return null;
  const author = r.author || r.user || {};
  const rating = r.rating && typeof r.rating.value === 'number' ? r.rating.value : 0;
  const content = r.content || r.abstract || '';
  return {
    id: String(r.id || ''),
    title: r.title || '',
    content, comment: content,
    abstract: r.abstract || '',
    author: { name: author.name || '', avatar: author.avatar || '' },
    user: { name: author.name || '', avatar: author.avatar || '', id: String(author.id || '') },
    rating, create_time: r.create_time || r.created_at || '',
  };
}

module.exports = async (req, res) => {
  const q = parseQuery(req);
  const id = q.id || q.subject_id || q.douban_id;
  const start = toInt(q.start, 0);
  const limit = clampLimit(q.count || q.limit, 20, 100);
  if (!id) { sendJson(res, { code: 400, success: false, message: 'missing id', list: [], items: [], subjects: [], data: { list: [], items: [], total: 0 }, total: 0 }); return; }
  try {
    const data = await fetchJson('https://m.douban.com/rexxar/api/v2/subject/' + encodeURIComponent(id) + '/reviews?count=' + limit + '&start=' + start, REF_REXXAR);
    const items = (data.reviews || []).map(normalizeReview).filter(Boolean);
    sendJson(res, listResponse(items, { start, limit, total: data.total !== undefined ? data.total : items.length, extra: { reviews: items, interests: items } }));
  } catch (e) {
    sendJson(res, listResponse([], { start, limit, total: 0, message: 'upstream failed: ' + (e && e.message ? e.message : 'unknown'), extra: { reviews: [], interests: [] } }));
  }
};
