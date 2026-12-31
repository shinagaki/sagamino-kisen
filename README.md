# 相模野基線

明治15年（1882年）に相模野で測られた5.2kmの線が、三角形を重ねて76kmまで育ち、全国の三角網へ広がるまでを、明治の地図・当時の史料・現地の写真でたどる作品です。14の場面があり、見る人が自分で「次へ」を押して進みます。

## 動かす

```bash
npm install
npm run dev
```

確かめるとき：

```bash
npm test          # 計算・進行表・再生のテスト
npm run lint
npm run build     # 型の確認と、dist/ への書き出し
```

## 公開する

置き場所は https://creco.net/sagamino-kisen/ です。

```bash
npm run deploy -- --dry-run   # 検査とビルドをして、変わるファイルを出す（何も送らない）
npm run deploy                # 送って、本番を確かめる
npm run deploy -- --rollback  # すぐ前の版に戻す
```

読み込み先を増やしたら、`public/.htaccess` のContent-Security-Policyにも足します。共有用の画像 `public/og.jpg` は、`third` の場面の終わりの画面（1200×630）に題名を重ねたものです。

## 仕組み

時刻（秒）から地図の状態が1つに決まります。各場面は時刻の区間で、終わりまで動いたら止まります。

| ファイル | 役目 |
| --- | --- |
| `src/timeline.ts` | 場面の並びと、線・点・竿・カメラの動き。**地図の見せ方を変えるときはここ** |
| `src/story.ts` | 場面ごとの解説の文と、出す資料の順番。**文を変えるときはここ** |
| `src/pictures.ts` | 写真と史料の画像、その説明と出典 |
| `src/figures.ts` | 動かせる三角形、竿の先の図、表、計算 |
| `src/guide.ts` | 解説のパネルと、画像を大きく見せる画面 |
| `src/overlay.ts` | 地図に重ねる線・点・竿・数字を描く |
| `src/map.ts` / `src/terrain.ts` | 夜の地形、明治の地図、いまの地図 |
| `src/player.ts` | 再生位置と、描画のループ |
| `src/camera.ts` / `src/geo.ts` / `src/solve.ts` | カメラ、距離と方位、正弦定理の計算 |
| `src/network.ts` | 全国の三角網を、測った年の順に並べる |
| `src/main.ts` | 画面と操作をつなぐ |

URLの末尾に `#rod` のように場面の名前を付けると、その場面から始まります。

## 出典

- 基線の長さ、道具、標石：『測地学委員会報告』[第1巻](https://dl.ndl.go.jp/pid/975686)（1902年の測量の報告）・[第2巻](https://dl.ndl.go.jp/pid/975687)（1910年の測量の報告）、ともに1916年
- 作業の日付、人数、1883年の計画：[『陸地測量部沿革誌』](https://dl.ndl.go.jp/pid/965769)32〜45ページ、1922年
- 三角網ごとの測量年度：[『陸地測量部沿革誌』附図](https://dl.ndl.go.jp/pid/965770)の「一等三角測量一覧図」、1922年
- 各地の基線：[上西勝也「日本の測量史」](https://uenishi.on.coocan.jp/j683kisen.html)
- 原点と三角測量の年代：[国土地理院「位置を求める歴史」](https://www.gsi.go.jp/sokuchikijun/sankaku-history.html)
- 関東大震災での変化：相模原市教育委員会の説明板（北端点）
- 三角点の座標：国土地理院「基準点成果等閲覧サービス」（2025年6月に取得）
- 明治の地図：迅速測図。農研機構 農研機構農業環境研究部門 [歴史的農業環境閲覧システム](https://habs.rad.naro.go.jp/)（CC BY 4.0）を加工。共用のサーバーなので、読み込む細かさを抑えています
- 地形といまの地図：[地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)（標高タイル・淡色地図）を加工
- 全国の三角網：tri-japanプロジェクトで独自に作成したもので、国土地理院の「一等三角網図」ではありません。同じデータを使った[一等三角点網図](https://creco.net/misc/triangulation-map/)は三角点が置かれた年月の順、この作品は網を測った年度の順に広がります

14.4km・36.9km・76.1kmと角度は、いまの座標から計算した値で、当時の観測値ではありません。

史料の画像は、国立国会図書館の画像配信から直接読み込んでいます。リポジトリには入れていません。

`public/photos/` の現地写真は作者が撮影したものです。© [creco.net](https://creco.net/)

## 作り直すとき

```bash
# 全国の三角網（元データは tri-japan プロジェクト）
node scripts/build-network.mjs <triangulation-edges.json> <triangulation_points_light.geojson>
# 現地の写真を縮小し、透かしを入れる（Pillow が必要。撮影場所などのEXIFは残さない）
python scripts/build-photos.py <デジカメ写真のフォルダー>
```

## 前の版

2025年に作ったReact版は、gitのタグ `archive/2025-react` に残しています。
