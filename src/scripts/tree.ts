// 左の分類の一覧：ページを移っても、スクロールの位置をそのままにする（下の方の分類を選ぶたびに先頭へ戻らないように）。
// 保存が無いときや、今の分類が見えない位置にあるときは、今の分類を見える位置に出す
const KEY = "tree-scroll:v1";

export function setupTree(): void {
  // スマホの開閉式：開いたら今の分類が見える位置へ
  const mnav = document.querySelector<HTMLDetailsElement>("details.mnav");
  mnav?.addEventListener("toggle", () => {
    const box = mnav.querySelector<HTMLElement>("nav");
    const cur = box?.querySelector<HTMLElement>('section a[aria-current="page"]');
    if (!mnav.open || !box || !cur) return;
    // ページ全体は動かさず、一覧の中だけを動かす
    const b = box.getBoundingClientRect();
    const c = cur.getBoundingClientRect();
    box.scrollTop += c.top - b.top - (b.height - c.height) / 2;
  });
  // @made:tree
  const tree = document.querySelector<HTMLElement>("nav.tree");
  if (!tree) return;
  try {
    const saved = Number(sessionStorage.getItem(KEY));
    if (saved > 0) tree.scrollTop = saved;
  } catch {
    // 保存できない環境でも表示は続ける
  }
  const cur = tree.querySelector<HTMLElement>('a[aria-current="page"]');
  if (cur) {
    const t = tree.getBoundingClientRect();
    const c = cur.getBoundingClientRect();
    if (c.top < t.top || c.bottom > t.bottom)
      tree.scrollTop += c.top - t.top - (t.height - c.height) / 2;
  }
  const save = () => {
    try {
      sessionStorage.setItem(KEY, String(Math.round(tree.scrollTop)));
    } catch {
      // 同上
    }
  };
  addEventListener("pagehide", save);
  tree.addEventListener("click", save);
  // @made:end
}
