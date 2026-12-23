// パネル定義の検査(仕様 10 章)。
//
// 検査するもの:
// - JSON Schema(schema/masumel-1.schema.json)が決めている構造の規則。JSON Schema の検査器(ajv など)は
//   使わず、同じ規則をここに書く(アプリの大きさを増やさないため)
// - Schema で表せない木の規則(画面の id の重なり・行き先の画面・ルート・親が 1 つ・たどり着けない画面・
//   同じ画面の定型文の id の重なり・予約名・絵の名前・言語・標準ツリーの版)
//
// 結果は文ではなく「どこで・何が」(MasumelIssue)で返す。読める文にするのはアプリの役目
// (仕様 10.3。アプリの言葉と言語で言うため)。
// 別のアプリのファイルは、最初に止める(appMismatch)。
import {
  isRootScreen,
  askNames,
  builtinNames,
  panelCapacity,
  positionsOf,
  reservedNames,
  unsupportedTypes,
  LIBRA_FIXED_CELLS,
  ESUNA_FIXED_POSITIONS,
  ESUNA_POSITIONS,
  ESUNA_CAREGIVER_ENTRY,
  BBS_BOARDS,
  BBS_BOARD_ID_PATTERN,
} from './apps.js'
import { baseRelation } from './base.js'
import {
  type BbsBoard,
  type BbsPanel,
  ESUNA_KINDS,
  MASUMEL_APPS,
  MASUMEL_FORMAT,
  PANEL_TYPES,
  type BuiltinPanel,
  type EsunaKind,
  type KeyboardPanel,
  type MasumelApp,
  type MasumelDoc,
  type MasumelMeta,
  type PanelDef,
  type PanelType,
  type PatternPanel,
  type PhrasePanel,
  type ScreenDef,
  type ScreenPanel,
} from './types.js'

export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
export const ICON_PATTERN = /^[a-z0-9][a-z0-9-]*$/
const LOCALE_PATTERN = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/
const BASE_PATTERN = /^(libra|esuna)-standard\/[1-9][0-9]*$/

const TOP_KEYS = ['format', 'app', 'base', 'locale', 'meta', 'screens'] as const
const META_KEYS = ['title', 'author'] as const
const SCREEN_KEYS = ['id', 'title', 'kind', 'panels'] as const
/** 種類ごとに書けるキー(仕様 6.2)。pos は esuna だけ(下で見る) */
const PANEL_KEYS: Record<PanelType, readonly string[]> = {
  phrase: ['pos', 'type', 'id', 'label', 'text', 'ask', 'urgent', 'icon'],
  screen: ['pos', 'type', 'to', 'label', 'icon'],
  keyboard: ['pos', 'type', 'label', 'icon'],
  pattern: ['pos', 'type', 'label', 'icon'],
  bbs: ['pos', 'type', 'label', 'boards', 'icon'],
  builtin: ['pos', 'type', 'name', 'label', 'icon'],
  empty: ['pos', 'type'],
}
/** bbs パネルの板 1 つに書けるキー(仕様 6.4)。どちらも必須 */
const BOARD_KEYS = ['id', 'name'] as const
/** 種類ごとの必須のキー(esuna の pos は下で見る) */
const PANEL_REQUIRED: Record<PanelType, readonly string[]> = {
  phrase: ['type', 'id', 'label', 'text'],
  screen: ['type', 'to', 'label'],
  keyboard: ['type', 'label'],
  pattern: ['type', 'label'],
  bbs: ['type', 'label', 'boards'],
  builtin: ['type', 'name', 'label'],
  empty: ['type'],
}

