// サイト共通の小さなスクリプト：すべて停止、媒体の切替（保存のみ）、見本の再生制御
import { setupPlayback } from "./playback";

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
  stop?.setAttribute("aria-pressed", String(paused));
  if (stop) stop.textContent = paused ? "再生を許可" : "すべて停止";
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
