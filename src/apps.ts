// アプリごとの決まり(仕様 7〜9 章)。仕様に書いてある事実だけを置く。
// 画面の言葉や、どの定型文を消せないかのような、アプリが決めることは置かない。
import type { MasumelApp, MasumelDoc, ScreenDef } from './types.js'

/** libra の builtin の名前(仕様 8.3) */
export const LIBRA_BUILTIN_NAMES = [
  'urgentDetail',
  'emergencyRelease',
  'painIntensity',
  'letters',
  'lettersRow',
  'morse',
] as const
/** libra の予約名(固定マスの役割。仕様 7.1) */
export const LIBRA_RESERVED_NAMES = ['emergency', 'repeat', 'yes', 'no', 'back'] as const
/** libra の伝える前の段(仕様 6.2 の ask) */
export const LIBRA_ASK_NAMES = ['painIntensity'] as const
/** libra のルート画面の id */
export const LIBRA_ROOT = 'home'
/** libra の 1 画面のマス(固定マスを含む) */
export const LIBRA_CELLS = 8
/** libra の固定マスの数(ホームは 緊急・もう一度・はい・いいえ、ほかは 戻る・緊急) */
export const LIBRA_FIXED_CELLS = { root: 4, other: 2 } as const

/** esuna の builtin の名前(仕様 9.4) */
export const ESUNA_BUILTIN_NAMES = [
  'novel-list',
  'resume-latest-progress',
  'hatena-hot',
  'hatena-latest',
  'rss-feeds',
  'read-weather',
  'sns-mastodon',
  'sns-bluesky',
  'podcast-list',
  'radio-stations',
  'read-time',
  'favorites',
  'autoplay-player',
  'timer',
  'voice-memo',
  'continue-reading',
  'volume',
  'next-values',
  'speech-rate-0.5',
  'speech-rate-0.7',
  'speech-rate-1',
  'speech-rate-1.5',
  'speech-rate-2',
  'caregiver-menu',
] as const
/** esuna の介助者メニューへの入口の builtin の名前。ルートからたどれる画面に 1 つは要る(仕様 9.6) */
export const ESUNA_CAREGIVER_ENTRY = 'caregiver-menu'
/** esuna の予約名(固定マスの役割。仕様 7.1) */
export const ESUNA_RESERVED_NAMES = ['back', 'pause', 'guide'] as const
/** esuna の 1 画面のマス(3 × 3) */
export const ESUNA_CELLS = 9
/** esuna でパネルを置けるマスの番号(仕様 9.2)。MAIN は 1〜7、M は 2〜7 */
export const ESUNA_POSITIONS = { MAIN: [1, 2, 3, 4, 5, 6, 7], M: [2, 3, 4, 5, 6, 7] } as const
/** esuna の固定マス(仕様 7.1)。MAIN は 8・9、M は 1・8・9 */
export const ESUNA_FIXED_POSITIONS = { MAIN: [8, 9], M: [1, 8, 9] } as const

/** bbs パネルの板の数の範囲(仕様 6.4)。板の一覧の画面は、esuna の 2〜7 にも libra の 6 マスにも収まる */
export const BBS_BOARDS = { min: 1, max: 6 } as const
/** 板の id の形(Nostalgic BBS の公開 ID。仕様 6.4)。ホスト名の最初の部分と、sha256 の先頭 8 字 */
export const BBS_BOARD_ID_PATTERN = /^[a-z0-9][a-z0-9_-]*-[0-9a-f]{8}$/

/** アプリの builtin の名前 */
export function builtinNames(app: MasumelApp): readonly string[] {
  return app === 'libra' ? LIBRA_BUILTIN_NAMES : ESUNA_BUILTIN_NAMES
}

/** アプリの予約名(固定マスの役割) */
export function reservedNames(app: MasumelApp): readonly string[] {
  return app === 'libra' ? LIBRA_RESERVED_NAMES : ESUNA_RESERVED_NAMES
}

/** アプリの伝える前の段の名前(esuna には無い) */
export function askNames(app: MasumelApp): readonly string[] {
  return app === 'libra' ? LIBRA_ASK_NAMES : []
}

/** アプリで使えない種類(仕様 9.3) */
export function unsupportedTypes(app: MasumelApp): readonly string[] {
  return app === 'esuna' ? ['keyboard', 'pattern'] : []
}

/** ルート画面か(libra は id が home、esuna は種別が MAIN) */
export function isRootScreen(app: MasumelApp, screen: Pick<ScreenDef, 'id' | 'kind'>): boolean {
  return app === 'libra' ? screen.id === LIBRA_ROOT : screen.kind === 'MAIN'
}

/** パネル定義のルート画面の id。無ければ undefined */
export function rootScreenId(doc: MasumelDoc): string | undefined {
  const app = doc.app as MasumelApp
  return doc.screens.find((s) => isRootScreen(app, s))?.id
}

/**
 * パネルの位置の決まり方。libra は並び順(order)、esuna はマスの番号(pos)(仕様 8.1・9.2)
 */
export function layoutOf(app: MasumelApp): 'order' | 'pos' {
  return app === 'libra' ? 'order' : 'pos'
}

/** 画面に置けるパネルの数(固定マスを除く。仕様 8.1・9.2) */
export function panelCapacity(app: MasumelApp, screen: Pick<ScreenDef, 'id' | 'kind'>): number {
  if (app === 'libra') {
    const fixed = isRootScreen(app, screen) ? LIBRA_FIXED_CELLS.root : LIBRA_FIXED_CELLS.other
    return LIBRA_CELLS - fixed
  }
  return positionsOf(screen).length
}

/** esuna: 画面でパネルを置けるマスの番号。libra では使わない */
export function positionsOf(screen: Pick<ScreenDef, 'kind'>): readonly number[] {
  return screen.kind === 'MAIN' ? ESUNA_POSITIONS.MAIN : ESUNA_POSITIONS.M
}
