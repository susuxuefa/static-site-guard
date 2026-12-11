/* 同一份清单被写在多个地方时，它们必须一致。

   典型场景：文章列表、搜索索引、sitemap 三份清单；
   加一篇文章只改了两处，第三处悄悄漏掉 —— 搜索搜不到，搜索引擎也抓不到。

   Why: the failure is silent; nothing errors, the page just never appears. */

import fs from "node:fs";
import { resolveFrom, report } from "./util.mjs";

export function extractUrls(text, pattern) {
  const re = new RegExp(pattern, "g");
  const out = new Set();
  let m;
  while ((m = re.exec(text))) out.add(m[1]);
  return out;
}

export function checkListConsistency(cfg) {
  const groups = cfg.listGroups || [];
  const problems = [];
  for (const group of groups) {
    const sets = [];
    for (const member of group.members) {
      let text;
      try { text = fs.readFileSync(resolveFrom(cfg.root, member.file), "utf8"); }
      catch (e) { problems.push(member.file + ": not readable"); continue; }
      sets.push({ file: member.file, set: extractUrls(text, member.pattern) });
    }
    if (sets.length < 2) continue;
    const union = new Set();
    for (const s of sets) for (const u of s.set) union.add(u);
    for (const s of sets) {
      const missing = [...union].filter((u) => !s.set.has(u));
      if (missing.length) {
        problems.push(group.name + " / " + s.file + ": missing " + missing.length + " entry(ies), e.g. " + missing.slice(0, 3).join(", "));
      }
    }
    const counts = sets.map((s) => s.file + "=" + s.set.size).join(", ");
    console.log("      " + group.name + ": " + counts);
  }
  return report("list-consistency", problems);
}
