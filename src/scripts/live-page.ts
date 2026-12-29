// ページの見本を触ったときの反応のうち、並びや数を計算し直すもの。押されたときにだけ読む
import { note, type Press } from "./live";

const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, s: string) => [
  ...root.querySelectorAll<T>(s),
];
const num = (s: string | null | undefined) => Number((s ?? "").replace(/[^\d.]/g, ""));
const yen = (n: number) => `${n.toLocaleString("en-US")}円`;
/** 並びの中の1つにだけ、選んだ印を付ける */
function only(all: HTMLElement[], el: HTMLElement | undefined): void {
  for (const b of all) {
    b.classList.toggle("on", b === el);
    if (b.hasAttribute("aria-pressed")) b.ariaPressed = String(b === el);
  }
}
const flip = (el: HTMLElement) => {
  el.ariaPressed = String(el.ariaPressed !== "true");
};

/** 小さい写真を押すと、大きい写真に出る（同じ写真が並びにないときは、入れ替える） */
function swap(root: ShadowRoot, el: HTMLElement): void {
  const big = root.querySelector(".pr .im, .l > .f")?.querySelector("svg");
  const small = el.querySelector("svg");
  if (!big || !small) return;
  const now = root.querySelector(".th [aria-current]");
  if (now) {
    now.removeAttribute("aria-current");
    el.ariaCurrent = "true";
    big.replaceWith(small.cloneNode(true));
    return;
  }
  const copy = big.cloneNode(true);
  big.replaceWith(small.cloneNode(true));
  small.replaceWith(copy);
}
function pin(root: ShadowRoot, el: HTMLElement, label: string): void {
  const dots = $(root, ".dt i");
  const n = dots.filter((d) => d.className === "on").length;
  const set = (k: number) => {
    dots.forEach((d, i) => {
      d.className = i < k ? "on" : "";
    });
  };
  if (label === "1つ消す") set(Math.max(0, n - 1));
  else if (el.classList.contains("s")) note("店長に知らせます。新しい番号を出してもらえます");
  else if (n + 1 >= dots.length) {
    set(dots.length);
    note("4つそろいました。本物では、ここで扉が開きます");
    setTimeout(() => set(0), 900);
  } else set(n + 1);
}
/** 列の見出しを押すと、行が並び替わる */
function order(root: ShadowRoot, el: HTMLElement): void {
  const head = el.parentElement;
  if (!head) return;
  const at = [...head.children].indexOf(el);
  const rows = $(root, ".r:not(.h)");
  // 同じ見出しをもう一度押すと、逆の順になる
  const again = el.classList.contains("on") && el.textContent?.endsWith("▲");
  const wide = at === 3 && !el.classList.contains("on");
  const dir = again || wide ? -1 : 1;
  rows.sort((a, b) => dir * (num(a.children[at]?.textContent) - num(b.children[at]?.textContent)));
  head.after(...rows);
  for (const b of $(head, "button")) {
    b.textContent = (b.textContent ?? "").replace(/ [▲▼]$/, "") + (b === el ? " ▲" : "");
    if (b === el && dir < 0) b.textContent = b.textContent.replace("▲", "▼");
  }
  only($(head, "button"), el);
  const t = root.querySelector(".t span");
  if (t)
    t.textContent = `${(dir > 0 ? ["安い順", "狭い順", "駅から近い順"] : ["高い順", "広い順", "駅から遠い順"])[at - 2]}に並んでいます`;
}
function amount(root: ShadowRoot, el: HTMLElement, label: string): void {
  const row = el.closest<HTMLElement>(".r");
  const out = row?.querySelector("output");
  const b = row?.querySelector("b");
  if (!row || !out || !b) return;
  if (label.endsWith("減らす") && Number(out.textContent) === 0) {
    note("これより減らせません");
    return;
  }
  const n = Math.min(
    20,
    Math.max(0, Number(out.textContent) + (label.endsWith("増やす") ? 1 : -1)),
  );
  out.textContent = String(n);
  b.textContent = yen(n * Number(row.dataset.yen));
  row.classList.toggle("z", n === 0);
  const sum = root.querySelector(".u b");
  if (sum) sum.textContent = yen($(root, ".r > b").reduce((a, x) => a + num(x.textContent), 0));
}

/** 受け持ったら true。false なら、ほかの見本と同じ反応に任せる */
export function page({ id, root, el, label }: Press): boolean {
  if (!el) return false;
  if (el.closest(".th")) swap(root, el);
  else if (id === "lgn10") pin(root, el, label);
  else if (id === "ls14") order(root, el);
  else if (id === "fm11" && el.closest(".s")) amount(root, el, label);
  else if (id === "ls08") {
    const all = $(root, ".r");
    only(all, el);
    only($(root, ".mp i"), $(root, ".mp i")[all.indexOf(el)]);
  } else if (id === "ls07" && el.closest(".tb")) {
    only($(root, ".tb button"), el);
    // 印刷は、紙に刷るもの（ロゴと Web 以外）をまとめて出す
    for (const x of $(root, ".gd > div")) {
      const kind = x.querySelector("small")?.textContent ?? "";
      const hit = label === "印刷" ? !/^(ロゴ|Web)$/.test(kind) : kind === label;
      x.style.display = label === "すべて" || hit ? "" : "none";
    }
  } else if (id === "fm10" && el.classList.contains("d")) {
    only($(root, ".d"), el);
    const h = root.querySelector("h2");
    const day = "日月火水木金土"[(el.parentElement as HTMLTableCellElement).cellIndex];
    if (h) h.textContent = `${Number.parseInt(el.textContent ?? "", 10)}日（${day}）の空き`;
  } else if (id === "fm10" && /の月$/.test(label)) note(`本物では、${label}の暦に替わります`);
  else if (id === "fm13" && el.classList.contains("c")) flip(el);
  else if (id === "ad13" && el.closest(".g")) {
    flip(el);
    const b = root.querySelector(".b b");
    if (b)
      b.textContent = `${root.querySelectorAll('.g [aria-pressed="true"]').length}枚選んでいます`;
  } else if (id === "fq10") {
    // 絵の番号と、下の答えの開閉をそろえる
    const pins = $(root, ".im button");
    const list = $<HTMLDetailsElement>(root, "details");
    const at =
      el.localName === "summary" ? list.indexOf(el.parentElement as never) : pins.indexOf(el);
    const row = list[at];
    if (!row) return false;
    if (el.localName !== "summary") row.open = true;
    setTimeout(() => only(pins, row.open ? pins[at] : undefined));
  } else return false;
  return true;
}

/** 体の絵：押した所に印を付ける。印を押すと外れる */
export function mark(e: MouseEvent, box: HTMLElement, hit: HTMLElement | undefined): void {
  if (hit) {
    hit.remove();
    return;
  }
  const r = box.getBoundingClientRect();
  const i = document.createElement("i");
  i.style.left = `${((e.clientX - r.left) / r.width) * 100}%`;
  i.style.top = `${((e.clientY - r.top) / r.height) * 100}%`;
  box.append(i);
  note("印を付けました。もう一度押すと外れます");
}
