// 編集画面の言葉(日本語と英語)。両アプリで同じ言葉を出す(同じ見た目・同じ操作。設計 §4.6)。
// 文は「。」で終わり、ボタンや見出しのような短い名前には句読点を付けない。
import type { PanelType } from '../types.js'

export interface EditorMessages {
  /** 編集画面全体の読み上げ名 */
  editor: string
  /** 編集画面のいちばん上の説明 */
  lead: string
  unsaved: string
  savedNow: string
  saveFailed: string
  save: string
  discard: string
  discardWarning: string
  discardConfirm: string
  cancel: string
  /** 保存しようとしたが、エラーがあって保存しなかったとき */
  notSaved: string
  errorsTitle: string
  warningsTitle: string
  screensTitle: string
  screensLead: string
  /** 画面の一覧の 1 行の、パネルの数(n 個、上限 max 個) */
  panelCount: (n: number, max: number) => string
  /** 画面の一覧の 1 行の読み上げ名(道順と、パネルの数) */
  screenButton: (path: string, count: string) => string
  /** どの画面からも進めない画面があるときの説明 */
  unreachableNote: (n: number) => string
  removeUnreachable: string
  removeUnreachableWarning: (n: number) => string
  removeUnreachableConfirm: string
  resetAll: string
  resetAllWarning: string
  resetAllConfirm: string
  backToScreens: string
  screenHeading: (title: string) => string
  screenTitleField: string
  fixedTag: string
  lockedTag: string
  urgentTag: string
  emptyCell: string
  /** esuna: マスの番号 */
  cellNumber: (pos: number) => string
  /** libra: 並びの番号 */
  orderNumber: (n: number) => string
  freeCells: (n: number) => string
  full: string
  addPanel: string
  addHere: string
  moveUp: string
  moveDown: string
  open: string
  resetScreen: string
  resetScreenWarning: string
  resetScreenConfirm: string
  addTitle: string
  addLead: string
  types: Record<PanelType, string>
  typeHelp: Record<PanelType, string>
  backToPanels: (title: string) => string
  panelHeading: string
  typeField: string
  typeLockedScreen: string
  /** builtin のパネルの、機能を選ぶ欄の名前 */
  builtinField: string
  /** 今の機能が、アプリの選べる一覧に無いときの、その機能の出し方(name は仕様 8.3・9.4 の名前) */
  builtinUnlisted: (name: string) => string
  /** bbs のパネルの、読む板を選ぶ欄の名前 */
  boardsField: string
  /** 読む板を選ぶ欄の説明 */
  boardsHint: string
  /** 今の板が、アプリの知っている板に無いときの、その板の出し方 */
  boardUnlisted: (name: string) => string
  /** 板が 1 つだけのとき、外せない理由 */
  boardLastNote: string
  /** 板が上限まであるとき、ほかの板を入れられない理由 */
  boardMaxNote: (max: number) => string
  labelField: string
  labelHint: string
  labelMissing: string
  textField: string
  textMissing: string
  urgentField: string
  urgentNote: string
  iconNote: string
  lockedNote: string
  openTarget: (title: string) => string
  remove: string
  removeWarning: string
  removeWarningScreens: (n: number) => string
  removeConfirm: string
  /** 下の画面へ進むパネルを、行き先かその下に変えられないパネルがあるので消せないとき */
  removeLockedScreen: string
  additionsTitle: string
  additionsLead: (base: string, standard: string) => string
  additionsNone: string
  additionItem: (path: string, label: string) => string
  additionScreens: (n: number) => string
  addAddition: string
  /** 「足す」の読み上げ名(どこに何を足すか) */
  addAdditionFor: (item: string) => string
  additionFull: string
  additionsDone: string
}

