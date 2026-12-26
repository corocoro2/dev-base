// 組み立てる：お客さんが1枚のページを自分で組む。形・色・書体・動き・言葉・写真を、押すたびにページで見せる。
// 組み立て（見本の番号）だけを URL で渡し、店の名前・言葉・写真は端末の中だけに置く
import {
  addSection,
  BUILD_KEY,
  HEADER,
  key,
  type MotionId,
  motionOf,
  moveSection,
  PARTS,
  type Piece,
  PLANS_MAX,
  partOf,
  sections,
  sectionsFromHearing,
  speedOf,
  WORDS_KEY,
  withSections,
} from "../lib/build";
import { fitContrast, hexOf, lchOf } from "../lib/color/lite";
import { fontFallback } from "../lib/fonts";
import type { Answers } from "../lib/hearing";
import { type ColorRole, DEFAULT_COLORS, DERIVED_MIX, onColor } from "../lib/preview";
import { recolor, recolorVars } from "../lib/recolor";
import { DEFAULT_PICK, decodeShare, encodeShare } from "../lib/share";

type Picks = Record<string, string>;
interface State {
  plans: Picks[];
  at: number;
  view?: "pc" | "sp";
}
interface Words {
  name?: string;
  /** 区画ごとの見出し。形を替えても引き継ぐ */
  heads: Record<string, string>;
  /** 見本ごとの言葉：元の言葉 → 書き換えた言葉 */
  texts: Record<string, Record<string, string>>;
  /** 区画ごとの写真（何枚目 → 縮めた画像）。形を替えても引き継ぐ */
  photos: Record<string, Record<string, string>>;
}
interface FontData {
  family: string;
  pkg: string;
  typeface: string;
}
interface Data {
  base: string;
  schemes: Record<string, Record<ColorRole, string>>;
  fonts: Record<string, FontData>;
}

const WIDTH = { pc: 1024, sp: 375 } as const;
/** 一度に出す形の数。多すぎると選べないので、残りは「ほかの形も見る」で出す */
const FEW = 6;

const h = (tag: string, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};
const read = <T>(k: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? "null") as T | null;
  } catch {
    return null;
  }
};
const write = (k: string, v: unknown): boolean => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};
const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);
const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.hasAttribute("data-paused");

