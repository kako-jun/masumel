import type { MasumelApp, MasumelDoc, ScreenDef } from './types.js';
/** libra の builtin の名前(仕様 8.3) */
export declare const LIBRA_BUILTIN_NAMES: readonly ["urgentDetail", "emergencyRelease", "painIntensity", "letters", "lettersRow", "morse"];
/** libra の予約名(固定マスの役割。仕様 7.1) */
export declare const LIBRA_RESERVED_NAMES: readonly ["emergency", "repeat", "yes", "no", "back"];
/** libra の伝える前の段(仕様 6.2 の ask) */
export declare const LIBRA_ASK_NAMES: readonly ["painIntensity"];
/** libra のルート画面の id */
export declare const LIBRA_ROOT = "home";
/** libra の 1 画面のマス(固定マスを含む) */
export declare const LIBRA_CELLS = 8;
/** libra の固定マスの数(ホームは 緊急・もう一度・はい・いいえ、ほかは 戻る・緊急) */
export declare const LIBRA_FIXED_CELLS: {
    readonly root: 4;
    readonly other: 2;
};
/** esuna の builtin の名前(仕様 9.4) */
export declare const ESUNA_BUILTIN_NAMES: readonly ["novel-list", "resume-latest-progress", "hatena-hot", "hatena-latest", "rss-feeds", "read-weather", "sns-mastodon", "sns-bluesky", "podcast-list", "radio-stations", "read-time", "favorites", "autoplay-player", "timer", "voice-memo", "continue-reading", "volume", "next-values", "speech-rate-0.5", "speech-rate-0.7", "speech-rate-1", "speech-rate-1.5", "speech-rate-2", "caregiver-menu"];
/** esuna の介助者メニューへの入口の builtin の名前。ルートからたどれる画面に 1 つは要る(仕様 9.6) */
export declare const ESUNA_CAREGIVER_ENTRY = "caregiver-menu";
/** esuna の予約名(固定マスの役割。仕様 7.1) */
export declare const ESUNA_RESERVED_NAMES: readonly ["back", "pause", "guide"];
/** esuna の 1 画面のマス(3 × 3) */
export declare const ESUNA_CELLS = 9;
/** esuna でパネルを置けるマスの番号(仕様 9.2)。MAIN は 1〜7、M は 2〜7 */
export declare const ESUNA_POSITIONS: {
    readonly MAIN: readonly [1, 2, 3, 4, 5, 6, 7];
    readonly M: readonly [2, 3, 4, 5, 6, 7];
};
/** esuna の固定マス(仕様 7.1)。MAIN は 8・9、M は 1・8・9 */
export declare const ESUNA_FIXED_POSITIONS: {
    readonly MAIN: readonly [8, 9];
    readonly M: readonly [1, 8, 9];
};
/** bbs パネルの板の数の範囲(仕様 6.4)。板の一覧の画面は、esuna の 2〜7 にも libra の 6 マスにも収まる */
export declare const BBS_BOARDS: {
    readonly min: 1;
    readonly max: 6;
};
/** 板の id の形(Nostalgic BBS の公開 ID。仕様 6.4)。ホスト名の最初の部分と、sha256 の先頭 8 字 */
export declare const BBS_BOARD_ID_PATTERN: RegExp;
/** アプリの builtin の名前 */
export declare function builtinNames(app: MasumelApp): readonly string[];
/** アプリの予約名(固定マスの役割) */
export declare function reservedNames(app: MasumelApp): readonly string[];
/** アプリの伝える前の段の名前(esuna には無い) */
export declare function askNames(app: MasumelApp): readonly string[];
/** アプリで使えない種類(仕様 9.3) */
export declare function unsupportedTypes(app: MasumelApp): readonly string[];
/** ルート画面か(libra は id が home、esuna は種別が MAIN) */
export declare function isRootScreen(app: MasumelApp, screen: Pick<ScreenDef, 'id' | 'kind'>): boolean;
/** パネル定義のルート画面の id。無ければ undefined */
export declare function rootScreenId(doc: MasumelDoc): string | undefined;
/**
 * パネルの位置の決まり方。libra は並び順(order)、esuna はマスの番号(pos)(仕様 8.1・9.2)
 */
export declare function layoutOf(app: MasumelApp): 'order' | 'pos';
/** 画面に置けるパネルの数(固定マスを除く。仕様 8.1・9.2) */
export declare function panelCapacity(app: MasumelApp, screen: Pick<ScreenDef, 'id' | 'kind'>): number;
/** esuna: 画面でパネルを置けるマスの番号。libra では使わない */
export declare function positionsOf(screen: Pick<ScreenDef, 'kind'>): readonly number[];
