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
/** スクロールに結びつけた動き（animation-timeline: scroll() / view()）か。長さは時間でなくスクロール量で決まる */
export function isScrollLinked(css: string): boolean {
  return /animation-timeline\s*:\s*(scroll|view)\(/.test(css);
}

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

const timeOrEase =
  /^(-?\d*\.?\d+m?s|ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|steps\(.*|cubic-bezier\(.*|allow-discrete|normal)$/;

/** transition で動かすプロパティ名（省略形・個別指定の両方）。all は "all" として返す */
export function transitionProperties(css: string): string[] {
  const out: string[] = [];
  const add = (p: string) => {
    if (p && !out.includes(p)) out.push(p);
  };
  for (const [, prop, value = ""] of css.matchAll(
    /(?:^|[;{\s])(transition|transition-property)\s*:\s*([^;}]+)/g,
  )) {
    // 関数の中のカンマで切らない
    const parts = value.split(/,(?![^(]*\))/);
    for (const part of parts) {
      const first = part.trim().split(/\s+/)[0] ?? "";
      if (prop === "transition-property") add(first);
      else if (first && !timeOrEase.test(first)) add(first);
      else if (
        first &&
        prop === "transition" &&
        part
          .trim()
          .split(/\s+/)
          .every((t) => timeOrEase.test(t))
      )
        add("all");
    }
  }
  return out;
}

/** 動かすプロパティ（keyframes と transition の和）。独自プロパティ・接頭辞つきと、途中の速さの指定は除く */
export function motionProperties(css: string): string[] {
  return [...new Set([...keyframeProperties(css), ...transitionProperties(css)])].filter(
    (p) => !p.startsWith("-") && p !== "animation-timing-function",
  );
}
