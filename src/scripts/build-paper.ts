// 紙を組み立てる：チラシ・品書き・名刺のおもて1枚と、情報を並べたうら面。
// 見本の番号・色・大きさだけを URL で渡し、言葉と写真は端末の中だけに置く
import { type Piece, PLANS_MAX } from "../lib/build";
import { hexOf, lchOf } from "../lib/color/lite";
import type { Answers } from "../lib/hearing";
import {
  arrange,
  BACK_CATEGORY,
  BACK_MAX,
  backOf,
  type KindId,
  kindOf,
  PAPER_KEY,
  PAPER_WORDS_KEY,
  pkey,
  sizeOf,
  withBack,
} from "../lib/paper-build";
import type { ColorRole } from "../lib/preview";
import { DEFAULT_PICK, decodeShare, encodeShare } from "../lib/share";
import {
  dressColors,
  type FontData,
  fitIn,
  fontKit,
  h,
  headOf,
  layers,
  lines,
  onSight,
  own,
  ownColors,
  paint,
  phoneSheet,
  read,
  shrink,
  units,
  write,
} from "./build-core";
import { mmNow } from "./realsize";

type Picks = Record<string, string>;
interface State {
  plans: Picks[];
  at: number;
}
interface Words {
  /** 種類ごとの題。形を替えても引き継ぐ */
  heads: Record<string, string>;
  back?: string;
  /** 見本ごとの言葉：元の言葉 → 書き換えた言葉 */
  texts: Record<string, Record<string, string>>;
  /** 種類ごとの写真（何枚目 → 縮めた画像） */
  photos: Record<string, Record<string, string>>;
}
interface Data {
  base: string;
  schemes: Record<string, Record<ColorRole, string>>;
  fonts: Record<string, FontData>;
  sizes: Record<string, string>;
}

/** 紙を組むときの幅（px）。見本の文字は幅に対する割合なので、縮めても形は同じ */
const WIDE = 640;
const CARD = 8;
const FEW = 8;
const HEADS = ["h1", "h2", "h3"];
const BACK_TITLE = "ご案内";

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.hasAttribute("data-paused");
const button = (attrs: Record<string, string>, ...kids: (Node | string)[]) =>
  h("button", { type: "button", ...attrs }, ...kids);
/** 倍率が掛かっていても、幅 w で組んだときの高さが分かる */
const tallAt = (el: HTMLElement, w: number) => {
  const r = el.getBoundingClientRect();
  return r.width ? (r.height / r.width) * w : 0;
};

