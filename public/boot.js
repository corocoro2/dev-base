// 描画前に「すべて停止」の状態を復元する（ちらつき防止）。読み込みは <head> で同期
try {
  if (localStorage.getItem("paused:v1") === "true") document.documentElement.dataset.paused = "";
} catch {}
// 見本の着せ替え（--dc-* だけ。値の形を確かめてから入れる）
try {
  const d = JSON.parse(localStorage.getItem("dress:v1") || "null");
  if (d?.vars)
    for (const k in d.vars)
      if (/^--dc-[a-z-]+$/.test(k) && /^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/.test(d.vars[k]))
        document.documentElement.style.setProperty(k, d.vars[k]);
} catch {}
