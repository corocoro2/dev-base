// 書き出す中身。すべて ExportModel から作る（AI の API は使わず、決まった文面に値を差し込む）

import { rgb255 } from "../color/wcag";
import { permissionLabel } from "../fonts";
import { colorLabel, type ExportModel, VERDICT_LABEL } from "./model";

const r2 = (v: number) => (Math.floor(v * 100) / 100).toFixed(2);
const SITE = "dev-base カタログ";

// —— tokens.css ——
export function toTokensCss(m: ExportModel): string {
  const L: string[] = [];
  L.push(`/* デザイン定義 tokens.css（${SITE}で書き出し ${m.date}）`);
  L.push("   色・書体・数値の CSS 変数です。カタログの見本の HTML / CSS は --dc-* を読むので、");
  L.push("   この1枚を読み込めば、見本をプレビューと同じ色で使えます。 */");
  L.push(":root {");
  L.push("  /* 色 */");
  for (const c of m.colors) {
    const note =
      c.origin === "favorite" ? c.no : c.origin === "default" ? "既定の色" : "自動で補った色";
    L.push(`  --color-${c.name}: ${c.hex}; /* ${c.label}・${note} */`);
  }
  if (m.fonts.length) {
    L.push("");
    L.push("  /* 書体（書体のファイルは含みません。下の「書体の読み込み」を参照） */");
    for (const f of m.fonts) L.push(`  --font-${f.role}: ${f.stack}; /* ${f.label}・${f.no} */`);
  }
  if (m.tokens.length) {
    L.push("");
    L.push("  /* 数値 */");
    for (const t of m.tokens)
      for (const [name, v] of t.css) L.push(`  ${name}: ${v}; /* ${t.categoryName}・${t.no} */`);
  }
  L.push("");
  L.push("  /* カタログの見本が読む変数との対応 */");
  for (const [dc, c] of [
    ["surface", "bg"],
    ["ink", "ink"],
    ["main", "main"],
    ["on-main", "on-main"],
    ["sub", "accent"],
    ["soft", "soft"],
    ["line", "line"],
    ["mute", "mute"],
  ])
    L.push(`  --dc-${dc}: var(--color-${c});`);
  L.push("}");
  L.push("");
  L.push("body {");
  L.push("  background: var(--color-bg);");
  L.push("  color: var(--color-ink);");
  if (m.fonts.some((f) => f.role === "body")) L.push("  font-family: var(--font-body);");
  L.push("}");
  if (m.fonts.some((f) => f.role === "head")) {
    L.push("h1,");
    L.push("h2,");
    L.push("h3 {");
    L.push("  font-family: var(--font-head);");
    L.push("}");
  }
  if (m.fonts.length) {
    L.push("");
    L.push(
      "/* 書体の読み込み：ライセンスを確かめたうえで、自分のサイトに置いて @font-face で読み込んでください",
    );
    for (const f of m.fonts)
      L.push(`   ${f.family}：${f.font?.license ?? "ライセンス未確認"}　${f.font?.source ?? ""}`);
    L.push("*/");
  }
  return `${L.join("\n")}\n`;
}