/** 見つけたことの種類 */
export type MasumelIssueCode =
  | 'notObject'
  | 'format'
  | 'app'
  | 'appMismatch'
  | 'missingKey'
  | 'unknownKey'
  /** このアプリでは書けないキー(libra の kind・pos、esuna の urgent・ask)。detail.key・detail.app */
  | 'appKey'
  | 'notString'
  | 'notText'
  | 'notArray'
  | 'notObjectValue'
  | 'notTrue'
  | 'base'
  | 'locale'
  /** base の標準ツリーを、アプリが知らない(新しい版のときは baseNewer)。detail.value */
  | 'baseUnknown'
  /**
   * base が、アプリが知っている同じ名前の標準ツリーのどれよりも新しい版(新しい版のアプリで作ったファイル。
   * 仕様 12.2)。detail.value(ファイルの base)・detail.known(アプリが知っている一番新しい版)
   */
  | 'baseNewer'
  | 'screensEmpty'
  | 'idPattern'
  | 'duplicateScreen'
  /** 画面の id が、中身をアプリが作る画面(builtin)の名前と同じ */
  | 'appScreenId'
  /** esuna: 画面の種別(kind)が MAIN でも M でもない。detail.value */
  | 'kindValue'
  | 'panelType'
  /** このアプリでは使えない種類(esuna の keyboard・pattern)。detail.value・detail.app */
  | 'appPanelType'
  /** esuna: マスの番号(pos)が、その画面で置ける番号でない。detail.value・detail.min・detail.max */
  | 'posValue'
  /** esuna: 同じ画面で同じマスの番号を 2 回使っている。detail.pos */
  | 'duplicatePos'
  | 'iconPattern'
  /** bbs: 板の数が 1〜6 でない。detail.count・detail.min・detail.max */
  | 'boardsCount'
  /** bbs: 板の id が Nostalgic BBS の公開 ID の形でない。detail.board(何番目の板。1 から)・detail.value */
  | 'boardId'
  /** bbs: 同じパネルに同じ id の板が 2 つある。detail.board・detail.id */
  | 'duplicateBoard'
  | 'askValue'
  | 'builtinName'
  | 'tooManyPanels'
  | 'tooManyCells'
  | 'noRoot'
  /**
   * esuna だけ: ルート画面(種別 MAIN)が、違う id で 2 つ以上ある。libra のルートは id が home の画面なので、
   * home が 2 つあっても duplicateScreen だけを返し、これは返さない
   */
  | 'multipleRoots'
  | 'targetMissing'
  /** screen パネルの行き先が、中身をアプリが作る画面(builtin)の名前 */
  | 'appScreenTarget'
  | 'rootTargeted'
  | 'multipleParents'
  | 'unreachable'
  /**
   * esuna だけ: ルート画面からたどり着ける画面のどこにも、介助者メニューへの入口(builtin の caregiver-menu)が無い。
   * 入口が無いと、介助者が編集画面にもデータタブにも入れなくなる(仕様 9.6)
   */
  | 'caregiverMissing'
  | 'duplicatePhraseId'
  | 'reservedBuiltin'
  | 'iconUnknown'
  /** アプリが足す警告。detail.name に名前を入れる */
  | 'builtinUnsupported'
  /** アプリが足すエラー。固定マスや緊急と取り違える言葉。detail.label・detail.kind */
  | 'reservedPhrase'
  /** アプリが足す警告。標準ツリーで位置と有無を変えないパネルの並びが違う。detail.labels */
  | 'fixedPanelsChanged'
  /** アプリが足す警告。痛い場所の画面の定型文に、痛みの強さの段(ask)が無い。detail.label */
  | 'painAskMissing'

/** 見つけたこと 1 つ。場所(画面・パネル)と、理由の値を持つ。文にするのはアプリ */
export interface MasumelIssue {
  code: MasumelIssueCode
  /** 画面の場所。index は screens の先頭を 1 とした番号。id・title は読めたときだけ */
  screen?: { index: number; id?: string; title?: string }
  /** パネルの場所。panels の先頭を 1 とした番号(libra の「何番目のパネル」) */
  panel?: number
  /** esuna: パネルのマスの番号(読めたときだけ。esuna の「何番のマス」) */
  pos?: number
  /**
   * 理由に使う値(キーの名前・書いてあった値・上限など)。bbs パネルの板のことなら、detail.board に
   * 何番目の板か(boards の先頭を 1 とした番号)を入れる(missingKey・unknownKey・notText・notObjectValue も)
   */
  detail?: Record<string, string | number>
}

