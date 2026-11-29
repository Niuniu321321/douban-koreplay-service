// GET /hot  (also /hot/movie, /hot/tv, /api/douban/movie/hot, /api/douban/tv/drama)
// Params: type|kind=movie|tv (default tv), category (Chinese name or
// tv_domestic etc.), start, limit (default 20, max 100).
// Upstream: m.douban.com rexxar recent_hot/{movie|tv} — path form, NOT
// a ?type= query. Do NOT send category=全部&type=全部 (upstream returns
// empty); omit those two values entirely.
'use strict';
const lib = require('./_lib');
const { fetchJson, parseQuery, clampLimit, toInt, normalizeList, listResponse, sendJson, sendError, REF_REXXAR, REF_WEB } = lib;

const MOVIE_CATS = {
  '热门电影': { category: '热门', kind: 'movie' },
  '热门': null, // kind decided by type/kind param
  '最新电影': { category: '最新', kind: 'movie' },
  '最新': null,
  '豆瓣高分': { category: '豆瓣高分', kind: 'movie' },
  '冷门佳片': { category: '冷门佳片', kind: 'movie' },
};
const TV_CATS = {
  '国产剧': { category: '国产剧', type: 'tv_domestic', kind: 'tv' },
  '欧美剧': { category: '欧美剧', type: 'tv_american', kind: 'tv' },
  '美剧': { category: '欧美剧', type: 'tv_american', kind: 'tv' },
  '英剧': { category: '英剧', type: 'tv_british', kind: 'tv' },
  '日剧': { category: '日剧', type: 'tv_japanese', kind: 'tv' },
  '韩剧': { category: '韩剧', type: 'tv_korean', kind: 'tv' },
  '动画': { category: '动画', type: 'tv_animation', kind: 'tv' },
  '纪录片': { category: '纪录片', type: 'tv_documentary', kind: 'tv' },
  '综艺': { category: '综艺', type: 'tv_variety', kind: 'tv' },
  '综合': { category: '', type: '', kind: 'tv' },
};

function resolveParams(q) {
  let kind = (q.kind || q.type || '').toLowerCase();
  if (kind !== 'movie' && kind !== 'tv') kind = '';
  let category = (q.category || q.tag || '').trim();
  // type=tv_domestic style values
  if (!category && /^tv_/.test(q.type || '')) {
    const map = { tv_domestic: '国产剧', tv_american: '欧美剧', tv_british: '英剧', tv_japanese: '日剧', tv_korean: '韩剧', tv_animation: '动画', tv_documentary: '纪录片', tv_variety: '综艺' };
    category = map[q.type] || '';
    kind = 'tv';
  }
  let rexxarCategory = '';
  let rexxarType = '';
  if (category && TV_CATS[category]) {
    const m = TV_CATS[category];
    kind = m.kind; rexxarCategory = m.category; rexxarType = m.type;
  } else if (category && MOVIE_CATS[category]) {
    const m = MOVIE_CATS[category];
    if (m) { kind = m.kind; rexxarCategory = m.category; }
    else { rexxarCategory = category; if (!kind) kind = 'tv'; }
  } else if (category && ['华语', '欧美', '韩国', '日本'].includes(category)) {
    // Region for the /api/douban/movie/hot/:type alias: rexxar takes the
    // region as `type`, not `category` (category must be 热门/最新/豆瓣高分/
    // 冷门佳片). Leave category empty so upstream defaults to 热门.
    // (Previously this fell through to rexxarCategory='华语' and upstream
    // returned 0 items.)
    rexxarType = category;
    if (!kind) kind = 'movie';
  } else if (category && /^tv_/.test(category)) {
    // tv_domestic style value passed as category instead of type.
    const map = { tv_domestic: '国产剧', tv_american: '欧美剧', tv_british: '英剧', tv_japanese: '日剧', tv_korean: '韩剧', tv_animation: '动画', tv_documentary: '纪录片', tv_variety: '综艺' };
    const m = TV_CATS[map[category]];
    if (m) { kind = m.kind; rexxarCategory = m.category; rexxarType = m.type; }
  } else if (category && category !== '全部') {
    rexxarCategory = category;
  }
  if (!kind) kind = 'tv';
  return { kind, rexxarCategory, rexxarType, rawCategory: category };
}

async function viaSearchSubjects(kind, tag, start, limit) {
  const t = kind === 'movie' ? 'movie' : 'tv';
  const url = 'https://movie.douban.com/j/search_subjects?type=' + t
    + '&tag=' + encodeURIComponent(tag || '热门')
    + '&sort=recommend&page_limit=' + limit + '&page_start=' + start;
  const data = await fetchJson(url, REF_WEB);
  const items = normalizeList(data.subjects || [], kind);
  return { items, total: items.length };
}

module.exports = async (req, res) => {
  const q = parseQuery(req);
  const start = toInt(q.start, 0);
  const limit = clampLimit(q.limit || q.count, 20, 100);
  const { kind, rexxarCategory, rexxarType, rawCategory } = resolveParams(q);
  try {
    const params = new URLSearchParams();
    params.set('start', String(start));
    params.set('limit', String(limit));
    if (rexxarCategory) params.set('category', rexxarCategory);
    if (rexxarType) params.set('type', rexxarType);
    const url = 'https://m.douban.com/rexxar/api/v2/subject/recent_hot/' + kind + '?' + params.toString();
    const data = await fetchJson(url, REF_REXXAR);
    let items = normalizeList(data.items || [], kind);
    const total = data.total !== undefined ? data.total : items.length;
    if (items.length === 0) {
      // Fallback: search_subjects (tag = category, or 热门)
      const tag = rawCategory && rawCategory !== '全部' ? rawCategory : '热门';
      try {
        const fb = await viaSearchSubjects(kind, tag, start, limit);
        if (fb.items.length) items = fb.items;
      } catch (e) { /* keep empty */ }
    }
    sendJson(res, listResponse(items, { start, limit, total, extra: { kind, category: rawCategory || '' } }));
  } catch (e) {
    try {
      const tag = rawCategory && rawCategory !== '全部' ? rawCategory : '热门';
      const fb = await viaSearchSubjects(kind, tag, start, limit);
      sendJson(res, listResponse(fb.items, { start, limit, total: fb.total, message: 'fallback search_subjects', extra: { kind, category: rawCategory || '' } }));
    } catch (e2) {
      sendError(res, 'upstream failed: ' + (e && e.message ? e.message : 'unknown'));
    }
  }
};
