// 編集の関数(src/edit.ts)。libra(並び順)と esuna(マスの番号)の両方で確かめる。
import { describe, expect, it } from 'vitest'
import {
  addPanel,
  addStandardPanel,
  canMovePanel,
  changePanelType,
  defaultBuiltinName,
  findScreen,
  freePositions,
  makePanel,
  movePanel,
  newPhraseId,
  newScreenId,
  panelKey,
  placePanel,
  canRemovePanel,
  isOlderBase,
  removePanel,
  removeUnreachableScreens,
  removedScreenCount,
  unreachableScreens,
  resetScreen,
  screenOutline,
  standardAdditions,
  subtreeHasPanels,
  updatePanel,
  type MasumelDoc,
  type PanelDef,
} from '../src/index.js'

/** libra の小さな木: ホーム → 返事(続けて・待って・その他 → 返事のその他) と 要望 */
function libra(): MasumelDoc {
  return {
    format: 'masumel/1',
    app: 'libra',
    base: 'libra-standard/1',
    locale: 'ja',
    screens: [
      {
        id: 'home',
        title: 'ホーム',
        panels: [
          { type: 'screen', to: 'reply', label: '返事' },
          { type: 'screen', to: 'requests', label: '要望' },
        ],
      },
      {
        id: 'reply',
        title: '返事',
        panels: [
          { type: 'phrase', id: 'continue', label: '続けて', text: '続けてください。' },
          { type: 'phrase', id: 'wait', label: '待って', text: '待ってください。' },
          { type: 'screen', to: 'replyMore', label: 'その他' },
        ],
      },
      {
        id: 'replyMore',
        title: 'その他',
        panels: [{ type: 'phrase', id: 'thanks', label: 'ありがとう', text: 'ありがとう。' }],
      },
      { id: 'requests', title: '要望', panels: [] },
    ],
  }
}

/** esuna の小さな木: メインメニュー → 設定 */
function esuna(): MasumelDoc {
  return {
    format: 'masumel/1',
    app: 'esuna',
    base: 'esuna-standard/1',
    locale: 'ja',
    screens: [
      {
        id: 'main',
        title: 'メインメニュー',
        kind: 'MAIN',
        panels: [
          { pos: 1, type: 'screen', to: 'settings', label: '設定' },
          { pos: 2, type: 'builtin', name: 'novel-list', label: '青空文庫' },
          { pos: 3, type: 'empty' },
        ],
      },
      {
        id: 'settings',
        title: '設定',
        kind: 'M',
        panels: [
          { pos: 2, type: 'builtin', name: 'caregiver-menu', label: '介助者メニュー' },
          { pos: 3, type: 'empty' },
          { pos: 4, type: 'empty' },
          { pos: 5, type: 'empty' },
          { pos: 6, type: 'empty' },
          { pos: 7, type: 'empty' },
        ],
      },
    ],
  }
}

const labels = (doc: MasumelDoc, id: string) =>
  findScreen(doc, id)!.panels.map((p) => (p.type === 'empty' ? `(${p.pos ?? ''})` : p.label))
const locked = (_screen: string, p: PanelDef) => p.type === 'phrase' && p.id === 'continue'

describe('screenOutline', () => {
  it('ルートから、パネルの並びの順に深さ優先でたどる。道順は下の画面へ進むパネルのラベル', () => {
    const out = screenOutline(libra()).map((i) => [i.screen.id, i.depth, i.path.join(' › ')])
    expect(out).toEqual([
      ['home', 0, ''],
      ['reply', 1, '返事'],
      ['replyMore', 2, '返事 › その他'],
      ['requests', 1, '要望'],
    ])
  })

  it('esuna は MAIN の画面がルートで、マスの番号の順にたどる', () => {
    expect(screenOutline(esuna()).map((i) => i.screen.id)).toEqual(['main', 'settings'])
  })
})

