// 見本を触ったときの反応。メニューの開閉・選んだ所の移動・外す・送る・写真の拡大などを、
// 見本の形（class・属性・言葉）から見分けて動かす。見本ごとの JavaScript は持たない。
// 本物ではページが替わる所は、下の帯で「次に何が起きるか」を知らせる
import { doneWord, linkWord, rowOrder, sectionFor } from "../lib/live";

export interface Press {
  item: HTMLElement;
  root: ShadowRoot;
  /** 分類の頭文字（hd・pg など）。組んだページの中では区画の名前から決める */
  kind: string;
  id: string;
  path: HTMLElement[];
  el: HTMLElement | undefined;
  label: string;
}

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, calm() ? Math.min(ms, 60) : ms));
const move = (el: Element, frames: Keyframe[], ms: number, o: KeyframeAnimationOptions = {}) =>
  calm()
    ? Promise.resolve()
    : el
        .animate(frames, { duration: ms, easing: "cubic-bezier(.2,.8,.2,1)", ...o })
        .finished.catch(() => {});

// —— 下の帯 ——
let bar: HTMLElement | undefined;
let gone = 0;
/** 押した結果を画面の下に出す。act があれば、戻すなどのボタンを添える */
export function note(text: string, act?: { label: string; run: () => void }): void {
  if (!bar?.isConnected) {
    bar = document.createElement("div");
    bar.id = "live-note";
    bar.setAttribute("role", "status");
    document.body.append(bar);
  }
  const p = document.createElement("p");
  p.textContent = text;
  bar.replaceChildren(p);
  if (act) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = act.label;
    b.addEventListener("click", () => {
      act.run();
      bar?.removeAttribute("data-on");
    });
    bar.append(b);
  }
  bar.dataset.on = "";
  clearTimeout(gone);
  gone = window.setTimeout(() => bar?.removeAttribute("data-on"), act ? 6000 : 2600);
}

// —— 組んだページの中の行き先 ——
const PART: Record<string, string> = {
  hero: "hr",
  news: "nw",
  team: "tm",
  testimonial: "vo",
  access: "acs",
  logos: "lgs",
  cta: "ca",
  gallery: "gl",
  feature: "fe",
  price: "prs",
  "price-section": "prs",
  stats: "nu",
  timeline: "tl",
  header: "hd",
  footer: "ft",
};
export function kindOf(item: HTMLElement): string {
  const id = item.dataset.id?.replace(/\d+$/, "");
  if (id) return id;
  return PART[item.closest<HTMLElement>("[data-b-part]")?.dataset.bPart ?? ""] ?? "";
}
/** 同じページに積まれている見本（組んだページでなければ自分だけ） */
function stack(item: HTMLElement): HTMLElement[] {
  const page = item.closest(".page, .b-page");
  return page ? [...page.querySelectorAll<HTMLElement>("dc-item")] : [item];
}
function goto(item: HTMLElement, label: string): boolean {
  const all = stack(item);
  if (all.length < 2) return false;
  if (/^(ホーム|トップ|HOME)$/i.test(label)) {
    all[0]?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
    return true;
  }
  const to = sectionFor(label, all.filter((x) => x !== item).map(kindOf));
  const at = to && all.find((x) => x !== item && kindOf(x) === to);
  if (!at) return false;
  // 画面の上に貼り付いている帯の下に、区画の頭がそろうようにする
  const bars = [...document.querySelectorAll<HTMLElement>(".bar, .mnav")].filter((x) =>
    /sticky|fixed/.test(getComputedStyle(x).position),
  );
  at.style.scrollMarginTop = at.closest(".b-page, [data-b-page]")
    ? "0"
    : `${Math.max(0, ...bars.map((x) => x.offsetHeight + (Number.parseFloat(getComputedStyle(x).top) || 0)))}px`;
  at.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  return true;
}

// —— メニューボタン ——
const solid = (c: string) => c !== "transparent" && !/(, 0\)|\/ 0\))$/.test(c);
function ground(el: Element | null): string {
  for (let n = el; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor;
    if (solid(c)) return c;
  }
  return "#ffffff";
}
/** 明るい地には黒、暗い地には白 */
function inkOn(c: string): string {
  const [r = 255, g = 255, b = 255] = (c.match(/[\d.]+/g) ?? []).map(Number);
  const k = c.startsWith("color(") ? 255 : 1;
  return (r * 0.299 + g * 0.587 + b * 0.114) * k > 140 ? "#1d1f22" : "#ffffff";
}
const isMenu = (el: HTMLElement, label: string) =>
  el.localName === "button" && /メニュー/.test(label);
