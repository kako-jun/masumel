# masumel/1

`masumel/1` は、格子状に並んだパネルを押して操作する Web アプリの、画面とパネルの木を書く YAML の形式です。1 つのファイルに、1 つのアプリの、1 つの言語の画面の木を全部書きます。このページは、仕様・JSON Schema・例のファイルを URL で読めるようにした公開ページです。

`masumel/1` is a YAML format for the tree of screens and panels of web apps that are used by pressing panels laid out in a grid. One file holds the whole tree of one app in one language. This page publishes the specification, the JSON Schema and the example files at stable URLs.

| 何か / What | URL |
|---|---|
| 仕様（日本語。正本） / Specification (Japanese, authoritative) | [docs/spec.ja.md](./docs/spec.ja.md) |
| 仕様（英語訳） / Specification (English translation) | [docs/spec.md](./docs/spec.md) |
| JSON Schema（draft 2020-12） | [schema/masumel-1.schema.json](./schema/masumel-1.schema.json) |
| libra の例 / Example for libra | [examples/libra-minimal.yaml](./examples/libra-minimal.yaml) |
| esuna の例 / Example for esuna | [examples/esuna-minimal.yaml](./examples/esuna-minimal.yaml) |

JSON Schema の `$id` は `https://kako-jun.github.io/masumel/schema/masumel-1.schema.json` です。The `$id` of the JSON Schema is `https://kako-jun.github.io/masumel/schema/masumel-1.schema.json`.

## パネル定義を書くプログラムへ / For programs that write a panel definition

AI エージェントなどのプログラムが、利用者の代わりにパネル定義を書くときは、次の順に読みます。

1. 仕様の 3〜9 章で、ファイルの書き方と、アプリ（libra・esuna）ごとの規則を読む。
2. JSON Schema で、書いたファイルの構造を検査する。
3. JSON Schema で表せない規則（仕様 10.4 の「見ない」の行）を、仕様のとおりに確かめる。アプリは取り込むときに全部の規則を検査し、エラーがあるファイルは取り込みません。

書いたファイルは、アプリ（libra・esuna）の介助者メニューのデータタブで取り込みます。アプリは置き換える前に、ファイルのあらましと、今のパネルから変わることを示して確認します（仕様 11.2）。

A program such as an AI agent that writes a panel definition for a user reads sections 3 to 9 of the specification, checks the structure with the JSON Schema, and follows the rules the schema cannot express (the rows marked "No" in section 10.4). The app checks every rule when it imports a file, and shows a summary and the changes before replacing anything (section 11.2).

## 使うアプリ / Apps

- [esuna](https://github.com/kako-jun/esuna): 目の見えない人の娯楽アプリ（1 画面 9 マス） / An entertainment app for blind people (9 cells per screen)
- [libra](https://github.com/kako-jun/libra): 病床の意思伝達アプリ（1 画面 8 マス） / A communication app for people in a hospital bed (8 cells per screen)

ソースコード・検査のコード・編集画面の部品は [GitHub のリポジトリ](https://github.com/kako-jun/masumel) にあります。ライセンスは [MIT](./LICENSE) です。

The source code, the checks and the shared editor are in the [GitHub repository](https://github.com/kako-jun/masumel). License: [MIT](./LICENSE).
