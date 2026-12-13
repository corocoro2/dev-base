// お気に入り・最近見た：星の状態、上部の件数、一覧の組み立て、詳細ページの記録
import { FAV_KEY, pushRecent, RECENT_KEY, readList, toggleIn, writeList } from "../lib/store";

interface Entry {
  id: string;
  no: string;
  cat: string;
  href: string;
  hex?: string;
}

const announce = (text: string) => {
  const el = document.getElementById("announce");
  if (el) el.textContent = text;
};

function syncStars(list: string[]): void {
  for (const b of document.querySelectorAll<HTMLElement>("[data-fav]"))
    b.setAttribute("aria-pressed", String(list.includes(b.dataset.fav ?? "")));
  for (const n of document.querySelectorAll<HTMLElement>("[data-fav-count]"))
    n.textContent = String(list.length);
}

function loadIndex(): Map<string, Entry> {
  const raw = document.getElementById("item-index")?.textContent;
  const list: Entry[] = raw ? JSON.parse(raw) : [];
  return new Map(list.map((e) => [e.id, e]));
}

function renderLists(): void {
  const wraps = document.querySelectorAll<HTMLElement>("[data-list]");
  if (wraps.length === 0) return;
  const index = loadIndex();
  for (const wrap of wraps) {
    const kind = wrap.dataset.list;
    const ids = readList(kind === "fav" ? FAV_KEY : RECENT_KEY);
    const ol = wrap.querySelector("ol");
    if (!ol) continue;
    ol.replaceChildren(
      ...ids.flatMap((id) => {
        const e = index.get(id);
        if (!e) return [];
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = e.href;
        const chip = document.createElement("span");
        chip.className = "chip";
        if (e.hex) chip.style.background = e.hex;
        const no = document.createElement("span");
        no.className = "num";
        no.textContent = e.no;
        const cat = document.createElement("span");
        cat.className = "cat";
        cat.textContent = e.cat;
        const txt = document.createElement("span");
        txt.className = "txt";
        txt.append(no, cat);
        a.append(chip, txt);
        li.append(a);
        if (kind === "fav") {
          const rm = document.createElement("button");
          rm.type = "button";
          rm.className = "rm";
          rm.dataset.unfav = id;
          rm.textContent = "外す";
          rm.setAttribute("aria-label", `${e.no} をお気に入りから外す`);
          li.append(rm);
        }
        return [li];
      }),
    );
  }
}

export function setupFavorites(): void {
  syncStars(readList(FAV_KEY));
  renderLists();

  // 詳細ページを開いたら「最近見た」に入れる
  const current = document.querySelector<HTMLElement>("[data-item-page]")?.dataset.itemPage;
  if (current) writeList(RECENT_KEY, pushRecent(readList(RECENT_KEY), current));

  document.addEventListener("click", (e) => {
    const t = e.target as Element | null;
    const star = t?.closest<HTMLElement>("[data-fav]");
    const rm = t?.closest<HTMLElement>("[data-unfav]");
    const id = star?.dataset.fav ?? rm?.dataset.unfav;
    if (!id) return;
    const [list, on] = toggleIn(readList(FAV_KEY), id);
    writeList(FAV_KEY, list);
    syncStars(list);
    if (star) {
      star.removeAttribute("data-anim");
      // 付け直すたびに反応を最初から見せる
      void star.offsetWidth;
      star.dataset.anim = on ? "on" : "off";
    }
    if (rm) renderLists();
    announce(on ? "お気に入りに入れました" : "お気に入りから外しました");
  });

  // 別のタブで変えたときも揃える
  addEventListener("storage", (e) => {
    if (e.key === FAV_KEY) {
      syncStars(readList(FAV_KEY));
      renderLists();
    }
  });
}
