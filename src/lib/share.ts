// 受け渡し用の URL（要件 §8.1）
// 入れるのは「お気に入りの見本ID」「プレビューの枠への割り当て」「版番号」だけ。
// ハッシュ部（# 以降）に入れるので、サーバーには送られない。自由に書ける欄は持たない。
//
// 形：#v=1&f=c01.bt04&p=web-top~bg~c01.web-top~ink~_
//   f … お気に入り（. 区切り）
//   p … 割り当て（ひな形~枠~見本ID、. 区切り。_ は「既定の色」）
//   k … 見せる分類（分類ID、. 区切り）。依頼主に「この分類だけ見てほしい」と送るとき
//   d … 見本の着せ替え（元にした見本ID 1つ）。依頼主の手元でも同じ色で見える

export const SHARE_VERSION = 1;
/** プレビューの色の枠で「お気に入りを使わず既定の色にする」ことを表す値 */
export const DEFAULT_PICK = "@default";
/** URL が長くなりすぎないように、読み書きする数の上限 */
export const SHARE_MAX = 200;

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SLOT = /^[a-zA-Z0-9]+$/;
const DEFAULT_TOKEN = "_";

export interface Shared {
  favorites: string[];
  /** 見せる分類（空なら絞らない） */
  scope?: string[];
  /** 着せ替え（元にした見本ID） */
  dress?: string;
  /** キーは「ひな形ID:枠」、値は見本ID または既定（defaultPick） */
  picks: Record<string, string>;
}

export function encodeShare(s: Shared, defaultPick: string): string {
  const favorites = [...new Set(s.favorites.filter((id) => ID.test(id)))].slice(0, SHARE_MAX);
  const picks = Object.entries(s.picks)
    .map(([k, v]) => {
      const [tpl, slot] = k.split(":");
      const val = v === defaultPick ? DEFAULT_TOKEN : v;
      if (!tpl || !slot || !ID.test(tpl) || !SLOT.test(slot)) return null;
      if (val !== DEFAULT_TOKEN && !ID.test(val)) return null;
      return `${tpl}~${slot}~${val}`;
    })
    .filter((x): x is string => x !== null)
    .slice(0, SHARE_MAX);
  const scope = [...new Set((s.scope ?? []).filter((id) => ID.test(id)))].slice(0, SHARE_MAX);
  const parts = [`v=${SHARE_VERSION}`];
  if (favorites.length || !scope.length) parts.push(`f=${favorites.join(".")}`);
  if (picks.length) parts.push(`p=${picks.join(".")}`);
  if (scope.length) parts.push(`k=${scope.join(".")}`);
  if (s.dress && ID.test(s.dress)) parts.push(`d=${s.dress}`);
  return `#${parts.join("&")}`;
}

/** 読めない・版が違う・中身が空のときは null。知らない形の値は黙って捨てる */
export function decodeShare(hash: string, defaultPick: string): Shared | null {
  const h = hash.startsWith("#") ? hash.slice(1) : hash;
  const fields = new Map<string, string>();
  for (const part of h.split("&")) {
    const i = part.indexOf("=");
    if (i > 0) fields.set(part.slice(0, i), part.slice(i + 1));
  }
  if (fields.get("v") !== String(SHARE_VERSION)) return null;
  const favorites = [
    ...new Set((fields.get("f") ?? "").split(".").filter((id) => ID.test(id))),
  ].slice(0, SHARE_MAX);
  const picks: Record<string, string> = {};
  for (const e of (fields.get("p") ?? "").split(".").slice(0, SHARE_MAX)) {
    const [tpl, slot, val, extra] = e.split("~");
    if (extra !== undefined || !tpl || !slot || !val) continue;
    if (!ID.test(tpl) || !SLOT.test(slot)) continue;
    if (val === DEFAULT_TOKEN) picks[`${tpl}:${slot}`] = defaultPick;
    else if (ID.test(val)) picks[`${tpl}:${slot}`] = val;
  }
  const scope = [...new Set((fields.get("k") ?? "").split(".").filter((id) => ID.test(id)))].slice(
    0,
    SHARE_MAX,
  );
  const d = fields.get("d") ?? "";
  const dress = ID.test(d) ? d : undefined;
  if (favorites.length === 0 && Object.keys(picks).length === 0 && scope.length === 0 && !dress)
    return null;
  return { favorites, picks, ...(scope.length ? { scope } : {}), ...(dress ? { dress } : {}) };
}

/** 今のお気に入りに足す（順番は今のものが先、重複は除く） */
export function mergeFavorites(current: string[], incoming: string[]): string[] {
  return [...new Set([...current, ...incoming])];
}

/** ハッシュから k（見せる分類）だけを外す。ほかの中身（お気に入りなど）は残す */
export function withoutScope(hash: string): string {
  return withoutKeys(hash, ["k"]);
}

/** ハッシュから指定の項目を外す。お気に入り・割り当てが残らなければ空にする */
export function withoutKeys(hash: string, keys: string[]): string {
  const h = hash.startsWith("#") ? hash.slice(1) : hash;
  const rest = h.split("&").filter((x) => !keys.some((k) => x.startsWith(`${k}=`)));
  if (rest.some((x) => /^[kd]=./.test(x))) return `#${rest.join("&")}`;
  return rest.some((x) => x.startsWith("f=") && x.length > 2) ||
    rest.some((x) => x.startsWith("p="))
    ? `#${rest.join("&")}`
    : "";
}
