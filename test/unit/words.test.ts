import { describe, expect, it } from "vitest";
import { catalog, itemsOf } from "../../src/lib/catalog";
import { matches } from "../../src/lib/search";
import { searchNamesOf, searchTextOf } from "../../src/lib/search-index";
import { scoreOf, withoutTail } from "../../src/lib/search-rank";

// 言葉の試験表：制作者・依頼主がふだん使う言葉で、目当ての見本に着けること。
// 「言葉 = 見本」は、その見本が名前の合い方で上から12件以内に入っていること。見本を書かない言葉は1件以上あればよい
const WORDS = `
ハンバーガーメニュー = mn02
ハンバーガー = mn02
hamburger = mn02
パララックス = sc03
parallax = sc03
カルーセル = sc08
carousel = sc08
スライダー = in09
ドロワー = mo06
キャッチコピー = hr03
トグルスイッチ = chc09
トグル
プログレスバー = ld09
パンくずリスト = bc01
グローバルナビ = hd01
サムネイル = cd01
無限スクロール = pg04
円グラフ = nu07
棒グラフ = nu03
折れ線グラフ = nu09
明朝体
ゴシック体
丸ゴシック
手書き
バナー
和柄 = pt17
市松模様 = pt04
青海波 = pt17
モーダルウィンドウ = mo01
CTAボタン
検索窓 = in04
ハッシュタグ = tg01
アバター = tm01
マソンリー = gl02
masonry = gl02
ベントグリッド = fe06
bento = fe06
コマンドパレット = mo13
ビフォーアフター = gl10
オンボーディング = mo10
レスポンシブ = lo04
固定ヘッダー = sc04
追従ヘッダー = sc04
sticky = sc04
ライトボックス = mo15
トンボ
塗り足し
請求書 = tb05
見積書 = ib08
クーポン券 = cd14
クーポン = tk06
ジャンプ率
袋文字 = hg06
吹出し
ふきだし
パンフレット = ps05
三つ折り = ps05
観音開き = ps09
Z折り = ps10
アップロード = em04
ドラッグ&ドロップ = em04
タイプライター = tx06
details = ac01
アコーディオン
FAQ
よくある質問
ツールチップ
ポップオーバー = tt07
スナックバー
トースト
フローティングボタン = bt14
FAB = bt14
セグメントコントロール = bt13
スプリットボタン = bt09
アイコンボタン = bt07
チェックボックス = chc01
ラジオボタン = chc01
セレクトボックス = chc02
プルダウン = chc02
デートピッカー = cl07
日付選択 = cl07
オートコンプリート = in04
ワンタイムパスワード = in10
認証コード = in10
バリデーション = in02
必須 = in12
テキストエリア = in03
数量 = in11
星評価 = tg12
レビュー
口コミ
スケルトン
スピナー = ld01
シマー = ld12
404 = er01
500 = er04
メンテナンス = er05
オフライン = er03
カンバン = ad04
ダッシュボード = ad01
シフト表 = ad12
在庫管理 = ad09
ガントチャート = tl14
ロードマップ = tl06
年表 = tl01
組織図 = tm08
会社概要 = tb06
比較表 = tb04
時刻表 = tb15
ヒートマップ = tb18
ランキング = tb11
メガメニュー = mn11
ボトムナビ = mn06
ボトムシート = mo08
コンテキストメニュー = mn03
ドロップダウン
サイドバー
タブ
縦タブ = tab05
ページネーション
もっと見る = pg04
目次 = sb06
フェードイン = ap01
スライドイン = ap02
ズーム
リップル = ck02
シェイク = at01
パルス = at04
バウンス
マーキー = gl04
スタッガー = ap13
クロスフェード = tr01
フリップ = tr08
カウントアップ = tx11
マーカー
蛍光ペン = at13
グラデーション文字 = tx10
ポラロイド = pc07
デュオトーン = pc15
モノクロ = pc03
斜め切り = pc05
波線 = dv02
リボン = dv20
切り取り線 = dv05
黒板 = fr06
額縁 = fr13
集中線 = fr12
ロゼット = fr09
水玉 = pt01
ストライプ = pt02
チェック
北欧 = pt25
花柄 = pt28
QRコード = ib12
地図 = acs01
営業時間 = acs05
駐車場 = acs14
電話 = ib02
縦書き
新聞 = nw11
雑誌
ポスター
チラシ
はがき = ps06
封筒 = ps11
名刺
ショップカード
スタンプカード = nc07
診察券 = nc10
チケット
整理券 = tk07
招待状 = tk17
ログイン
パスキー = lgn15
会員登録
お問い合わせ = fm01
アンケート = fm07
予約 
料金
サブスク = pr01
パン屋 = mc05
ベーカリー = fl03
パン = mc05
カフェ = mc02
ラーメン = mc04
寿司 = mc14
美容室 = mc07
歯科
医院
旅館 = tp06
不動産 = dt07
工務店 = tp03
求人 = fl06
セール = fl02
コンサート = fl04
美術館 = fl10
教室
保育園 = tp13
お正月 = so24
クリスマス
桜
紙吹雪 = pt27
レシピ = cd15
音楽
カート
お気に入り
通知バッジ = tg04
チップ = tg03
ステータス = tg02
ダークモード
配色
グラデーション
影
角丸
余白
行間
`;

const c = catalog();
const rows = c.categories.flatMap((cat) =>
  itemsOf(c, cat.id).map((item) => ({
    id: item.id,
    text: searchTextOf(c, item, cat),
    names: searchNamesOf(item),
  })),
);
const find = (word: string) => {
  const hit = (w: string) => rows.filter((r) => matches(r.text, w));
  const first = hit(word);
  const used = first.length > 0 ? word : withoutTail(word);
  return (first.length > 0 ? first : hit(used)).sort(
    (a, b) => scoreOf(b.names, used) - scoreOf(a.names, used),
  );
};

describe("言葉の試験表", () => {
  const list = WORDS.trim()
    .split("\n")
    .map((l) => l.split("=").map((s) => s.trim()));
  it.each(list)("「%s」で着ける", (word = "", id) => {
    const got = find(word);
    expect(got.length, `「${word}」は0件`).toBeGreaterThan(0);
    if (id) expect(got.slice(0, 12).map((r) => r.id)).toContain(id);
  });
  it("無い言葉は0件のまま（何でも当たる探し方になっていない）", () => {
    expect(find("冷蔵庫の型番")).toEqual([]);
  });
});
