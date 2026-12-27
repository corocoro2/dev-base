// フォントの書き出し：フォントの見本（catalog/categories/font）が使う書体を、@fontsource から public/fonts へ写す。
// - woff2 だけを写す（古い woff は使わない）
// - 文字範囲（unicode-range）ごとに分かれたまま写すので、ブラウザは表示する文字の分だけ読み込む
// - 一覧の見本の文だけを描く小さな CSS（<書体>.sample.css）も作る。自由入力が始まったら全体の CSS に切り替える
// - 書き出し先は .gitignore 済み。ビルドと開発の前に毎回作り直す
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import subsetFont from "subset-font";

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
  // 組んだページ用：見本の書体（字を絞ったもの・samples.css）と混ざらないよう、頭に B を付けた別の名前にする
  writeFileSync(
    join(OUT, `${pkg}.all.css`),
    `${css.join("\n").replace(/font-family:\s*'/g, "font-family: 'B ")}\n`,
  );
  writeFileSync(join(OUT, `${pkg}.sample.css`), `${sample.join("\n")}\n`);
}

// 見本（組んだ部品や紙面）が使う書体：使う見本の文字だけに絞る。端末に書体が無くても同じ形で出る。
// ブラウザは、その書体を使う見本がある画面でだけ読み込む。すべて OFL（出典はフォント出典のページ）
/** 書体の名前 → @fontsource の名前と、太さ（元の太さ・CSS で当てる範囲） */
const SAMPLE_FONTS = JSON.parse(readFileSync("src/lib/sample-fonts.json", "utf8"));
const CATS = "catalog/categories";
const BASE =
  "0123456789０１２３４５６７８９ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz、。・ー「」（）¥,.-:/ ";
const used = new Map(Object.keys(SAMPLE_FONTS).map((f) => [f, new Set()]));
for (const cat of readdirSync(CATS)) {
  if (!existsSync(join(CATS, cat, "items"))) continue;
  for (const id of readdirSync(join(CATS, cat, "items"))) {
    const dir = join(CATS, cat, "items", id);
    if (!existsSync(join(dir, "style.css"))) continue;
    const css = readFileSync(join(dir, "style.css"), "utf8");
    const html = readFileSync(join(dir, "markup.html"), "utf8");
    for (const [family, chars] of used) {
      if (!css.includes(`"${family}"`)) continue;
      for (const ch of BASE) chars.add(ch);
      for (const ch of html.replace(/<[^>]*>/g, "")) chars.add(ch);
      // 擬似要素の文字：content の直書きと、attr() で写す data-*
      for (const m of css.matchAll(/content:\s*"([^"]*)"/g)) for (const ch of m[1]) chars.add(ch);
      for (const m of html.matchAll(/data-[a-z]+="([^"]*)"/g)) for (const ch of m[1]) chars.add(ch);
    }
  }
}
const faces = [];
let bytes = 0;
for (const [family, chars] of used) {
  if (chars.size === 0) continue;
  const { package: pkg, weights } = SAMPLE_FONTS[family];
  for (const [weight, range] of weights) {
    for (const [part, cps, unicode] of [
      ["japanese", [...chars].filter((c) => c > "\u00ff"), "U+2000-ffff"],
      ["latin", [...chars].filter((c) => c <= "\u00ff"), "U+20-ff"],
    ]) {
      const file = join(
        "node_modules/@fontsource",
        pkg,
        "files",
        `${pkg}-${part}-${weight}-normal.woff2`,
      );
      const out = await subsetFont(readFileSync(file), cps.join(""), { targetFormat: "woff2" });
      const name = `sample-${pkg}-${part}-${weight}.woff2`;
      writeFileSync(join(OUT, name), out);
      bytes += out.length;
      faces.push(
        `@font-face{font-family:"${family}";font-weight:${range};font-display:swap;src:url(./${name}) format("woff2");unicode-range:${unicode}}`,
      );
    }
  }
}
writeFileSync(join(OUT, "samples.css"), `${faces.join("\n")}\n`);
console.log(`見本の書体: ${faces.length / 2} 種・${Math.round(bytes / 1024)}KB`);
console.log(`fonts: ${files} 個の woff2 を ${OUT} へ`);
