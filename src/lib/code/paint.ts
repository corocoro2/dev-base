// 見本のコードに色を付ける。文字は1つも足し引きしない（コピーは textContent を読むので、そのまま持ち帰れる）
//   t：要素名・セレクタ  a：属性名・プロパティ名  s：値  c：注釈

type Kind = "t" | "a" | "s" | "c" | "";
export type Piece = [Kind, string];

const HTML =
  /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][\w-]*|\/?>)|("[^"]*"|'[^']*')|([^\s=<>"'/]+)|([\s=/<]+)/g;

function html(code: string): Piece[] {
  const out: Piece[] = [];
  let inTag = false;
  for (const m of code.matchAll(HTML)) {
    const [all, note, tag, str, word] = m;
    if (note) out.push(["c", all]);
    else if (tag && (inTag || tag !== ">")) {
      inTag = !tag.endsWith(">");
      out.push(["t", all]);
    } else if (inTag && str) out.push(["s", all]);
    else if (inTag && word) out.push(["a", all]);
    else out.push(["", all]);
  }
  return out;
}

// 引用符と url() の中の ; や { では切らない
const CSS =
  /(\/\*[\s\S]*?\*\/)|([{};])|(\s+)|((?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)]*\)|(?!\/\*)[^{};"'])+|["'])/g;

function css(code: string): Piece[] {
  const parts = [...code.matchAll(CSS)];
  const out: Piece[] = [];
  parts.forEach((m, i) => {
    const [all, note, , , text] = m;
    if (note) out.push(["c", all]);
    else if (!text) out.push(["", all]);
    else {
      const end = parts.slice(i + 1).find((p) => p[2] || p[4]);
      const colon = text.indexOf(":");
      if (end?.[2] === "{" || text.startsWith("@") || colon === -1) out.push(["t", all]);
      else out.push(["a", text.slice(0, colon)], ["", ":"], ["s", text.slice(colon + 1)]);
    }
  });
  return out;
}

/** 種類ごとに分ける。隣り合う同じ種類は1つにまとめ、要素の数を減らす */
export function pieces(code: string, lang: "html" | "css"): Piece[] {
  const out: Piece[] = [];
  for (const [k, s] of lang === "html" ? html(code) : css(code)) {
    const last = out[out.length - 1];
    if (last && last[0] === k) last[1] += s;
    else if (s) out.push([k, s]);
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const paint = (code: string, lang: "html" | "css") =>
  pieces(code, lang)
    .map(([k, s]) => (k ? `<i class="${k}">${esc(s)}</i>` : esc(s)))
    .join("");
