import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// 持ち帰るコードを、何もないページにそのまま貼っても、カタログの見本と同じ形・同じ色になる。
// 見本（影の枠）と、公開データ（/data/番号.json）のコードを同じ幅で並べ、中の要素を1つずつ比べる
const DATA = "dist/data";
const CATS = "catalog/categories";
const base = readFileSync("public/item-base.css", "utf8")
  .replace("min-height: 132px;", "")
  .replace("padding: 16px;", "");

interface Pair {
  id: string;
  html: string;
  css: string;
  host: string;
  src: string;
}
const pairs: Pair[] = readdirSync(DATA)
  .filter((f) => f !== "index.json")
  .map((f) => JSON.parse(readFileSync(join(DATA, f), "utf8")))
  .filter((d) => d.css)
  .map((d) => {
    const dir = join(CATS, d.category.id);
    const cat = JSON.parse(readFileSync(join(dir, "category.json"), "utf8"));
    const item = join(dir, "items", d.id);
    const ratio = /aspect-ratio: ([^;]+);\n\}/.exec(d.css.split("> .dc-in")[0] ?? "")?.[1];
    const fill = cat.viewports || cat.renderMode === "sheet";
    return {
      id: d.id,
      html: d.html,
      css: d.css,
      host: `${fill ? "display:block;padding:0;" : ""}${cat.renderMode === "sheet" ? "height:100%;" : ""}|${cat.renderMode === "sheet" ? `aspect-ratio:${ratio}` : ""}`,
      src: `<style>${base}*,*::before,*::after{animation:none !important}</style><style>${readFileSync(join(item, "style.css"), "utf8")}</style>${readFileSync(join(item, "markup.html"), "utf8")}`,
    };
  });

const SIZE = 290;
for (const width of [1000, 360])
  for (let at = 0; at < pairs.length; at += SIZE)
    test(`持ち帰るコードは見本と同じに見える（幅 ${width}・${at + 1}件目から） @desktop`, async ({
      page,
    }) => {
      const bad: string[] = [];
      for (let i = at; i < Math.min(at + SIZE, pairs.length); i += 24) {
        const part = pairs.slice(i, Math.min(i + 24, at + SIZE));
        const body = part
          .map(({ id, html, css, host, src }) => {
            const [h, outer] = host.split("|");
            return `<div data-a="${id}" style="width:${width}px;container-type:inline-size;${outer}"><dc-item data-loop style="${h}"><template shadowrootmode="open">${src}</template></dc-item></div><div data-b="${id}" style="width:${width}px"><style>${css}</style>${html}</div>`;
          })
          .join("");
        await page.goto("about:blank");
        await page.setContent(
          `<!doctype html><html lang="ja"><style>body{margin:0;font-family:sans-serif}</style><body>${body}`,
        );
        await page.emulateMedia({ reducedMotion: "reduce" });
        bad.push(
          ...(await page.evaluate(
            (ids) => {
              const PROPS = [
                "color",
                "fontSize",
                "lineHeight",
                "backgroundColor",
                "fontWeight",
              ] as const;
              const out: string[] = [];
              for (const id of ids) {
                const host = document.querySelector(`[data-a="${id}"]`)?.firstElementChild;
                const root = document.querySelector(`.dc-${id}`);
                const inner = root?.querySelector(":scope > .dc-in") ?? root;
                if (!host?.shadowRoot || !inner) {
                  out.push(`${id}: 枠がない`);
                  continue;
                }
                const real = (l: NodeListOf<Element>) =>
                  [...l].filter((e) => e.tagName !== "STYLE");
                const a = real(host.shadowRoot.querySelectorAll("*"));
                const b = real(inner.querySelectorAll("*"));
                const ra = host.getBoundingClientRect();
                const rb = inner.getBoundingClientRect();
                if (a.length !== b.length || Math.abs(ra.height - rb.height) > 1) {
                  out.push(`${id}: 高さ ${ra.height} → ${rb.height}`);
                  continue;
                }
                const miss = a.findIndex((x, k) => {
                  const y = b[k] as Element;
                  const p = x.getBoundingClientRect();
                  const q = y.getBoundingClientRect();
                  if (p.width === 0 && q.width === 0) return false;
                  if (["WBR", "OPTION"].includes(x.tagName)) return false;
                  const off = Math.max(
                    Math.abs(p.left - ra.left - q.left + rb.left),
                    Math.abs(p.top - ra.top - q.top + rb.top),
                    Math.abs(p.width - q.width),
                    Math.abs(p.height - q.height),
                  );
                  const s = getComputedStyle(x);
                  const t = getComputedStyle(y);
                  return off > 1 || PROPS.some((n) => s[n] !== t[n]);
                });
                if (miss >= 0)
                  out.push(`${id}: ${a[miss]?.tagName}.${a[miss]?.getAttribute("class")}`);
              }
              return out;
            },
            part.map((p) => p.id),
          )),
        );
      }
      expect(bad).toEqual([]);
    });