export interface MasumelCheckOptions {
  /** このアプリの名前。ファイルの app が違えば、そこで止める */
  app: MasumelApp
  /** このアプリが持っている言語 */
  locales: readonly string[]
  /** このアプリが知っている標準ツリーの名前と版(例 libra-standard/1) */
  standardBases: readonly string[]
  /** このアプリが知っている絵の名前か。知らない名前は警告 */
  isKnownIcon: (name: string) => boolean
  /** 画面にアプリが差し込む項目の数(仕様 7.2)。libra の 8 マスの上限に数える */
  insertedCells?: (screenId: string) => number
}

export interface MasumelCheckResult {
  /** エラーが無ければ、読み込んだパネル定義。エラーがあれば null */
  doc: MasumelDoc | null
  errors: MasumelIssue[]
  warnings: MasumelIssue[]
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

/** known のうち、base と同じ名前の標準ツリーで一番新しい版。同じ名前が無ければ undefined */
function newestBase(base: string, known: readonly string[]): string | undefined {
  let newest: string | undefined
  for (const k of known) {
    const relation = baseRelation(k, base)
    if (relation === 'other') continue
    if (newest === undefined || baseRelation(k, newest) === 'newer') newest = k
  }
  return newest
}

/**
 * パネル定義を検査する(仕様 10 章)。data は YAML を読んだあとのデータ。
 * エラーも警告も全部集めて返す(最初の 1 つで止めない)。ただし、ファイルの形が全く違う
 * (オブジェクトでない)ときと、別のアプリのファイルのときは、そこで止める。
 */
export function checkMasumel(data: unknown, options: MasumelCheckOptions): MasumelCheckResult {
  const app = options.app
  const errors: MasumelIssue[] = []
  const warnings: MasumelIssue[] = []
  const fail = (): MasumelCheckResult => ({ doc: null, errors, warnings })

  if (!isPlainObject(data)) {
    errors.push({ code: 'notObject' })
    return fail()
  }

  // ---- トップ ----
  if (data.format === undefined) errors.push({ code: 'missingKey', detail: { key: 'format' } })
  else if (data.format !== MASUMEL_FORMAT)
    errors.push({ code: 'format', detail: { value: String(data.format) } })

  if (data.app === undefined) errors.push({ code: 'missingKey', detail: { key: 'app' } })
  else if (!(MASUMEL_APPS as readonly unknown[]).includes(data.app))
    errors.push({ code: 'app', detail: { value: String(data.app) } })
  else if (data.app !== app) {
    errors.push({ code: 'appMismatch', detail: { value: String(data.app), app } })
    return fail()
  }

  for (const key of Object.keys(data)) {
    if (!(TOP_KEYS as readonly string[]).includes(key))
      errors.push({ code: 'unknownKey', detail: { key } })
  }

  if (data.base === undefined) errors.push({ code: 'missingKey', detail: { key: 'base' } })
  else if (
    typeof data.base !== 'string' ||
    !BASE_PATTERN.test(data.base) ||
    !data.base.startsWith(`${app}-standard/`)
  )
    errors.push({ code: 'base', detail: { value: String(data.base), app } })
  else if (!options.standardBases.includes(data.base)) {
    const newest = newestBase(data.base, options.standardBases)
    warnings.push(
      newest !== undefined && baseRelation(data.base, newest) === 'newer'
        ? { code: 'baseNewer', detail: { value: data.base, known: newest } }
        : { code: 'baseUnknown', detail: { value: data.base } },
    )
  }

  if (data.locale === undefined) errors.push({ code: 'missingKey', detail: { key: 'locale' } })
  else if (
    typeof data.locale !== 'string' ||
    !LOCALE_PATTERN.test(data.locale) ||
    !options.locales.includes(data.locale)
  )
    errors.push({
      code: 'locale',
      detail: { value: String(data.locale), locales: options.locales.join(', ') },
    })

  if (data.meta !== undefined) {
    if (!isPlainObject(data.meta)) {
      errors.push({ code: 'notObjectValue', detail: { key: 'meta' } })
    } else {
      for (const [key, value] of Object.entries(data.meta)) {
        if (!(META_KEYS as readonly string[]).includes(key))
          errors.push({ code: 'unknownKey', detail: { key: `meta.${key}` } })
        else if (typeof value !== 'string')
          errors.push({ code: 'notString', detail: { key: `meta.${key}` } })
      }
    }
  }

  if (data.screens === undefined) {
    errors.push({ code: 'missingKey', detail: { key: 'screens' } })
    return fail()
  }
  if (!Array.isArray(data.screens)) {
    errors.push({ code: 'notArray', detail: { key: 'screens' } })
    return fail()
  }
  if (data.screens.length === 0) {
    errors.push({ code: 'screensEmpty' })
    return fail()
  }

  // ---- 画面とパネル(構造) ----
  const screens = data.screens as unknown[]
  /** 構造の検査を通った画面だけ(木の検査に使う) */
  const okScreens: { def: ScreenDef; where: { index: number; id: string; title: string } }[] = []
  const seenIds = new Set<string>()
  const appBuiltins = builtinNames(app)
  const rootIds: string[] = []
  screens.forEach((raw, i) => {
    const index = i + 1
    if (!isPlainObject(raw)) {
      errors.push({ code: 'notObjectValue', screen: { index }, detail: { key: 'screens' } })
      return
    }
    const id = typeof raw.id === 'string' ? raw.id : undefined
    const title = typeof raw.title === 'string' ? raw.title : undefined
    const where = { index, ...(id !== undefined ? { id } : {}), ...(title ? { title } : {}) }
    let screenOk = true
    for (const key of Object.keys(raw)) {
      if (!(SCREEN_KEYS as readonly string[]).includes(key)) {
        errors.push({ code: 'unknownKey', screen: where, detail: { key } })
        screenOk = false
      } else if (key === 'kind' && app === 'libra') {
        errors.push({ code: 'appKey', screen: where, detail: { key, app } })
        screenOk = false
      }
    }
    if (raw.id === undefined) {
      errors.push({ code: 'missingKey', screen: where, detail: { key: 'id' } })
      screenOk = false
    } else if (typeof raw.id !== 'string' || !ID_PATTERN.test(raw.id)) {
      errors.push({
        code: 'idPattern',
        screen: where,
        detail: { key: 'id', value: String(raw.id) },
      })
      screenOk = false
    } else if (seenIds.has(raw.id)) {
      errors.push({ code: 'duplicateScreen', screen: where, detail: { id: raw.id } })
      screenOk = false
    } else if (appBuiltins.includes(raw.id)) {
      // 中身をアプリが作る画面と同じ id の画面は作れない。libra では、作れると screen パネルから
      // 緊急の手順を通らずに緊急を解除の画面へ進めてしまう。esuna では builtin と区別がつかない(仕様 8.3・9.4)
      errors.push({ code: 'appScreenId', screen: where, detail: { id: raw.id } })
      seenIds.add(raw.id)
      screenOk = false
    } else {
      seenIds.add(raw.id)
    }
    if (raw.title === undefined) {
      errors.push({ code: 'missingKey', screen: where, detail: { key: 'title' } })
      screenOk = false
    } else if (!isText(raw.title)) {
      errors.push({ code: 'notText', screen: where, detail: { key: 'title' } })
      screenOk = false
    }
    let kind: EsunaKind | undefined
    if (app === 'esuna') {
      if (raw.kind === undefined) {
        errors.push({ code: 'missingKey', screen: where, detail: { key: 'kind' } })
        screenOk = false
      } else if (!(ESUNA_KINDS as readonly unknown[]).includes(raw.kind)) {
        errors.push({ code: 'kindValue', screen: where, detail: { value: String(raw.kind) } })
        screenOk = false
      } else {
        kind = raw.kind as EsunaKind
        if (kind === 'MAIN' && id !== undefined && !rootIds.includes(id)) rootIds.push(id)
      }
    } else if (id !== undefined && isRootScreen(app, { id }) && !rootIds.includes(id)) {
      // 同じ id の画面が 2 つあるときは duplicateScreen だけを返す(ルートを 2 つと数えない)
      rootIds.push(id)
    }
    if (raw.panels === undefined) {
      errors.push({ code: 'missingKey', screen: where, detail: { key: 'panels' } })
      return
    }
    if (!Array.isArray(raw.panels)) {
      errors.push({ code: 'notArray', screen: where, detail: { key: 'panels' } })
      return
    }
    const panels: PanelDef[] = []
    const phraseIds = new Set<string>()
    const usedPos = new Set<number>()
    const positions = positionsOf({ kind: kind ?? 'M' })
    ;(raw.panels as unknown[]).forEach((p, j) => {
      const at = { screen: where, panel: j + 1 }
      const panel = checkPanel(p, at, errors, warnings, options, kind)
      if (!panel) {
        screenOk = false
        return
      }
      if (app === 'esuna' && panel.pos !== undefined) {
        if (kind !== undefined && !positions.includes(panel.pos)) {
          errors.push({
            ...at,
            pos: panel.pos,
            code: 'posValue',
            detail: {
              value: panel.pos,
              min: positions[0],
              max: positions[positions.length - 1],
              kind,
            },
          })
          screenOk = false
        } else if (usedPos.has(panel.pos)) {
          errors.push({ ...at, pos: panel.pos, code: 'duplicatePos', detail: { pos: panel.pos } })
          screenOk = false
        }
        usedPos.add(panel.pos)
      }
      if (panel.type === 'phrase') {
        if (phraseIds.has(panel.id)) {
          errors.push({
            ...at,
            ...(panel.pos !== undefined ? { pos: panel.pos } : {}),
            code: 'duplicatePhraseId',
            detail: { id: panel.id },
          })
          screenOk = false
        }
        phraseIds.add(panel.id)
      }
      panels.push(panel)
    })
    // マスの上限(仕様 8.1・9.2)。libra はアプリが差し込む項目も数える
    const count = (raw.panels as unknown[]).length
    const screenShape = { id: id ?? '', ...(kind ? { kind } : {}) }
    const maxPanels = panelCapacity(app, screenShape)
    const fixed =
      app === 'libra'
        ? isRootScreen(app, screenShape)
          ? LIBRA_FIXED_CELLS.root
          : LIBRA_FIXED_CELLS.other
        : ESUNA_FIXED_POSITIONS[kind ?? 'M'].length
    const inserted =
      app === 'libra' && typeof raw.id === 'string' ? (options.insertedCells?.(raw.id) ?? 0) : 0
    if (count > maxPanels) {
      errors.push({
        code: 'tooManyPanels',
        screen: where,
        detail: { count, max: maxPanels, fixed },
      })
      screenOk = false
    } else if (inserted > 0 && count + inserted > maxPanels) {
      errors.push({
        code: 'tooManyCells',
        screen: where,
        detail: { count, max: maxPanels - inserted, inserted },
      })
      screenOk = false
    }
    if (screenOk && id !== undefined && title !== undefined) {
      okScreens.push({
        def: { id, title, ...(kind ? { kind } : {}), panels },
        where: { index, id, title },
      })
    }
  })

  // ---- 木 ----
  const byId = new Map(okScreens.map((s) => [s.def.id, s]))
  const allIds = new Set(
    screens
      .filter(isPlainObject)
      .map((s) => s.id)
      .filter((sid): sid is string => typeof sid === 'string'),
  )
  if (rootIds.length === 0) errors.push({ code: 'noRoot', detail: { app } })
  else if (rootIds.length > 1)
    errors.push({ code: 'multipleRoots', detail: { ids: rootIds.join(', ') } })
  const root = rootIds[0]
  const parents = new Map<string, number>()
  for (const { def, where } of okScreens) {
    def.panels.forEach((panel, j) => {
      if (panel.type !== 'screen') return
      const at = {
        screen: where,
        panel: j + 1,
        ...(panel.pos !== undefined ? { pos: panel.pos } : {}),
      }
      if (appBuiltins.includes(panel.to)) {
        // 中身をアプリが作る画面へは、screen パネルからは進めない(入口は builtin。libra の文字盤は keyboard)
        errors.push({ ...at, code: 'appScreenTarget', detail: { to: panel.to } })
        return
      }
      if (!allIds.has(panel.to)) {
        errors.push({ ...at, code: 'targetMissing', detail: { to: panel.to } })
        return
      }
      if (rootIds.includes(panel.to)) {
        errors.push({ ...at, code: 'rootTargeted', detail: { to: panel.to } })
        return
      }
      const seen = parents.get(panel.to) ?? 0
      if (seen >= 1) errors.push({ ...at, code: 'multipleParents', detail: { to: panel.to } })
      parents.set(panel.to, seen + 1)
    })
  }

  if (errors.length > 0 || root === undefined) return fail()

  // ルートからたどり着けない画面は警告(使わない)
  const reached = new Set<string>([root])
  const queue = [root]
  while (queue.length > 0) {
    const current = byId.get(queue.shift() as string)
    if (!current) continue
    for (const panel of current.def.panels) {
      if (panel.type === 'screen' && !reached.has(panel.to)) {
        reached.add(panel.to)
        queue.push(panel.to)
      }
    }
  }
  for (const { def, where } of okScreens) {
    if (!reached.has(def.id)) warnings.push({ code: 'unreachable', screen: where })
  }

  // esuna: 介助者メニューへの入口が、ルートからたどり着ける画面に 1 つは要る(仕様 9.6)。
  // この検査は、ここまでの検査でエラーが 1 つも無いときだけ行う(画面の木が組めないと、たどり着けるかを
  // 決められないため)。ほかのエラーがあるファイルでは caregiverMissing は出ない。
  // 入口が無ければ、このエラーを足してすぐ返す(それより後の検査は無い。警告はここまでに集めたものを返す)
  if (app === 'esuna') {
    const hasEntry = okScreens.some(
      ({ def }) =>
        reached.has(def.id) &&
        def.panels.some((p) => p.type === 'builtin' && p.name === ESUNA_CAREGIVER_ENTRY),
    )
    if (!hasEntry) {
      errors.push({ code: 'caregiverMissing', detail: { name: ESUNA_CAREGIVER_ENTRY } })
      return fail()
    }
  }

  const doc: MasumelDoc = {
    format: data.format as string,
    app: data.app as string,
    base: data.base as string,
    locale: data.locale as string,
    ...(isPlainObject(data.meta) ? { meta: { ...(data.meta as MasumelMeta) } } : {}),
    screens: okScreens.map((s) => s.def),
  }
  return { doc, errors, warnings }
}

/** パネル 1 つの構造を検査する。通れば正規化したパネル、通らなければ null */
function checkPanel(
  raw: unknown,
  where: { screen: MasumelIssue['screen']; panel: number },
  errors: MasumelIssue[],
  warnings: MasumelIssue[],
  options: MasumelCheckOptions,
  /** esuna: 画面の種別(読めたときだけ)。マスの番号の範囲に使う */
  kind?: EsunaKind,
): PanelDef | null {
  const app = options.app
  const pos = isPlainObject(raw) && Number.isInteger(raw.pos) ? (raw.pos as number) : undefined
  const at = { screen: where.screen, panel: where.panel, ...(pos !== undefined ? { pos } : {}) }
  if (!isPlainObject(raw)) {
    errors.push({ ...at, code: 'notObjectValue', detail: { key: 'panels' } })
    return null
  }
  if (raw.type === undefined) {
    errors.push({ ...at, code: 'missingKey', detail: { key: 'type' } })
    return null
  }
  if (typeof raw.type !== 'string' || !(PANEL_TYPES as readonly string[]).includes(raw.type)) {
    errors.push({ ...at, code: 'panelType', detail: { value: String(raw.type) } })
    return null
  }
  if (unsupportedTypes(app).includes(raw.type)) {
    errors.push({ ...at, code: 'appPanelType', detail: { value: raw.type, app } })
    return null
  }
  const type = raw.type as PanelType
  let ok = true
  for (const key of Object.keys(raw)) {
    if (!PANEL_KEYS[type].includes(key)) {
      errors.push({ ...at, code: 'unknownKey', detail: { key } })
      ok = false
    } else if (
      (key === 'pos' && app === 'libra') ||
      ((key === 'urgent' || key === 'ask') && app === 'esuna')
    ) {
      errors.push({ ...at, code: 'appKey', detail: { key, app } })
      ok = false
    }
  }
  const required = app === 'esuna' ? [...PANEL_REQUIRED[type], 'pos'] : PANEL_REQUIRED[type]
  for (const key of required) {
    if (raw[key] === undefined) {
      errors.push({ ...at, code: 'missingKey', detail: { key } })
      ok = false
    }
  }
  if (app === 'esuna' && raw.pos !== undefined && !Number.isInteger(raw.pos)) {
    // 種別が読めないときは、どちらかの種別で置ける番号の範囲(1〜7)を言う
    const positions = kind !== undefined ? positionsOf({ kind }) : ESUNA_POSITIONS.MAIN
    errors.push({
      ...at,
      code: 'posValue',
      detail: {
        value: String(raw.pos),
        min: positions[0],
        max: positions[positions.length - 1],
        ...(kind !== undefined ? { kind } : {}),
      },
    })
    ok = false
  }
  if (!ok) return null

  const text = (key: 'label' | 'text'): boolean => {
    if (isText(raw[key])) return true
    errors.push({ ...at, code: 'notText', detail: { key } })
    return false
  }
  const icon = (): boolean => {
    if (raw.icon === undefined) return true
    if (typeof raw.icon !== 'string' || !ICON_PATTERN.test(raw.icon)) {
      errors.push({ ...at, code: 'iconPattern', detail: { value: String(raw.icon) } })
      return false
    }
    if (!options.isKnownIcon(raw.icon))
      warnings.push({ ...at, code: 'iconUnknown', detail: { value: raw.icon } })
    return true
  }
  /** pos(esuna)と icon を、決まった順で付ける */
  const finish = <T extends PanelDef>(panel: T): T => {
    const out = { ...(pos !== undefined ? { pos } : {}), ...panel } as T
    return typeof raw.icon === 'string' ? ({ ...out, icon: raw.icon } as T) : out
  }

  switch (type) {
    case 'phrase': {
      if (typeof raw.id !== 'string' || !ID_PATTERN.test(raw.id)) {
        errors.push({ ...at, code: 'idPattern', detail: { key: 'id', value: String(raw.id) } })
        ok = false
      }
      ok = text('label') && ok
      ok = text('text') && ok
      if (
        raw.ask !== undefined &&
        (typeof raw.ask !== 'string' || !askNames(app).includes(raw.ask))
      ) {
        errors.push({ ...at, code: 'askValue', detail: { value: String(raw.ask) } })
        ok = false
      }
      if (raw.urgent !== undefined && raw.urgent !== true) {
        errors.push({ ...at, code: 'notTrue', detail: { key: 'urgent' } })
        ok = false
      }
      ok = icon() && ok
      if (!ok) return null
      return finish<PhrasePanel>({
        type,
        id: raw.id as string,
        label: raw.label as string,
        text: raw.text as string,
        ...(raw.ask !== undefined ? { ask: raw.ask as string } : {}),
        ...(raw.urgent === true ? { urgent: true as const } : {}),
      })
    }
    case 'screen': {
      if (typeof raw.to !== 'string' || !ID_PATTERN.test(raw.to)) {
        errors.push({ ...at, code: 'idPattern', detail: { key: 'to', value: String(raw.to) } })
        ok = false
      }
      ok = text('label') && ok
      ok = icon() && ok
      if (!ok) return null
      return finish<ScreenPanel>({ type, to: raw.to as string, label: raw.label as string })
    }
    case 'keyboard': {
      ok = text('label') && ok
      ok = icon() && ok
      if (!ok) return null
      return finish<KeyboardPanel>({ type, label: raw.label as string })
    }
    case 'pattern': {
      ok = text('label') && ok
      ok = icon() && ok
      if (!ok) return null
      return finish<PatternPanel>({ type, label: raw.label as string })
    }
    case 'bbs': {
      ok = text('label') && ok
      const boards = checkBoards(raw.boards, at, errors)
      ok = boards !== null && ok
      ok = icon() && ok
      if (!ok || boards === null) return null
      return finish<BbsPanel>({ type, label: raw.label as string, boards })
    }
    case 'builtin': {
      const names = [...builtinNames(app), ...reservedNames(app)]
      if (typeof raw.name !== 'string' || !names.includes(raw.name)) {
        errors.push({
          ...at,
          code: 'builtinName',
          detail: { value: String(raw.name), names: builtinNames(app).join(', ') },
        })
        ok = false
      } else if (reservedNames(app).includes(raw.name)) {
        warnings.push({ ...at, code: 'reservedBuiltin', detail: { name: raw.name } })
      }
      ok = text('label') && ok
      ok = icon() && ok
      if (!ok) return null
      return finish<BuiltinPanel>({ type, name: raw.name as string, label: raw.label as string })
    }
    case 'empty':
      return finish({ type })
  }
}

/**
 * bbs パネルの板の一覧を検査する(仕様 6.4)。1〜6 つの板で、どれも id(Nostalgic BBS の公開 ID の形)と
 * name(空でない文字列)だけを持ち、同じパネルの中で id が重ならない。通れば正規化した板の一覧、通らなければ null。
 * 板のことは detail.board(1 から)で場所を言う
 */
function checkBoards(
  raw: unknown,
  at: Pick<MasumelIssue, 'screen' | 'panel' | 'pos'>,
  errors: MasumelIssue[],
): BbsBoard[] | null {
  if (!Array.isArray(raw)) {
    errors.push({ ...at, code: 'notArray', detail: { key: 'boards' } })
    return null
  }
  let ok = true
  if (raw.length < BBS_BOARDS.min || raw.length > BBS_BOARDS.max) {
    errors.push({
      ...at,
      code: 'boardsCount',
      detail: { count: raw.length, min: BBS_BOARDS.min, max: BBS_BOARDS.max },
    })
    ok = false
  }
  const boards: BbsBoard[] = []
  const seen = new Set<string>()
  ;(raw as unknown[]).forEach((item, i) => {
    const board = i + 1
    if (!isPlainObject(item)) {
      errors.push({ ...at, code: 'notObjectValue', detail: { key: 'boards', board } })
      ok = false
      return
    }
    let boardOk = true
    for (const key of Object.keys(item)) {
      if (!(BOARD_KEYS as readonly string[]).includes(key)) {
        errors.push({ ...at, code: 'unknownKey', detail: { key, board } })
        boardOk = false
      }
    }
    for (const key of BOARD_KEYS) {
      if (item[key] === undefined) {
        errors.push({ ...at, code: 'missingKey', detail: { key, board } })
        boardOk = false
      }
    }
    if (item.id !== undefined) {
      if (typeof item.id !== 'string' || !BBS_BOARD_ID_PATTERN.test(item.id)) {
        errors.push({ ...at, code: 'boardId', detail: { board, value: String(item.id) } })
        boardOk = false
      } else if (seen.has(item.id)) {
        errors.push({ ...at, code: 'duplicateBoard', detail: { board, id: item.id } })
        boardOk = false
      } else {
        seen.add(item.id)
      }
    }
    if (item.name !== undefined && !isText(item.name)) {
      errors.push({ ...at, code: 'notText', detail: { key: 'name', board } })
      boardOk = false
    }
    if (boardOk) boards.push({ id: item.id as string, name: item.name as string })
    else ok = false
  })
  return ok ? boards : null
}
