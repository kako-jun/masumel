# masumel

[English](./README.md)

`masumel/1` は、格子状に並んだパネルを押して操作する Web アプリの、画面とパネルの木を書く YAML の形式です。1 つのファイルに、1 つのアプリの、1 つの言語の画面の木を全部書きます。

名前の masumel（マスメル）は、日本語の「マス目」（masume）に、HTML や YAML のような言語の名前の終わりの「l」を足したものです。

## 使うアプリ

- [esuna](https://github.com/kako-jun/esuna): 目の見えない人の娯楽アプリ（1 画面 9 マス）。
- [libra](https://github.com/kako-jun/libra): 病床の意思伝達アプリ。1 つのスイッチと自動のスキャンで操作する（1 画面 8 マス）。

libra は、メニューの画面（画面の木）をこの形式のパネル定義から描き、介助者メニューに共通の編集画面を置いています。esuna も同じ形に移っている途中です。

## 中身

| 場所 | 何か |
|---|---|
| [docs/spec.ja.md](./docs/spec.ja.md) | 仕様（日本語。正本） |
| [docs/spec.md](./docs/spec.md) | 仕様（英語訳） |
| [schema/masumel-1.schema.json](./schema/masumel-1.schema.json) | JSON Schema（draft 2020-12） |
| [examples/](./examples/) | libra と esuna の、小さな正しい例 |
| [examples/invalid/](./examples/invalid/) | JSON Schema が必ず拒否しなければならない、わざと壊した例と、アプリの検査だけが拒否する例 1 つ（下の表） |
| [scripts/check-invalid-examples.py](./scripts/check-invalid-examples.py) | `examples/invalid/` のファイルが、それぞれ決められた 1 つの規則だけで JSON Schema に拒否されること（JSON Schema が見ない規則のファイルは、JSON Schema が受け入れること）を確かめるスクリプト |
| [src/](./src/) | 検査（仕様 10 章）・YAML の書き出し・編集の関数（TypeScript）と、編集画面の部品（`src/editor/`。Solid） |
| [dist/](./dist/) | `src/` から作った JavaScript と型の宣言（`npm run build`）。アプリは git の依存として取り込むときにビルドしないので、リポジトリに入れる |
| [test/](./test/) | `src/` のテスト（vitest） |

次の表の `examples/invalid/` のファイルは、どれも JSON Schema の規則を 1 つだけ破ります。どの規則を破るかは次のとおりです（仕様 10.4 の表の行を、アプリごとに言い換えて書きます）。

| ファイル | 破る規則 | 壊した場所 |
|---|---|---|
| `libra-screen-id-builtin-name.yaml` | 画面の id が、libra の `builtin` の名前（仕様 8.3）でない | ホームの下の画面 `reply` の id を `emergencyRelease` にした（2 つ目の画面） |
| `libra-screen-to-builtin-name.yaml` | `screen` パネルの `to` が、libra の `builtin` の名前（仕様 8.3）でない | ホームの 1 つ目のパネルを `to: emergencyRelease` にした |
| `esuna-screen-id-builtin-name.yaml` | 画面の id が、esuna の `builtin` の名前（仕様 9.4）でない | ルート画面（`kind: MAIN`）の id を `timer` にした |
| `esuna-screen-to-builtin-name.yaml` | `screen` パネルの `to` が、esuna の `builtin` の名前（仕様 9.4）でない | ルート画面の 1 つ目のパネルを `to: timer` にした |
| `esuna-pattern.yaml` | esuna で `pattern` を使わない（仕様 9.3） | ルート画面の 2 番の空きマスを `{ pos: 2, type: pattern, label: 文を作る }` にした |

`to` の例は、アプリで読むと、ほかに「`to` の画面が同じファイルにある」のエラーも出ます。`builtin` の名前を `to` に書くと、その名前の画面がファイルに無いか、その名前の画面の id が id の規則を破るかの、どちらかになるからです。この規則は JSON Schema が見ない規則なので、JSON Schema で破れる規則は 1 つだけです。くわしくは各ファイルの先頭のコメントにあります。

`examples/invalid/` には、JSON Schema が見ない規則を破るファイルも 1 つあります。JSON Schema はこのファイルを受け入れ、アプリの検査（`src/check.ts`）がその 1 つの規則で拒否しなければなりません。

| ファイル | 破る規則 | 壊した場所 |
|---|---|---|
| `esuna-caregiver-missing.yaml` | ルート画面からたどり着ける画面に、介助者メニューへの入口（`builtin` の `caregiver-menu`）が 1 つ以上ある（仕様 9.6） | 画面 `caregiver-confirm` の 5 番の `caregiver-menu` のパネルを `{ pos: 5, type: empty }` にした（ほかは `examples/esuna-minimal.yaml` と同じ） |

CI は、main への push と、pull request のたびに、次のことを検査します。

- JSON Schema 自体が、JSON Schema の決まり（メタスキーマ）に合うこと。
- `examples/` のファイルが、全部 JSON Schema に合うこと。
- `examples/invalid/` にファイルがあり、上の 1 つ目の表のファイルはどれも JSON Schema に拒否され、そのエラーが表の 1 つの規則のものだけであること。2 つ目の表のファイルは JSON Schema に受け入れられること（`scripts/check-invalid-examples.py`）。
- `src/` と `test/` の書き方（Prettier）、型（`tsc`）、テスト（`npm test`。`examples/` の正しい例は検査を通り、壊した例は上の表の規則のエラーになることも含む）。
- `dist/` が、`src/` からビルドし直したものと同じであること（`src/` を直したら、`npm run build` で `dist/` も作り直してコミットする）。

JSON Schema は構造を検査します。Schema で表せない規則（`to` の行き先の画面がファイルにあること、など）はアプリが検査します。一覧は仕様の 10 章にあります。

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

`builtin` を足せるアプリは、`addableTypes` に `builtin` を入れ、選べる機能を `builtins={[{ name: 'read-time', label: '今の時刻を読む' }]}` のように渡します（仕様 11.1 の「足せる種類」）。

vitest で部品を使うテストを書くときは、アプリの `package.json` の `dependencies` に masumel があれば、vite-plugin-solid が JSX を変換します。

## ライセンス

[MIT](./LICENSE)