/** 枠を縮めて出しているときの倍率 */
const zoomOf = (el: HTMLElement) => el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
function menu({ el, root, item }: Press): void {
  if (!el) return;
  const old = root.getElementById("dc-nav");
  const show = el.getAttribute("aria-expanded") !== "true";
  el.setAttribute("aria-expanded", String(show));
  if (show && getComputedStyle(el).position === "static") el.style.position = "relative";
  el.toggleAttribute("data-x", show);
  if (!show) {
    if (!old) return;
    delete old.dataset.open;
    void wait(280).then(() => old.dataset.open === undefined && old.remove());
    return;
  }
  old?.remove();
  const head =
    el.closest<HTMLElement>("header") ?? el.closest<HTMLElement>(".i") ?? el.parentElement;
  if (!head) return;
  const list = document.createElement("div");
  const seen = new Set<string>();
  const inside = head.querySelector("nav a") ? head : root;
  for (const a of inside.querySelectorAll<HTMLElement>("nav a, a:not(.lg)")) {
    const text = linkWord(a);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    const to = document.createElement("a");
    to.href = "#sample";
    to.textContent = text;
    if (a.hasAttribute("aria-current") && !list.querySelector("[aria-current]"))
      to.setAttribute("aria-current", "page");
    list.append(to);
  }
  if (seen.size === 0) {
    note("メニューが開く所です");
    return;
  }
  const nav = document.createElement("div");
  nav.id = "dc-nav";
  nav.setAttribute("role", "navigation");
  nav.setAttribute("aria-label", "開いたメニュー");
  const bg = ground(head);
  nav.style.setProperty("--bg", bg);
  nav.style.setProperty("--fg", inkOn(bg));
  nav.append(list);
  // 横並びの中に入れると細くなるので、縦に積まれている所まで外へ出る
  let after: Element = head;
  while (after.parentElement && /flex|grid/.test(getComputedStyle(after.parentElement).display))
    after = after.parentElement;
  after.after(nav);
  // 帯から下へはみ出したロゴなどに、最初の行が隠れないようにする
  const top = nav.getBoundingClientRect().top;
  const over = Math.max(
    ...[...head.querySelectorAll(":scope > *, .lg")].map((x) => x.getBoundingClientRect().bottom),
  );
  if (over > top + 4) list.style.paddingTop = `${Math.min(80, (over - top) / zoomOf(nav))}px`;
  void nav.offsetHeight;
  nav.dataset.open = "";
  item.dataset.hand = String(Date.now());
}

// —— 選んだ所を移す ——
/** aria-current の付いた印を、同じ並びの中で押した所へ移す */
function current(el: HTMLElement): boolean {
  let box: HTMLElement | null = el.parentElement;
  // 上のメニューを押しても、下のページ番号などの印は動かさない
  const nav = el.closest("nav");
  while (box && !box.querySelector("[aria-current]")) box = box === nav ? null : box.parentElement;
  const now = box?.querySelector<HTMLElement>("[aria-current]");
  if (!box || !now || now.localName !== el.localName || box.localName === "header") return false;
  if (now === el) return true;
  el.setAttribute("aria-current", now.getAttribute("aria-current") ?? "page");
  now.removeAttribute("aria-current");
  mark(now, el);
  return true;
}
/** class で印を付けている見本は、class も移す（z は、選んでいない側の印） */
function mark(now: HTMLElement, el: HTMLElement): void {
  for (const c of ["on", "is-current", "z"]) {
    const [a, b] = [now.classList.contains(c), el.classList.contains(c)];
    now.classList.toggle(c, b);
    el.classList.toggle(c, a);
  }
}
/** 押した印（aria-pressed）を切り替える。1つだけ選ぶ並びなら、印を移す */
function pressed(el: HTMLElement): void {
  const on = el.getAttribute("aria-pressed") === "true";
  let box: HTMLElement | null = el.parentElement;
  while (box?.parentElement && box.querySelectorAll("button").length < 2) box = box.parentElement;
  const mates = [...(box?.querySelectorAll<HTMLElement>("button[aria-pressed]") ?? [])];
  const single = mates.length > 1 && mates.filter((b) => b.ariaPressed === "true").length === 1;
  if (single && !on) {
    const now = mates.find((b) => b.ariaPressed === "true");
    if (now) mark(now, el);
    for (const b of mates) b.setAttribute("aria-pressed", String(b === el));
  } else if (!single) el.setAttribute("aria-pressed", String(!on));
}
/** 前へ・次へ：番号の並びか「3 / 12」の数字を1つ動かす */
function turn({ root, el }: Press, d: 1 | -1): boolean {
  const links = [...root.querySelectorAll<HTMLElement>("a, button")].filter(
    (a) => a !== el && /^\d+$/.test(linkWord(a)),
  );
  const at = links.findIndex((a) => a.hasAttribute("aria-current"));
  const to = links[at + d];
  if (at >= 0) {
    if (to) current(to);
    else note(d > 0 ? "いちばん後ろのページです" : "いちばん前のページです");
    return true;
  }
  const field = root.querySelector<HTMLInputElement | HTMLSelectElement>(
    'input[inputmode="numeric"], select',
  );
  if (field instanceof HTMLSelectElement) {
    const n = field.selectedIndex + d;
    if (n >= 0 && n < field.options.length) field.selectedIndex = n;
    else note("見本の番号はここまでです");
    return true;
  }
  if (field) {
    field.value = String(Math.max(1, Number(field.value) + d));
    return true;
  }
  for (const t of texts(root)) {
    const m = /(\d+)(\s*\/\s*)(\d+)/.exec(t.data);
    if (!m || /[–-]\s*$/.test(t.data.slice(0, m.index))) continue;
    const n = Math.min(Number(m[3]), Math.max(1, Number(m[1]) + d));
    t.data = t.data.replace(m[0], `${n}${m[2]}${m[3]}`);
    return true;
  }
  return false;
}

