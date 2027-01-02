# masumel

[English](./README.md)

[![validate](https://github.com/kako-jun/masumel/actions/workflows/validate.yml/badge.svg)](https://github.com/kako-jun/masumel/actions/workflows/validate.yml) [![Release](https://img.shields.io/github/v/release/kako-jun/masumel)](https://github.com/kako-jun/masumel/releases/latest) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<p>
  <a href="https://nostalgic.llll-ll.com"><img src="https://api.nostalgic.llll-ll.com/visit?action=increment&id=github-1566f043&format=image&theme=github" alt="Visitors" align="middle"></a>
  <a href="https://nostalgic.llll-ll.com/yokoso"><img src="https://api.nostalgic.llll-ll.com/yokoso?action=get&id=github-1566f043&format=image" alt="Welcome" align="middle"></a>
</p>

<p>
  <a href="https://idle-agent-hub.llll-ll.com/"><img src="https://idle-agent-hub.llll-ll.com/badge/navy.webp" width="160" alt="Spare tokens? (idle-agent-hub)"></a>
</p>

`masumel/1` は、格子状に並んだパネルを押して操作する Web アプリの、画面とパネルの木を書く YAML の形式です。1 つのファイルに、1 つのアプリの、1 つの言語の画面の木を全部書きます。

名前の masumel（マスメル）は、日本語の「マス目」（masume）に、HTML や YAML のような言語の名前の終わりの「l」を足したものです。

## 使うアプリ

- [esuna](https://github.com/kako-jun/esuna): 目の見えない人の娯楽アプリ（1 画面 9 マス）。
- [libra](https://github.com/kako-jun/libra): 病床の意思伝達アプリ。1 つのスイッチと自動のスキャンで操作する（1 画面 8 マス）。

両アプリとも、メニューの画面（画面の木）をこの形式のパネル定義から描き、介助者メニューに共通の編集画面を置いています。パネル定義のファイルは、介助者メニューの編集画面で保存・読み込みができ、家族やほかの利用者に渡せます（仕様 11.2）。

## 使い方

`package.json` に、git の依存として足します。版はタグかコミットで指定します。

```json
{
  "dependencies": {
    "masumel": "github:kako-jun/masumel#v1.0.0"
  }
}
```

### JSON Schema

JSON Schema を JSON として import します。Vite などのバンドラーでは、次の 1 行だけで import でき、ほかの設定は要りません。

```js
import schema from 'masumel/schema/masumel-1.schema.json'
```

バンドラーを通さずに Node でそのまま import するときは、行の終わりに `with { type: 'json' }` を付けます。

```js
import schema from 'masumel/schema/masumel-1.schema.json' with { type: 'json' }
```

JSON Schema（draft 2020-12）は普通の JSON なので、どの言語でも、JSON Schema のライブラリでパネル定義を検査できます。YAML を読んでデータにしてから、JSON Schema で検査します。

### 検査と YAML の書き出し（`masumel`）

仕様 10 章の検査（JSON Schema の規則と、Schema で表せない木の規則）を、JSON Schema の検査器を使わずに書いた関数です。依存はありません。結果は文ではなく「どこで・何が」の形（`MasumelIssue`）で返すので、読める文にするのはアプリです（仕様 10.3）。

```js
import { parse } from 'yaml'
import { checkMasumel, serializeMasumel } from 'masumel'

const result = checkMasumel(parse(text), {
  app: 'libra', // または 'esuna'
  locales: ['ja', 'en'],
  standardBases: ['libra-standard/3'],
  isKnownIcon: (name) => myIcons.has(name),
})
if (result.doc) {
  // result.warnings を伝えてから使う。書き出すときは serializeMasumel(result.doc)
} else {
  // result.errors を、アプリの言葉で読める文にして伝える
}
```

編集の関数（`addPanel`・`movePanel`・`removePanel`・`resetScreen`・`standardAdditions` など）も、ここから読めます。

### 取り込む前の確認（`masumel`）

共有されたパネル定義を取り込む前の確認（仕様 11.2）に使う関数です。両アプリが同じものを使います。結果は数と画面の id・題名で返すので、文にするのはアプリです。

```js
import { baseRelation, compareMasumel, summarizeMasumel } from 'masumel'

const summary = summarizeMasumel(result.doc) // title・author・base・locale・screens(画面の数)・panels(パネルの数)・unusedScreens
const relation = baseRelation(result.doc.base, standardTree.base) // 'same'・'older'・'newer'・'other'
const changes = compareMasumel(currentTree, result.doc) // added・removed・changed(画面の一覧)・same
```

`base` が、アプリが知っている版のどれよりも新しいファイルは、検査（`checkMasumel`）が警告 `baseNewer` を返します（知らない版の警告 `baseUnknown` とは別）。

### 編集画面の部品（`masumel/editor`）

介助者メニューの編集画面（仕様 11.1）の、Solid の部品です。JSX のまま配るので、アプリは Vite と vite-plugin-solid でビルドします（`solid-js` はアプリが持つ）。見た目は `masumel/editor.css` で、色はアプリが `--mm-text`・`--mm-primary-bg` などの変数で合わせます。

```tsx
import { PanelEditor } from 'masumel/editor'
import 'masumel/editor.css'

<PanelEditor
  app="libra"
  uiLocale="ja"
  doc={savedOrStandard}
  standard={standardTree}
  check={checkForThisApp}
  describe={describeIssue}
  save={(doc) => saveOrReset(doc)} // null なら標準ツリーに戻す
  fixedLabels={(screen, isRoot) => (isRoot ? ['緊急', 'もう一度', 'はい', 'いいえ'] : ['戻る', '緊急'])}
  isLocked={(screenId, panel) => false}
  addableTypes={['phrase', 'screen']}
  urgent
/>
```

`file` を渡すと、マス目の下に「ファイルに保存」と「読み込む」が出ます（仕様 11.2）。アプリは、ファイル名（`name`）・選ばれたファイルの検査（`read`）・置き換え（`apply`）だけを渡します。`icon` を渡すと、パネルのマスに絵を出せます。

`builtin` を足せるアプリは、`addableTypes` に `builtin` を入れ、選べる機能を `builtins={[{ name: 'read-time', label: '今の時刻を読む' }]}` のように渡します（仕様 11.1 の「足せる種類」）。掲示板（`bbs`）を足せるアプリは、`addableTypes` に `bbs` を入れ、アプリが知っている板を `bbsBoards={[{ id: 'github-9731ab06', name: '雑談' }]}` のように渡します（仕様 11.1 の「掲示板の板」）。

### 掲示板を読む部品・書く部品（`masumel`）

掲示板（仕様 6.4・6.5）の投稿を読む関数と書く関数です。両アプリが同じものを使います。消す・直すは扱いません。通信の失敗（つながらない・時間切れ・板がまだ無い・形が違う・続けて書きすぎた）は、どれも例外にせず、結果の値で返します。

```js
import { readBbs, speakableBbsText, STANDARD_BBS_BOARDS } from 'masumel'

const result = await readBbs('github-9731ab06', { limit: 5, signal })
if (result.status === 'ok') {
  // result.posts は新しい順。読み上げるときは speakableBbsText(post.message, 'ja')
} else if (result.status === 'missing') {
  // 板がまだ作られていない。「まだ投稿がありません」などと出す
} else {
  // result.reason は offline・timeout・http・format・aborted。「いまは読めません」などと出す
}
```

`bbsBoardId(url)` は、板の鍵の URL から Nostalgic BBS の公開 ID を求めます（仕様 6.4）。`STANDARD_BBS_BOARDS` は、両アプリの標準ツリーに書く板です。

```js
import { postBbs } from 'masumel'

// 本人が「書き込む」を選んだときだけ呼ぶ。投稿者の名前は付けない(仕様 6.5)
const posted = await postBbs('github-9731ab06', text, { signal })
if (posted.status === 'ok') {
  // 書けた。投稿を読む画面を開き直す
} else {
  // posted.reason は empty・tooLong・missing・rateLimited(posted.waitSeconds つき)・rejected・offline・timeout・http・format・aborted。
  // 文は残して、もう一度選べるようにする。timeout は、届いたかどうか分からない
}
```

文字盤の文字の並び（`KANA_LETTER_ROWS`・`LATIN_LETTER_ROWS`・`letterRowsFor`）と、最後の字を濁点・半濁点・小さい字に変える `applyLetterVariant` も、両アプリで共通の部品です（仕様 6.6）。

vitest で部品を使うテストを書くときは、アプリの `package.json` の `dependencies` に masumel があれば、vite-plugin-solid が JSX を変換します。

## 公開ページ

仕様・JSON Schema・例のファイルを、GitHub Pages の公開ページで URL から読めるようにしています。AI エージェントなどのプログラムは、JSON Schema と仕様を読めば、利用者の代わりに正しいパネル定義を書けます。

| 何か | URL |
|---|---|
| 公開ページの入口 | <https://kako-jun.github.io/masumel/> |
| 仕様（日本語。正本） | <https://kako-jun.github.io/masumel/docs/spec.ja.html> |
| 仕様（英語訳） | <https://kako-jun.github.io/masumel/docs/spec.html> |
| JSON Schema（`$id` もこの URL） | <https://kako-jun.github.io/masumel/schema/masumel-1.schema.json> |
| 例 | <https://kako-jun.github.io/masumel/examples/libra-minimal.yaml>・<https://kako-jun.github.io/masumel/examples/esuna-minimal.yaml> |

公開ページは、GitHub Pages の標準の Jekyll が、このリポジトリの main のルートから組み立てます。載せるのは `index.md`（入口）・`docs/`・`schema/`・`examples/`・`LICENSE` だけで、ほかは `_config.yml` で外しています。ページの言語は `ja` で、英語訳の仕様（`docs/spec.md`）だけを `en` にしています（`_config.yml` の `defaults` と、テーマの default のレイアウトを写した `_layouts/default.html`）。

公開ページが出るのは、リポジトリの持ち主が GitHub Pages を有効にしてからです（Settings → Pages で「Deploy from a branch」を選び、ブランチ `main`、フォルダ `/ (root)` にする）。

## 中身

| 場所 | 何か |
|---|---|
| [docs/spec.ja.md](./docs/spec.ja.md) | 仕様（日本語。正本） |
| [docs/spec.md](./docs/spec.md) | 仕様（英語訳） |
| [schema/masumel-1.schema.json](./schema/masumel-1.schema.json) | JSON Schema（draft 2020-12） |
| [examples/](./examples/) | libra と esuna の、小さな正しい例 |
| [examples/invalid/](./examples/invalid/) | JSON Schema が必ず拒否しなければならない、わざと壊した例と、アプリの検査だけが拒否する例（下の表） |
| [scripts/check-invalid-examples.py](./scripts/check-invalid-examples.py) | `examples/invalid/` のファイルが、それぞれ決められた 1 つの規則だけで JSON Schema に拒否されること（JSON Schema が見ない規則のファイルは、JSON Schema が受け入れること）を確かめるスクリプト |
| [src/](./src/) | 検査（仕様 10 章）・YAML の書き出し・編集の関数・取り込む前の確認の関数（`src/summary.ts`・`src/base.ts`。仕様 11.2）と、掲示板を読む部品・書く部品（`src/bbs.ts`。仕様 6.4・6.5）と文字盤の文字の並び（`src/letters.ts`。仕様 6.6）（TypeScript）と、編集画面の部品（`src/editor/`。Solid） |
| [dist/](./dist/) | `src/` から作った JavaScript と型の宣言（`npm run build`）。アプリは git の依存として取り込むときにビルドしないので、リポジトリに入れる |
| [test/](./test/) | `src/` のテスト（vitest） |
| [index.md](./index.md)・[_config.yml](./_config.yml)・[_layouts/default.html](./_layouts/default.html) | 公開ページの入口と、公開ページの組み立ての設定とレイアウト（上の「公開ページ」） |

次の表の `examples/invalid/` のファイルは、どれも JSON Schema の規則を 1 つだけ破ります。どの規則を破るかは次のとおりです（仕様 10.4 の表の行を、アプリごとに言い換えて書きます）。

| ファイル | 破る規則 | 壊した場所 |
|---|---|---|
| `libra-screen-id-builtin-name.yaml` | 画面の id が、libra の `builtin` の名前（仕様 8.3）でない | ホームの下の画面 `reply` の id を `emergencyRelease` にした（2 つ目の画面） |
| `libra-screen-to-builtin-name.yaml` | `screen` パネルの `to` が、libra の `builtin` の名前（仕様 8.3）でない | ホームの 1 つ目のパネルを `to: emergencyRelease` にした |
| `esuna-screen-id-builtin-name.yaml` | 画面の id が、esuna の `builtin` の名前（仕様 9.4）でない | ルート画面（`kind: MAIN`）の id を `timer` にした |
| `esuna-screen-to-builtin-name.yaml` | `screen` パネルの `to` が、esuna の `builtin` の名前（仕様 9.4）でない | ルート画面の 1 つ目のパネルを `to: timer` にした |
| `esuna-pattern.yaml` | esuna で `pattern` を使わない（仕様 9.3） | ルート画面の 2 番の空きマスを `{ pos: 2, type: pattern, label: 文を作る }` にした |
| `libra-bbs-no-boards.yaml` | `bbs` のパネルの板は 1〜6 つ（仕様 6.4） | 画面 `homeOther` の `bbs` のパネルを `boards: []` にした（ほかは `examples/libra-minimal.yaml` と同じ） |

`to` の例は、アプリで読むと、ほかに「`to` の画面が同じファイルにある」のエラーも出ます。`builtin` の名前を `to` に書くと、その名前の画面がファイルに無いか、その名前の画面の id が id の規則を破るかの、どちらかになるからです。この規則は JSON Schema が見ない規則なので、JSON Schema で破れる規則は 1 つだけです。くわしくは各ファイルの先頭のコメントにあります。

`examples/invalid/` には、JSON Schema が見ない規則を破るファイルもあります。JSON Schema はこれらのファイルを受け入れ、アプリの検査（`src/check.ts`）が、それぞれ 1 つの規則で拒否しなければなりません。

| ファイル | 破る規則 | 壊した場所 |
|---|---|---|
| `esuna-caregiver-missing.yaml` | ルート画面からたどり着ける画面に、介助者メニューへの入口（`builtin` の `caregiver-menu`）が 1 つ以上ある（仕様 9.6） | 画面 `caregiver-confirm` の 5 番の `caregiver-menu` のパネルを `{ pos: 5, type: empty }` にした（ほかは `examples/esuna-minimal.yaml` と同じ） |
| `esuna-bbs-duplicate-board.yaml` | 1 つの `bbs` のパネルの中で、板の `id` が重ならない（仕様 6.4） | 画面 `news-hub` の 6 番の `bbs` のパネルに、1 つ目と同じ `id` の板を足した（ほかは `examples/esuna-minimal.yaml` と同じ） |

CI は、main への push と、pull request のたびに、次のことを検査します。

- JSON Schema 自体が、JSON Schema の決まり（メタスキーマ）に合うこと。
- `examples/` のファイルが、全部 JSON Schema に合うこと。
- `examples/invalid/` にファイルがあり、上の 1 つ目の表のファイルはどれも JSON Schema に拒否され、そのエラーが表の 1 つの規則のものだけであること。2 つ目の表のファイルはどれも JSON Schema に受け入れられること（`scripts/check-invalid-examples.py`）。
- `src/` と `test/` の書き方（Prettier）、型（`tsc`）、テスト（`npm test`。`examples/` の正しい例は検査を通り、壊した例は上の表の規則のエラーになることも含む）。
- `dist/` が、`src/` からビルドし直したものと同じであること（`src/` を直したら、`npm run build` で `dist/` も作り直してコミットする）。
- 公開ページを GitHub Pages と同じ Jekyll で組み立てられ、仕様・JSON Schema・例が載り、コードとテストが載らないこと。日本語の仕様のページの言語が `ja`、英語訳の仕様のページの言語が `en` であること。

JSON Schema は構造を検査します。Schema で表せない規則（`to` の行き先の画面がファイルにあること、など）はアプリが検査します。一覧は仕様の 10 章にあります。

## ドキュメント

- [docs/spec.ja.md](./docs/spec.ja.md) — 仕様（日本語・正本）
- [docs/spec.md](./docs/spec.md) — 仕様（英語訳）

## コントリビューション

Issue と Pull Request を歓迎します。コントリビューションは MIT ライセンスで提供されます。

## 作者

kako-jun — <https://llll-ll.com> / <https://github.com/kako-jun>

## ライセンス

[MIT](LICENSE)

サードパーティの素材（コード・フォント・画像・データ）は、それぞれのライセンスに従います。
