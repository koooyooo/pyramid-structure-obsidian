# Pyramid Structure デモ

マウスをかざすと右上に PNG コピーボタンが出ます。

```pyramid
direction: right
root:
  issue: 新規事業Aへの投資を今期実行すべきか
  message: 今期中に実行すべき。先行投資の回収見込みが立ち、参入の窓が閉じつつある
  children:
    - issue: 市場は魅力的か
      message: 年率15%で伸びており、2028年に500億円規模に達する
      children:
        - message: 調査会社Xのレポート（2025）
        - message: 主要顧客10社ヒアリングで8社が導入意向
    - issue: 勝てるのか
      message: 既存顧客基盤とデータ資産で優位に立てる
      children:
        - message: 既存顧客1,200社
        - message: 解約率 2%/年
        - message: 競合B社は中堅市場に未参入
    - issue: 回収できるのか
      message: 3年で回収できる見込み
      children:
        - message: 初期投資 4億円
        - message: 粗利率 70%（SaaS 型）
          hidden: true
    - issue: 規制リスクは許容できるか
    - issue: 海外展開は可能か
      message: 2年目以降に検討
      hidden: true
```

## direction: down

上から下へ展開するピラミッド形式です。ノートの幅に収まらない図は横スクロールでき、最初は結論（root）が中央に来るように表示されます。

```pyramid
direction: down
root:
  issue: 新規事業Aへの投資を今期実行すべきか
  message: 今期中に実行すべき
  children:
    - issue: 市場は魅力的か
      message: 年率15%で伸びている
      children:
        - message: 調査会社Xのレポート（2025）
        - message: 主要顧客10社中8社が導入意向
    - issue: 勝てるのか
      message: 既存顧客基盤で優位に立てる
      children:
        - message: 既存顧客1,200社
        - message: 解約率 2%/年
        - message: 競合B社は中堅市場に未参入
    - issue: 回収できるのか
      message: 3年で回収できる見込み
      children:
        - message: 初期投資 4億円
```

## スキン

`skin:`（形）と `mode:`（配色）でブロックごとに見た目を選べます（省略時は設定の既定値）。

```pyramid
skin: slide
root:
  issue: 新規事業Aへの投資を今期実行すべきか
  message: 今期中に実行すべき
  children:
    - issue: 市場は魅力的か
      message: 年率15%で伸びている
    - issue: 勝てるのか
      message: 既存顧客基盤で優位に立てる
    - issue: 規制リスクは許容できるか
```

```pyramid
skin: minimal
mode: dark
root:
  issue: 新規事業Aへの投資を今期実行すべきか
  message: 今期中に実行すべき
  children:
    - issue: 市場は魅力的か
      message: 年率15%で伸びている
    - issue: 勝てるのか
      message: 既存顧客基盤で優位に立てる
    - issue: 規制リスクは許容できるか
```
