// 動き比べ：1つの表の中の動きを、同時に始める。見えている表だけをくり返す。
// 「すべて停止」中と、動きを減らす設定では自動で動かさない（押せば1回だけ動く）
import type { Row } from "../lib/tempo";

type Spec = Pick<Row, "ms" | "ease" | "frames" | "gap">;
const REST_MS = 900;

export function setupTempo(): void {
  const root = document.querySelector<HTMLElement>("[data-tempo]");
  if (!root) return;
  const range = root.querySelector<HTMLInputElement>("[data-tempo-ms]");
  const out = root.querySelector("[data-tempo-now]");
  let rate = 1;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const auto = () => !calm.matches && !document.documentElement.hasAttribute("data-paused");
  const timers = new Map<Element, ReturnType<typeof setTimeout>>();
  const seen = new Set<Element>();

  const play = (sec: Element): void => {
    clearTimeout(timers.get(sec));
    let end = 0;
    for (const box of sec.querySelectorAll<HTMLElement>("[data-spec]")) {
      const s = JSON.parse(box.dataset.spec ?? "{}") as Spec;
      const ms = s.ms ?? Number(range?.value ?? 600);
      [...box.children].forEach((el, i) => {
        for (const a of el.getAnimations()) a.cancel();
        const far = box.clientWidth - (el as HTMLElement).offsetWidth;
        const delay = (s.gap ?? 0) * i;
        const a = el.animate(s.frames ?? [{ translate: "0 0" }, { translate: `${far}px 0` }], {
          duration: ms,
          delay,
          easing: s.ease ?? "ease-out",
          fill: "both",
        });
        a.playbackRate = rate;
        end = Math.max(end, ms + delay);
      });
    }
    timers.set(
      sec,
      setTimeout(() => seen.has(sec) && auto() && play(sec), end / rate + REST_MS),
    );
  };

  const sections = [...root.querySelectorAll("[data-bench]")];
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (e.isIntersecting) {
        seen.add(e.target);
        if (auto()) play(e.target);
      } else {
        seen.delete(e.target);
        clearTimeout(timers.get(e.target));
      }
    }
  });
  for (const s of sections) io.observe(s);
  const again = () => {
    for (const s of seen) if (auto()) play(s);
  };
  new MutationObserver(again).observe(document.documentElement, {
    attributeFilter: ["data-paused"],
  });

  range?.addEventListener("input", () => {
    out?.replaceChildren(`${range.value}ms`);
    again();
  });
  root.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-tempo-play],[data-tempo-rate]");
    if (!b) return;
    if (b.dataset.tempoRate) {
      rate = Number(b.dataset.tempoRate);
      for (const x of root.querySelectorAll<HTMLElement>("[data-tempo-rate]"))
        x.setAttribute("aria-pressed", String(x === b));
      again();
    } else {
      const sec = b.closest("[data-bench]");
      if (sec) play(sec);
    }
  });
}
