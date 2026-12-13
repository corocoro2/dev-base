// AllItems の見本を出し分ける。出した件数を返す
export function pickItems(root: ParentNode, isOn: (card: HTMLElement) => boolean): number {
  let count = 0;
  for (const sec of root.querySelectorAll<HTMLElement>("[data-all-sec]")) {
    let n = 0;
    for (const card of sec.querySelectorAll<HTMLElement>(".card")) {
      const on = isOn(card);
      card.toggleAttribute("data-pick", on);
      if (on) n++;
    }
    sec.hidden = n === 0;
    sec.style.setProperty("--n", String(n));
    count += n;
  }
  return count;
}
