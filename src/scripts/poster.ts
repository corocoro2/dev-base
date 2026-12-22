// 「原稿が、ポスターになるまで」：スクロールの位置で決めごとを足し引きし、文字を前の場所から今の場所へ運ぶ。
// 湯船は、波の式を1コマずつ解いてゆずを浮かべる
import {
  DECISIONS,
  type Decision,
  decisionsAt,
  FLOAT,
  levelAt,
  makeWater,
  POINTS,
  push,
  ROWS,
  SCENE,
  stepWater,
  swell,
  waterPath,
} from "../lib/poster";

const MAX_YUZU = 26;
const GRAVITY = 0.55;

interface Yuzu {
  el: SVGUseElement;
  row: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  wet: boolean;
}

export function setupPoster(): void {
  const sheet = document.querySelector<HTMLElement>("[data-sheet]");
  const svg = sheet?.querySelector<SVGSVGElement>(".scene");
  if (!sheet || !svg) return;
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => reduce.matches || root.hasAttribute("data-paused");
  const toggles = [...document.querySelectorAll<HTMLButtonElement>("[data-decide]")];
  const add = document.querySelector<HTMLButtonElement>("[data-yuzu-add]");
  const count = document.querySelector<HTMLElement>("[data-decide-count]");
  const on = new Set<Decision>(DECISIONS);

  // —— 決めごとの切り替え ——
  const letters = [...sheet.querySelectorAll<HTMLElement>("[data-f]")];
  let running: Animation[] = [];
  const measure = () =>
    letters.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
  const sizes = () => letters.map((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  /** 今見えている大きさ（動いている途中なら、その倍率も含む） */
  const scales = () => letters.map((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a);

  function apply(next: Iterable<Decision>): void {
    const want = new Set(next);
    if (want.size === on.size && [...want].every((d) => on.has(d))) return;
    const move = !still();
    // 紙そのものがスクロールで動いても飛ばないよう、紙の左上からの位置で比べる
    const origin = sheet?.getBoundingClientRect();
    const from = move ? measure() : [];
    const fromSize = move ? sizes() : [];
    const fromScale = move ? scales() : [];
    on.clear();
    for (const d of want) on.add(d);
    for (const a of running) a.cancel();
    running = [];
    sheet?.setAttribute("data-on", DECISIONS.filter((d) => on.has(d)).join(" "));
    for (const b of toggles)
      b.setAttribute("aria-pressed", String(on.has(b.dataset.decide as Decision)));
    if (count) count.textContent = String(on.size);
    if (add) add.disabled = !on.has("pic") || !on.has("motion") || still();
    if (move && origin) {
      const to = measure();
      const toSize = sizes();
      letters.forEach((el, i) => {
        const a = from[i];
        const b = to[i];
        if (!a || !b) return;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const k = ((fromSize[i] ?? 1) * (fromScale[i] ?? 1)) / (toSize[i] ?? 1);
        if (Math.abs(dx) + Math.abs(dy) < 0.5 && Math.abs(k - 1) < 0.01) return;
        running.push(
          el.animate(
            [{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: "none" }],
            {
              duration: 760,
              delay: Math.min(i * 5, 420),
              easing: "cubic-bezier(.3,0,.1,1)",
              fill: "backwards",
            },
          ),
        );
      });
    }
    wake();
  }

  for (const b of toggles)
    b.addEventListener("click", () => {
      const next = new Set(on);
      const d = b.dataset.decide as Decision;
      if (!next.delete(d)) next.add(d);
      apply(next);
    });

  const steps = [...document.querySelectorAll<HTMLElement>("[data-step]")];
  const narrow = matchMedia("(max-width: 820px)");
  let watcher: IntersectionObserver | undefined;
  const watch = () => {
    watcher?.disconnect();
    // 読んでいる行：広い画面は真ん中、狭い画面は紙の下の余り
    const line = narrow.matches ? 80 : 55;
    watcher = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          e.target.toggleAttribute("data-now", e.isIntersecting);
          if (e.isIntersecting) apply(decisionsAt(Number((e.target as HTMLElement).dataset.step)));
        }
      },
      { rootMargin: `-${line}% 0px -${100 - line - 0.5}% 0px` },
    );
    for (const s of steps) watcher.observe(s);
  };
  narrow.addEventListener("change", watch);
  watch();

  // —— 湯船 ——
  const waters = ROWS.map(() => makeWater(POINTS));
  const paths = ROWS.map((_, i) => svg.querySelector<SVGPathElement>(`[data-water="${i}"]`));
  const groups = ROWS.map((_, i) => svg.querySelector<SVGGElement>(`[data-row="${i}"]`));
  const yuzu: Yuzu[] = [...svg.querySelectorAll<SVGUseElement>(".yuzu")].map((el) => {
    const row = Number(el.parentElement?.dataset.row);
    const x = Number(el.dataset.x);
    const r = ROWS[row] ?? ROWS[0];
    const y = r.y + swell(row, x, 0) - r.r * FLOAT;
    return { el, row, x, y, vx: 0, vy: 0, a: Number(el.dataset.a), wet: true };
  });
  let time = 0;

  /** 画面の点を絵の座標へ */
  const toScene = (cx: number, cy: number) => {
    const m = svg.getScreenCTM();
    return m ? new DOMPoint(cx, cy).matrixTransform(m.inverse()) : null;
  };
  /** 切り取られずに見えている左右の端 */
  let walls = { l: 0, r: SCENE.w };
  const fitWalls = () => {
    const b = sheet.getBoundingClientRect();
    const l = toScene(b.left, b.top)?.x ?? 0;
    const r = toScene(b.right, b.top)?.x ?? SCENE.w;
    walls = { l: Math.max(0, l), r: Math.min(SCENE.w, r) };
  };

  function drop(x: number, y: number, row: number): void {
    const g = groups[row];
    if (!g) return;
    if (yuzu.length >= MAX_YUZU) yuzu.shift()?.el.remove();
    const el = document.createElementNS("http://www.w3.org/2000/svg", "use");
    el.setAttribute("href", "#yuzu");
    el.setAttribute("class", "yuzu");
    g.append(el);
    yuzu.push({ el, row, x, y, vx: (Math.random() - 0.5) * 3, vy: 0, a: 0, wet: false });
  }

  let ticks = 0;
  function tick(): void {
    time += 1 / 60;
    // 紙の大きさや配置が変わっても追いつく
    if (ticks++ % 30 === 0) fitWalls();
    for (const w of waters) stepWater(w);
    for (const u of yuzu) {
      const r = ROWS[u.row];
      const w = waters[u.row];
      if (!r || !w) continue;
      const at = u.x / SCENE.w;
      const surface = r.y + swell(u.row, u.x, time) + levelAt(w, at);
      const rest = surface - r.r * FLOAT;
      if (u.y < rest - r.r * 0.9) {
        u.vy += GRAVITY;
        u.wet = false;
      } else {
        if (!u.wet) {
          push(w, at, Math.min(u.vy, 22) * 0.85);
          u.wet = true;
        }
        u.vy = (u.vy + (rest - u.y) * 0.035) * 0.93;
        // 水面の傾きに沿って流れる
        const slope = levelAt(w, at + 0.015) - levelAt(w, at - 0.015);
        u.vx = (u.vx - slope * 0.012) * 0.985;
      }
      u.x += u.vx;
      u.y += u.vy;
      if (u.x < walls.l + r.r) u.vx += (walls.l + r.r - u.x) * 0.02;
      if (u.x > walls.r - r.r) u.vx -= (u.x - walls.r + r.r) * 0.02;
      u.a += (u.vx / r.r) * 40;
    }
    // 同じ列のゆずどうしは重ならないように押し合う
    for (const a of yuzu)
      for (const b of yuzu) {
        if (a === b || a.row !== b.row || a.x > b.x) continue;
        const need = (ROWS[a.row]?.r ?? 0) * 2;
        const gap = Math.hypot(b.x - a.x, b.y - a.y);
        if (gap < need) {
          const f = (need - gap) * 0.03;
          a.vx -= f;
          b.vx += f;
        }
      }
  }
  function draw(): void {
    paths.forEach((p, i) => {
      p?.setAttribute("d", waterPath(i, time, waters[i]));
    });
    for (const u of yuzu) {
      const k = (ROWS[u.row]?.r ?? 0) / 50;
      u.el.setAttribute(
        "transform",
        `translate(${u.x.toFixed(1)} ${u.y.toFixed(1)}) rotate(${u.a.toFixed(1)}) scale(${k})`,
      );
    }
  }

  // 見えていて、動きが入っているときだけ回す
  let frame = 0;
  let last = 0;
  let debt = 0;
  let seen = true;
  const live = () => seen && on.has("motion") && on.has("pic") && !still();
  const loop = (now: number) => {
    frame = 0;
    if (!live()) return;
    // 画面の更新が 60Hz でなくても同じ速さで進める
    debt = Math.min(debt + (now - last) / (1000 / 60), 4);
    last = now;
    for (; debt >= 1; debt--) tick();
    draw();
    frame = requestAnimationFrame(loop);
  };
  function wake(): void {
    if (frame || !live()) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
  new IntersectionObserver((es) => {
    seen = es.at(-1)?.isIntersecting ?? true;
    wake();
  }).observe(sheet);
  const onStill = () => {
    if (add) add.disabled = !on.has("pic") || !on.has("motion") || still();
    wake();
  };
  new MutationObserver(onStill).observe(root, { attributeFilter: ["data-paused"] });
  reduce.addEventListener("change", onStill);

  // 湯をなでると波が立ち、押すとゆずが落ちる
  const rowAt = (y: number) => (y < 770 ? 0 : y < 850 ? 1 : 2);
  let prev: DOMPoint | null = null;
  sheet.addEventListener("pointermove", (e) => {
    const p = toScene(e.clientX, e.clientY);
    if (!live() || !p) return;
    if (prev && p.y > ROWS[0].y - 40) {
      const speed = Math.max(-60, Math.min(60, p.x - prev.x));
      const row = rowAt(p.y);
      const w = waters[row];
      if (w) push(w, p.x / SCENE.w, Math.abs(speed) * 0.05);
      for (const u of yuzu) if (u.row === row && Math.abs(u.x - p.x) < 110) u.vx += speed * 0.03;
    }
    prev = p;
  });
  sheet.addEventListener("pointerleave", () => {
    prev = null;
  });
  sheet.addEventListener("click", (e) => {
    const p = toScene(e.clientX, e.clientY);
    if (!live() || !p) return;
    // 湯より上を押したら、その高さから落とす。湯の中なら、少し上から
    const row = p.y > ROWS[0].y ? rowAt(p.y) : Math.floor(Math.random() * 3);
    drop(p.x, Math.min(p.y, (ROWS[row]?.y ?? 0) - 260), row);
  });
  add?.addEventListener("click", () => {
    const span = walls.r - walls.l;
    drop(
      walls.l + span * (0.12 + Math.random() * 0.76),
      -60,
      Math.floor(Math.random() * ROWS.length),
    );
  });

  const full = document.querySelector<HTMLButtonElement>("[data-poster-full]");
  if (full && document.fullscreenEnabled) {
    full.hidden = false;
    full.addEventListener("click", () => void sheet.requestFullscreen());
  }
}