// —— tokens.json（W3C Design Tokens 2025.10） ——
function dtcgColor(hex: string, description: string) {
  const [r, g, b] = rgb255(hex);
  return {
    $type: "color",
    $value: {
      colorSpace: "srgb",
      components: [r / 255, g / 255, b / 255].map((v) => Math.round(v * 10000) / 10000),
      hex,
    },
    $description: description,
  };
}
export function toTokensJson(m: ExportModel): string {
  const color: Record<string, unknown> = {};
  for (const c of m.colors)
    color[c.name] = dtcgColor(
      c.hex,
      `${c.label}（${c.origin === "favorite" ? c.no : c.origin === "default" ? "既定の色" : "自動で補った色"}）`,
    );
  const out: Record<string, unknown> = {
    $description: `デザイン定義（${SITE}で書き出し ${m.date}）`,
    color,
  };
  if (m.fonts.length) {
    const font: Record<string, unknown> = {};
    for (const f of m.fonts)
      font[f.role] = {
        $type: "fontFamily",
        $value: [f.family, f.stack.split(", ").at(-1)],
        $description: `${f.label}（${f.no}）${f.font ? `・${f.font.license}` : ""}`,
      };
    out.font = font;
  }
  const groups: Record<string, Record<string, unknown>> = {};
  for (const t of m.tokens)
    for (const [name, v] of t.dtcg) {
      const g = name.split("-")[0] as string;
      groups[g] ??= {};
      (groups[g] as Record<string, unknown>)[name.slice(g.length + 1)] = {
        ...v,
        $description: `${t.categoryName}（${t.no}）`,
      };
    }
  Object.assign(out, groups);
  if (m.print) {
    // DTCG の寸法は px と rem だけなので、紙の値は数値＋単位の説明で持つ
    const mm = (v: number, d: string) => ({
      $type: "number",
      $value: v,
      $description: `${d}（mm）`,
      $extensions: { "dev-base": { unit: "mm" } },
    });
    const print: Record<string, unknown> = {
      $description: "紙の値（単位は各トークンの説明を参照）",
      paper: {
        width: mm(m.print.width, "仕上がりの幅"),
        height: mm(m.print.height, "仕上がりの高さ"),
        bleed: mm(m.print.bleed, "塗り足し"),
        safe: mm(m.print.safe, "安全域（仕上がり線から内側）"),
      },
    };
    for (const t of m.tokens)
      for (const [name, v, unit] of t.print)
        print[name] = {
          $type: "number",
          $value: v,
          $description: `${t.categoryName}（${t.no}・${unit}）`,
          $extensions: { "dev-base": { unit } },
        };
    out.print = print;
  }
  return `${JSON.stringify(out, null, 2)}\n`;
}

// —— 定義書（Markdown と画面の両方に使う形） ——
export type Block =
  | { p: string }
  | { list: string[] }
  | { table: { head: string[]; rows: string[][] } }
  | { code: { lang: string; text: string } };
export interface DocSection {
  h: string;
  blocks: Block[];
}
export interface Doc {
  title: string;
  meta: [string, string][];
  sections: DocSection[];
}

const originLabel = (o: string, no?: string) =>
  o === "favorite" ? (no ?? "") : o === "default" ? "既定の色" : "自動で補った色";

