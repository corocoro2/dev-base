// プレビュー：お気に入りをひな形の枠に当てはめて組み立てる（要件 §7）
// 選んだ状態はこの端末のブラウザにだけ保存する（preview:v1）
import { fontFallback } from "../lib/fonts";
import {
  activeSlots,
  blocksKey,
  blocksOf,
  COPY,
  type ColorRole,
  colorChecks,
  DEFAULT_COLORS,
  DEFAULT_PICK,
  DERIVED_MIX,
  EMPTY_BLOCKS,
  pickKey as keyOf,
  onColor,
  type PickContext,
  resolveColors,
  resolvePick,
  type Slot,
  slotCandidates,
  type Template,
} from "../lib/preview";
import { decodeShare } from "../lib/share";
import { FAV_KEY, PREVIEW_KEY, readList } from "../lib/store";

interface ItemData {
  no: string;
  category: string;
  css: string;
  html: string;
  hex?: string;
  scheme?: Record<ColorRole, string>;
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
  /** Web をどの幅で見るか。決めるまでは画面の広さに合わせる */
  view?: View;
  /** リンクから開いたとき、それまでの割り当てをとっておく（戻せるように） */
  before?: Record<string, string>;
}
type View = "pc" | "sp";
const VIEW_WIDTH: Record<View, number> = { pc: 1024, sp: 375 };

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(PREVIEW_KEY) ?? "null");
    if (s && (s.media === "web" || s.media === "print")) return s;
  } catch {
    // 読めないときは初期状態
  }
  return { media: "web", picks: {}, overlays: { trim: true, bleed: false, safe: true } };
}
function save(s: State): void {
  try {
    localStorage.setItem(PREVIEW_KEY, JSON.stringify(s));
  } catch {
    // 保存できない環境でも表示は続ける
  }
}

