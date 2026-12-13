<img src="./logo.jpg" alt="Pyramid Structure">

# Pyramid Structure

[English](README.md) | 日本語

Obsidian の ```` ```pyramid ```` コードブロックに YAML を書くと、ミントのピラミッドストラクチャー（論理ツリー）を SVG で描画するプラグインです。

## 例

意思決定をピラミッドで表した例です。左に結論、中央にその結論が答える問い、右に根拠を置いています。下線付きの文字は Obsidian のリンク（`[[ノート]]`）で、Obsidian の中ではクリックで出典のノートを開けます。点線の枠は、まだ答えの出ていない問いです。

![セルフサーブプラン投入の判断を表したピラミッドストラクチャー](images/showcase_ja.svg)

上の図は [examples/showcase_ja.yaml](examples/showcase_ja.yaml) から描画しています。

## 記法

言語名を `pyramid` にしたコードブロックを書きます。**バッククオート**（`` ` ``、JIS キーボードでは Shift + @）を 3 つ並べて `pyramid` と続けて始め、バッククオート 3 つで閉じます。

````markdown
```pyramid
root:
  message: こんにちは、ピラミッド
```
````

囲みはシングルクオート（`'''`）ではなくバッククオートです。言語名も `pyramid` にしてください（```` ```yaml ```` のブロックは描画されません）。コマンドパレット（**Pyramid Structure: テンプレートを挿入**）やエディタの右クリックメニュー（**ピラミッドのテンプレートを挿入**）から、カーソル位置にひな形のブロックを挿入することもできます。ブロックの中身は YAML で、次のように書きます。

```yaml
direction: right            # 省略可。向き：down（上→下のピラミッド、既定） / right（左→右のロジックツリー）
skin: note                  # 省略可。形：note / slide / minimal / sketch / pen / branch / print（省略時は設定の既定スキン）
mode: auto                  # 省略可。配色：auto / light / dark（省略時は設定の既定モード）
corner: auto                # 省略可。角の形：auto / round / square（省略時は設定の既定値）
highlightRoot: true         # 省略可。ルート（結論）をアクセント色の太い枠で強調するか：true / false（省略時は設定の値）
root:
  issue: この投資を実行すべきか   # このノードの message が答えている問い
  message: 今実行すべき
  children:
    - issue: 市場は魅力的か
      message: 年率15%で伸びている
      children:
        - message: 調査会社Xのレポート（2025）
    - issue: 規制リスクは許容できるか   # issue のみ = 未回答の論点（点線枠）
    - message: 海外展開
      hidden: true                     # 子孫ごと非表示。親に「+1 hidden」を表示
```

改行を含む文は `|` で書けます。本文はキーより深く、スペースで字下げしてください（タブは YAML では使えません）。

```yaml
  children:
    - message: |
        一行目          # message の「m」より右から書く
        　字下げした行   # 行頭の全角スペースはそのまま残る