function texts(root: ParentNode): Text[] {
  const out: Text[] = [];
  const w = document.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode as Text;
    if (t.data.trim() && !t.parentElement?.closest("style, svg, .sr")) out.push(t);
  }
  return out;
}

// —— 外す・消す ——
function remove(p: Press): void {
  const all = /^すべて/.test(p.label);
  const root = p.root;
  const rows = all
    ? [...root.querySelectorAll<HTMLElement>("li, span:has(> button)")]
    : [p.el?.closest<HTMLElement>("li, span") ?? p.el];
  const off = rows.filter((r): r is HTMLElement => !!r && r.style.display !== "none");
  const count = () => {
    const left = [...root.querySelectorAll<HTMLElement>("li")].filter(
      (l) => l.style.display !== "none",
    ).length;
    for (const t of texts(root)) t.data = t.data.replace(/^\d+(?=つの条件)/, String(left));
  };
  void Promise.all(off.map((r) => move(r, [{}, { opacity: 0, scale: "0.8" }], 160))).then(() => {
    for (const r of off) r.style.display = "none";
    count();
    note(p.label.replace(/を外す$/, "を外しました").replace(/^すべて外す$/, "すべて外しました"), {
      label: "元に戻す",
      run: () => {
        for (const r of off) {
          r.style.display = "";
          void move(r, [{ opacity: 0, scale: "0.8" }, {}], 200);
        }
        count();
      },
    });
  });
}
/** いちど引っこめて、少し置いてもう一度出す（知らせ・開いた一覧） */
const busy = new WeakSet<Element>();
async function again(el: Element | null | undefined, from = "0 14px"): Promise<void> {
  if (!el || busy.has(el)) return;
  busy.add(el);
  const out = { opacity: 0, translate: from };
  const hide = el.animate([{}, out], { duration: calm() ? 1 : 200, fill: "forwards" });
  await wait(900);
  hide.cancel();
  await move(el, [out, {}], 340);
  busy.delete(el);
}
const body = (root: ShadowRoot) =>
  [...root.children].find((c): c is HTMLElement => !/^(link|style|template)$/.test(c.localName));

// —— 送る・申し込む ——
/** 空の欄があれば、そこへ戻す */
function blank(root: ShadowRoot): boolean {
  const field = [
    ...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"),
  ].find(
    (f) =>
      !f.value.trim() &&
      !f.disabled &&
      !/^(radio|checkbox|range|file|hidden|search)$/.test(f.type) &&
      f.checkVisibility(),
  );
  if (!field) return false;
  const name = (field.labels?.[0] ? linkWord(field.labels[0]) : "") || field.ariaLabel || "ここ";
  field.focus();
  void move(
    field,
    [{ translate: "0" }, { translate: "-6px" }, { translate: "6px" }, { translate: "0" }],
    260,
  );
  note(`「${name}」がまだ空です。書いてから、もう一度押せます`);
  return true;
}
async function run(el: HTMLElement, done: string): Promise<void> {
  if (busy.has(el)) return;
  busy.add(el);
  const kids = [...el.childNodes];
  const { width, height } = getComputedStyle(el);
  const was = el.getAttribute("style");
  Object.assign(el.style, { boxSizing: "border-box" });
  if (getComputedStyle(el).display !== "inline") Object.assign(el.style, { width, height });
  const face = document.createElement("span");
  face.className = "dc-run";
  if (!calm())
    face.animate([{ rotate: "0deg" }, { rotate: "360deg" }], { duration: 700, iterations: 9 });
  el.replaceChildren(face);
  el.ariaBusy = "true";
  await wait(650);
  for (const a of face.getAnimations()) a.cancel();
  face.className = "dc-done";
  face.textContent = `✓ ${done}`;
  if (face.scrollWidth > el.clientWidth || face.offsetHeight > el.clientHeight + 4)
    face.textContent = "✓";
  el.ariaBusy = null;
  note(done);
  await wait(1700);
  el.replaceChildren(...kids);
  if (was === null) el.removeAttribute("style");
  else el.setAttribute("style", was);
  busy.delete(el);
}

