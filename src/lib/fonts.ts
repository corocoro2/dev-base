// 書体の見本の小さな決まりごと（ブラウザ側からも読むので、カタログ本体は取り込まない）

/** 書体分類ごとの代わりの書体（書体が読めないときに使う総称） */
export function fontFallback(typeface: string): string {
  return typeface === "明朝" || typeface === "筆文字" ? "serif" : "sans-serif";
}

const LABELS = { yes: "可", no: "不可", conditional: "条件付き", unknown: "不明" } as const;
export function permissionLabel(p: keyof typeof LABELS): string {
  return LABELS[p];
}

/** 持ち帰る CSS（書体の指定） */
export function fontFamilyCss(family: string, typeface: string): string {
  return `font-family: "${family}", ${fontFallback(typeface)};`;
}
