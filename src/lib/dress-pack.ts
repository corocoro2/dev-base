// 着せ替えの短い形（ブラウザでも読むので、色の計算ライブラリは持ち込まない）
/** 着せ替える役割（packed の並び順。ブラウザ側もこの順で読む） */
export const DRESS_ROLES = [
  "main",
  "on-main",
  "deep",
  "soft",
  "surface",
  "ink",
  "mute",
  "line",
] as const;

/** packed を CSS 変数に戻す。形が違えば null */
export function unpackDress(packed: string): Record<string, string> | null {
  const parts = packed.split(".");
  if (parts.length !== DRESS_ROLES.length || !parts.every((x) => /^[0-9a-f]{12}$/.test(x)))
    return null;
  return Object.fromEntries(
    DRESS_ROLES.map((k, i) => {
      const x = parts[i] as string;
      return [`--dc-${k}`, `light-dark(#${x.slice(0, 6)}, #${x.slice(6)})`];
    }),
  );
}
