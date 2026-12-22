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
import { downOf, jolt } from "../lib/tilt";

const DT = 1 / 120;
/** 押したのか引いたのかの境目（px）。指は押しただけでも少しずれる */
const DRAG = { mouse: 6, touch: 10 };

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
  const tilt = document.querySelector<HTMLButtonElement>("[data-play-tilt]");
  const world = makeWorld();
  let pieces: Piece[] = [];
  let size = { w: 0, h: 0 };
  let tilting = false;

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
    // 逆さにもできるので、傾けている間は天井も置く
    if (tilting) out.push(box(-far, -far, w + far, 0));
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
    letGo();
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
    quiet = calm(world) && world.grabs.size === 0 ? quiet + 1 : 0;
    if (quiet < 30) frame = requestAnimationFrame(loop);
  };
  const wake = () => {
    quiet = 0;
    if (frame || !seen || still() || pieces.length === 0) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };

  // —— つかむ（指ごとに別々に持てる。1つを2本の指で持つと、ひねれる） ——
  const from = new Map<number, Vec>();
  let moved = false;
  const point = (e: PointerEvent): Vec => {
    const s = stage.getBoundingClientRect();
    return { x: e.clientX - s.left, y: e.clientY - s.top };
  };
  const mark = () => {
    const held = new Set([...world.grabs.values()].map((g) => g.body));
    for (const p of pieces) p.el.toggleAttribute("data-held", held.has(p.body));
  };
  function letGo(id?: number): void {
    if (id === undefined) world.grabs.clear();
    else if (!world.grabs.delete(id)) return;
    if (id === undefined) from.clear();
    else from.delete(id);
    mark();
  }
  stage.addEventListener("pointerdown", (e) => {
    if (world.grabs.size === 0) moved = false;
    const p = pieces.find((x) => x.el.contains(e.target as Node));
    if (!p || still() || e.button !== 0) return;
    const at = point(e);
    from.set(e.pointerId, at);
    const c = Math.cos(p.body.a);
    const s = Math.sin(p.body.a);
    const dx = at.x - p.body.x;
    const dy = at.y - p.body.y;
    world.grabs.set(e.pointerId, {
      body: p.body,
      at: { x: dx * c + dy * s, y: dy * c - dx * s },
      to: at,
    });
    mark();
    wake();
  });
  addEventListener("pointermove", (e) => {
    const g = world.grabs.get(e.pointerId);
    const o = from.get(e.pointerId);
    if (!g || !o) return;
    const p = point(e);
    const limit = e.pointerType === "mouse" ? DRAG.mouse : DRAG.touch;
    if (Math.hypot(p.x - o.x, p.y - o.y) > limit) moved = true;
    // 舞台の外へは引き出せない
    g.to = {
      x: Math.max(20, Math.min(size.w - 20, p.x)),
      y: Math.max(20, Math.min(size.h - 20, p.y)),
    };
    wake();
  });
  const drop = (e: PointerEvent) => {
    if (world.grabs.has(e.pointerId)) wake();
    letGo(e.pointerId);
  };
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  // 指で持ったまま止めると、リンクの長押しメニューが出て手を離したことにされる
  stage.addEventListener("contextmenu", (e) => {
    if (world.grabs.size > 0 && (e as PointerEvent).pointerType !== "mouse") e.preventDefault();
  });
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

  // —— 端末を傾けて転がす・振って跳ねさせる（指で触る端末だけ） ——
  let lean: Vec = { x: 0, y: 1 };
  let blow: Vec = { x: 0, y: 0 };
  let woke: Vec = lean;
  let heard = false;
  const turned = () => screen.orientation?.angle ?? 0;
  const setDown = () => {
    world.down = { x: lean.x + blow.x, y: lean.y + blow.y };
    // 手の震えくらいでは起こさない
    if (Math.hypot(world.down.x - woke.x, world.down.y - woke.y) < 0.04) return;
    woke = world.down;
    wake();
  };
  const onLean = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    heard = true;
    if (!seen) return;
    const to = downOf(e.beta, e.gamma, turned());
    lean = { x: lean.x + (to.x - lean.x) * 0.3, y: lean.y + (to.y - lean.y) * 0.3 };
    setDown();
  };
  const onJolt = (e: DeviceMotionEvent) => {
    if (!seen) return;
    blow = jolt(e.acceleration?.x ?? 0, e.acceleration?.y ?? 0, turned());
    setDown();
  };
  const setTilt = (on: boolean) => {
    tilting = on;
    tilt?.setAttribute("aria-pressed", String(on));
    const listen = on ? addEventListener : removeEventListener;
    listen("deviceorientation", onLean);
    listen("devicemotion", onJolt);
    lean = { x: 0, y: 1 };
    blow = { x: 0, y: 0 };
    world.down = lean;
    woke = lean;
    // 天井を足し引きする。上にはみ出していた部品は、舞台の中へ戻す
    for (const { body } of pieces) {
      body.y = Math.max(50, body.y);
      turn(body);
    }
    world.bodies = [...solids(), ...pieces.map((p) => p.body)];
    world.held.clear();
    wake();
  };
  const refuse = (text: string) => {
    if (tilting) setTilt(false);
    if (tilt) tilt.textContent = text;
  };
  /** iPhone と新しい Chrome は、押したときに許可を尋ねることがある。ほかはそのまま使える */
  const allowed = async (): Promise<boolean> => {
    type Asks = { requestPermission?: () => Promise<string> };
    const kinds = [globalThis.DeviceOrientationEvent, globalThis.DeviceMotionEvent] as (
      | Asks
      | undefined
    )[];
    try {
      const got = await Promise.all(kinds.map((k) => k?.requestPermission?.() ?? "granted"));
      return got.every((x) => x === "granted");
    } catch {
      return false;
    }
  };
  tilt?.addEventListener("click", async () => {
    if (tilting) {
      setTilt(false);
      return;
    }
    if (!(await allowed())) {
      refuse("傾きの利用が許可されていません");
      return;
    }
    tilt.textContent = "傾けて転がす";
    heard = false;
    setTilt(true);
    setTimeout(() => {
      if (!heard && tilting) refuse("この端末では傾きを使えません");
    }, 1500);
  });

  // —— いつ動かすか ——
  const start = () => {
    for (const b of [shake, tilt]) if (b) b.disabled = still();
    stage.toggleAttribute("data-live", !still());
    if (still()) letGo();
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
