// 組み立てる画面（ホームページ・紙）が一緒に使う仕事：見本の中の言葉・写真・色・書体を差し替える
import type { Piece } from "../lib/build";
import { fitContrast, hexOf, lchOf } from "../lib/color/lite";
import { fontFallback } from "../lib/fonts";
import { type ColorRole, DERIVED_MIX, onColor } from "../lib/preview";
import { recolor, recolorVars } from "../lib/recolor";

export interface FontData {
  family: string;
  pkg: string;
  typeface: string;
}

export const h = (tag: string, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};
export const read = <T>(k: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? "null") as T | null;
  } catch {
    return null;
  }
};
export const write = (k: string, v: unknown): boolean => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};

/** 書体の見本は、見えたものから読む（1書体ずつが重いので、全部は一度に読まない） */
export const onSight = (els: Iterable<HTMLElement>, show: (el: HTMLElement) => void) => {
  const io = new IntersectionObserver(
    (seen) => {
      for (const x of seen)
        if (x.isIntersecting) {
          io.unobserve(x.target);
          show(x.target as HTMLElement);
        }
    },
    { rootMargin: "120px" },
  );
  for (const el of els) io.observe(el);
};

/** スマホの1画面の作り：開いている札をもう一度押すとたたみ、文字を打つ間はキーボードの上の高さに収める */
export const phoneSheet = (root: HTMLElement) => {
  const phone = matchMedia("(max-width: 700px)");
  root.addEventListener("click", (e) => {
    const tab = (e.target as Element).closest('[role="tab"]');
    if (tab)
      root.toggleAttribute(
        "data-fold",
        phone.matches && root.dataset.open === tab.id && !root.hasAttribute("data-fold"),
      );
    else if ((e.target as Element).closest(".b-hit")) root.removeAttribute("data-fold");
    root.dataset.open = root.querySelector('[role="tab"][aria-selected="true"]')?.id ?? "";
  });
  const vv = window.visualViewport;
  const seat = () => {
    const typing = Boolean(vv && phone.matches && innerHeight - vv.height > 120 && vv.scale === 1);
    root.toggleAttribute("data-typing", typing);
    root.style.setProperty("--phone-h", typing && vv ? `${vv.height}px` : "100dvh");
    root.style.setProperty("--phone-y", typing && vv ? `${vv.offsetTop}px` : "0px");
    if (typing) document.activeElement?.scrollIntoView({ block: "nearest" });
  };
  vv?.addEventListener("resize", seat);
  vv?.addEventListener("scroll", seat);
};

/** 会社の色から、読める4色を作る */
export const ownColors = (hex: string): Record<ColorRole, string> => {
  const x = lchOf(hex);
  return {
    bg: "#ffffff",
    ink: "#22252b",
    main: fitContrast(hex, "#ffffff", 4.5),
    accent: fitContrast(
      hexOf({ l: 0.58, c: Math.max(0.06, x.c * 0.8), h: x.h + 160 }),
      "#ffffff",
      3,
    ),
  };
};
/** 4色を、見本が読む変数にする */
export const dressColors = (el: HTMLElement, c: Record<ColorRole, string>) => {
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
};

export const fontKit = (base: string, fonts: Record<string, FontData>) => {
  // 一覧の見本が使う書体は、見本に出てくる文字だけに絞ってある。ここでは好きな言葉を入れられるので、
  // 全部の文字が入ったものを別の名前（頭に B）で読み、混ざらないようにする
  const fontJobs = new Set<string>();
  const ensureFont = (f?: FontData) => {
    if (!f || fontJobs.has(f.pkg)) return;
    fontJobs.add(f.pkg);
    const link = h("link", { rel: "stylesheet", href: `${base}fonts/${f.pkg}.all.css` });
    link.addEventListener("error", () => {
      fontJobs.delete(f.pkg);
      link.remove();
    });
    document.head.append(link);
  };
  const stack = (f?: FontData) =>
    f ? `"B ${f.family}", ${fontFallback(f.typeface)}` : "var(--site-font)";
  /** 書き換えた区画では、見本の CSS の中の書体も、全部の文字が入ったものにする */
  const widen = (css: string) => {
    let out = css;
    for (const f of Object.values(fonts)) {
      if (!out.includes(`"${f.family}"`)) continue;
      ensureFont(f);
      out = out.replaceAll(`"${f.family}"`, `"B ${f.family}"`);
    }
    return out;
  };
  return { ensureFont, stack, widen };
};

