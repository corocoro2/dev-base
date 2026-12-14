// 「このサイトの作り」用：ソースの中の @made:<id> 〜 @made:end の範囲を抜き出す。
// 実際に動いているコードそのものを見せるので、説明とコードがずれない
export function excerpt(src: string, id: string): string {
  const lines = src.split("\n");
  const start = lines.findIndex(
    (l) =>
      l.includes(`@made:${id} `) ||
      l.trim().endsWith(`@made:${id}`) ||
      l.includes(`@made:${id} */`),
  );
  if (start < 0) throw new Error(`@made:${id} が見つかりません`);
  const end = lines.findIndex((l, i) => i > start && l.includes("@made:end"));
  if (end < 0) throw new Error(`@made:${id} の終わりが見つかりません`);
  const body = lines.slice(start + 1, end);
  const indent = Math.min(
    ...body.filter((l) => l.trim()).map((l) => /^ */.exec(l)?.[0].length ?? 0),
  );
  return body
    .map((l) => l.slice(indent))
    .join("\n")
    .trim();
}
