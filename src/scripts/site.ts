// サイト共通の小さなスクリプト：すべて停止、媒体の切替（保存のみ）、見本の再生制御
import { setupBook } from "./book";
import { setupDevices } from "./devices";
import { setupDress } from "./dress";
import { setupFavorites } from "./favorites";
import { setupJump, setupPager, setupStrips } from "./jump";
import { replay, setupPlayback } from "./playback";
import { setupPresent } from "./present";
import { setupScope } from "./scope";
import { setupSorter } from "./sorter";
import { setupSpecimen } from "./specimen";
import { setupTree } from "./tree";

const root = document.documentElement;

function store(key: string, value?: string): string | null {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    // 保存できない環境でも表示は続ける
  }
  return null;
}

const stop = document.getElementById("stop-all");
function syncStop(): void {
  const paused = root.hasAttribute("data-paused");
  // 名前は変えず、押されているかどうかだけを伝える（読み上げで状態が二重にならないように）
  stop?.setAttribute("aria-pressed", String(paused));
}
stop?.addEventListener("click", () => {
  root.toggleAttribute("data-paused");
  store("paused:v1", String(root.hasAttribute("data-paused")));
  syncStop();
});
syncStop();

const mediaButtons = document.querySelectorAll<HTMLButtonElement>("button[data-media]");
function syncMedia(m: string): void {
  root.dataset.media = m;
  for (const b of mediaButtons) b.setAttribute("aria-pressed", String(b.dataset.media === m));
}
for (const b of mediaButtons) {
  b.addEventListener("click", () => {
    const m = b.dataset.media ?? "all";
    store("media:v1", m);
    syncMedia(m);
  });
}
syncMedia(store("media:v1") ?? "all");

setupTree();
setupDevices();
setupPlayback();
// 絞り込み（k）を先に読んで外してから、お気に入りの受け取り（f・p）を読む
setupDress();
setupScope();
setupBook();
// ページ専用のものは、そのページでだけ読み込む（ほかのページの JS を軽く保つ）
if (document.querySelector("[data-palette]"))
  void import("./palette").then((m) => m.setupPalette());
if (document.querySelector("[data-search]"))
  void import("./search-page").then((m) => m.setupSearch());
if (document.querySelector("[data-hearing]"))
  void import("./hearing").then((m) => m.setupHearing());
if (document.querySelector("[data-real]")) void import("./realsize").then((m) => m.setupRealsize());
if (document.querySelector("[data-tempo]")) void import("./tempo").then((m) => m.setupTempo());
if (document.querySelector("[data-sheet]")) void import("./poster").then((m) => m.setupPoster());
if (document.querySelector("[data-play]")) void import("./play").then((m) => m.setupPlay());
if (document.querySelector("dc-item, [data-later], [data-try]")) {
  // 読み終わる前に押されたボタンとリンクを覚えておき、動くようになったら押し直す（1回目の押しを無駄にしない）
  const early: HTMLElement[] = [];
  const keep = (e: MouseEvent): void => {
    const from = e.composedPath()[0];
    const el = from instanceof Element ? from.closest<HTMLElement>("button, a") : null;
    if (!(el?.getRootNode() instanceof ShadowRoot)) return;
    e.preventDefault();
    early.push(el);
  };
  document.addEventListener("click", keep);
  void import("./behave").then((m) => {
    document.removeEventListener("click", keep);
    m.setupBehave();
    for (const el of early) el.click();
  });
}
if (document.querySelector("[data-detail]")) void import("./widths").then((m) => m.setupWidths());
if (document.querySelector("[data-font]")) void import("./examples");
void import("./fx").then((m) => m.setupFx());
setupFavorites();
setupSorter();
setupJump();
setupPager();
setupStrips();
setupSpecimen();
setupPresent();

// 見本の中の仮リンク（#sample）は押しても移動しない
document.addEventListener("click", (e) => {
  for (const n of e.composedPath()) {
    if (n instanceof HTMLAnchorElement && n.getAttribute("href") === "#sample") {
      e.preventDefault();
      return;
    }
  }
});

// 1回だけの見本の「もう一度」
document.addEventListener("click", (e) => {
  const btn = (e.target as Element | null)?.closest<HTMLElement>("[data-replay]");
  if (!btn) return;
  const el = document.querySelector<HTMLElement>(`dc-item[data-id="${btn.dataset.replay}"]`);
  if (el) replay(el);
});

// コピー：data-copy-from（要素の ID）か data-copy-text の文字をクリップボードへ
const announce = document.getElementById("announce");
document.addEventListener("click", async (e) => {
  const btn = (e.target as Element | null)?.closest<HTMLElement>(
    "[data-copy-from],[data-copy-text]",
  );
  if (!btn) return;
  // data-copy-from は空白区切りで複数書ける。data-copy-wrap があれば、その枠に順にはめる（{1} {2} …）
  const from = btn.dataset.copyFrom;
  const parts = from?.split(" ").map((id) => document.getElementById(id)?.textContent ?? "");
  const text = parts
    ? (btn.dataset.copyWrap?.replace(/\{(\d)\}/g, (_, n: string) => parts[Number(n) - 1] ?? "") ??
      parts.join("\n"))
    : (btn.dataset.copyText ?? "");
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // クリップボードが使えない環境：選択状態にして手でコピーしてもらう
    const target = from ? document.getElementById(from.split(" ")[0] ?? "") : null;
    if (target) getSelection()?.selectAllChildren(target);
    if (announce) announce.textContent = "選択しました。手でコピーしてください";
    return;
  }
  btn.setAttribute("data-done", "");
  if (announce) announce.textContent = "コピーしました";
  setTimeout(() => {
    btn.removeAttribute("data-done");
    if (announce) announce.textContent = "";
  }, 1500);
});
