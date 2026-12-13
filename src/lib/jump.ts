// 番号の入力を正規化する。「07-03-05」「070305」「7 3 5」「7-3」などを受け付ける
import { pad2 } from "./num";

export function normalizeNumber(input: string): string | undefined {
  const s = input.normalize("NFKC").trim();
  let parts = s.split(/[^0-9]+/).filter(Boolean);
  // 区切りなしの数字だけ：2桁ずつに分ける
  if (parts.length === 1 && parts[0] && /^\d{4}$|^\d{6}$/.test(parts[0]))
    parts = parts[0].match(/\d{2}/g) ?? [];
  if (parts.length < 1 || parts.length > 3) return undefined;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 99)) return undefined;
  return nums.map(pad2).join("-");
}
