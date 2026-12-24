// 編集画面の言葉(日本語と英語)。両アプリで同じ言葉を出す(同じ見た目・同じ操作。設計 §4.6)。
// 説明文は置かない(読まなくても分かる作りにする)。短い名前だけを持ち、句読点は付けない。
import type { PanelType } from '../types.js'

export interface EditorMessages {
  /** 編集画面全体の読み上げ名 */
  editor: string
  /** 下書きを保存する */
  confirm: string
  /** 下書きを捨てる */
  discard: string
  discardConfirm: string
  /** 保存できなかったとき */
  saveFailed: string
  cancel: string
  done: string
  /** 一覧の残りの数(ほか n 件) */
  more: (n: number) => string
  screenTitleField: string
  /** 固定マスの戻るの読み上げ名 */
  up: string
  add: string
  emptyCell: string
  open: string
  openFor: (label: string) => string
  move: string
  moveHere: string
  remove: string
  removeConfirm: string
  removeScreensConfirm: (n: number) => string
  removeUnreachable: (n: number) => string
  removeUnreachableConfirm: string
  reset: string
  resetScreen: string
  resetAll: string
  resetDo: string
  additions: (n: number) => string
  additionSkip: string
  /** 増えたパネルが 2 件以上のとき(残り全部に効く) */
  additionSkipAll: string
  additionDo: string
  additionFull: string
  previousPage: string
  nextPage: string
  fileSave: string
  fileLoad: string
  fileLoadDo: string
  fileSaved: (name: string) => string
  fileLoaded: string
  fileReadFailed: string
  changedCell: string
  /** 読み込むと、確定していない変更が消える */
  draftLost: string
  removedScreen: string
  types: Record<PanelType, string>
  typeField: string
  builtinField: string
  /** 今の機能が、アプリの選べる一覧に無いときの、その機能の出し方(name は仕様 8.3・9.4 の名前) */
  builtinUnlisted: (name: string) => string
  boardsField: string
  boardUnlisted: (name: string) => string
  labelField: string
  textField: string
  urgentField: string
  urgentTag: string
}

const ja: EditorMessages = {
  editor: 'パネルの編集',
  confirm: '確定',
  discard: '取り消す',
  discardConfirm: '本当に取り消す',
  saveFailed: '保存できませんでした',
  cancel: 'やめる',
  done: '完了',
  more: (n) => `ほか ${n} 件`,
  screenTitleField: '画面の名前',
  up: '戻る',
  add: '追加',
  emptyCell: '空き',
  open: '開く',
  openFor: (label) => `${label} を開く`,
  move: '移動',
  moveHere: 'ここへ',
  remove: '消す',
  removeConfirm: '本当に消す',
  removeScreensConfirm: (n) => `中の ${n} 画面も消す`,
  removeUnreachable: (n) => `使わない画面を消す ${n}`,
  removeUnreachableConfirm: '本当に消す',
  reset: '標準に戻す',
  resetScreen: 'この画面を戻す',
  resetAll: 'すべての画面を戻す',
  resetDo: '戻す',
  additions: (n) => `増えたパネル ${n}`,
  additionSkip: '今後出さない',
  additionSkipAll: 'すべて今後出さない',
  additionDo: '足す',
  additionFull: 'いっぱいです',
  previousPage: '前へ',
  nextPage: '次へ',
  fileSave: 'ファイルに保存',
  fileLoad: '読み込む',
  fileLoadDo: '読み込む',
  fileSaved: (name) => `保存: ${name}`,
  fileLoaded: '読み込みました',
  fileReadFailed: 'ファイルを読めませんでした',
  changedCell: '変わる',
  draftLost: '確定していない変更は消えます',
  removedScreen: 'なくなる画面',
  types: {
    phrase: '定型文',
    screen: '下の画面',
    keyboard: '文字盤',
    pattern: 'パターン作文',
    bbs: '掲示板',
    builtin: 'アプリの機能',
    empty: '空き',
  },
  typeField: '種類',
  builtinField: '機能',
  builtinUnlisted: (name) => `${name}（一覧に無い機能）`,
  boardsField: '読む板',
  boardUnlisted: (name) => `${name}（知らない板）`,
  labelField: '名前',
  textField: '伝える文',
  urgentField: '赤フラグ（緊急）',
  urgentTag: '緊急',
}

const en: EditorMessages = {
  editor: 'Panel editor',
  confirm: 'Apply',
  discard: 'Undo',
  discardConfirm: 'Really undo',
  saveFailed: 'Could not save',
  cancel: 'Cancel',
  done: 'Done',
  more: (n) => `${n} more`,
  screenTitleField: 'Screen name',
  up: 'Back',
  add: 'Add',
  emptyCell: 'Empty',
  open: 'Open',
  openFor: (label) => `Open ${label}`,
  move: 'Move',
  moveHere: 'Here',
  remove: 'Remove',
  removeConfirm: 'Really remove',
  removeScreensConfirm: (n) => (n === 1 ? 'Remove its screen too' : `Remove ${n} screens too`),
  removeUnreachable: (n) => `Remove unused screens ${n}`,
  removeUnreachableConfirm: 'Really remove',
  reset: 'Reset',
  resetScreen: 'Reset this screen',
  resetAll: 'Reset all screens',
  resetDo: 'Reset',
  additions: (n) => `New panels ${n}`,
  additionSkip: 'Do not show again',
  additionSkipAll: 'Never show any',
  additionDo: 'Add',
  additionFull: 'Full',
  previousPage: 'Previous',
  nextPage: 'Next',
  fileSave: 'Save to file',
  fileLoad: 'Load',
  fileLoadDo: 'Load',
  fileSaved: (name) => `Saved: ${name}`,
  fileLoaded: 'Loaded',
  fileReadFailed: 'Could not read the file',
  changedCell: 'changes',
  draftLost: 'Unapplied changes will be lost',
  removedScreen: 'Screen removed',
  types: {
    phrase: 'Phrase',
    screen: 'Screen below',
    keyboard: 'Letter board',
    pattern: 'Build a sentence',
    bbs: 'Message board',
    builtin: 'App feature',
    empty: 'Empty',
  },
  typeField: 'Kind',
  builtinField: 'Feature',
  builtinUnlisted: (name) => `${name} (not in the list)`,
  boardsField: 'Boards',
  boardUnlisted: (name) => `${name} (unknown board)`,
  labelField: 'Name',
  textField: 'Sentence',
  urgentField: 'Red flag (emergency)',
  urgentTag: 'Emergency',
}

/** 言語の言葉。持っていない言語は日本語 */
export function editorMessages(locale: string): EditorMessages {
  return locale === 'en' ? en : ja
}
