/** 形式の名前と版 */
export declare const MASUMEL_FORMAT = "masumel/1";
/** この形式を使うアプリ(仕様 1 章) */
export declare const MASUMEL_APPS: readonly ["libra", "esuna"];
export type MasumelApp = (typeof MASUMEL_APPS)[number];
/** パネルの種類(仕様 6.2) */
export declare const PANEL_TYPES: readonly ["phrase", "screen", "keyboard", "pattern", "builtin", "empty"];
export type PanelType = (typeof PANEL_TYPES)[number];
/** esuna の画面の種別(仕様 9.1)。MAIN はルート画面 */
export declare const ESUNA_KINDS: readonly ["MAIN", "M"];
export type EsunaKind = (typeof ESUNA_KINDS)[number];
interface PanelBase {
    /** esuna だけ。マスの番号(仕様 9.2)。libra では書かない */
    pos?: number;
}
/** 定型文。押すと決まった文を伝える */
export interface PhrasePanel extends PanelBase {
    type: 'phrase';
    id: string;
    label: string;
    text: string;
    ask?: string;
    /** libra だけ。押すと緊急になる(赤フラグ) */
    urgent?: true;
    icon?: string;
}
/** 下の画面へ進むパネル */
export interface ScreenPanel extends PanelBase {
    type: 'screen';
    to: string;
    label: string;
    icon?: string;
}
/** 文字盤の入口(libra だけ) */
export interface KeyboardPanel extends PanelBase {
    type: 'keyboard';
    label: string;
    icon?: string;
}
/** パターン作文の入口(libra だけ)。段と選択肢はアプリが作る */
export interface PatternPanel extends PanelBase {
    type: 'pattern';
    label: string;
    icon?: string;
}
/** アプリ組み込みの機能 */
export interface BuiltinPanel extends PanelBase {
    type: 'builtin';
    name: string;
    label: string;
    icon?: string;
}
/** 空きマス */
export interface EmptyPanel extends PanelBase {
    type: 'empty';
}
export type PanelDef = PhrasePanel | ScreenPanel | KeyboardPanel | PatternPanel | BuiltinPanel | EmptyPanel;
export interface ScreenDef {
    id: string;
    title: string;
    /** esuna だけ。画面の種別 */
    kind?: EsunaKind;
    panels: PanelDef[];
}
export interface MasumelMeta {
    title?: string;
    author?: string;
}
export interface MasumelDoc {
    format: string;
    app: string;
    base: string;
    locale: string;
    meta?: MasumelMeta;
    screens: ScreenDef[];
}
/** ラベルを持つパネルか(empty 以外) */
export declare function hasLabel(panel: PanelDef): panel is Exclude<PanelDef, EmptyPanel>;
export {};
