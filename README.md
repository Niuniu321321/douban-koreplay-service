# 豆瓣剧评服务（给 Koreplay 追剧插件用）

这是一个部署在 Vercel 上的免费小服务：把豆瓣公开的榜单/详情/短评/长评接口转一遍，
让 Koreplay 的「追剧」插件能读到推荐内容。没有数据库、不存账号、不存 Cookie。

## 它提供什么

- `GET /hot?type=tv&category=国产剧` —— 豆瓣热播榜（默认 tv）
- `GET /hot/movie` / `GET /hot/tv`
- `GET /detail?id=35235320` / `GET /subject/35235320`
- `GET /interests?id=35235320` —— 短评
- `GET /reviews?id=35235320` —— 长评
- `GET /search?q=功夫`
- `GET /recommend?type=tv`、`GET /categories`、`GET /top250`

所有列表接口都返回 200，里面同时有 `list` / `items` / `subjects` /
`data.list`，每条都有 `id` / `title` / `poster` / `rate` / `rating` / `score` /
`year`。上游豆瓣失败时返回空列表，不报 500。

## 部署到 Vercel（免费）

方法一（推荐，网页点一点）：
1. 把这个文件夹推到你自己的 GitHub 仓库（公开/私有都行）。
2. 打开 https://vercel.com ，用 GitHub 登录 → Add New → Project → 选这个仓库 → Deploy。
3. 部署完会给你一个地址，比如 `https://douban-xxx.vercel.app`。

方法二（命令行）：
```
npm i -g vercel
vercel
```
按提示登录、选项目，一路回车就行。

## 手机上测试

部署完，先在手机浏览器打开这几个，看能不能出数据：

```
https://你的地址.vercel.app/hot
https://你的地址.vercel.app/hot?category=国产剧
https://你的地址.vercel.app/hot?kind=movie
```

能看到一堆片名/海报链接，就是通了。

## 填进 Koreplay

Koreplay → 设置 → 追更与剧评 → 豆瓣剧评，填**根地址**，不要带 `/hot`，
末尾也不要加 `/`，比如：

```
https://douban-xxx.vercel.app
```

然后去「追剧推荐设置」打开「启用剧集推荐」，回推荐页刷新。

## 实话

Koreplay 作者在 GitHub issue #97 / #99 里说了，豆瓣剧评服务的协议是
私有的、不公开。所以这个服务是按豆瓣公开接口做的「尽力兼容」版：
`/hot`、`/detail`、`/interests`、`/reviews` 这些路径和返回字段都按最常见的
写法多写了几份（`list` / `items` / `subjects` 都有），但不能保证 Koreplay
一定认。如果填完推荐页还是空，先试试把默认榜单换成别的分类（比如把
`category=国产剧` 换成 `热门`），或者在 issue 里贴出它实际请求的地址，
再按那个地址调。

## 注意

- `vercel.app` 的默认域名在国内访问不太稳，有时慢、打不开；如果手机上
  `/hot` 都打不开，先换网络试试，或者绑一个自己的域名。
- 豆瓣接口有时会返回 403，服务会自动重试一次，失败就返回空列表，
  过一会儿再刷新一般就好了。
