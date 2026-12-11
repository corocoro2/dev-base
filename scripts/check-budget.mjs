// ビルド結果の予算検査：ページごとに読み込む JS の gzip 合計（要件 §9：15KB 以下）と、ラスター画像が無いこと
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const DIST = "dist";
const JS_BUDGET = 15 * 1024;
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
  let total = 0;
  for (const s of scripts) {
    const path = join(DIST, s.replace(base, "").replace(/^\//, ""));
    total += gzipSync(readFileSync(path)).length;
  }
  const kb = (total / 1024).toFixed(2);
  const ok = total <= JS_BUDGET;
  if (!ok) failed = true;
  console.log(`${ok ? "OK " : "NG "} ${relative(DIST, html)}  JS ${kb}KB (gzip)`);
}
process.exit(failed ? 1 : 0);