describe('libra(並び順)', () => {
  it('動かす: 隣と入れ替える。消せないパネルとは入れ替えない', () => {
    const doc = libra()
    expect(canMovePanel(doc, 'reply', 1, -1, locked)).toBe(false)
    expect(canMovePanel(doc, 'reply', 0, 1, locked)).toBe(false)
    expect(canMovePanel(doc, 'reply', 1, 1, locked)).toBe(true)
    const moved = movePanel(doc, 'reply', 1, 1, locked)
    expect(moved.index).toBe(2)
    expect(labels(moved.doc, 'reply')).toEqual(['続けて', 'その他', '待って'])
    expect(labels(doc, 'reply')).toEqual(['続けて', '待って', 'その他'])
  })

  it('消す: 下の画面へ進むパネルを消すと、その下の画面も消える', () => {
    const doc = libra()
    const panel = findScreen(doc, 'reply')!.panels[2]
    expect(removedScreenCount(doc, panel)).toBe(1)
    const next = removePanel(doc, 'reply', 2)!
    expect(labels(next, 'reply')).toEqual(['続けて', '待って'])
    expect(findScreen(next, 'replyMore')).toBeUndefined()
  })

  it('消せないパネルは、そのものも、下の画面へ進むパネルを消していっしょに消すこともできない', () => {
    const doc = libra()
    // 返事の「続けて」は消せない
    expect(canRemovePanel(doc, 'reply', 0, locked)).toBe(false)
    expect(removePanel(doc, 'reply', 0, locked)).toBeNull()
    // ホーム › 返事 は、行き先の画面に消せないパネルがあるので消せない
    expect(canRemovePanel(doc, 'home', 0, locked)).toBe(false)
    expect(removePanel(doc, 'home', 0, locked)).toBeNull()
    // 下の下の画面に消せないパネルがあっても消せない
    const deep = (_s: string, p: PanelDef) => p.type === 'phrase' && p.id === 'thanks'
    expect(canRemovePanel(doc, 'home', 0, deep)).toBe(false)
    expect(canRemovePanel(doc, 'reply', 2, deep)).toBe(false)
    // 消せないパネルが無ければ消せる
    expect(canRemovePanel(doc, 'home', 1, locked)).toBe(true)
    expect(labels(removePanel(doc, 'home', 1, locked)!, 'home')).toEqual(['返事'])
    expect(canRemovePanel(doc, 'reply', 9, locked)).toBe(false)
  })

  it('たどれない画面を一覧にして、中のパネルごと消せる', () => {
    const doc = libra()
    doc.screens.push({ id: 'lost', title: '迷子', panels: [] })
    expect(unreachableScreens(doc).map((s) => s.id)).toEqual(['lost'])
    const next = removeUnreachableScreens(doc)
    expect(next.screens.map((s) => s.id)).toEqual(['home', 'reply', 'replyMore', 'requests'])
    expect(unreachableScreens(next)).toEqual([])
    expect(removeUnreachableScreens(next)).toBe(next)
    // ルートが無いときは、全部をたどれないとはしない
    const noRoot = { ...doc, screens: doc.screens.filter((s) => s.id !== 'home') }
    expect(unreachableScreens(noRoot)).toEqual([])
  })

  it('足す: 置ける数(ホーム 4・ほか 6)まで。入れる位置を選べる', () => {
    const doc = libra()
    expect(freePositions(doc, 'home')).toEqual([2, 3])
    expect(freePositions(doc, 'reply')).toHaveLength(3)
    const made = makePanel(doc, 'reply', 'phrase', '水')
    expect(made.panel).toEqual({ type: 'phrase', id: 'custom-1', label: '水', text: '' })
    const added = addPanel(doc, 'reply', made.panel, 2)!
    expect(added.index).toBe(2)
    expect(labels(added.doc, 'reply')).toEqual(['続けて', '待って', '水', 'その他'])
    let full = doc
    for (let i = 0; i < 2; i += 1)
      full = addPanel(full, 'home', makePanel(full, 'home', 'keyboard', 'k').panel)!.doc
    expect(addPanel(full, 'home', { type: 'keyboard', label: 'x' })).toBeNull()
  })

  it('下の画面を足すと、空の画面もできる。id は重ならない', () => {
    const doc = libra()
    expect(newScreenId(doc)).toBe('screen-1')
    const made = makePanel(doc, 'requests', 'screen', '食事')
    expect(made.panel).toEqual({ type: 'screen', to: 'screen-1', label: '食事' })
    expect(made.screen).toEqual({ id: 'screen-1', title: '食事', panels: [] })
    const added = addPanel(doc, 'requests', made.panel, undefined, made.screen)!
    expect(screenOutline(added.doc).map((i) => i.screen.id)).toContain('screen-1')
    expect(newScreenId(added.doc)).toBe('screen-2')
  })

  it('定型文の id は、その画面のどの定型文とも重ならない', () => {
    const doc = libra()
    const one = addPanel(doc, 'requests', makePanel(doc, 'requests', 'phrase', 'a').panel)!.doc
    expect(newPhraseId(one, 'requests')).toBe('custom-2')
    expect(newPhraseId(one, 'reply')).toBe('custom-1')
  })

  it('種類を変える: ラベルは残す。下の画面へ進むパネルは、行き先にパネルがあれば変えない', () => {
    const doc = libra()
    expect(subtreeHasPanels(doc, 'replyMore')).toBe(true)
    expect(changePanelType(doc, 'reply', 2, 'phrase')).toBeNull()
    const keyboard = changePanelType(doc, 'reply', 1, 'keyboard')!
    expect(findScreen(keyboard, 'reply')!.panels[1]).toEqual({ type: 'keyboard', label: '待って' })
    const emptied = removePanel(doc, 'replyMore', 0)!
    const phrase = changePanelType(emptied, 'reply', 2, 'phrase')!
    expect(findScreen(phrase, 'reply')!.panels[2]).toMatchObject({
      type: 'phrase',
      label: 'その他',
    })
    expect(findScreen(phrase, 'replyMore')).toBeUndefined()
  })

  it('変える: パネルを替えても、位置は変えない', () => {
    const next = updatePanel(libra(), 'reply', 1, {
      type: 'phrase',
      id: 'wait',
      label: 'まって',
      text: 'まってください。',
      urgent: true,
    })
    expect(findScreen(next, 'reply')!.panels[1]).toMatchObject({ label: 'まって', urgent: true })
  })
})

