// テストページ：1枚のページに全部の部品が入っていて、選んだ見本・書体・色がその場で反映される。
// A と B の2つの組を持ち、並べて見比べるか、同じ場所で切り替えて見比べる
import type { Piece } from "../lib/build";
import { type ColorRole, DEFAULT_COLORS } from "../lib/preview";
import { DEFAULT_PICK, decodeShare } from "../lib/share";
import {
  differ,
  firstPicks,
  mix,
  readTry,
  type Side,
  TRY_CATEGORIES,
  TRY_KEY,
  TRY_PARTS,
  type TryPicks,
  tryHash,
} from "../lib/try";
import {
  dressColors,
  type FontData,
  fitIn,
  fontKit,
  h,
  headOf,
  layers,
  own,
  ownColors,
  paint,
  read,
  units,
  write,
} from "./build-core";

interface State {
  a: TryPicks;
  b?: TryPicks | undefined;
  on: Side;
  pair: boolean;
  view?: "pc" | "sp" | undefined;
}
interface Data {
  base: string;
  schemes: Record<string, { name: string; colors: Record<ColorRole, string> }>;
  fonts: Record<string, FontData & { name: string }>;
  paths: Record<string, string>;
}
type Face = "both" | "headFont" | "bodyFont";

const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);
const button = (attrs: Record<string, string>, ...kids: (Node | string)[]) =>
  h("button", { type: "button", ...attrs }, ...kids);

// —— ボタン：どの見本でも同じ言葉にして、形だけを見比べられるようにする ——
const wordy = (t: Text) => !t.parentElement?.closest("small,kbd,i,u,strong,[aria-hidden]");
/** 自分の地を持たない明るい文字のボタンで、下に色の面があるもの（面が無いと読めない） */
const ground = (el: HTMLElement): HTMLElement | null => {
  const clear = (x: Element) => /^rgba\(.*, 0\)$/.test(getComputedStyle(x).backgroundColor);
  const rgb = (getComputedStyle(el).color.match(/[\d.]+/g) ?? []).map(Number);
  if (!clear(el) || Math.min(...rgb.slice(0, 3)) < 200) return null;
  for (let n = el.parentElement; n; n = n.parentElement) if (!clear(n)) return n;
  return null;
};
/** いちばん主になるボタンだけを残し、言葉を入れ替える。選ぶ並びなど、1つにできないものはそのまま（false） */
export function oneButton(shadow: ShadowRoot, word: string): boolean {
  if (shadow.querySelector('input,[role="radiogroup"],.g')) return false;
  const all = [...shadow.querySelectorAll<HTMLElement>("button,a[href]")].filter(
    (b) => !b.matches(":disabled,[aria-busy]") && !b.hasAttribute("aria-haspopup"),
  );
  const textOf = (b: HTMLElement) =>
    units(shadow)
      .filter((t) => b.contains(t) && wordy(t))
      .sort(
        (x, y) =>
          Number(Boolean(y.parentElement?.closest("b"))) -
            Number(Boolean(x.parentElement?.closest("b"))) ||
          y.data.trim().length - x.data.trim().length,
      )[0];
  const main =
    all.find((b) => b.matches(".p,.main,.primary") && textOf(b)) ??
    all.find((b) => !b.matches(".q") && textOf(b));
  if (!main) return false;
  const text = textOf(main);
  if (!text) return false;
  text.data = word;
  text.parentElement?.setAttribute("data-say", "");
  if (main.hasAttribute("aria-label")) main.setAttribute("aria-label", main.textContent ?? word);
  const under = ground(main);
  // まわりの箱と説明を外す。見本の CSS の選び方が変わらないよう、要素は残して箱だけ消す
  for (let n = main; n.parentElement; n = n.parentElement) {
    for (const x of n.parentElement.children)
      if (x !== n && x.localName !== "style") (x as HTMLElement).style.display = "none";
    if (n.parentElement !== under) n.parentElement.style.display = "contents";
  }
  for (const x of shadow.children)
    if (x.localName !== "style" && !x.contains(main)) (x as HTMLElement).style.display = "none";
  return true;
}

