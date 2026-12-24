import type { MasumelDoc, PanelDef, PanelType, ScreenDef } from './types.js';
/** パネルが消せない・変えられない・動かせないか(アプリが決める。例: libra の返事の 続けて・やめて・変えて) */
export type LockedPanel = (screenId: string, panel: PanelDef) => boolean;
/** 画面を id で引く */
export declare function findScreen(doc: MasumelDoc, id: string): ScreenDef | undefined;
/** 画面のパネルを、見える順(libra は並び順、esuna はマスの番号の小さい順)に並べる */
export declare function orderedPanels(doc: MasumelDoc, screen: ScreenDef): PanelDef[];
/** 画面の一覧の 1 項目。ルートから下の画面へ進むパネルをたどった順 */
export interface ScreenOutlineItem {
    screen: ScreenDef;
    /** ルートを 0 とした深さ */
    depth: number;
    /** ルートからの道順(下の画面へ進むパネルのラベル。ルートは空) */
    path: string[];
    /** 親の画面の id(ルートは無し) */
    parentId?: string;
}
/** ルートからたどれる画面を、ルート・その下の画面の順(深さ優先、パネルの見える順)に並べる */
export declare function screenOutline(doc: MasumelDoc): ScreenOutlineItem[];
/** ルートからたどれる画面の id */
export declare function reachableIds(doc: MasumelDoc): Set<string>;
/** 画面とその下の画面の id(画面そのものを含む。下の画面へ進むパネルをたどる) */
export declare function subtreeIds(doc: MasumelDoc, screenId: string): string[];
/** 画面の題名を変える */
export declare function setScreenTitle(doc: MasumelDoc, screenId: string, title: string): MasumelDoc;
/**
 * 画面の index 番目(見える順。0 から)のパネルを panel に替える。
 * 下の画面へ進むパネルの行き先は変えない(行き先の画面を消さないため)
 */
export declare function updatePanel(doc: MasumelDoc, screenId: string, index: number, panel: PanelDef): MasumelDoc;
/** 画面とその下の画面に、消せないパネル(isLocked)があるか */
export declare function subtreeHasLocked(doc: MasumelDoc, screenId: string, isLocked?: LockedPanel): boolean;
/**
 * 画面の index 番目のパネルを消せるか。消せないパネル(isLocked)は消せない。
 * 下の画面へ進むパネルは、行き先の画面かその下の画面に消せないパネルがあれば消せない
 * (消すと、消せないパネルもいっしょに消えるため)
 */
export declare function canRemovePanel(doc: MasumelDoc, screenId: string, index: number, isLocked?: LockedPanel): boolean;
/**
 * 画面の index 番目のパネルを消す。esuna では、マスを空きマス(empty)にする。
 * 下の画面へ進むパネルを消すと、その下の画面も全部消える。
 * 消せないとき(canRemovePanel が false のとき)は null
 */
export declare function removePanel(doc: MasumelDoc, screenId: string, index: number, isLocked?: LockedPanel): MasumelDoc | null;
/**
 * ルートからたどれない画面(パネルの画面に出ない画面)。取り込んだファイルにあることがある。
 * ルートが無いときは空(全部を「たどれない」としない)
 */
export declare function unreachableScreens(doc: MasumelDoc): ScreenDef[];
/** ルートからたどれない画面を、中のパネルごと消す */
export declare function removeUnreachableScreens(doc: MasumelDoc): MasumelDoc;
/** 下の画面へ進むパネルを消すと、いっしょに消える画面の数(行き先の画面とその下) */
export declare function removedScreenCount(doc: MasumelDoc, panel: PanelDef): number;
/**
 * index 番目のパネルを delta(-1 は前、1 は後ろ)へ動かせるか。
 * libra は隣のパネルと入れ替える。esuna は隣の番号のマスと入れ替える(空きマスとも入れ替わる)。
 * 消せないパネル(isLocked)は動かさず、ほかのパネルと入れ替えもしない
 */
export declare function canMovePanel(doc: MasumelDoc, screenId: string, index: number, delta: -1 | 1, isLocked?: LockedPanel): boolean;
/** index 番目のパネルを delta へ動かす。動かした後のパネルの添字も返す(動かせなければ元のまま) */
export declare function movePanel(doc: MasumelDoc, screenId: string, index: number, delta: -1 | 1, isLocked?: LockedPanel): {
    doc: MasumelDoc;
    index: number;
};
/**
 * 画面の index 番目のパネルを、選んだマスへ動かす(編集画面の「移動」)。
 * libra の to は見える順の添字(空きマスを選んだら末尾)で、間のパネルは 1 つずつずれる。
 * esuna の to はマスの番号で、そのマスにあるパネル(空きマス)と入れ替える。
 * 動かせないとき(消せないパネル isLocked や固定マスが関わるとき、同じマスを選んだとき)は null
 */
export declare function placePanel(doc: MasumelDoc, screenId: string, index: number, to: number, isLocked?: LockedPanel): MasumelDoc | null;
/** 画面の空いているマスの数(libra は置けるパネルの残り、esuna は空きマスと書いていないマス) */
export declare function freeSlots(doc: MasumelDoc, screenId: string): number;
/**
 * パネルを足せる場所。libra は残りの数だけ並べた末尾の添字、esuna は空いているマスの番号
 */