// —— 押せる所のない見本：触ると動きが見える ——
/** 数字を 0 から数え上げる */
function count(root: ShadowRoot): void {
  for (const t of texts(root)) {
    const size = Number.parseFloat(getComputedStyle(t.parentElement as Element).fontSize);
    const m = /\d[\d,]*(\.\d+)?/.exec(t.data);
    if (!m || size < 24 || busy.has(t.parentElement as Element) || calm()) continue;
    const holder = t.parentElement as Element;
    busy.add(holder);
    const full = t.data;
    const goal = Number(m[0].replaceAll(",", ""));
    const digits = m[1] ? m[1].length - 1 : 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 1000);
      if (k === 1) {
        t.data = full;
        busy.delete(holder);
        return;
      }
      const v = goal * (1 - (1 - k) ** 3);
      const s = m[0].includes(",") ? Math.round(v).toLocaleString("en-US") : v.toFixed(digits);
      t.data = full.replace(m[0], s);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
/** 並びを、上から順に出し直す */
function inOrder(root: ShadowRoot): void {
  const li = [...root.querySelectorAll("li")];
  const rows = li.length > 1 ? li : [...(body(root)?.children ?? [])];
  rows.forEach((r, i) => {
    void move(r, [{ opacity: 0, translate: "0 12px" }, {}], 380, {
      delay: i * 90,
      fill: "backwards",
    });
  });
}
/** 手順の見本のうち、段の名前だけで成り立っていて、進めても文が食い違わないもの */
const STEPS = new Set(["st01", "st05", "st06", "st07", "st13", "st14", "st22", "st28"]);
function stepTo(p: Press, to?: Element): void {
  const steps = [...p.root.querySelectorAll<HTMLElement>("ol > li")];
  const now = steps.findIndex((s) => s.hasAttribute("aria-current"));
  const at = to ? steps.indexOf(to as HTMLElement) : (now + 1) % steps.length;
  if (at < 0 || now < 0) return;
  const past = p.root.querySelector("ol > li:not([aria-current])")?.className ?? "";
  const mine = steps[now]?.className ?? "";
  const rest = steps.at(-1)?.hasAttribute("aria-current") ? "" : (steps.at(-1)?.className ?? "");
  // いちど全部進めても「済み」「これから」の印を忘れないよう、はじめの印を控える
  const keep = p.item.dataset;
  keep.past ??= past;
  keep.mine ??= mine;
  keep.rest ??= rest;
  steps.forEach((s, i) => {
    s.className = (i < at ? keep.past : i === at ? keep.mine : keep.rest) ?? "";
    s.toggleAttribute("aria-current", false);
    if (i === at) s.setAttribute("aria-current", "step");
  });
  if (p.id === "st22")
    for (const t of texts(p.root)) t.data = t.data.replace(/(\d+)(?=回ご利用)/, String(at));
  if (p.id === "st28")
    for (const b of p.root.querySelectorAll("p > b"))
      b.textContent = steps[at]?.querySelector("b")?.textContent ?? "";
}
/** 見出しを押すと、その列で並べ替える */
function sort(th: HTMLElement, root: ShadowRoot): boolean {
  const table = th.closest("table");
  const tbody = table?.tBodies[0];
  const row = th.parentElement as HTMLTableRowElement | null;
  if (!tbody || !row || !th.closest("thead") || table.querySelector("[colspan], [rowspan]"))
    return false;
  const rows = [...tbody.rows];
  if (rows.length < 3 || rows.some((r) => r.cells.length !== row.cells.length)) return false;
  if (/合計|小計/.test(tbody.textContent ?? "")) return false;
  const col = [...row.cells].indexOf(th as HTMLTableCellElement);
  const up = th.ariaSort !== "ascending";
  for (const x of root.querySelectorAll("th[aria-sort]")) x.removeAttribute("aria-sort");
  th.ariaSort = up ? "ascending" : "descending";
  const order = rowOrder(
    rows.map((r) => {
      const c = r.cells[col];
      return (
        c?.textContent?.trim() || (c?.querySelector<HTMLElement>("[style]")?.style.cssText ?? "")
      );
    }),
    up,
  );
  const was = rows.map((r) => r.getBoundingClientRect().top);
  tbody.append(...order.map((i) => rows[i] as HTMLTableRowElement));
  rows.forEach((r, i) => {
    const d = (was[i] ?? 0) - r.getBoundingClientRect().top;
    if (d) void move(r, [{ translate: `0 ${d}px` }, { translate: "0" }], 320);
  });
  return true;
}
/** 予定表の日・表の行など、押した所に枠を付ける（もう一度押すと外れる） */
function ring(root: ShadowRoot, el: Element): void {
  const on = el.hasAttribute("data-ring");
  for (const x of root.querySelectorAll("[data-ring]")) x.removeAttribute("data-ring");
  el.toggleAttribute("data-ring", !on);
}

// —— 1件ずつの決まり ——
/** もっと見る：いま並んでいるものを複製して足す */
function more({ root, el }: Press): boolean {
  const list = root.querySelector<HTMLElement>(".g, ul, ol");
  const num = texts(root).find((t) => /\d+枚$/.test(t.data) || /^\d+$/.test(t.data));
  if (list && list.children.length >= 4) {
    const base = [...list.children].slice(0, 8);
    const fresh = base.map((c) => c.cloneNode(true) as HTMLElement);
    list.append(...fresh);
    fresh.forEach((c, i) => {
      void move(c, [{ opacity: 0, translate: "0 12px" }, {}], 320, {
        delay: i * 40,
        fill: "backwards",
      });
    });
    if (num) num.data = num.data.replace(/\d+(?=枚$)/, String(list.children.length));
    if (list.children.length >= 24 && el) el.style.visibility = "hidden";
    return true;
  }
  if (!num) return false;
  const n = Math.min(48, Number(num.data) + 12);
  num.data = String(n);
  // 輪も、4分の3・全部まで進める
  const arc = root.querySelector("svg.o path");
  arc?.setAttribute(
    "d",
    n < 48 ? "M46 8a38 38 0 1 1 -38 38" : "M46 8a38 38 0 0 1 0 76a38 38 0 0 1 0 -76",
  );
  arc?.parentElement?.setAttribute("aria-label", n < 48 ? "4分の3まで見ました" : "全部見ました");
  if (n === 48 && el) el.style.visibility = "hidden";
  return true;
}
/** 月を1つ動かして、日の並びを組み直す */
function month(root: ShadowRoot, d: 1 | -1): boolean {
  const h = root.querySelector("h3");
  const m = /(\d{4})年(\d+)月/.exec(h?.textContent ?? "");
  const cells = [...root.querySelectorAll<HTMLElement>("tbody td")];
  const spare = root.querySelector<HTMLElement>("td button:not(.on)");
  if (!h || !m || !spare) return false;
  const first = new Date(Number(m[1]), Number(m[2]) - 1 + d, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  h.textContent = `${first.getFullYear()}年${first.getMonth() + 1}月`;
  cells.forEach((td, i) => {
    const n = i - first.getDay() + 1;
    td.replaceChildren();
    if (n < 1 || n > days) return;
    const b = spare.cloneNode(true) as HTMLElement;
    b.className = i % 7 === 0 ? "su" : i % 7 === 6 ? "sa" : "";
    for (const dot of b.querySelectorAll(".dt")) dot.replaceChildren();
    b.removeAttribute("aria-label");
    if (b.firstChild instanceof Text) b.firstChild.data = String(n);
    td.append(b);
  });
  return true;
}
/** 泊まる日：1回めで始まり、2回めで終わりを決める */
function stay(root: ShadowRoot, el: HTMLElement): void {
  const days = [...root.querySelectorAll<HTMLElement>("td button")];
  const cell = (b?: HTMLElement) => b?.parentElement as HTMLElement;
  const at = days.indexOf(el);
  const s = days.findIndex((b) => cell(b).className === "s");
  const open = !days.some((b) => cell(b).className === "e");
  const from = open && s >= 0 && at > s ? s : at;
  const to = from === s && open ? at : -1;
  days.forEach((b, i) => {
    cell(b).className = i === from ? "s" : i === to ? "e" : i > from && i < to ? "r" : "";
    if (to < 0 && i === from) cell(b).className = "s";
    b.setAttribute("aria-pressed", String(i === from || i === to));
  });
  const week = "日月火水木金土";
  const say = (dd: Element | undefined, i: number) => {
    if (!dd) return;
    const small = document.createElement("small");
    small.textContent = i < 0 ? "日を押す" : (week[(i + 1) % 7] ?? "");
    dd.replaceChildren(i < 0 ? "" : `3月${i + 1}日 `, small);
  };
  const dd = root.querySelectorAll("dd");
  say(dd[0], from);
  say(dd[1], to);
  // もとの「3泊 41,400円」から、1泊 13,800円
  const n = to - from;
  if (n > 0)
    for (const t of texts(root))
      t.data = t.data.replace(/\d+泊/, `${n}泊`).replace(/^(\s*)[\d,]+円/, `$1${yen(n * 13800)}円`);
}
const yen = (n: number) => n.toLocaleString("en-US");
let held: { v: number; op: string } | undefined;
function calc(root: ShadowRoot, k: string): void {
  const f = root.querySelector<HTMLInputElement>("input");
  if (!f) return;
  const v = Number(f.value.replaceAll(",", "")) || 0;
  if (/^\d+$/.test(k)) {
    const fresh = f.dataset.fresh !== undefined;
    delete f.dataset.fresh;
    f.value = yen(Number(`${fresh ? "" : v || ""}${k}`.slice(0, 9)));
    return;
  }
  if (held) {
    const { v: a, op } = held;
    f.value = yen(
      Math.round(op === "＋" ? a + v : op === "−" ? a - v : op === "×" ? a * v : v ? a / v : 0),
    );
  }
  held = k === "=" ? undefined : { v: Number(f.value.replaceAll(",", "")), op: k };
  f.dataset.fresh = "";
}
function keypad(root: ShadowRoot, k: string): boolean {
  const f = [...root.querySelectorAll<HTMLInputElement>(".s input")];
  const on = f.find((x) => x.dataset.at !== undefined) ?? f[0];
  if (!on) return false;
  if (k === "消す") on.value = "";
  else if (/^\d$/.test(k))
    on.value = String(Number(`${on.value === "0" ? "" : on.value}${k}`.slice(-2)));
  else return false;
  const sum = root.querySelector(".s b");
  if (sum) sum.textContent = yen(Number(f[0]?.value) * 500 + Number(f[1]?.value) * 250);
  return true;
}
/** 絵を順に押す合言葉：3つめが入ったら開き、次に押すとやり直し */
function pictures(root: ShadowRoot, el: HTMLElement): void {
  const slots = [...root.querySelectorAll("ol li")];
  const p = root.querySelector(".pg > p");
  let free = slots.findIndex((s) => !s.querySelector("svg"));
  if (free < 0) {
    slots.forEach((s, i) => {
      const n = document.createElement("span");
      n.textContent = String(i + 1);
      s.replaceChildren(n);
    });
    free = 0;
  }
  const pic = el.querySelector("svg")?.cloneNode(true);
  if (pic) slots[free]?.replaceChildren(pic);
  const left = slots.length - free - 1;
  if (p) p.textContent = left ? `あと${left}つです` : "あきました";
}
/** その見本だけの決まり。受け持ったら true */
function special(p: Press): boolean {
  const { id, el, root, label } = p;
  if (!el) return false;
  const inputs = [...root.querySelectorAll<HTMLInputElement>("input")];
  if (id === "in32") calc(root, label);
  else if (id === "in22") return keypad(root, label);
  else if (id === "in17" && inputs[0] && inputs[1])
    [inputs[0].value, inputs[1].value] = [inputs[1].value, inputs[0].value];
  else if (id === "in12") {
    const t = root.querySelector("textarea");
    if (!t) return false;
    t.value = `${label}、教えてください。`;
    t.removeAttribute("aria-invalid");
    const err = root.querySelector<HTMLElement>(".e");
    if (err) err.style.visibility = "hidden";
    t.focus();
  } else if (id === "in35") {
    const row = [...root.querySelectorAll("tr")].at(-1);
    const next = row?.cloneNode(true) as HTMLElement | undefined;
    if (!row || !next) return false;
    const n = root.querySelectorAll("tr").length + 1;
    for (const f of next.querySelectorAll("input")) {
      f.value = "";
      f.removeAttribute("value");
      f.ariaLabel = (f.ariaLabel ?? "").replace(/\d+$/, String(n));
    }
    row.after(next);
    next.querySelector("input")?.focus();
  } else if (id === "cl01" && /月$/.test(label)) return month(root, /次/.test(label) ? 1 : -1);
  else if (id === "cl01") {
    const now = root.querySelector("td .on");
    now?.classList.remove("on");
    el.classList.add("on");
  } else if (id === "cl07") stay(root, el);
  else if (id === "lgn23") pictures(root, el);
  else if (id === "ad22") {
    const full = el.classList.toggle("o");
    el.ariaLabel = `${el.textContent} ${full ? "泊まりあり" : "空き"}`;
    const n = root.querySelectorAll(".h .o").length;
    for (const t of texts(root)) t.data = t.data.replace(/\d+(?= \/ 25室)/, String(n));
    const free = [...root.querySelectorAll("dl div")].find((d) => /空き/.test(d.textContent ?? ""));
    const dd = free?.querySelector("dd");
    if (dd) dd.textContent = `${25 - n}室`;
  } else if (id === "mn03") {
    root.querySelector(".on")?.classList.remove("on");
    el.classList.add("on");
    note(`「${linkWord(el).replace(/(Ctrl\+.|F2|Del)$/, "")}」を選びました`);
  } else if (id === "cd25") {
    const ball = root.querySelector(".o .im");
    if (ball) void move(ball, [{ rotate: "0deg" }, { rotate: "720deg" }], 900);
    return false;
  } else if (id === "cd02") {
    const on = el.ariaPressed !== "true";
    el.ariaPressed = String(on);
    el.textContent = on ? "フォロー中" : "フォロー";
  } else if (id === "ft08") {
    const t = texts(el)[0];
    if (t) t.data = t.data === "日本語" ? "English" : "日本語";
  } else if (id === "st06") stepTo(p);
  else return false;
  return true;
}

// —— つまみ ——
/** つまみを動かしたとき、見本の中の数・色・大きさを合わせる */
function slide(item: HTMLElement, root: ShadowRoot, f: HTMLInputElement): void {
  const id = item.dataset.id ?? "";
  const v = Number(f.value);
  const share = (v - Number(f.min)) / (Number(f.max) - Number(f.min));
  const q = (s: string) => root.querySelector<HTMLElement>(s);
  const set = (s: string, text: string) => {
    const e = q(s);
    if (e?.firstChild instanceof Text) e.firstChild.data = text;
  };
  if (f.style.getPropertyValue("--v")) f.style.setProperty("--v", `${share * 100}%`);
  if (id === "chc06") {
    set("output", `${v}px`);
    q(".p")?.style.setProperty("font-size", `${v}px`);
  } else if (id === "in09") {
    set(".v", String(v));
    const bars = [...root.querySelectorAll("li")];
    const on = Math.max(1, Math.round(share * bars.length));
    bars.forEach((b, i) => {
      b.className = i < on ? "on" : "";
    });
    // もとの「50万円まで 38件」に合わせ、棒の高さの合計から件数を出す
    const sum = (n: number) =>
      bars.slice(0, n).reduce((a, b) => a + Number(b.style.getPropertyValue("--v")), 0);
    const mid = q(".x span:nth-child(2)");
    if (mid) mid.textContent = `${Math.round((sum(on) * 38) / 304)}件が合います`;
  } else if (id === "in24") {
    set(".v b", String(v));
    const i = q(".t i");
    if (i)
      i.style.background = `linear-gradient(90deg, var(--k5, #c22f22) 0 ${share * 100}%, #ffffff ${share * 100}%)`;
  } else if (id === "in31") {
    const c = [...root.querySelectorAll<HTMLInputElement>("input")].map((x) => x.value);
    const s = q(".s");
    if (s) {
      s.style.background = `rgb(${c.join(" ")})`;
      s.ariaLabel = `混ざった色 赤${c[0]} 緑${c[1]} 青${c[2]}`;
    }
  } else if (id === "in40") {
    const names = "赤 だいだい 黄 黄緑 緑 青緑 水色 青 青紫 紫 赤紫 桃".split(" ");
    q(".p")?.style.setProperty("--k4", `hsl(${v} 57% 72%)`);
    set(".w > p", `${v}度・うすい${names[Math.round(v / 30) % 12]}`);
  } else if (id === "pr05") {
    set(".n strong", String(v));
    const dd = root.querySelectorAll("dd");
    if (dd[1]) dd[1].textContent = `${yen(v * 500)}円`;
    if (dd[2]) dd[2].textContent = `${yen(Math.round((8000 + v * 500) / v))}円`;
  } else if (id === "sg16") {
    const b = f.closest("li, tr, div")?.querySelector("output, b:last-child");
    if (b && /^\d+$/.test(b.textContent ?? "")) b.textContent = String(v);
  }
}

// —— 入口 ——
/** 状態の見本帳・押したときの見本は、ブラウザの反応そのものを見せているので触らない */
const RAW = new Set(["sg", "ck", "hv"]);

/** 並びや数を計算し直すページの見本（live-page.ts が受け持つ） */
const PAGE = new Set("ls07 ls08 ls14 dt01 dt08 lgn10 fm10 fm11 fm13 ad13 fq10".split(" "));

function button(p: Press): void {
  if (PAGE.has(p.id)) void import("./live-page").then((m) => m.page(p) || common(p));
  else common(p);
}
function common(p: Press): void {
  const { el, root, label, kind, item } = p;
  if (!el) return;
  if (isMenu(el, label)) {
    menu(p);
    return;
  }
  if (special(p)) return;
  if (/を外す$|^すべて外す$/.test(label) && kind !== "tt") {
    remove(p);
    return;
  }
  // 数を増やす・減らす
  const d = /増やす/.test(label) ? 1 : /減らす/.test(label) ? -1 : 0;
  const out = d ? el.parentElement?.querySelector("output, input") : null;
  if (out instanceof HTMLInputElement) out.value = String(Math.max(0, Number(out.value) + d));
  else if (out) out.textContent = String(Math.min(10, Math.max(1, Number(out.textContent) + d)));
  if (out) return;
  if (el.hasAttribute("aria-pressed")) {
    pressed(el);
    const field = root.getElementById(el.getAttribute("aria-controls") ?? "");
    if (field instanceof HTMLInputElement) {
      const show = el.ariaPressed === "true";
      field.type = show ? "text" : "password";
      const t = texts(el)[0];
      if (t) t.data = show ? "隠す" : "表示";
    }
    return;
  }
  if (el.parentElement?.closest("li")?.parentElement?.querySelector("[aria-pressed]")) {
    el.setAttribute("aria-pressed", "false");
    pressed(el);
    return;
  }
  if (kind === "pg" || kind === "mo") {
    if (/^次の\d+件|もっと見る/.test(label) && more(p)) return;
    if (/前|戻/.test(label) && turn(p, -1)) return;
    if (/次|進/.test(label) && turn(p, 1)) return;
  }
  if (kind === "to") {
    note(`「${label}」を押すと、知らせが消えます。もう一度出します`);
    void again(body(root));
    return;
  }
  if (kind === "mn" && /閉じる/.test(label)) {
    void again(body(root), "-14px 0");
    return;
  }
  if (kind === "tt") {
    void again(root.querySelector('[role="tooltip"]'), "0 6px");
    return;
  }
  const done = doneWord(label);
  if (done) {
    if (blank(root)) return;
    void run(el, done);
  } else if (!goto(item, label)) note(`「${label}」を押しました。本物では、ここから次へ進みます`);
}

function link(p: Press): void {
  const { el, item, kind, label, root } = p;
  if (!el) return;
  const inNav = el.closest("#dc-nav");
  if (el.classList.contains("lg")) {
    const top = stack(item)[0];
    if (top && top !== item) top.scrollIntoView({ behavior: "smooth", block: "start" });
    else note("ロゴを押すと、トップページへ戻ります");
    return;
  }
  const moved = current(el);
  const open = inNav ? root.querySelector<HTMLElement>('[aria-expanded="true"]') : null;
  // 組んだページでは、メニューをたたみ終えてから動く（途中で縮むと、行き先を通り過ぎる）
  if (open && stack(item).length > 1) {
    menu({ ...p, el: open });
    root.getElementById("dc-nav")?.remove();
  } else if (open) void wait(180).then(() => menu({ ...p, el: open }));
  const went = goto(item, label);
  if (went) return;
  if (kind === "pg") {
    if (/前|戻/.test(label) && turn(p, -1)) return;
    if (/次|進|めくる/.test(label) && turn(p, 1)) return;
  }
  if (moved && (kind === "pg" || kind === "sb")) return;
  note(kind === "bc" ? `「${label}」へ戻ります` : `「${label}」のページへ移ります`);
}

function surface(p: Press): void {
  const { path, root, kind, id, item } = p;
  const on = (s: string) => path.find((n) => n.matches(s));
  const th = on("thead th");
  if (th && sort(th, root)) return;
  const pic = kind === "gl" ? on("li, figure, .f, .im")?.querySelector("svg.pic") : null;
  if (pic) {
    const all = [...new Set(root.querySelectorAll<SVGSVGElement>("svg.pic"))];
    void import("./live-photo").then((m) => m.openPhoto(all, all.indexOf(pic as SVGSVGElement)));
    return;
  }
  if (kind === "st") {
    const li = on("ol > li");
    if (STEPS.has(id)) stepTo(p, li);
    else inOrder(root);
  } else if (kind === "tl") inOrder(root);
  else if (kind === "nu") count(root);
  else if (kind === "to") void again(body(root));
  else if (kind === "bl") void again(body(root), "0 6px");
  else if (kind === "cl") {
    const day = on("td, li, time");
    if (day && /^\d{1,2}/.test(day.textContent?.trim() ?? "")) ring(root, day);
  } else if (kind === "tb") {
    const row = on("tbody tr");
    if (row) ring(root, row);
  } else if (kind === "sk" || kind === "ic") return;
  void item;
}

/** 見本の中を押したとき。tab と窓は scripts/behave.ts が先に受ける */
export function press(e: Event): void {
  const all = e.composedPath();
  const at = all.findIndex((n) => n instanceof ShadowRoot);
  const root = all[at] as ShadowRoot | undefined;
  const item = root?.host as HTMLElement | undefined;
  if (!root || item?.localName !== "dc-item" || item.closest("[inert]")) return;
  const path = all
    .slice(0, at)
    .filter((n): n is HTMLElement => n instanceof HTMLElement || n instanceof SVGElement);
  const el = path.find((n) => /^(button|a|input|select|textarea|label|summary)$/.test(n.localName));
  const id = item.dataset.id ?? "";
  const kind = kindOf(item);
  if (RAW.has(kind)) return;
  const p: Press = { item, root, kind, id, path, el, label: el ? linkWord(el) : "" };
  if (id === "fm15" && path.some((n) => n.matches(".b")))
    void import("./live-page").then((m) =>
      m.mark(
        e as MouseEvent,
        path.find((n) => n.matches(".b")) as HTMLElement,
        path.find((n) => n.localName === "i"),
      ),
    );
  else if (el?.localName === "summary" && id === "fq10") button(p);
  else if (!el) surface(p);
  else if (el.localName === "button") button(p);
  else if (el.localName === "a") link(p);
}

export function setupLive(): void {
  document.addEventListener("input", (e) => {
    const f = e.composedPath()[0];
    const root = f instanceof HTMLInputElement && f.type === "range" ? f.getRootNode() : null;
    if (root instanceof ShadowRoot) slide(root.host as HTMLElement, root, f as HTMLInputElement);
  });
  document.addEventListener("focusin", (e) => {
    // 数字のボタンで入れる見本：最後に選んだ欄に入れる
    const f = e.composedPath()[0];
    if (!(f instanceof HTMLInputElement) || !(f.getRootNode() instanceof ShadowRoot)) return;
    for (const x of (f.getRootNode() as ShadowRoot).querySelectorAll<HTMLElement>("[data-at]"))
      delete x.dataset.at;
    f.dataset.at = "";
  });
  // 縮小図（小さすぎて押せない枠）は、大きく触れる見本のページへつなぐ
  document.addEventListener("click", (e) => {
    const t = e.target as Element | null;
    const mini = t?.closest("a, button") ? null : t?.closest<HTMLElement>("[data-mini]");
    const page = mini?.querySelector<HTMLAnchorElement>(".no a");
    if (page) {
      location.assign(page.href);
      return;
    }
    const scr = t?.closest<HTMLElement>(".scr");
    if (!scr?.querySelector(":scope > .vp[inert]")) return;
    const to = scr.closest(".card")?.querySelector<HTMLAnchorElement>(".no a");
    if (to) location.assign(to.href);
  });
  // 見本のページ：押せる所を光らせる
  document.addEventListener("click", (e) => {
    if (!(e.target as Element | null)?.closest("[data-live-show]")) return;
    const shown = document.querySelector<HTMLElement>(".show dc-item");
    const root = shown?.shadowRoot;
    shown?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
    const all = root?.querySelectorAll<HTMLElement>(
      "button, a, input, select, textarea, summary, label, thead th",
    );
    for (const x of all ?? []) {
      if (!x.checkVisibility()) continue;
      x.setAttribute("data-hint", "");
      setTimeout(() => x.removeAttribute("data-hint"), 1800);
    }
  });
}
