// プレビュー：お気に入りをひな形の枠に当てはめて組み立てる（要件 §7）
// 選んだ状態はこの端末のブラウザにだけ保存する（preview:v1）
import { luminance } from "../lib/color/wcag";
import { fontFallback } from "../lib/fonts";
import {
  COPY,
  type ColorRole,
  candidatesFor,
  colorChecks,
  DEFAULT_COLORS,
  DEFAULT_PICK,
  initialColorIndexes,
  onColor,
  type Slot,
  type Template,
} from "../lib/preview";
import { FAV_KEY, readList } from "../lib/store";

interface ItemData {
  no: string;
  category: string;
  css: string;
  html: string;
  hex?: string;
  family?: string;
  pkg?: string;
  typeface?: string;
}
interface Data {
  base: string;
  items: Record<string, ItemData>;
  firstOf: Record<string, string>;
  catHref: Record<string, string>;
  templates: Template[];
}
interface State {
  media: "web" | "print";
  picks: Record<string, string>;
  overlays: Record<string, boolean>;
}
const STATE_KEY = "preview:v1";

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(STATE_KEY) ?? "null");
    if (s && (s.media === "web" || s.media === "print")) return s;
  } catch {
    // 読めないときは初期状態
  }
  return { media: "web", picks: {}, overlays: { trim: true, bleed: false, safe: true } };
}
function save(s: State): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(s));
  } catch {
    // 保存できない環境でも表示は続ける
  }
}

const h = (
  tag: string,
  attrs: Record<string, string> = {},
  ...kids: (Node | string)[]
): HTMLElement => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};

