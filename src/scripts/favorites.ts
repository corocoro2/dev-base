// お気に入り・最近見た：星の状態、上部の件数、一覧の組み立て、詳細ページの記録

import { DEFAULT_PICK, decodeShare, encodeShare, mergeFavorites, type Shared } from "../lib/share";
import {
  FAV_KEY,
  pushRecent,
  RECENT_KEY,
  readList,
  readPicks,
  toggleIn,
  writeList,
  writePicks,
} from "../lib/store";
import { currentDress } from "./dress";
import { hooks } from "./hooks";

interface Entry {
  id: string;
  no: string;
  name: string;
  cat: string;
  href: string;
  bg?: string;
}

const announce = (text: string) => {
  const el = document.getElementById("announce");
  if (el) el.textContent = text;
};

/** 星の状態と件数を、この端末のお気に入りに合わせる */
export function syncStars(list: string[] = readList(FAV_KEY)): void {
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
  // 組み立てに使えるものがあれば、入れて開くリンクを出す（あとから付けたものを先に使う）
  const buttons = document.querySelectorAll<HTMLAnchorElement>("[data-fav-build]");
  if (buttons.length) {
    const chosen = readList(FAV_KEY)
      .flatMap((id) => {
        const cat = index.get(id)?.href.split("/").at(-3);
        return cat ? [{ id, cat }] : [];
      })
      .reverse();
    void import("../lib/pickup").then(({ buildLinks }) => {
      const links = buildLinks(chosen);
      for (const a of buttons) {
        const to = links[a.dataset.favBuild as "web" | "paper" | "try"];
        a.hidden = !to;
        a.href = `${a.parentElement?.dataset.base ?? ""}${to}`;
      }
    });
  }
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
        if (e.bg) chip.style.background = e.bg;
        const no = document.createElement("span");
        no.className = "num";
        no.textContent = e.no;
        const name = document.createElement("b");
        name.textContent = e.name;
        const cat = document.createElement("span");
        cat.className = "cat";
        cat.textContent = e.cat;
        const txt = document.createElement("span");
        txt.className = "txt";
        txt.append(name, no, cat);
        a.append(chip, txt);
        li.append(a);
        if (kind === "fav") {
          const rm = document.createElement("button");
          rm.type = "button";
          rm.className = "rm";
          rm.dataset.unfav = id;
          rm.textContent = "外す";
          rm.setAttribute("aria-label", `${e.no} ${e.name} をお気に入りから外す`);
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
  // まだ1つも無い人には、付けはじめる見本を出す（付けている途中で消えないよう、開いたときだけ決める）
  const start = document.querySelector<HTMLElement>("[data-fav-start]");
  if (start) start.hidden = readList(FAV_KEY).length > 0;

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
      if (on) hooks.fly(star);
    }
    renderLists();
    announce(on ? "お気に入りに入れました" : "お気に入りから外しました");
  });

  setupShare();

  // 別のタブで変えたときも揃える
  addEventListener("storage", (e) => {
    if (e.key === FAV_KEY) {
      syncStars(readList(FAV_KEY));
      renderLists();
    }
  });
}

/** 受け渡し用の URL：コピーと、開いたときの読み込み（要件 §8.1） */
function setupShare(): void {
  document.addEventListener("click", async (e) => {
    const copy = (e.target as Element | null)?.closest<HTMLElement>("[data-share-copy]");
    if (!copy) return;
    const hash = encodeShare(
      { favorites: readList(FAV_KEY), picks: readPicks(), dress: currentDress() },
      DEFAULT_PICK,
    );
    const url = new URL(copy.dataset.shareCopy ?? "", location.href);
    url.hash = hash;
    const out = document.querySelector<HTMLInputElement>("[data-share-url]");
    if (out) {
      out.value = url.href;
      out.closest<HTMLElement>("[data-share-out]")?.removeAttribute("hidden");
    }
    try {
      await navigator.clipboard.writeText(url.href);
      announce("共有用のURLをコピーしました");
      copy.dataset.done = "";
      setTimeout(() => delete copy.dataset.done, 1600);
    } catch {
      // コピーできない環境では、表示した URL を選んでおく
      out?.select();
      announce("共有用のURLを表示しました。選んでコピーしてください");
    }
  });

  const box = document.querySelector<HTMLElement>("[data-share-import]");
  const shared = decodeShare(location.hash, DEFAULT_PICK);
  if (!box || !shared) return;
  if (shared.favorites.length === 0 && Object.keys(shared.picks).length === 0) return;
  const index = loadIndex();
  const known = shared.favorites.filter((id) => index.has(id));
  const incoming: Shared = { favorites: known, picks: shared.picks };
  const summary = box.querySelector("[data-share-summary]");
  if (summary) {
    const skipped = shared.favorites.length - known.length;
    const picks = Object.keys(shared.picks).length;
    summary.textContent = `見本 ${known.length}件${skipped ? `（このカタログに無い ${skipped}件は読み込みません）` : ""}${picks ? `、プレビューの割り当て ${picks}枠` : ""}`;
  }
  const list = box.querySelector("ol");
  list?.replaceChildren(
    ...known.map((id) => {
      const li = document.createElement("li");
      const e = index.get(id);
      li.textContent = e ? `${e.name} ${e.no}` : id;
      return li;
    }),
  );
  box.hidden = false;
  box.addEventListener("click", (e) => {
    const act = (e.target as Element | null)?.closest<HTMLElement>("[data-share-act]")?.dataset
      .shareAct;
    if (!act) return;
    if (act !== "close") {
      const favs =
        act === "replace"
          ? incoming.favorites
          : mergeFavorites(readList(FAV_KEY), incoming.favorites);
      writeList(FAV_KEY, favs);
      writePicks(act === "replace" ? incoming.picks : { ...readPicks(), ...incoming.picks });
      syncStars(favs);
      renderLists();
      announce(act === "replace" ? "共有された内容に置き換えました" : "今のお気に入りに足しました");
    }
    box.hidden = true;
    // 読み込んだあとは URL からハッシュを外す（再読み込みで二重に出ないように）
    history.replaceState(null, "", location.pathname + location.search);
    document.querySelector<HTMLElement>("h1")?.focus();
  });
}
