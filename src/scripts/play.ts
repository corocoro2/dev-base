// 表紙の部品を落とす・積む・つかんで投げる。計算は lib/blocks.ts、ここは画面との受け渡しだけ
import {
  type Body,
  box,
  calm,
  makeBody,
  makeWorld,
  massOf,
  step,
  turn,
  type Vec,
} from "../lib/blocks";

const DT = 1 / 120;
/** 押したのか引いたのかの境目（px） */
const DRAG = 6;

interface Piece {
  el: HTMLElement;
  body: Body;
  /** 置かれている場所（動かす前の左上）と、左上から重心まで */
  home: Vec;
  c: Vec;
}

export function setupPlay(): void {
  const stage = document.querySelector<HTMLElement>("[data-play]");
  if (!stage) return;
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => reduce.matches || root.hasAttribute("data-paused");
  const shake = document.querySelector<HTMLButtonElement>("[data-play-shake]");
  const world = makeWorld();
  let pieces: Piece[] = [];
  let size = { w: 0, h: 0 };

  const place = (el: HTMLElement): DOMRect => {
    const s = stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return new DOMRect(r.left - s.left, r.top - s.top, r.width, r.height);
  };

  /** 壁・床と、見出しの1文字ずつ */
  function solids(): Body[] {
    const { w, h } = size;
    const far = 4000;
    const out = [
      box(-far, h, w + far, h + 400),
      box(-400, -far, 0, h + 400),
      box(w, -far, w + 400, h + 400),
    ];
    for (const el of stage?.querySelectorAll<HTMLElement>("[data-solid]") ?? []) {
      const r = place(el);
      const em = Number.parseFloat(getComputedStyle(el).fontSize);
      // 字面は枠より少し小さい。句読点は左下だけ
      const top = r.top + (r.height - em) / 2;
      const small = /[、。]/.test(el.textContent ?? "");
      out.push(
        small
          ? box(r.left, top + em * 0.62, r.left + em * 0.36, top + em * 0.98)
          : box(r.left, top + em * 0.07, r.right, top + em * 0.95),
      );
    }
    return out.map((p) => makeBody(p, true));
  }

  function build(): void {
    const old = pieces;
    const before = size;
    size = { w: stage?.clientWidth ?? 0, h: stage?.clientHeight ?? 0 };
    pieces = [...(stage?.querySelectorAll<HTMLElement>(".piece") ?? [])].map((el, i) => {
      el.style.transform = "";
      const r = place(el);
      const k = r.width / Number(el.style.getPropertyValue("--w"));
      const hull = (el.dataset.hull ?? "").split(" ").map((s) => {
        const [x = 0, y = 0] = s.split(",").map(Number);
        return { x: x * k, y: y * k };
      });
      const { c } = massOf(hull);
      const body = makeBody(hull.map((p) => ({ x: p.x + r.left, y: p.y + r.top })));
      const was = old[i]?.body;
      if (was) {
        // 大きさが変わったら、床からの高さと横の割合を保って置き直す
        body.x = (was.x / (before.w || 1)) * size.w;
        body.y = Math.min(size.h - 40, was.y + size.h - before.h);
        body.a = was.a;
      } else {
        // 少しずつ違う向きに回りながら落ちる
        body.w = ((i * 37) % 11) / 5 - 1;
        body.vx = ((i * 53) % 13) * 14 - 60;
        body.vy = -((i * 29) % 7) * 40;
      }
      turn(body);
      return { el, body, home: { x: r.left, y: r.top }, c };
    });
    world.bodies = [...solids(), ...pieces.map((p) => p.body)];
    world.held.clear();
    world.grab = null;
    draw();
  }

  function draw(): void {
    for (const { el, body, home, c } of pieces) {
      el.style.transformOrigin = `${c.x}px ${c.y}px`;
      const x = body.x - home.x - c.x;
      const y = body.y - home.y - c.y;
      el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${body.a.toFixed(4)}rad)`;
    }
  }

  let frame = 0;
  let last = 0;
  let debt = 0;
  let quiet = 0;
  let seen = true;
  const loop = (now: number) => {
    frame = 0;
    if (!seen || still()) return;
    debt = Math.min(debt + (now - last) / 1000, 1 / 20);
    last = now;
    for (; debt >= DT; debt -= DT) step(world, DT);
    draw();
    // しばらく動きがなければ計算をやめる
    quiet = calm(world) && !world.grab ? quiet + 1 : 0;
    if (quiet < 30) frame = requestAnimationFrame(loop);
  };
  const wake = () => {
    quiet = 0;
    if (frame || !seen || still() || pieces.length === 0) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };

  // —— つかむ ——
  let from: Vec | null = null;
  let moved = false;
  const point = (e: PointerEvent): Vec => {
    const s = stage.getBoundingClientRect();
    return { x: e.clientX - s.left, y: e.clientY - s.top };
  };
  stage.addEventListener("pointerdown", (e) => {
    moved = false;
    const p = pieces.find((x) => x.el.contains(e.target as Node));
    if (!p || still() || e.button !== 0) return;
    from = point(e);
    const c = Math.cos(p.body.a);
    const s = Math.sin(p.body.a);
    const dx = from.x - p.body.x;
    const dy = from.y - p.body.y;
    world.grab = { body: p.body, at: { x: dx * c + dy * s, y: dy * c - dx * s }, to: from };
    wake();
  });
  addEventListener("pointermove", (e) => {
    if (!world.grab || !from) return;
    const p = point(e);
    if (Math.hypot(p.x - from.x, p.y - from.y) > DRAG) moved = true;
    // 舞台の外へは引き出せない
    world.grab.to = {
      x: Math.max(20, Math.min(size.w - 20, p.x)),
      y: Math.max(20, Math.min(size.h - 20, p.y)),
    };
    wake();
  });
  const drop = () => {
    if (world.grab) wake();
    world.grab = null;
    from = null;
  };
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  // 引いて離したときは、リンクとして開かない
  stage.addEventListener(
    "click",
    (e) => {
      if (moved && e.detail > 0) e.preventDefault();
      moved = false;
    },
    true,
  );
  stage.addEventListener("dragstart", (e) => e.preventDefault());

  shake?.addEventListener("click", () => {
    for (const { body } of pieces) {
      body.vy = -(700 + Math.random() * 700) * Math.min(1.2, size.h / 560);
      body.vx += (Math.random() - 0.5) * 900;
      body.w += (Math.random() - 0.5) * 9;
    }
    wake();
  });

  // —— いつ動かすか ——
  const start = () => {
    if (shake) shake.disabled = still();
    if (reduce.matches) return;
    if (pieces.length === 0) build();
    wake();
  };
  new IntersectionObserver((es) => {
    seen = es.at(-1)?.isIntersecting ?? true;
    wake();
  }).observe(stage);
  new MutationObserver(start).observe(root, { attributeFilter: ["data-paused"] });
  reduce.addEventListener("change", () => location.reload());
  new ResizeObserver(() => {
    if (pieces.length === 0 || size.w === stage.clientWidth) {
      // スマホで上の欄が伸び縮みしただけなら、床だけ合わせる
      if (pieces.length === 0 || size.h === stage.clientHeight) return;
    }
    build();
    wake();
  }).observe(stage);
  // 見出しの字の形が決まってから落とす（台の位置がずれないように）
  void Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]).then(() =>
    setTimeout(start, 350),
  );
}
