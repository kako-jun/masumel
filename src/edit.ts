// パネル定義を書き換える関数(介助者メニューの編集画面のため)。どれも元のパネル定義を変えず、
// 新しいパネル定義を返す。画面の言葉や、どの定型文を消せないかはアプリが決めるので、ここでは
// 引数(isLocked など)で受け取る。
import {
  ESUNA_FIXED_POSITIONS,
  layoutOf,
  panelCapacity,
  positionsOf,
  rootScreenId,
} from './apps.js'
import { baseRelation } from './base.js'
import type { BbsBoard, MasumelApp, MasumelDoc, PanelDef, PanelType, ScreenDef } from './types.js'

/** パネルが消せない・変えられない・動かせないか(アプリが決める。例: libra の返事の 続けて・やめて・変えて) */
export type LockedPanel = (screenId: string, panel: PanelDef) => boolean

/** 画面を id で引く */
export function findScreen(doc: MasumelDoc, id: string): ScreenDef | undefined {
  return doc.screens.find((s) => s.id === id)
}

function appOf(doc: MasumelDoc): MasumelApp {
  return doc.app === 'esuna' ? 'esuna' : 'libra'
}

/** 画面のパネルを、見える順(libra は並び順、esuna はマスの番号の小さい順)に並べる */
export function orderedPanels(doc: MasumelDoc, screen: ScreenDef): PanelDef[] {
  if (layoutOf(appOf(doc)) === 'order') return screen.panels
  return [...screen.panels].sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0))
}

/** 画面の一覧の 1 項目。ルートから下の画面へ進むパネルをたどった順 */
export interface ScreenOutlineItem {
  screen: ScreenDef
  /** ルートを 0 とした深さ */
  depth: number
  /** ルートからの道順(下の画面へ進むパネルのラベル。ルートは空) */
  path: string[]
  /** 親の画面の id(ルートは無し) */
  parentId?: string
}

/** ルートからたどれる画面を、ルート・その下の画面の順(深さ優先、パネルの見える順)に並べる */
export function screenOutline(doc: MasumelDoc): ScreenOutlineItem[] {
  const root = rootScreenId(doc)
  if (root === undefined) return []
  const out: ScreenOutlineItem[] = []
  const seen = new Set<string>()
  const visit = (id: string, depth: number, path: string[], parentId?: string) => {
    const screen = findScreen(doc, id)
    if (!screen || seen.has(id)) return
    seen.add(id)
    out.push({ screen, depth, path, ...(parentId !== undefined ? { parentId } : {}) })
    for (const panel of orderedPanels(doc, screen)) {
      if (panel.type === 'screen') visit(panel.to, depth + 1, [...path, panel.label], id)
    }
  }
  visit(root, 0, [])
  return out
}

/** ルートからたどれる画面の id */
export function reachableIds(doc: MasumelDoc): Set<string> {
  return new Set(screenOutline(doc).map((item) => item.screen.id))
}

/** 画面とその下の画面の id(画面そのものを含む。下の画面へ進むパネルをたどる) */
export function subtreeIds(doc: MasumelDoc, screenId: string): string[] {
  const out: string[] = []
  const queue = [screenId]
  while (queue.length > 0) {
    const id = queue.shift() as string
    if (out.includes(id)) continue
    const screen = findScreen(doc, id)
    if (!screen) continue
    out.push(id)
    for (const panel of screen.panels) if (panel.type === 'screen') queue.push(panel.to)
  }
  return out
}

/** 書き換えでルートからたどれなくなった画面を消す(書き換える前にもたどれなかった画面は残す) */
function pruneDetached(before: MasumelDoc, after: MasumelDoc): MasumelDoc {
  const was = reachableIds(before)
  const now = reachableIds(after)
  const screens = after.screens.filter((s) => !was.has(s.id) || now.has(s.id))
  return screens.length === after.screens.length ? after : { ...after, screens }
}

/** 深い写し(パネル定義は JSON の値だけでできている) */
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function withScreen(doc: MasumelDoc, screen: ScreenDef): MasumelDoc {
  return { ...doc, screens: doc.screens.map((s) => (s.id === screen.id ? screen : s)) }
}

