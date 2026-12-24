import { expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { realSize } from "../../src/lib/realsize";

const of = (id: string) => {
  const item = catalog().items.find((x) => x.id === id);
  if (!item) throw new Error(id);
  return realSize(item);
};

it("紙の見本の仕上がり寸法を読む。看板やのぼりには出さない", () => {
  expect(of("nc01")).toEqual({ w: 91, h: 55 });
  expect(of("nc13")).toEqual({ w: 55, h: 91 });
  expect(of("hk01")).toEqual({ w: 100, h: 148 });
  expect(of("hk10")).toEqual({ w: 235, h: 120 });
  expect(of("lf01")).toEqual({ w: 297, h: 210 });
  expect(of("fl01")).toEqual({ w: 210, h: 297 });
  for (const id of ["pp06", "pp07", "pp08", "bt01"]) expect(of(id), id).toBeUndefined();
});
