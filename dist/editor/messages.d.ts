import type { PanelType } from '../types.js';
export interface EditorMessages {
    /** 編集画面全体の読み上げ名 */
    editor: string;
    /** 編集画面のいちばん上の説明 */
    lead: string;
    unsaved: string;
    savedNow: string;
    saveFailed: string;
    save: string;
    discard: string;
    discardWarning: string;
    discardConfirm: string;
    cancel: string;
    /** 保存しようとしたが、エラーがあって保存しなかったとき */
    notSaved: string;
    errorsTitle: string;
    warningsTitle: string;
    screensTitle: string;
    screensLead: string;
    /** 画面の一覧の 1 行の、パネルの数(n 個、上限 max 個) */
    panelCount: (n: number, max: number) => string;
    /** 画面の一覧の 1 行の読み上げ名(道順と、パネルの数) */
    screenButton: (path: string, count: string) => string;
    /** どの画面からも進めない画面があるときの説明 */
    unreachableNote: (n: number) => string;
    removeUnreachable: string;
    removeUnreachableWarning: (n: number) => string;
    removeUnreachableConfirm: string;
    resetAll: string;
    resetAllWarning: string;
    resetAllConfirm: string;
    backToScreens: string;
    screenHeading: (title: string) => string;
    screenTitleField: string;
    fixedTag: string;
    lockedTag: string;
    urgentTag: string;
    emptyCell: string;
    /** esuna: マスの番号 */
    cellNumber: (pos: number) => string;
    /** libra: 並びの番号 */
    orderNumber: (n: number) => string;
    freeCells: (n: number) => string;
    full: string;
    addPanel: string;
    addHere: string;
    moveUp: string;
    moveDown: string;
    open: string;
    resetScreen: string;
    resetScreenWarning: string;
    resetScreenConfirm: string;
    addTitle: string;
    addLead: string;
    types: Record<PanelType, string>;
    typeHelp: Record<PanelType, string>;
    backToPanels: (title: string) => string;
    panelHeading: string;
    typeField: string;
    typeLockedScreen: string;
    /** builtin のパネルの、機能を選ぶ欄の名前 */
    builtinField: string;
    /** 今の機能が、アプリの選べる一覧に無いときの、その機能の出し方(name は仕様 8.3・9.4 の名前) */
    builtinUnlisted: (name: string) => string;
    /** bbs のパネルの、読む板を選ぶ欄の名前 */
    boardsField: string;
    /** 読む板を選ぶ欄の説明 */
    boardsHint: string;
    /** 今の板が、アプリの知っている板に無いときの、その板の出し方 */
    boardUnlisted: (name: string) => string;
    /** 板が 1 つだけのとき、外せない理由 */
    boardLastNote: string;
    /** 板が上限まであるとき、ほかの板を入れられない理由 */
    boardMaxNote: (max: number) => string;
    labelField: string;
    labelHint: string;
    labelMissing: string;
    textField: string;
    textMissing: string;
    urgentField: string;
    urgentNote: string;
    iconNote: string;
    lockedNote: string;
    openTarget: (title: string) => string;
    remove: string;
    removeWarning: string;
    removeWarningScreens: (n: number) => string;
    removeConfirm: string;
    /** 下の画面へ進むパネルを、行き先かその下に変えられないパネルがあるので消せないとき */
    removeLockedScreen: string;
    additionsTitle: string;
    additionsLead: (base: string, standard: string) => string;
    additionsNone: string;
    additionItem: (path: string, label: string) => string;
    additionScreens: (n: number) => string;
    addAddition: string;
    /** 「足す」の読み上げ名(どこに何を足すか) */
    addAdditionFor: (item: string) => string;
    additionFull: string;
    additionsDone: string;
}
/** 言語の言葉。持っていない言語は日本語 */
export declare function editorMessages(locale: string): EditorMessages;
