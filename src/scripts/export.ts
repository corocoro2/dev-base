// 書き出し（要件 §8）：お気に入りとプレビューの割り当てから、定義書などを組み立てて見せる・保存する
// すべてこのブラウザの中で作る。外へは送らない

import {
  buildModel,
  type ExportData,
  type ExportModel,
  type IndexEntry,
} from "../lib/export/model";
import {
  type Doc,
  docToMarkdown,
  toAiPrompt,
  toDoc,
  toPrintCsv,
  toTokensCss,
  toTokensJson,
} from "../lib/export/outputs";
import { DEFAULT_PICK, encodeShare } from "../lib/share";
import { FAV_KEY, PREVIEW_KEY, readList, readPicks } from "../lib/store";
import { currentDress } from "./dress";

type Key = "doc" | "css" | "json" | "ai" | "csv";
const FILES: Record<Key, { name: string; type: string }> = {
  doc: { name: "design-definition.md", type: "text/markdown" },
  css: { name: "tokens.css", type: "text/css" },
  json: { name: "tokens.json", type: "application/json" },
  ai: { name: "ai-instructions.md", type: "text/markdown" },
  csv: { name: "print-values.csv", type: "text/csv" },
};

const announce = (text: string) => {
  const el = document.getElementById("announce");
  if (el) el.textContent = text;
};

function readMedia(): "web" | "print" {
  try {
    const m = JSON.parse(localStorage.getItem(PREVIEW_KEY) ?? "null")?.media;
    return m === "print" ? "print" : "web";
  } catch {
    return "web";
  }
}
function writeMedia(media: "web" | "print"): void {
  try {
    const cur = JSON.parse(localStorage.getItem(PREVIEW_KEY) ?? "null") ?? {
      picks: {},
      overlays: { trim: true, bleed: false, safe: true },
    };
    localStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...cur, media }));
  } catch {
    // 保存できなくても続ける
  }
}

const isUrl = (s: string) => /^https?:\/\//.test(s);
const HEX = /^#[0-9a-f]{6}$/i;