/** 丸い判のような狭いボタンでは、言葉が1行で収まるまで文字を小さくする */
function fitWord(item: HTMLElement): void {
  const el = item.shadowRoot?.querySelector<HTMLElement>("[data-say]");
  const box = el?.closest<HTMLElement>("button,a");
  if (!el || !box) return;
  el.style.removeProperty("font-size");
  const size = Number.parseFloat(getComputedStyle(el).fontSize);
  const range = document.createRange();
  for (let k = 1; k > 0.55; k -= 0.07) {
    if (k < 1) el.style.fontSize = `${size * k}px`;
    const text = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent?.trim());
    if (!text) return;
    range.selectNodeContents(text);
    const lines = [...range.getClientRects()].filter((r) => r.width > 1);
    const b = box.getBoundingClientRect();
    const tall = getComputedStyle(el).writingMode !== "horizontal-tb";
    if (
      tall ||
      (lines.length <= 1 && lines.every((r) => r.left >= b.left + 2 && r.right <= b.right - 2))
    )
      return;
  }
}

// —— 書体：見本の中で決めてある書体にも、選んだ書体を当てる（選ぶまでは見本のまま）——
const HEADS = "h1,h2,h3,.ja{font-family:var(--pv-head,inherit)}";
const letters = (css: string) =>
  css.replace(
    /font-family:\s*("[^;}]+)(?=[;}])/g,
    (_, f: string) => `font-family: var(--pv-set, ${f.trim()})`,
  );
/** 中央にそろえておくもの。ほかは文章の左端にそろえる */
const MIDDLE = new Set(["divider", "pagination", "loading", "empty"]);

export async function setupTry(): Promise<void> {
  const root = document.querySelector<HTMLElement>("[data-try]");
  const data = JSON.parse(document.getElementById("try-data")?.textContent ?? "null") as Data;
  if (!root || !data) return;
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel) as T;
  const $$ = (sel: string) => root.querySelectorAll<HTMLElement>(sel);

  // —— 状態 ——
  const saved = read<State>(TRY_KEY);
  let state: State = saved?.a ? saved : { a: firstPicks(), on: "a", pair: false };
  const undo: string[] = [];
  let part = "button";
  let tab = "part";
  let face: Face = "both";
  /** 見本に触れている間だけ、替えて見せるもの */
  let peek: TryPicks | null = null;
  const save = () => write(TRY_KEY, state);
  const keep = () => {
    undo.push(JSON.stringify(state));
    if (undo.length > 60) undo.shift();
  };
  const mine = (s: Side): TryPicks => state[s] ?? state.a;
  const seen = (s: Side): TryPicks => (peek && s === state.on ? { ...mine(s), ...peek } : mine(s));
  const sides = (): Side[] => (state.b ? ["a", "b"] : ["a"]);
  const note = (text: string) => {
    $("[data-t-note]").textContent = text;
    say(text);
  };

  // —— 見本を取り寄せる ——
  const get = (path: string) =>
    fetch(`${data.base}${path}`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r;
    });
  const css = get("item-base.css").then((r) => r.text());
  const first = get("try/first.json").then((r) => r.json() as Promise<Record<string, Piece>>);
  const packs = new Map<string, Promise<Piece[]>>();
  const pack = (cat: string) => {
    let p = packs.get(cat);
    if (!p) {
      p = get(`build/data/${cat}.json`).then((r) => r.json() as Promise<Piece[]>);
      p.catch(() => packs.delete(cat));
      packs.set(cat, p);
    }
    return p;
  };
  const pieceOf = async (cat: string, id: string | undefined): Promise<Piece | undefined> => {
    const f = (await first)[cat];
    if (!id || f?.id === id) return f;
    return (await pack(cat)).find((x) => x.id === id) ?? f;
  };

  // —— 色と書体 ——
  const { ensureFont, stack, widen } = fontKit(data.base, data.fonts);
  const colorsOf = (p: TryPicks): Record<ColorRole, string> | null => {
    if (p.own && /^[0-9a-f]{6}$/.test(p.own)) return ownColors(`#${p.own}`);
    return data.schemes[p.scheme ?? ""]?.colors ?? null;
  };
  const dress = (el: HTMLElement, p: TryPicks) => {
    const head = data.fonts[p.headFont ?? ""];
    const body = data.fonts[p.bodyFont ?? ""];
    ensureFont(head);
    ensureFont(body);
    dressColors(el, colorsOf(p) ?? { ...DEFAULT_COLORS });
    el.style.setProperty("--pv-head", stack(head ?? body));
    el.style.fontFamily = stack(body);
    if (head) el.style.setProperty("--pv-set", stack(head));
    else el.style.removeProperty("--pv-set");
  };

  // —— 見本を入れる ——
  const mount = (el: HTMLElement, it: Piece, base: string, cat: string, word: string) => {
    const shadow = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    const swaps = word !== "";
    const text = swaps ? widen(it.css) : it.css;
    shadow.innerHTML = `<style>${base}${HEADS}</style><style>${letters(text)}</style>${it.html}`;
    el.dataset.id = it.id;
    el.toggleAttribute("data-loop", Boolean(it.loop));
    el.setAttribute("data-playing", "");
    if (!swaps) return;
    if (cat === "button") {
      const one = oneButton(shadow, word);
      el.toggleAttribute("data-one", one);
      el.toggleAttribute("data-fit", one);
    } else {
      const head = headOf(shadow, ["h1", "h2", "h3"]) ?? shadow.querySelector<HTMLElement>(".ja");
      if (!head) return;
      own(head);
      for (const x of layers(head) ?? [head]) x.textContent = word;
      if (head.hasAttribute("aria-label")) head.setAttribute("aria-label", word);
      el.dataset.fit = "";
    }
  };

  // —— ページ ——
  const tpl = $<HTMLTemplateElement>("template");
  const panes = {} as Record<Side, { box: HTMLElement; scroll: HTMLElement; page: HTMLElement }>;
  for (const s of ["a", "b"] as const) {
    const box = $(`[data-t-pane="${s}"]`);
    const scroll = box.querySelector<HTMLElement>("[data-t-scroll]") as HTMLElement;
    const page = h("div", { class: "page", "data-b-page": "" }, tpl.content.cloneNode(true));
    for (const x of page.querySelectorAll<HTMLElement>("[data-part]"))
      x.append(h("dc-item", { class: "t-item" }));
    scroll.append(page);
    panes[s] = { box, scroll, page };
  }
  const spots = (s: Side, cat: string) => [
    ...panes[s].page.querySelectorAll<HTMLElement>(`[data-part="${cat}"]`),
  ];

  // 見ている場所：何番目のかたまりの、どのあたりか。高さの違う A と B で同じ所を見るために使う
  interface Place {
    i: number;
    f: number;
  }
  const rects = (s: Side) => {
    const { scroll, page } = panes[s];
    const top = scroll.getBoundingClientRect().top;
    return [...page.children].map((x) => {
      const r = x.getBoundingClientRect();
      return { top: r.top - top + scroll.scrollTop, h: r.height };
    });
  };
  const where = (s: Side): Place => {
    const y = panes[s].scroll.scrollTop;
    const all = rects(s);
    const i = Math.max(
      0,
      all.findLastIndex((r) => r.top <= y + 1),
    );
    const r = all[i];
    return { i, f: r?.h ? (y - r.top) / r.h : 0 };
  };
  const expected = new Map<HTMLElement, number>();
  const jump = (s: Side, y: number) => {
    const el = panes[s].scroll;
    el.scrollTop = y;
    expected.set(el, el.scrollTop);
  };
  const go = (s: Side, p: Place) => {
    const r = rects(s)[p.i];
    if (r) jump(s, r.top + r.h * p.f);
  };
  for (const s of ["a", "b"] as const)
    panes[s].scroll.addEventListener(
      "scroll",
      (e) => {
        const el = e.currentTarget as HTMLElement;
        const want = expected.get(el);
        expected.delete(el);
        if (want !== undefined && Math.abs(want - el.scrollTop) < 2) return;
        if (state.pair && state.b) go(s === "a" ? "b" : "a", where(s));
      },
      { passive: true },
    );

  const view = () => state.view ?? (panes[state.on].scroll.clientWidth >= 560 ? "pc" : "sp");
  const rescale = () => {
    for (const s of sides()) {
      const { scroll, page } = panes[s];
      const room = scroll.clientWidth;
      if (!room) continue;
      const w = view() === "pc" ? Math.max(1024, root.hasAttribute("data-full") ? 0 : room) : 375;
      page.style.width = `${w}px`;
      page.style.zoom = String(
        Math.min(root.hasAttribute("data-full") && view() === "pc" ? 1.6 : 1, room / w),
      );
    }
  };
  const fitAll = (scope: ParentNode = root) => {
    for (const el of scope.querySelectorAll<HTMLElement>("dc-item[data-fit]"))
      if (el.offsetWidth) ("one" in el.dataset ? fitWord : fitIn)(el);
  };
  let fitting = 0;
  document.fonts.addEventListener("loadingdone", () => {
    clearTimeout(fitting);
    fitting = window.setTimeout(() => fitAll(), 120);
  });

  const shown: Record<Side, Map<string, string>> = { a: new Map(), b: new Map() };
  const pieces: Record<Side, Map<string, Piece>> = { a: new Map(), b: new Map() };
  let turn = 0;
  const render = async () => {
    const job = ++turn;
    let base: string;
    const want: [Side, string, Piece | undefined][] = [];
    try {
      base = await css;
      await Promise.all(
        sides().flatMap((s) =>
          TRY_CATEGORIES.map(async (cat) => {
            want.push([s, cat, await pieceOf(cat, seen(s)[cat])]);
          }),
        ),
      );
    } catch {
      note("見本を読み込めませんでした。電波の良い所で、もう一度開いてください");
      return;
    }
    if (job !== turn) return;
    // 替えた部品が画面の中で動かないよう、置き場所を覚えてから替える
    const held = sides().map((s) => {
      const el = spots(s, part).find((x) => {
        const r = x.getBoundingClientRect();
        const b = panes[s].scroll.getBoundingClientRect();
        return r.bottom > b.top && r.top < b.bottom;
      });
      return { s, el: shown[s].size ? el : undefined, top: el?.getBoundingClientRect().top ?? 0 };
    });
    for (const s of sides()) {
      const { page } = panes[s];
      const p = seen(s);
      const ink = `${p.scheme ?? ""}/${p.own ?? ""}`;
      const recolor = page.dataset.ink !== ink;
      const c = colorsOf(p);
      dress(page, p);
      page.dataset.ink = ink;
      for (const [side, cat, it] of want) {
        if (side !== s || !it) continue;
        const fresh = shown[s].get(cat) !== it.id;
        if (!fresh && !recolor) continue;
        shown[s].set(cat, it.id);
        pieces[s].set(cat, it);
        for (const spot of spots(s, cat)) {
          const item = spot.querySelector<HTMLElement>("dc-item") as HTMLElement;
          if (fresh) {
            mount(item, it, base, cat, spot.dataset.word ?? "");
            if (spot.closest(".in") && cat !== "button")
              for (const x of item.shadowRoot?.children ?? [])
                if (x.localName !== "style")
                  (x as HTMLElement).style.marginInline = MIDDLE.has(cat) ? "auto" : "0";
            // 1つにまとめられないボタンの組は、はじめの1か所だけに出す
            spot.hidden = cat === "button" && "more" in spot.dataset && !("one" in item.dataset);
          }
          paint(item, it, c);
        }
      }
    }
    rescale();
    fitAll();
    for (const { s, el, top } of held)
      if (el) {
        const d = el.getBoundingClientRect().top - top;
        if (Math.abs(d) > 1) jump(s, panes[s].scroll.scrollTop + d);
      }
    mark();
    root.removeAttribute("data-wait");
  };

  /** 選んでいる部品を、ページの中で見える所へ */
  const reveal = (always = false) => {
    for (const s of sides()) {
      const { scroll } = panes[s];
      const el = spots(s, part)[0];
      if (!el || !scroll.clientHeight) continue;
      const r = el.getBoundingClientRect();
      const b = scroll.getBoundingClientRect();
      if (!always && r.top >= b.top && r.bottom <= b.bottom) continue;
      const room = Math.max(16, (b.height - r.height) / 2);
      jump(s, scroll.scrollTop + r.top - b.top - Math.min(room, b.height * 0.3));
    }
  };
  const mark = () => {
    for (const s of sides())
      for (const x of panes[s].page.querySelectorAll<HTMLElement>("[data-part]"))
        x.toggleAttribute("data-now", tab === "part" && x.dataset.part === part);
  };

  // —— いま替えているもの（部品・書体・色）——
  interface Choice {
    id: string;
    name: string;
  }
  const labelOf = (k: string) =>
    ({ scheme: "色", own: "色", headFont: "見出しの書体", bodyFont: "本文の書体" })[k] ??
    TRY_PARTS.find((x) => x.cat === k)?.label ??
    k;
  const nameOf = (s: Side, k: string): string => {
    const p = mine(s);
    if (k === "scheme" || k === "own")
      return p.own ? `#${p.own}` : (data.schemes[p.scheme ?? ""]?.name ?? "見本のまま");
    if (k === "headFont" || k === "bodyFont") return data.fonts[p[k] ?? ""]?.name ?? "はじめの書体";
    return pieces[s].get(k)?.name ?? "";
  };
  const choices = async (): Promise<Choice[]> => {
    if (tab === "color")
      return Object.entries(data.schemes).map(([id, s]) => ({ id, name: s.name }));
    if (tab === "font") return Object.entries(data.fonts).map(([id, f]) => ({ id, name: f.name }));
    return pack(part);
  };
  /** 選んだ見本1つを、割り当ての形にする */
  const asPicks = (id: string): TryPicks => {
    if (tab === "color") return { scheme: id, own: "" };
    if (tab === "font") return face === "both" ? { headFont: id, bodyFont: id } : { [face]: id };
    return { [part]: id };
  };
  const current = () => {
    const p = mine(state.on);
    if (tab === "color") return p.own ? "" : (p.scheme ?? "");
    if (tab === "font") return p[face === "both" ? "headFont" : face] ?? "";
    return p[part] ?? TRY_PARTS.find((x) => x.cat === part)?.first ?? "";
  };
  const bar = async () => {
    const list = await choices().catch(() => [] as Choice[]);
    const i = list.findIndex((x) => x.id === current());
    $("[data-t-what]").textContent =
      tab === "font"
        ? { both: "見出しと本文の書体", headFont: "見出しの書体", bodyFont: "本文の書体" }[face]
        : tab === "color"
          ? "色"
          : labelOf(part);
    $("[data-t-name]").textContent =
      list[i]?.name ?? (mine(state.on).own ? "選んだ色" : "はじめのまま");
    $("[data-t-count]").textContent = `${i >= 0 ? i + 1 : "–"} / ${list.length}`;
  };
  const step = async (d: 1 | -1) => {
    const list = await choices();
    const i = list.findIndex((x) => x.id === current());
    const to = list[(i + d + list.length) % list.length];
    if (to) await choose(asPicks(to.id));
  };

  const choose = async (add: TryPicks) => {
    peek = null;
    keep();
    state = { ...state, [state.on]: mix(mine(state.on), add) };
    save();
    await render();
    if (tab === "part") reveal();
    press();
    heads();
    await bar();
    say(`${$("[data-t-what]").textContent}を「${$("[data-t-name]").textContent}」に替えました`);
  };

  // —— 上の列と、A・B の頭 ——
  const heads = () => {
    const d = state.b ? differ(state.a, state.b) : [];
    for (const s of ["a", "b"] as const) {
      const keys = [...new Set(d.map((k) => (k === "own" ? "scheme" : k)))];
      const text = keys
        .slice(0, 3)
        .map((k) => `${labelOf(k)}：${nameOf(s, k)}`)
        .join("、");
      panes[s].box
        .querySelector("[data-t-diff]")
        ?.replaceChildren(
          keys.length ? `${text}${keys.length > 3 ? ` ほか${keys.length - 3}` : ""}` : "同じ組",
        );
      panes[s].box.toggleAttribute("data-on", s === state.on);
    }
  };
  const press = () => {
    const cur = current();
    for (const b of $$("[data-t-use]"))
      b.setAttribute("aria-pressed", String(b.dataset.tUse === cur));
    for (const b of $$("[data-t-side]"))
      b.setAttribute("aria-pressed", String(!state.pair && b.dataset.tSide === state.on));
    $("[data-t-pair]").setAttribute("aria-pressed", String(state.pair));
    for (const b of $$("[data-t-view]"))
      b.setAttribute("aria-pressed", String(b.dataset.tView === view()));
    for (const b of $$("[data-t-face]"))
      b.setAttribute("aria-pressed", String(b.dataset.tFace === face));
    $<HTMLButtonElement>("[data-t-undo]").disabled = undo.length === 0;
    $("[data-t-into]").textContent = state.b
      ? `押すと ${state.on.toUpperCase()} に入ります`
      : "押すとページに入ります";
  };
  /** A・B の出し方を画面に合わせる。同じ場所を見たままにする */
  const arrange = async (from: Side = state.on) => {
    const at = shown[from].size && panes[from].scroll.clientHeight ? where(from) : null;
    root.toggleAttribute("data-pair", state.pair);
    for (const s of ["a", "b"] as const) panes[s].box.hidden = !state.pair && s !== state.on;
    rescale();
    await render();
    if (at) for (const s of sides()) if (panes[s].scroll.clientHeight) go(s, at);
    press();
    heads();
    await bar();
  };
  const toSide = async (s: Side) => {
    const from = state.on;
    const made = s === "b" && !state.b;
    if (made) {
      keep();
      state.b = { ...state.a };
    }
    state = { ...state, on: s };
    save();
    await arrange(from);
    if (made) note("Aを写してBを作りました。ここから選ぶものは、Bだけに入ります");
    else note("");
  };
  const toPair = async (on: boolean, b?: TryPicks) => {
    const made = on && !state.b;
    if (made || b) keep();
    const from = state.on;
    const next = b ?? state.b ?? { ...state.a };
    state = { ...state, pair: on, b: next, on: made || b ? "b" : state.on };
    save();
    await arrange(from);
    note(
      made && !b
        ? "左がA、右がBです。選んだものは、しるしの付いた側に入ります。頭を押すと側を替えられます"
        : "",
    );
  };

  // —— 選ぶ欄 ——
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
  let filled = "";
  let job = 0;
  const cards = async () => {
    const want = part;
    const my = ++job;
    $<HTMLSelectElement>("[data-t-part]").value = part;
    const p = TRY_PARTS.find((x) => x.cat === part);
    if (!p) return;
    const more = $<HTMLAnchorElement>("[data-t-more]");
    more.href = `${data.base}${data.paths[part]}`;
    more.textContent = `${p.label}の一覧を見る →`;
    if (filled === want) return;
    let base: string;
    let list: Piece[];
    try {
      [base, list] = await Promise.all([css, pack(part)]);
    } catch {
      return;
    }
    if (my !== job) return;
    filled = want;
    const ul = $("[data-t-cards]");
    ul.dataset.size = p.w >= 1000 ? "wide" : "small";
    const word = part === "button" ? "申し込む" : part === "heading" ? "はじめての方へ" : "";
    // 新しいものから
    ul.replaceChildren(
      ...[...list].reverse().map((it) => {
        const item = h("dc-item", { class: "t-item" });
        item.style.width = `${p.w}px`;
        const win = h("span", { class: "t-win", inert: "", "aria-hidden": "true" }, item);
        (win as HTMLElement & { fillIn?: () => void }).fillIn = () => {
          item.style.zoom = String((win.clientWidth || 160) / p.w);
          mount(item, it, base, part, word);
          paint(item, it, colorsOf(mine(state.on)));
          (item as HTMLElement & { piece?: Piece }).piece = it;
          if ("fit" in item.dataset) ("one" in item.dataset ? fitWord : fitIn)(item);
        };
        lazy.observe(win);
        return h(
          "li",
          {},
          button(
            { class: "t-card", "data-t-use": it.id, "aria-pressed": "false" },
            win,
            h("span", { class: "t-nm" }, it.name),
          ),
          button(
            {
              class: "t-vs",
              "data-t-vs": it.id,
              "aria-label": `${it.name}を今のものと並べて比べる`,
            },
            "並べて比べる",
          ),
        );
      }),
    );
    dress(ul, mine(state.on));
    press();
  };
  /** 選ぶ欄の見本も、いまの色と書体にそろえる */
  const redress = () => {
    const ul = $("[data-t-cards]");
    dress(ul, mine(state.on));
    const c = colorsOf(mine(state.on));
    for (const el of ul.querySelectorAll<HTMLElement & { piece?: Piece }>("dc-item"))
      if (el.piece) paint(el, el.piece, c);
  };
  const panel = async () => {
    for (const b of $$("[data-t-tab]"))
      b.setAttribute("aria-selected", String(b.dataset.tTab === tab));
    for (const b of $$("[data-t-panel]")) b.hidden = b.dataset.tPanel !== tab;
    if (tab === "part") {
      await cards();
      redress();
    } else if (tab === "font")
      for (const b of $$("[data-t-panel='font'] [data-t-use]")) {
        const f = data.fonts[b.dataset.tUse ?? ""];
        ensureFont(f);
        const nm = b.querySelector<HTMLElement>(".t-face");
        if (f && nm) nm.style.fontFamily = stack(f);
      }
    else if (tab === "send") {
      const d = differ(firstPicks(), mine(state.on));
      $("[data-t-chosen]").replaceChildren(
        ...(d.length
          ? [...new Set(d.map((k) => (k === "own" ? "scheme" : k)))].map((k) => {
              const cat = data.paths[k];
              const id = mine(state.on)[k];
              const text = nameOf(state.on, k);
              return h(
                "li",
                {},
                h("span", {}, labelOf(k)),
                cat && id ? h("a", { href: `${data.base}${cat}${id}/` }, text) : text,
              );
            })
          : [h("li", {}, "まだ何も替えていません")]),
      );
    }
    mark();
    press();
    await bar();
  };
  const select = async (cat: string, move: boolean) => {
    part = cat;
    tab = "part";
    if (move) reveal(true);
    await panel();
  };

  // —— 操作 ——
  const enlarge = (on: boolean) => {
    const at = where(state.on);
    root.toggleAttribute("data-full", on);
    document.documentElement.toggleAttribute("data-b-full", on);
    rescale();
    fitAll();
    for (const s of sides()) if (panes[s].scroll.clientHeight) go(s, at);
    $("[data-t-full]").textContent = on ? "選ぶ欄に戻る" : "大きく見る";
  };
  root.addEventListener("click", async (e) => {
    const target = e.target as Element;
    const spot = target.closest<HTMLElement>("[data-part]");
    if (spot) {
      // ページの部品を押すと、その部品の選ぶ欄が開く（部品そのものも動く）
      const s = spot.closest<HTMLElement>("[data-t-pane]")?.dataset.tPane as Side;
      if (s !== state.on) {
        state = { ...state, on: s };
        save();
        heads();
      }
      if (!root.hasAttribute("data-full") && (spot.dataset.part !== part || tab !== "part"))
        await select(spot.dataset.part ?? part, false);
      else press();
      return;
    }
    const t = target.closest<HTMLElement>("button");
    if (!t) return;
    const d = t.dataset;
    if (d.tUse) {
      await choose(asPicks(d.tUse));
      if (tab !== "part") redress();
    } else if (d.tVs) {
      const add = asPicks(d.tVs);
      await toPair(true, mix(state.a, add));
      if (tab === "part") reveal(true);
      note("左がいまのもの（A）、右が選んだもの（B）です。良いほうの「こちらに決める」を押します");
    } else if (d.tStep) await step(d.tStep === "1" ? 1 : -1);
    else if (d.tTab) {
      tab = d.tTab;
      await panel();
    } else if (d.tFace) {
      face = d.tFace as Face;
      press();
      await bar();
    } else if (d.tSide) {
      if (state.pair) state = { ...state, pair: false };
      await toSide(d.tSide as Side);
    } else if (d.tPair !== undefined) await toPair(!state.pair);
    else if (d.tOn) await toSide(d.tOn as Side);
    else if (d.tKeep) {
      keep();
      const s = d.tKeep as Side;
      const at = where(s);
      state = { ...state, a: mine(s), b: undefined, on: "a", pair: false };
      save();
      await arrange("a");
      go("a", at);
      redress();
      note(`${s.toUpperCase()}に決めました。もう片方は「1つ戻す」で戻せます`);
    } else if (d.tView === "pc" || d.tView === "sp") {
      const at = where(state.on);
      state = { ...state, view: d.tView };
      save();
      rescale();
      fitAll();
      for (const s of sides()) if (panes[s].scroll.clientHeight) go(s, at);
      press();
    } else if (d.tUndo !== undefined) {
      const last = undo.pop();
      if (!last) return;
      state = JSON.parse(last) as State;
      save();
      await arrange();
      redress();
      note("1つ前に戻しました");
    } else if (d.tReset !== undefined) {
      keep();
      state = { a: firstPicks(), on: "a", pair: false, view: state.view };
      save();
      await arrange();
      await panel();
      note("はじめの組に戻しました。「1つ戻す」で取り消せます");
    } else if (d.tPlain !== undefined) {
      await choose({ scheme: "", own: "" });
      redress();
    } else if (d.tFull !== undefined) enlarge(!root.hasAttribute("data-full"));
    else if (d.tCopy !== undefined) {
      const link = `${location.origin}${location.pathname}${tryHash({ a: state.a, ...(state.b ? { b: state.b } : {}) })}`;
      const box = $<HTMLInputElement>("[data-t-link]");
      box.value = link;
      (box.closest(".t-field") as HTMLElement).hidden = false;
      try {
        await navigator.clipboard.writeText(link);
        note(state.b ? "AとBの両方が入ったURLをコピーしました" : "URLをコピーしました");
      } catch {
        box.select();
        note("下の欄の URL をコピーしてください");
      }
    }
  });
  $("[data-t-part]").addEventListener("change", (e) =>
    select((e.target as HTMLSelectElement).value, true),
  );
  let typing = 0;
  $("[data-t-own]").addEventListener("input", (e) => {
    const v = (e.target as HTMLInputElement).value.slice(1).toLowerCase();
    clearTimeout(typing);
    typing = window.setTimeout(async () => {
      await choose({ own: v });
      redress();
    }, 120);
  });

  // 見本にカーソルを載せている間、ページに仮に入れて見せる
  let waiting = 0;
  const preview = (next: TryPicks | null) => {
    clearTimeout(waiting);
    if (!next && !peek) return;
    waiting = window.setTimeout(
      async () => {
        peek = next;
        await render();
        if (next && tab === "part") reveal();
      },
      next ? 110 : 60,
    );
  };
  root.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const b = (e.target as Element).closest<HTMLElement>("[data-t-use]");
    if (b?.dataset.tUse !== current()) preview(b?.dataset.tUse ? asPicks(b.dataset.tUse) : null);
    else preview(null);
  });
  root.addEventListener("pointerleave", () => preview(null));
  root.addEventListener("pointerdown", () => clearTimeout(waiting));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.hasAttribute("data-full")) enlarge(false);
  });
  new ResizeObserver(() => {
    rescale();
    press();
  }).observe($("[data-t-stage]"));

  // 見本のページ・お気に入りから、または送られてきた組
  const shared = decodeShare(location.hash, DEFAULT_PICK)?.picks;
  let text = "";
  if (shared && Object.keys(shared).some((k) => k.startsWith("try"))) {
    if (saved) keep();
    if (new URLSearchParams(location.search).has("add")) {
      const was = state.a;
      state = { ...state, a: readTry(shared, was).a, b: undefined, on: "a", pair: false };
      const hit = differ(firstPicks(), readTry(shared).a);
      const cat = hit.find((k) => TRY_CATEGORIES.includes(k));
      if (cat) part = cat;
      else if (hit.includes("headFont")) tab = "font";
      else if (hit.includes("scheme")) tab = "color";
      text = "選んだ見本を入れました";
    } else {
      const got = readTry(shared);
      state = { a: got.a, b: got.b, on: "a", pair: Boolean(got.b) };
      text = "送られてきた組を開きました";
    }
    save();
    history.replaceState(null, "", location.pathname);
  }
  await arrange();
  if (part !== "button") reveal(true);
  await panel();
  if (text) note(text);
  root.inert = false;
}
