// 演出（fx.ts）を差し込む口。読み込まれるまで、または使えない環境では、そのまま変えるだけ
export const hooks: {
  reveal: (from: Element, change: () => void) => void;
  shuffle: (cards: HTMLElement[], change: () => void) => void;
  fly: (star: HTMLElement) => void;
} = {
  reveal: (_, change) => change(),
  shuffle: (_, change) => change(),
  fly: () => {},
};