function sortByPos(panels: PanelDef[]): PanelDef[] {
  return [...panels].sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0))
}

/** 画面の題名を変える */
export function setScreenTitle(doc: MasumelDoc, screenId: string, title: string): MasumelDoc {
  const screen = findScreen(doc, screenId)
  return screen ? withScreen(doc, { ...screen, title }) : doc
}

/**
 * 画面の index 番目(見える順。0 から)のパネルを panel に替える。
 * 下の画面へ進むパネルの行き先は変えない(行き先の画面を消さないため)
 */
export function updatePanel(
  doc: MasumelDoc,
  screenId: string,
  index: number,
  panel: PanelDef,
): MasumelDoc {
  const screen = findScreen(doc, screenId)
  if (!screen) return doc
  const panels = [...orderedPanels(doc, screen)]
  if (index < 0 || index >= panels.length) return doc
  const pos = panels[index].pos
  panels[index] = pos !== undefined ? { ...panel, pos } : panel
  return withScreen(doc, { ...screen, panels })
}

/** 画面とその下の画面に、消せないパネル(isLocked)があるか */
export function subtreeHasLocked(
  doc: MasumelDoc,
  screenId: string,
  isLocked?: LockedPanel,
): boolean {
  if (!isLocked) return false
  return subtreeIds(doc, screenId).some((id) =>
    (findScreen(doc, id)?.panels ?? []).some((p) => isLocked(id, p)),
  )
}

/**
 * 画面の index 番目のパネルを消せるか。消せないパネル(isLocked)は消せない。
 * 下の画面へ進むパネルは、行き先の画面かその下の画面に消せないパネルがあれば消せない
 * (消すと、消せないパネルもいっしょに消えるため)
 */
export function canRemovePanel(
  doc: MasumelDoc,
  screenId: string,
  index: number,
  isLocked?: LockedPanel,
): boolean {
  const screen = findScreen(doc, screenId)
  if (!screen) return false
  const target = orderedPanels(doc, screen)[index]
  if (!target) return false
  if (isLocked?.(screenId, target)) return false
  return !(target.type === 'screen' && subtreeHasLocked(doc, target.to, isLocked))
}

/**
 * 画面の index 番目のパネルを消す。esuna では、マスを空きマス(empty)にする。
 * 下の画面へ進むパネルを消すと、その下の画面も全部消える。
 * 消せないとき(canRemovePanel が false のとき)は null
 */
export function removePanel(
  doc: MasumelDoc,
  screenId: string,
  index: number,
  isLocked?: LockedPanel,
): MasumelDoc | null {
  if (!canRemovePanel(doc, screenId, index, isLocked)) return null
  const screen = findScreen(doc, screenId) as ScreenDef
  const panels = [...orderedPanels(doc, screen)]
  const target = panels[index]
  if (layoutOf(appOf(doc)) === 'pos') panels[index] = { pos: target.pos, type: 'empty' }
  else panels.splice(index, 1)
  return pruneDetached(doc, withScreen(doc, { ...screen, panels }))
}

/**
 * ルートからたどれない画面(パネルの画面に出ない画面)。取り込んだファイルにあることがある。
 * ルートが無いときは空(全部を「たどれない」としない)
 */
export function unreachableScreens(doc: MasumelDoc): ScreenDef[] {
  if (rootScreenId(doc) === undefined) return []
  const reached = reachableIds(doc)
  return doc.screens.filter((s) => !reached.has(s.id))
}

/** ルートからたどれない画面を、中のパネルごと消す */
export function removeUnreachableScreens(doc: MasumelDoc): MasumelDoc {
  const unreachable = new Set(unreachableScreens(doc).map((s) => s.id))
  if (unreachable.size === 0) return doc
  return { ...doc, screens: doc.screens.filter((s) => !unreachable.has(s.id)) }
}

/** 下の画面へ進むパネルを消すと、いっしょに消える画面の数(行き先の画面とその下) */
export function removedScreenCount(doc: MasumelDoc, panel: PanelDef): number {
  return panel.type === 'screen' ? subtreeIds(doc, panel.to).length : 0
}

