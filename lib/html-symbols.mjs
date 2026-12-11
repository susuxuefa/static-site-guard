/* HTML 结构层面的「看不见的错」：游离文本、标签不配对、BOM、零宽字符、全角标点混进属性。

   起因（真实事故）：一次批量替换把原标签的 `>` 留在了 <head> 里，
   浏览器把后续 meta 全挤进 body，页面顶部多出一个孤立的 `>`。
   语法检查、内容检查全都看不出来 —— 只有肉眼看页面才发现。

   Why: these break rendering in ways every other linter misses. */

import fs from "node:fs";
import path from "node:path";
import { resolveFrom, report } from "./util.mjs";

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

export function checkOneHtml(file, text, opts = {}) {
  const problems = [];
  const label = path.basename(file);

  if (text.charCodeAt(0) === 0xfeff) problems.push(label + ": file starts with a BOM");
  if (/[\u200b\u200c\u200d\ufeff]/.test(text)) problems.push(label + ": contains zero-width characters");
  if (text.includes("\ufffd")) problems.push(label + ": contains U+FFFD replacement characters (mojibake)");

  const bodyAt = text.indexOf("<body");
  if (bodyAt < 0) {
    if (!opts.allowBodyless) problems.push(label + ": no <body> element");
    return problems;
  }

  const head = text.slice(0, bodyAt)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<title[\s\S]*?<\/title>/gi, "");
  const stray = head.replace(/<[^>]*>/g, "").replace(/\s+/g, "");
  if (stray.length > 0) problems.push(label + ": stray text inside <head>: " + JSON.stringify(stray.slice(0, 40)));

  const afterBody = text.slice(bodyAt);
  const firstTag = afterBody.indexOf(">");
  const firstContent = afterBody.slice(firstTag + 1);
  const firstText = firstContent.match(/^([^<]*)/);
  if (firstText && firstText[1].trim().length > 0 && !/^\s*$/.test(firstText[1])) {
    problems.push(label + ": <body> starts with bare text: " + JSON.stringify(firstText[1].trim().slice(0, 30)));
  }

  for (const tag of ["html", "head", "body", "main"]) {
    const open = (text.match(new RegExp("<" + tag + "[\\s>]", "gi")) || []).length;
    const close = (text.match(new RegExp("</" + tag + ">", "gi")) || []).length;
    if (tag === "main" && open === 0 && close === 0) continue;
    if (open !== close) problems.push(label + ": <" + tag + "> opened " + open + " times, closed " + close + " times");
  }

  const fullWidthInTag = text.match(/<[a-z][^>]*[\uff01-\uff5e][^>]*>/gi);
  if (fullWidthInTag && fullWidthInTag.length) {
    problems.push(label + ": full-width punctuation inside a tag: " + JSON.stringify(fullWidthInTag[0].slice(0, 60)));
  }

  return problems;
}

export function checkHtmlSymbols(cfg) {
  const files = cfg.htmlFiles || [];
  const ignore = cfg.symbolIgnore || [];
  const problems = [];
  let scanned = 0;
  for (const rel of files) {
    if (ignore.some((p) => path.basename(rel) === p)) continue;
    let text;
    try { text = fs.readFileSync(resolveFrom(cfg.root, rel), "utf8"); } catch (e) { continue; }
    scanned++;
    problems.push(...checkOneHtml(rel, text, { allowBodyless: false }));
  }
  return report("html-symbols", problems, [scanned + " files scanned"]);
}
