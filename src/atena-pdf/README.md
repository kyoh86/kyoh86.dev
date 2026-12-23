# 宛名PDF

[宛名PDFを開く](https://kyoh86.dev/atena-pdf/)

封筒に直接印刷するための宛名PDFをブラウザで作成します。入力した住所や氏名をサーバーに送信したり、ブラウザのストレージに保存したりしません。

| 封筒 | 使い方 | PDFの用紙サイズ |
| --- | --- | --- |
| 角形2号 | A4を折らずに入れる | 240 × 332 mm |
| 長形3号 | A4を三つ折りにして入れる | 120 × 235 mm |

## 印刷する

1. 封筒と文字の向きを選びます。宛先の入力を始めると、見本と切手のイラストが消えます。
2. 住所と氏名を入力します。組織宛ての場合は会社名・部署名を入力し、氏名を空欄にして敬称を「御中」にします。
3. 郵便番号枠が印刷済みなら「数字のみ」を選びます。必要に応じて差出人を入力すると、表面の左下に横書きで表示します。
4. PDFをダウンロードし、プリンターで上記の封筒サイズと「実際のサイズ（100%）」を指定します。フラップの長さは用紙サイズに含みません。

角形2号にはA4よりも大きい用紙に対応したプリンターが必要です。給紙方向と対応サイズを確認し、事前に試し刷りしてください。「印刷の詳細設定」で印字位置を上下左右に各5 mmまで調整できます。縦書きで住所と建物名を漢数字に変換する設定もここで変更できます。

[封筒の寸法](https://service.imura.co.jp/useful/knowlege/01.html)と[日本郵便の郵便番号枠仕様](https://www.post.japanpost.jp/service/search/zipcode/zipmanual/p05.html)を参照しています。市販封筒には枠の位置や大きさが異なるものもあります。

## 開発

サイトのルートで実行します。テストは Node.js 22.18 以降で実行できます。

```sh
npm ci
node --test tests/atena-pdf.test.ts
npm run build
```

[ページ](../pages/atena-pdf.astro) は Astro の静的ビルドで生成します。フォント、切手の見本、ライセンスは [public/atena-pdf](../../public/atena-pdf/) にあります。PDF作成用のAPIや外部フォント配信サービスは使いません。

プレビューのSVGとPDFは、同じミリメートル単位の配置と文字の輪郭を使います。印刷先の環境でフォントを置き換えられる心配はありません。PDF内の文字は選択・検索できません。源ノ明朝に収録されていない文字や、縮小しても収まらない長い入力があるときは、プレビュー下に警告を出して保存を止めます。

## フォントとライブラリ

同梱の [Source Han Serif JP Regular（源ノ明朝）](https://github.com/adobe-fonts/source-han-serif/blob/7889f11bf31170b5d092a083b357c8c8130f89e0/SubsetOTF/JP/SourceHanSerifJP-Regular.otf) はAdobe配布の日本語版をそのまま使用しています。[SIL Open Font License 1.1](../../public/atena-pdf/fonts/LICENSE.txt) が適用されます。

PDF関連ライブラリのライセンスは [licenses.md](../../public/atena-pdf/licenses.md) と [fontkitのライセンス](../../public/atena-pdf/fonts/fontkit-LICENSE.txt) にあります。
