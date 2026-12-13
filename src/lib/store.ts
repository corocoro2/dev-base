// 端末に残す小さな記録（お気に入り・最近見た）。保存できない環境でも表示は続ける
export const FAV_KEY = "fav:v1";
export const RECENT_KEY = "recent:v1";
export const PREVIEW_KEY = "preview:v1";
/** 見せる分類（依頼主に送った URL で絞ったとき） */
export const SCOPE_KEY = "scope:v1";
/** 見本の着せ替え：{ id, vars }（描画前に boot.js が読む） */
export const DRESS_KEY = "dress:v1";
export const RECENT_MAX = 24;

export function readList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function writeList(key: string, list: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // 保存できなくても続ける
  }
}

/** 付け外しして、付いたかどうかを返す */
export function toggleIn(list: string[], id: string): [string[], boolean] {
  return list.includes(id) ? [list.filter((x) => x !== id), false] : [[...list, id], true];
}

/** 先頭に入れ直し、重複を除いて上限で切る */
export function pushRecent(list: string[], id: string, max = RECENT_MAX): string[] {
  return [id, ...list.filter((x) => x !== id)].slice(0, max);
}

/** プレビューの割り当て（preview:v1 の picks）だけを読む */
export function readPicks(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(PREVIEW_KEY) ?? "null")?.picks;
    if (!v || typeof v !== "object") return {};
    return Object.fromEntries(
      Object.entries(v).filter((e): e is [string, string] => typeof e[1] === "string"),
    );
  } catch {
    return {};
  }
}

/** プレビューの割り当てを上書きする（媒体・表示の設定は残す） */
export function writePicks(picks: Record<string, string>): void {
  try {
    const cur = JSON.parse(localStorage.getItem(PREVIEW_KEY) ?? "null");
    const base =
      cur && typeof cur === "object"
        ? cur
        : { media: "web", overlays: { trim: true, bleed: false, safe: true } };
    localStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...base, picks }));
  } catch {
    // 保存できなくても続ける
  }
}