/**
 * index 番目のパネルを delta(-1 は前、1 は後ろ)へ動かせるか。
 * libra は隣のパネルと入れ替える。esuna は隣の番号のマスと入れ替える(空きマスとも入れ替わる)。
 * 消せないパネル(isLocked)は動かさず、ほかのパネルと入れ替えもしない
 */
export function canMovePanel(
  doc: MasumelDoc,
  screenId: string,
  index: number,
  delta: -1 | 1,
  isLocked?: LockedPanel,
): boolean {
  const screen = findScreen(doc, screenId)
  if (!screen) return false
  const panels = orderedPanels(doc, screen)
  const panel = panels[index]
  if (!panel) return false
  const locked = (p: PanelDef) => isLocked?.(screenId, p) ?? false
  if (locked(panel)) return false
  if (layoutOf(appOf(doc)) === 'order') {
    const target = panels[index + delta]
    return target !== undefined && !locked(target)
  }
  const positions = positionsOf(screen)
  const at = positions.indexOf(panel.pos ?? 0)
  const nextPos = positions[at + delta]
  if (at < 0 || nextPos === undefined) return false
  const other = panels.find((p) => p.pos === nextPos)
  return !other || !locked(other)
}

/** index 番目のパネルを delta へ動かす。動かした後のパネルの添字も返す(動かせなければ元のまま) */
export function movePanel(
  doc: MasumelDoc,
  screenId: string,
  index: number,
  delta: -1 | 1,
  isLocked?: LockedPanel,
): { doc: MasumelDoc; index: number } {
  const screen = findScreen(doc, screenId)
  if (!screen || !canMovePanel(doc, screenId, index, delta, isLocked)) return { doc, index }
  const panels = [...orderedPanels(doc, screen)]
  if (layoutOf(appOf(doc)) === 'order') {
    const target = index + delta
    ;[panels[index], panels[target]] = [panels[target], panels[index]]
    return { doc: withScreen(doc, { ...screen, panels }), index: target }
  }
  const positions = positionsOf(screen)
  const moving = panels[index]
  const nextPos = positions[positions.indexOf(moving.pos ?? 0) + delta]
  const otherIndex = panels.findIndex((p) => p.pos === nextPos)
  if (otherIndex >= 0) {
    const other = panels[otherIndex]
    panels[otherIndex] = { ...other, pos: moving.pos }
  } else {
    panels.push({ pos: moving.pos, type: 'empty' })
  }
  panels[index] = { ...moving, pos: nextPos }
  const sorted = sortByPos(panels)
  return {
    doc: withScreen(doc, { ...screen, panels: sorted }),
    index: sorted.findIndex((p) => p.pos === nextPos),
  }
}

/**
 * 画面の index 番目のパネルを、選んだマスへ動かす(編集画面の「移動」)。
 * libra の to は見える順の添字(空きマスを選んだら末尾)で、間のパネルは 1 つずつずれる。
 * esuna の to はマスの番号で、そのマスにあるパネル(空きマス)と入れ替える。
 * 動かせないとき(消せないパネル isLocked や固定マスが関わるとき、同じマスを選んだとき)は null
 */
export function placePanel(
  doc: MasumelDoc,
  screenId: string,
  index: number,
  to: number,
  isLocked?: LockedPanel,
): MasumelDoc | null {
  const screen = findScreen(doc, screenId)
  if (!screen) return null
  const panels = [...orderedPanels(doc, screen)]
  const moving = panels[index]
  const locked = (p: PanelDef) => isLocked?.(screenId, p) ?? false
  if (!moving || locked(moving)) return null
  if (layoutOf(appOf(doc)) === 'order') {
    const target = Math.min(Math.max(0, to), panels.length - 1)
    if (target === index) return null
    let next = doc
    let at = index
    const delta = target > index ? 1 : -1
    while (at !== target) {
      const moved = movePanel(next, screenId, at, delta, isLocked)
      if (moved.index === at) return null
      next = moved.doc
      at = moved.index
    }
    return next
  }
  if (moving.pos === to || !positionsOf(screen).includes(to)) return null
  const otherIndex = panels.findIndex((p) => p.pos === to)
  const other = panels[otherIndex]
  if (other && locked(other)) return null
  if (other) panels[otherIndex] = { ...other, pos: moving.pos }
  else panels.push({ pos: moving.pos, type: 'empty' })
  panels[index] = { ...moving, pos: to }
  return withScreen(doc, { ...screen, panels: sortByPos(panels) })
}

