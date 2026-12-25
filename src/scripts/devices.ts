// PC・スマホの2つの幅の枠（components/render/Devices）を、カードの幅に合わせて縮める。
// zoom なので、見本の中は本来の幅（1024px・375px）のまま組まれる
export function setupDevices(root: ParentNode = document): void {
  const vps = root.querySelectorAll<HTMLElement>("[data-devs] .vp");
  if (vps.length === 0) return;
  // @made:devices
  const scaleTo = (vp: HTMLElement) => {
    const box = vp.parentElement;
    const w = Number(vp.dataset.vw);
    if (!box || !w || box.clientWidth === 0) return;
    const z = Math.min(1, box.clientWidth / w);
    vp.style.zoom = String(z);
    // 半分より小さく縮めたときは「縮小図」として扱い、押せないようにする（押す的が小さすぎるため）。
    // もう一方の枠（スマホ）と詳細ページで、同じ見本を本来の大きさで触れる
    vp.inert = z < 0.5;
  };
  // @made:end
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const vp = (e.target as HTMLElement).querySelector<HTMLElement>(".vp");
      if (vp) scaleTo(vp);
    }
  });
  for (const vp of vps) {
    scaleTo(vp);
    if (vp.parentElement) ro.observe(vp.parentElement);
  }
}