export function toDoc(m: ExportModel): Doc {
  const sections: DocSection[] = [];
  sections.push({
    h: "色",
    blocks: [
      {
        table: {
          head: ["役割", "CSS 変数", "色", "RGB", "出どころ"],
          rows: m.colors.map((c) => [
            c.label,
            `--color-${c.name}`,
            c.hex,
            rgb255(c.hex).join(", "),
            originLabel(c.origin, c.no),
          ]),
        },
      },
    ],
  });
  const ok = m.checks.filter((c) => c.verdict !== "no");
  const ng = m.checks.filter((c) => c.verdict === "no");
  sections.push({
    h: "使ってよい組み合わせ・避ける組み合わせ",
    blocks: [
      {
        p: "文字と下の色のコントラスト比（WCAG 2.2）。本文は 4.5 以上、大きな文字（約 24px 以上、太字なら約 19px 以上）と線・図形は 3 以上。",
      },
      {
        table: {
          head: ["組み合わせ", "比", "判定"],
          rows: m.checks.map((c) => [c.label, r2(c.ratio), VERDICT_LABEL[c.verdict]]),
        },
      },
      ...(ng.length
        ? [
            {
              list: ng.map(
                (c) =>
                  `${colorLabel(c.fg)}（${hexOf(m, c.fg)}）は${colorLabel(c.bg)}の上の文字に使わない（${r2(c.ratio)}）`,
              ),
            },
          ]
        : ok.length
          ? [{ p: "避ける組み合わせはありません。" }]
          : []),
    ],
  });
  if (m.fonts.length)
    sections.push({
      h: "書体",
      blocks: [
        {
          table: {
            head: ["役割", "書体", "太さ", "名前・番号", "ライセンス", "出典"],
            rows: m.fonts.map((f) => [
              f.label,
              f.family,
              f.weights.join(" / "),
              f.no,
              f.font?.license ?? "未確認",
              f.font?.source ?? "",
            ]),
          },
        },
        {
          table: {
            head: [
              "書体",
              "Web",
              "印刷",
              "PDF 埋め込み",
              "ロゴ",
              "アウトライン化",
              "グッズ",
              "再配布",
            ],
            rows: m.fonts.flatMap((f) =>
              f.font
                ? [
                    [
                      f.family,
                      ...(
                        [
                          "web",
                          "print",
                          "pdfEmbed",
                          "logo",
                          "outline",
                          "goods",
                          "redistribute",
                        ] as const
                      ).map((k) => permissionLabel((f.font?.[k] ?? "unknown") as "yes")),
                    ],
                  ]
                : [],
            ),
          },
        },
        {
          p: "使う前に、出典のライセンス本文で条件を確かめてください（この表は確認日時点の要約です）。",
        },
      ],
    });
  if (m.tokens.length)
    sections.push({
      h: "数値",
      blocks: [
        {
          table: {
            head: ["分類", "CSS 変数", "値", ...(m.print ? ["紙"] : []), "名前・番号"],
            rows: m.tokens.flatMap((t) =>
              t.css.map(([name, v], i) => [
                t.categoryName,
                name,
                v,
                ...(m.print ? [t.print[i] ? `${t.print[i]?.[1]}${t.print[i]?.[2]}` : "—"] : []),
                t.no,
              ]),
            ),
          },
        },
      ],
    });
  if (m.parts.length)
    sections.push({
      h: "部品",
      blocks: [
        {
          table: {
            head: ["枠", "名前・番号", "分類", "選び方"],
            rows: m.parts.map((p) => [
              p.label,
              p.no,
              p.categoryName,
              p.fromFavorites ? "お気に入り" : "既定（分類の最初の見本）",
            ]),
          },
        },
      ],
    });
  if (m.print)
    sections.push({
      h: "紙の仕様",
      blocks: [
        {
          table: {
            head: ["項目", "値"],
            rows: [
              ["仕上がり", `${m.print.width} × ${m.print.height} mm（A4 縦）`],
              [
                "塗り足し",
                `${m.print.bleed} mm（作る大きさ ${m.print.width + m.print.bleed * 2} × ${m.print.height + m.print.bleed * 2} mm）`,
              ],
              ["安全域", `仕上がり線から内側 ${m.print.safe} mm。文字と大事な絵はこの内側に置く`],
              ["色", "上の表は RGB の値。CMYK の値は印刷会社と相談して決める"],
              [
                "書体",
                "PDF に埋め込むか、アウトライン化する（書体の表の「PDF 埋め込み」「アウトライン化」を確認）",
              ],
            ],
          },
        },
        {
          list: [
            "ブラウザで保存した PDF は RGB なので、入稿用ではありません（校正・確認用）",
            "入稿は Illustrator・InDesign などで、印刷会社の指定（色の形式・トンボ・解像度）に合わせて作る",
            "写真は実寸で 300〜350 ppi を目安にする",
          ],
        },
      ],
    });
  if (m.refs.length)
    sections.push({
      h: "参考にした見本",
      blocks: [{ list: m.refs.map((r) => `${r.cat}：${r.name} ${r.no}`) }],
    });
  return {
    title: "デザイン定義書",
    meta: [
      ["書き出した日", m.date],
      ["媒体", m.media === "web" ? `Web（${m.templateName}）` : `紙（${m.templateName}）`],
      ["選んだ内容の URL", m.shareUrl],
    ],
    sections,
  };
}

function hexOf(m: ExportModel, role: string): string {
  return m.colors.find((c) => c.role === role)?.hex ?? "";
}

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
export function docToMarkdown(d: Doc): string {
  const L: string[] = [`# ${d.title}`, ""];
  for (const [k, v] of d.meta) L.push(`- ${k}：${v}`);
  d.sections.forEach((s, i) => {
    L.push("", `## ${i + 1}. ${s.h}`, "");
    for (const b of s.blocks) {
      if ("p" in b) L.push(b.p, "");
      else if ("list" in b) L.push(...b.list.map((x) => `- ${x}`), "");
      else if ("table" in b) {
        L.push(`| ${b.table.head.map(cell).join(" | ")} |`);
        L.push(`|${b.table.head.map(() => "---").join("|")}|`);
        for (const r of b.table.rows) L.push(`| ${r.map(cell).join(" | ")} |`);
        L.push("");
      } else L.push(`\`\`\`${b.code.lang}`, b.code.text, "```", "");
    }
  });
  return `${L.join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trimEnd()}\n`;
}

