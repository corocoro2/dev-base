// ビルド結果の予算検査：ページごとに読み込む JS の gzip 合計（要件 §9：15KB 以下）と、ラスター画像が無いこと
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const DIST = "dist";
const JS_BUDGET = 15 * 1024;
// 要件 §9.2 の 15KB は「カタログ画面」の上限。道具の画面（プレビュー・書き出し）は別枠
const TOOL_BUDGET = 30 * 1024;
const TOOL = /^(preview|export)\//;
const base = (process.env.PUBLIC_BASE ?? "/").replace(/\/$/, "");
const walk = (d) =>
  readdirSync(d).flatMap((f) =>
    statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)],
  );
const files = walk(DIST);
let failed = false;

for (const f of files.filter((f) => /\.(png|jpe?g|gif|webp|avif)$/i.test(f))) {
  console.error(`ラスター画像は使わない方針です: ${relative(DIST, f)}`);
  failed = true;
}
for (const html of files.filter((f) => f.endsWith(".html"))) {
  const src = readFileSync(html, "utf8");
  const scripts = [...src.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
  // 静的な import でつながる分割ファイルも数える（動的 import はそのページで必要になったときだけなので数えない）
  const seen = new Set();
  const visit = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const code = readFileSync(path, "utf8");
    for (const m of code.matchAll(
      /(?:^|[;}\s])(?:import|export)\s*(?:[\w$*{},\s]+from\s*)?["']([^"']+\.js)["']/g,
    ))
      visit(join(dirname(path), m[1]));
  };
  for (const s of scripts) visit(join(DIST, s.replace(base, "").replace(/^\//, "")));
  let total = 0;
  for (const path of seen) total += gzipSync(readFileSync(path)).length;
  const kb = (total / 1024).toFixed(2);
  const ok = total <= (TOOL.test(relative(DIST, html)) ? TOOL_BUDGET : JS_BUDGET);
  if (!ok) failed = true;
  console.log(`${ok ? "OK " : "NG "} ${relative(DIST, html)}  JS ${kb}KB (gzip)`);
}
process.exit(failed ? 1 : 0);
