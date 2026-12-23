// masumel/1 のパネル定義の型(仕様 3〜6 章)。
/** 形式の名前と版 */
export const MASUMEL_FORMAT = 'masumel/1';
/** この形式を使うアプリ(仕様 1 章) */
export const MASUMEL_APPS = ['libra', 'esuna'];
/** パネルの種類(仕様 6.2) */
export const PANEL_TYPES = [
    'phrase',
    'screen',
    'keyboard',
    'pattern',
    'bbs',
    'builtin',
    'empty',
];
/** esuna の画面の種別(仕様 9.1)。MAIN はルート画面 */
export const ESUNA_KINDS = ['MAIN', 'M'];
/** ラベルを持つパネルか(empty 以外) */
export function hasLabel(panel) {
    return panel.type !== 'empty';
}