function renderDoc(el: HTMLElement, d: Doc): void {
  const mk = (tag: string, text?: string) => {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const cellContent = (td: HTMLElement, text: string) => {
    if (isUrl(text)) {
      const a = mk("a", text) as HTMLAnchorElement;
      a.href = text;
      a.rel = "noopener noreferrer";
      td.append(a);
    } else if (HEX.test(text)) {
      const sw = mk("span");
      sw.className = "sw";
      sw.style.background = text;
      sw.setAttribute("aria-hidden", "true");
      td.append(sw, text);
    } else {
      td.textContent = text;
      if (text === "文字に使わない") td.className = "v-no";
    }
  };
  const out: HTMLElement[] = [mk("h1", d.title)];
  const dl = mk("dl");
  dl.className = "meta";
  for (const [k, v] of d.meta) {
    const dd = mk("dd");
    cellContent(dd, v);
    dl.append(mk("dt", k), dd);
  }
  out.push(dl);
  d.sections.forEach((s, i) => {
    out.push(mk("h2", `${i + 1}. ${s.h}`));
    for (const b of s.blocks) {
      if ("p" in b) out.push(mk("p", b.p));
      else if ("list" in b) {
        const ul = mk("ul");
        ul.append(...b.list.map((x) => mk("li", x)));
        out.push(ul);
      } else if ("table" in b) {
        const wrap = mk("div");
        wrap.className = "tw";
        // 狭い画面では横に送れるので、キーボードでも送れるようにする
        wrap.tabIndex = 0;
        wrap.setAttribute("role", "region");
        wrap.setAttribute("aria-label", `${s.h}の表`);
        const table = mk("table");
        const thead = mk("thead");
        const hr = mk("tr");
        hr.append(...b.table.head.map((x) => Object.assign(mk("th", x), { scope: "col" })));
        thead.append(hr);
        const tbody = mk("tbody");
        for (const r of b.table.rows) {
          const tr = mk("tr");
          tr.append(
            ...r.map((x) => {
              const td = mk("td");
              cellContent(td, x);
              return td;
            }),
          );
          tbody.append(tr);
        }
        table.append(thead, tbody);
        wrap.append(table);
        out.push(wrap);
      } else {
        const pre = mk("pre");
        pre.append(mk("code", b.code.text));
        out.push(pre);
      }
    }
  });
  el.replaceChildren(...out);
}

export function setupExport(): void {
  const raw = document.getElementById("export-data")?.textContent;
  const docEl = document.querySelector<HTMLElement>("[data-ex-doc]");
  if (!raw || !docEl) return;
  const data: ExportData = JSON.parse(raw);
  const idx = document.getElementById("item-index")?.textContent;
  const index = new Map<string, IndexEntry>(
    (idx ? (JSON.parse(idx) as (IndexEntry & { id: string })[]) : []).map((e) => [e.id, e]),
  );
  let media = readMedia();
  let texts = {} as Record<Key, string>;

  const render = () => {
    const favorites = readList(FAV_KEY);
    const picks = readPicks();
    const share = new URL("../favorites/", location.href);
    share.hash = encodeShare({ favorites, picks, dress: currentDress() }, DEFAULT_PICK);
    const shareUrl =
      favorites.length || Object.keys(picks).length ? share.href : "（お気に入りがまだありません）";
    const date = new Date().toLocaleDateString("sv-SE");
    const model: ExportModel = buildModel(data, { media, favorites, picks }, index, {
      date,
      shareUrl,
    });
    const doc = toDoc(model);
    texts = {
      doc: docToMarkdown(doc),
      css: toTokensCss(model),
      json: toTokensJson(model),
      ai: toAiPrompt(model),
      csv: toPrintCsv(model),
    };
    renderDoc(docEl, doc);
    for (const el of document.querySelectorAll<HTMLElement>("[data-ex-code]")) {
      const k = el.dataset.exCode as Key;
      // CSV の先頭の BOM は画面には出さない
      el.textContent = texts[k]?.replace(/^﻿/, "") ?? "";
    }
    document.documentElement.dataset.exShown = media;
    for (const b of document.querySelectorAll<HTMLElement>("[data-ex-media]"))
      b.setAttribute("aria-pressed", String(b.dataset.exMedia === media));
    const sum = document.querySelector("[data-ex-summary]");
    if (sum)
      sum.textContent = `お気に入り ${model.refs.length}件・${model.templateName}の割り当てから作成`;
  };

  document.addEventListener("click", async (e) => {
    const t = e.target as Element | null;
    const m = t?.closest<HTMLElement>("button[data-ex-media]")?.dataset.exMedia;
    if (m === "web" || m === "print") {
      media = m;
      writeMedia(m);
      render();
      return;
    }
    if (t?.closest("[data-ex-print]")) {
      window.print();
      return;
    }
    const dl = t?.closest<HTMLElement>("[data-ex-download]")?.dataset.exDownload as Key | undefined;
    if (dl && texts[dl] !== undefined) {
      const f = FILES[dl];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([texts[dl]], { type: `${f.type};charset=utf-8` }));
      a.download = f.name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      announce(`${f.name} を保存しました`);
      return;
    }
    const copyBtn = t?.closest<HTMLElement>("[data-ex-copy]");
    const cp = copyBtn?.dataset.exCopy as Key | undefined;
    if (copyBtn && cp && texts[cp] !== undefined) {
      try {
        await navigator.clipboard.writeText(texts[cp].replace(/^﻿/, ""));
        copyBtn.dataset.done = "";
        setTimeout(() => delete copyBtn.dataset.done, 1600);
        announce("コピーしました");
      } catch {
        announce("コピーできませんでした。中身を選んでコピーしてください");
      }
    }
  });
  addEventListener("storage", (e) => {
    if (e.key === FAV_KEY || e.key === PREVIEW_KEY) render();
  });
  render();
}
