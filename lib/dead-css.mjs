/* CSS 里定义了、但全站没有任何地方用到的类。

   静态站改版多了，样式表会攒下一堆死类；它们不影响渲染，但会让人不敢删、
   也让「这个类还有用吗」变成每次改版都要重查的问题。

   判定口径（重要）：只认源样式表里的定义；**前缀拼接也算用到** ——
   很多类是 JS 里 "gb-" + kind 拼出来的，直接搜字符串会误判成死类。
   所以这里额外接受一个 prefixes 白名单，宁可漏报也不误报。

   Why: false positives are the main risk here; the prefix list is the fix. */

import fs from "node:fs";
import { resolveFrom, report, listFiles } from "./util.mjs";

export function definedClasses(css) {
  const out = new Set();
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const re = /\.(-?[_a-zA-Z][\w-]*)/g;
  let m;
  while ((m = re.exec(stripped))) out.add(m[1]);
  return out;
}

export function checkDeadCss(cfg) {
  const conf = cfg.deadCss;
  if (!conf || !conf.css) return report("dead-css", [], ["not configured"]);
  let css;
  try { css = fs.readFileSync(resolveFrom(cfg.root, conf.css), "utf8"); }
  catch (e) { return report("dead-css", [conf.css + ": not readable"]); }
  const defined = definedClasses(css);
  const files = [];
  for (const dir of conf.dirs || ["."]) {
    for (const f of listFiles(cfg.root, dir, (n) => /\.(html|js|mjs|json|md|txt)$/i.test(n))) files.push(f);
  }
  const parts = [];
  for (const f of files) {
    try { parts.push(fs.readFileSync(resolveFrom(cfg.root, f), "utf8")); } catch (e) {}
  }
  const blob = parts.join("\n");
  const prefixes = conf.prefixes || [];
  const keep = new Set(conf.keep || []);
  const dead = [];
  for (const cls of defined) {
    if (keep.has(cls)) continue;
    if (blob.includes(cls)) continue;
    if (prefixes.some((p) => cls.startsWith(p))) continue;
    dead.push(cls);
  }
  return report("dead-css", dead.map((c) => "unused class: ." + c), [defined.size + " classes defined"]);
}