```

## 向き（direction）

`direction:` で、ルート（結論）からツリーをどちらへ伸ばすかを選びます。

| 向き | 配置 | 向いている場面 |
|---|---|---|
| `down` | ルートを上に置き、子を下へ、兄弟を横に並べる（既定） | 典型的なピラミッドの形。結論と 3〜4 個の主要な論点のように、深さはあっても横に広がりすぎない図 |
| `right` | ルートを左に置き、子を右へ、兄弟を縦に並べる | 葉が多い、または文章が長いロジックツリー・イシューツリー。幅の狭いノートでも読みやすい |

どちらの向きでも、同じ深さのノードは同じ大きさにそろえます。`down` では兄弟がノードの幅を分け合うため、文章を狭い幅で折り返します。
ノートの幅を超える図は横にスクロールでき、最初はルートが見える位置で表示します。`down` で横に広がりすぎるときは、`right` に切り替えると読みやすくなります（上の[例](#例)もこの理由で `right` にしています）。

## スキンとモード

ブロックに `skin:`（形）と `mode:`（配色）、`corner:`（角の形）を書くと切り替えられます。省略したときは設定画面の既定値を使います。

| スキン | 見た目 | 向いている場面 |
|---|---|---|
| `note` | 角丸のカード（既定） | ノートで読む |
| `slide` | 紺の角型カード | スライドに貼る |
| `minimal` | 枠線なしで、薄い塗りと線だけ。未回答の論点は塗らずに点線 | 軽く見せる |
| `sketch` | 手書き風の線（ゆるくたわませて 2 度なぞる） | 検討中の下書き |
| `pen` | フリーハンドのペンで描いたような波打つ線（PlantUML の手書きモード風）。線は sketch より濃いめ | 検討中の下書き（ペン書きの雰囲気） |
| `branch` | ルート直下の枝ごとに色分けし、子孫も同じ色 | 大きな図で、どの根拠がどの主張に属するかを追う |
| `print` | 白黒だけ。ルートは太線、未回答の論点は点線 | 白黒印刷・PDF 配布 |

`sketch` と `pen` は、手書き風の日本語フォント（Klee / Klee One / Yomogi）が入っていれば使います。

| モード | 配色 |
|---|---|
| `auto` | Obsidian の配色（ライト／ダーク・アクセントカラー）に追従（既定）。`slide` と `print` は明暗に合わせて自前の配色（紺／白黒）を使う |
| `light` | どの環境でも同じ、固定の明るい配色 |
| `dark` | どの環境でも同じ、固定の暗い配色 |

角の形は `corner:` で、スキンとは別に変えられます（例: 角ばった note、丸い slide）。

| 角の形 | 見た目 |
|---|---|
| `auto` | スキン本来の角（既定）。note / branch は丸、slide / print は角 |
| `round` | 丸い角 |
| `square` | 角ばった角 |

`minimal`（枠なし）と `sketch` / `pen`（手書きの線）には効きません。

## 機能

- `pyramid` コードブロックの描画（`issue` / `message` / `children` / `hidden`）
- コマンドパレット（**Pyramid Structure: テンプレートを挿入**）またはエディタの右クリックメニュー（**ピラミッドのテンプレートを挿入**）で、カーソル位置にひな形の `pyramid` ブロックを挿入
- 上→下（`down`、既定）／左→右（`right`）のツリー自動レイアウト（深さごとにサイズをそろえる、日本語の折り返し・簡易禁則）
- ノート幅を超える図は横スクロール（はみ出している側の端をフェード表示、初回は結論ノードが見える位置に合わせる）
- 書きかけで不正な YAML のときは、直前に描画できた図を薄く表示し、エラー行を示す（タブでの字下げや `|` の本文の字下げ不足は、直し方を表示）
- `issue` / `message` 内の Obsidian 内部リンク（`[[ノート]]` / `[[ノート|別名]]` / `[[ノート#見出し]]`）をリンクとして表示
  - クリックで開く（Ctrl/Cmd+クリック・中クリックで新しいタブ）、Ctrl/Cmd+ホバーでページプレビュー（設定 → ページプレビュー →「Pyramid Structure」で切り替え可）
  - 存在しないノートへのリンクは薄く表示。PNG ではアクセント色＋下線の文字として残る
  - 値の先頭が `[[` でも引用符は不要（`message: [[ノート]] によれば…` と書ける）
- スキン（形）とモード（配色）、角の形を別々に選択（`skin:` / `mode:` / `corner:`、または設定画面の既定値。一覧は「[スキンとモード](#スキンとモード)」）
- ルート（結論）の強調をオン／オフ（`highlightRoot:`、または設定画面の「ルートを強調」）。オフにするとルートもほかのノードと同じ枠で描く
- PNG コピー時だけ別のスキン・モードを使う設定（例: ダークモードで作業していても、コピーは light にして白背景で書き出す）
- ブロック右上のボタンで PNG をクリップボードへコピー（`+N hidden` バッジは出力しない）
- ライブプレビューでは、図をクリック（または右上の `</>` ボタン）すると YAML が表示されて編集できる。スマホ・タブレットではボタンを常に表示
- 設定画面・通知・エラー表示は英語。Obsidian の言語が日本語のときは日本語で表示

## 通信とプライバシー

このプラグインはすべて手元で動作します。ネットワーク通信は一切行わず、利用状況の送信もしません。

## インストール

### コミュニティプラグインから（おすすめ）

1. Obsidian の **設定 → コミュニティプラグイン** を開き、**制限モード** がオンならオフにします。
2. **閲覧** から **Pyramid Structure** を検索し、**インストール** して **有効化** します。

デスクトップでもスマホ・タブレットでも使えます。

### BRAT を使う（プレリリースを試す場合）

プレリリース（`x.y.z-beta.N`）を試したいときは、[BRAT](https://github.com/TfTHacker/obsidian42-brat)（Beta Reviewers Auto-update Tester）で導入できます。

1. Obsidian の **設定 → コミュニティプラグイン → 閲覧** から **BRAT**（作者 TfTHacker）を検索し、**インストール** して **有効化** します。
2. **設定 → BRAT** を開き、**Add Beta plugin** を選びます。
3. リポジトリに `koooyooo/pyramid-structure-obsidian` を入力し、試したいプレリリース版を選んで、**Enable after installing the plugin** をオンにします。
4. **Add Plugin** を選びます。

更新：**設定 → BRAT** で Obsidian の起動時に更新を確認するよう設定できます。コマンドパレットから **BRAT: Check for updates to all beta plugins and UPDATE** を実行しても更新できます。

### GitHub Releases から

1. [最新のリリース](https://github.com/koooyooo/pyramid-structure-obsidian/releases/latest) から `pyramid-structure.zip` をダウンロードして展開します。中身は `main.js`・`manifest.json`・`styles.css` です。
2. この 3 ファイルを `<vault>/.obsidian/plugins/pyramid-structure/` に置きます（フォルダがなければ作成します。`.obsidian` は隠しフォルダなので、隠しファイルを表示してから操作してください）。
3. Obsidian を再読み込みし、設定 → コミュニティプラグインで「Pyramid Structure」を有効にします。

更新するときは、新しいリリースの 3 ファイルで置き換えてください。設定（`data.json`）はそのまま残ります。

## フィードバック

不具合の報告や機能のご要望は [GitHub Issues](https://github.com/koooyooo/pyramid-structure-obsidian/issues) へお寄せください。「スライド形式で書き出したい」「論理構造をチェックしたい」といった、普段の使い方に合わせたご提案も歓迎します。

## 開発

```sh
npm install
npm test          # コアのユニットテスト
npm run build     # main.js を生成
npm run dev       # 監視ビルド
npm run sample    # examples/sample.yaml を out/sample.svg に描画（Obsidian なしで確認）
```

### Obsidian への組み込み

`VAULT` に Vault のパスを指定して実行し、Obsidian を再読み込みして、設定 → コミュニティプラグインで有効化します。

```sh
make install   VAULT="/path/to/vault"   # ビルドして main.js / manifest.json / styles.css をコピー
make link      VAULT="/path/to/vault"   # リポジトリをシンボリックリンク（npm run dev と併用する開発向け）
make uninstall VAULT="/path/to/vault"   # 削除
```

パスに空白を含む場合（iCloud の Vault など）も、引用符で囲めばそのまま使えます。先頭の `~` はホームディレクトリに展開されるので、`VAULT="~/Documents/MyVault"` のように書けます。

`examples/demo.md` を Vault にコピーすると動作を確認できます。

## 構成

```
src/core/       UI 非依存のコア（Obsidian に依存しない）
  parse.ts      YAML → ツリー＋診断（行番号つき）
  wrap.ts       テキスト折り返し（禁則・孤立文字の回避）
  layout.ts     ツリーレイアウト
  render.ts     SVG 文字列の生成（色は実値で埋め込み、そのまま書き出せる）
src/obsidian/   Obsidian 固有部分（コードブロック処理・テーマ取得・PNG コピー）
```

## ライセンス

[PolyForm Shield 1.0.0](LICENSE) — Copyright 2026 koooyooo.

個人利用・業務利用・社内利用を含め、**あらゆる目的で利用・改変・共有が可能**です。ただし、本プラグインまたは作者が本プラグインを用いて提供する製品と **競合する製品・サービスを提供すること**（例：本プラグインのコピーを販売することや、有料のホスティングサービスとして提供すること）は禁止されています。正確な条項は [LICENSE](LICENSE) を参照してください。
