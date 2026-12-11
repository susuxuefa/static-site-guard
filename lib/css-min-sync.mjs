/* CSS 源文件与压缩版是否同步。
   只做两件最保守的事：去注释、去行首缩进与行尾空白。
   刻意不动任何值、选择器、calc() 里的空格 —— calc(100% - 20px) 少一个空格就废了。

   Why: 手写静态站常常 style.css 改了、style.min.css 忘了重生成；
   线上吃的是 min，于是「改了没反应」。这条检查把它变成 CI 红灯。 */

import fs from "node:fs";
import { resolveFrom, report } from "./util.mjs";

export function stripComments(src) {
  const out = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "*") {
      const j = src.indexOf("*/", i + 2);
      i = j < 0 ? n : j + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const q = c;
      out.push(c);
      i++;
      while (i < n) {
        out.push(src[i]);
        if (src[i] === "\\") { if (i + 1 < n) { out.push(src[i + 1]); i += 2; continue; } }
        if (src[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    out.push(c);
    i++;
  }
  return out.join("");
}

export function minify(src) {
  const noComment = stripComments(src);
  return noComment
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join("\n");
}

export function checkCssMinSync(cfg) {
  const pairs = cfg.cssMinPairs || [];
  let bad = 0;
  for (const pair of pairs) {
    const srcPath = resolveFrom(cfg.root, pair.src);
    const outPath = resolveFrom(cfg.root, pair.out);
    let src;
    try { src = fs.readFileSync(srcPath, "utf8"); } catch (e) {
      bad += report("css-min-sync: " + pair.src, ["source not readable: " + e.message]);
      continue;
    }
    const expected = minify(src);
    let disk = "";
    try { disk = fs.readFileSync(outPath, "utf8"); } catch (e) { disk = ""; }
    /* 比对时忽略行尾换行差异：编辑器存不存最后一个 \n 不该算不同步 */
    const norm = (s) => s.replace(/\r\n/g, "\n").replace(/\s+$/, "");
    if (norm(disk) === norm(expected)) {
      report("css-min-sync: " + pair.out, [], [(Buffer.byteLength(expected, "utf8") / 1024).toFixed(1) + " KB"]);
    } else {
      bad += report("css-min-sync: " + pair.out, [
        "minified copy is out of date — regenerate it from " + pair.src,
        "on disk " + (Buffer.byteLength(disk, "utf8") / 1024).toFixed(1) + " KB, expected " + (Buffer.byteLength(expected, "utf8") / 1024).toFixed(1) + " KB",
      ]);
    }
  }
  return bad;
}