describe('esuna(マスの番号)', () => {
  it('消すとマスは空きマスになる。足すと選んだマスに置く', () => {
    const doc = esuna()
    const removed = removePanel(doc, 'main', 1)!
    expect(labels(removed, 'main')).toEqual(['設定', '(2)', '(3)'])
    expect(freePositions(removed, 'main')).toEqual([2, 3, 4, 5, 6, 7])
    const added = addPanel(
      removed,
      'main',
      { type: 'builtin', name: 'read-time', label: '時刻' },
      5,
    )!
    expect(added.index).toBe(3)
    expect(findScreen(added.doc, 'main')!.panels.at(-1)).toEqual({
      pos: 5,
      type: 'builtin',
      name: 'read-time',
      label: '時刻',
    })
  })

  it('動かす: 隣の番号のマスと入れ替える(空きマスとも、書いていないマスとも)。端では動かない', () => {
    const doc = esuna()
    expect(canMovePanel(doc, 'settings', 0, -1)).toBe(false)
    const moved = movePanel(doc, 'settings', 0, 1)
    expect(findScreen(moved.doc, 'settings')!.panels.slice(0, 2)).toEqual([
      { pos: 2, type: 'empty' },
      { pos: 3, type: 'builtin', name: 'caregiver-menu', label: '介助者メニュー' },
    ])
    expect(moved.index).toBe(1)
    const main = movePanel(doc, 'main', 2, 1)
    expect(findScreen(main.doc, 'main')!.panels.map((p) => p.pos)).toEqual([1, 2, 3, 4])
    expect(findScreen(main.doc, 'main')!.panels[3]).toEqual({ pos: 4, type: 'empty' })
  })

  it('新しい下の画面は種別 M で、2〜7 番が空きマス', () => {
    const made = makePanel(esuna(), 'main', 'screen', 'ニュース')
    expect(made.screen).toEqual({
      id: 'screen-1',
      title: 'ニュース',
      kind: 'M',
      panels: [2, 3, 4, 5, 6, 7].map((pos) => ({ pos, type: 'empty' })),
    })
  })
})

