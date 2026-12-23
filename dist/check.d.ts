import { type MasumelApp, type MasumelDoc } from './types.js';
export declare const ID_PATTERN: RegExp;
export declare const ICON_PATTERN: RegExp;
/** 見つけたことの種類 */
export type MasumelIssueCode = 'notObject' | 'format' | 'app' | 'appMismatch' | 'missingKey' | 'unknownKey'
/** このアプリでは書けないキー(libra の kind・pos、esuna の urgent・ask)。detail.key・detail.app */
 | 'appKey' | 'notString' | 'notText' | 'notArray' | 'notObjectValue' | 'notTrue' | 'base' | 'locale'
/** base の標準ツリーを、アプリが知らない(新しい版のときは baseNewer)。detail.value */
 | 'baseUnknown'
/**
 * base が、アプリが知っている同じ名前の標準ツリーのどれよりも新しい版(新しい版のアプリで作ったファイル。
 * 仕様 12.2)。detail.value(ファイルの base)・detail.known(アプリが知っている一番新しい版)
 */
 | 'baseNewer' | 'screensEmpty' | 'idPattern' | 'duplicateScreen'
/** 画面の id が、中身をアプリが作る画面(builtin)の名前と同じ */
 | 'appScreenId'
/** esuna: 画面の種別(kind)が MAIN でも M でもない。detail.value */
 | 'kindValue' | 'panelType'
/** このアプリでは使えない種類(esuna の keyboard・pattern)。detail.value・detail.app */
 | 'appPanelType'
/** esuna: マスの番号(pos)が、その画面で置ける番号でない。detail.value・detail.min・detail.max */
 | 'posValue'
/** esuna: 同じ画面で同じマスの番号を 2 回使っている。detail.pos */
 | 'duplicatePos' | 'iconPattern'
/** bbs: 板の数が 1〜6 でない。detail.count・detail.min・detail.max */
 | 'boardsCount'
/** bbs: 板の id が Nostalgic BBS の公開 ID の形でない。detail.board(何番目の板。1 から)・detail.value */
 | 'boardId'
/** bbs: 同じパネルに同じ id の板が 2 つある。detail.board・detail.id */
 | 'duplicateBoard' | 'askValue' | 'builtinName' | 'tooManyPanels' | 'tooManyCells' | 'noRoot'
/**
 * esuna だけ: ルート画面(種別 MAIN)が、違う id で 2 つ以上ある。libra のルートは id が home の画面なので、
 * home が 2 つあっても duplicateScreen だけを返し、これは返さない
 */
 | 'multipleRoots' | 'targetMissing'
/** screen パネルの行き先が、中身をアプリが作る画面(builtin)の名前 */
 | 'appScreenTarget' | 'rootTargeted' | 'multipleParents' | 'unreachable'
/**
 * esuna だけ: ルート画面からたどり着ける画面のどこにも、介助者メニューへの入口(builtin の caregiver-menu)が無い。
 * 入口が無いと、介助者が編集画面にもデータタブにも入れなくなる(仕様 9.6)
 */
 | 'caregiverMissing' | 'duplicatePhraseId' | 'reservedBuiltin' | 'iconUnknown'
/** アプリが足す警告。detail.name に名前を入れる */
 | 'builtinUnsupported'
/** アプリが足すエラー。固定マスや緊急と取り違える言葉。detail.label・detail.kind */
 | 'reservedPhrase'
/** アプリが足す警告。標準ツリーで位置と有無を変えないパネルの並びが違う。detail.labels */
 | 'fixedPanelsChanged'
/** アプリが足す警告。痛い場所の画面の定型文に、痛みの強さの段(ask)が無い。detail.label */
 | 'painAskMissing';
/** 見つけたこと 1 つ。場所(画面・パネル)と、理由の値を持つ。文にするのはアプリ */
export interface MasumelIssue {
    code: MasumelIssueCode;
    /** 画面の場所。index は screens の先頭を 1 とした番号。id・title は読めたときだけ */
    screen?: {
        index: number;
        id?: string;
        title?: string;
    };
    /** パネルの場所。panels の先頭を 1 とした番号(libra の「何番目のパネル」) */
    panel?: number;
    /** esuna: パネルのマスの番号(読めたときだけ。esuna の「何番のマス」) */
    pos?: number;
    /**
     * 理由に使う値(キーの名前・書いてあった値・上限など)。bbs パネルの板のことなら、detail.board に
     * 何番目の板か(boards の先頭を 1 とした番号)を入れる(missingKey・unknownKey・notText・notObjectValue も)
     */
    detail?: Record<string, string | number>;
}
export interface MasumelCheckOptions {
    /** このアプリの名前。ファイルの app が違えば、そこで止める */
    app: MasumelApp;
    /** このアプリが持っている言語 */
    locales: readonly string[];
    /** このアプリが知っている標準ツリーの名前と版(例 libra-standard/1) */
    standardBases: readonly string[];
    /** このアプリが知っている絵の名前か。知らない名前は警告 */
    isKnownIcon: (name: string) => boolean;
    /** 画面にアプリが差し込む項目の数(仕様 7.2)。libra の 8 マスの上限に数える */
    insertedCells?: (screenId: string) => number;
}
export interface MasumelCheckResult {
    /** エラーが無ければ、読み込んだパネル定義。エラーがあれば null */
    doc: MasumelDoc | null;
    errors: MasumelIssue[];
    warnings: MasumelIssue[];
}
/**
 * パネル定義を検査する(仕様 10 章)。data は YAML を読んだあとのデータ。
 * エラーも警告も全部集めて返す(最初の 1 つで止めない)。ただし、ファイルの形が全く違う
 * (オブジェクトでない)ときと、別のアプリのファイルのときは、そこで止める。
 */
export declare function checkMasumel(data: unknown, options: MasumelCheckOptions): MasumelCheckResult;
