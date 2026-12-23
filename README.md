# masumel

[日本語](./README.ja.md)

`masumel/1` is a YAML format for the tree of screens and panels of web apps that are operated by pressing panels laid out in a grid. One file holds the whole tree of screens of one app in one language.

The name masumel (マスメル) comes from the Japanese マス目 (masume, the squares of a grid) plus "l", as at the end of language names such as HTML or YAML.

## Apps that use it

- [esuna](https://github.com/kako-jun/esuna): an entertainment app for blind people (9 cells per screen).
- [libra](https://github.com/kako-jun/libra): a communication app for bedridden people, operated with a single switch by automatic scanning (8 cells per screen).

Right now, esuna and libra write their standard trees in code. Drawing the menu screens (the tree of screens) from a panel definition in this format, and an editor in each app's caregiver menu for caregivers to change it, are being built.

## Contents

| Path | What it is |
|---|---|
| [docs/spec.ja.md](./docs/spec.ja.md) | Specification (Japanese, authoritative) |
| [docs/spec.md](./docs/spec.md) | Specification (English translation) |
| [schema/masumel-1.schema.json](./schema/masumel-1.schema.json) | JSON Schema (draft 2020-12) |
| [examples/](./examples/) | Small valid example files for libra and esuna |
| [examples/invalid/](./examples/invalid/) | Broken files that the schema must reject (each breaks only the builtin-name rule) |

CI checks on every push to main and every pull request that the schema is a valid JSON Schema and that every file in `examples/` passes it and every file in `examples/invalid/` is rejected by it.

The JSON Schema covers the structure. Some rules (for example, that every `to` names a screen in the file) are checked by the apps; they are listed in section 10 of the specification.

## How to use

This repository is also an npm package with no dependencies. Add it to `package.json` as a git dependency, pinned to a tag:

```json
{
  "dependencies": {
    "masumel": "github:kako-jun/masumel#v1.0.0"
  }
}
```

Then import the schema as JSON. With bundlers such as Vite, this one line is enough and no extra setup is needed:

```js
import schema from 'masumel/schema/masumel-1.schema.json'
```

When you import it directly in Node, without a bundler, add `with { type: 'json' }` at the end of the line:

```js
import schema from 'masumel/schema/masumel-1.schema.json' with { type: 'json' }
```

The schema is plain JSON Schema (draft 2020-12), so code in any language can check a panel definition with a JSON Schema library: read the YAML into data, then validate it against the schema.

Code for checking files and the shared editor will be added to this repository later.

## License

[MIT](./LICENSE)