const ja: EditorMessages = {
  editor: 'パネルの編集',
  lead: '画面を選んで、パネルの名前・伝える文・並びを直します。直したら「保存」を押してください。保存するまで、パネルの画面は変わりません。',
  unsaved: '保存していない変更があります。',
  savedNow: '保存しました。パネルの画面に出ています。',
  saveFailed: '保存できませんでした。今のパネルは変わっていません。',
  save: '保存',
  discard: '変更を捨てる',
  discardWarning:
    '保存していない変更を全部捨てて、保存してあるパネルに戻します。よければもう一度押してください。',
  discardConfirm: 'もう一度押すと変更を捨てる',
  cancel: 'やめる',
  notSaved:
    '下の理由があるので、保存しませんでした。直してから、もう一度「保存」を押してください。',
  errorsTitle: '保存できない理由',
  warningsTitle: '注意（このまま保存できます）',
  screensTitle: '画面の一覧',
  screensLead: '直したい画面を選んでください。字下げは、いちばん上の画面からの階層です。',
  panelCount: (n, max) => `パネル ${n} / ${max}`,
  screenButton: (path, count) => `${path}（${count}）`,
  unreachableNote: (n) =>
    `どの画面からも進めない画面が ${n} 個あります。パネルの画面には出ません。`,
  removeUnreachable: '使われていない画面を消す',
  removeUnreachableWarning: (n) =>
    `どの画面からも進めない画面（${n} 個）を、中のパネルごと消します。よければもう一度押してください。`,
  removeUnreachableConfirm: 'もう一度押すと使われていない画面を消す',
  resetAll: '全部の画面を標準に戻す',
  resetAllWarning:
    'この言語の全部の画面が、アプリの標準のパネルに戻ります。足した言葉や画面も消えます。戻すと、すぐに保存します。元に戻せません。よければもう一度押してください。',
  resetAllConfirm: 'もう一度押すと全部の画面を標準に戻す',
  backToScreens: '画面の一覧へ戻る',
  screenHeading: (title) => `画面「${title}」のパネル`,
  screenTitleField: '画面の名前',
  fixedTag: '固定',
  lockedTag: '変えられない',
  urgentTag: '押すと緊急',
  emptyCell: '空きマス',
  cellNumber: (pos) => `${pos} 番`,
  orderNumber: (n) => `${n} 番目`,
  freeCells: (n) => `空きは ${n} マスです。`,
  full: 'この画面はいっぱいです。パネルを足すには、どれかを消してください。',
  addPanel: 'パネルを足す',
  addHere: 'ここにパネルを足す',
  moveUp: '前へ',
  moveDown: '後ろへ',
  open: '開く',
  resetScreen: 'この画面を標準に戻す',
  resetScreenWarning:
    'この画面のパネルが、アプリの標準のパネルに戻ります。この画面で足した言葉や、足した画面への入口は消えます。よければもう一度押してください。',
  resetScreenConfirm: 'もう一度押すとこの画面を標準に戻す',
  addTitle: '足すパネルの種類を選ぶ',
  addLead: '種類を選ぶと、新しいパネルを直す画面に進みます。',
  types: {
    phrase: '定型文',
    screen: '下の画面',
    keyboard: '文字盤',
    pattern: 'パターン作文',
    bbs: '掲示板',
    builtin: 'アプリの機能',
    empty: '空きマス',
  },
  typeHelp: {
    phrase: '押すと、決まった文を伝えます。',
    screen: '押すと、新しい画面へ進みます。進んだ先の画面にも、パネルを置けます。',
    keyboard: '押すと、文字盤を開きます。',
    pattern: '押すと、言葉を順に選んで文を作る画面を開きます。',
    bbs: '押すと、掲示板の新しい投稿を読む画面を開きます。',
    builtin: '押すと、アプリの機能を動かします。',
    empty: '何も置かないマスです。押しても何も起きません。',
  },
  backToPanels: (title) => `画面「${title}」のパネルへ戻る`,
  panelHeading: 'パネルを直す',
  typeField: 'パネルの種類',
  typeLockedScreen:
    '行き先の画面にパネルがあるので、種類を変えられません。種類を変えるには、先に行き先の画面のパネルを消してください。',
  builtinField: '押したときに動く機能',
  builtinUnlisted: (name) => `${name}（選べる一覧に無い機能）`,
  boardsField: '読む板',
  boardsHint: '押したときに読める板です。板が 2 つ以上あると、先に板を選ぶ画面が出ます。',
  boardUnlisted: (name) => `${name}（アプリが知らない板）`,
  boardLastNote: '板が 1 つだけなので、外せません。',
  boardMaxNote: (max) =>
    `板は ${max} つまでです。ほかの板を入れるには、先にどれかを外してください。`,
  labelField: '表示名',
  labelHint: 'パネルに出る短い名前です。',
  labelMissing: '表示名を書いてください。',
  textField: '伝える文',
  textMissing: '伝える文を書いてください。',
  urgentField: '押すと緊急になる（赤いパネル）',
  urgentNote: '押すと緊急になります。',
  iconNote: '絵が付いています。表示名を変えると外れます。',
  lockedNote: 'このパネルは、変えることも、動かすことも、消すこともできません。',
  openTarget: (title) => `行き先の画面「${title}」を開く`,
  remove: '消す',
  removeWarning: 'このパネルを消します。よければもう一度押してください。',
  removeWarningScreens: (n) =>
    `このパネルを消すと、行き先の画面と、行き先の下にある画面（全部で ${n} 個）も、中のパネルごと消えます。よければもう一度押してください。`,
  removeConfirm: 'もう一度押すと消す',
  removeLockedScreen:
    '行き先の画面か、行き先の下にある画面に、変えられないパネルがあるので、このパネルは消せません。',
  additionsTitle: '標準に増えたパネル',
  additionsLead: (base, standard) =>
    `このパネルは、アプリの標準のパネルの古い版（${base}）から作られています。今の標準（${standard}）に増えたパネルを、選んで足せます。足し終えたら「確かめた」を押してください。この一覧が閉じます。`,
  additionsNone: '足せるパネルはありません。',
  additionItem: (path, label) => `${path} に「${label}」`,
  additionScreens: (n) => `中の画面 ${n} 個もいっしょに足します。`,
  addAddition: '足す',
  addAdditionFor: (item) => `${item}を足す`,
  additionFull: '画面がいっぱいなので足せません。',
  additionsDone: '確かめた（一覧を閉じる）',
}

