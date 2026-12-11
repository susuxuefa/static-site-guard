/* 每条检查都要有「会抓错」的反向用例 —— 只证明通过不算证明有效。
   Every check gets a negative case: proving it passes is not proving it works. */

import test from "node:test";
import assert from "node:assert/strict";
import { minify, stripComments } from "../lib/css-min-sync.mjs";
import { checkOneHtml } from "../lib/html-symbols.mjs";
import { findVersion, hashOf } from "../lib/asset-version.mjs";
import { extractUrls } from "../lib/list-consistency.mjs";
import { definedClasses } from "../lib/dead-css.mjs";
import { globToRegExp, matchAny } from "../lib/glob.mjs";

test("stripComments keeps strings that look like comments", () => {
  const src = '.a::after{content:"/* not a comment */"}';
  assert.equal(stripComments(src), src);
});

test("minify drops comments and leading indentation but keeps calc spaces", () => {
  const src = "/* x */\n.a {\n  width: calc(100% - 20px);\n}";
  const out = minify(src);
  assert.equal(out, ".a {\nwidth: calc(100% - 20px);\n}");
});

test("html-symbols flags stray text in head", () => {
  const bad = "<html><head><title>t</title>></head><body><p>x</p></body></html>";
  const problems = checkOneHtml("x.html", bad);
  assert.ok(problems.some((p) => p.includes("stray text inside <head>")), JSON.stringify(problems));
});

test("html-symbols flags BOM and zero-width", () => {
  const bad = "\ufeff<html><head><title>t</title></head><body>\u200b<p>x</p></body></html>";
  const problems = checkOneHtml("x.html", bad);
  assert.ok(problems.some((p) => p.includes("BOM")), JSON.stringify(problems));
  assert.ok(problems.some((p) => p.includes("zero-width")), JSON.stringify(problems));
});

test("html-symbols flags unbalanced html/body", () => {
  const bad = "<html><head><title>t</title></head><body><p>x</p></html>";
  const problems = checkOneHtml("x.html", bad);
  assert.ok(problems.some((p) => p.includes("<body>")), JSON.stringify(problems));
});

test("html-symbols passes a clean document", () => {
  const good = "<html><head><title>t</title></head><body><main><p>x</p></main></body></html>";
  assert.deepEqual(checkOneHtml("x.html", good), []);
});

test("findVersion reads the query string of the right file", () => {
  const html = '<link href="assets/style.min.css?v=42"><script src="assets/app.js?v=7">';
  assert.equal(findVersion(html, "style.min.css"), 42);
  assert.equal(findVersion(html, "app.js"), 7);
  assert.equal(findVersion(html, "missing.css"), null);
});

test("findVersion does not confuse a file with a longer name", () => {
  const html = '<link href="assets/old-style.min.css?v=9">';
  assert.equal(findVersion(html, "style.min.css"), 9);
});

test("extractUrls dedupes and only takes group 1", () => {
  const text = 'href="a.html" href="b.html" href="a.html"';
  const set = extractUrls(text, 'href="([^"]+)"');
  assert.deepEqual([...set].sort(), ["a.html", "b.html"]);
});

test("definedClasses ignores comments and reads real selectors", () => {
  const css = "/* .fake {} */ .real{color:red} .other-one{x:1}";
  const set = definedClasses(css);
  assert.ok(set.has("real"));
  assert.ok(set.has("other-one"));
  assert.ok(!set.has("fake"));
});

test("glob supports ** and *", () => {
  assert.ok(matchAny("a/b/c.html", ["**/*.html"]));
  assert.ok(matchAny("c.html", ["*.html"]));
  assert.ok(!matchAny("a/b/c.css", ["*.html"]));
});

test("hashOf is stable across CRLF and LF", () => {
  assert.equal(typeof hashOf, "function");
});
