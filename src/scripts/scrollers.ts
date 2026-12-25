// スクロール連動の見本の、中の枠（data-scroller）をゆっくり往復させる。縦に送れない枠は横へ送る
const PERIOD_MS = 6000;

export function sway(els: HTMLElement[], busy: (el: HTMLElement) => boolean): void {
  const tick = (now: number) => {
    // 0 → 1 → 0 をなめらかに往復する
    const pos = (1 - Math.cos((2 * Math.PI * (now % PERIOD_MS)) / PERIOD_MS)) / 2;
    for (const el of els) {
      const sc = busy(el) ? null : el.shadowRoot?.querySelector<HTMLElement>("[data-scroller]");
      if (!sc) continue;
      const down = sc.scrollHeight - sc.clientHeight;
      if (down > 1) sc.scrollTop = pos * down;
      else sc.scrollLeft = pos * (sc.scrollWidth - sc.clientWidth);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
