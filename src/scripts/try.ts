// テストページ：1枚のページに全部の部品が入っていて、選んだ見本・書体・色がその場で反映される。
// A と B の2つの組を持ち、並べて見比べるか、同じ場所で切り替えて見比べる
import type { Piece } from "../lib/build";
import { type ColorRole, DEFAULT_COLORS } from "../lib/preview";
import { DEFAULT_PICK, decodeShare } from "../lib/share";
import {
  differ,
  firstPicks,
  mix,
  partsIn,
  readTry,
  type SceneId,
  type Side,
  sceneOf,
  TOKENS,
  TRY_CATEGORIES,
  TRY_KEY,
  TRY_PARTS,
  TRY_SCENES,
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
  onSight,
  ownColors,
  paint,
  read,
  rename,
  retitle,
  units,
  write,
} from "./build-core";

interface State {
  a: TryPicks;
  b?: TryPicks | undefined;
  on: Side;
  pair: boolean;
  view?: "pc" | "sp" | undefined;
  scene?: SceneId | undefined;
}
/** お客さまの言葉。端末の中だけに置き、URL には入れない */
interface Words {
  name?: string;
  head?: string;
}
const WORDS = "try-words:v1";
/** 見出しの言葉を入れる見本 */
const TITLED = new Set(["hero", "page-top", "flyer", "menu-card", "cta"]);
/** [分類, ID, 番号, 名前, 探す言葉] */
type Name = [string, string, string, string, string];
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

/** この幅までは、ページ・見本の列・道具を1画面に収めたスマホの形にする（try.css と同じ幅） */
const phone = matchMedia("(max-width: 700px)");

/** 決まった縦横比の1枚で見せる見本 */
const PAGES = new Set([
  ...partsIn("screen")
    .map((x) => x.cat)
    .filter((x) => x !== "error-page"),
  "flyer",
  "menu-card",
  "print-layout",
  "paper-size",
]);

