import { type JSX } from 'solid-js';
import type { MasumelCheckResult, MasumelIssue } from '../check.js';
import { type LockedPanel } from '../edit.js';
import type { BbsBoard, MasumelApp, MasumelDoc, PanelDef, PanelType, ScreenDef } from '../types.js';
import { type EditorMessages } from './messages.js';
/** 伝える前の段(libra の痛みの強さなど)の選択肢 */
export interface AskOption {
    name: string;
    label: string;
}
/** builtin のパネルで選べる機能 1 つ(アプリが決める。name は仕様 8.3・9.4 の名前) */
export interface BuiltinOption {
    name: string;
    /** 編集画面に出す機能の名前。新しいパネルの表示名にも使う */
    label: string;
}
/** 下書きの置き場。アプリが渡すと、編集画面を閉じても保存していない変更が残る */
export interface DraftStore {
    get: () => MasumelDoc | null;
    set: (doc: MasumelDoc | null) => void;
}
export interface PanelEditorProps {
    /** アプリの名前。パネルの位置の決まり方(並び順かマスの番号か)とマスの数を決める */
    app: MasumelApp;
    /** 編集画面の言葉の言語(ja・en。ほかは日本語) */
    uiLocale: string;
    /** 今のパネル定義(保存してあるもの、無ければ標準ツリー) */
    doc: MasumelDoc;
    /** 同じ言語の標準ツリー(「標準に戻す」と「標準に増えたパネル」に使う) */
    standard: MasumelDoc;
    /** パネル定義の検査(仕様 10 章とアプリの規則) */
    check: (doc: MasumelDoc) => MasumelCheckResult;
    /** 検査で見つけたこと 1 つを、読める文にする */
    describe: (issue: MasumelIssue) => string;
    /** 保存する。doc が null なら標準ツリーに戻す(保存を消す)。保存できなければ false */
    save: (doc: MasumelDoc | null) => boolean;
    /** 画面の固定マスの名前。libra は並びの先頭から順に、esuna は固定マスの番号の小さい順に */
    fixedLabels: (screen: ScreenDef, isRoot: boolean) => string[];
    /** 変えられない・動かせない・消せないパネル(アプリが決める) */
    isLocked?: LockedPanel;
    /** 足せるパネルの種類(省くと、定型文と下の画面) */
    addableTypes?: readonly PanelType[];
    /**
     * builtin のパネルで選べる機能(addableTypes に builtin を入れたときに使う)。新しい builtin のパネルは、
     * まだパネル定義に無い最初の機能になる。今の機能がこの一覧に無いときも、今の機能は選べるように出す
     */
    builtins?: readonly BuiltinOption[];
    /**
     * 掲示板のパネル(bbs)で読める板(アプリが知っている板。addableTypes に bbs を入れたときに使う)。新しい掲示板の
     * パネルは、この板を全部持つ。パネルを開くと、この板と今の板を並べて、読む板を選べる(1 つは残す)
     */
    bbsBoards?: readonly BbsBoard[];
    /** 赤フラグ(押すと緊急になる)の切り替えを出すか。libra だけ */
    urgent?: boolean;
    /** 画面ごとの、伝える前の段の選択肢(libra の痛い場所の画面の、痛みの強さ) */
    asks?: (screenId: string) => readonly AskOption[];
    /** 新しいパネルに付ける既定の値(libra の痛い場所の定型文の ask など) */
    newPanelDefaults?: (screenId: string, type: PanelType) => Partial<PanelDef>;
    /** libra: 新しいパネルを入れる添字(省くと末尾)。esuna では使わない */
    insertIndex?: (screen: ScreenDef, panel: PanelDef) => number;
    /** 文字数の上限 */
    limits?: {
        label?: number;
        text?: number;
        title?: number;
    };
    /** 画面の説明(アプリの言葉。例: 痛い場所の画面の強さの説明) */
    screenNote?: (screenId: string) => string | undefined;
    /** パネルの説明(アプリの言葉) */
    panelNotes?: (screenId: string, panel: PanelDef) => string[];
    /** 下書きの置き場 */
    draft?: DraftStore;
    /** 言葉の差し替え */
    messages?: Partial<EditorMessages>;
}
export declare function PanelEditor(props: PanelEditorProps): JSX.Element;