describe('標準に戻す・標準に増えたパネル', () => {
  it('画面を標準に戻す: 下の画面のうち無いものは標準から足し、たどれなくなった画面は消す', () => {
    const standard = libra()
    let doc = removePanel(libra(), 'reply', 2)!
    const made = makePanel(doc, 'reply', 'screen', '足した画面')
    doc = addPanel(doc, 'reply', made.panel, undefined, made.screen)!.doc
    const reset = resetScreen(doc, standard, 'reply')
    expect(labels(reset, 'reply')).toEqual(['続けて', '待って', 'その他'])
    expect(findScreen(reset, 'replyMore')).toEqual(findScreen(standard, 'replyMore'))
    expect(findScreen(reset, 'screen-1')).toBeUndefined()
  })

  it('base が標準より古いか: 同じ名前で版が小さいときだけ', () => {
    expect(isOlderBase('libra-standard/1', 'libra-standard/3')).toBe(true)
    expect(isOlderBase('libra-standard/3', 'libra-standard/3')).toBe(false)
    expect(isOlderBase('libra-standard/4', 'libra-standard/3')).toBe(false)
    expect(isOlderBase('libra-standard/10', 'libra-standard/9')).toBe(false)
    expect(isOlderBase('esuna-standard/1', 'libra-standard/3')).toBe(false)
    expect(isOlderBase('libra-standard/x', 'libra-standard/3')).toBe(false)
  })

  it('同じパネルとみなす鍵: 定型文は画面と id、下の画面は行き先、文字盤とパターンは画面と種類、builtin は名前', () => {
    expect(panelKey('reply', { type: 'phrase', id: 'wait', label: 'a', text: 'b' })).toBe(
      'phrase:reply:wait',
    )
    expect(panelKey('reply', { type: 'screen', to: 'x', label: 'a' })).toBe('screen:x')
    expect(panelKey('myPhrases', { type: 'pattern', label: 'a' })).toBe('pattern:myPhrases')
    expect(panelKey('a', { type: 'builtin', name: 'timer', label: 'a' })).toBe('builtin:timer')
    expect(panelKey('a', { type: 'empty' })).toBeNull()
  })

  it('標準に増えたパネルを一覧にして、足せる。消した下の画面は、中の画面ごと 1 つとして出る', () => {
    const standard = libra()
    standard.base = 'libra-standard/2'
    findScreen(standard, 'requests')!.panels.push({
      type: 'phrase',
      id: 'water',
      label: '水',
      text: '水がほしいです。',
    })
    const doc = removePanel(libra(), 'reply', 2)!
    const list = standardAdditions(doc, standard)
    expect(list.map((a) => [a.key, a.screenId, a.screens])).toEqual([
      ['screen:replyMore', 'reply', 1],
      ['phrase:requests:water', 'requests', 0],
    ])
    const withMore = addStandardPanel(doc, standard, list[0])!
    expect(labels(withMore, 'reply')).toEqual(['続けて', '待って', 'その他'])
    expect(findScreen(withMore, 'replyMore')).toEqual(findScreen(standard, 'replyMore'))
    expect(standardAdditions(withMore, standard).map((a) => a.key)).toEqual([
      'phrase:requests:water',
    ])
  })
})

describe('defaultBuiltinName', () => {
  it('まだパネル定義に無い最初の名前。全部あれば最初の名前。一覧が空なら undefined', () => {
    const doc = esuna()
    expect(defaultBuiltinName(doc, ['caregiver-menu', 'timer'])).toBe('timer')
    expect(defaultBuiltinName(doc, ['caregiver-menu'])).toBe('caregiver-menu')
    expect(defaultBuiltinName(doc, [])).toBeUndefined()
  })
})

describe('placePanel(編集画面の「移動」)', () => {
  it('libra: 前へも後ろへも、間のパネルの順を保ったまま入る', () => {
    const doc = libra()
    expect(labels(placePanel(doc, 'reply', 0, 2)!, 'reply')).toEqual(['待って', 'その他', '続けて'])
    expect(labels(placePanel(doc, 'reply', 2, 0)!, 'reply')).toEqual(['その他', '続けて', '待って'])
    expect(labels(doc, 'reply')).toEqual(['続けて', '待って', 'その他'])
  })

  it('libra: 固定パネルをまたぐ移動は null', () => {
    const doc = libra()
    expect(placePanel(doc, 'reply', 2, 0, locked)).toBeNull()
  })

  it('esuna: 選んだマスのパネルと入れ替える', () => {
    const moved = placePanel(esuna(), 'main', 0, 2)!
    expect(findScreen(moved, 'main')!.panels.map((p) => [p.pos, p.type])).toEqual([
      [1, 'builtin'],
      [2, 'screen'],
      [3, 'empty'],
    ])
  })

  it('esuna: 固定マス・固定パネル・同じマスは null', () => {
    const doc = esuna()
    // MAIN の 8 番は固定マス
    expect(placePanel(doc, 'main', 0, 8)).toBeNull()
    expect(placePanel(doc, 'main', 0, 1)).toBeNull()
    const fixed = (_s: string, p: PanelDef) => p.type === 'builtin'
    expect(placePanel(doc, 'main', 1, 3, fixed)).toBeNull()
    expect(placePanel(doc, 'main', 0, 2, fixed)).toBeNull()
  })

  it('下の画面へ進むパネルを動かしても、下の画面は残る', () => {
    const moved = placePanel(libra(), 'home', 0, 1)!
    expect(screenOutline(moved).map((i) => i.screen.id)).toEqual([
      'home',
      'requests',
      'reply',
      'replyMore',
    ])
    expect(moved.screens).toHaveLength(libra().screens.length)
  })
})