/** 画面の空いているマスの数(libra は置けるパネルの残り、esuna は空きマスと書いていないマス) */
export function freeSlots(doc: MasumelDoc, screenId: string): number {
  return freePositions(doc, screenId).length
}

/**
 * パネルを足せる場所。libra は残りの数だけ並べた末尾の添字、esuna は空いているマスの番号
 */
export function freePositions(doc: MasumelDoc, screenId: string): number[] {
  const screen = findScreen(doc, screenId)
  if (!screen) return []
  const app = appOf(doc)
  if (layoutOf(app) === 'order') {
    const free = panelCapacity(app, screen) - screen.panels.length
    return Array.from({ length: Math.max(0, free) }, (_, i) => screen.panels.length + i)
  }
  return positionsOf(screen).filter((pos) => {
    const panel = screen.panels.find((p) => p.pos === pos)
    return !panel || panel.type === 'empty'
  })
}

/** 新しい画面の id(screen-1 のように、どの画面とも重ならない値) */
export function newScreenId(doc: MasumelDoc): string {
  const used = new Set(doc.screens.map((s) => s.id))
  let n = 1
  while (used.has(`screen-${n}`)) n += 1
  return `screen-${n}`
}

/** 新しい定型文の id(custom-1 のように、その画面のどの定型文とも重ならない値) */
export function newPhraseId(doc: MasumelDoc, screenId: string): string {
  const used = new Set<string>()
  for (const panel of findScreen(doc, screenId)?.panels ?? []) {
    if (panel.type === 'phrase') used.add(panel.id)
  }
  let n = 1
  while (used.has(`custom-${n}`)) n += 1
  return `custom-${n}`
}

/** 新しい空の画面(esuna は種別 M で、置けるマスを全部空きマスにする) */
function emptyScreen(doc: MasumelDoc, id: string, title: string): ScreenDef {
  if (appOf(doc) === 'esuna') {
    return {
      id,
      title,
      kind: 'M',
      panels: positionsOf({ kind: 'M' }).map((pos) => ({ pos, type: 'empty' as const })),
    }
  }
  return { id, title, panels: [] }
}

/**
 * 種類 type の新しいパネルを作る。下の画面へ進むパネルなら、行き先の空の画面も作って返す。
 * extra はアプリが足す既定(libra の痛い場所の定型文の ask など)
 */
export function makePanel(
  doc: MasumelDoc,
  screenId: string,
  type: PanelType,
  label: string,
  extra: Partial<PanelDef> = {},
): { panel: PanelDef; screen?: ScreenDef } {
  switch (type) {
    case 'phrase':
      return {
        panel: {
          type,
          id: newPhraseId(doc, screenId),
          label,
          text: '',
          ...(extra as object),
        } as PanelDef,
      }
    case 'screen': {
      const id = newScreenId(doc)
      return { panel: { type, to: id, label }, screen: emptyScreen(doc, id, label) }
    }
    case 'keyboard':
    case 'pattern':
      return { panel: { type, label } }
    case 'bbs':
      // 板の一覧はアプリが渡す(アプリが知っている板。仕様 11.1)。渡さなければ空(検査で止まる)
      return {
        panel: {
          type,
          label,
          boards: clone((extra as { boards?: BbsBoard[] }).boards ?? []),
        },
      }
    case 'builtin':
      return { panel: { type, name: String((extra as { name?: string }).name ?? ''), label } }
    case 'empty':
      return { panel: { type } }
  }
}

/**
 * 新しい builtin のパネルに付ける機能の名前。names(アプリが選べるようにした名前)のうち、パネル定義のどの画面にも
 * まだ無い最初の名前。全部あれば最初の名前。names が空なら undefined
 */
export function defaultBuiltinName(doc: MasumelDoc, names: readonly string[]): string | undefined {
  const used = new Set(
    doc.screens.flatMap((s) => s.panels.flatMap((p) => (p.type === 'builtin' ? [p.name] : []))),
  )
  return names.find((name) => !used.has(name)) ?? names[0]
}

