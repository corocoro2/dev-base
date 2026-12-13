// 端末に残す小さな記録（お気に入り・最近見た）。保存できない環境でも表示は続ける
export const FAV_KEY = "fav:v1";
export const RECENT_KEY = "recent:v1";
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
