/** 標準ツリーの名前と版(例 libra-standard/3)を、名前と版の番号に分ける。形が違えば null */
export declare function parseStandardBase(base: string): {
    name: string;
    version: number;
} | null;
/**
 * パネル定義の base と、アプリの標準ツリーの base の関係(仕様 11.2・12.2)。
 * - same: 同じ名前・同じ版
 * - older: 同じ名前で、パネル定義の版が古い(取り込んだあと「標準に増えたパネル」を出せる)
 * - newer: 同じ名前で、パネル定義の版が新しい(新しい版のアプリで作ったファイル)
 * - other: 名前が違う、または読めない
 */
export type BaseRelation = 'same' | 'older' | 'newer' | 'other';
export declare function baseRelation(base: string, standardBase: string): BaseRelation;
