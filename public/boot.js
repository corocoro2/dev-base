// 描画前に「すべて停止」の状態を復元する（ちらつき防止）。読み込みは <head> で同期
try {
  if (localStorage.getItem("paused:v1") === "true") document.documentElement.dataset.paused = "";
} catch {}
