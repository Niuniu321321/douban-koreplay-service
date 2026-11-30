// GET /health — Koreplay 测试按钮用的 ping 接口。
// 参考实现（douban-api-v2-auth）揭示：App 的测试按钮实际请求 GET /health，
// 并把它按剧评页（DoubanReviewPage）解析，要求顶层 ok:true 且有 items 数组。
// 没有 /health 时 App 报“连接失败”，即使 /hot 是通的。
// 返回静态数据（参考实现里的 FAST_TEST：狂飙的真实长评 14957370），不调上游，
// 因为 App 的测试有超时，实时调豆瓣太慢。根地址 / 保持服务信息 JSON 不变。
'use strict';
const { sendJson } = require('./_lib');

// Static review page, copied verbatim from the reference worker's FAST_TEST.
const FAST_TEST = {"total":3593,"start":0,"items":[{"id":"14957370","title":"载入史册的年度烂尾剧","abstract":"第一个故事超神（2000年）\r\n第二个故事算半神但已经有点不对劲的地方（2006年）\r\n至此值得9分，比沉默的真相也不遑多让，毕竟沉默也也因为过审原因而有些许磨损。\r\n第三个故事就是彻彻底底的烂。（2020年）\r\n单拉出来5分都没有。\r\n锅也别光扔给审查了。过审有过审的拍法，最后结局完全可以不变，该受审判的受审判。要保孟德海也可以。剧情完全没必要这样扯谈吧。改的真的突出一个神志不清。前后矛盾一大堆。\r\n看得出来让孟德海和黄瑶这两个角色变成白的，是造成了一些BUG（比如高启强飙车，孟钰下药，高启强莫名其妙反抗赵立冬）\r\n但这并不是20线的最大问题。\r\n最大问题是这长达14集的篇章，根本就没剧情，没悬念，没紧张感。\r\n扫黑肯定就是打伞，伞和打伞人两方棋手对弈。\r\n打伞人跑去打HSH，属于降维打击。这戏根本没法推。\r\n2021的高启强，根本就不是什么厉害的HSH。\r\n06就已经折了老墨和弟弟了，付出了弟弟作为代价，还染了两条很麻烦的人命这才好不容易投靠了赵立冬。\r\n到了21，班子毫无补充（额外折了一个老婆），产业还是那些产业，还和赵立冬闹掰了。\r\n就没…","content":"第一个故事超神（2000年） 第二个故事算半神但已经有点不对劲的地方（2006年） 至此值得9分，比沉默的真相也不遑多让，毕竟沉默也也因为过审原因而有些许磨损。 第三个故事就是彻彻底底的烂。（2020年） 单拉出来5分都没有。","contentHtml":"<div id='content'><p>第一个故事超神（2000年）</p><p>第二个故事算半神但已经有点不对劲的地方（2006年）</p><p>至此值得9分，比沉默的真相也不遑多让，毕竟沉默也也因为过审原因而有些许磨损。</p><p>第三个故事就是彻彻底底的烂。（2020年）</p><p>单拉出来5分都没有。</p></div>","date":"2023-02-01","createTime":"2023-02-01 23:33:56","rating":{"value":3,"max":5,"starCount":3,"count":1,"countText":"","text":""},"user":{"id":"143802851","name":"Cyril","avatar":"https://img3.doubanio.com/icon/up143802851-3.webp","location":""},"url":"https://movie.douban.com/review/14957370/","subjectId":"35465232","subjectTitle":"狂飙","subject":{"id":"35465232","title":"狂飙"},"usefulCount":2447,"commentsCount":430,"resharesCount":32,"readCount":285977,"spoiler":false,"photos":[]}],"hasMore":true,"totalText":"共3593条"};
module.exports = (req, res) => {
  sendJson(res, Object.assign({ ok: true }, FAST_TEST));
};