// —— AI 向け指示文 ——
export function toAiPrompt(m: ExportModel): string {
  const L: string[] = [];
  const what = m.media === "web" ? "Web ページ" : "A4 縦の紙面（印刷用の HTML / CSS）";
  L.push(`次のデザイン定義に従って、${what}の HTML と CSS を書いてください。`);
  L.push("");
  L.push("## 色（CSS 変数で使う）");
  for (const c of m.colors) L.push(`- --color-${c.name}: ${c.hex}（${c.label}）`);
  L.push("");
  L.push("## 守ること");
  L.push("- 色は上の CSS 変数だけを使い、ほかの色を足さない");
  for (const c of m.checks.filter((x) => x.verdict === "no"))
    L.push(
      `- --color-${nameOf(m, c.fg)} は --color-${nameOf(m, c.bg)} の上の文字に使わない（コントラスト比 ${r2(c.ratio)}、3 未満）`,
    );
  for (const c of m.checks.filter((x) => x.verdict === "large"))
    L.push(
      `- --color-${nameOf(m, c.fg)} を --color-${nameOf(m, c.bg)} の上で使うのは、大きな文字と線だけ（${r2(c.ratio)}）`,
    );
  if (m.fonts.length) {
    for (const f of m.fonts)
      L.push(`- ${f.label}の書体は ${f.stack}（太さ ${f.weights.join(" / ")}）`);
  }
  if (m.tokens.length)
    L.push(
      `- 余白・角丸・線・影・文字サイズは次の変数から選ぶ：${m.tokens.flatMap((t) => t.css.map(([n]) => n)).join(", ")}`,
    );
  L.push("- 動きを付けるときは、prefers-reduced-motion: reduce で止める");
  L.push("- 文章は仮のものにし、実在の会社名・人名・連絡先は入れない");
  if (m.print) {
    L.push(
      `- 紙は仕上がり ${m.print.width} × ${m.print.height} mm、塗り足し ${m.print.bleed} mm、文字は仕上がり線から ${m.print.safe} mm 内側に置く`,
    );
    L.push("- 単位は mm と pt を使う（@page { size: A4; margin: 0 }）");
  }
  L.push("");
  L.push("## CSS 変数（このまま :root に入れる）");
  L.push("```css");
  L.push(toTokensCss(m).trimEnd());
  L.push("```");
  if (m.parts.length) {
    L.push("");
    L.push("## 参考にする部品（形と考え方を参考にし、色は上の変数に置き換える）");
    for (const p of m.parts) {
      L.push("");
      L.push(`### ${p.label}（${p.no}）`);
      if (p.html) L.push("```html", p.html.trim(), "```");
      if (p.css) L.push("```css", p.css.trim(), "```");
    }
  }
  return `${L.join("\n")}\n`;
}
function nameOf(m: ExportModel, role: string): string {
  return m.colors.find((c) => c.role === role)?.name ?? role;
}

// —— ツール用の値一覧（Illustrator・InDesign・Canva で手入力する値。CSV） ——
const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export function toPrintCsv(m: ExportModel): string {
  const rows: string[][] = [["種類", "名前", "値", "R", "G", "B", "補足"]];
  for (const c of m.colors) {
    const [r, g, b] = rgb255(c.hex);
    rows.push(["色", c.label, c.hex, String(r), String(g), String(b), originLabel(c.origin, c.no)]);
  }
  for (const f of m.fonts)
    rows.push([
      "書体",
      f.label,
      f.family,
      "",
      "",
      "",
      `${f.weights.join("/")}・${f.font?.license ?? ""}`,
    ]);
  if (m.print) {
    rows.push(["紙", "仕上がり", `${m.print.width}×${m.print.height}mm`, "", "", "", "A4 縦"]);
    rows.push(["紙", "塗り足し", `${m.print.bleed}mm`, "", "", "", ""]);
    rows.push(["紙", "安全域", `${m.print.safe}mm`, "", "", "", "仕上がり線から内側"]);
  }
  for (const t of m.tokens)
    for (const [name, v, unit] of t.print)
      rows.push(["数値", t.categoryName, `${v}${unit}`, "", "", "", `${name}・${t.no}`]);
  // Excel で文字化けしないよう、先頭に BOM を付ける
  return `﻿${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
