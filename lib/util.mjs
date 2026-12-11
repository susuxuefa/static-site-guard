/* 共用小工具：读配置、读文件、统一输出格式。
   Shared helpers: config loading, file reading, result formatting. */

import fs from "node:fs";
import path from "node:path";

export function loadConfig(configPath) {
  const abs = path.resolve(configPath);
  const cfg = JSON.parse(fs.readFileSync(abs, "utf8"));
  const root = path.dirname(abs);
  return { ...cfg, root };
}

export function resolveFrom(root, p) {
  return path.isAbsolute(p) ? p : path.join(root, p);
}

export function readText(root, rel) {
  try {
    return fs.readFileSync(resolveFrom(root, rel), "utf8");
  } catch (e) {
    return null;
  }
}

export function listFiles(root, dir, filter) {
  const abs = resolveFrom(root, dir);
  const out = [];
  const walk = (d) => {
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (e.name === "node_modules" || e.name === ".git") continue;
        walk(p);
      } else if (!filter || filter(e.name)) {
        out.push(path.relative(root, p).replace(/\\/g, "/"));
      }
    }
  };
  walk(abs);
  return out.sort();
}

export function report(name, problems, notes = []) {
  if (problems.length === 0) {
    console.log("PASS  " + name + (notes.length ? "  (" + notes.join("; ") + ")" : ""));
    return 0;
  }
  console.log("FAIL  " + name);
  for (const p of problems) console.log("      - " + p);
  for (const n of notes) console.log("      note: " + n);
  return problems.length;
}
