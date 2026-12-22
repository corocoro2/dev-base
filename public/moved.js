// 転送だけのページ用：今の場所へ移る。? と # の続きはそのまま渡す
const to = document.querySelector('link[rel="canonical"]')?.getAttribute("href");
if (to) location.replace(to + location.search + location.hash);
