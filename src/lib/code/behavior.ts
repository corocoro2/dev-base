// 押すと変わる見本に添える、短い JavaScript（持ち帰り用）。
// サイトの中の見本は scripts/behave.ts が同じ動きをさせる。書き方を変えるときは両方を直す
export interface BehaviorInput {
  id: string;
  html: string;
  trigger?: string | undefined;
}

export function behavior({ id, html, trigger }: BehaviorInput): string {
  if (trigger === "画面切替")
    return `// 押すたびに、前の画面と次の画面を切り替える
document.querySelectorAll(".dc-${id} .sw").forEach((sw) => {
  sw.addEventListener("click", () => sw.classList.toggle("is-next"));
});`;
  if (/role="tablist"/.test(html))
    return `// 押したタブを選ぶ。← → ↑ ↓・Home・End のキーでも動く。
// 中身（role="tabpanel"）をタブと同じ数・同じ順に置くと、選んだ番号の中身だけを出す
document.querySelectorAll(".dc-${id}").forEach((root) => {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  const select = (next) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === next));
      tab.tabIndex = i === next ? 0 : -1;
      if (panels.length === tabs.length) panels[i].hidden = i !== next;
    });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(i));
    tab.addEventListener("keydown", (e) => {
      const last = tabs.length - 1;
      const to = {
        ArrowRight: i === last ? 0 : i + 1,
        ArrowDown: i === last ? 0 : i + 1,
        ArrowLeft: i === 0 ? last : i - 1,
        ArrowUp: i === 0 ? last : i - 1,
        Home: 0,
        End: last,
      }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select(to);
      tabs[to].focus();
    });
  });
});`;
  return "";
}
