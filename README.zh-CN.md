# static-site-guard

[![guard](https://github.com/susuxuefa/static-site-guard/actions/workflows/guard.yml/badge.svg)](https://github.com/susuxuefa/static-site-guard/actions/workflows/guard.yml)

[English](README.md) · **简体中文**

手写静态站的六道 CI 守卫 —— **零依赖**，不需要构建步骤，纯 HTML/CSS/JS 直接可用。

这里的每一条检查，都对应一个两千多页静态站上真实出过的事故：改了源样式表忘了重生成压缩版、内容变了 `?v=` 却没升、一个多出来的 `>` 把整个 `<head>` 挤进 `<body>`、导航指向一个已经被改名的锚点、一篇文章只出现在本该描述它的三份清单里的两份。

这些都不会让构建失败。它们全都悄无声息地发布出去，最后由读者发现。

```bash
npm install -g static-site-guard   # 或者：npx static-site-guard --config guard.config.json
```

## 检查什么

| 检查项 | 抓什么 |
|---|---|
| `css-min-sync` | 源样式表改了、压缩版没重生成 —— 线上一直在发旧 CSS |
| `asset-version` | 文件内容变了但 URL 里的 `?v=` 没变 —— `Cache-Control: immutable` 会让浏览器**永远**不再取新版 |
| `html-symbols` | `<head>` 里出现游离文本、`html`/`head`/`body`/`main` 标签不配对、BOM、零宽字符、U+FFFD 乱码、标签里混进全角标点 |
| `anchor-links` | 导航项指向页面上已经不存在、或已被改名的 `id` |
| `list-consistency` | 同一批页面被写在好几份文件里（列表页、搜索索引、sitemap），彼此悄悄漂移 |
| `dead-css` | 样式表里定义了、但全站再没有任何地方引用的类 |

## 快速开始

```bash
# 1. 先把站点描述一遍
cp node_modules/static-site-guard/guard.config.example.json guard.config.json

# 2. 记录当前的 ?v= 基线（只在第一次跑）
npx static-site-guard --config guard.config.json --record

# 3. 以后这就是你的 CI 步骤
npx static-site-guard --config guard.config.json
```

只有当所有已配置的检查都通过时退出码才是 `0`，所以可以直接丢进 GitHub Actions：

```yaml
- uses: actions/setup-node@v4
  with: { node-version: 20 }
- run: npx static-site-guard --config guard.config.json
```

## 配置

所有路径都相对于配置文件本身。每一节都是可选的 —— 没配置的检查会报 `not configured` 并算作通过。

```jsonc
{
  // 样式源文件 -> 必须保持同步的压缩版
  "cssMinPairs": [{ "src": "assets/style.css", "out": "assets/style.min.css" }],

  // URL 里带 ?v=N 的文件，以及引用它们的页面
  "versionedAssets": ["assets/style.min.css", "assets/app.js"],
  "versionRefFile": "index.html",
  "versionLedger": ".asset-version.json",

  // 要检查结构损伤的页面
  "htmlFiles": ["index.html", "articles.html"],
  "symbolIgnore": ["vendor-verify.html"],

  // 必须存在的锚点
  "anchorFiles": [{ "file": "index.html", "anchors": ["intro", "pricing"] }],

  // 必须描述同一批页面的几份清单
  "listGroups": [{
    "name": "articles",
    "members": [
      { "file": "articles.html", "pattern": "href=\"([^\"]+\.html)\"" },
      { "file": "search-index.json", "pattern": "\"url\"\\s*:\\s*\"([^\"]+)\"" },
      { "file": "sitemap.xml", "pattern": "<loc>([^<]+)</loc>" }
    ]
  }],

  // 定义了却没人用的类
  "deadCss": {
    "css": "assets/style.css",
    "dirs": ["."],
    "prefixes": ["is-", "has-"],
    "keep": ["no-js"]
  }
}
```

## 设计取舍

**压缩器刻意保守。** 它只做两件事：去注释、去行首缩进，别的什么都不动。不重排属性、不删末尾分号、更不碰 `calc(100% - 20px)` 里的空格 —— 一个会改变含义的压缩器比没有压缩器更糟；这个工具存在的目的是抓漂移，不是抠字节。

**`asset-version` 是一本哈希账，不是字符串比对。** 第一次运行（或加 `--record`）时，它为每个文件记下内容哈希和当时读到的 `?v=`。之后哈希变了而 `?v=` 没变就是失败。哈希基于 LF 归一化后的内容计算，所以 Windows 工作区和 Linux CI 上的结果一致。

**`dead-css` 宁可漏报也不误报。** 只要类名在扫描到的文件里出现过就算用到 —— 包括出现在 `"gb-" + kind` 这样的拼接字符串里。用 JS 拼出来的类名请放进 `prefixes`。留一个死类，也好过删掉一个还在用的。

**`html-symbols` 查的是别的检查器都不看的东西。** HTML 解析器对 `<head>` 里多出来的 `>` 会自动容错，于是没有任何工具会报 —— 页面只是渲染错了。这条检查读的是原始文本。

## 测试

```bash
npm test
```

每一条检查都配了**反向用例**：一份必须失败的样例。只能证明自己能通过的守卫，不算守卫。

## 许可证

MIT，见 [LICENSE](LICENSE)。
