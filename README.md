# masumel

[日本語](./README.ja.md)

[![validate](https://github.com/kako-jun/masumel/actions/workflows/validate.yml/badge.svg)](https://github.com/kako-jun/masumel/actions/workflows/validate.yml) [![Release](https://img.shields.io/github/v/release/kako-jun/masumel)](https://github.com/kako-jun/masumel/releases/latest) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<p>
  <a href="https://nostalgic.llll-ll.com"><img src="https://api.nostalgic.llll-ll.com/visit?action=increment&id=github-1566f043&format=image&theme=github" alt="Visitors" align="middle"></a>
  <a href="https://nostalgic.llll-ll.com/yokoso"><img src="https://api.nostalgic.llll-ll.com/yokoso?action=get&id=github-1566f043&format=image" alt="Welcome" align="middle"></a>
</p>

<p>
  <a href="https://idle-agent-hub.llll-ll.com/"><img src="https://idle-agent-hub.llll-ll.com/badge/navy.webp" width="160" alt="Spare tokens? (idle-agent-hub)"></a>
</p>

`masumel/1` is a YAML format for the tree of screens and panels of web apps that are operated by pressing panels laid out in a grid. One file holds the whole tree of screens of one app in one language.

The name masumel (マスメル) comes from the Japanese マス目 (masume, the squares of a grid) plus "l", as at the end of language names such as HTML or YAML.

## Apps that use it

- [esuna](https://github.com/kako-jun/esuna): an entertainment app for blind people (9 cells per screen).
- [libra](https://github.com/kako-jun/libra): a communication app for bedridden people, operated with a single switch by automatic scanning (8 cells per screen).

Both apps draw their menu screens (the tree of screens) from a panel definition in this format and have the shared editor in their caregiver menu. A panel definition file can be saved and loaded in the editor of the caregiver menu, and given to family members or other users (spec 11.2).

## How to use

Add it to `package.json` as a git dependency, pinned to a tag or a commit:

```json
{
  "dependencies": {
    "masumel": "github:kako-jun/masumel#v1.0.0"
  }
}
```

### JSON Schema

Import the schema as JSON. With bundlers such as Vite, this one line is enough and no extra setup is needed:

```js
import schema from 'masumel/schema/masumel-1.schema.json'
```

When you import it directly in Node, without a bundler, add `with { type: 'json' }` at the end of the line:

```js
import schema from 'masumel/schema/masumel-1.schema.json' with { type: 'json' }
```

The schema is plain JSON Schema (draft 2020-12), so code in any language can check a panel definition with a JSON Schema library: read the YAML into data, then validate it against the schema.

### Checks and YAML writer (`masumel`)

Functions that perform the checks of section 10 (the JSON Schema rules and the tree rules the schema cannot express) without a JSON Schema validator. They have no dependencies. Results are returned as "where and what" (`MasumelIssue`), not as sentences; turning them into readable sentences is the app's job (10.3).

```js
import { parse } from 'yaml'
import { checkMasumel, serializeMasumel } from 'masumel'

const result = checkMasumel(parse(text), {
  app: 'libra', // or 'esuna'
  locales: ['ja', 'en'],
  standardBases: ['libra-standard/3'],
  isKnownIcon: (name) => myIcons.has(name),
})
if (result.doc) {
  // tell result.warnings, then use it; to export, serializeMasumel(result.doc)
} else {
  // turn result.errors into readable sentences in the app's words
}
```

The editing functions (`addPanel`, `movePanel`, `removePanel`, `resetScreen`, `standardAdditions` and others) are exported here too.

### Confirmation before importing (`masumel`)

Functions for the confirmation before importing a shared panel definition (spec 11.2). Both apps use the same ones. They return counts and screen ids and titles; the app turns them into sentences.

```js
import { baseRelation, compareMasumel, summarizeMasumel } from 'masumel'

const summary = summarizeMasumel(result.doc) // title, author, base, locale, screens, panels, unusedScreens
const relation = baseRelation(result.doc.base, standardTree.base) // 'same', 'older', 'newer' or 'other'
const changes = compareMasumel(currentTree, result.doc) // added, removed, changed (lists of screens), same
```

For a file whose `base` is newer than every version the app knows, the checks (`checkMasumel`) return the warning `baseNewer` (separate from `baseUnknown` for an unknown version).

### Editor parts (`masumel/editor`)

Solid parts for the editor in the caregiver menu (11.1). They are shipped as JSX, so the app builds them with Vite and vite-plugin-solid (the app provides `solid-js`). The look is in `masumel/editor.css`; the app sets the colours through variables such as `--mm-text` and `--mm-primary-bg`.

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
  save={(doc) => saveOrReset(doc)} // null resets to the standard tree
  fixedLabels={(screen, isRoot) => (isRoot ? ['緊急', 'もう一度', 'はい', 'いいえ'] : ['戻る', '緊急'])}
  isLocked={(screenId, panel) => false}
  addableTypes={['phrase', 'screen']}
  urgent
/>
```

With `file`, "Save to file" and "Load" appear under the grid (spec 11.2). The app only passes the file name (`name`), the check of a chosen file (`read`) and the replacement (`apply`). With `icon`, a picture can be shown in panel cells.

An app that can add `builtin` puts `builtin` in `addableTypes` and passes the features that can be chosen, like `builtins={[{ name: 'read-time', label: 'Read the time' }]}` ("Kinds that can be added" in 11.1 of the spec). An app that can add the message board (`bbs`) puts `bbs` in `addableTypes` and passes the boards it knows, like `bbsBoards={[{ id: 'github-9731ab06', name: 'Chat' }]}` ("Boards of the message board" in 11.1 of the spec).

### Parts that read and write the message board (`masumel`)

Functions that read and write the posts of the message board (spec 6.4, 6.5). Both apps use the same ones. They do not remove or edit posts. Connection failures (no connection, time-out, the board does not exist yet, an unexpected answer, posting too often) never throw; they come back as the result value.

```js
import { readBbs, speakableBbsText, STANDARD_BBS_BOARDS } from 'masumel'

const result = await readBbs('github-9731ab06', { limit: 5, signal })
if (result.status === 'ok') {
  // result.posts is newest first. To read one aloud, use speakableBbsText(post.message, 'en')
} else if (result.status === 'missing') {
  // The board has not been created yet. Show something like "No posts yet"
} else {
  // result.reason is offline, timeout, http, format or aborted. Show something like "Cannot read it now"
}
```

`bbsBoardId(url)` makes the Nostalgic BBS public id from a board's key URL (spec 6.4). `STANDARD_BBS_BOARDS` are the boards written in both apps' standard trees.

```js
import { postBbs } from 'masumel'

// Call it only when the person chooses "Write". No author name is sent (spec 6.5)
const posted = await postBbs('github-9731ab06', text, { signal })
if (posted.status === 'ok') {
  // Written. Open the screen that reads the posts again
} else {
  // posted.reason is empty, tooLong, missing, rateLimited (with posted.waitSeconds), rejected, offline, timeout, http, format or aborted.
  // Keep the text so the person can choose again. On timeout it is not known whether the post arrived
}
```

The characters of the letter board (`KANA_LETTER_ROWS`, `LATIN_LETTER_ROWS`, `letterRowsFor`) and `applyLetterVariant`, which changes the last character to a voiced, semi-voiced or small form, are shared parts of both apps too (spec 6.6).

In vitest tests that use the parts, vite-plugin-solid transforms the JSX as long as masumel is in the app's `package.json` `dependencies`.

## Public page

The specification, the JSON Schema and the example files can be read at URLs on a public page on GitHub Pages. A program such as an AI agent can read the JSON Schema and the specification and write a correct panel definition for a user.

| What | URL |
|---|---|
| Entrance of the public page | <https://kako-jun.github.io/masumel/> |
| Specification (Japanese, authoritative) | <https://kako-jun.github.io/masumel/docs/spec.ja.html> |
| Specification (English translation) | <https://kako-jun.github.io/masumel/docs/spec.html> |
| JSON Schema (also its `$id`) | <https://kako-jun.github.io/masumel/schema/masumel-1.schema.json> |
| Examples | <https://kako-jun.github.io/masumel/examples/libra-minimal.yaml>, <https://kako-jun.github.io/masumel/examples/esuna-minimal.yaml> |

GitHub Pages builds the public page with its standard Jekyll from the root of this repository's main branch. Only `index.md` (the entrance), `docs/`, `schema/`, `examples/` and `LICENSE` are published; `_config.yml` leaves out everything else. The page language is `ja`; only the English translation of the specification (`docs/spec.md`) is `en` (the `defaults` in `_config.yml` and `_layouts/default.html`, a copy of the theme's default layout).

The public page appears only after the repository owner enables GitHub Pages (Settings → Pages → "Deploy from a branch", branch `main`, folder `/ (root)`).

## Contents

| Path | What it is |
|---|---|
| [docs/spec.ja.md](./docs/spec.ja.md) | Specification (Japanese, authoritative) |
| [docs/spec.md](./docs/spec.md) | Specification (English translation) |
| [schema/masumel-1.schema.json](./schema/masumel-1.schema.json) | JSON Schema (draft 2020-12) |
| [examples/](./examples/) | Small valid example files for libra and esuna |
| [examples/invalid/](./examples/invalid/) | Files broken on purpose that the JSON Schema must reject, and files that only the app's checks reject (see the tables below) |
| [scripts/check-invalid-examples.py](./scripts/check-invalid-examples.py) | Script that checks that each file in `examples/invalid/` is rejected by the JSON Schema for the one rule it is meant to show (or, for a rule the JSON Schema does not check, that the JSON Schema accepts it) |
| [src/](./src/) | The checks (section 10 of the specification), the YAML writer, the editing functions, the functions for the confirmation before importing (`src/summary.ts`, `src/base.ts`, spec 11.2) and the parts that read and write the message board (`src/bbs.ts`, spec 6.4, 6.5) and the characters of the letter board (`src/letters.ts`, spec 6.6) (TypeScript), and the editor parts (`src/editor/`, Solid) |
| [dist/](./dist/) | JavaScript and type declarations built from `src/` (`npm run build`). Apps do not build when they install this as a git dependency, so it is committed |
| [test/](./test/) | Tests of `src/` (vitest) |
| [index.md](./index.md), [_config.yml](./_config.yml), [_layouts/default.html](./_layouts/default.html) | The entrance of the public page and the settings and layout that build it (see "Public page" above) |

Each file in `examples/invalid/` listed in the table below breaks exactly one rule of the JSON Schema. The rules below restate rows of the table in section 10.4 of the specification for each app.

| File | Rule it breaks | What was changed |
|---|---|---|
| `libra-screen-id-builtin-name.yaml` | A screen id is not one of libra's `builtin` names (spec 8.3) | The screen `reply` under home has the id `emergencyRelease` (the second screen) |
| `libra-screen-to-builtin-name.yaml` | The `to` of a `screen` panel is not one of libra's `builtin` names (spec 8.3) | The first panel of home has `to: emergencyRelease` |
| `esuna-screen-id-builtin-name.yaml` | A screen id is not one of esuna's `builtin` names (spec 9.4) | The root screen (`kind: MAIN`) has the id `timer` |
| `esuna-screen-to-builtin-name.yaml` | The `to` of a `screen` panel is not one of esuna's `builtin` names (spec 9.4) | The first panel of the root screen has `to: timer` |
| `esuna-pattern.yaml` | esuna does not use `pattern` (spec 9.3) | The empty cell at pos 2 of the root screen is `{ pos: 2, type: pattern, label: 文を作る }` |
| `libra-bbs-no-boards.yaml` | A `bbs` panel has 1 to 6 boards (spec 6.4) | The `bbs` panel on the screen `homeOther` has `boards: []` (otherwise the same as `examples/libra-minimal.yaml`) |

When an app reads the `to` examples, it also reports the error "the screen named by `to` is in the same file". A `to` with a `builtin` name either names a screen that is not in the file, or names a screen whose id breaks the rule on ids. The JSON Schema does not check that rule, so in the JSON Schema only one rule is broken. The comment at the top of each file has the details.

Some files in `examples/invalid/` break a rule that the JSON Schema does not check. The JSON Schema must accept them, and the app's checks (`src/check.ts`) must reject each of them for its one rule.

| File | Rule it breaks | What was changed |
|---|---|---|
| `esuna-caregiver-missing.yaml` | At least one entry to the caregiver menu (`builtin` `caregiver-menu`) on a screen reachable from the root screen (spec 9.6) | The panel `caregiver-menu` at pos 5 of the screen `caregiver-confirm` is `{ pos: 5, type: empty }` (otherwise the same as `examples/esuna-minimal.yaml`) |
| `esuna-bbs-duplicate-board.yaml` | Board `id`s are unique within a `bbs` panel (spec 6.4) | The `bbs` panel at pos 6 of the screen `news-hub` has a second board with the same `id` as the first (otherwise the same as `examples/esuna-minimal.yaml`) |

CI checks the following on every push to main and every pull request:

- The JSON Schema itself is valid against the JSON Schema metaschema.
- Every file in `examples/` passes the JSON Schema.
- `examples/invalid/` has files, each of them is rejected by the JSON Schema, and the only error is the one rule in the first table above; the files in the second table are accepted by the JSON Schema (`scripts/check-invalid-examples.py`).
- The formatting (Prettier), types (`tsc`) and tests (`npm test`, which also checks that the valid examples pass the checks and the broken ones fail for the rule in the tables above) of `src/` and `test/`.
- `dist/` is the same as a fresh build of `src/` (after changing `src/`, run `npm run build` and commit `dist/` too).
- The public page builds with the same Jekyll as GitHub Pages, has the specification, the JSON Schema and the examples, and has no code or tests. The Japanese specification page has language `ja` and the English one has language `en`.

The JSON Schema covers the structure. Some rules (for example, that every `to` names a screen in the file) are checked by the apps; they are listed in section 10 of the specification.

## Documentation

- [docs/spec.ja.md](./docs/spec.ja.md) — Specification (Japanese, authoritative)
- [docs/spec.md](./docs/spec.md) — Specification (English translation)

## Contributing

Issues and pull requests are welcome. Contributions are under the MIT License.

## Author

kako-jun — <https://llll-ll.com> / <https://github.com/kako-jun>

## License

[MIT](LICENSE)

Third-party materials (code, fonts, images, data) remain under their own licenses.