/** 決めた色に合わせて、見本の中の色を寄せる */
export const paint = (
  el: HTMLElement,
  it: Pick<Piece, "css" | "html">,
  to: Record<ColorRole, string> | null,
): Map<string, string> => {
  for (const p of [...el.style]) if (p.startsWith("--k")) el.style.removeProperty(p);
  const map = to ? recolor(it.css, it.html, to) : new Map<string, string>();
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
  return map;
};

// —— 言葉と写真 ——
export const units = (shadow: ShadowRoot) => {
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
export const headOf = (shadow: ShadowRoot, tags = ["h1", "h2"]): HTMLElement | null => {
  const el = shadow.querySelector<HTMLElement>(tags.map((t) => `${t}:not(.vh,.sr)`).join());
  if (!el) return null;
  if (layers(el)) return el;
  if (el.hasAttribute("aria-label")) return null;
  return [...el.childNodes].every((n) => n.nodeType === 3 || n.nodeName === "BR") ? el : null;
};
/** 同じ言葉をずらして重ねた見出し。どの層にも同じ言葉を入れる */
export const layers = (el: HTMLElement): HTMLElement[] | null => {
  const all = [...el.children] as HTMLElement[];
  return all.length > 1 &&
    all.length === el.childNodes.length &&
    all.every((x) => x.tagName === "SPAN" && x.textContent === all[0]?.textContent)
    ? all
    : null;
};
export const lines = (el: HTMLElement) =>
  [...(layers(el)?.[0] ?? el).childNodes]
    .map((n) => (n.nodeName === "BR" ? "\n" : (n.textContent ?? "")))
    .join("");
export const NAME = ".lg,.logo,.brand";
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
    return press ? [{ l: press.left, r: press.right, t: press.top, b: press.bottom }] : inside([t]);
  });
  const hits = rects.filter((o) =>
    mine.some((m) => m.l < o.r - 1 && m.r > o.l + 1 && m.t < o.b - 1 && m.b > o.t + 1),
  ).length;
  const out = mine.filter(
    (m) =>
      m.l < box.left + edge || m.r > box.right - edge || m.b > box.bottom + 1 || m.t < box.top - 1,
  ).length;
  return { hits, out };
};
interface Shape {
  s: SVGGeometryElement;
  /** 画面の位置 → 図形の中の位置 */
  m: DOMMatrix;
  fill: string;
}
/** 紙いっぱいの絵の、色の付いた図形。上にあるものから */
const shapesOf = (svg: SVGSVGElement | null | undefined): Shape[] =>
  [...(svg?.querySelectorAll<SVGGeometryElement>("path,rect,circle,ellipse,polygon") ?? [])]
    .reverse()
    .flatMap((s) => {
      const m = s.getScreenCTM();
      const fill = getComputedStyle(s).fill;
      return m && fill !== "none" && !s.closest("defs") ? [{ s, m: m.inverse(), fill }] : [];
    });
/** その場所でいちばん上にある色 */
const artAt = (shapes: Shape[], x: number, y: number): string =>
  shapes.find(({ s, m }) => s.isPointInFill(new DOMPoint(x, y).matrixTransform(m)))?.fill ?? "";
/** 文字の下にある絵の色 */
const artUnder = (el: HTMLElement, shapes: Shape[]) =>
  new Set(
    inside([el]).flatMap((r) =>
      [-0.04, 0.05, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.04].flatMap((k) =>
        [0.1, 0.5, 0.9].map((v) => artAt(shapes, r.l + (r.r - r.l) * k, r.t + (r.b - r.t) * v)),
      ),
    ),
  );