export async function setupBuild(): Promise<void> {
  const root = document.querySelector<HTMLElement>("[data-build]");
  const data = JSON.parse(document.getElementById("build-data")?.textContent ?? "null") as Data;
  if (!root || !data) return;
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel) as T;
  const scroller = $("[data-b-scroll]");
  const page = $("[data-b-page]");

  // —— 状態 ——
  let state: State = { plans: [], at: 0 };
  const saved = read<State>(BUILD_KEY);
  if (saved && Array.isArray(saved.plans) && saved.plans.length)
    state = { ...saved, at: Math.min(saved.at ?? 0, saved.plans.length - 1) };
  const words: Words = { heads: {}, texts: {}, photos: {}, ...read<Words>(WORDS_KEY) };
  const undo: Picks[] = [];
  let part = "hero";
  let tab = "shape";
  let more = false;

  const picks = () => state.plans[state.at] as Picks;
  const save = () => write(BUILD_KEY, state);
  const set = (next: Picks) => {
    undo.push(picks());
    if (undo.length > 40) undo.shift();
    state.plans[state.at] = next;
    save();
  };

  // —— 見本を取り寄せる（分類ごとに1回だけ）——
  const base = fetch(`${data.base}item-base.css`).then((r) => r.text());
  const packs = new Map<string, Promise<Map<string, Piece>>>();
  const pack = (category: string) => {
    let p = packs.get(category);
    if (!p) {
      p = fetch(`${data.base}build/data/${category}.json`)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<Piece[]>;
        })
        .then((list) => new Map(list.map((x) => [x.id, x])));
      p.catch(() => packs.delete(category));
      packs.set(category, p);
    }
    return p;
  };
  const pieceOf = async (k: string): Promise<Piece | undefined> => {
    const all = await pack(partOf(k)?.category ?? k);
    return all.get(picks()[key(k)] ?? "") ?? [...all.values()][0];
  };

  // —— 色と書体 ——
  const colors = (): Record<ColorRole, string> => {
    const own = picks()[key("own")];
    if (own && /^[0-9a-f]{6}$/.test(own)) {
      const x = lchOf(`#${own}`);
      const main = fitContrast(`#${own}`, "#ffffff", 4.5);
      return {
        bg: "#ffffff",
        ink: "#22252b",
        main,
        accent: fitContrast(
          hexOf({ l: 0.58, c: Math.max(0.06, x.c * 0.8), h: x.h + 160 }),
          "#ffffff",
          3,
        ),
      };
    }
    return data.schemes[picks()[key("scheme")] ?? ""] ?? { ...DEFAULT_COLORS };
  };
  /** 色を決めるまでは、見本の色のまま見せる */
  const tinted = () => {
    const own = picks()[key("own")];
    const s = picks()[key("scheme")];
    return Boolean(own || (s && s !== DEFAULT_PICK));
  };
  const font = (slot: string) => data.fonts[picks()[key(slot)] ?? ""];
  // 一覧の見本が使う書体は、見本に出てくる文字だけに絞ってある。ここでは好きな言葉を入れられるので、
  // 全部の文字が入ったものを別の名前（頭に B）で読み、混ざらないようにする
  const fontJobs = new Set<string>();
  const ensureFont = (f?: FontData) => {
    if (!f || fontJobs.has(f.pkg)) return;
    fontJobs.add(f.pkg);
    fetch(`${data.base}fonts/${f.pkg}.css`)
      .then((r) => r.text())
      .then((css) => {
        const named = css
          .replace(/font-family:\s*'/g, "font-family: 'B ")
          .replaceAll("url(./", `url(${data.base}fonts/`);
        document.head.append(h("style", {}, named));
      })
      .catch(() => fontJobs.delete(f.pkg));
  };
  const stack = (f?: FontData) =>
    f ? `"B ${f.family}", ${fontFallback(f.typeface)}` : "var(--site-font)";
  /** 書き換えた区画では、見本の CSS の中の書体も、全部の文字が入ったものにする */
  const widen = (css: string) => {
    let out = css;
    for (const f of Object.values(data.fonts)) {
      if (!out.includes(`"${f.family}"`)) continue;
      ensureFont(f);
      out = out.replaceAll(`"${f.family}"`, `"B ${f.family}"`);
    }
    return out;
  };
  const touched = (k: string, it: Piece) =>
    Boolean(
      words.heads[k] || words.texts[it.id] || (words.name && (k === "header" || k === "footer")),
    );
  const dress = (el: HTMLElement) => {
    const c = colors();
    const head = font("headFont");
    const body = font("bodyFont");
    ensureFont(head);
    ensureFont(body);
    const vars: Record<string, string> = {
      surface: c.bg,
      ink: c.ink,
      main: c.main,
      "on-main": onColor(c.main),
      deep: `color-mix(in oklab, ${c.main} 65%, #000000)`,
      sub: c.accent,
    };
    for (const [k, d] of Object.entries(DERIVED_MIX))
      vars[k] = `color-mix(in oklab, ${c[d.from]} ${d.p * 100}%, ${c.bg})`;
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(`--dc-${k}`, v);
    if (head) el.style.setProperty("--pv-head", stack(head));
    else el.style.removeProperty("--pv-head");
    el.style.fontFamily = stack(body);
  };

  // —— 見本を影の中に入れる ——
  const mount = (el: HTMLElement, it: Piece, css: string, k: string) => {
    const shadow = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>${css}</style><style>${touched(k, it) ? widen(it.css) : it.css}</style>${it.html}`;
    el.toggleAttribute("data-loop", Boolean(it.loop));
    el.setAttribute("data-playing", "");
    paint(el, it);
  };
  /** 決めた色に合わせて、見本の中の色を寄せる */
  const paint = (el: HTMLElement, it: Piece) => {
    for (const p of [...el.style]) if (p.startsWith("--k")) el.style.removeProperty(p);
    const map = tinted() ? recolor(it.css, it.html, colors()) : new Map<string, string>();
    for (const [k, v] of recolorVars(it.css, map)) el.style.setProperty(k, v);
    for (const x of el.shadowRoot?.querySelectorAll<HTMLElement>("[style]") ?? []) {
      const from = x.dataset.from ?? x.getAttribute("style") ?? "";
      x.dataset.from = from;
      x.setAttribute(
        "style",
        from.replace(/(--[\w-]+:\s*)(#[0-9a-f]{6})\b/gi, (all, p: string, hex: string) => {
          const to = map.get(hex.toLowerCase());
          return to ? p + to : all;
        }),
      );
    }
  };

  // —— 言葉と写真 ——
  const units = (shadow: ShadowRoot) => {
    const out: Text[] = [];
    const w = document.createTreeWalker(shadow, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const t = w.currentNode as Text;
      if (t.data.trim() && !t.parentElement?.closest("style,svg,option,textarea,.vh,.sr"))
        out.push(t);
    }
    return out;
  };
  /** 見出し：文字と改行だけでできているもの（飾りの入った見出しは、ほかの言葉と同じに扱う） */
  const headOf = (shadow: ShadowRoot): HTMLElement | null => {
    const el = shadow.querySelector<HTMLElement>("h1:not(.vh,.sr),h2:not(.vh,.sr)");
    if (!el) return null;
    if (layers(el)) return el;
    if (el.hasAttribute("aria-label")) return null;
    return [...el.childNodes].every((n) => n.nodeType === 3 || n.nodeName === "BR") ? el : null;
  };
  /** 同じ言葉をずらして重ねた見出し。どの層にも同じ言葉を入れる */
  const layers = (el: HTMLElement): HTMLElement[] | null => {
    const all = [...el.children] as HTMLElement[];
    return all.length > 1 &&
      all.length === el.childNodes.length &&
      all.every((x) => x.tagName === "SPAN" && x.textContent === all[0]?.textContent)
      ? all
      : null;
  };
  const lines = (el: HTMLElement) =>
    [...(layers(el)?.[0] ?? el).childNodes]
      .map((n) => (n.nodeName === "BR" ? "\n" : (n.textContent ?? "")))
      .join("");
  const NAME = ".lg,.logo,.brand";
  /** 入れた言葉の、もとの中身。文字の大きさを決めるときに比べる */
  const was = new WeakMap<HTMLElement, Node[]>();
  const inside = (nodes: Node[]) =>
    nodes.flatMap((n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      // 書体の上下の空きは、文字が無いので除く
      return [...range.getClientRects()].map((b) => ({
        l: b.left,
        r: b.right,
        t: b.top + b.height * 0.18,
        b: b.bottom - b.height * 0.18,
      }));
    });
  /** ほかの文字への重なりと、区画からのはみ出しの数 */
  const trouble = (el: HTMLElement, shadow: ShadowRoot, host: HTMLElement) => {
    const mine = inside([el]);
    const box = host.getBoundingClientRect();
    const edge = box.width * 0.025;
    const others = units(shadow).filter((t) => !el.contains(t));
    const rects = others.flatMap((t) => {
      const press = t.parentElement?.closest("a,button")?.getBoundingClientRect();
      return press
        ? [{ l: press.left, r: press.right, t: press.top, b: press.bottom }]
        : inside([t]);
    });
    const hits = rects.filter((o) =>
      mine.some((m) => m.l < o.r - 1 && m.r > o.l + 1 && m.t < o.b - 1 && m.b > o.t + 1),
    ).length;
    const out = mine.filter(
      (m) =>
        m.l < box.left + edge ||
        m.r > box.right - edge ||
        m.b > box.bottom + 1 ||
        m.t < box.top - 1,
    ).length;
    return { hits, out };
  };
  /** 長い言葉を入れても重ならず、はみ出さない所まで、文字を小さくする */
  const fitIn = (item: HTMLElement) => {
    const shadow = item.shadowRoot;
    for (const el of shadow?.querySelectorAll<HTMLElement>("[data-mine]") ?? []) {
      const orig = was.get(el);
      if (!shadow || !orig) continue;
      el.style.removeProperty("font-size");
      const now = [...el.childNodes];
      el.replaceChildren(...orig.map((n) => n.cloneNode(true)));
      const before = trouble(el, shadow, item);
      const tall = el.getBoundingClientRect().height;
      el.replaceChildren(...now);
      const cs = getComputedStyle(el);
      const size = Number.parseFloat(cs.fontSize);
      // 見出しだけで区画が伸びすぎないよう、もとの高さの1.6倍までにする
      const limit = cs.writingMode === "horizontal-tb" ? Math.max(tall, 1) * 1.6 : Infinity;
      for (let f = 1; f > 0.3; f *= 0.92) {
        if (f < 1) el.style.fontSize = `${size * f}px`;
        const t = trouble(el, shadow, item);
        if (
          t.hits <= before.hits &&
          t.out <= before.out &&
          el.getBoundingClientRect().height <= limit
        )
          break;
      }
    }
  };
  const fit = () => {
    for (const el of root.querySelectorAll<HTMLElement>("[data-b-page] dc-item, .b-card dc-item"))
      fitIn(el);
  };
  const own = (el: HTMLElement) => {
    was.set(
      el,
      [...el.childNodes].map((n) => n.cloneNode(true)),
    );
    el.dataset.mine = "";
  };
  const fill = (el: HTMLElement, k: string, it: Piece) => {
    const shadow = el.shadowRoot;
    if (!shadow) return;
    if (words.name && (k === "header" || k === "footer")) {
      for (const x of shadow.querySelectorAll<HTMLElement>(NAME))
        if (!x.children.length && x.textContent?.trim()) {
          own(x);
          x.textContent = words.name;
        }
      for (const t of units(shadow)) {
        const year = /^(\s*©\s*(?:\d{4}\s+)?)\S/.exec(t.data);
        if (year) t.data = `${year[1]}${words.name}`;
      }
    }
    const head = headOf(shadow);
    const mine = words.heads[k];
    if (head && mine) {
      own(head);
      if (head.hasAttribute("aria-label")) head.setAttribute("aria-label", mine.replace(/\n/g, ""));
      for (const x of layers(head) ?? [head])
        x.replaceChildren(
          ...mine.split("\n").flatMap((l, i) => (i ? [document.createElement("br"), l] : [l])),
        );
    }
    const swap = words.texts[it.id];
    if (swap)
      for (const t of units(shadow)) {
        const to = swap[t.data.trim()];
        if (to !== undefined && !(head?.contains(t) && mine)) t.data = to;
      }
    const photos = words.photos[k];
    if (photos)
      shadow.querySelectorAll("svg.pic").forEach((svg, i) => {
        const src = photos[i];
        if (!src) return;
        const img = h("img", { class: svg.getAttribute("class") ?? "pic", src, alt: "" });
        img.style.objectFit = "cover";
        svg.replaceWith(img);
      });
  };
  const keepWords = () => {
    if (!write(WORDS_KEY, words))
      note("写真が大きく、この端末に残せませんでした。このページを閉じるまでは使えます");
  };
  const note = (text: string) => {
    $("[data-b-note]").textContent = text;
    say(text);
  };

  // —— ページを組む ——
  const made = new Map<string, { el: HTMLElement; item: HTMLElement; piece: Piece }>();
  const order = () => ["header", ...sections(picks()), "footer"];
  const view = () => state.view ?? (scroller.clientWidth >= 560 ? "pc" : "sp");
  const full = () => root.hasAttribute("data-full");
  const rescale = () => {
    const w = WIDTH[view()];
    page.style.width = `${w}px`;
    const z = Math.min(full() && view() === "pc" ? 2 : 1, scroller.clientWidth / w);
    page.style.zoom = String(z);
    fit();
  };
  // 書体が届くと文字の幅が変わる
  document.fonts.addEventListener("loadingdone", () => fit());
  const seen = new Set<string>();
  /** 選んだ動きで、区画を出す */
  const enter = (k: string, kind: MotionId = motionOf(picks())) => {
    const m = made.get(k);
    if (!m) return;
    seen.add(k);
    m.el.classList.remove("wait");
    if (kind === "none" || still()) return;
    const side = order().indexOf(k) % 2 ? "-80px" : "80px";
    const from: Record<Exclude<MotionId, "none">, Keyframe[]> = {
      fade: [{ opacity: 0 }, { opacity: 1 }],
      up: [
        { opacity: 0, translate: "0 90px" },
        { opacity: 1, translate: "0 0" },
      ],
      side: [
        { opacity: 0, translate: `${side} 0` },
        { opacity: 1, translate: "0 0" },
      ],
      zoom: [
        { opacity: 0, scale: 0.86 },
        { opacity: 1, scale: 1 },
      ],
      wipe: [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }],
      drop: [
        { opacity: 0, translate: "0 -110px", offset: 0 },
        { opacity: 1, translate: "0 0", offset: 0.55 },
        { translate: "0 -22px", offset: 0.75 },
        { translate: "0 0", offset: 1 },
      ],
    };
    m.item.getAnimations().forEach((a) => {
      if (a.id === "enter") a.cancel();
    });
    const a = m.item.animate(from[kind], {
      duration: speedOf(picks()).ms,
      easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
      fill: "backwards",
    });
    a.id = "enter";
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const k = (e.target as HTMLElement).dataset.bPart ?? "";
        if (e.isIntersecting && !seen.has(k)) enter(k);
      }
    },
    { root: scroller, rootMargin: "0px 0px -12% 0px" },
  );
  /** まだ見ていない区画は、出てくるまで隠しておく（動きを決めたときだけ） */
  const arm = () => {
    const on = motionOf(picks()) !== "none" && !still();
    for (const [k, m] of made) m.el.classList.toggle("wait", on && !seen.has(k));
  };

  let turn = 0;
  /** 入れ直しが要る描き直しを、次の操作が追い越しても忘れない */
  let refill = false;
  const render = async (opt: { fresh?: string; again?: boolean } = {}) => {
    const mine = ++turn;
    refill ||= Boolean(opt.again);
    const keys = order();
    let css: string;
    let list: (Piece | undefined)[];
    try {
      [css, ...list] = (await Promise.all([base, ...keys.map(pieceOf)])) as [
        string,
        ...(Piece | undefined)[],
      ];
    } catch {
      note("見本を読み込めませんでした。電波の良い所で、もう一度開いてください");
      return;
    }
    // 読み込みを待つ間に次の操作があれば、そちらに任せる
    if (mine !== turn) return;
    dress(page);
    for (const k of made.keys())
      if (!keys.includes(k)) {
        io.unobserve(made.get(k)?.el as Element);
        made.delete(k);
        seen.delete(k);
      }
    keys.forEach((k, i) => {
      const it = list[i];
      if (!it) return;
      let m = made.get(k);
      if (!m) {
        const item = h("dc-item", { class: "b-item", inert: "" });
        const label = partOf(k)?.label ?? k;
        const hit = h("button", {
          type: "button",
          class: "b-hit",
          "data-b-part-hit": k,
          "aria-label": `${label}を選ぶ`,
        });
        const el = h("div", { class: "b-part", "data-b-part": k, "data-label": label }, item, hit);
        m = { el, item, piece: it };
        made.set(k, m);
        io.observe(el);
        mount(item, it, css, k);
        fill(item, k, it);
      } else if (m.piece !== it || refill) {
        m.piece = it;
        mount(m.item, it, css, k);
        fill(m.item, k, it);
      } else paint(m.item, it);
    });
    refill = false;
    const now = keys.flatMap((k) => made.get(k)?.el ?? []);
    if (now.some((el, i) => page.children[i] !== el) || page.children.length !== now.length)
      page.replaceChildren(...now);
    root.removeAttribute("data-wait");
    rescale();
    mark();
    arm();
    // ページが組み上がる前に「言葉と写真」を開いていたら、足りない欄を足す（入力中の欄は残す）
    const box = $('[data-b-panel="words"]');
    if (tab === "words" && box.children.length === WORDS_HEAD)
      box.append(...wordsPanel().slice(WORDS_HEAD));
    if (opt.fresh) {
      reveal(opt.fresh);
      enter(opt.fresh, motionOf(picks()) === "none" ? "fade" : undefined);
    }
  };
  const mark = () => {
    for (const [k, m] of made)
      m.el.toggleAttribute("data-now", k === part && (tab === "shape" || tab === "words"));
  };
  const reveal = (k: string) => {
    const el = made.get(k)?.el;
    if (!el) return;
    const top =
      el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    // 区画が枠の中に見えていれば動かさない
    const at = top - scroller.scrollTop;
    if (at >= 0 && at < scroller.clientHeight * 0.45) return;
    scroller.scrollTo({ top: Math.max(0, top - 12), behavior: still() ? "auto" : "smooth" });
  };

  // —— 右の操作 ——
  const lazy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        lazy.unobserve(e.target);
        (e.target as HTMLElement & { fillIn?: () => void }).fillIn?.();
      }
    },
    { rootMargin: "300px" },
  );
  const button = (attrs: Record<string, string>, ...kids: (Node | string)[]) =>
    h("button", { type: "button", ...attrs }, ...kids);

  const partList = () => {
    const keys = order();
    return h(
      "ol",
      { class: "b-list", "aria-label": "ページの区画" },
      ...keys.map((k) =>
        h(
          "li",
          {},
          button(
            { "data-b-go": k, ...(k === part ? { "aria-current": "true" } : {}) },
            partOf(k)?.label ?? k,
          ),
        ),
      ),
    );
  };

  const shapePanel = async (): Promise<Node[]> => {
    const p = partOf(part) ?? HEADER;
    const all = [...(await pack(p.category)).values()];
    const css = await base;
    const cur = (await pieceOf(part))?.id;
    const keys = sections(picks());
    const i = keys.indexOf(part);
    // 新しいものから。いまの形は必ず先頭に置く
    const rest = all.filter((x) => x.id !== cur).reverse();
    const shown = [...all.filter((x) => x.id === cur), ...rest].slice(0, more ? 999 : FEW);
    const w = WIDTH[view()];
    const cards = shown.map((it) => {
      const item = h("dc-item", { class: "b-item" });
      const win = h("span", { class: "b-win", inert: "", "aria-hidden": "true" }, item);
      item.style.width = `${w}px`;
      dress(item);
      (win as HTMLElement & { fillIn?: () => void }).fillIn = () => {
        mount(item, it, css, part);
        fill(item, part, it);
        fitIn(item);
        const z = win.clientWidth / w;
        item.style.zoom = String(z || 0.3);
      };
      lazy.observe(win);
      return h(
        "li",
        {},
        button(
          { class: "b-card", "data-b-use": it.id, "aria-pressed": String(it.id === cur) },
          win,
          h("span", { class: "b-nm" }, it.name),
        ),
      );
    });
    const off = PARTS.filter((x) => !keys.includes(x.key));
    return [
      partList(),
      h(
        "div",
        { class: "b-head" },
        h("h2", {}, p.label),
        ...(i >= 0
          ? [
              button(
                { class: "b-act", "data-b-move": "-1", ...(i === 0 ? { disabled: "" } : {}) },
                "↑ 上へ",
              ),
              button(
                {
                  class: "b-act",
                  "data-b-move": "1",
                  ...(i === keys.length - 1 ? { disabled: "" } : {}),
                },
                "↓ 下へ",
              ),
              button({ class: "b-act", "data-b-off": "" }, "× 外す"),
            ]
          : []),
      ),
      h("ul", { class: "b-cards" }, ...cards),
      ...(more || all.length <= FEW
        ? []
        : [
            button(
              { class: "b-more", "data-b-more": "" },
              `ほかの形も見る（あと ${all.length - FEW}）`,
            ),
          ]),
      ...(off.length
        ? [
            h("h2", {}, "ページに足す"),
            h(
              "ul",
              { class: "b-add" },
              ...off.map((x) => h("li", {}, button({ "data-b-add": x.key }, `＋ ${x.label}`))),
            ),
          ]
        : []),
    ];
  };

  /** 見本が届く前から出せる欄の数（名前・区画の一覧・区画の名前） */
  const WORDS_HEAD = 3;
  const wordsPanel = (): Node[] => {
    const field = (label: string, input: HTMLElement) =>
      h("label", { class: "b-field" }, h("span", {}, label), input);
    const text = (attrs: Record<string, string>, value: string) => {
      const el = h("input", { type: "text", maxlength: "80", autocomplete: "off", ...attrs });
      (el as HTMLInputElement).value = value;
      return el;
    };
    const m = made.get(part);
    const piece = m?.piece;
    const out: Node[] = [
      field("お店・会社の名前", text({ "data-b-name": "" }, words.name ?? "")),
      partList(),
      h("h2", {}, partOf(part)?.label ?? ""),
    ];
    if (!m || !piece) return out;
    // 元の言葉は、書き換える前の見本から読む
    const plain = h("div");
    const shadow = plain.attachShadow({ mode: "open" });
    shadow.innerHTML = piece.html;
    const head = headOf(shadow);
    if (head) {
      const ta = h("textarea", { "data-b-headline": "", rows: "2", maxlength: "80" });
      (ta as HTMLTextAreaElement).value = words.heads[part] ?? lines(head);
      out.push(field("見出し（改行できます）", ta));
    }
    const photos = shadow.querySelectorAll("svg.pic").length;
    for (let i = 0; i < photos; i++) {
      const has = Boolean(words.photos[part]?.[i]);
      out.push(
        h(
          "div",
          { class: "b-photo" },
          field(
            photos > 1 ? `写真 ${i + 1} を選ぶ` : "写真を選ぶ",
            h("input", { type: "file", accept: "image/*", "data-b-photo": String(i) }),
          ),
          ...(has ? [button({ class: "b-act", "data-b-unphoto": String(i) }, "絵に戻す")] : []),
        ),
      );
    }
    const skip = new Set<string>();
    const rows: Node[] = [];
    for (const t of units(shadow)) {
      const from = t.data.trim();
      if (head?.contains(t) || skip.has(from)) continue;
      if (part === "header" || part === "footer")
        if (t.parentElement?.matches(NAME) || from.startsWith("©")) continue;
      skip.add(from);
      rows.push(field(from, text({ "data-b-text": from }, words.texts[piece.id]?.[from] ?? from)));
    }
    if (rows.length)
      out.push(
        h(
          "details",
          { class: "b-texts" },
          h("summary", {}, `ほかの言葉（${rows.length}）`),
          ...rows,
        ),
      );
    return out;
  };

  const chosen = async () => {
    const list = await Promise.all(
      order().map(async (k) => {
        const it = await pieceOf(k);
        return h(
          "li",
          {},
          h("span", {}, partOf(k)?.label ?? k),
          ` ${it?.name} `,
          h("small", { class: "num" }, it?.no ?? ""),
        );
      }),
    );
    $("[data-b-chosen]").replaceChildren(...list);
    const hash = encodeShare({ favorites: [], picks: picks() }, DEFAULT_PICK);
    $<HTMLAnchorElement>("[data-b-preview]").href = `${data.base}preview/${hash}`;
  };

  let job = 0;
  const panel = async (focus?: string) => {
    const mine = ++job;
    for (const b of root.querySelectorAll<HTMLElement>("[data-b-tab]"))
      b.setAttribute("aria-selected", String(b.dataset.bTab === tab));
    for (const b of root.querySelectorAll<HTMLElement>("[data-b-panel]"))
      b.hidden = b.dataset.bPanel !== tab;
    if (tab === "shape") {
      const kids = await shapePanel().catch(() => []);
      if (mine === job) $('[data-b-panel="shape"]').replaceChildren(...kids);
    } else if (tab === "words") $('[data-b-panel="words"]').replaceChildren(...wordsPanel());
    else if (tab === "send") await chosen();
    for (const b of root.querySelectorAll<HTMLElement>("[data-b-scheme]"))
      b.setAttribute(
        "aria-pressed",
        String(
          !picks()[key("own")] && b.dataset.bScheme === (picks()[key("scheme")] ?? DEFAULT_PICK),
        ),
      );
    for (const b of root.querySelectorAll<HTMLElement>("[data-b-font]"))
      b.setAttribute("aria-pressed", String(b.dataset.bFont === (picks()[key("headFont")] ?? "")));
    for (const b of root.querySelectorAll<HTMLElement>("[data-b-motion]"))
      b.setAttribute("aria-pressed", String(b.dataset.bMotion === motionOf(picks())));
    for (const b of root.querySelectorAll<HTMLElement>("[data-b-speed]"))
      b.setAttribute("aria-pressed", String(b.dataset.bSpeed === speedOf(picks()).id));
    for (const b of root.querySelectorAll<HTMLElement>("[data-b-view]"))
      b.setAttribute("aria-pressed", String(b.dataset.bView === view()));
    $("[data-b-plans]").replaceChildren(
      ...state.plans.map((_, i) =>
        button({ "data-b-plan": String(i), "aria-pressed": String(i === state.at) }, `案${i + 1}`),
      ),
      ...(state.plans.length < PLANS_MAX
        ? [button({ "data-b-plan": "new" }, "＋ 別の案も作る")]
        : []),
    );
    $<HTMLButtonElement>("[data-b-undo]").disabled = undo.length === 0;
    mark();
    if (focus) root.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  };
  const select = (k: string, move = true) => {
    if (k !== part) more = false;
    part = k;
    if (tab !== "words") tab = "shape";
    void panel(`[data-b-go="${k}"]`);
    if (move) reveal(k);
  };

  // —— はじめる ——
  const begin = (first: Picks) => {
    const want = sectionsFromHearing(
      read<Record<string, Answers>>("hearing:v1")?.web ?? ({} as Answers),
    );
    const next = want ? withSections(first, want) : first;
    if (state.plans.length) set(next);
    else state = { plans: [next], at: 0 };
    save();
    open(want ? "ヒアリングで選んだページに合わせて、区画を並べました" : "");
  };
  const open = (text = "") => {
    root.dataset.step = "build";
    seen.clear();
    part = sections(picks())[0] ?? "header";
    tab = "shape";
    more = false;
    scroller.scrollTop = 0;
    void render({ again: true });
    void panel();
    note(text);
  };

  root.addEventListener("click", async (e) => {
    const t = (e.target as Element).closest<HTMLElement>("button");
    if (!t) return;
    const d = t.dataset;
    if (d.bStart !== undefined) {
      begin(JSON.parse(d.bStart) as Picks);
      root.scrollIntoView({ block: "start" });
      $("[data-b-tab='shape']").focus({ preventScroll: true });
    } else if (d.bAgain !== undefined) {
      root.dataset.step = "start";
      $("[data-b-start]").focus();
    } else if (d.bResume !== undefined) open();
    else if (d.bPartHit) {
      if (tab === "words") {
        const m = made.get(d.bPartHit);
        select(d.bPartHit, false);
        if (m?.item.shadowRoot) pointAt(m.item.shadowRoot, e.clientX, e.clientY);
      } else select(d.bPartHit, false);
    } else if (d.bGo) select(d.bGo);
    else if (d.bTab) {
      tab = d.bTab;
      void panel();
      if (tab === "motion") again();
    } else if (d.bMore !== undefined) {
      more = true;
      await panel();
      root.querySelectorAll<HTMLElement>(".b-card")[FEW]?.focus();
    } else if (d.bUse) {
      set({ ...picks(), [key(part)]: d.bUse });
      for (const b of root.querySelectorAll<HTMLElement>("[data-b-use]"))
        b.setAttribute("aria-pressed", String(b === t));
      $<HTMLButtonElement>("[data-b-undo]").disabled = false;
      await render({ fresh: part });
      say(`${partOf(part)?.label}を替えました`);
    } else if (d.bAdd) {
      set(withSections(picks(), addSection(sections(picks()), d.bAdd)));
      part = d.bAdd;
      more = false;
      await render({ fresh: part });
      void panel(`[data-b-go="${part}"]`);
      say(`${partOf(part)?.label}を足しました`);
    } else if (d.bOff !== undefined) {
      const keys = sections(picks());
      const i = keys.indexOf(part);
      const left = keys.filter((k) => k !== part);
      say(`${partOf(part)?.label}を外しました`);
      set(withSections(picks(), left));
      part = left[Math.min(i, left.length - 1)] ?? "header";
      await render();
      void panel(`[data-b-go="${part}"]`);
    } else if (d.bMove) {
      const next = moveSection(sections(picks()), part, d.bMove === "1" ? 1 : -1);
      set(withSections(picks(), next));
      await render();
      reveal(part);
      await panel(`[data-b-move="${d.bMove}"]`);
      if (document.activeElement === document.body)
        root.querySelector<HTMLElement>(`[data-b-go="${part}"]`)?.focus({ preventScroll: true });
      say(`${partOf(part)?.label}は上から ${next.indexOf(part) + 1} 番目です`);
    } else if (d.bScheme) {
      const { [key("own")]: _, ...rest } = picks();
      set({ ...rest, [key("scheme")]: d.bScheme });
      await render();
      void panel();
    } else if (d.bFont !== undefined) {
      set({ ...picks(), [key("headFont")]: d.bFont });
      await render();
      void panel();
    } else if (d.bMotion) {
      set({ ...picks(), [key("motion")]: d.bMotion });
      again();
      void panel();
    } else if (d.bSpeed) {
      set({ ...picks(), [key("speed")]: d.bSpeed });
      again();
      void panel();
    } else if (d.bReplay !== undefined) again();
    else if (d.bView === "pc" || d.bView === "sp") {
      state.view = d.bView;
      save();
      rescale();
      void panel();
    } else if (d.bPlan) {
      if (d.bPlan === "new") {
        state.plans.push({ ...picks() });
        state.at = state.plans.length - 1;
        note(`案${state.at + 1}を作りました。前の案はそのまま残っています`);
      } else state.at = Number(d.bPlan);
      undo.length = 0;
      save();
      if (!order().includes(part)) part = "header";
      await render();
      void panel(`[data-b-plan="${state.at}"]`);
    } else if (d.bUndo !== undefined) {
      const last = undo.pop();
      if (!last) return;
      state.plans[state.at] = last;
      save();
      if (!order().includes(part)) part = "header";
      await render();
      void panel();
      say("1つ前に戻しました");
    } else if (d.bFull !== undefined) {
      zoom(!full());
    } else if (d.bUnphoto) {
      delete words.photos[part]?.[d.bUnphoto];
      keepWords();
      await render({ again: true });
      void panel();
    } else if (d.bCopy !== undefined) {
      const link = `${location.origin}${location.pathname}${encodeShare({ favorites: [], picks: picks() }, DEFAULT_PICK)}`;
      const box = $<HTMLInputElement>("[data-b-link]");
      box.value = link;
      (box.closest(".b-field") as HTMLElement).hidden = false;
      try {
        await navigator.clipboard.writeText(link);
        note("URLをコピーしました。名前・言葉・写真は入っていません");
      } catch {
        box.select();
        note("下の欄の URL をコピーしてください");
      }
    } else if (d.bPrint !== undefined) {
      for (const k of made.keys()) seen.add(k);
      arm();
      print();
    }
  });

  /** 見えている区画を、選んだ動きでもう一度出す */
  const again = () => {
    seen.clear();
    arm();
    const box = scroller.getBoundingClientRect();
    for (const [k, m] of made) {
      const r = m.el.getBoundingClientRect();
      if (r.top < box.bottom && r.bottom > box.top) enter(k);
    }
  };
  /** 大きく見る：操作を消して、ページだけを画面いっぱいに出す。中のメニューなどにも触れる */
  const zoom = (on: boolean) => {
    root.toggleAttribute("data-full", on);
    document.documentElement.toggleAttribute("data-b-full", on);
    for (const m of made.values()) m.item.inert = !on;
    rescale();
    scroller.scrollTop = 0;
    if (motionOf(picks()) !== "none") again();
    (on ? $("[data-b-close]") : $("[data-b-full]")).focus({ preventScroll: true });
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && full()) zoom(false);
  });

  /** 押した所の言葉・写真の欄へ移る */
  const pointAt = (shadow: ShadowRoot, x: number, y: number) => {
    const hit = (r: DOMRect) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    const range = document.createRange();
    const head = headOf(shadow);
    const go = (sel: string) => {
      const el = root.querySelector<HTMLElement>(sel);
      el?.closest("details")?.setAttribute("open", "");
      el?.focus();
    };
    for (const t of units(shadow)) {
      range.selectNodeContents(t);
      if (![...range.getClientRects()].some(hit)) continue;
      if (head?.contains(t)) return go("[data-b-headline]");
      const piece = made.get(part)?.piece;
      const back = Object.entries(words.texts[piece?.id ?? ""] ?? {}).find(
        ([, v]) => v === t.data,
      )?.[0];
      const name = t.parentElement?.matches(NAME);
      return go(name ? "[data-b-name]" : `[data-b-text="${CSS.escape(back ?? t.data.trim())}"]`);
    }
    const pics = [...shadow.querySelectorAll(".pic")];
    const i = pics.findIndex((p) => hit(p.getBoundingClientRect()));
    if (i >= 0) go(`[data-b-photo="${i}"]`);
  };

  let typing = 0;
  root.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    const v = el.value;
    if (el.matches("[data-b-name]")) words.name = v.trim();
    else if (el.matches("[data-b-headline]")) words.heads[part] = v.trim() ? v : "";
    else if (el.dataset.bText !== undefined) {
      const id = made.get(part)?.piece.id ?? "";
      const mine = words.texts[id] ?? {};
      if (v === el.dataset.bText) delete mine[el.dataset.bText];
      else mine[el.dataset.bText] = v;
      words.texts[id] = mine;
    } else if (el.matches("[data-b-own]")) {
      clearTimeout(typing);
      typing = window.setTimeout(async () => {
        set({ ...picks(), [key("own")]: v.slice(1).toLowerCase() });
        await render();
        void panel();
      }, 120);
      return;
    } else return;
    clearTimeout(typing);
    typing = window.setTimeout(() => {
      keepWords();
      void render({ again: true });
    }, 160);
  });
  root.addEventListener("change", async (e) => {
    const el = e.target as HTMLInputElement;
    const i = el.dataset.bPhoto;
    const file = el.files?.[0];
    if (i === undefined || !file) return;
    try {
      const src = await shrink(file);
      words.photos[part] = { ...words.photos[part], [i]: src };
      note("写真を入れました。写真はこの端末の中だけにあります");
      keepWords();
      await render({ again: true });
      void panel();
    } catch {
      note("この写真は読み込めませんでした。JPEG か PNG の写真を選んでください");
    }
  });

  // 書体の見本は、色と書体の欄を開いたときに読む
  root.querySelector('[data-b-tab="color"]')?.addEventListener(
    "click",
    () => {
      for (const b of root.querySelectorAll<HTMLElement>("[data-b-font]")) {
        const f = data.fonts[b.dataset.bFont ?? ""];
        ensureFont(f);
        const nm = b.querySelector<HTMLElement>(".b-face");
        if (f && nm) nm.style.fontFamily = stack(f);
      }
    },
    { once: true },
  );
  new ResizeObserver(rescale).observe(scroller);

  // 送られてきた組み立ては、新しい案として開く（手元の案は消さない）
  const shared = decodeShare(location.hash, DEFAULT_PICK)?.picks;
  if (shared && Object.keys(shared).some((k) => k.startsWith("web-top:"))) {
    state.plans = [...state.plans, shared].slice(-PLANS_MAX);
    state.at = state.plans.length - 1;
    save();
    history.replaceState(null, "", location.pathname + location.search);
    open("送られてきた組み立てを開きました");
  } else {
    $("[data-b-resume]").hidden = state.plans.length === 0;
  }
  root.inert = false;
}

/** 写真を長い辺 1200px に縮める（端末の保存場所に収めるため） */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}