/** 割り当ての入ったリンク（見本や完成例の「プレビューする」）から開いたとき */
function openShared(state: State): void {
  const picks = decodeShare(location.hash, DEFAULT_PICK)?.picks;
  if (!picks || Object.keys(picks).length === 0) return;
  state.media = "web";
  state.before = state.picks;
  // 区画の並びまで入っていれば1ページ分まるごと。そうでなければ、今の組み立てにその枠だけ当てる
  state.picks = Object.keys(picks).some((k) => k.endsWith(":blocks"))
    ? picks
    : { ...state.picks, ...picks };
  if ("web-top:scheme" in picks)
    for (const r of Object.keys(DEFAULT_COLORS))
      if (!(`web-top:${r}` in picks)) delete state.picks[`web-top:${r}`];
  // 読み直しても、触ったあとの状態が残るようにする
  history.replaceState(null, "", location.pathname + location.search);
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
  openShared(state);
  const favs = readList(FAV_KEY);
  const categoryOf = (id: string) => data.items[id]?.category;
  const firstOf = (cat: string) => data.firstOf[cat];

  // 見本の並びは番号順（お気に入りが無い枠は、ここから選ぶ）
  const byCat = new Map<string, string[]>();
  for (const [id, it] of Object.entries(data.items))
    byCat.set(it.category, [...(byCat.get(it.category) ?? []), id]);
  const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);

  const template = () => data.templates.find((t) => t.media === state.media) as Template;

  const ctx = (): PickContext => ({
    favorites: favs,
    picks: state.picks,
    categoryOf,
    firstOf,
    hexOf: (id) => data.items[id]?.hex,
    schemeOf: (id) => data.items[id]?.scheme,
    idsOf: (cat) => byCat.get(cat) ?? [],
  });
  const candidates = (slot: Slot) => slotCandidates(slot, ctx());
  const pickKey = (slot: Slot) => keyOf(template(), slot);
  const picked = (slot: Slot) => resolvePick(template(), slot, ctx());

  const view = (): View => state.view ?? (stage.clientWidth >= 520 ? "pc" : "sp");
  /** PC・スマホの本来の幅で組んでから、枠の幅に合わせて縮める */
  const rescale = () => {
    const web = stage.querySelector<HTMLElement>(".pv-web");
    if (!web) return;
    const w = VIEW_WIDTH[view()];
    web.style.width = `${w}px`;
    web.style.zoom = String(Math.min(1, stage.clientWidth / w));
  };
  const setBlocks = (keys: string[]) => {
    state.picks[blocksKey(template())] = keys.join("-") || EMPTY_BLOCKS;
  };
  /** 変えた所が見えるように、見本の枠だけを動かす（ページは動かさない） */
  const reveal = (key: string) => {
    const el = stage.querySelector<HTMLElement>(`[data-pv-part="${key}"]`);
    const box = stage.parentElement;
    if (!el || !box) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    const still =
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.hasAttribute("data-paused");
    box.scrollTo({ top: Math.max(0, top - 24), behavior: still ? "auto" : "smooth" });
  };

  const render = () => {
    const t = template();
    const blocks = blocksOf(t, state.picks);
    for (const el of document.querySelectorAll<HTMLElement>("[data-pv-web-tools]"))
      el.hidden = t.media !== "web";
    for (const b of document.querySelectorAll<HTMLElement>("[data-pv-view]"))
      b.setAttribute("aria-pressed", String(b.dataset.pvView === view()));
    for (const b of document.querySelectorAll<HTMLElement>("[data-pv-media]"))
      b.setAttribute("aria-pressed", String(b.dataset.pvMedia === state.media));
    const name = document.querySelector("[data-pv-template-name]");
    if (name) name.textContent = t.name;
    const tools = document.querySelector<HTMLElement>("[data-pv-paper-tools]");
    if (tools) tools.hidden = t.media !== "print";

    const was = document.querySelector<HTMLElement>("[data-pv-was]");
    if (was) was.hidden = !state.before;

    // 色と書体
    const resolved = resolveColors(t, ctx());
    const colors = Object.fromEntries(
      Object.entries(resolved).map(([k, v]) => [k, v.hex]),
    ) as Record<ColorRole, string>;
    const fonts: Record<string, ItemData | undefined> = {};
    for (const s of t.slots) {
      if (s.kind !== "font") continue;
      const id = picked(s);
      fonts[s.key] = id ? data.items[id] : undefined;
    }
    const stack = (f?: ItemData) =>
      f?.family ? `"B ${f.family}", ${fontFallback(f.typeface ?? "")}` : "var(--site-font)";
    for (const f of Object.values(fonts)) if (f?.pkg) ensureFont(data.base, f.pkg);
    stage.style.cssText = [
      `--dc-surface:${colors.bg}`,
      `--dc-ink:${colors.ink}`,
      `--dc-main:${colors.main}`,
      `--dc-on-main:${onColor(colors.main)}`,
      `--dc-sub:${colors.accent}`,
      ...Object.entries(DERIVED_MIX).map(
        ([k, d]) => `--dc-${k}:color-mix(in oklab, ${colors[d.from]} ${d.p * 100}%, ${colors.bg})`,
      ),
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
      const part = (key: string, ...kids: Node[]) =>
        h("div", { class: "pv-part", "data-pv-part": key }, ...kids);
      const build = (key: string): HTMLElement => {
        if (key === "lead")
          return part(
            key,
            h(
              "section",
              { class: "pv-hero" },
              h("p", { class: "pv-h1" }, COPY.title),
              h("p", {}, COPY.lead),
              slot("button"),
            ),
          );
        if (key === "cards")
          return part(
            key,
            h(
              "div",
              { class: "pv-work" },
              slot("heading", "start"),
              h("div", { class: "pv-cards" }, slot("card"), slot("card"), slot("card")),
              h("p", { class: "pv-body" }, COPY.body),
            ),
          );
        return part(key, slot(key, "wide"));
      };
      stage.replaceChildren(
        h(
          "div",
          { class: "pv-web" },
          build("header"),
          ...blocks.map((b) => build(b.key)),
          build("footer"),
        ),
      );
      rescale();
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
    const pickLine = (s: Slot): Node[] => {
      const c = candidates(s);
      const id = picked(s);
      const at = id ? c.ids.indexOf(id) : -1;
      const it = id ? data.items[id] : undefined;
      const chosen = state.picks[pickKey(s)] === id;
      const mix = s.kind === "color" ? resolved[s.key as ColorRole] : undefined;
      const what =
        s.kind === "scheme"
          ? (it?.no ?? "使わない")
          : mix?.fromScheme
            ? `${mix.hex}（組の色）`
            : s.kind === "color"
              ? c.ids.length === 0 || id === DEFAULT_PICK
                ? `${DEFAULT_COLORS[s.key as ColorRole]}（既定）`
                : (it?.hex ?? "")
              : it
                ? `${it.no}${c.fromFavorites || chosen ? "" : "（既定）"}`
                : "—";
      const count =
        s.kind === "scheme" && id === DEFAULT_PICK
          ? `全 ${c.ids.length - 1} 組`
          : c.ids.length === 0
            ? "お気に入りなし"
            : `${at + (s.kind === "scheme" && !c.fromFavorites ? 0 : 1)} / ${c.ids.length - (s.kind === "scheme" ? 1 : 0)}${c.fromFavorites ? "（お気に入り）" : ""}`;
      const many = c.ids.length > 1;
      const href = data.catHref[s.categories[0] ?? ""] ?? data.base;
      const arrow = (d: 1 | -1) =>
        h(
          "button",
          {
            type: "button",
            class: "pv-arrow",
            "data-pv-step": `${s.key}:${d}`,
            "aria-label": `${s.label}を${d > 0 ? "次" : "前"}の候補に`,
            ...(many ? {} : { disabled: "" }),
          },
          d > 0 ? "›" : "‹",
        );
      const chip =
        s.kind === "color"
          ? h("i", {
              class: "pv-chip",
              style: `background:${mix?.hex ?? DEFAULT_COLORS[s.key as ColorRole]}`,
              "aria-hidden": "true",
            })
          : it?.scheme
            ? h(
                "span",
                { class: "pv-four", "aria-hidden": "true" },
                ...Object.values(it.scheme).map((x) => h("i", { style: `background:${x}` })),
              )
            : "";
      return [
        h(
          "span",
          { class: "pv-pick" },
          arrow(-1),
          h(
            "span",
            { class: "pv-now" },
            chip,
            h(
              "span",
              {},
              // 番号は途中で折り返さない
              ...what
                .split(/(\d\d-\d\d-\d\d)/)
                .map((t, i) => (i % 2 ? h("span", { class: "num pv-no" }, t) : t)),
            ),
            h("small", {}, count),
          ),
          arrow(1),
          c.fromFavorites
            ? ""
            : h("a", { href, class: "pv-add", "aria-label": `${s.label}の一覧` }, "一覧"),
        ),
      ];
    };
    const slotOf = (key: string) => t.slots.find((x) => x.key === key) as Slot;
    const plain = (s: Slot) =>
      h("li", { class: "pv-row" }, h("span", { class: "pv-lb" }, s.label), ...pickLine(s));
    const group = (title: string, rows: Node[]) =>
      h("section", {}, h("h2", {}, title), h("ol", { class: "slots" }, ...rows));
    const act = (b: { key: string; label: string }, what: string, mark: string, off = false) =>
      h(
        "button",
        {
          type: "button",
          class: "pv-act",
          "data-pv-block": `${b.key}:${what}`,
          "aria-label": `${b.label}を${{ up: "上へ", down: "下へ", off: "外す" }[what]}`,
          ...(off ? { disabled: "" } : {}),
        },
        mark,
      );
    if (t.blocks) {
      const used = new Set(blocks.map((b) => b.key));
      const rest = t.blocks.filter((b) => !used.has(b.key));
      slotList.replaceChildren(
        group("色の組", [plain(slotOf("scheme"))]),
        group("ページの組み立て", [
          plain(slotOf("header")),
          ...blocks.map((b, i) =>
            h(
              "li",
              { class: "pv-row", "data-pv-row": b.key },
              h(
                "span",
                { class: "pv-top" },
                h("span", { class: "pv-lb" }, b.label),
                act(b, "up", "↑", i === 0),
                act(b, "down", "↓", i === blocks.length - 1),
                act(b, "off", "×"),
              ),
              ...b.slots.flatMap((k) => {
                const s = slotOf(k);
                return b.slots.length > 1 || s.label !== b.label
                  ? [h("span", { class: "pv-sub" }, s.label), ...pickLine(s)]
                  : pickLine(s);
              }),
            ),
          ),
          plain(slotOf("footer")),
        ]),
        ...(rest.length
          ? [
              h(
                "section",
                {},
                h("h2", {}, "区画を足す"),
                h(
                  "ul",
                  { class: "pv-more" },
                  ...rest.map((b) =>
                    h(
                      "li",
                      {},
                      h(
                        "button",
                        { type: "button", "data-pv-block": `${b.key}:on` },
                        `＋ ${b.label}`,
                      ),
                    ),
                  ),
                ),
              ),
            ]
          : []),
        group("役割ごとの色", t.slots.filter((s) => s.kind === "color").map(plain)),
        group("書体", t.slots.filter((s) => s.kind === "font").map(plain)),
      );
    } else slotList.replaceChildren(group("枠の差し替え", t.slots.map(plain)));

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
    const v = target?.closest<HTMLElement>("[data-pv-view]")?.dataset.pvView;
    if (v === "pc" || v === "sp") {
      state.view = v;
      render();
      return;
    }
    const block = target?.closest<HTMLElement>("[data-pv-block]")?.dataset.pvBlock;
    if (block) {
      const [key = "", what] = block.split(":");
      const keys = blocksOf(template(), state.picks).map((b) => b.key);
      const label = template().blocks?.find((b) => b.key === key)?.label ?? "";
      const i = keys.indexOf(key);
      if (what === "on") {
        // ヒーローはいちばん上。誘導の帯はページの締めなので、ほかはその前に入れる
        const end = keys.at(-1) === "cta" ? keys.length - 1 : keys.length;
        keys.splice(key === "hero" ? 0 : end, 0, key);
      } else if (i < 0) return;
      else if (what === "off") keys.splice(i, 1);
      else {
        const j = i + (what === "up" ? -1 : 1);
        if (j < 0 || j >= keys.length) return;
        [keys[i], keys[j]] = [keys[j] as string, keys[i] as string];
      }
      setBlocks(keys);
      render();
      say(
        what === "on"
          ? `${label}を足しました`
          : what === "off"
            ? `${label}を外しました`
            : `${label}は上から ${keys.indexOf(key) + 1} 番目です`,
      );
      if (what !== "off") reveal(key);
      // 押したボタンが無くなったときは、同じ区画か、外したあとに詰まってきた区画へ移す
      const near = what === "off" ? (keys[Math.min(i, keys.length - 1)] ?? "") : key;
      const again = document.querySelector<HTMLButtonElement>(`[data-pv-block="${block}"]`);
      const row = document.querySelector<HTMLElement>(`[data-pv-row="${near}"]`);
      const to =
        again && !again.disabled
          ? again
          : (row?.querySelector<HTMLElement>("button:not(:disabled)") ??
            slotList.querySelector<HTMLElement>("[data-pv-block]"));
      to?.focus({ preventScroll: what !== "on" });
      return;
    }
    if (target?.closest("[data-pv-shuffle]")) {
      // 色と書体はそのまま、出ている見本だけを入れ替える
      for (const s of activeSlots(template(), state.picks)) {
        if (s.kind !== "item") continue;
        const cur = picked(s);
        const ids = candidates(s).ids.filter((id) => id !== cur);
        const next = ids[Math.floor(Math.random() * ids.length)];
        if (next) state.picks[pickKey(s)] = next;
      }
      render();
      say("見本を入れ替えました");
      return;
    }
    if (target?.closest("[data-pv-back]")) {
      state.picks = state.before ?? {};
      delete state.before;
      render();
      say("開く前の組み立てに戻しました");
      return;
    }
    if (target?.closest("[data-pv-reset]")) {
      const id = `${template().id}:`;
      for (const k of Object.keys(state.picks)) if (k.startsWith(id)) delete state.picks[k];
      render();
      say("はじめの組み立てに戻しました");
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
      // 組を替えたら、役割ごとの色の上書きは外す（組の4色がそのまま出るように）
      if (s.kind === "scheme")
        for (const x of template().slots) if (x.kind === "color") delete state.picks[pickKey(x)];
      render();
      reveal(template().blocks?.find((b) => b.slots.includes(s.key))?.key ?? s.key);
      // 押したボタンにフォーカスを戻す（組み直しで消えるため）
      document
        .querySelector<HTMLElement>(`[data-pv-step="${step}"]`)
        ?.focus({ preventScroll: true });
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
  let was = stage.clientWidth;
  new ResizeObserver(() => {
    if (was === stage.clientWidth) return;
    was = stage.clientWidth;
    rescale();
  }).observe(stage);
}

/** 見本を影の中に入れる（カタログの見本と同じ隔離） */
function mount(el: HTMLElement, base: string, it: ItemData): void {
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
  root.innerHTML = `<link rel="stylesheet" href="${base}item-base.css"><style>${it.css}</style>${it.html}`;
}

/** 書体の CSS を1回だけ読み込む */
function ensureFont(base: string, pkg: string): void {
  const href = `${base}fonts/${pkg}.all.css`;
  if (document.querySelector(`link[data-pv-font="${pkg}"]`)) return;
  document.head.append(h("link", { rel: "stylesheet", href, "data-pv-font": pkg }));
}
