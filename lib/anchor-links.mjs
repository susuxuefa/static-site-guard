/* 站内锚点是否真的存在。

   起因：导航下拉里的每一项都写着 page.html#section-id，
   改版把 section 的 id 改了、导航数据没跟着改，点下去就是原地不动 ——
   页面 200、链接也在，没有任何检查会报。

   Why: a nav entry pointing at a removed id looks fine to every other check. */

import fs from "node:fs";
import { resolveFrom, report } from "./util.mjs";

export function checkAnchorLinks(cfg) {
  const files = cfg.anchorFiles || [];
  const problems = [];
  const cache = new Map();
  let ok = 0;

  const contentOf = (file) => {
    if (!cache.has(file)) {
      try { cache.set(file, fs.readFileSync(resolveFrom(cfg.root, file), "utf8")); }
      catch (e) { cache.set(file, ""); }
    }
    return cache.get(file);
  };

  for (const entry of files) {
    const file = entry.file;
    const html = contentOf(file);
    if (!html) { problems.push(file + ": not readable"); continue; }
    for (const id of entry.anchors || []) {
      const needle = 'id="' + id + '"';
      if (html.includes(needle)) ok++;
      else problems.push(file + ": missing " + needle);
    }
  }
  return report("anchor-links", problems, [ok + " anchors ok"]);
}
