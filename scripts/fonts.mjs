// フォントの書き出し：フォントの見本（catalog/categories/font）が使う書体を、@fontsource から public/fonts へ写す。
// - woff2 だけを写す（古い woff は使わない）
// - 文字範囲（unicode-range）ごとに分かれたまま写すので、ブラウザは表示する文字の分だけ読み込む
// - 一覧の見本の文だけを描く小さな CSS（<書体>.sample.css）も作る。自由入力が始まったら全体の CSS に切り替える
// - 書き出し先は .gitignore 済み。ビルドと開発の前に毎回作り直す
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ITEMS = "catalog/categories/font/items";
const specimen = JSON.parse(readFileSync("src/lib/specimen.json", "utf8"));
/** 一覧に出す文の文字（空白を除く） */
const sampleChars = [
  ...new Set([...`${specimen.big}${specimen.line}`].filter((c) => c.trim())),
].map((c) => c.codePointAt(0));

/** unicode-range（U+XXXX, U+XXXX-YYYY, U+4??）に文字が入るか */
function covers(range, cp) {
  return range.split(",").some((part) => {
    const r = part.trim().replace(/^U\+/i, "");
    if (r.includes("?")) {
      const lo = Number.parseInt(r.replaceAll("?", "0"), 16);
      const hi = Number.parseInt(r.replaceAll("?", "f"), 16);
      return cp >= lo && cp <= hi;
    }
    const [a, b = a] = r.split("-");
    return cp >= Number.parseInt(a, 16) && cp <= Number.parseInt(b, 16);
  });
}
const OUT = "public/fonts";

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

let files = 0;
for (const dir of readdirSync(ITEMS)) {
  if (dir.startsWith(".")) continue;
  const item = JSON.parse(readFileSync(join(ITEMS, dir, "item.json"), "utf8"));
  const pkg = String(item.params.package);
  const src = join("node_modules/@fontsource", pkg);
  mkdirSync(join(OUT, pkg), { recursive: true });
  const css = [];
  const sample = [];
  for (const w of item.params.weights) {
    const text = readFileSync(join(src, `${w}.css`), "utf8")
      // woff の指定を外して woff2 だけにする
      .replace(/,\s*url\([^)]+\.woff\) format\('woff'\)/g, "")
      .replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, f) => {
        copyFileSync(join(src, "files", f), join(OUT, pkg, f));
        files++;
        return `url(./${pkg}/${f})`;
      });
    css.push(text);
    // 一覧用：見本の文の文字を含む @font-face だけ（いちばん細い太さだけ）
    if (w === item.params.weights[0])
      for (const block of text.match(/@font-face\s*{[^}]*}/g) ?? []) {
        const range = block.match(/unicode-range:\s*([^;]+);/)?.[1];
        if (!range || sampleChars.some((cp) => covers(range, cp))) sample.push(block);
      }
  }
  writeFileSync(join(OUT, `${pkg}.css`), `${css.join("\n")}\n`);
  writeFileSync(join(OUT, `${pkg}.sample.css`), `${sample.join("\n")}\n`);
}
console.log(`fonts: ${files} 個の woff2 を ${OUT} へ`);
