// ずっと続く動き（animation の infinite）が、全体の決まりで止められるか確かめる（app/design/motion.css。2026-11-30 オーナー）。
// infinite を書いた規則に animation-play-state: var(--ambient-state, running) が無ければ落とす。
// 使い方: node scripts/check-ambient-motion.ts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const cssFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith(".css") ? [path] : [];
  });

const missing: string[] = [];
for (const file of cssFiles("app")) {
  // コメントは、行の番号がずれないよう、改行を残して空白にする
  const css = readFileSync(file, "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    (comment) => comment.replace(/[^\n]/g, " "),
  );
  // 中かっこの中身（宣言の並び）ごとに見る。@keyframes の段は animation を書かないので当たらない
  for (const match of css.matchAll(/([^{};]*)\{([^{}]*)\}/g)) {
    const [, selector = "", body = ""] = match;
    const infinite =
      /(^|;)\s*animation(-iteration-count)?\s*:[^;]*\binfinite\b/.test(body);
    if (
      infinite &&
      !/animation-play-state\s*:\s*var\(--ambient-state\b/.test(body)
    ) {
      const start = match.index + selector.length - selector.trimStart().length;
      const line = css.slice(0, start).split("\n").length;
      missing.push(`${file}:${line} ${selector.trim()}`);
    }
  }
}
if (missing.length > 0) {
  console.error(
    "ずっと続く動きに animation-play-state: var(--ambient-state, running) がありません（app/design/motion.css）:",
  );
  for (const place of missing) console.error(`  ${place}`);
  process.exit(1);
}