export async function setupTry(): Promise<void> {
  const root = document.querySelector<HTMLElement>("[data-try]");
  const data = JSON.parse(document.getElementById("try-data")?.textContent ?? "null") as Data;
  if (!root || !data) return;
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel) as T;
  const $$ = (sel: string) => root.querySelectorAll<HTMLElement>(sel);

  // —— 状態 ——
  const saved = read<State>(TRY_KEY);
  let state: State = saved?.a ? saved : { a: firstPicks(), on: "a", pair: false };
  // 前に開いたときより後に増えた部品にも、はじめの見本を入れておく
  const { scheme: _, ...firsts } = firstPicks();
  state.a = { ...firsts, ...state.a };
  if (state.b) state.b = { ...firsts, ...state.b };
  const words: Words = read<Words>(WORDS) ?? {};
  const scene = (): SceneId => state.scene ?? "home";
  const undo: string[] = [];
  let part = "button";
  let tab = "part";
  let face: Face = "both";
  const save = () => write(TRY_KEY, state);
  const keep = () => {
    undo.push(JSON.stringify(state));
    if (undo.length > 60) undo.shift();
  };
  const mine = (s: Side): TryPicks => state[s] ?? state.a;
  const sides = (): Side[] => (state.b ? ["a", "b"] : ["a"]);
  let fading = 0;
  const note = (text: string) => {
    const el = $("[data-t-note]");
    el.textContent = text;
    say(text);
    // スマホではページの上に重ねて出すので、読み終わるころに消す
    clearTimeout(fading);
    if (phone.matches && text)
      fading = window.setTimeout(() => {
        el.textContent = "";
      }, 4500);
  };

  // —— 見本を取り寄せる ——
  // 通信が途切れたり、返事が来ないままになったりしたら、2回まで取り直す
  const get = async (path: string, left = 2): Promise<Response> => {
    try {
      const r = await fetch(`${data.base}${path}`, { signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error(String(r.status));
      return r;
    } catch (e) {
      if (!left) throw e;
      await new Promise((go) => setTimeout(go, 500));
      return get(path, left - 1);
    }
  };
  const css = get("item-base.css").then((r) => r.text());
  const firstOf = new Map<SceneId, Promise<Record<string, Piece>>>();
  const first = (id: SceneId) => {
    let p = firstOf.get(id);
    if (!p) {
      p = get(`try/first/${id}.json`).then((r) => r.json() as Promise<Record<string, Piece>>);
      p.catch(() => firstOf.delete(id));
      firstOf.set(id, p);
    }
    return p;
  };
  let namesJob: Promise<Name[]> | undefined;
  const nameList = () => {
    namesJob ??= get("try/names.json").then((r) => r.json() as Promise<Name[]>);
    namesJob.catch(() => {
      namesJob = undefined;
    });
    return namesJob;
  };
  const names = new Map<string, string>();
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
    const f = (await first(sceneOf(cat)))[cat];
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
    const title = TITLED.has(cat) ? (words.head ?? "") : "";
    const swaps = Boolean(word || title || words.name);
    const text = swaps ? widen(it.css) : it.css;
    shadow.innerHTML = `<style>${base}${HEADS}</style><style>${letters(text)}</style>${it.html}`;
    el.dataset.id = it.id;
    el.toggleAttribute("data-loop", Boolean(it.loop));
    el.setAttribute("data-playing", "");
    delete el.dataset.fit;
    // 押して切り替わる見本は、共通の仕掛け（scripts/behave.ts）が印を見て動かす
    if (it.trigger === "画面切替") el.dataset.trigger = it.trigger;
    if (words.name) rename(shadow, words.name);
    if (title) {
      const head = headOf(shadow);
      if (head) {
        retitle(head, title);
        el.dataset.fit = "";
      }
    }
    if (!word) return;
    if (cat === "button") {
      const one = oneButton(shadow, word);
      el.toggleAttribute("data-one", one);
      el.toggleAttribute("data-fit", one);
    } else {
      const head = headOf(shadow, ["h1", "h2", "h3"]) ?? shadow.querySelector<HTMLElement>(".ja");
      if (!head) return;
      retitle(head, word);
      el.dataset.fit = "";
    }
  };

  // —— ページ ——
  const panes = {} as Record<Side, { box: HTMLElement; scroll: HTMLElement; page: HTMLElement }>;
  const pages = new Map<string, HTMLElement>();
  const pageOf = (s: Side) => {
    const k = `${s}/${scene()}`;
    let page = pages.get(k);
    if (!page) {
      const tpl = $<HTMLTemplateElement>(`template[data-t-scene="${scene()}"]`);
      page = h("div", { class: "page", "data-b-page": "" }, tpl.content.cloneNode(true));
      for (const x of page.querySelectorAll<HTMLElement>("[data-part]:not([data-tk])"))
        x.append(h("dc-item", { class: "t-item" }));
      pages.set(k, page);
    }
    return page;
  };
  for (const s of ["a", "b"] as const) {
    const box = $(`[data-t-pane="${s}"]`);
    const scroll = box.querySelector<HTMLElement>("[data-t-scroll]") as HTMLElement;
    const page = pageOf(s);
    scroll.append(page);
    panes[s] = { box, scroll, page };
  }
  const spots = (s: Side, cat: string) => [
    ...panes[s].page.querySelectorAll<HTMLElement>(`[data-part~="${cat}"]`),
  ];

  // —— 1回だけの動き：見えるたびに、はじめから動かす ——
  const still = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.hasAttribute("data-paused");
  const replay = (el: HTMLElement) => {
    if (still()) return;
    el.removeAttribute("data-playing");
    requestAnimationFrame(() => requestAnimationFrame(() => el.setAttribute("data-playing", "")));
  };
  const enter = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting && !e.target.hasAttribute("data-loop"))
          replay(e.target as HTMLElement);
    },
    { threshold: 0.4 },
  );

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
        Math.min(
          phone.matches ? 1.3 : root.hasAttribute("data-full") && view() === "pc" ? 1.6 : 1,
          room / w,
        ),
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
  const tokens: Record<Side, Map<string, string>> = { a: new Map(), b: new Map() };
  let turn = 0;
  const render = async () => {
    const job = ++turn;
    let base: string;
    const want: [Side, string, Piece | undefined][] = [];
    try {
      base = await css;
      await Promise.all(
        sides().flatMap((s) =>
          partsIn(scene()).map(async ({ cat }) => {
            want.push([s, cat, await pieceOf(cat, mine(s)[cat])]);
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
      return {
        s,
        el: panes[s].page.dataset.ink !== undefined ? el : undefined,
        top: el?.getBoundingClientRect().top ?? 0,
      };
    });
    for (const s of sides()) {
      const { page } = panes[s];
      const p = mine(s);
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
        if (TOKENS.has(cat)) {
          tokens[s].set(cat, it.token ?? "");
          for (const x of page.querySelectorAll<HTMLElement>(`[data-tk~="${cat}"]`))
            x.style.cssText = (x.dataset.tk ?? "")
              .split(" ")
              .map((k) => tokens[s].get(k) ?? "")
              .join(" ");
          continue;
        }
        for (const spot of spots(s, cat)) {
          const item = spot.querySelector<HTMLElement>("dc-item") as HTMLElement;
          if (fresh) {
            if (scene() === "motion" && !it.loop) enter.observe(item);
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
        x.toggleAttribute(
          "data-now",
          tab === "part" && (x.dataset.part ?? "").split(" ").includes(part),
        );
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
    return names.get(p[k] ?? "") ?? pieces[s].get(k)?.name ?? "";
  };
  const choices = async (): Promise<Choice[]> => {
    if (tab === "color")
      return Object.entries(data.schemes).map(([id, s]) => ({ id, name: s.name }));
    if (tab === "font") return Object.entries(data.fonts).map(([id, f]) => ({ id, name: f.name }));
    // 選ぶ欄と同じ、新しいものからの並び
    return [...(await pack(part))].reverse();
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
    keep();
    state = { ...state, [state.on]: mix(mine(state.on), add) };
    save();
    await render();
    if (tab === "part") reveal();
    press();
    if (sheet === "all") setSheet("strip");
    else center(true);
    heads();
    await bar();
    say(`${$("[data-t-what]").textContent}を「${$("[data-t-name]").textContent}」に替えました`);
  };

  // —— スマホの形：下の見本の列（strip）・全部の一覧（all）・たたむ（none） ——
  type Sheet = "strip" | "all" | "none";
  let sheet: Sheet = "strip";
  /** いま使っている見本を、横の列のまん中へ */
  const center = (smooth = false) => {
    if (!phone.matches || sheet !== "strip") return;
    const el = $(`[data-t-panel="${tab}"]`).querySelector<HTMLElement>(
      '[aria-pressed="true"][data-t-use]',
    );
    const row = el?.closest<HTMLElement>("[data-t-row]");
    if (!el || !row) return;
    const r = el.getBoundingClientRect();
    const b = row.getBoundingClientRect();
    row.scrollTo({
      left: row.scrollLeft + r.left + r.width / 2 - b.left - b.width / 2,
      behavior: smooth && !still() ? "smooth" : "instant",
    });
  };
  const setSheet = (to: Sheet) => {
    sheet = to;
    root.dataset.sheet = to;
    // 列と一覧では見本の幅が違う
    for (const pad of $$(".t-pad[data-w]")) {
      const w = (pad.parentElement as HTMLElement).clientWidth;
      if (w) pad.style.zoom = String(w / Number(pad.dataset.w));
    }
    $("[data-t-panels]").scrollTop = 0;
    center();
  };
  /** 部品の名前と A・B を、スマホでは親指の届く所へ移す */
  const homes = (["[data-t-pick]", "[data-t-ab]"] as const).map((q) => {
    const el = $(q);
    const mark = document.createComment("");
    el.before(mark);
    return { el, mark };
  });
  const place = () => {
    const [pick, ab] = homes;
    if (!pick || !ab) return;
    if (phone.matches) {
      $(".now").prepend(pick.el);
      $("[data-t-stage]").append(ab.el);
      // 2枚を並べると小さすぎて読めないので、同じ場所で入れ替えて比べる
      if (state.pair) state = { ...state, pair: false };
      if (root.hasAttribute("data-full")) enlarge(false);
    } else for (const x of homes) x.mark.after(x.el);
    setSheet("strip");
  };

  // —— 場面 ——
  const toScene = async (id: SceneId) => {
    if (id === scene()) return;
    state = { ...state, scene: id };
    save();
    for (const s of ["a", "b"] as const) {
      const page = pageOf(s);
      panes[s].scroll.replaceChildren(page);
      panes[s].page = page;
      jump(s, 0);
    }
    if (sceneOf(part) !== id) part = partsIn(id)[0]?.cat ?? part;
    rescale();
    await render();
    for (const s of sides()) jump(s, 0);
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
    for (const b of $$("[data-t-to]"))
      b.setAttribute("aria-pressed", String(b.dataset.tTo === scene()));
    $("[data-t-again]").hidden = tab !== "part" || scene() !== "motion";
    $("[data-t-pair]").setAttribute("aria-pressed", String(state.pair));
    for (const b of $$("[data-t-view]"))
      b.setAttribute("aria-pressed", String(b.dataset.tView === view()));
    for (const b of $$("[data-t-face]"))
      b.setAttribute("aria-pressed", String(b.dataset.tFace === face));
    root.toggleAttribute("data-two", Boolean(state.b));
    $<HTMLButtonElement>("[data-t-undo]").disabled = undo.length === 0;
    $("[data-t-into]").textContent = state.b
      ? `押すと ${state.on.toUpperCase()} に入ります`
      : "押すとページに入ります";
  };
  /** A・B の出し方を画面に合わせる。同じ場所を見たままにする */
  const arrange = async (from: Side = state.on) => {
    const at =
      panes[from].page.dataset.ink !== undefined && panes[from].scroll.clientHeight
        ? where(from)
        : null;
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
    { rootMargin: "300px", scrollMargin: "300px" } as IntersectionObserverInit,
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
    ul.dataset.size =
      p.w >= 1000 ? "wide" : sceneOf(part) === "screen" || part === "flyer" ? "tall" : "small";
    ul.dataset.cat = part;
    const word = part === "button" ? "申し込む" : part === "heading" ? "はじめての方へ" : "";
    // 新しいものから
    ul.replaceChildren(
      ...[...list].reverse().map((it) => {
        const item = h("dc-item", { class: "t-item" });
        const pad = h(
          "span",
          { class: "t-pad", ...(PAGES.has(part) ? { "data-page": "" } : {}) },
          item,
        );
        pad.style.width = `${p.w}px`;
        const win = h("span", { class: "t-win", inert: "", "aria-hidden": "true" }, pad);
        (win as HTMLElement & { fillIn?: () => void }).fillIn = () => {
          pad.dataset.w = String(p.w);
          pad.style.zoom = String((win.clientWidth || 160) / p.w);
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
    center();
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
    root.dataset.tab = tab;
    for (const b of $$("[data-t-tab]"))
      b.setAttribute("aria-selected", String(b.dataset.tTab === tab));
    for (const b of $$("[data-t-panel]")) b.hidden = b.dataset.tPanel !== tab;
    if (tab === "part") {
      await cards();
      redress();
    } else if (tab === "font")
      for (const b of $$("[data-t-panel='font'] [data-t-use]")) {
        const f = data.fonts[b.dataset.tUse ?? ""];
        const nm = b.querySelector<HTMLElement>(".t-face");
        if (f && nm)
          nm.textContent = words.head?.split("\n")[0]?.slice(0, 14) || words.name || "季節の便り";
        onSight([b], () => {
          ensureFont(f);
          if (f && nm) nm.style.fontFamily = stack(f);
        });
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
    center();
    await bar();
  };
  const select = async (cat: string, move: boolean) => {
    part = cat;
    tab = "part";
    await toScene(sceneOf(cat));
    if (move) reveal(true);
    await panel();
  };

  const address = () =>
    `${location.origin}${location.pathname}${tryHash({ a: state.a, ...(state.b ? { b: state.b } : {}) }, scene())}`;
  $("[data-t-share]").hidden = !("share" in navigator && phone.matches);

  // —— 操作 ——
  const enlarge = (on: boolean) => {
    const at = where(state.on);
    root.toggleAttribute("data-full", on);
    document.documentElement.toggleAttribute("data-b-full", on);
    rescale();
    fitAll();
    for (const s of sides()) if (panes[s].scroll.clientHeight) go(s, at);
    root.removeAttribute("data-drawer");
    $("[data-t-drawer]").setAttribute("aria-expanded", "false");
    $("[data-t-full]").textContent = on ? "もとの大きさ" : "大きく見る";
  };
  root.addEventListener("click", async (e) => {
    const target = e.target as Element;
    const spot = target.closest<HTMLElement>("[data-part]");
    if (spot) {
      // たたんでいる間はページを見せている時なので、選ぶ欄は動かさない
      if (phone.matches && sheet === "none") return;
      // ページの部品を押すと、その部品の選ぶ欄が開く（部品そのものも動く）
      const own = (spot.dataset.part ?? "").split(" ");
      const s = spot.closest<HTMLElement>("[data-t-pane]")?.dataset.tPane as Side;
      if (s !== state.on) {
        state = { ...state, on: s };
        save();
        heads();
      }
      if (!root.hasAttribute("data-full") && (tab !== "part" || !own.includes(part)))
        await select(own.includes(part) ? part : (own[0] ?? part), false);
      else press();
      return;
    }
    const t = target.closest<HTMLElement>("button");
    if (!t) return;
    const d = t.dataset;
    if (d.tTo) {
      await toScene(d.tTo as SceneId);
      tab = "part";
      await panel();
      heads();
    } else if (d.tAgain !== undefined)
      for (const s of sides())
        for (const x of spots(s, part)) {
          const item = x.querySelector<HTMLElement>("dc-item");
          if (item) replay(item);
        }
    else if (d.tKind) {
      find.value = "";
      hits.replaceChildren();
      setSheet("strip");
      await select(d.tKind, true);
      $('[data-t-tab="part"]').focus({ preventScroll: true });
    } else if (d.tHit) await pick(d.tHit, d.tId ?? "");
    else if (d.tAll !== undefined) {
      setSheet("all");
      await nameList().catch(() => {});
    } else if (d.tShut !== undefined) {
      find.value = "";
      hits.replaceChildren();
      setSheet("strip");
    } else if (d.tFlip !== undefined) {
      const made = !state.b;
      await toSide(state.on === "a" ? "b" : "a");
      if (made) note("Aがいままでの組、Bがこれから選ぶ組です");
    } else if (d.tDrawer !== undefined) {
      // ページの幅が変わっても、見ていた場所のままにする
      const at = where(state.on);
      root.toggleAttribute("data-drawer");
      rescale();
      fitAll();
      for (const s of sides()) if (panes[s].scroll.clientHeight) go(s, at);
      t.setAttribute("aria-expanded", String(root.hasAttribute("data-drawer")));
    } else if (d.tHex) {
      await choose({ own: d.tHex });
      redress();
    } else if (d.tUse) {
      await choose(asPicks(d.tUse));
      if (tab !== "part") redress();
    } else if (d.tVs) {
      const add = asPicks(d.tVs);
      await toPair(true, mix(state.a, add));
      if (tab === "part") reveal(true);
      note("左がいまのもの（A）、右が選んだもの（B）です。良いほうの「こちらに決める」を押します");
    } else if (d.tStep) await step(d.tStep === "1" ? 1 : -1);
    else if (d.tTab) {
      // スマホでは、開いている所をもう一度押すとたたむ
      if (phone.matches) setSheet(d.tTab === tab && sheet !== "none" ? "none" : "strip");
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
      const s = d.tKeep === "on" ? state.on : (d.tKeep as Side);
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
      const now = scene();
      const next = JSON.parse(last) as State;
      state = { ...next, scene: now };
      await toScene(next.scene ?? "home");
      save();
      await arrange();
      redress();
      note("1つ前に戻しました");
    } else if (d.tReset !== undefined) {
      keep();
      state = { a: firstPicks(), on: "a", pair: false, view: state.view, scene: state.scene };
      save();
      await arrange();
      await panel();
      note("はじめの組に戻しました。「1つ戻す」で取り消せます");
    } else if (d.tPlain !== undefined) {
      await choose({ scheme: "", own: "" });
      redress();
    } else if (d.tFull !== undefined) enlarge(!root.hasAttribute("data-full"));
    else if (d.tShare !== undefined)
      // 送り先を選ぶ画面を閉じただけのときも失敗として返るので、何もしない
      await navigator.share({ title: document.title, url: address() }).catch(() => {});
    else if (d.tCopy !== undefined) {
      const link = address();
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

  // —— 名前・番号から探して、その場で入れる ——
  const plain = (x: string) =>
    x
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
      .replace(/\s+/g, " ")
      .trim();
  const find = $<HTMLInputElement>("[data-t-find]");
  const hits = $("[data-t-hits]");
  let asked = 0;
  const seek = async () => {
    const my = ++asked;
    const q = plain(find.value).split(" ").filter(Boolean);
    if (!q.length) {
      hits.replaceChildren();
      return;
    }
    const list = await nameList().catch(() => [] as Name[]);
    if (my !== asked) return;
    const got = list
      .map((x) => {
        const name = plain(x[3]);
        const all = `${x[1]} ${x[2]} ${name} ${plain(x[4])}`;
        if (!q.every((w) => all.includes(w))) return { x, n: 0 };
        return {
          x,
          n:
            name === q[0] || x[1] === q[0] || x[2] === q[0] ? 3 : name.includes(q[0] ?? "") ? 2 : 1,
        };
      })
      .filter((r) => r.n)
      .sort((a, b) => b.n - a.n);
    // 「名刺」「ボタン」のような分類の名前は、見本より先に出す
    const kinds = TRY_PARTS.filter((x) => q.every((w) => plain(x.label).includes(w)));
    hits.replaceChildren(
      ...kinds.map((x) =>
        h(
          "li",
          {},
          button({ "data-t-kind": x.cat }, h("b", {}, `${x.label}を選ぶ`), h("small", {}, "分類")),
        ),
      ),
      ...got
        .slice(0, 12)
        .map(({ x: [cat, id, no, name] }) =>
          h(
            "li",
            {},
            button(
              { "data-t-hit": cat, "data-t-id": id },
              h("b", {}, name),
              h("small", {}, `${kindName(cat)} ${no}`),
            ),
          ),
        ),
      ...(got.length > 12 ? [h("li", { class: "rest" }, `ほか${got.length - 12}件`)] : []),
      ...(got.length || kinds.length ? [] : [h("li", { class: "rest" }, "見つかりません")]),
    );
  };
  const kindName = (cat: string) =>
    ({ font: "書体", scheme: "色の組", "dark-mode": "暗い画面の色", color: "色" })[cat] ??
    labelOf(cat);
  const pick = async (cat: string, id: string) => {
    find.value = "";
    hits.replaceChildren();
    if (cat === "font") tab = "font";
    else if (cat === "scheme" || cat === "dark-mode" || cat === "color") tab = "color";
    else {
      part = cat;
      tab = "part";
      await toScene(sceneOf(cat));
    }
    if (cat === "color") {
      const hex = $(`[data-t-color="${id}"]`).dataset.tHex;
      await choose({ own: hex ?? "" });
    } else await choose(asPicks(id));
    if (tab === "part") reveal(true);
    await panel();
    $(`[data-t-tab="${tab}"]`).focus({ preventScroll: true });
  };
  find.addEventListener("focus", () => void nameList().catch(() => {}));
  find.addEventListener("input", () => void seek());
  find.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter") hits.querySelector("button")?.click();
    else if (e.key === "Escape" && find.value) {
      e.stopPropagation();
      find.value = "";
      hits.replaceChildren();
    }
  });

  // —— お客さまの言葉 ——
  let writing = 0;
  for (const k of ["name", "head"] as const) {
    const el = $<HTMLInputElement>(`[data-t-word="${k}"]`);
    el.value = words[k] ?? "";
    el.addEventListener("input", () => {
      words[k] = el.value.trim();
      clearTimeout(writing);
      writing = window.setTimeout(async () => {
        write(WORDS, words);
        for (const s of ["a", "b"] as const) shown[s].clear();
        filled = "";
        await render();
      }, 200);
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.hasAttribute("data-full")) {
      if (root.hasAttribute("data-drawer")) $("[data-t-drawer]").click();
      else enlarge(false);
    }
  });
  // スマホ：道具の行を上へはじくと一覧、下へはじくとたたむ
  let from: [number, number] | null = null;
  const grip = $(".now");
  grip.addEventListener("pointerdown", (e) => {
    from = [e.clientX, e.clientY];
  });
  grip.addEventListener("pointerup", (e) => {
    if (!from || !phone.matches) return;
    const dy = e.clientY - from[1];
    const flat = Math.abs(e.clientX - from[0]) > Math.abs(dy);
    from = null;
    if (flat || Math.abs(dy) < 24) return;
    if (dy > 0) setSheet("none");
    else setSheet(sheet === "none" ? "strip" : "all");
  });
  // 文字を打つ間は、キーボードの上に残った高さへ全体を収める
  const vv = window.visualViewport;
  const seat = () => {
    const typing = Boolean(vv && phone.matches && innerHeight - vv.height > 120 && vv.scale === 1);
    root.toggleAttribute("data-typing", typing);
    root.style.setProperty("--try-h", typing && vv ? `${vv.height}px` : "100dvh");
    root.style.setProperty("--try-y", typing && vv ? `${vv.offsetTop}px` : "0px");
  };
  vv?.addEventListener("resize", seat);
  vv?.addEventListener("scroll", seat);
  phone.addEventListener("change", async () => {
    place();
    await arrange();
  });
  new ResizeObserver(() => {
    rescale();
    press();
  }).observe($("[data-t-stage]"));

  // 見本のページ・お気に入りから、または送られてきた組
  const shared = decodeShare(location.hash, DEFAULT_PICK)?.picks;
  let text = "";
  let jumpTo: SceneId | undefined;
  if (shared && Object.keys(shared).some((k) => k.startsWith("try"))) {
    if (saved) keep();
    if (new URLSearchParams(location.search).has("add")) {
      const was = state.a;
      state = { ...state, a: readTry(shared, was).a, b: undefined, on: "a", pair: false };
      const hit = differ(firstPicks(), readTry(shared).a);
      const cat = hit.find((k) => TRY_CATEGORIES.includes(k));
      if (cat) part = cat;
      else if (hit.includes("headFont")) tab = "font";
      else if (hit.includes("scheme") || hit.includes("own")) tab = "color";
      jumpTo = cat ? sceneOf(cat) : undefined;
      text = "選んだ見本を入れました";
    } else {
      const got = readTry(shared);
      state = { a: got.a, b: got.b, on: "a", pair: Boolean(got.b) };
      jumpTo = TRY_SCENES.find((x) => x.id === shared["try:scene"])?.id;
      text = "送られてきた組を開きました";
    }
    save();
    history.replaceState(null, "", location.pathname);
  }
  if (jumpTo && jumpTo !== scene()) await toScene(jumpTo);
  if (sceneOf(part) !== scene()) part = partsIn(scene())[0]?.cat ?? part;
  place();
  await arrange();
  if (shared && part !== "button") reveal(true);
  await panel();
  if (text) note(text);
  root.inert = false;
  // A と B の違いを名前で書けるように、目録を後から読む
  void nameList()
    .then((list) => {
      for (const [, id, , name] of list) names.set(id, name);
      heads();
    })
    .catch(() => {});
}
