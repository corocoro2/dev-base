// 写真の見本を押すと、画面いっぱいに大きく出す。← → と Esc、左右の払いでも動く
export function openPhoto(pics: SVGSVGElement[], start: number): void {
  let at = start;
  const dlg = document.createElement("dialog");
  dlg.className = "live-photo";
  dlg.setAttribute("aria-label", "写真を大きく見る");
  const stage = document.createElement("div");
  const count = document.createElement("p");
  const btn = (text: string, label: string, run: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.setAttribute("aria-label", label);
    b.addEventListener("click", run);
    return b;
  };
  const show = (d: number) => {
    at = (at + d + pics.length) % pics.length;
    const src = pics[at];
    if (!src) return;
    const pic = src.cloneNode(true) as SVGSVGElement;
    const box = src.viewBox.baseVal;
    pic.removeAttribute("class");
    pic.style.aspectRatio = box.width ? `${box.width} / ${box.height}` : "4 / 3";
    stage.replaceChildren(pic);
    count.textContent = `${at + 1} / ${pics.length}`;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = src.getBoundingClientRect();
    const to = pic.getBoundingClientRect();
    const frames = d
      ? [{ opacity: 0, translate: `${d * 60}px 0` }, {}]
      : [
          {
            translate: `${from.x + from.width / 2 - to.x - to.width / 2}px ${from.y + from.height / 2 - to.y - to.height / 2}px`,
            scale: String(from.width / (to.width || 1)),
          },
          {},
        ];
    pic.animate(frames, { duration: d ? 220 : 320, easing: "cubic-bezier(.2,.8,.2,1)" });
  };
  dlg.append(
    stage,
    btn("×", "閉じる", () => dlg.close()),
    btn("←", "前の写真", () => show(-1)),
    count,
    btn("→", "次の写真", () => show(1)),
  );
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(1);
    if (e.key === "ArrowLeft") show(-1);
    if (e.key.startsWith("Arrow")) e.stopPropagation();
  });
  let x = 0;
  stage.addEventListener("pointerdown", (e) => {
    x = e.clientX;
  });
  stage.addEventListener("pointerup", (e) => {
    const d = e.clientX - x;
    if (Math.abs(d) > 40) show(d < 0 ? 1 : -1);
    else if (e.target === stage) dlg.close();
  });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  show(0);
}