export declare function freePositions(doc: MasumelDoc, screenId: string): number[];
/** 新しい画面の id(screen-1 のように、どの画面とも重ならない値) */
export declare function newScreenId(doc: MasumelDoc): string;
/** 新しい定型文の id(custom-1 のように、その画面のどの定型文とも重ならない値) */
export declare function newPhraseId(doc: MasumelDoc, screenId: string): string;
/**
 * 種類 type の新しいパネルを作る。下の画面へ進むパネルなら、行き先の空の画面も作って返す。
 * extra はアプリが足す既定(libra の痛い場所の定型文の ask など)
 */
export declare function makePanel(doc: MasumelDoc, screenId: string, type: PanelType, label: string, extra?: Partial<PanelDef>): {
    panel: PanelDef;
    screen?: ScreenDef;
};
/**
 * 新しい builtin のパネルに付ける機能の名前。names(アプリが選べるようにした名前)のうち、パネル定義のどの画面にも
 * まだ無い最初の名前。全部あれば最初の名前。names が空なら undefined
 */
export declare function defaultBuiltinName(doc: MasumelDoc, names: readonly string[]): string | undefined;
/**
 * 画面にパネルを足す。at は libra では入れる添字(省くと末尾)、esuna では置くマスの番号(省くと空いている最初のマス)。
 * 下の画面へ進むパネルなら、行き先の画面 newScreen も足す。置けなければ null。
 * 返す index は、足したパネルの見える順の添字
 */
export declare function addPanel(doc: MasumelDoc, screenId: string, panel: PanelDef, at?: number, newScreen?: ScreenDef): {
    doc: MasumelDoc;
    index: number;
} | null;
/** 画面とその下の画面に、空きマスでないパネルがあるか(下の画面へ進むパネルの種類を変えてよいかに使う) */
export declare function subtreeHasPanels(doc: MasumelDoc, screenId: string): boolean;
/**
 * index 番目のパネルの種類を変える。ラベルは残す。定型文にするときは伝える文を空にする(書いてもらう)。
 * 下の画面へ進むパネルから変えるときは、行き先の画面(パネルが無いものに限る)を消す。
 * 行き先の画面やその下にパネルがあるときは変えない(null を返す。先にパネルを消してもらう)
 */
export declare function changePanelType(doc: MasumelDoc, screenId: string, index: number, type: PanelType, extra?: Partial<PanelDef>): MasumelDoc | null;
/**
 * 画面を標準ツリーの同じ画面に戻す。下の画面のうち、パネル定義に無いものは標準ツリーから足す
 * (あるものは今のまま)。戻したことでたどれなくなった画面は消す。標準ツリーに無い画面は変えない
 */
export declare function resetScreen(doc: MasumelDoc, standard: MasumelDoc, screenId: string): MasumelDoc;
/**
 * 標準ツリーのパネルとパネル定義のパネルを、同じパネルとみなす鍵(仕様 §12.2 の「標準に増えたパネル」)。
 * 定型文は画面の id と定型文の id、下の画面へ進むパネルは行き先、文字盤・パターン作文・掲示板は画面の id と種類、
 * builtin は名前。空きマスは鍵を持たない(null)
 */
export declare function panelKey(screenId: string, panel: PanelDef): string | null;
/** 標準に増えたパネル 1 つ */
export interface StandardAddition {
    key: string;
    /** パネルを足す画面の id(パネル定義にある画面) */
    screenId: string;
    /** 標準ツリーのパネル */
    panel: PanelDef;
    /** 下の画面へ進むパネルのとき、いっしょに足す画面の数(行き先とその下) */
    screens: number;
}
/**
 * 標準ツリーにあって、パネル定義に無いパネル。パネル定義にある画面に足せるものだけを、標準ツリーの画面の
 * 一覧の順に返す(パネル定義に無い画面の中のパネルは、その画面へ進むパネルといっしょに足す)
 */
export declare function standardAdditions(doc: MasumelDoc, standard: MasumelDoc): StandardAddition[];
/**
 * 標準に増えたパネルを、パネル定義に足す。下の画面へ進むパネルなら、行き先とその下の画面も標準ツリーから
 * 足す(パネル定義に同じ id の画面があれば、それは足さない)。at は addPanel と同じ(省くと、libra は末尾、
 * esuna は標準ツリーと同じマスが空いていればそこ、空いていなければ空いている最初のマス)。置けなければ null
 */
export declare function addStandardPanel(doc: MasumelDoc, standard: MasumelDoc, addition: StandardAddition, at?: number): MasumelDoc | null;
/**
 * パネル定義の base が、標準ツリーの base と同じ名前で、版が古いか(仕様 §12.2 の「標準に増えたパネル」を
 * 出すとき)。版が同じ・新しい・読めないときは false(base を古くしないため)
 */
export declare function isOlderBase(base: string, standardBase: string): boolean;
/** 2 つのパネル定義が同じか */
export declare function sameDoc(a: MasumelDoc, b: MasumelDoc): boolean;
/** esuna の固定マスの番号(画面の種別ごと)。libra は固定マスを並びの先頭に置くので番号を持たない */
export declare function fixedPositions(screen: Pick<ScreenDef, 'kind'>): readonly number[];
