// 操作への反応の演出。無くてもサイトは使えるので、あとから読み込む（site.ts）
import { hooks } from "./hooks";

const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const still = () => reduce.matches || root.hasAttribute("data-paused");
const EASE = "cubic-bezier(.3,0,.1,1)";

/** 着せ替え：押した所から円が広がり、新しい色に塗り替わっていく */
function reveal(from: Element, change: () => void): void {
  if (still() || !document.startViewTransition || root.hasAttribute("data-reveal")) {
    change();
    return;
  }
  const r = from.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.dataset.reveal = "";
  const t = document.startViewTransition(change);
  t.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
        { duration: 620, easing: EASE, pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
  void t.finished.finally(() => delete root.dataset.reveal);
}

/** 並べ替え・絞り込み：カードが今の場所から新しい場所へ動く */
function shuffle(cards: HTMLElement[], change: () => void): void {
  if (still()) {
    change();
    return;
  }
  const spot = () => cards.map((c) => (c.hidden ? null : c.getBoundingClientRect()));
  const near = (r: DOMRect) => r.bottom > -300 && r.top < innerHeight + 300;
  const a = spot();
  change();
  const b = spot();
  cards.forEach((card, i) => {
    const from = a[i];
    const to = b[i];
    if (!to || !near(to)) return;
    for (const old of card.getAnimations()) if (old.id === "fx") old.cancel();
    if (from) {
      const dx = from.left - to.left;
      // 遠くから来るものは、画面のすぐ外から入れる
      const dy = Math.max(-innerHeight, Math.min(innerHeight, from.top - to.top));
      if (dx || dy)
        card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
          id: "fx",
          duration: 520,
          easing: EASE,
        });
    } else
      card.animate(
        [
          { opacity: 0, transform: "scale(.86)" },
          { opacity: 1, transform: "none" },
        ],
        {
          id: "fx",
          duration: 320,
          easing: EASE,
        },
      );
  });
}

/** お気に入り：星が弧を描いて、上のバーの数へ飛んでいく */
function fly(star: HTMLElement): void {
  const goal = document.querySelector<HTMLElement>(".favs .ico");
  const svg = star.querySelector("svg");
  if (still() || !goal || !svg) return;
  const a = svg.getBoundingClientRect();
  const b = goal.getBoundingClientRect();
  const el = document.createElement("span");
  el.className = "fx-star";
  el.setAttribute("aria-hidden", "true");
  el.append(svg.cloneNode(true));
  document.body.append(el);
  const at = (r: DOMRect) => ({ x: r.left + r.width / 2 - 14, y: r.top + r.height / 2 - 14 });
  const p = at(a);
  const q = at(b);
  const lift = Math.min(160, Math.abs(q.x - p.x) * 0.25 + 40);
  const steps = 14;
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const x = p.x + (q.x - p.x) * t;
    const y = p.y + (q.y - p.y) * t - Math.sin(t * Math.PI) * lift;
    return { transform: `translate(${x}px, ${y}px) rotate(${t * 360}deg) scale(${1.5 - t * 0.8})` };
  });
  const fin = el.animate(frames, { duration: 640, easing: "cubic-bezier(.4,.1,.6,1)" });
  fin.finished
    .then(() => {
      goal.animate([{ scale: 1 }, { scale: 1.5 }, { scale: 1 }], { duration: 300 });
    })
    .catch(() => {})
    .finally(() => el.remove());
}

/** 一覧の見本を開くとき、押したカードの見本がそのまま詳細の大きな見本になる */
function carry(): void {
  document.addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>(".card .no a");
    if (!a) return;
    for (const el of document.querySelectorAll<HTMLElement>("[data-carry]")) {
      el.style.removeProperty("view-transition-name");
      delete el.dataset.carry;
    }
    const part = a.closest(".card")?.querySelector<HTMLElement>(".stage, .chip, .spec, .devs");
    if (!part) return;
    part.dataset.carry = "";
    part.style.setProperty("view-transition-name", "sample");
  });
}

export function setupFx(): void {
  hooks.reveal = reveal;
  hooks.shuffle = shuffle;
  hooks.fly = fly;
  carry();
  // 画面の外の絵は止めておく
  const io = new IntersectionObserver((es) => {
    for (const e of es) e.target.toggleAttribute("data-off", !e.isIntersecting);
  });
  for (const el of document.querySelectorAll("[data-art]")) io.observe(el);
}
