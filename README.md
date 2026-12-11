# static-site-guard

[![guard](https://github.com/susuxuefa/static-site-guard/actions/workflows/guard.yml/badge.svg)](https://github.com/susuxuefa/static-site-guard/actions/workflows/guard.yml)

**English** · [简体中文](README.zh-CN.md)

Six CI guards for hand-maintained static sites — **zero dependencies**, no build step, works on plain HTML/CSS/JS.

Every check here exists because of a real outage on a 2,400-page static site: a stale minified stylesheet nobody noticed, a cache-busting query string that was never bumped, a stray `>` that pushed the whole `<head>` into the body, a nav link pointing at a section id that had been renamed, and an article that existed on two of the three lists that were supposed to describe the site.

None of those break the build. They all ship silently and get found by a reader.

```bash
npm install -g static-site-guard   # or: npx static-site-guard --config guard.config.json
```

## What it checks

| check | catches |
|---|---|
| `css-min-sync` | source stylesheet changed, minified copy never regenerated — the site keeps serving the old CSS |
| `asset-version` | file content changed but `?v=` in the URL did not — `Cache-Control: immutable` means browsers never fetch it again |
| `html-symbols` | stray text inside `<head>`, unclosed `html`/`head`/`body`/`main`, BOM, zero-width characters, U+FFFD mojibake, full-width punctuation inside a tag |
| `anchor-links` | a nav entry pointing at an `id` that no longer exists on the page |
| `list-consistency` | the same set of pages described in several files (list page, search index, sitemap) drifting apart |
| `dead-css` | classes defined in the stylesheet that nothing references any more |

## Quick start

```bash
# 1. describe your site once
cp node_modules/static-site-guard/guard.config.example.json guard.config.json

# 2. record the current ?v= baseline (first run only)
npx static-site-guard --config guard.config.json --record

# 3. from now on, this is your CI step
npx static-site-guard --config guard.config.json
```

Exit code is `0` only when every configured check passes, so it drops straight into GitHub Actions:

```yaml
- uses: actions/setup-node@v4
  with: { node-version: 20 }
- run: npx static-site-guard --config guard.config.json
```

## Config

All paths are relative to the config file. Every section is optional — a check with nothing configured reports `not configured` and passes.

```jsonc
{
  // stylesheet source -> minified copy that must stay in sync
  "cssMinPairs": [{ "src": "assets/style.css", "out": "assets/style.min.css" }],

  // files whose URL carries ?v=N, and the page that references them
  "versionedAssets": ["assets/style.min.css", "assets/app.js"],
  "versionRefFile": "index.html",
  "versionLedger": ".asset-version.json",

  // pages to lint for structural damage
  "htmlFiles": ["index.html", "articles.html"],
  "symbolIgnore": ["vendor-verify.html"],

  // anchors that must exist
  "anchorFiles": [{ "file": "index.html", "anchors": ["intro", "pricing"] }],

  // lists that must describe the same set of pages
  "listGroups": [{
    "name": "articles",
    "members": [
      { "file": "articles.html", "pattern": "href=\"([^\"]+\.html)\"" },
      { "file": "search-index.json", "pattern": "\"url\"\\s*:\\s*\"([^\"]+)\"" },
      { "file": "sitemap.xml", "pattern": "<loc>([^<]+)</loc>" }
    ]
  }],

  // classes defined but never used
  "deadCss": {
    "css": "assets/style.css",
    "dirs": ["."],
    "prefixes": ["is-", "has-"],
    "keep": ["no-js"]
  }
}
```

## Design notes

**The minifier is deliberately conservative.** It strips comments and leading indentation and nothing else. It will not reorder properties, drop the last semicolon, or touch the spaces inside `calc(100% - 20px)` — a minifier that changes meaning is worse than no minifier, and this one exists to catch drift, not to squeeze bytes.

**`asset-version` is a hash ledger, not a string diff.** On the first run (or with `--record`) it stores a content hash per file plus the `?v=` it found. After that, a changed hash with an unchanged `?v=` is a failure. Hashes are computed on LF-normalised content so a Windows checkout and a Linux CI runner agree.

**`dead-css` errs toward false negatives.** A class counts as used if its name appears anywhere in the scanned files — including inside a string like `"gb-" + kind`. Pass `prefixes` for names your JS builds by concatenation. It is better to leave one dead class than to delete a live one.

**`html-symbols` looks at what no other linter looks at.** HTML parsers happily recover from a stray `>` in the head, so nothing reports it — the page just renders wrong. This check reads the raw text.

## Tests

```bash
npm test
```

Each check has a negative case: a fixture that must fail. A guard that only proves it can pass is not a guard.

## License

MIT. See [LICENSE](LICENSE).