/** 長い言葉を入れても重ならず、はみ出さない所まで、文字を小さくする */
export const fitIn = (item: HTMLElement) => {
  const shadow = item.shadowRoot;
  // 紙いっぱいの絵に載せた文字は、もとと違う色の所へはみ出させない（data-art の付いた紙だけ）
  const art = item.hasAttribute("data-art") ? shapesOf(shadow?.querySelector("svg")) : [];
  for (const el of shadow?.querySelectorAll<HTMLElement>("[data-mine]") ?? []) {
    const orig = was.get(el);
    if (!shadow || !orig) continue;
    for (const p of ["font-size", "white-space", "max-width"]) el.style.removeProperty(p);
    const now = [...el.childNodes];
    el.replaceChildren(...orig.map((n) => n.cloneNode(true)));
    const before = trouble(el, shadow, item);
    const tall = el.getBoundingClientRect().height;
    const under = art.length ? artUnder(el, art) : null;
    // 文字と同じ色の絵には載せない（読めなくなる）
    under?.delete(getComputedStyle(el).color);
    const box = item.getBoundingClientRect();
    // もとの文字から右へ、下の絵の色が変わらずに使える所まで
    let end = box.right - box.width * 0.04;
    if (under)
      for (const r of inside([el]))
        for (let x = r.r; x < end; x += box.width * 0.02)
          if (!under.has(artAt(art, x, (r.t + r.b) / 2))) end = x - box.width * 0.03;
    el.replaceChildren(...now);
    const cs = getComputedStyle(el);
    const size = Number.parseFloat(cs.fontSize);
    // 折り返さない決まりの文字も、長い言葉が入ったら紙の右端の手前で折り返す
    if (item.hasAttribute("data-wrap") && cs.whiteSpace === "nowrap" && box.width) {
      const room = (end - el.getBoundingClientRect().left) / box.width;
      el.style.whiteSpace = "normal";
      if (room > 0.1) el.style.maxWidth = `${room * 100}cqw`;
    }
    // 見出しだけで区画が伸びすぎないよう、もとの高さの1.6倍までにする
    const limit = cs.writingMode === "horizontal-tb" ? Math.max(tall, 1) * 1.6 : Infinity;
    for (let f = 1; f > 0.3; f *= 0.92) {
      if (f < 1) el.style.fontSize = `${size * f}px`;
      const t = trouble(el, shadow, item);
      if (
        t.hits <= before.hits &&
        t.out <= before.out &&
        el.getBoundingClientRect().height <= limit &&
        (!under || [...artUnder(el, art)].every((x) => under.has(x)))
      )
        break;
    }
  }
};
/** 店の名前を入れる（ロゴの文字と © の行） */
export const rename = (shadow: ShadowRoot, name: string) => {
  for (const x of shadow.querySelectorAll<HTMLElement>(NAME)) {
    const was = x.textContent?.trim();
    if (!was) continue;
    if (!x.children.length) {
      own(x);
      x.textContent = name;
      continue;
    }
    // 印の付いたロゴは、印を残して文字だけ替える
    const walk = document.createTreeWalker(x, NodeFilter.SHOW_TEXT);
    let first = true;
    while (walk.nextNode()) {
      const t = walk.currentNode as Text;
      if (!t.data.trim()) continue;
      t.data = first ? name : "";
      first = false;
    }
    const label = x.getAttribute("aria-label");
    if (label) x.setAttribute("aria-label", label.replace(was, name));
  }
  for (const t of units(shadow)) {
    const year = /^(\s*©\s*(?:\d{4}\s+)?)\S/.exec(t.data);
    if (year) t.data = `${year[1]}${name}`;
  }
};
/** 見出しの言葉を入れ替える。改行はそのまま改行になる */
export const retitle = (head: HTMLElement, text: string) => {
  own(head);
  if (head.hasAttribute("aria-label")) head.setAttribute("aria-label", text.replace(/\n/g, ""));
  for (const x of layers(head) ?? [head])
    x.replaceChildren(
      ...text.split("\n").flatMap((l, i) => (i ? [document.createElement("br"), l] : [l])),
    );
};
export const own = (el: HTMLElement) => {
  was.set(
    el,
    [...el.childNodes].map((n) => n.cloneNode(true)),
  );
  el.dataset.mine = "";
};

/** 写真を長い辺 1200px に縮める（端末の保存場所に収めるため） */
export async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}
