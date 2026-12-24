import type { PanelType } from '../types.js';
export interface EditorMessages {
    /** 編集画面全体の読み上げ名 */
    editor: string;
    /** 下書きを保存する */
    confirm: string;
    /** 下書きを捨てる */
    discard: string;
    discardConfirm: string;
    /** 保存できなかったとき */
    saveFailed: string;
    cancel: string;
    done: string;
    /** 一覧の残りの数(ほか n 件) */
    more: (n: number) => string;
    screenTitleField: string;
    /** 固定マスの戻るの読み上げ名 */
    up: string;
    add: string;
    emptyCell: string;
    open: string;
    openFor: (label: string) => string;
    move: string;
    moveHere: string;
    remove: string;
    removeConfirm: string;
    removeScreensConfirm: (n: number) => string;
    removeUnreachable: (n: number) => string;
    removeUnreachableConfirm: string;
    reset: string;
    resetScreen: string;
    resetAll: string;
    resetDo: string;
    additions: (n: number) => string;
    additionSkip: string;
    /** 増えたパネルが 2 件以上のとき(残り全部に効く) */
    additionSkipAll: string;
    additionDo: string;
    additionFull: string;
    previousPage: string;
    nextPage: string;
    fileSave: string;
    fileLoad: string;
    fileLoadDo: string;
    fileSaved: (name: string) => string;
    fileLoaded: string;
    fileReadFailed: string;
    changedCell: string;
    /** 読み込むと、確定していない変更が消える */
    draftLost: string;
    removedScreen: string;
    types: Record<PanelType, string>;
    typeField: string;
    builtinField: string;
    /** 今の機能が、アプリの選べる一覧に無いときの、その機能の出し方(name は仕様 8.3・9.4 の名前) */
    builtinUnlisted: (name: string) => string;
    boardsField: string;
    boardUnlisted: (name: string) => string;
    labelField: string;
    textField: string;
    urgentField: string;
    urgentTag: string;
}
/** 言語の言葉。持っていない言語は日本語 */
export declare function editorMessages(locale: string): EditorMessages;
