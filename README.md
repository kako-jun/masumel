# masumel

[日本語](./README.ja.md)

`masumel/1` is a YAML format for the tree of screens and panels of web apps that are operated by pressing panels laid out in a grid. One file holds every screen of one app in one language.

The name masumel (マスメル) comes from the Japanese マス目 (masume, the squares of a grid) plus "l", as at the end of language names such as HTML or YAML.

## Apps that use it

- [esuna](https://github.com/kako-jun/esuna): an entertainment app for blind people (9 cells per screen).
- [libra](https://github.com/kako-jun/libra): a communication app for people in a sickbed, operated with a single switch by automatic scanning (8 cells per screen).

Both apps draw every screen from a panel definition in this format. Caregivers change it with the editor in each app's caregiver menu.

## Contents

| Path | What it is |
|---|---|
| [docs/spec.ja.md](./docs/spec.ja.md) | Specification (Japanese, authoritative) |
| [docs/spec.md](./docs/spec.md) | Specification (English translation) |
| [schema/masumel-1.schema.json](./schema/masumel-1.schema.json) | JSON Schema (draft 2020-12) |
| [examples/](./examples/) | Small valid example files for libra and esuna |

The JSON Schema covers the structure. Some rules (for example, that every `to` names a screen in the file) are checked by the apps; they are listed in section 10 of the specification.

Code for checking files and the shared editor will be added to this repository later.

## License

[MIT](./LICENSE)
