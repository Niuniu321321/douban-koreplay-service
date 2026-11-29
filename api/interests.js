// GET /interests?id=123 — short reviews (短评).
// Upstream: m.douban.com rexxar subject/{id}/interests?count=&start=
'use strict';
const lib = require('./_lib');
const { fetchJson, parseQuery, clampLimit, toInt, listResponse, sendJson, REF_REXXAR } = lib;

function normalizeInterest(r) {
  if (!r || typeof r !== 'object') return null;
  const user = r.user || {};
  const rating = r.rating && typeof r.rating.value === 'number' ? r.rating.value : 0;
  const content = r.comment || r.content || '';
  return {
    id: String(r.id || ''),
    content, comment: content,
    author: { name: user.name || '', avatar: user.avatar || '' },
    user: { name: user.name || '', avatar: user.avatar || '', id: String(user.id || '') },
    rating, create_time: r.create_time || '',
    title: r.title || '',
  };
}

module.exports = async (req, res) => {
  const q = parseQuery(req);
  const id = q.id || q.subject_id || q.douban_id;
  const start = toInt(q.start, 0);
  const limit = clampLimit(q.count || q.limit, 20, 100);
  if (!id) { sendJson(res, { code: 400, success: false, message: 'missing id', list: [], items: [], subjects: [], data: { list: [], items: [], total: 0 }, total: 0 }); return; }
  try {
    const data = await fetchJson('https://m.douban.com/rexxar/api/v2/subject/' + encodeURIComponent(id) + '/interests?count=' + limit + '&start=' + start, REF_REXXAR);
    const items = (data.interests || []).map(normalizeInterest).filter(Boolean);
    sendJson(res, listResponse(items, { start, limit, total: data.total !== undefined ? data.total : items.length, extra: { reviews: items, interests: items } }));
  } catch (e) {
    sendJson(res, listResponse([], { start, limit, total: 0, message: 'upstream failed: ' + (e && e.message ? e.message : 'unknown'), extra: { reviews: [], interests: [] } }));
  }
};
