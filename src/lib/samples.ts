// M0 用の手書き見本（M1 で catalog/ のデータに置き換える）
export interface Sample {
  id: string;
  label: string;
  css: string;
  html: string;
  loop: boolean;
}

const stage = ":host{height:96px;display:grid;place-items:center}";

export const samples: Sample[] = [
  {
    id: "spin",
    label: "回転するローディング",
    loop: true,
    css: `${stage}.s{width:32px;height:32px;border:4px solid #1f3a5f;border-right-color:transparent;border-radius:50%;animation:r .9s linear infinite}@keyframes r{to{transform:rotate(360deg)}}`,
    html: '<div class="s"></div>',
  },
  {
    id: "dots",
    label: "点が順に伸縮するローディング",
    loop: true,
    css: `${stage}.d{display:flex;gap:6px}.d i{width:10px;height:10px;border-radius:50%;background:#8c6f5a;animation:p 1.2s ease-in-out infinite}.d i:nth-child(2){animation-delay:.16s}.d i:nth-child(3){animation-delay:.32s}@keyframes p{0%,80%,100%{transform:scale(.4);opacity:.4}40%{transform:scale(1);opacity:1}}`,
    html: '<div class="d"><i></i><i></i><i></i></div>',
  },
  {
    id: "bars",
    label: "棒が波のように伸縮するローディング",
    loop: true,
    css: `${stage}.b{display:flex;gap:4px;align-items:center;height:32px}.b i{width:5px;height:100%;border-radius:3px;background:#3d5afe;animation:w 1s ease-in-out infinite}.b i:nth-child(2){animation-delay:.1s}.b i:nth-child(3){animation-delay:.2s}.b i:nth-child(4){animation-delay:.3s}@keyframes w{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}`,
    html: '<div class="b"><i></i><i></i><i></i><i></i></div>',
  },
  {
    id: "rise",
    label: "下から現れる出現",
    loop: false,
    css: `${stage}.c{width:56px;height:40px;border-radius:8px;background:#a7c4b2;animation:u .6s cubic-bezier(.2,0,0,1) both}@keyframes u{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}`,
    html: '<div class="c"></div>',
  },
];
