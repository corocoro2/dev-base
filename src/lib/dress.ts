// 見本の着せ替え：全部の見本が読む --dc-* を、選んだ色の組に差し替える（サイト自体の色は変えない）。
// 値はビルド時に計算し、ボタンの data 属性に入れて配る（ブラウザでは代入するだけ）
import type { Catalog } from "./catalog";
import { adjustForContrast, contrast, normalizeHex, oklch, WCAG } from "./color";
import { mixOklab } from "./color/wcag";
import { DRESS_ROLES } from "./dress-pack";
import { onColor } from "./preview";

export { DRESS_ROLES, unpackDress } from "./dress-pack";

export interface Scheme {
  bg: string;
  ink: string;
  main: string;
}

export interface DressPreset {
  /** 元にした見本の ID（URL にはこれだけ入れる） */
  id: string;
  /** 色札に塗る3色（明るい表示のとき） */
  chips: [string, string, string];
  vars: Record<string, string>;
  /** ページに埋める短い形（役割の順に「明るい6桁+暗い6桁」を . でつなぐ） */
  packed: string;
}

/** 文字の濃さを決めるときの台の色。明るい側は実際の台（tokens.css の --site-stage）より少し暗く取り、余裕を持たせる */
export const STAGE = { light: "#f2ece4", dark: "#17181b" } as const;

/** 単色から組を作るときの地と文字（サイトの既定と同じ） */
const BASE: { light: Omit<Scheme, "main">; dark: Omit<Scheme, "main"> } = {
  light: { bg: "#ffffff", ink: "#22252b" },
  dark: { bg: "#2a2b30", ink: "#ece7e0" },
};

/** 1つの表示（明るい／暗い）の役割ごとの色。文字に使う色は地とうすい地の両方で 4.5 を満たす */
export function resolveScheme(s: Scheme, stage: string): Record<string, string> {
  const bg = normalizeHex(s.bg);
  const ink = normalizeHex(s.ink);
  const soft = mixOklab(normalizeHex(s.main), 0.16, bg);
  // 見本は地（surface）・うすい地（soft）・サイトの台（stage）のどれの上にも載る
  const readable = (c: string) =>
    [bg, soft, stage].reduce((x, b) => adjustForContrast(x, b, WCAG.text), c);
  const main = readable(normalizeHex(s.main));
  const mute = readable(mixOklab(ink, 0.75, bg));
  return {
    main,
    "on-main": onColor(main),
    deep: mixOklab(main, 0.65, "#000000"),
    soft,
    surface: bg,
    ink,
    mute,
    line: mixOklab(ink, 0.3, bg),
  };
}

/** 明暗の組から CSS 変数（light-dark で両方を持つ） */
export function dressVars(light: Scheme, dark: Scheme): Record<string, string> {
  const l = resolveScheme(light, STAGE.light);
  const d = resolveScheme(dark, STAGE.dark);
  return Object.fromEntries(
    Object.keys(l).map((k) => [`--dc-${k}`, `light-dark(${l[k]}, ${d[k]})`]),
  );
}

/** 単色をメインにした組（暗い表示ではそのままでは沈む色を、明度だけ動かして読めるようにする） */
export function schemesFromMain(hex: string): { light: Scheme; dark: Scheme } {
  const main = normalizeHex(hex);
  return {
    light: { ...BASE.light, main },
    dark: { ...BASE.dark, main: adjustForContrast(main, BASE.dark.bg, WCAG.text) },
  };
}

/** カタログの「ダークモード」（明暗の組）と「カラー」（単色）から着せ替えの候補を作る */
export function dressPresets(c: Catalog): { pairs: DressPreset[]; singles: DressPreset[] } {
  const make = (id: string, light: Scheme, dark: Scheme): DressPreset => {
    const v = dressVars(light, dark);
    const first = (k: string) => (v[`--dc-${k}`] ?? "").replace(/^light-dark\(([^,]+),.*$/, "$1");
    const packed = DRESS_ROLES.map((k) =>
      (v[`--dc-${k}`] ?? "").replace(/^light-dark\(#(\w{6}), #(\w{6})\)$/, "$1$2"),
    ).join(".");
    return { id, chips: [first("surface"), first("ink"), first("main")], vars: v, packed };
  };
  const pairs = c.items
    .filter((i) => i.category === "dark-mode")
    .map((i) => {
      const p = i.params as { light: Scheme; dark: Scheme };
      return make(i.id, p.light, p.dark);
    });
  const singles = c.items
    .filter((i) => i.category === "color")
    .map((i) => {
      const s = schemesFromMain(String((i.params as { hex: string }).hex));
      return make(i.id, s.light, s.dark);
    });
  return { pairs, singles };
}

/** メインの色の色相が互いに離れたものから順に n 組えらぶ（並べて違いが見えるように） */
export function spreadPresets(all: DressPreset[], n: number): DressPreset[] {
  const hue = (p: DressPreset) => oklch(p.chips[2]).h ?? 0;
  const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  // 色みの薄い組は色相が当てにならないので後回しにする
  const rest = all.filter((p) => oklch(p.chips[2]).c > 0.05);
  const out: DressPreset[] = [];
  while (out.length < n && rest.length > 0) {
    const score = (p: DressPreset) => Math.min(...out.map((o) => gap(hue(o), hue(p))));
    const best = out.length === 0 ? rest[0] : rest.reduce((a, b) => (score(b) > score(a) ? b : a));
    if (!best) break;
    out.push(best);
    rest.splice(rest.indexOf(best), 1);
  }
  return out;
}

/** 着せ替えた色が読めるかの点検（単体テスト用） */
export function schemeChecks(r: Record<string, string>, stage: string): number[] {
  const g = (k: string) => r[k] as string;
  return [
    contrast(g("main"), stage),
    contrast(g("mute"), stage),
    contrast(g("main"), g("surface")),
    contrast(g("main"), g("soft")),
    contrast(g("on-main"), g("main")),
    contrast(g("ink"), g("soft")),
    contrast(g("mute"), g("soft")),
  ];
}