export async function setupBuildPaper(): Promise<void> {
  const root = document.querySelector<HTMLElement>("[data-build-paper]");
  const data = JSON.parse(document.getElementById("build-data")?.textContent ?? "null") as Data;
  if (!root || !data) return;
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel) as T;
  const all = (sel: string) => root.querySelectorAll<HTMLElement>(sel);
  const scroller = $("[data-p-scroll]");
  const desk = $("[data-p-desk]");
  const pageRule = h("style");
  document.head.append(pageRule);

  // —— 状態 ——
  let state: State = { plans: [], at: 0 };
  const saved = read<State>(PAPER_KEY);
  if (saved && Array.isArray(saved.plans) && saved.plans.length)
    state = { ...saved, at: Math.min(saved.at ?? 0, saved.plans.length - 1) };
  const words: Words = { heads: {}, texts: {}, photos: {}, ...read<Words>(PAPER_WORDS_KEY) };
  const undo: Picks[] = [];
  let tab = "shape";
  let browse: KindId = kindOf(state.plans[state.at] ?? {}).id;
  let more = false;
  let real = false;

  const picks = () => state.plans[state.at] as Picks;
  const save = () => write(PAPER_KEY, state);
  const set = (next: Picks) => {
    undo.push(picks());
    if (undo.length > 40) undo.shift();
    state.plans[state.at] = next;
    save();
  };
  const note = (text: string) => {
    $("[data-p-note]").textContent = text;
    document.getElementById("announce")?.replaceChildren(text);
  };
  const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);
  const keepWords = () => {
    if (!write(PAPER_WORDS_KEY, words))
      note("写真が大きく、この端末に残せませんでした。このページを閉じるまでは使えます");
  };

  // —— 見本を取り寄せる（種類ごとに1回だけ）——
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
  const front = async (): Promise<Piece> => {
    const m = await pack(kindOf(picks()).id);
    return (m.get(picks()[pkey("sheet")] ?? "") ?? [...m.values()][0]) as Piece;
  };

  // —— 色と書体 ——
  const { ensureFont, stack, widen } = fontKit(data.base, data.fonts);
  /** 決めるまでは null（見本の色のまま） */
  const colors = (): Record<ColorRole, string> | null => {
    const mine = picks()?.[pkey("own")];
    if (mine && /^[0-9a-f]{6}$/.test(mine)) return ownColors(`#${mine}`);
    return data.schemes[picks()?.[pkey("scheme")] ?? ""] ?? null;
  };
  const headFont = () => data.fonts[picks()?.[pkey("headFont")] ?? ""];
  const dress = (el: HTMLElement) => {
    const c = colors();
    if (c) dressColors(el, c);
    else for (const p of [...el.style]) if (p.startsWith("--dc-")) el.style.removeProperty(p);
    const f = headFont();
    ensureFont(f);
    if (f) el.style.setProperty("--pv-head", stack(f));
    else el.style.removeProperty("--pv-head");
  };
  /** 紙いっぱいに絵を敷いた見本か */
  const wholeArt = (svg: SVGSVGElement | null | undefined) =>
    Boolean(svg) &&
    svg?.getAttribute("viewBox") !== "0 0 400 300" &&
    /^M0 0h\d+v\d+/i.test(svg?.firstElementChild?.getAttribute("d") ?? "");
  /** 紙いっぱいに敷いた色（絵の1つめの形）を、決めた色に寄せる。同じ色で抜いた所もそろえる */
  const ground = (item: HTMLElement) => {
    const svg = item.shadowRoot?.querySelector<SVGSVGElement>("svg");
    const first = svg?.firstElementChild;
    if (!svg || !first || !wholeArt(svg)) return;
    const el = first as SVGElement;
    el.dataset.was ??= first.getAttribute("fill") ?? "";
    const from = el.dataset.was;
    if (!/^#[0-9a-f]{6}$/i.test(from)) return;
    const c = colors();
    const x = lchOf(from);
    const m = c && lchOf(c.main);
    let to = from;
    if (c && m) {
      if (x.c >= 0.05) to = hexOf({ l: x.l, c: Math.min(x.c, Math.max(m.c, 0.04)), h: m.h });
      else if (x.l > 0.9 && lchOf(c.bg).l > 0.88) to = c.bg;
    }
    for (const s of svg.querySelectorAll<SVGElement>("*"))
      for (const a of ["fill", "stroke"] as const) {
        const k = `was${a}`;
        const v = s.dataset[k] ?? s.getAttribute(a);
        if (v?.toLowerCase() !== from.toLowerCase()) continue;
        s.dataset[k] = v;
        s.setAttribute(a, to);
      }
  };

  // —— 見本を影の中に入れる ——
  const touched = (it: Piece, kind: string) =>
    Boolean(Object.keys(words.texts[it.id] ?? {}).length || (kind && words.heads[kind]));
  const mount = async (el: HTMLElement, it: Piece, kind: string) => {
    const css = await base;
    const shadow = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    const whole = kind
      ? ":host{display:block!important;height:100%!important;min-height:0!important;padding:0!important}"
      : ":host{display:block!important;min-height:0!important;padding:0!important}";
    const face =
      kind && headFont()
        ? `h1,h2,h3${kind === "name-card" ? ",.n" : ""}{font-family:var(--pv-head)!important}`
        : "";
    shadow.innerHTML = `<style>${css}</style><style>${touched(it, kind) ? widen(it.css) : it.css}</style><style>${whole}${face}</style>${it.html}`;
    // 名刺の見本は台の上に置いた形なので、紙そのものを枠いっぱいにする
    if (kind === "name-card") {
      const card = [...shadow.children].find((x) => x.tagName !== "STYLE") as HTMLElement;
      card.style.cssText = "width:100%;height:100%;max-width:none;margin:0;box-shadow:none";
    }
    el.toggleAttribute("data-wrap", Boolean(kind));
    el.toggleAttribute("data-art", Boolean(kind) && wholeArt(shadow.querySelector("svg")));
    el.toggleAttribute("data-loop", Boolean(it.loop));
    el.setAttribute("data-playing", "");
    fill(el, it, kind);
    tint(el, it, kind);
  };
  const tint = (el: HTMLElement, it: Piece, kind: string) => {
    paint(el, it, colors());
    if (kind) ground(el);
  };
  /** 入れた題・言葉・写真を載せる */
  const fill = (el: HTMLElement, it: Piece, kind: string) => {
    const shadow = el.shadowRoot;
    if (!shadow) return;
    const head = kind ? headOf(shadow, HEADS) : null;
    const mine = words.heads[kind];
    if (head && mine) {
      own(head);
      for (const x of layers(head) ?? [head])
        x.replaceChildren(
          ...mine.split("\n").flatMap((l, i) => (i ? [document.createElement("br"), l] : [l])),
        );
    }
    const swap = words.texts[it.id];
    if (swap) {
      const list = units(shadow)
        .filter((t) => !(head?.contains(t) && mine))
        .map((t) => [t, swap[t.data.trim()]] as const)
        .filter(([, to]) => to !== undefined);
      // 書き換える前の形を覚えてから入れる（はみ出したら字を小さくする）
      for (const box of new Set(list.map(([t]) => t.parentElement)))
        if (box && [...box.childNodes].every((n) => n.nodeType === 3 || n.nodeName === "BR"))
          own(box);
      for (const [t, to] of list) t.data = to as string;
    }
    const photos = kind ? words.photos[kind] : undefined;
    if (photos)
      shadow.querySelectorAll("svg.pic").forEach((svg, i) => {
        const src = photos[i];
        if (!src) return;
        const img = h("img", { class: "pic", src, alt: "" });
        img.style.objectFit = "cover";
        svg.replaceWith(img);
      });
  };
  document.fonts.addEventListener("loadingdone", () => {
    for (const el of all("dc-item")) fitIn(el);
  });

  // —— 紙を組む ——
  const side = (key: string, label: string) => {
    const sheet = h("div", { class: "p-sheet" });
    const hit = button({
      class: "b-hit",
      "data-p-hit": key,
      "aria-label": `${label}の言葉を直す`,
    });
    const fig = h("figure", { class: "p-side" }, h("figcaption", {}, label), sheet);
    return { fig, sheet, hit };
  };
  const omote = side("front", "おもて");
  const ura = side("back", "うら");
  const frontItem = h("dc-item", { class: "b-item", inert: "" });
  frontItem.style.height = "100%";
  omote.sheet.append(frontItem, omote.hit);
  const backBox = h("div", { class: "p-back" });
  ura.sheet.append(backBox, ura.hit);
  let shown: Piece | undefined;
  let backShown = "";

  const natural = (tall = false) => {
    const s = sizeOf(picks(), tall);
    const w = kindOf(picks()).id === "name-card" ? s.w * CARD : WIDE;
    return { s, w, h: Math.round((w * s.h) / s.w) };
  };
  const full = () => root.hasAttribute("data-full");
  const rescale = () => {
    if (root.dataset.step !== "build" || !shown) return;
    const { s, w, h: tall } = natural(shown.tall);
    const n = ura.fig.isConnected ? 2 : 1;
    const small = scroller.clientWidth < 560;
    const pad = small ? 20 : 36;
    const gap = small ? 14 : 24;
    const byH = (scroller.clientHeight - pad - 28) / tall;
    const byW = (scroller.clientWidth - pad - (small ? 0 : gap * (n - 1))) / (small ? 1 : n) / w;
    const z = real ? (s.w * mmNow()) / w : Math.max(0.1, Math.min(byH, byW, 2));
    for (const { sheet } of [omote, ura]) {
      sheet.style.width = `${w}px`;
      sheet.style.height = `${tall}px`;
      sheet.style.zoom = String(z);
      // 印刷では、紙の幅ちょうどにする
      sheet.style.setProperty("--pz", String((s.w * 96) / 25.4 / w));
    }
    pageRule.textContent = `@page{size:${s.w}mm ${s.h}mm;margin:0}`;
  };

  /** うら面を組む。見本の高さを量ってから、紙に収まるいちばん大きな倍率で並べる */
  const composeBack = async (again: boolean) => {
    const ids = backOf(picks());
    if (!ids.length) {
      ura.fig.remove();
      backShown = "";
      return;
    }
    if (!ura.fig.isConnected) desk.append(ura.fig);
    const m = await pack(BACK_CATEGORY);
    const list = ids.flatMap((id) => m.get(id) ?? []);
    const title = words.back?.trim() || BACK_TITLE;
    const sig = `${ids.join()}|${title}`;
    if (sig === backShown && !again) {
      for (const el of backBox.querySelectorAll<HTMLElement>("dc-item")) {
        const it = m.get(el.dataset.id ?? "");
        if (it) tint(el, it, "");
      }
      return;
    }
    backShown = sig;
    const items = list.map((it) => {
      const el = h("dc-item", { class: "b-item", "data-id": it.id, inert: "" });
      el.style.width = "284px";
      return el;
    });
    const area = h("div", {}, h("ul", {}, ...items.map((x) => h("li", {}, x))));
    backBox.replaceChildren(h("h2", {}, title), area);
    await Promise.all(items.map((el, i) => mount(el, list[i] as Piece, "")));
    await new Promise((r) => requestAnimationFrame(r));
    const { w, h: tall } = natural();
    const top = tallAt(backBox.firstElementChild as HTMLElement, w);
    const fit = arrange(
      items.map((el) => tallAt(el, 284)),
      { w: w - 88, h: tall - top - 60 },
    );
    for (const el of items) {
      el.style.zoom = String(fit.z);
      fitIn(el);
    }
    area.replaceChildren(
      ...fit.rows.map((r) => {
        const ul = h("ul", {}, ...r.map((i) => h("li", {}, items[i] as HTMLElement)));
        return ul;
      }),
    );
  };

  let turn = 0;
  let refill = false;
  const render = async (opt: { fresh?: boolean; again?: boolean } = {}) => {
    const mine = ++turn;
    refill ||= Boolean(opt.again);
    let it: Piece;
    try {
      it = await front();
      await base;
    } catch {
      note("見本を読み込めませんでした。電波の良い所で、もう一度開いてください");
      return;
    }
    if (mine !== turn) return;
    const again = refill;
    refill = false;
    if (!omote.fig.isConnected) desk.prepend(omote.fig);
    dress(omote.sheet);
    dress(ura.sheet);
    const changed = shown !== it;
    shown = it;
    rescale();
    if (changed || again) await mount(frontItem, it, kindOf(picks()).id);
    else tint(frontItem, it, kindOf(picks()).id);
    if (mine !== turn) return;
    await composeBack(again);
    if (mine !== turn) return;
    rescale();
    fitIn(frontItem);
    root.removeAttribute("data-wait");
    if (opt.fresh && !still())
      frontItem.animate(
        [
          { opacity: 0, translate: "0 3%" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 320, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
      );
    // 紙が出る前に言葉の欄を開いていたら、出たところで作る
    if (tab === "words" && !$('[data-p-panel="words"]').childElementCount) void panel();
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
  const card = (it: Piece, kind: string, attrs: Record<string, string>) => {
    const item = h("dc-item", { class: "b-item" });
    const win = h("span", { class: "b-win", inert: "", "aria-hidden": "true" }, item);
    const w = kind === "name-card" ? (it.tall ? 55 : 91) * CARD : kind ? WIDE : 284;
    item.style.width = `${w}px`;
    item.style.zoom = String(100 / w);
    if (kind) {
      const [a, b] = kind === "name-card" ? (it.tall ? [55, 91] : [91, 55]) : [210, 297];
      win.style.setProperty("--ar", `${a} / ${b}`);
      item.style.height = `${(w * (b as number)) / (a as number)}px`;
    }
    if (picks()) dress(item);
    (win as HTMLElement & { fillIn?: () => void }).fillIn = async () => {
      await mount(item, it, kind);
      item.style.zoom = String(win.clientWidth / w || 0.3);
      fitIn(item);
    };
    lazy.observe(win);
    return h(
      "li",
      {},
      button({ class: "b-card", ...attrs }, win, h("span", { class: "b-nm" }, it.name)),
    );
  };
  const marks = () => {
    const p = picks() ?? {};
    const on = (sel: string, key: string, now: string) => {
      for (const b of all(sel)) b.setAttribute("aria-pressed", String(b.dataset[key] === now));
    };
    const mine = p[pkey("own")];
    on("[data-p-kind]", "pKind", browse);
    on("[data-p-scheme]", "pScheme", mine ? "" : (p[pkey("scheme")] ?? "-"));
    on("[data-p-font]", "pFont", p[pkey("headFont")] ?? "-");
    on("[data-p-size]", "pSize", p[pkey("size")] ?? "a4");
    on("[data-p-use]", "pUse", shown?.id ?? "");
    $("[data-p-plain]").setAttribute("aria-pressed", String(!mine && !p[pkey("scheme")]));
    $("[data-p-real]").setAttribute("aria-pressed", String(real));
  };
  const starts = async () => {
    marks();
    const list = [...(await pack(browse)).values()].reverse();
    const grid = $("[data-p-grid]");
    grid.replaceChildren(...list.map((it) => card(it, browse, { "data-p-start": it.id })));
  };
  const shapes = async () => {
    const list = [...(await pack(browse)).values()];
    const cur = (await front()).id;
    const sorted = [
      ...list.filter((x) => x.id === cur),
      ...list.filter((x) => x.id !== cur).reverse(),
    ];
    const show = sorted.slice(0, more ? 999 : FEW);
    $("[data-p-shapes]").replaceChildren(
      ...show.map((it) =>
        card(it, browse, { "data-p-use": it.id, "aria-pressed": String(it.id === cur) }),
      ),
    );
    $('[data-p-panel="shape"]')
      .querySelectorAll("[data-p-more]")
      .forEach((x) => {
        x.remove();
      });
    if (!more && list.length > FEW)
      $('[data-p-panel="shape"]').append(
        button(
          { class: "b-more", "data-p-more": "" },
          `ほかの形も見る（あと ${list.length - FEW}）`,
        ),
      );
  };
  const field = (label: string, input: HTMLElement) =>
    h("label", { class: "b-field" }, h("span", {}, label), input);
  const line = (attrs: Record<string, string>, value: string) => {
    const el = h("input", { type: "text", maxlength: "80", autocomplete: "off", ...attrs });
    (el as HTMLInputElement).value = value;
    return el;
  };
  /** 見本1つぶんの言葉の欄 */
  const textRows = (it: Piece, kind: string): Node[] => {
    const plain = h("div");
    const shadow = plain.attachShadow({ mode: "open" });
    shadow.innerHTML = it.html;
    const out: Node[] = [];
    const head = kind ? headOf(shadow, HEADS) : null;
    if (head) {
      const ta = h("textarea", { "data-p-headline": "", rows: "2", maxlength: "80" });
      (ta as HTMLTextAreaElement).value = words.heads[kind] ?? lines(head);
      out.push(field(kind === "name-card" ? "名前（改行できます）" : "題（改行できます）", ta));
    }
    const photos = kind ? shadow.querySelectorAll("svg.pic").length : 0;
    for (let i = 0; i < photos; i++)
      out.push(
        h(
          "div",
          { class: "b-photo" },
          field(
            photos > 1 ? `写真 ${i + 1} を選ぶ` : "写真を選ぶ",
            h("input", { type: "file", accept: "image/*", "data-p-photo": String(i) }),
          ),
          ...(words.photos[kind]?.[i]
            ? [button({ class: "b-act", "data-p-unphoto": String(i) }, "絵に戻す")]
            : []),
        ),
      );
    const skip = new Set<string>();
    for (const t of units(shadow)) {
      const from = t.data.trim();
      if (head?.contains(t) || skip.has(from)) continue;
      skip.add(from);
      out.push(
        field(
          from,
          line({ "data-p-text": from, "data-of": it.id }, words.texts[it.id]?.[from] ?? from),
        ),
      );
    }
    return out;
  };
  const wordsPanel = (): Node[] =>
    shown ? [h("h2", {}, "おもての言葉"), ...textRows(shown, kindOf(picks()).id)] : [];
  const backPanel = async (): Promise<Node[]> => {
    if (!kindOf(picks()).back)
      return [
        h("p", {}, "名刺のうら面は、もう1枚の名刺として組んでください（「＋ 別の案も作る」）。"),
      ];
    const m = await pack(BACK_CATEGORY);
    const ids = backOf(picks());
    const list = [...m.values()].reverse();
    return [
      ...(ids.length
        ? [
            field("うら面の題", line({ "data-p-back-title": "" }, words.back ?? BACK_TITLE)),
            h("h2", {}, `載せたもの（${ids.length} / ${BACK_MAX}）`),
            h(
              "ol",
              { class: "on" },
              ...ids.flatMap((id) => {
                const it = m.get(id);
                if (!it) return [];
                return [
                  h(
                    "li",
                    {},
                    h("span", {}, it.name),
                    button(
                      { class: "b-act", "data-p-off": id, "aria-label": `${it.name}を外す` },
                      "× 外す",
                    ),
                  ),
                ];
              }),
            ),
            h(
              "details",
              { class: "b-texts" },
              h("summary", {}, "うら面の言葉を直す"),
              ...ids.flatMap((id) => {
                const it = m.get(id);
                return it ? [h("h3", {}, it.name), ...textRows(it, "")] : [];
              }),
            ),
          ]
        : []),
      h("h2", {}, "うら面に載せるものを押す"),
      h(
        "ul",
        { class: "b-cards two info" },
        ...list.map((it) =>
          card(it, "", { "data-p-info": it.id, "aria-pressed": String(ids.includes(it.id)) }),
        ),
      ),
    ];
  };
  const chosen = async () => {
    const it = await front();
    const m = await pack(BACK_CATEGORY);
    const row = (label: string, name: string, no = "") =>
      h("li", {}, h("span", {}, label), ` ${name} `, h("small", { class: "num" }, no));
    const s = natural(it.tall).s;
    $("[data-p-chosen]").replaceChildren(
      row("おもて", it.name, it.no),
      ...backOf(picks()).flatMap((id) => {
        const x = m.get(id);
        return x ? [row("うら", x.name, x.no)] : [];
      }),
      row("大きさ", s.name, `${s.w} × ${s.h} mm`),
    );
  };

  let job = 0;
  const panel = async (focus?: string) => {
    const mine = ++job;
    for (const b of all("[data-p-tab]"))
      b.setAttribute("aria-selected", String(b.dataset.pTab === tab));
    for (const b of all("[data-p-panel]")) b.hidden = b.dataset.pPanel !== tab;
    try {
      if (tab === "shape") await shapes();
      else if (tab === "words") $('[data-p-panel="words"]').replaceChildren(...wordsPanel());
      else if (tab === "back") {
        const open = root.querySelector<HTMLDetailsElement>(".b-texts")?.open;
        const kids = await backPanel();
        if (mine === job) $('[data-p-panel="back"]').replaceChildren(...kids);
        if (open) root.querySelector(".b-texts")?.setAttribute("open", "");
      } else if (tab === "send") await chosen();
    } catch {
      return;
    }
    const isCard = kindOf(picks()).id === "name-card";
    $("[data-p-card]").hidden = !isCard;
    $("[data-p-sizes]").hidden = isCard;
    marks();
    $("[data-p-plans]").replaceChildren(
      ...state.plans.map((_, i) =>
        button({ "data-p-plan": String(i), "aria-pressed": String(i === state.at) }, `案${i + 1}`),
      ),
      ...(state.plans.length < PLANS_MAX
        ? [button({ "data-p-plan": "new" }, "＋ 別の案も作る")]
        : []),
    );
    $<HTMLButtonElement>("[data-p-undo]").disabled = undo.length === 0;
    if (focus) root.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  };

  // —— はじめる ——
  const open = async (text = "") => {
    root.dataset.step = "build";
    browse = kindOf(picks()).id;
    tab = "shape";
    more = false;
    await render({ again: true });
    void panel();
    note(text);
  };
  const begin = (id: string) => {
    const size = data.sizes[
      read<Record<string, Answers>>("hearing:v1")?.flyer?.size?.v?.[0] ?? ""
    ] as string | undefined;
    const next: Picks = {
      ...(state.plans.length ? picks() : size ? { [pkey("size")]: size } : {}),
      [pkey("kind")]: browse,
      [pkey("sheet")]: id,
    };
    if (state.plans.length) set(next);
    else state = { plans: [next], at: 0 };
    save();
    void open();
  };
  const zoom = (on: boolean) => {
    root.toggleAttribute("data-full", on);
    document.documentElement.toggleAttribute("data-b-full", on);
    rescale();
    (on ? $("[data-p-close]") : $("[data-p-full]")).focus({ preventScroll: true });
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && full()) zoom(false);
  });

  /** 押した所の言葉・写真の欄へ移る */
  const pointAt = (item: HTMLElement, it: Piece, x: number, y: number) => {
    const shadow = item.shadowRoot;
    if (!shadow) return;
    const hit = (r: DOMRect) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    const go = (sel: string) => {
      const el = root.querySelector<HTMLElement>(sel);
      el?.closest("details")?.setAttribute("open", "");
      el?.focus();
      return Boolean(el);
    };
    const range = document.createRange();
    const head = headOf(shadow, HEADS);
    for (const t of units(shadow)) {
      range.selectNodeContents(t);
      if (![...range.getClientRects()].some(hit)) continue;
      if (head?.contains(t) && go("[data-p-headline]")) return;
      const back = Object.entries(words.texts[it.id] ?? {}).find(([, v]) => v === t.data)?.[0];
      go(`[data-of="${it.id}"][data-p-text="${CSS.escape(back ?? t.data.trim())}"]`);
      return;
    }
    const i = [...shadow.querySelectorAll(".pic")].findIndex((p) => hit(p.getBoundingClientRect()));
    if (i >= 0) go(`[data-p-photo="${i}"]`);
  };

  root.addEventListener("click", async (e) => {
    const t = (e.target as Element).closest<HTMLElement>("button");
    if (!t) return;
    const d = t.dataset;
    const change = async (next: Picks, opt: { fresh?: boolean; again?: boolean } = {}) => {
      set(next);
      await render(opt);
    };
    if (d.pStart) {
      begin(d.pStart);
      root.scrollIntoView({ block: "start" });
      $("[data-p-tab='shape']").focus({ preventScroll: true });
    } else if (d.pKind) {
      browse = d.pKind as KindId;
      more = false;
      if (root.dataset.step === "start") await starts();
      else await panel();
    } else if (d.pAgain !== undefined) {
      root.dataset.step = "start";
      pageRule.textContent = "";
      await starts();
      $("[data-p-grid] button").focus();
    } else if (d.pResume !== undefined) await open();
    else if (d.pHit === "front") {
      tab = "words";
      await panel();
      if (shown) pointAt(frontItem, shown, e.clientX, e.clientY);
    } else if (d.pHit === "back") {
      tab = "back";
      await panel();
      const m = await pack(BACK_CATEGORY);
      for (const el of backBox.querySelectorAll<HTMLElement>("dc-item")) {
        const r = el.getBoundingClientRect();
        const it = m.get(el.dataset.id ?? "");
        if (
          it &&
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        )
          return pointAt(el, it, e.clientX, e.clientY);
      }
      $("[data-p-back-title]").focus();
    } else if (d.pTab) {
      tab = d.pTab;
      note("");
      await panel();
      if (tab === "back" && ura.fig.isConnected)
        scroller.scrollTo({ left: 9999, behavior: still() ? "auto" : "smooth" });
      else scroller.scrollTo({ left: 0, behavior: still() ? "auto" : "smooth" });
    } else if (d.pMore !== undefined) {
      more = true;
      await panel();
      all("[data-p-use]")[FEW]?.focus();
    } else if (d.pUse) {
      await change(
        { ...picks(), [pkey("kind")]: browse, [pkey("sheet")]: d.pUse },
        { fresh: true },
      );
      marks();
      $<HTMLButtonElement>("[data-p-undo]").disabled = false;
      say("形を替えました");
    } else if (d.pPlain !== undefined) {
      const { [pkey("own")]: _, [pkey("scheme")]: __, ...rest } = picks();
      await change(rest);
      void panel();
    } else if (d.pScheme) {
      const { [pkey("own")]: _, ...rest } = picks();
      await change({ ...rest, [pkey("scheme")]: d.pScheme });
      void panel();
    } else if (d.pFont) {
      await change({ ...picks(), [pkey("headFont")]: d.pFont }, { again: true });
      void panel();
    } else if (d.pSize) {
      real = false;
      await change({ ...picks(), [pkey("size")]: d.pSize });
      void panel();
    } else if (d.pReal !== undefined) {
      real = !real;
      rescale();
      marks();
    } else if (d.pInfo || d.pOff) {
      const id = (d.pInfo ?? d.pOff) as string;
      const ids = backOf(picks());
      const on = ids.includes(id);
      if (!on && ids.length >= BACK_MAX) {
        note(`うら面に載せられるのは ${BACK_MAX} 個までです`);
        return;
      }
      await change(withBack(picks(), on ? ids.filter((x) => x !== id) : [...ids, id]));
      await panel(`[data-p-info="${id}"]`);
      note(on ? "うら面から外しました" : "うら面に載せました");
      if (!on) scroller.scrollTo({ left: 9999 });
    } else if (d.pPlan) {
      if (d.pPlan === "new") {
        state.plans.push({ ...picks() });
        state.at = state.plans.length - 1;
        note(`案${state.at + 1}を作りました。前の案はそのまま残っています`);
      } else state.at = Number(d.pPlan);
      undo.length = 0;
      save();
      browse = kindOf(picks()).id;
      await render({ again: true });
      void panel(`[data-p-plan="${state.at}"]`);
    } else if (d.pUndo !== undefined) {
      const last = undo.pop();
      if (!last) return;
      state.plans[state.at] = last;
      save();
      browse = kindOf(picks()).id;
      await render({ again: true });
      void panel();
      say("1つ前に戻しました");
    } else if (d.pFull !== undefined) zoom(!full());
    else if (d.pUnphoto) {
      delete words.photos[kindOf(picks()).id]?.[d.pUnphoto];
      keepWords();
      await render({ again: true });
      void panel();
    } else if (d.pCopy !== undefined) {
      const link = `${location.origin}${location.pathname}${encodeShare({ favorites: [], picks: picks() }, DEFAULT_PICK)}`;
      const box = $<HTMLInputElement>("[data-p-link]");
      box.value = link;
      (box.closest(".b-field") as HTMLElement).hidden = false;
      try {
        await navigator.clipboard.writeText(link);
        note("URLをコピーしました。言葉・写真は入っていません");
      } catch {
        box.select();
        note("下の欄の URL をコピーしてください");
      }
    } else if (d.pPrint !== undefined) print();
  });

  let typing = 0;
  root.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    const v = el.value;
    const kind = kindOf(picks() ?? {}).id;
    if (el.matches("[data-p-headline]")) words.heads[kind] = v.trim() ? v : "";
    else if (el.matches("[data-p-back-title]")) words.back = v;
    else if (el.dataset.pText !== undefined) {
      const id = el.dataset.of ?? "";
      const mine = words.texts[id] ?? {};
      if (v === el.dataset.pText) delete mine[el.dataset.pText];
      else mine[el.dataset.pText] = v;
      words.texts[id] = mine;
    } else if (el.matches("[data-p-own]")) {
      clearTimeout(typing);
      typing = window.setTimeout(async () => {
        set({ ...picks(), [pkey("own")]: v.slice(1).toLowerCase() });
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
    const i = el.dataset.pPhoto;
    const file = el.files?.[0];
    if (i === undefined || !file) return;
    const kind = kindOf(picks()).id;
    try {
      const src = await shrink(file);
      words.photos[kind] = { ...words.photos[kind], [i]: src };
      note("写真を入れました。写真はこの端末の中だけにあります");
      keepWords();
      await render({ again: true });
      void panel();
    } catch {
      note("この写真は読み込めませんでした。JPEG か PNG の写真を選んでください");
    }
  });
  root.querySelector('[data-p-tab="color"]')?.addEventListener(
    "click",
    () => {
      onSight(all("[data-p-font]"), (b) => {
        const f = data.fonts[b.dataset.pFont ?? ""];
        ensureFont(f);
        const nm = b.querySelector<HTMLElement>(".b-face");
        if (f && nm) nm.style.fontFamily = stack(f);
      });
    },
    { once: true },
  );
  new ResizeObserver(rescale).observe(scroller);
  phoneSheet(root);

  // 送られてきた組み立ては、新しい案として開く（手元の案は消さない）
  const shared = decodeShare(location.hash, DEFAULT_PICK)?.picks;
  if (shared && new URLSearchParams(location.search).has("add")) {
    // 見本のページ・お気に入りから：いま組んでいる紙（無ければはじめの1枚）に当てる
    const from: Picks = state.plans.length
      ? picks()
      : { [pkey("kind")]: "flyer", [pkey("sheet")]: "fl21" };
    const back = [...new Set([...backOf(from), ...backOf(shared)])];
    const next = withBack({ ...from, ...shared }, back);
    const had = state.plans.length > 0;
    if (had) set(next);
    else state = { plans: [next], at: 0 };
    save();
    history.replaceState(null, "", location.pathname);
    await open(`選んだ見本を入れました${had ? "。「1つ戻す」で前に戻せます" : ""}`);
  } else if (shared && Object.keys(shared).some((k) => k.startsWith("paper:"))) {
    state.plans = [...state.plans, shared].slice(-PLANS_MAX);
    state.at = state.plans.length - 1;
    save();
    history.replaceState(null, "", location.pathname + location.search);
    await open("送られてきた組み立てを開きました");
  } else {
    $("[data-p-resume]").hidden = state.plans.length === 0;
    await starts().catch(() =>
      note("見本を読み込めませんでした。電波の良い所で、もう一度開いてください"),
    );
  }
  root.inert = false;
}
