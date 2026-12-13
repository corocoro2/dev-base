// サイト共通の小さなスクリプト：すべて停止、媒体の切替（保存のみ）、見本の再生制御
import { replay, setupPlayback } from "./playback";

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

setupPlayback();

// 1回だけの見本の「もう一度」
document.addEventListener("click", (e) => {
  const btn = (e.target as Element | null)?.closest<HTMLElement>("[data-replay]");
  if (!btn) return;
  const el = document.querySelector<HTMLElement>(`dc-item[data-id="${btn.dataset.replay}"]`);
  if (el) replay(el);
});
