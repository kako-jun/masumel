import type { MasumelDoc } from './types.js';
/** パネル定義のあらまし */
export interface MasumelSummary {
    app: string;
    base: string;
    locale: string;
    /** meta.title(書いてあるときだけ) */
    title?: string;
    /** meta.author(書いてあるときだけ) */
    author?: string;
    /** ルート画面からたどれる画面の数(ルート画面を含む) */
    screens: number;
    /** たどれる画面にある、空きマスでないパネルの数 */
    panels: number;
    /** ルート画面からたどれない(アプリが使わない)画面の数 */
    unusedScreens: number;
}
/** 画面を名指すための id と題名 */
export interface ScreenRef {
    id: string;
    title: string;
}
/** 今のパネル定義を、取り込むパネル定義に置き換えると変わること(どちらもたどれる画面だけを比べる) */
export interface MasumelChanges {
    /** 取り込むと増える画面(取り込むパネル定義の画面の一覧の順) */
    added: ScreenRef[];
    /** 取り込むとなくなる画面(今のパネル定義の画面の一覧の順) */
    removed: ScreenRef[];
    /** 両方にあって、題名・種別・パネルのどれかが違う画面(取り込むパネル定義の画面の一覧の順) */
    changed: ScreenRef[];
    /** 画面とパネルが全部同じ(added・removed・changed がどれも空)。base と meta は比べない */
    same: boolean;
}
/** パネル定義のあらまし(仕様 11.2) */
export declare function summarizeMasumel(doc: MasumelDoc): MasumelSummary;
/** キーの順に左右されない JSON の文字列(同じ中身のパネル定義を同じと比べるため) */
export declare function stableStringify(value: unknown): string;
/**
 * 今のパネル定義(current)を、取り込むパネル定義(incoming)に置き換えると変わること(仕様 11.2)。
 * 画面は id で対応させる。どちらもルート画面からたどれる画面だけを比べる(たどれない画面はアプリが使わないため)
 */
export declare function compareMasumel(current: MasumelDoc, incoming: MasumelDoc): MasumelChanges;