export function setupPreview(): void {
  const raw = document.getElementById("preview-data")?.textContent;
  const stage = document.querySelector<HTMLElement>("[data-pv-stage]");
  const slotList = document.querySelector<HTMLElement>("[data-pv-slots]");
  if (!raw || !stage || !slotList) return;
  const data: Data = JSON.parse(raw);
  const state = load();
  const favs = readList(FAV_KEY);
  const categoryOf = (id: string) => data.items[id]?.category;
  const firstOf = (cat: string) => data.firstOf[cat];

  const template = () => data.templates.find((t) => t.media === state.media) as Template;

  /** 枠の候補。色は明るい順（暗い→明るい）に並べる */
  const candidates = (slot: Slot) => {
    const c = candidatesFor(slot, favs, categoryOf, firstOf);
    if (slot.kind === "color" && c.fromFavorites)
      c.ids.sort(
        (a, b) => luminance(data.items[a]?.hex ?? "") - luminance(data.items[b]?.hex ?? ""),
      );
    if (slot.kind === "color") c.ids = c.fromFavorites ? [...c.ids, DEFAULT_PICK] : [];
    return c;
  };
  const pickKey = (slot: Slot) => `${template().id}:${slot.key}`;
  const picked = (slot: Slot): string | undefined => {
    const { ids } = candidates(slot);
    const p = state.picks[pickKey(slot)];
    if (p && ids.includes(p)) return p;
    if (slot.kind === "color") {
      const favIds = ids.filter((i) => i !== DEFAULT_PICK);
      const at = initialColorIndexes(favIds.map((i) => data.items[i]?.hex ?? ""))[
        slot.key as ColorRole
      ];
      return at >= 0 ? favIds[at] : ids.length ? DEFAULT_PICK : undefined;
    }
    // 見出しと本文の書体は、お気に入りが2つ以上あれば別のものを初期値にする
    if (slot.key === "bodyFont" && ids.length > 1) return ids[1];
    return ids[0];
  };

  const render = () => {
    const t = template();
    for (const b of document.querySelectorAll<HTMLElement>("[data-pv-media]"))
      b.setAttribute("aria-pressed", String(b.dataset.pvMedia === state.media));
    const name = document.querySelector("[data-pv-template-name]");
    if (name) name.textContent = t.name;
    const tools = document.querySelector<HTMLElement>("[data-pv-paper-tools]");
    if (tools) tools.hidden = t.media !== "print";

    // 色と書体
    const colors = { ...DEFAULT_COLORS } as Record<ColorRole, string>;
    const fonts: Record<string, ItemData | undefined> = {};
    for (const s of t.slots) {
      const id = picked(s);
      if (s.kind === "color" && id)
        colors[s.key as ColorRole] = data.items[id]?.hex ?? colors[s.key as ColorRole];
      if (s.kind === "font") fonts[s.key] = id ? data.items[id] : undefined;
    }
    const stack = (f?: ItemData) =>
      f?.family ? `"${f.family}", ${fontFallback(f.typeface ?? "")}` : "var(--site-font)";
    for (const f of Object.values(fonts)) if (f?.pkg) ensureFont(data.base, f.pkg);
    stage.style.cssText = [
      `--dc-surface:${colors.bg}`,
      `--dc-ink:${colors.ink}`,
      `--dc-main:${colors.main}`,
      `--dc-on-main:${onColor(colors.main)}`,
      `--dc-sub:${colors.accent}`,
      `--dc-soft:color-mix(in oklab, ${colors.accent} 22%, ${colors.bg})`,
      `--dc-line:color-mix(in oklab, ${colors.ink} 25%, ${colors.bg})`,
      `--dc-mute:color-mix(in oklab, ${colors.ink} 75%, ${colors.bg})`,
      `--pv-head:${stack(fonts.headFont)}`,
      `--pv-body:${stack(fonts.bodyFont)}`,
    ].join(";");

    // ひな形を組む
    const slot = (key: string, cls = "") => {
      const s = t.slots.find((x) => x.key === key);
      const id = s && picked(s);
      const el = h("dc-item", { class: `pv-slot ${cls}`.trim() });
      const it = id ? data.items[id] : undefined;
      if (it) mount(el, data.base, it);
      return el;
    };
    if (t.media === "web") {
      stage.replaceChildren(
        h(
          "div",
          { class: "pv-web" },
          slot("header", "wide"),
          h(
            "section",
            { class: "pv-hero" },
            h("p", { class: "pv-h1" }, COPY.title),
            h("p", {}, COPY.lead),
            slot("button"),
          ),
          slot("heading", "start"),
          h("div", { class: "pv-cards" }, slot("card"), slot("card"), slot("card")),
          h("p", { class: "pv-body" }, COPY.body),
          slot("footer", "wide"),
        ),
      );
    } else {
      const ov = state.overlays;
      stage.replaceChildren(
        h(
          "div",
          {
            class: "pv-paper",
            "data-trim": String(!!ov.trim),
            "data-bleed": String(!!ov.bleed),
            "data-safe": String(!!ov.safe),
          },
          h(
            "div",
            { class: "pv-sheet" },
            h(
              "div",
              { class: "pv-band" },
              h("p", { class: "pv-ey" }, "EVENT 2026"),
              h("p", { class: "pv-h1" }, COPY.eventTitle),
              h("p", {}, COPY.eventLead),
            ),
            slot("photo", "wide"),
            slot("heading", "start"),
            h("p", { class: "pv-body" }, COPY.body),
            slot("divider"),
            slot("info"),
            h("div", { class: "pv-safe" }),
          ),
        ),
      );
    }

    // 枠の一覧
    slotList.replaceChildren(
      ...t.slots.map((s) => {
        const c = candidates(s);
        const id = picked(s);
        const at = id ? c.ids.indexOf(id) : -1;
        const it = id ? data.items[id] : undefined;
        const what =
          s.kind === "color"
            ? c.ids.length === 0 || id === DEFAULT_PICK
              ? `${DEFAULT_COLORS[s.key as ColorRole]}（既定）`
              : (it?.hex ?? "")
            : it
              ? `${it.no}${s.kind === "font" && it.family ? ` ${it.family}` : ""}${c.fromFavorites ? "" : "（既定）"}`
              : "—";
        const count = c.fromFavorites ? `${at + 1} / ${c.ids.length}` : "お気に入りなし";
        const many = c.fromFavorites && c.ids.length > 1;
        const href = data.catHref[s.categories[0] ?? ""] ?? data.base;
        const chip =
          s.kind === "color"
            ? h("i", {
                class: "pv-chip",
                style: `background:${it?.hex ?? DEFAULT_COLORS[s.key as ColorRole]}`,
                "aria-hidden": "true",
              })
            : "";
        return h(
          "li",
          { class: "pv-row" },
          h("span", { class: "pv-lb" }, s.label),
          h(
            "span",
            { class: "pv-pick" },
            h(
              "button",
              {
                type: "button",
                class: "pv-arrow",
                "data-pv-step": `${s.key}:-1`,
                "aria-label": `${s.label}を前の候補に`,
                ...(many ? {} : { disabled: "" }),
              },
              "‹",
            ),
            h(
              "span",
              { class: "pv-now" },
              chip,
              h("span", { class: "num" }, what),
              h("small", {}, count),
            ),
            h(
              "button",
              {
                type: "button",
                class: "pv-arrow",
                "data-pv-step": `${s.key}:1`,
                "aria-label": `${s.label}を次の候補に`,
                ...(many ? {} : { disabled: "" }),
              },
              "›",
            ),
          ),
          c.fromFavorites ? "" : h("a", { href, class: "pv-add" }, "選びに行く"),
        );
      }),
    );

    // 色の組み合わせの検査
    const checks = document.querySelector("[data-pv-checks]");
    checks?.replaceChildren(
      ...colorChecks(colors).map((k) =>
        h(
          "li",
          { class: k.ratio >= k.need ? "ok" : "ng" },
          h("span", {}, k.label),
          h(
            "b",
            { class: "num" },
            `${k.ratio.toFixed(2)} ${k.ratio >= k.need ? "可" : `不足（${k.need} 以上）`}`,
          ),
        ),
      ),
    );
    save(state);
  };

  document.addEventListener("click", (e) => {
    const target = e.target as Element | null;
    const media = target?.closest<HTMLElement>("[data-pv-media]")?.dataset.pvMedia;
    if (media === "web" || media === "print") {
      state.media = media;
      render();
      return;
    }
    const step = target?.closest<HTMLElement>("[data-pv-step]")?.dataset.pvStep;
    if (step) {
      const [key, d] = step.split(":");
      const s = template().slots.find((x) => x.key === key);
      if (!s) return;
      const { ids } = candidates(s);
      const cur = picked(s);
      const i = cur ? ids.indexOf(cur) : 0;
      const next = ids[(i + Number(d) + ids.length) % ids.length];
      if (next) state.picks[pickKey(s)] = next;
      render();
      // 押したボタンにフォーカスを戻す（組み直しで消えるため）
      document.querySelector<HTMLElement>(`[data-pv-step="${step}"]`)?.focus();
      return;
    }
    if (target?.closest("[data-pv-print]")) window.print();
  });
  document.addEventListener("change", (e) => {
    const box = (e.target as Element | null)?.closest<HTMLInputElement>("[data-pv-overlay]");
    if (!box) return;
    state.overlays[box.dataset.pvOverlay ?? ""] = box.checked;
    render();
  });
  for (const box of document.querySelectorAll<HTMLInputElement>("[data-pv-overlay]"))
    box.checked = state.overlays[box.dataset.pvOverlay ?? ""] ?? box.checked;

  render();
}

/** 見本を影の中に入れる（カタログの見本と同じ隔離） */
function mount(el: HTMLElement, base: string, it: ItemData): void {
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
  root.innerHTML = `<link rel="stylesheet" href="${base}item-base.css"><style>${it.css}</style>${it.html}`;
}

/** 書体の CSS を1回だけ読み込む */
function ensureFont(base: string, pkg: string): void {
  const href = `${base}fonts/${pkg}.css`;
  if (document.querySelector(`link[data-pv-font="${pkg}"]`)) return;
  document.head.append(h("link", { rel: "stylesheet", href, "data-pv-font": pkg }));
}
