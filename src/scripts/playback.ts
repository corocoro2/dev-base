// 見本（dc-item）の再生制御
// - 画面内にある間だけ data-playing を付ける（同時に最大 MAX_PLAYING 件）
// - 1回だけの動き（data-loop が無い）は、最初に画面に入ったときに1回。もう一度は replay()
// - ホバー・クリックの見本は、画面内にある間 data-demo を付け外しして実演する（人が触っている間は止める）
// - 画面切替の見本も同じく data-demo で切り替える
// - スクロール連動の見本は、画面内にある間、中の枠（data-scroller）をゆっくり往復させる
// - 「すべて停止」中・視差効果を減らす設定のときは自動で動かさない
export const MAX_PLAYING = 12;
export const DEMO_MS = 1600;
/** 手で切り替えた見本を、自動の実演に戻すまでの時間 */
export const HAND_MS = 8000;
const DEMO_TRIGGERS = new Set(["ホバー", "クリック", "画面切替"]);

const paused = (doc: Document) => doc.documentElement.hasAttribute("data-paused");

/** 1回だけの見本を最初から再生し直す */
export function replay(el: HTMLElement): void {
  el.removeAttribute("data-playing");
  // 動きを外した状態を一度描かせてから付け直すと、最初から始まる
  requestAnimationFrame(() => requestAnimationFrame(() => el.setAttribute("data-playing", "")));
}

/** 後から差し込んだ見本を、再生の対象に加える（scripts/fill.ts） */
export let watch: (added: HTMLElement[]) => void = () => {};

export function setupPlayback(doc: Document = document): void {
  const items: HTMLElement[] = [];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const visible = new Set<HTMLElement>();
  const touching = new Set<HTMLElement>();

  const update = (): void => {
    let n = 0;
    for (const el of items) {
      const on = visible.has(el) && n < MAX_PLAYING;
      if (el.hasAttribute("data-loop")) {
        el.toggleAttribute("data-playing", on);
        if (on) n++;
      } else if (on && !el.dataset.seen && !paused(doc)) {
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
  // 停止を解いたとき、見えている1回だけの見本をここで再生する
  new MutationObserver(update).observe(doc.documentElement, { attributeFilter: ["data-paused"] });

  const demos: HTMLElement[] = [];
  const demo = () => {
    let phase = false;
    setInterval(() => {
      phase = !phase;
      for (const el of demos) {
        // 手で動かした見本は、触り終えてからもしばらくそのままにする（scripts/behave.ts）
        if (
          Date.now() - Number(el.dataset.hand ?? 0) < HAND_MS ||
          (el.dataset.hand && touching.has(el))
        )
          continue;
        delete el.dataset.hand;
        const on = phase && visible.has(el) && !touching.has(el) && !paused(doc);
        // 押して切り替わる部品は scripts/behave.ts が受けて切り替える
        if (on !== el.hasAttribute("data-demo"))
          el.dispatchEvent(new CustomEvent("dc-demo", { bubbles: true, detail: on }));
        el.toggleAttribute("data-demo", on);
      }
    }, DEMO_MS);
  };

  watch = (added) => {
    if (added.length === 0) return;
    items.push(...added);
    for (const el of added) io.observe(el);
    const demoing = added.filter((el) => DEMO_TRIGGERS.has(el.dataset.trigger ?? ""));
    const scrolls = added.filter((el) => el.dataset.trigger === "スクロール");
    for (const el of [...demoing, ...scrolls]) {
      const hold = () => {
        touching.add(el);
        if (!el.dataset.hand) el.removeAttribute("data-demo");
      };
      const release = () => touching.delete(el);
      el.addEventListener("pointerenter", hold);
      el.addEventListener("pointerleave", release);
      el.addEventListener("focusin", hold);
      el.addEventListener("focusout", release);
    }
    if (scrolls.length > 0) {
      // 枠を往復させる係は、スクロールの見本があるページだけで読む
      const busy = (el: HTMLElement) => !visible.has(el) || touching.has(el) || paused(doc);
      void import("./scrollers").then((m) => m.sway(scrolls, busy));
    }
    if (demos.length === 0 && demoing.length > 0) demo();
    demos.push(...demoing);
  };
  watch([...doc.querySelectorAll<HTMLElement>("dc-item")]);
}