/**
 * 画面にパネルを足す。at は libra では入れる添字(省くと末尾)、esuna では置くマスの番号(省くと空いている最初のマス)。
 * 下の画面へ進むパネルなら、行き先の画面 newScreen も足す。置けなければ null。
 * 返す index は、足したパネルの見える順の添字
 */
export function addPanel(
  doc: MasumelDoc,
  screenId: string,
  panel: PanelDef,
  at?: number,
  newScreen?: ScreenDef,
): { doc: MasumelDoc; index: number } | null {
  const screen = findScreen(doc, screenId)
  if (!screen) return null
  const free = freePositions(doc, screenId)
  if (free.length === 0) return null
  const screens = newScreen ? [...doc.screens, newScreen] : doc.screens
  if (layoutOf(appOf(doc)) === 'order') {
    const index =
      at === undefined ? screen.panels.length : Math.max(0, Math.min(at, screen.panels.length))
    const panels = [...screen.panels]
    panels.splice(index, 0, panel)
    return { doc: withScreen({ ...doc, screens }, { ...screen, panels }), index }
  }
  const pos = at !== undefined && free.includes(at) ? at : free[0]
  const panels = sortByPos([
    ...screen.panels.filter((p) => p.pos !== pos),
    { ...panel, pos } as PanelDef,
  ])
  return {
    doc: withScreen({ ...doc, screens }, { ...screen, panels }),
    index: panels.findIndex((p) => p.pos === pos),
  }
}

/** 画面とその下の画面に、空きマスでないパネルがあるか(下の画面へ進むパネルの種類を変えてよいかに使う) */
export function subtreeHasPanels(doc: MasumelDoc, screenId: string): boolean {
  return subtreeIds(doc, screenId).some((id) =>
    (findScreen(doc, id)?.panels ?? []).some((p) => p.type !== 'empty'),
  )
}

/**
 * index 番目のパネルの種類を変える。ラベルは残す。定型文にするときは伝える文を空にする(書いてもらう)。
 * 下の画面へ進むパネルから変えるときは、行き先の画面(パネルが無いものに限る)を消す。
 * 行き先の画面やその下にパネルがあるときは変えない(null を返す。先にパネルを消してもらう)
 */
export function changePanelType(
  doc: MasumelDoc,
  screenId: string,
  index: number,
  type: PanelType,
  extra: Partial<PanelDef> = {},
): MasumelDoc | null {
  const screen = findScreen(doc, screenId)
  if (!screen) return null
  const current = orderedPanels(doc, screen)[index]
  if (!current) return null
  if (current.type === type) return doc
  if (current.type === 'screen' && subtreeHasPanels(doc, current.to)) return null
  const label = current.type === 'empty' ? '' : current.label
  const made = makePanel(doc, screenId, type, label, extra)
  let next = updatePanel(doc, screenId, index, made.panel)
  if (made.screen) next = { ...next, screens: [...next.screens, made.screen] }
  return pruneDetached(doc, next)
}

/**
 * 画面を標準ツリーの同じ画面に戻す。下の画面のうち、パネル定義に無いものは標準ツリーから足す
 * (あるものは今のまま)。戻したことでたどれなくなった画面は消す。標準ツリーに無い画面は変えない
 */
export function resetScreen(doc: MasumelDoc, standard: MasumelDoc, screenId: string): MasumelDoc {
  const source = findScreen(standard, screenId)
  if (!source || !findScreen(doc, screenId)) return doc
  let next = withScreen(doc, clone(source))
  for (const id of subtreeIds(standard, screenId)) {
    if (findScreen(next, id)) continue
    const add = findScreen(standard, id)
    if (add) next = { ...next, screens: [...next.screens, clone(add)] }
  }
  return pruneDetached(doc, next)
}

/**
 * 標準ツリーのパネルとパネル定義のパネルを、同じパネルとみなす鍵(仕様 §12.2 の「標準に増えたパネル」)。
 * 定型文は画面の id と定型文の id、下の画面へ進むパネルは行き先、文字盤・パターン作文・掲示板は画面の id と種類、
 * builtin は名前。空きマスは鍵を持たない(null)
 */
