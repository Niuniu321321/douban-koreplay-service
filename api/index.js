// GET / — health page listing the routes.
'use strict';
module.exports = (req, res) => {
  const routes = [
    'GET /hot?type=tv|movie&category=国产剧&start=0&limit=20',
    'GET /hot/movie , /hot/tv',
    'GET /detail?id=35235320  ,  /subject/35235320',
    'GET /interests?id=35235320  (short reviews)',
    'GET /reviews?id=35235320  (long reviews)',
    'GET /search?q=功夫',
    'GET /recommend?type=tv|movie',
    'GET /categories?type=tv|movie',
    'GET /top250?start=0',
  ];
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>Douban service for Koreplay</title></head><body><h1>Douban service for Koreplay</h1><p>ok — douban-koreplay-service is running. Fill this root address (no trailing /hot) into Koreplay: Settings → 追更与剧评 → 豆瓣剧评.</p><ul>' + routes.map((r) => '<li><code>' + r + '</code></li>').join('') + '</ul></body></html>');
};
