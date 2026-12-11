/* 极简通配：只支持 ** / * / ?，够静态站用，不引依赖。
   Minimal glob: supports **, * and ?. No dependencies. */

export function globToRegExp(pattern) {
  let re = "";
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === "*") {
      if (pattern[i + 1] === "*") {
        i++;
        if (pattern[i + 1] === "/") { i++; re += "(?:.*/)?"; }
        else { re += ".*"; }
      } else {
        re += "[^/]*";
      }
    } else if (c === "?") {
      re += "[^/]";
    } else if (".+^${}()|[]\\".includes(c)) {
      re += "\\" + c;
    } else {
      re += c;
    }
  }
  return new RegExp("^" + re + "$");
}

export function normalize(p) {
  return String(p).replace(/\\/g, "/");
}

export function matchAny(file, patterns) {
  const f = normalize(file);
  return patterns.some((p) => globToRegExp(normalize(p)).test(f));
}
