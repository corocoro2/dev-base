// 見本の CSS から客観属性を取り出す（要件 §4.4）。人の解釈を挟まない数値・語だけを返す

/** "900ms" "1.2s" を ms に。読めなければ undefined */
export function toMs(v: string): number | undefined {
  const m = v.trim().match(/^(-?\d*\.?\d+)(ms|s)$/);
  if (!m) return undefined;
  const n = Number(m[1]);
  return m[2] === "s" ? n * 1000 : n;
}

const declRe =
  /(?:^|[;{\s])(animation|animation-duration|transition|transition-duration)\s*:\s*([^;}]+)/g;

/** animation / transition の長さ（遅延は含めない）の最大値。無ければ undefined */
export function durationMs(css: string): number | undefined {
  let max: number | undefined;
  for (const [, , value = ""] of css.matchAll(declRe)) {
    for (const part of value.split(",")) {
      // 省略形でも個別指定でも、最初の時間が長さ（省略形の2つ目は遅延）
      const times = part
        .trim()
        .split(/\s+/)
        .map(toMs)
        .filter((x): x is number => x !== undefined);
      const d = times[0];
      if (d !== undefined) max = Math.max(max ?? 0, d);
    }
  }
  return max;
}

/** @keyframes の中で動かしているプロパティ名（重複なし・出現順） */
export function keyframeProperties(css: string): string[] {
  const out: string[] = [];
  const kfRe = /@keyframes\s+[\w-]+\s*\{/g;
  for (const m of css.matchAll(kfRe)) {
    // 対応する閉じかっこまでを切り出す
    let depth = 1;
    let i = (m.index ?? 0) + m[0].length;
    const start = i;
    while (i < css.length && depth > 0) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
      i++;
    }
    const body = css.slice(start, i - 1);
    for (const [, prop] of body.matchAll(/([a-z-]+)\s*:/g))
      if (prop && !out.includes(prop)) out.push(prop);
  }
  return out;
}

/** 無限に繰り返すか */
export const isInfinite = (css: string): boolean => /\binfinite\b/.test(css);