const en: EditorMessages = {
  editor: 'Panel editor',
  lead: 'Choose a screen and fix the names, sentences and order of its panels. When you are done, press Save. The panel screens do not change until you save.',
  unsaved: 'There are changes that are not saved.',
  savedNow: 'Saved. The panel screens show it now.',
  saveFailed: 'Could not save. The current panels have not changed.',
  save: 'Save',
  discard: 'Discard changes',
  discardWarning:
    'All changes that are not saved are thrown away, and the saved panels come back. If that is OK, press again.',
  discardConfirm: 'Press again to discard',
  cancel: 'Cancel',
  notSaved: 'Not saved, for the reasons below. Fix them, then press Save again.',
  errorsTitle: 'Why it cannot be saved',
  warningsTitle: 'Notes (it can be saved as it is)',
  screensTitle: 'Screens',
  screensLead: 'Choose the screen to fix. The indent shows how deep it is under the top screen.',
  panelCount: (n, max) => `Panels ${n} / ${max}`,
  screenButton: (path, count) => `${path} (${count})`,
  unreachableNote: (n) =>
    n === 1
      ? '1 screen cannot be reached from any screen. It does not appear on the panel screens.'
      : `${n} screens cannot be reached from any screen. They do not appear on the panel screens.`,
  removeUnreachable: 'Remove unused screens',
  removeUnreachableWarning: (n) =>
    `The screens that cannot be reached (${n}) are removed with their panels. If that is OK, press again.`,
  removeUnreachableConfirm: 'Press again to remove unused screens',
  resetAll: 'Reset all screens to standard',
  resetAllWarning:
    'Every screen in this language goes back to the standard panels of the app. Added words and screens are removed too. It is saved right away and cannot be undone. If that is OK, press again.',
  resetAllConfirm: 'Press again to reset all screens',
  backToScreens: 'Back to the screens',
  screenHeading: (title) => `Panels of the screen "${title}"`,
  screenTitleField: 'Screen name',
  fixedTag: 'Fixed',
  lockedTag: 'Cannot change',
  urgentTag: 'Emergency',
  emptyCell: 'Empty cell',
  cellNumber: (pos) => `No. ${pos}`,
  orderNumber: (n) => `No. ${n}`,
  freeCells: (n) => (n === 1 ? '1 cell is free.' : `${n} cells are free.`),
  full: 'This screen is full. To add a panel, remove one first.',
  addPanel: 'Add a panel',
  addHere: 'Add a panel here',
  moveUp: 'Move up',
  moveDown: 'Move down',
  open: 'Open',
  resetScreen: 'Reset this screen to standard',
  resetScreenWarning:
    'The panels of this screen go back to the standard panels of the app. Words added on this screen, and the ways into added screens, are removed. If that is OK, press again.',
  resetScreenConfirm: 'Press again to reset this screen',
  addTitle: 'Choose the kind of panel to add',
  addLead: 'After you choose, the new panel opens so you can fill it in.',
  types: {
    phrase: 'Phrase',
    screen: 'Screen below',
    keyboard: 'Letter board',
    pattern: 'Build a sentence',
    bbs: 'Message board',
    builtin: 'App feature',
    empty: 'Empty cell',
  },
  typeHelp: {
    phrase: 'Pressing it says a fixed sentence.',
    screen: 'Pressing it goes to a new screen. You can put panels on that screen too.',
    keyboard: 'Pressing it opens the letter board.',
    pattern: 'Pressing it opens the screens that build a sentence from words chosen in order.',
    bbs: 'Pressing it opens a screen to read the newest posts of the message board.',
    builtin: 'Pressing it runs a feature of the app.',
    empty: 'Nothing is placed here. Pressing it does nothing.',
  },
  backToPanels: (title) => `Back to the panels of "${title}"`,
  panelHeading: 'Fix the panel',
  typeField: 'Kind of panel',
  typeLockedScreen:
    'The screen it goes to has panels, so its kind cannot change. To change it, remove the panels of that screen first.',
  builtinField: 'Feature it runs when pressed',
  builtinUnlisted: (name) => `${name} (not in the list of features)`,
  boardsField: 'Boards to read',
  boardsHint:
    'The boards you can read when you press it. With two or more boards, a screen to choose the board comes first.',
  boardUnlisted: (name) => `${name} (a board the app does not know)`,
  boardLastNote: 'This is the only board, so it cannot be taken off.',
  boardMaxNote: (max) =>
    `A panel can have up to ${max} boards. To add another board, take one off first.`,
  labelField: 'Name',
  labelHint: 'The short name shown on the panel.',
  labelMissing: 'Write a name.',
  textField: 'Sentence to say',
  textMissing: 'Write the sentence to say.',
  urgentField: 'Pressing it raises an emergency (red panel)',
  urgentNote: 'Pressing it raises an emergency.',
  iconNote: 'It has a picture. Changing the name removes the picture.',
  lockedNote: 'This panel cannot be changed, moved or removed.',
  openTarget: (title) => `Open the screen "${title}"`,
  remove: 'Remove',
  removeWarning: 'This panel will be removed. If that is OK, press again.',
  removeWarningScreens: (n) =>
    `Removing this panel also removes the screen it goes to and the screens under it (${n} in all), with their panels. If that is OK, press again.`,
  removeConfirm: 'Press again to remove',
  removeLockedScreen:
    'This panel cannot be removed, because the screen it goes to, or a screen under it, has a panel that cannot be changed.',
  additionsTitle: 'Panels added to the standard',
  additionsLead: (base, standard) =>
    `These panels were made from an older version of the standard panels (${base}). You can choose and add panels that the current standard (${standard}) has added. When you are done, press "Checked" to close this list.`,
  additionsNone: 'There are no panels to add.',
  additionItem: (path, label) => `"${label}" on ${path}`,
  additionScreens: (n) =>
    n === 1 ? 'Its screen is added too.' : `Its ${n} screens are added too.`,
  addAddition: 'Add',
  addAdditionFor: (item) => `Add ${item}`,
  additionFull: 'The screen is full, so it cannot be added.',
  additionsDone: 'Checked (close the list)',
}

/** 言語の言葉。持っていない言語は日本語 */
export function editorMessages(locale: string): EditorMessages {
  return locale === 'en' ? en : ja
}
