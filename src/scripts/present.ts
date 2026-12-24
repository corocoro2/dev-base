// 見せるモード：分類の見本を1件ずつ画面いっぱいに出す（打ち合わせで依頼主に見せる用）。
// ← → で送る、Esc で戻る。絞り込み・並べ替え・媒体の切り替えで今見えているものだけを順に出す
const root = document.documentElement;
const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);

let list: HTMLElement[] = [];
let at = 0;
let opener: HTMLElement | null = null;

function show(i: number): void {
  if (list.length === 0) return;
  at = (i + list.length) % list.length;
  for (const c of list) c.toggleAttribute("data-on", c === list[at]);
  const cur = list[at] as HTMLElement;
  const bar = document.querySelector<HTMLElement>("[data-present-bar]");
  const no = cur.querySelector(".no a")?.textContent?.trim() ?? "";
  bar?.querySelector("[data-present-no]")?.replaceChildren(no);
  bar?.querySelector("[data-present-count]")?.replaceChildren(`${at + 1} / ${list.length}`);
  say(`${no}（${at + 1} / ${list.length}）`);
}

function start(from?: HTMLElement): void {
  list = [...document.querySelectorAll<HTMLElement>(".grid > .card")].filter(
    (c) => c.offsetParent !== null,
  );
  if (list.length === 0) return;
  opener = document.activeElement as HTMLElement | null;
  root.dataset.present = "";
  const bar = document.querySelector<HTMLElement>("[data-present-bar]");
  if (bar) bar.hidden = false;
  show(from ? Math.max(0, list.indexOf(from)) : 0);
  bar?.querySelector<HTMLElement>("[data-present-next]")?.focus();
}

function stop(): void {
  if (!("present" in root.dataset)) return;
  delete root.dataset.present;
  for (const c of list) c.removeAttribute("data-on");
  const bar = document.querySelector<HTMLElement>("[data-present-bar]");
  if (bar) bar.hidden = true;
  list[at]?.scrollIntoView({ block: "center" });
  opener?.focus();
  say("一覧に戻りました");
}

export function setupPresent(): void {
  if (!document.querySelector("[data-present-start]")) return;
  document.addEventListener("click", (e) => {
    const t = e.target as Element | null;
    if (t?.closest("[data-present-start]")) start();
    else if (t?.closest("[data-present-next]")) show(at + 1);
    else if (t?.closest("[data-present-prev]")) show(at - 1);
    else if (t?.closest("[data-present-end]")) stop();
  });
  document.addEventListener("keydown", (e) => {
    if (!("present" in root.dataset)) return;
    // 見本の中の入力欄などを操作しているときは送らない
    const t = e.target as Element | null;
    if (t?.closest("input, textarea, select, [contenteditable]")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") show(at + 1);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") show(at - 1);
    else if (e.key === "Escape") stop();
    else return;
    e.preventDefault();
  });
  // スマホ：横にはらって送る
  let x0: number | null = null;
  document.addEventListener("pointerdown", (e) => {
    if ("present" in root.dataset && e.pointerType !== "mouse") x0 = e.clientX;
  });
  document.addEventListener("pointerup", (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 60) show(at + (dx < 0 ? 1 : -1));
  });
}
