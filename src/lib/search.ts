// 言葉で探す（pages/search）：見本ごとの検索用の文字列と、照らし合わせ。
// 解釈は挟まない：分類の名前・読み・定義、番号、客観属性、見本の中に実際に出てくる文字だけを使う

/** 比べやすい形にそろえる：全角半角・大文字小文字・カタカナとひらがなの違いを無くす */
export function normalizeText(s: string): string {
  return (
    s
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
      // のばす音の有無（ユーザ・ユーザー）と、語の間の「・」は区別しない
      .replace(/(?<=[ぁ-ん])ー/g, "")
      .replace(/[\s・]+/g, " ")
      .trim()
  );
}

/** 見本の HTML から、画面に出る文字と読み上げの名前（aria-label・alt・placeholder）を取り出す */
export function visibleText(html: string): string {
  const attrs = [...html.matchAll(/\s(?:aria-label|alt|placeholder|value)="([^"]*)"/g)].map(
    (m) => m[1],
  );
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
  return [text, ...attrs].join(" ");
}

/** 言葉（空白区切り）がすべて含まれていれば合う。空なら合わない */
export function matches(haystack: string, query: string): boolean {
  const terms = normalizeText(query).split(" ").filter(Boolean);
  return terms.length > 0 && terms.every((t) => haystack.includes(t));
}

/** 番号ではなく言葉が入っているか（番号で移動の入力欄で、検索に回すかどうか） */
export function isWords(input: string): boolean {
  return /[^\d\s\-ー－.・/]/.test(input.normalize("NFKC").trim());
}
