/* 缓存版本号台账：改了文件就必须升 ?v=N。

   为什么需要它：静态站的资源通常用 `Cache-Control: immutable` 缓存一年，
   只要 URL 不变，浏览器**永远不会**再取新版 —— 你改了 style.css，用户看到的还是旧的。
   手改 URL 里的 ?v= 一定会漏（一个站几百个页面），所以这里用「文件内容哈希」记账：
   哈希变了而 ?v= 没变，就是红灯。

   Why: immutable caching + a hand-edited query string is a silent-stale-cache trap.
   The ledger stores a content hash per file; hash changed but ?v= unchanged is a failure. */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { resolveFrom, report } from "./util.mjs";

export function hashOf(absPath) {
  const buf = fs.readFileSync(absPath, "utf8");
  // 统一成 LF 再算哈希：Windows 工作区是 CRLF、CI 上 checkout 是 LF，
  // 不统一两边哈希不同，CI 会误报。
  return crypto.createHash("sha256").update(buf.replace(/\r\n/g, "\n")).digest("hex").slice(0, 12);
}

export function findVersion(html, file) {
  const escaped = file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = html.match(new RegExp(escaped + "\\?v=(\\d+)"));
  return m ? Number(m[1]) : null;
}

export function checkAssetVersion(cfg, record = false) {
  const assets = cfg.versionedAssets || [];
  const ledgerPath = resolveFrom(cfg.root, cfg.versionLedger || ".asset-version.json");
  const refFile = resolveFrom(cfg.root, cfg.versionRefFile || "index.html");
  const html = fs.readFileSync(refFile, "utf8");
  let ledger = {};
  try { ledger = JSON.parse(fs.readFileSync(ledgerPath, "utf8")); } catch (e) { ledger = {}; }

  const problems = [];
  const notes = [];
  const next = {};
  for (const asset of assets) {
    const abs = resolveFrom(cfg.root, asset);
    let hash;
    try { hash = hashOf(abs); } catch (e) { problems.push(asset + ": not readable (" + e.message + ")"); continue; }
    const v = findVersion(html, path.basename(asset));
    next[asset] = { v, hash };
    const old = ledger[asset];
    if (!old) { notes.push(asset + ": first record, v=" + v); continue; }
    if (old.hash === hash) { notes.push(asset + ": unchanged, v=" + v); continue; }
    if (old.v === v) {
      problems.push(asset + ": content changed but ?v= is still " + v + " — bump it, or browsers keep the stale copy forever");
      continue;
    }
    notes.push(asset + ": bumped v" + old.v + " -> v" + v);
  }
  const bad = report("asset-version", problems, notes);
  if (record) {
    fs.writeFileSync(ledgerPath, JSON.stringify(next, null, 2) + "\n", "utf8");
    console.log("      ledger written: " + path.relative(cfg.root, ledgerPath));
  }
  return bad;
}
