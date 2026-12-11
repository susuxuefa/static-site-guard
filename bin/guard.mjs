#!/usr/bin/env node
/* static-site-guard —— 一个零依赖的静态站 CI 守卫集合。

   用法：
     node bin/guard.mjs --config guard.config.json
     node bin/guard.mjs --config guard.config.json --record    # 记录当前版本号基线
     node bin/guard.mjs --config guard.config.json --only css-min-sync,asset-version

   任何一条不过就 exit 1，可直接放进 CI。 */

import { loadConfig } from "../lib/util.mjs";
import { checkCssMinSync } from "../lib/css-min-sync.mjs";
import { checkAssetVersion } from "../lib/asset-version.mjs";
import { checkHtmlSymbols } from "../lib/html-symbols.mjs";
import { checkAnchorLinks } from "../lib/anchor-links.mjs";
import { checkListConsistency } from "../lib/list-consistency.mjs";
import { checkDeadCss } from "../lib/dead-css.mjs";

const args = process.argv.slice(2);
const get = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const configPath = get("--config", "guard.config.json");
const record = args.includes("--record");
const only = (get("--only", "") || "").split(",").filter(Boolean);

const cfg = loadConfig(configPath);

const checks = [
  ["css-min-sync", () => checkCssMinSync(cfg)],
  ["asset-version", () => checkAssetVersion(cfg, record)],
  ["html-symbols", () => checkHtmlSymbols(cfg)],
  ["anchor-links", () => checkAnchorLinks(cfg)],
  ["list-consistency", () => checkListConsistency(cfg)],
  ["dead-css", () => checkDeadCss(cfg)],
];

let total = 0;
for (const [name, fn] of checks) {
  if (only.length && !only.includes(name)) continue;
  try {
    total += fn();
  } catch (e) {
    console.log("FAIL  " + name + "  (threw) " + e.message);
    total += 1;
  }
}

console.log("");
if (total === 0) {
  console.log("all checks passed");
  process.exit(0);
}
console.log(total + " problem(s) found");
process.exit(1);
