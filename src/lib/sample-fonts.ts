// 見本が使っている配布書体。持ち帰った先でも同じ形で出すには、書体の読み込みが別に要ることを知らせる
import list from "./sample-fonts.json";

export interface SampleFont {
  family: string;
  /** @fontsource の名前 */
  package: string;
}
export const fontsIn = (css: string): SampleFont[] =>
  Object.entries(list)
    .filter(([family]) => css.includes(`"${family}"`))
    .map(([family, f]) => ({ family, package: f.package }));