export function panelKey(screenId: string, panel: PanelDef): string | null {
  switch (panel.type) {
    case 'phrase':
      return `phrase:${screenId}:${panel.id}`
    case 'screen':
      return `screen:${panel.to}`
    case 'keyboard':
    case 'pattern':
    case 'bbs':
      return `${panel.type}:${screenId}`
    case 'builtin':
      return `builtin:${panel.name}`
    case 'empty':
      return null
  }
}

/** 標準に増えたパネル 1 つ */
export interface StandardAddition {
  key: string
  /** パネルを足す画面の id(パネル定義にある画面) */
  screenId: string
  /** 標準ツリーのパネル */
  panel: PanelDef
  /** 下の画面へ進むパネルのとき、いっしょに足す画面の数(行き先とその下) */
  screens: number
}

/**
 * 標準ツリーにあって、パネル定義に無いパネル。パネル定義にある画面に足せるものだけを、標準ツリーの画面の
 * 一覧の順に返す(パネル定義に無い画面の中のパネルは、その画面へ進むパネルといっしょに足す)
 */
export function standardAdditions(doc: MasumelDoc, standard: MasumelDoc): StandardAddition[] {
  const have = new Set<string>()
  for (const screen of doc.screens) {
    for (const panel of screen.panels) {
      const key = panelKey(screen.id, panel)
      if (key) have.add(key)
    }
  }
  const out: StandardAddition[] = []
  for (const { screen } of screenOutline(standard)) {
    if (!findScreen(doc, screen.id)) continue
    for (const panel of orderedPanels(standard, screen)) {
      const key = panelKey(screen.id, panel)
      if (!key || have.has(key)) continue
      if (panel.type === 'screen' && findScreen(doc, panel.to)) continue
      out.push({
        key,
        screenId: screen.id,
        panel,
        screens: panel.type === 'screen' ? subtreeIds(standard, panel.to).length : 0,
      })
    }
  }
  return out
}

/**
 * 標準に増えたパネルを、パネル定義に足す。下の画面へ進むパネルなら、行き先とその下の画面も標準ツリーから
 * 足す(パネル定義に同じ id の画面があれば、それは足さない)。at は addPanel と同じ(省くと、libra は末尾、
 * esuna は標準ツリーと同じマスが空いていればそこ、空いていなければ空いている最初のマス)。置けなければ null
 */
export function addStandardPanel(
  doc: MasumelDoc,
  standard: MasumelDoc,
  addition: StandardAddition,
  at?: number,
): MasumelDoc | null {
  const panel = clone(addition.panel)
  const place =
    at ??
    (layoutOf(appOf(doc)) === 'pos' && panel.pos !== undefined
      ? freePositions(doc, addition.screenId).includes(panel.pos)
        ? panel.pos
        : undefined
      : undefined)
  const added = addPanel(doc, addition.screenId, panel, place)
  if (!added) return null
  let next = added.doc
  if (panel.type === 'screen') {
    for (const id of subtreeIds(standard, panel.to)) {
      if (findScreen(next, id)) continue
      const screen = findScreen(standard, id)
      if (screen) next = { ...next, screens: [...next.screens, clone(screen)] }
    }
  }
  return next
}

/**
 * パネル定義の base が、標準ツリーの base と同じ名前で、版が古いか(仕様 §12.2 の「標準に増えたパネル」を
 * 出すとき)。版が同じ・新しい・読めないときは false(base を古くしないため)
 */
export function isOlderBase(base: string, standardBase: string): boolean {
  return baseRelation(base, standardBase) === 'older'
}

/** 2 つのパネル定義が同じか */
export function sameDoc(a: MasumelDoc, b: MasumelDoc): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** esuna の固定マスの番号(画面の種別ごと)。libra は固定マスを並びの先頭に置くので番号を持たない */
export function fixedPositions(screen: Pick<ScreenDef, 'kind'>): readonly number[] {
  return screen.kind === 'MAIN' ? ESUNA_FIXED_POSITIONS.MAIN : ESUNA_FIXED_POSITIONS.M
}
