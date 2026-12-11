// 見本（dc-item）の再生制御
// - 画面内にある間だけ data-playing を付ける（同時に最大 MAX 件）
// - 出現系（data-loop が無い）は最初に画面に入ったときに1回だけ
// - 視差効果を減らす設定のときは自動再生しない
export const MAX_PLAYING = 12;

export function setupPlayback(doc: Document = document): void {
  const items = [...doc.querySelectorAll<HTMLElement>("dc-item")];
  if (items.length === 0) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  const visible = new Set<HTMLElement>();
  const update = (): void => {
    let n = 0;
    for (const el of items) {
      const on = visible.has(el) && n < MAX_PLAYING;
      if (el.hasAttribute("data-loop")) {
        el.toggleAttribute("data-playing", on);
        if (on) n++;
      } else if (on && !el.dataset.seen) {
        el.dataset.seen = "1";
        el.setAttribute("data-playing", "");
        n++;
      }
    }
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) visible.add(el);
        else visible.delete(el);
      }
      update();
    },
    { rootMargin: "160px 0px" },
  );
  for (const el of items) io.observe(el);
}
