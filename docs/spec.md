# masumel/1 specification

This is an English translation. The authoritative text is the Japanese version, [spec.ja.md](./spec.ja.md). Where the two differ, the Japanese version wins.

The JSON Schema for machine checking is [../schema/masumel-1.schema.json](../schema/masumel-1.schema.json). Rules that the schema cannot express are listed in "10. Checks the app performs".

This document, the JSON Schema and the example files can also be read at these URLs (the public page on GitHub Pages). The JSON Schema's `$id` is the JSON Schema URL below.

| What | URL |
|---|---|
| Entrance of the public page | <https://kako-jun.github.io/masumel/> |
| Specification (Japanese, authoritative) | <https://kako-jun.github.io/masumel/docs/spec.ja.html> |
| Specification (English translation) | <https://kako-jun.github.io/masumel/docs/spec.html> |
| JSON Schema | <https://kako-jun.github.io/masumel/schema/masumel-1.schema.json> |
| Example for libra | <https://kako-jun.github.io/masumel/examples/libra-minimal.yaml> |
| Example for esuna | <https://kako-jun.github.io/masumel/examples/esuna-minimal.yaml> |

## 1. What this format is

`masumel/1` is a format for writing the **tree of screens and panels** of a web app that is operated by pressing panels laid out in a grid. A file written in this format is called a "panel definition" in this document.

The name masumel (マスメル) comes from the Japanese マス目 (masume, the squares of a grid) plus "l", as at the end of language names such as HTML or YAML.

Two apps use this format.

