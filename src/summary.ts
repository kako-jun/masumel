// 共有されたパネル定義を取り込む前の確認(仕様 11.2)のための関数。ファイルのあらましと、今のパネル定義から
// 何が変わるかを数える。文にするのはアプリ(アプリの言葉と言語で言うため)。
import type { MasumelDoc, ScreenDef } from './types.js'
import { orderedPanels, screenOutline } from './edit.js'

/** パネル定義のあらまし */
export interface MasumelSummary {
  app: string
  base: string
  locale: string
  /** meta.title(書いてあるときだけ) */
  title?: string
  /** meta.author(書いてあるときだけ) */
  author?: string
  /** ルート画面からたどれる画面の数(ルート画面を含む) */
  screens: number
  /** たどれる画面にある、空きマスでないパネルの数 */
  panels: number
  /** ルート画面からたどれない(アプリが使わない)画面の数 */
  unusedScreens: number
}

/** 画面を名指すための id と題名 */
export interface ScreenRef {
  id: string
  title: string
}

/** 今のパネル定義を、取り込むパネル定義に置き換えると変わること(どちらもたどれる画面だけを比べる) */
export interface MasumelChanges {
  /** 取り込むと増える画面(取り込むパネル定義の画面の一覧の順) */
  added: ScreenRef[]
  /** 取り込むとなくなる画面(今のパネル定義の画面の一覧の順) */
  removed: ScreenRef[]
  /** 両方にあって、題名・種別・パネルのどれかが違う画面(取り込むパネル定義の画面の一覧の順) */
  changed: ScreenRef[]
  /** 画面とパネルが全部同じ(added・removed・changed がどれも空)。base と meta は比べない */
  same: boolean
}

function ref(screen: ScreenDef): ScreenRef {
  return { id: screen.id, title: screen.title }
}

/** パネル定義のあらまし(仕様 11.2) */
export function summarizeMasumel(doc: MasumelDoc): MasumelSummary {
  const outline = screenOutline(doc)
  let panels = 0
  for (const { screen } of outline) {
    for (const panel of screen.panels) if (panel.type !== 'empty') panels++
  }
  return {
    app: doc.app,
    base: doc.base,
    locale: doc.locale,
    ...(doc.meta?.title !== undefined ? { title: doc.meta.title } : {}),
    ...(doc.meta?.author !== undefined ? { author: doc.meta.author } : {}),
    screens: outline.length,
    panels,
    unusedScreens: doc.screens.length - outline.length,
  }
}

/** キーの順に左右されない JSON の文字列(同じ中身のパネル定義を同じと比べるため) */
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  )
}

/** 画面の中身を比べるための文字列(パネルは見える順に並べる) */
function screenShape(doc: MasumelDoc, screen: ScreenDef): string {
  return stableStringify([screen.title, screen.kind ?? null, orderedPanels(doc, screen)])
}

/**
 * 今のパネル定義(current)を、取り込むパネル定義(incoming)に置き換えると変わること(仕様 11.2)。
 * 画面は id で対応させる。どちらもルート画面からたどれる画面だけを比べる(たどれない画面はアプリが使わないため)
 */
export function compareMasumel(current: MasumelDoc, incoming: MasumelDoc): MasumelChanges {
  const now = new Map(screenOutline(current).map(({ screen }) => [screen.id, screen]))
  const next = screenOutline(incoming).map(({ screen }) => screen)
  const nextIds = new Set(next.map((s) => s.id))
  const added: ScreenRef[] = []
  const changed: ScreenRef[] = []
  for (const screen of next) {
    const before = now.get(screen.id)
    if (!before) added.push(ref(screen))
    else if (screenShape(current, before) !== screenShape(incoming, screen))
      changed.push(ref(screen))
  }
  const removed = [...now.values()].filter((s) => !nextIds.has(s.id)).map(ref)
  return {
    added,
    removed,
    changed,
    same: added.length === 0 && removed.length === 0 && changed.length === 0,
  }
}
