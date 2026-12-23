# masumel

[English](./README.md)

`masumel/1` は、格子状に並んだパネルを押して操作する Web アプリの、画面とパネルの木を書く YAML の形式です。1 つのファイルに、1 つのアプリの、1 つの言語の画面の木を全部書きます。

名前の masumel（マスメル）は、日本語の「マス目」（masume）に、HTML や YAML のような言語の名前の終わりの「l」を足したものです。

## 使うアプリ

- [esuna](https://github.com/kako-jun/esuna): 目の見えない人の娯楽アプリ（1 画面 9 マス）。
- [libra](https://github.com/kako-jun/libra): 病床の意思伝達アプリ。1 つのスイッチと自動のスキャンで操作する（1 画面 8 マス）。

今の esuna と libra は、標準ツリーをコードで書いています。メニューの画面（画面の木）をこの形式のパネル定義から描く仕組みと、介助者がパネル定義を作り変える編集画面（各アプリの介助者メニューの中）は、作っている途中です。

## 中身

| 場所 | 何か |
|---|---|
| [docs/spec.ja.md](./docs/spec.ja.md) | 仕様（日本語。正本） |
| [docs/spec.md](./docs/spec.md) | 仕様（英語訳） |
| [schema/masumel-1.schema.json](./schema/masumel-1.schema.json) | JSON Schema（draft 2020-12） |
| [examples/](./examples/) | libra と esuna の、小さな正しい例 |
| [examples/invalid/](./examples/invalid/) | スキーマが必ず拒否しなければならない、壊した例（builtin の名前の規則だけを破る） |

CI は、main への push と、pull request のたびに、JSON Schema 自体が正しいことと、`examples/` のファイルが全部 JSON Schema に合うこと、`examples/invalid/` のファイルが全部拒否されることを検査します。

JSON Schema は構造を検査します。Schema で表せない規則（`to` の行き先の画面がファイルにあること、など）はアプリが検査します。一覧は仕様の 10 章にあります。

## 使い方

このリポジトリは、依存の無い npm のパッケージとしても使えます。`package.json` に、git の依存としてタグを指定して足します。

```json
{
  "dependencies": {
    "masumel": "github:kako-jun/masumel#v1.0.0"
  }
}
```

足したあと、JSON Schema を JSON として import します。Vite などのバンドラーでは、次の 1 行だけで import でき、ほかの設定は要りません。

```js
import schema from 'masumel/schema/masumel-1.schema.json'
```

バンドラーを通さずに Node でそのまま import するときは、行の終わりに `with { type: 'json' }` を付けます。

```js
import schema from 'masumel/schema/masumel-1.schema.json' with { type: 'json' }
```

JSON Schema（draft 2020-12）は普通の JSON なので、どの言語でも、JSON Schema のライブラリでパネル定義を検査できます。YAML を読んでデータにしてから、JSON Schema で検査します。

ファイルを検査するコードと、両アプリで共通の編集画面の部品は、後でこのリポジトリに足します。

## ライセンス

[MIT](./LICENSE)