| App | What it is | Cells per screen |
|---|---|---|
| [esuna](https://github.com/kako-jun/esuna) | An entertainment app for blind people. The whole screen is split into 9 cells and the user operates it by the position they press | 9 cells (3 × 3) |
| [libra](https://github.com/kako-jun/libra) | A communication app for bedridden people. With one switch, the user stops a frame that moves on its own (scanning) to choose | 8 cells |

Both apps draw their menu screens (the tree of screens) from a panel definition. Each app ships with a panel definition called the "standard tree". When a caregiver edits it inside the app, a panel definition for that user is made.

This document is written for two purposes:

- for people to read as a specification;
- for programs such as AI agents to write correct panel definitions.

People change a panel definition mainly in the editor in the caregiver menu of each app. The editor looks and works the same in both apps (11.1). The editor parts and the code for the checks in section 10 are in this repository, and both apps use the same code. Users are not expected to write a panel definition as text and import it. Importing accepts only a file that passes the checks in section 10.

Related issues: esuna [#164](https://github.com/kako-jun/esuna/issues/164), libra [#239](https://github.com/kako-jun/libra/issues/239).

## 2. Terms

| Term | Meaning |
|---|---|
| Panel definition | One file in this format. It holds the whole tree of screens |
| Standard tree | The panel definition an app ships with. It has a name and a version (e.g. `libra-standard/1`) |
| User file | A panel definition that a caregiver changed in the editor and then saved or exported |
| Screen | One page of panels. One item of `screens` in the file |
| Panel | An item placed in one cell of a screen. One item of `panels` in the file |
| Cell | One section of a screen's grid. A place for a panel |
| Fixed cell | An operation the app always places at a fixed place (libra's "Emergency", esuna's "Back", and so on). It cannot be written in a panel definition |
| Item the app inserts | An item that appears or disappears depending on settings or state, so the app adds it to the screen. It is not written in a panel definition |
| Screen whose contents the app builds | A list, a reading view, a player, the letter board, the steps of pattern composition, the posts of the message board and similar screens. They are not written as screens in a panel definition; only the panel that opens them is written |
| Message board | A place where users leave written posts for each other and read them later (a BBS). It is not a tool for talking on the spot |
| Board | One topic place inside the message board (e.g. "Chat"). One Nostalgic BBS board is one board (6.4) |
| Root screen | The screen shown when the app opens. In libra it is `home`; in esuna it is the screen of kind `MAIN` |
| Caregiver | A person near the user who sets up the app's settings and panel definition |

## 3. How to write the file

- Write it in YAML, encoded in UTF-8.
- One file holds the whole tree of screens for one app in one language. Do not split it by screen, and do not write only differences.
- When a value meant as a string could be read by YAML as a boolean, a number or null (e.g. `yes`, `No`, `true`, `off`, `null`, `1:30`, `.5`), wrap it in double quotes. Also use double quotes when a value inside the `{ ... }` form (flow style) contains `, [ ] { }`, and when a value contains `:` or `#`.
- Writing each panel on one line in the `{ ... }` form is recommended (this is how standard trees are written).
- The following key order is recommended. A file with a different order is still correct.
  - Top: `format`, `app`, `base`, `locale`, `meta`, `screens`
  - Screen: `id`, `title`, `kind`, `panels`
  - Panel: `pos`, `type`, `id`, `to`, `name`, `label`, `boards`, `text`, `ask`, `urgent`, `icon`
  - Board (6.4): `id`, `name`
- Keys that are not defined here cannot be written (an unknown key at any level is an error).

## 4. Top-level keys

| Key | Required | Value | Meaning |
|---|---|---|---|
| `format` | Required | `masumel/1` | Name and version of the format |
| `app` | Required | `libra` or `esuna` | Which app this panel definition is for |
| `base` | Required | `<app>-standard/<version>` (e.g. `libra-standard/1`). The version is an integer, 1 or more | Which standard tree this file was made from. A standard tree writes its own name. The app name is the same as `app` |
| `locale` | Required | Language code: 2 or 3 lowercase letters, optionally followed by subtags, each a `-` and 2 to 8 letters or digits (e.g. `ja`, `en`, `pt-BR`) | Language of the panel texts. One of the languages the app has |
| `meta` | Optional | See below | Information for people to tell files apart. Not used by the app's behaviour |
| `screens` | Required | List of screens (one or more) | The whole tree of screens |

Keys of `meta`:

| Key | Required | Value | Meaning |
|---|---|---|---|
| `title` | Optional | String | Name of this file (e.g. "For the hospital room") |
| `author` | Optional | String | Name of the person who made it |

## 5. Screens

| Key | Required | Value | Meaning |
|---|---|---|---|
| `id` | Required | A string that starts with a letter or digit, followed by letters, digits, `-`, `_` or `.` | Name of the screen. Unique within the file |
| `title` | Required | Non-empty string | Title of the screen. The app reads it aloud or shows it in breadcrumbs and the screen guide |
| `kind` | Required in esuna only. Not written in libra | `MAIN` or `M` | esuna screen kind (9.1) |
| `panels` | Required | List of panels (may be empty) | Panels placed on the screen |

Screen ids:

- Screen ids in a standard tree are the screen names in the app's code (libra uses camelCase such as `home`, `reply`, `requests`, `painLocation`, `homeOther`; esuna uses kebab-case such as `main`, `sns-hub`, `settings-audio`).
- A screen newly added in a user file may have any id that is unique within the file.

Screens are connected as a **tree**.

- From the root screen, the user moves to other screens by following `screen` panels (6.2).
- Every screen other than the root is pointed to by exactly one `screen` panel. When screen B holds a `screen` panel that points to screen A, B is called the parent of A. The fixed cell "Back" returns to the parent.
- No `screen` panel points to the root screen.

## 6. Panels

### 6.1 Common keys

| Key | Required | Value | Meaning |
|---|---|---|---|
| `type` | Required | One of `phrase`, `screen`, `keyboard`, `pattern`, `bbs`, `builtin`, `empty` | Kind of panel |
| `pos` | Required in esuna. Not written in libra | Integer | Cell number in esuna (9.2). In libra the order of panels decides the position (8.1) |

Each kind of panel can only have the keys in its table below. Any other key is an error.

### 6.2 Keys per kind

#### `phrase` (fixed phrase)

Pressing it conveys a fixed text. libra shows it on screen and reads it aloud; esuna reads it aloud.

| Key | Required | Value | Meaning |
|---|---|---|---|
| `type` | Required | `phrase` | |
| `id` | Required | A string that starts with a letter or digit, followed by letters, digits, `-`, `_` or `.` | Name of the phrase. Unique within the screen (the same id may be used on another screen) |
| `label` | Required | Non-empty string | Short name shown on the panel |
| `text` | Required | Non-empty string | Text conveyed when pressed |
| `ask` | Optional | Name of a step defined by the app | A built-in step of the app that the user goes through before the text is conveyed. The only one today is libra's `painIntensity` (pain intensity) |
| `urgent` | Optional | `true` | libra only. Pressing it conveys the text as an emergency, in red. Without it, the text is conveyed normally |
| `icon` | Optional | Name of a picture in the app | Picture shown with the panel |

#### `screen` (go to a screen)

Pressing it moves to another screen in the file.

| Key | Required | Value | Meaning |
|---|---|---|---|
| `type` | Required | `screen` | |
| `to` | Required | Screen id | Destination. A screen in the same file |
| `label` | Required | Non-empty string | Short name shown on the panel |
| `icon` | Optional | Name of a picture in the app | Picture shown with the panel |

#### `keyboard` (letter board)

Pressing it opens the letter board. The app builds the contents of the letter board.

| Key | Required | Value | Meaning |
|---|---|---|---|
| `type` | Required | `keyboard` | |
| `label` | Required | Non-empty string | Short name shown on the panel |
| `icon` | Optional | Name of a picture in the app | Picture shown with the panel |

#### `pattern` (pattern composition)

Pressing it starts pattern composition. Pattern composition makes a sentence by choosing words in fixed steps, one after another (for example "what", "what to do" and "how much"). The app builds the steps, the options and the sentence templates for each language; they are not written in the file (as with the letters of the letter board). The file holds only this entry panel. This kind is for libra only (writing it in esuna is an error; 9.3).

| Key | Required | Value | Meaning |
|---|---|---|---|
| `type` | Required | `pattern` | |
| `label` | Required | Non-empty string | Short name shown on the panel |
| `icon` | Optional | Name of a picture in the app | Picture shown with the panel |

#### `bbs` (message board)

Pressing it opens the message board. The app builds the contents of the screen that reads the posts and of the screens that write on the board (6.5). The file holds only this entry panel and the list of boards that can be read (6.4). The boards to write on are the boards of this list too. Both libra and esuna can use it.

| Key | Required | Value | Meaning |
|---|---|---|---|
| `type` | Required | `bbs` | |
| `label` | Required | Non-empty string | Short name shown on the panel |
| `boards` | Required | A list of boards (1 to 6; 6.4) | The boards that can be read when it is pressed. With two or more, the app first shows a screen to choose the board |
| `icon` | Optional | Name of a picture in the app | Picture shown with the panel |

#### `builtin` (built-in function)

Pressing it runs a built-in function of the app, or opens a screen whose contents the app builds.

| Key | Required | Value | Meaning |
|---|---|---|---|
| `type` | Required | `builtin` | |
| `name` | Required | A name defined per app (8.3, 9.4) | Which function |
| `label` | Required | Non-empty string | Short name shown on the panel |
| `icon` | Optional | Name of a picture in the app | Picture shown with the panel |

#### `empty` (empty cell)

A cell with nothing in it. Pressing it does nothing.

| Key | Required | Value | Meaning |
|---|---|---|---|
| `type` | Required | `empty` | |

### 6.3 Pictures (`icon`)

- The value of `icon` is the name of a picture the app has. It starts with a lowercase letter or digit, followed by lowercase letters, digits and `-` (e.g. `more`, `part-chest`).
- The list of picture names is defined per app and grows with app versions. For a name the app does not know, the app gives a warning and shows the panel without a picture.
- Today only libra has pictures. If an esuna panel has `icon`, the app gives a warning and shows the panel without a picture.

### 6.4 Boards of the message board (`boards`)

A board is one [Nostalgic BBS](https://github.com/kako-jun/nostalgic) board. Boards are shared by both apps: users of libra and users of esuna read the same board.

A board has only the following keys. A key not in the table is an error.

| Key | Required | Value | Meaning |
|---|---|---|---|
| `id` | Required | The public id of a Nostalgic BBS board. It starts with a lowercase letter or digit, followed by lowercase letters, digits, `_` and `-`, and ends with `-` and 8 hex digits (e.g. `github-9731ab06`) | Which board |
| `name` | Required | Non-empty string | The board's name. Shown and read on the screen to choose the board |

- Within one panel, the same `id` cannot be written twice.
- A panel has 1 to 6 boards. The limit of 6 keeps the screen to choose the board within cells 2 to 7 of esuna and within the 6 cells of a libra screen.
- With only one board, the app does not show the screen to choose the board; it opens the screen that reads that board's posts.
- **How the public id is made.** Nostalgic BBS decides the public id from the URL given when the board is created (this document calls it the board's "key URL"). The public id is "the part of the key URL's host name (without a leading `www.`) up to the first `.`" and "the first 8 characters of the key URL's SHA-256 in hex", joined with `-`. `bbsBoardId` in this repository (`src/bbs.ts`) makes it the same way.
- **Only the board's owner creates a board.** The owner calls Nostalgic BBS's `create` with a token (password) only the owner knows. A panel definition holds neither the token nor the key URL; it holds only the public id.
- **When a board does not exist yet or cannot be read.** When a board has not been created yet (the server answers 404 with `BBS not found` in the body's `error`), and when the connection fails, the app does not stop its main work (libra's emergency and conveying, esuna's reading aloud). The screen that reads the posts shows a calm sentence such as "No posts yet" or "Cannot read it now", and every other operation keeps working. A 404 that does not say the board is missing (a wrong API address, an answer from a device on the way, and so on) does not show that the board is missing, so it is treated as a failure to read.
- **Parts for reading.** The function that reads posts (`readBbs`) and the function that turns a post into text that is easy to read aloud (`speakableBbsText`) are in this repository, and both apps use the same ones. `speakableBbsText` reads only the body (not the author's name or the time), turns ">>1" into "To 1.", turns ">>1-3" into "To 1 to 3.", turns URLs into "link", and skips lines that are pictures drawn with characters. A URL ends where the ASCII characters end, so Japanese text right after it is still read. Sentence marks at the end of a URL (`.` `,` `)` `!` `?` `:` `;` `'` `"` `]` `>`) are not part of the URL and are kept as they are. A `)` is part of the URL only when the URL has a matching `(` in it ("(https://example.com/a)." becomes "(link)."). A line made only of sentence marks, such as "！！！！" or "…………", is read, not skipped as a picture. Four or more of the same character in a row (such as "wwww") become three, but digits are never shortened (so "10000" and phone numbers stay the same). `readBbs` cuts a post's body to 420 characters and the author's name to 20 characters (the limits of Nostalgic BBS).
- Writing on a board is described in 6.5 (the file format is the same as for reading only).

The standard trees have the following one board (held by the `bbs` panel of both apps' standard trees).

| Name (ja / en) | Key URL | Public id |
|---|---|---|
| 雑談 / Chat | `https://github.com/kako-jun/masumel/bbs/zatsudan` | `github-9731ab06` |

The key URL is a name to tell the board apart, not a page to open (opening it in a browser does not show the board). It has no `#` so that, when the owner pastes the `create` URL into the browser's address bar as it is, nothing after a `#` is cut off.

### 6.5 Writing on the message board

Both apps can write text posts on a board of the message board opened from a `bbs` panel. The file format does not change. The boards that can be written on are the boards of the `bbs` panel (6.4).

- **Text only.** Voice and pictures are not written.
- **The person checks before sending.** The app shows the text to be written, lets the person check it by voice too, and sends it only when the person chooses "Write". The check is done once.
- **A caution before the first post.** Before the first post on a device, the app reads aloud once the caution "Do not write the name of the hospital, the room or your real name". The device remembers that it was read, and it is not read again. The app may keep showing the same caution in the screen guidance.
- **No author name is sent.** The author's name becomes the default name of Nostalgic BBS (`Anonymous`). The apps never make a screen that asks for a real name or any name.
- **Length of the body.** 1 to 420 characters. The length is counted the same way as Nostalgic BBS (the length of a JavaScript string; emoji and the like count as two), after removing spaces and line breaks at both ends. An empty text or a text that is too long is not sent.
- **How it is sent.** `action=post` is sent with GET (`id` and `message`). Nostalgic BBS accepts writing with GET too. GET is accepted from any page, while POST is accepted only from pages at places the server decides.
- **When it fails.** Whether it cannot connect, times out, the board does not exist yet, the person wrote too often (the same person can post once in 10 seconds), or the body is refused, the app never stops its main work (libra's emergency and transmission, esuna's reading aloud). It tells the person calmly, keeps the written text, and lets the person choose "Write" again. On a timeout it is not known whether the server received the post, so the app says something like "It is not known whether it arrived. Read the board to check". The part never sends again by itself (if the first one arrived, the same post would appear twice).
- **After writing.** The app opens the screen that reads the posts of that board, so that the new post can be seen.
- **Parts for writing.** The function that writes (`postBbs`) and the functions that check the body (`bbsMessageProblem`, `normalizeBbsMessage`, `bbsMessageLength`) are in this repository, and both apps use the same ones. `postBbs` never throws and returns the result as a value: `ok` when written, otherwise the reason (`empty`, `tooLong`, `missing` (the board does not exist yet), `rateLimited` (with the number of seconds to wait the server gave), `rejected` (the body was refused), `offline`, `timeout`, `http` (another server error), `format` (the reply has another shape), `aborted` (the caller stopped it)). The default time to wait is 8 seconds. When the status code of the reply already decides the result (429, 400 and other errors), it returns that reason, not `timeout`, even if the body of the reply cannot be read in time (on a 429 whose number of seconds cannot be read, there are no seconds).

### 6.6 Characters of the letter board

The letter board is chosen in two steps, "row → character". The characters are the same in both apps: `KANA_LETTER_ROWS` in this repository (Japanese: 10 rows of the 46 basic kana and the long vowel mark "ー") and `LATIN_LETTER_ROWS` (English: 5 rows of A to Z). Each row has at most 6 characters (so that it fits in esuna's cells 2 to 7 and in the 6 cells of one libra screen).

Voiced marks, semi-voiced marks and small kana are not placed in the rows. They are written with an operation that changes the last character entered (`applyLetterVariant`). Each press changes か→が→か, は→ば→ぱ→は, つ→っ→づ→つ, や→ゃ→や, あ→ぁ→あ. In English, upper case and lower case swap. Each app decides whether to put this operation on its letter board. Today only esuna's letter board has it (libra's letter board has only the basic kana).

## 7. Fixed cells and items the app inserts

### 7.1 Fixed cells

A fixed cell is an operation the app always places at a fixed place. It cannot be written in the file.

| App | Screen | Fixed cells | Where the file's panels go |
|---|---|---|---|
| libra | Home (`home`) | Emergency, Again, Yes, No (the first 4 cells, in this order) | After the fixed cells, in the order of `panels` |
| libra | Every other screen | Back, Emergency (the first 2 cells, in this order) | After the fixed cells, in the order of `panels` |
| esuna | Main menu (kind `MAIN`) | 8 Pause and resume, 9 Screen guide | The cell numbered by `pos` (1 to 7) |
| esuna | Other screens (kind `M`) | 1 Back, 8 Pause and resume, 9 Screen guide | The cell numbered by `pos` (2 to 7) |

The esuna main menu has nowhere to go back to, so cell 1 is also a cell for an ordinary panel there.

Fixed cells and panels in the file are **told apart by structure, never by wording.** For example, in libra's English, the phrase "背中" (the back of the body) is translated as `Back`, which is spelled the same as the fixed cell "Back" (戻る). A `phrase` with `label: Back` is a phrase, not a fixed cell.

A panel with the same role as a fixed cell is not used even if it is written in the file. The roles of the fixed cells have the following names (reserved names). The app ignores a panel whose `builtin` `name` is a reserved name, and gives a warning.

| App | Reserved names (roles of fixed cells) |
|---|---|
| libra | `emergency` (Emergency), `repeat` (Again), `yes` (Yes), `no` (No), `back` (Back) |
| esuna | `back` (Back), `pause` (Pause and resume), `guide` (Screen guide) |

### 7.2 Items the app inserts

Items that appear or disappear depending on settings or state are inserted by the app. They are not written in the file.

The app inserts only what is shown inside a cell (current values and wording that changes with state) and cells inside screens whose contents the app builds. It does not insert cells that appear or disappear with settings into the screens of a panel definition. If it did, the number of cells would change with settings, and so would the 8-cell limit and the positions of panels.

| App | Inserted items |
|---|---|
| libra | Nothing is inserted into the screens of a panel definition. The entry to Morse input appears, only when the caregiver turns Morse input on, at the end of the letter board's row screen (`letters` in 8.3), whose contents the app builds |
| esuna | Current values (the current speech-rate multiplier, the current volume, the "current" mark on the selected rate, and so on) and wording that changes with state (cell 8's "Pause" and "Resume", and so on) |

Write a label that does not depend on state in a panel's `label` (e.g. esuna's volume panel is `音量` / "Volume"; the app adds the current value).

## 8. libra rules

### 8.1 Screens and positions

- The root screen is the screen with id `home`. The file must contain it.
- Do not write `kind` on screens. Do not write `pos` on panels.
- The order of `panels` decides the positions. Panels are placed after the fixed cells in that order, and the scanning frame also moves in that order.
- A screen has **at most 8 cells**, including fixed cells. The file can have at most 4 panels on Home and at most 6 panels on any other screen (`empty` also counts as one cell). libra inserts no items into the screens of a panel definition (7.2), so the 8 cells are counted from the fixed cells and the file's panels only.

### 8.2 Phrases

- Pressing a phrase with `urgent: true` is treated as part of the emergency (the app goes into the same state as when "Emergency" on Home is pressed, and conveys what happened). The panel is shown with a red face.
- Only caregivers can add or remove `urgent`. The app never changes `urgent` through the user's own operation. The editor is inside the caregiver menu, and importing is also done from the caregiver menu.
- Pressing a phrase with `ask: painIntensity` opens the "pain intensity" step before conveying. When an intensity is chosen, the place and the intensity are conveyed together. It is used on phrases for places of pain.
  - A phrase with both `ask: painIntensity` and `urgent: true` is treated as part of the emergency whatever intensity is chosen.
  - Even without `urgent`, choosing "very" as the intensity is treated as part of the emergency (an app rule).
- The entry to the letter board is written as `keyboard`. In the standard tree, Home's "More" screen (`homeOther`) contains `{ type: keyboard, label: 文字盤, icon: letters }`.
- The entry to pattern composition is written as `pattern`. In the standard tree, the "My words" screen (`myPhrases`, inside Home's "More" screen) ends with `{ type: pattern, label: 文を作る }`.
- A sentence made on the letter board or by pattern composition can be added, by the user's own action, as a phrase to a screen of the panel definition (registering a phrase). The added phrase is saved as a `phrase` like any other, without `urgent`. The standard tree's "My words" screen is where registered phrases go; it starts with only the entry to pattern composition (`pattern`) and the entry to the message board (`bbs`). Registered phrases go before these two.
- The entry to the message board is written as `bbs`. In the standard tree, "My words" ends (after the entry to pattern composition) with `{ type: bbs, label: 掲示板, boards: [{ id: github-9731ab06, name: 雑談 }] }`. Home's "More" screen has all 6 cells filled, so it is placed on "My words", which has free cells. The positions and times of everyday phrases do not change.

### 8.3 builtin names

The values allowed for `name` of a libra `builtin` are the names of the following screens whose contents the app builds. The current standard tree has no `builtin` panels.

| name | Screen it opens |
|---|---|
| `urgentDetail` | Emergency details |
| `emergencyRelease` | End the emergency |
| `painIntensity` | Pain intensity |
| `letters` | Letter board (choose a row) |
| `lettersRow` | Letter board (choose a letter) |
| `morse` | Morse input |

The names in this table are used neither as screen ids in the file's `screens` nor in a `screen` panel's `to`. Screens whose contents the app builds are entered through `builtin` (libra's letter board through `keyboard`, pattern composition through `pattern`; 8.2). The app rejects, as an error, a file that uses a name in this table as a screen id or in `to` ([10.4](#104-list-of-checks)).

libra also has app-internal screens that cannot be entered from a file (the screen for the finished sentence, and the screen for choosing where to register it as a phrase). The finished-sentence screen opens after the letter board's "Done", and after the steps chosen in order in pattern composition. Their ids start with `@` (`@sentence`, `@sentenceRegister`). `@` is not a character allowed in a screen id ([5](#5-screens)), so they never clash with a file's screen ids or `to`. They are not `builtin` names either, so a file cannot have an entry to them.

The screens of the message board also have ids starting with `@`: the screen to choose the board (`@bbsBoards`, only with two or more boards), the screen that reads the posts (`@bbs`), the screen to choose a phrase to write (`@bbsPhrases`) and the screen to check before writing (`@bbsWrite`). All are entered from a `bbs` panel (the screen to check before writing is also entered from "Write on the board" on the finished-sentence screen). The screen that reads the posts shows up to 4 newest posts large; choosing one by scanning reads it aloud. After them comes "Write a phrase", and the last cell is "Read again". The screen to choose a phrase to write keeps the usual screens followed from home; choosing a phrase makes it the text to write (a red phrase raises the emergency as usual). The screen to check before writing shows the text and "Write" (6.5).

The ids of the steps of pattern composition also start with `@`. Pattern composition starts from a `pattern` panel, and the user chooses the steps What (`@patternWhat`), What to do (`@patternAction`) and How much (`@patternAmount`) in order. The steps When (`@patternWhen`) and Where (`@patternWhere`) open from "Add when" and "Add where" on the finished-sentence screen (`@sentence`) of pattern composition. These step screens can be entered only from inside the app. They are not `builtin` names, so a file cannot have a `builtin` entry to them.

### 8.4 Example

```yaml
format: masumel/1
app: libra
base: libra-standard/1
locale: ja
screens:
  - id: home
    title: ホーム
    panels:
      - { type: screen, to: reply, label: 返事, icon: reply }
      - { type: screen, to: discomfort, label: 不快, icon: discomfort }
      - { type: screen, to: requests, label: 要望, icon: requests }
      - { type: screen, to: homeOther, label: その他, icon: more }
  - id: requests
    title: 要望
    panels:
      - { type: phrase, id: come-here, label: 来てほしい, text: 来てほしいです。, urgent: true }
      - { type: phrase, id: toilet, label: トイレ, text: トイレに行きたいです。, icon: toilet }
      - { type: screen, to: requestsMore, label: その他, icon: more }
```

(This example is only a part. Screens such as `reply` are missing, so it fails the checks as it is. A complete correct file is in [../examples/libra-minimal.yaml](../examples/libra-minimal.yaml).)

## 9. esuna rules

### 9.1 Screen kinds

Every esuna screen must have `kind`. A panel definition can contain the following two kinds.

| kind | Meaning | Numbers allowed in `pos` |
|---|---|---|
| `MAIN` | Main menu. The root screen. Has nowhere to go back to | 1 to 7 |
| `M` | Menu. Holds destinations, values to choose and items that run on the spot | 2 to 7 |

- The file contains exactly one screen of kind `MAIN`.
- Screens of the kinds list (L), reading view (R), player (P, P2) and list of the user's own items (O) are screens whose contents the app builds. They are not written as screens in a panel definition; their entries are written as `builtin`.
- The screens of the message board are also screens whose contents the app builds. Their entry is written as `bbs`. Pressing a `bbs` panel first opens the "Message board" screen (kind M: 2 listen, 3 write). The screen to choose a board (kind M, only with two or more boards, boards placed from cell 2 in order) comes after listen or write. The screen that reads the posts is kind R (the same layout as the SNS posts screen). Writing uses the letter board (kind K: a screen to choose the row and a screen to choose the character; see esuna's docs "9-cell UI fixed layout rules"), and when it is done, the screen to check before writing (kind M: 4 read the text, 5 write) comes next (6.5). In the standard tree, cell 4 of "SNS" (`sns-hub`) has `{ pos: 4, type: bbs, label: 掲示板, boards: [{ id: github-9731ab06, name: 雑談 }] }` (a new destination goes to the smallest free number of the hub).

### 9.2 Positions

- The 9 cells are numbered like a numeric keypad, from 1 at the top left to 9 at the bottom right.

  ```
  1  2  3
  4  5  6
  7  8  9
  ```

- Every panel must have `pos`: 1 to 7 on a `MAIN` screen, 2 to 7 on an `M` screen. 1 (on `M`), 8 and 9 are fixed cells and cannot be written.
- The same `pos` cannot be used twice on one screen.
- A cell whose number is not written is an empty cell (the same as `empty`). Standard trees and the editor also write empty cells as `empty`.
- The order of `panels` does not affect the display. Ordering by `pos` is recommended.
- The meaning of positions (the promise that pressing the same number always does the same kind of thing) follows esuna's document "[9-cell UI fixed layout rules](https://github.com/kako-jun/esuna/blob/main/docs/grid-layout.md)". Only `MAIN` and `M` screens can be written in a panel definition, and both kinds may freely hold destinations, values and operations at 2 to 7 (1 to 7 for `MAIN`).

### 9.3 Not available in esuna

- `urgent`: esuna has no emergency. Writing it is an error.
- `ask`: esuna has no step before conveying. Writing it is an error.
- `keyboard`: esuna's letter board is only for writing on the message board, and it opens from "write" on the message board screen (9.1). An entry to the letter board cannot be written in the file. Writing it is an error.
- `pattern`: esuna has no pattern composition. Writing it is an error.

### 9.4 builtin names

The values allowed for `name` of an esuna `builtin` are:

| name | What it does |
|---|---|
| `novel-list` | Opens the list of Aozora Bunko works |
| `resume-latest-progress` | Continue from before (resumes the most recent item) |
| `hatena-hot` | Opens the list of popular Hatena Bookmark articles |
| `hatena-latest` | Opens the list of newest Hatena Bookmark articles |
| `rss-feeds` | Opens the list of RSS feeds |
| `read-weather` | Reads today's weather |
| `sns-mastodon` | Opens public Mastodon posts |
| `sns-bluesky` | Opens public Bluesky posts |
| `podcast-list` | Opens the list of podcast shows |
| `radio-stations` | Opens the list of radio stations |
| `read-time` | Reads the current time |
| `favorites` | Opens the list of favorites |
| `autoplay-player` | Starts autoplay |
| `timer` | Opens the list of timers |
| `voice-memo` | Opens voice memos |
| `continue-reading` | Opens the list of items to continue |
| `volume` | Switches the volume (the app adds the current value) |
| `next-values` | Reads the guide to the next value |
| `speech-rate-0.5` | Sets the speech rate to 0.5× |
| `speech-rate-0.7` | Sets the speech rate to 0.7× |
| `speech-rate-1` | Sets the speech rate to 1× |
| `speech-rate-1.5` | Sets the speech rate to 1.5× |
| `speech-rate-2` | Sets the speech rate to 2× |
| `caregiver-menu` | Opens the caregiver menu |

The names in this table are used neither as screen ids in the file's `screens` nor in a `screen` panel's `to`. Used there, they could not be told apart from the `builtin` of that name (the action in this table). The app rejects, as an error, a file that uses a name in this table as a screen id or in `to` ([10.4](#104-list-of-checks)).

### 9.5 Example

```yaml
format: masumel/1
app: esuna
base: esuna-standard/1
locale: ja
screens:
  - id: main
    title: メインメニュー
    kind: MAIN
    panels:
      - { pos: 1, type: screen, to: news-hub, label: ニュース }
      - { pos: 2, type: builtin, name: novel-list, label: 青空文庫 }
      - { pos: 3, type: empty }
      - { pos: 4, type: empty }
      - { pos: 5, type: builtin, name: resume-latest-progress, label: 前回の続きから }
      - { pos: 6, type: empty }
      - { pos: 7, type: empty }
  - id: news-hub
    title: ニュース
    kind: M
    panels:
      - { pos: 2, type: builtin, name: hatena-hot, label: はてなブックマーク 人気 }
      - { pos: 3, type: empty }
      - { pos: 4, type: empty }
      - { pos: 5, type: builtin, name: read-weather, label: 今日の天気を読む }
      - { pos: 6, type: empty }
      - { pos: 7, type: empty }
```

(This file has no entry to the caregiver menu, so as it is, the checks report an error (9.6). A complete usable file is in [../examples/esuna-minimal.yaml](../examples/esuna-minimal.yaml).)

### 9.6 Entry to the caregiver menu

In esuna, the entry to the caregiver menu is a panel inside the screen tree (`builtin` `caregiver-menu`). The caregiver menu holds the panel editor and the import of panel definitions. With a file that has no entry, caregivers can no longer open the caregiver menu, so they can neither fix the panels nor import another file.

So at least one `builtin` panel named `caregiver-menu` must be on a screen that can be reached from the root screen. A file without one is an error ([10.4](#104-list-of-checks)). An imported file, the panel definition saved on the device, and a panel definition the editor is about to save all go through the same check. If the entry is removed in the editor, saving shows the reason as an error and does not save.

The entry may be on any cell of any screen. There may be more than one.

## 10. Checks the app performs

### 10.1 When to check

The app **always** checks a panel definition when it loads it. All of the following go through the same checks:

- an imported file;
- the panel definition saved on the device (every time the app starts);
- the app's standard tree.

### 10.2 Order and severity

Checks run in this order:

1. Can it be read as YAML?
2. Does it match the JSON Schema (`schema/masumel-1.schema.json`)?
3. Does it follow the rules in 10.4 that the schema cannot express?

Findings are split into **errors** and **warnings**.

| Severity | What the app does |
|---|---|
| Error | Does not load the file at all. Keeps the panel definition in use (if the panel definition saved on the device has an error, the app opens with the standard tree) |
| Warning | Loads the file. Panels with a warning are handled as the table in 10.4 says |

The app collects every error and warning and returns them all. It does not stop at the first one.

The one exception is the check for esuna's entry to the caregiver menu (9.6): it runs only when no other check found an error. Whether a screen can be reached from the root screen can be decided only once the screen tree can be built. So a file with other errors does not get this error even when it has no entry (it appears on the next check, after the other errors are fixed). The entry check is the last check, and when it finds an error, checking ends there.

### 10.3 Result messages

The app returns the results as **sentences that can be read aloud**. Each sentence says where (the place) and why it is wrong (the reason). The raw output of a schema validator (such as JSON paths) is not shown as it is.

- The place is given by the screen's title and id and the panel's position. In libra the position is "the n-th panel" (counting the first item of `panels` as 1st). In esuna it is "cell n" (`pos`).
- The reason says what differs from the rules and how to make it correct.

Examples (translated from Japanese):

- "Screen 'Requests' (requests), 3rd panel: the destination screen requestsMore is not in this file."
- "Screen 'Home' (home): there are 5 panels. Home can hold at most 4 panels — 8 cells in total with the 4 fixed cells."
- "Screen 'SNS' (sns-hub), cell 1: cell 1 is the fixed 'Back' cell, so no panel can be placed there. Use cells 2 to 7."
- "Screen 'More' (homeOther), 2nd panel: there is no panel type phrse. Use one of phrase, screen, keyboard, pattern, builtin, empty."
- "The file format is not masumel/1. This app can read masumel/1."

### 10.4 List of checks

Rules marked "Yes" in the "Schema" column can also be checked by the schema. Rules marked "No" are checked only by the app.

| Rule | Severity | Schema |
|---|---|---|
| `format` is `masumel/1` | Error | Yes |
| `app` is `libra` or `esuna` | Error | Yes |
| Required keys are present; no undefined keys | Error | Yes |
| A panel's `type` is one of the 7 kinds | Error | Yes |
| The app name in `base` equals `app` | Error | Yes |
| Screen ids are unique within the file | Error | No |
| The screen in a `screen` panel's `to` is in the same file | Error | No |
| A screen id is not a `builtin` name of the app in `app` (8.3, 9.4) | Error | Yes |
| A `screen` panel's `to` is not a `builtin` name of the app in `app` (8.3, 9.4); such a screen is entered through `builtin` (libra's letter board through `keyboard`) | Error | Yes |
| A root screen exists (`home` in libra; exactly one `MAIN` in esuna) | Error | Yes |
| No `screen` panel points to the root screen | Error | No |
| No screen other than the root is pointed to by two or more `screen` panels | Error | No |
| Every screen can be reached from the root screen | Warning (unreachable screens are not used) | No |
| A `phrase`'s `id` is unique within its screen | Error | No |
| A `bbs` panel has 1 to 6 boards (6.4) | Error | Yes |
| A board of a `bbs` panel has only `id` and `name`, `id` has the form of a public id, and `name` is not empty (6.4) | Error | Yes |
| Board `id`s are unique within a `bbs` panel (6.4) | Error | No |
| A `builtin`'s `name` is in the name list of the app in `app` (8.3, 9.4) or is a reserved name (7.1) | Error | Yes |
| A `builtin`'s `name` is a reserved name (a fixed-cell role) | Warning (the panel with the reserved name is ignored) | No |
| The value of `ask` is a step name of the app in `app` (`painIntensity` in libra) | Error | Yes |
| The app knows the `icon` name | Warning (shown without a picture) | No |
| The app has the `locale` language | Error | No |
| The app knows the standard tree in `base` | Warning ("panels added to the standard" cannot be offered) | No |
| `base` is not a newer version than every standard tree of the same name that the app knows (12.2) | Warning (the app says the file was made with a newer version of the app; "panels added to the standard" cannot be offered; with this warning, the "knows" warning above is not given) | No |
| libra: no `kind` on screens and no `pos` on panels | Error | Yes |
| libra: at most 4 panels on Home and at most 6 on other screens | Error | Yes |
| libra: only caregivers can add or remove `urgent` | App rule (not a file check) | No |
| esuna: `kind` (`MAIN` or `M`) on screens and `pos` on panels | Error | Yes |
| esuna: `pos` is 1 to 7 on `MAIN` and 2 to 7 on `M` | Error | Yes |
| esuna: the same `pos` is not used twice on one screen | Error | Yes |
| esuna: no `urgent`, `ask`, `keyboard` or `pattern` | Error | Yes |
| esuna: at least one entry to the caregiver menu (`builtin` `caregiver-menu`) on a screen reachable from the root screen (9.6) | Error | No |

Names of screens whose contents the app builds cannot be used as screen ids or in `to`, so that screens such as libra's `emergencyRelease` can be entered only through the entries the app provides (`builtin`; libra's letter board through `keyboard`). The same applies to names such as esuna's `timer`: used as a screen id or in `to`, it could not be told apart from the `builtin` of that name.

## 11. Saving, exporting and importing

- The app saves a panel definition as the **whole tree**, not as differences from the standard tree.
- The saved file's `base` holds the name and version of the standard tree it was made from.
- Panel definitions and settings are exported and imported as **separate files**. Settings such as scanning speed, text size and voice are not part of a panel definition.
- Importing uses only a file that passes the checks in section 10. If there is an error, the app keeps the current panel definition and returns the result messages.

### 11.1 The editor (caregiver menu)

Both apps put an editor that looks and works the same in their caregiver menu. The parts are `masumel/editor` in this repository; an app only passes its own rules (names of the fixed cells, panels that cannot be changed, the checks, how to save, and so on).

The flow:

1. Choose the screen to fix from the list of screens. The list is the tree followed from the root screen through `screen` panels, indented by depth under the root screen.
2. The panels of the chosen screen appear in the order of their positions: in libra, the fixed cells and then the panels in order; in esuna, cells 1 to 9. Fixed cells are shown in grey and cannot be pressed.
3. Choose a panel to change its name, sentence or kind; move it forward or back (libra swaps it with the next panel, esuna with the cell of the next number); or remove it (in esuna the cell becomes an empty cell).
4. Add a new panel to a screen with room. In esuna, choose an empty cell and the panel goes there.
5. Press Save. Before saving, the file goes through the checks in section 10. If there is an error, the editor shows the reasons and does not save. Warnings are shown, and the file can still be saved.

Rules:

- **Panels that cannot be changed.** In the file they stay ordinary panels with no mark. The app decides which panels cannot be changed; the editor shows them in grey like the fixed cells, and they cannot be changed, moved or removed (example: "Continue", "Stop" and "Change" on libra's reply screen). Other panels are not swapped with them either. Such a panel cannot be removed directly, and it cannot be removed together with a screen either: a `screen` panel cannot be removed when the screen it goes to, or a screen under that screen, has a panel that cannot be changed. The editor does not show "Remove" for such a `screen` panel and says why it cannot be removed (example: "Reply" on libra's Home cannot be removed, because the reply screen has "Continue", "Stop" and "Change").
- **The red flag (libra's `urgent`).** A switch appears when a phrase is opened. The editor is only in the caregiver menu, so only caregivers can set or clear it (8.2).
- **Kinds that can be added.** The app decides. libra can add `phrase`, `screen`, `keyboard`, `pattern` and `bbs`, and cannot add `builtin` (many `builtin` names overlap in role with fixed cells or other entries; 8.3). Adding a `screen` panel also makes the empty screen it goes to (with an id that does not clash, such as `screen-1`). A new `phrase` gets an id such as `custom-1` that does not clash with the phrases on that screen. An app that can add `builtin` decides which features can be chosen and passes them to the editor. When a `builtin` panel is opened, the editor shows a "Feature it runs when pressed" field, where the feature (`name`) is chosen. A new `builtin` panel gets the first of those features that is not yet in the file, and its name becomes that feature's name. When every feature that can be chosen is already in the file, it gets the first feature that can be chosen (so two panels run the same feature; it can be chosen again later). For a panel whose current feature is not among those that can be chosen (for example, one from an imported file), the field shows the current feature first, by its `name`, with a note that it is not in the list of features that can be chosen. When the feature is chosen again and the panel's name is still the previous feature's name or empty, the name becomes the new feature's name. A name the caregiver wrote is kept.
- **Boards of the message board (`bbs`).** An app that can add `bbs` passes the boards it knows (the boards of the standard tree) to the editor. A new `bbs` panel has all the boards passed (but at most 6: when the app passes more than 6, it has only the first 6). When a `bbs` panel is opened, a "Boards to read" field lists the current boards and the boards the app knows that are not there now, and they can be put in or taken off (a board put in is added at the end; the last one cannot be taken off; with 6 boards, no other board can be put in until one is taken off). A current board the app does not know (for example, one from an imported file) has a note that the app does not know it. The editor does not change a board's `id` or `name` (the owner creates boards on the server; caregivers do not; 6.4).
- **What removing removes.** Removing a `screen` panel also removes the screen it goes to and the screens under that screen. Before removing, the editor says how many screens go with it.
- **Changing the kind.** The name stays. A `screen` panel whose screen has panels cannot change its kind (remove the panels of that screen first).
- **Pictures (`icon`).** Changing the name of a panel with a picture removes the picture (the picture would no longer match the words).
- **Reset to standard.** There are two: "Reset this screen to standard" for each screen, and "Reset all screens to standard". Resetting a screen makes its panels the same as in the standard tree, adds from the standard tree the screens it goes to that are not in the file, and removes screens that can no longer be reached. Resetting all removes the saved panel definition and opens the standard tree.
- **Panels added to the standard.** When the file's `base` has the same name as the current standard tree and an older version, a list appears under the list of screens (12.2). When the version is the same, newer or cannot be read, the list does not appear (so that "Checked" never makes `base` older).
- **Unused screens.** Screens that cannot be reached from the root screen (an imported file may have them) do not appear on the panel screens (a warning in section 10). The editor says how many there are, and "Remove unused screens" removes them with their panels.

### 11.2 Importing a shared file

Besides moving to a new device, panel definition files are given to family members or other users, or written by an AI agent for a user. The app imports such a file on the data tab of the caregiver menu. The flow is the same in both apps.

1. When a file is chosen, the app runs the checks in section 10. If there is an error, the app keeps the current panel definition and shows the result messages. When there are many result messages, the app may show only the first ones and say how many more there are. A file for the other app (a different `app`) is stopped first, and the app says which app the file is for.
2. If there is no error, the app asks for confirmation before replacing anything. The confirmation says:
   - The file's name and who made it (`title` and `author` in `meta`, only when written).
   - Which language's panels are replaced (`locale`).
   - The standard tree it was made from (`base`), and how it relates to the app's standard tree (the table below).
   - The number of screens and panels: the screens that can be reached from the root screen, and the panels other than empty cells on those screens.
   - What changes from the current panel definition of the same language: the number of screens added, screens removed, and screens whose contents (title, kind, panels) change. Screens are matched by id, and only screens that can be reached from the root screen are compared on both sides. When everything is the same, the app says so.
   - The warnings of the checks.
3. Choosing "Yes" replaces the panel definition of that language with the file's contents and saves it. Choosing "No" changes nothing. So that nothing is replaced by mistake, "No" is selected when the confirmation appears.
4. If saving fails, the app keeps the current panel definition and says that it could not save.

Importing does not change settings (scanning speed, text size, voice and so on; the start of section 11). The app does not fix the contents of a user file on its own either (for example, `base` is saved as written in the file).

What differs by how `base` relates to the app's standard tree:

| Relation | What the app does |
|---|---|
| Same name, same version | The confirmation says the file is the same version as the current standard tree |
| Same name, the file's version is older | The file can be imported. The confirmation says that after importing, "panels added to the standard" (11.1, 12.2) appears in the editor, where new panels can be chosen and added |
| Same name, the file's version is newer than every version the app knows | A warning (10.4). The file can be imported. The app says the file was made with a newer version of the app, that "panels added to the standard" cannot be offered, and that importing after updating the app compares correctly. A file that uses kinds or names added in the newer version fails the checks in section 10 and cannot be imported (12.1) |
| A version the app does not know (and not newer) | A warning (10.4) |

The summary and the changes in the confirmation are counted by `summarizeMasumel` and `compareMasumel` in this repository (`src/summary.ts`), and the relation of `base` is found by `baseRelation` (`src/base.ts`). Both apps use the same functions. The app turns them into sentences (10.3).

## 12. Versions

### 12.1 Format version (`format`)

- The current version is `masumel/1`. There is no earlier form.
- An app loads only files of versions it can read. Any other version is an error.
- The format number goes up when the meaning of a correct `masumel/1` file changes, or when a correct file becomes incorrect. **Adding** panel kinds, keys, `builtin` names or `ask` step names does not raise the number. If an app made before such an addition reads a file made after it, the unknown kind or name is an error, and the app returns the reason as in 10.3.

### 12.2 Standard tree version (`base`)

- A standard tree has a name of the form `<app>-standard/<version>` (today `libra-standard/4` and `esuna-standard/3`; `libra-standard/2` is `libra-standard/1` with a "My words" screen (`myPhrases`) added to Home's "More" screen, `libra-standard/3` is `libra-standard/2` with the entry to pattern composition, `{ type: pattern, label: 文を作る }`, added at the end of "My words", `libra-standard/4` is `libra-standard/3` with the entry to the message board (`bbs`) added at the end of "My words", `esuna-standard/2` is `esuna-standard/1` with the entry to the message board (`bbs`) added at cell 4 of "SNS", and `esuna-standard/3` is `esuna-standard/2` with the help feature description changed to say that posts can also be written on the message board; its screens and panels are the same as `esuna-standard/2`). When the contents of a standard tree change, its version goes up.
- A user file's `base` is the name and version of the standard tree at the time the user file was made.
- When the app's standard tree is newer than a file's `base`, the app shows "panels added to the standard" in the caregiver menu, and lets the caregiver add the chosen panels to the file. The app never rewrites a user file on its own.
- When a file's `base` is a newer version than every standard tree of the same name that the app knows (a file made with a newer version of the app), the app gives a warning (10.4) and says that the file was made with a newer version of the app. It still loads the file. It does not show "panels added to the standard".
- "Panels added to the standard" are panels that the current standard tree has and the user file does not. Whether two panels are the same panel is decided by this key:

  | Panel kind | Key |
  |---|---|
  | `phrase` | screen id and `id` |
  | `screen` | `to` (id of the screen it goes to) |
  | `keyboard`, `pattern`, `bbs` | screen id and kind |
  | `builtin` | `name` |
  | `empty` | no key (not shown) |

- Panels inside a screen that the user file does not have (say, screen A) are not shown one by one. The `screen` panel that goes to screen A is shown as one item; adding it also adds screen A and the screens under screen A from the standard tree (a screen whose id is already in the file is not added).
- When the caregiver has checked the list (pressed "Checked"), the file's `base` becomes the name and version of the current standard tree.

## 13. Planned additions

The message board (`bbs`) has been added in a form where the file holds the entry panel and the list of boards (6.2, 6.4; masumel 1.3.0). Writing on the message board has been added without changing the file format (6.5; masumel 1.4.0). Voice posts are not handled yet.

Pattern composition (`pattern`) has been added in a form where the file holds only the entry panel (6.2). Whether the steps, options and sentence templates can be written in the file (so that caregivers can change the options) will be decided in a later version.

## 14. Open questions

- **How libra draws builtin panels.** Among the names in 8.3, `urgentDetail` overlaps with the fixed cell "Emergency", `letters` with `keyboard`, `painIntensity` with `ask`, and `morse` with the Morse entry inside the letter board. The editor cannot add `builtin` panels (11.1). For an imported file that has them, today's libra draws only `letters`, as the entry to the letter board, and warns about the others without drawing them. Whether to make this part of the specification is not decided yet.
- **Length limits.** Limits on the length of `label`, `text` and `title` are not decided yet.
