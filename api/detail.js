// GET /detail?id=123  — subject detail.
// Upstream: m.douban.com rexxar subject/{id}
'use strict';
const lib = require('./_lib');
const { fetchJson, parseQuery, normalizeItem, sendJson, REF_REXXAR } = lib;

async function getDetail(id) {
  const data = await fetchJson('https://m.douban.com/rexxar/api/v2/subject/' + encodeURIComponent(id), REF_REXXAR);
  const base = normalizeItem(data, data.type || '') || { id: String(id), douban_id: String(id), subject_id: String(id), title: '', name: '', poster: '', cover: '', pic: '', rate: '', rating: 0, score: 0, year: '', url: 'https://movie.douban.com/subject/' + id + '/', episodes_info: '', card_subtitle: '', type: '' };
  const rating = data.rating && typeof data.rating.value === 'number' ? data.rating.value : base.rating;
  return Object.assign(base, {
    title: data.title || base.title,
    name: data.title || base.title,
    poster: (data.pic && (data.pic.normal || data.pic.large)) || (data.cover && (data.cover.large || data.cover.normal)) || base.poster,
    intro: data.intro || '',
    genres: data.genres || [],
    countries: data.countries || [],
    directors: (data.directors || []).map((d) => d.name || d),
    actors: (data.actors || []).map((a) => a.name || a),
    rate: rating ? rating.toFixed(1) : '',
    rating, score: rating,
    review_count: data.review_count || 0,
    comment_count: data.comment_count || 0,
    episodes_info: data.episodes_info || base.episodes_info || '',
    type: data.type || base.type || '',
  });
}

module.exports = async (req, res) => {
  const q = parseQuery(req);
  const id = q.id || q.subject_id || q.douban_id;
  if (!id) { sendJson(res, { code: 400, success: false, message: 'missing id', list: [], items: [], subjects: [], data: { list: [], items: [], total: 0 }, total: 0 }); return; }
  try {
    const d = await getDetail(id);
    d.cover = d.poster; d.pic = d.poster;
    sendJson(res, { code: 200, success: true, message: 'ok', total: 1, id: d.id, douban_id: d.id, subject_id: d.id, title: d.title, name: d.title, poster: d.poster, cover: d.poster, pic: d.poster, rate: d.rate, rating: d.rating, score: d.score, year: d.year, url: d.url, intro: d.intro, genres: d.genres, countries: d.countries, directors: d.directors, actors: d.actors, review_count: d.review_count, comment_count: d.comment_count, episodes_info: d.episodes_info, card_subtitle: d.card_subtitle, type: d.type, subject: d, data: d });
  } catch (e) {
    sendJson(res, { code: 200, success: true, message: 'upstream failed: ' + (e && e.message ? e.message : 'unknown'), total: 0, id: String(id), title: '', list: [], items: [], subjects: [], data: { list: [], items: [], total: 0 } });
  }
};
module.exports.getDetail = getDetail;
