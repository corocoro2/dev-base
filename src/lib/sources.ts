// 解説の値の出典。値には必ずどれかを付け、出典の無いものは「当カタログの目安」と書く
export interface Source {
  label: string;
  href?: string;
}
/** 出典の版と、原文を確かめた日 */
export const CHECKED = "2026-12-24";

const WCAG: Record<string, string> = {
  "1.4.3": "contrast-minimum",
  "1.4.10": "reflow",
  "1.4.11": "non-text-contrast",
  "1.4.12": "text-spacing",
  "1.4.13": "content-on-hover-or-focus",
  "2.2.2": "pause-stop-hide",
  "2.3.1": "three-flashes-or-below-threshold",
  "2.4.13": "focus-appearance",
  "2.5.5": "target-size-enhanced",
  "2.5.8": "target-size-minimum",
  "3.2.3": "consistent-navigation",
  "3.3.7": "redundant-entry",
  "3.3.8": "accessible-authentication-minimum",
};

export function sourceOf(key: string): Source {
  const [kind, name = ""] = key.split(":");
  if (kind === "wcag") {
    const hash = WCAG[name];
    if (!hash) throw new Error(`WCAG の出典がありません: ${name}`);
    return { label: `WCAG 2.2 の ${name}`, href: `https://www.w3.org/TR/WCAG22/#${hash}` };
  }
  if (kind === "apg")
    return { label: "WAI-ARIA APG", href: `https://www.w3.org/WAI/ARIA/apg/patterns/${name}/` };
  if (key === "jlreq")
    return { label: "日本語組版処理の要件（2020年版）", href: "https://www.w3.org/TR/jlreq/" };
  if (key === "post")
    return {
      label: "日本郵便",
      href: "https://www.post.japanpost.jp/service/standard/one_size.html",
    };
  if (key === "qr-margin")
    return { label: "デンソーウェーブ", href: "https://www.qrcode.com/howto/code.html" };
  return { label: "当カタログの目安" };
}
