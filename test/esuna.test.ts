// esuna の規則(仕様 9 章)の検査と、YAML の書き出し。
import { describe, expect, it } from 'vitest'
import { checkMasumel, serializeMasumel, type MasumelCheckOptions } from '../src/index.js'

const OPTIONS: MasumelCheckOptions = {
  app: 'esuna',
  locales: ['ja', 'en'],
  standardBases: ['esuna-standard/1'],
  isKnownIcon: () => false,
}

type Panel = Record<string, unknown>
type Screen = { id: string; title: string; kind?: string; panels: Panel[] }

/** 正しい小さなパネル定義(メインメニュー → 設定) */
function valid(): { screens: Screen[] } & Record<string, unknown> {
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
          { pos: 7, type: 'phrase', id: 'hello', label: 'あいさつ', text: 'こんにちは。' },
        ],
      },
    ],
  }
}

const codes = (issues: { code: string }[]) => issues.map((i) => i.code)

describe('checkMasumel: esuna', () => {
  it('正しいパネル定義は、エラーも警告も無く、pos と kind を残して読む', () => {
    const result = checkMasumel(valid(), OPTIONS)
    expect(result.errors).toEqual([])
    expect(result.warnings).toEqual([])
    expect(result.doc?.screens[0].kind).toBe('MAIN')
    expect(result.doc?.screens[1].panels[1]).toEqual({
      pos: 7,
      type: 'phrase',
      id: 'hello',
      label: 'あいさつ',
      text: 'こんにちは。',
    })
  })

  it('libra のファイルは、そこで止めて 1 つだけ返す', () => {
    const result = checkMasumel({ ...valid(), app: 'libra' }, OPTIONS)
    expect(codes(result.errors)).toEqual(['appMismatch'])
  })

  it('画面に kind が無い・MAIN でも M でもない', () => {
    const noKind = valid()
    delete noKind.screens[1].kind
    expect(checkMasumel(noKind, OPTIONS).errors).toContainEqual(
      expect.objectContaining({ code: 'missingKey', detail: { key: 'kind' } }),
    )
    const badKind = valid()
    badKind.screens[1].kind = 'L'
    expect(codes(checkMasumel(badKind, OPTIONS).errors)).toContain('kindValue')
  })

  it('MAIN の画面が無い・2 つある', () => {
    const none = valid()
    none.screens[0].kind = 'M'
    none.screens[0].panels = none.screens[0].panels.filter((p) => p.pos !== 1)
    expect(codes(checkMasumel(none, OPTIONS).errors)).toContain('noRoot')
    const two = valid()
    two.screens[1].kind = 'MAIN'
    expect(codes(checkMasumel(two, OPTIONS).errors)).toContain('multipleRoots')
  })

  it('pos が無い・M の画面の 1 番・8 番・9 番・同じ番号を 2 回', () => {
    const noPos = valid()
    delete noPos.screens[1].panels[0].pos
    expect(checkMasumel(noPos, OPTIONS).errors).toContainEqual(
      expect.objectContaining({ code: 'missingKey', detail: { key: 'pos' } }),
    )
    for (const pos of [1, 8, 9]) {
      const doc = valid()
      doc.screens[1].panels[0].pos = pos
      const found = checkMasumel(doc, OPTIONS).errors.find((e) => e.code === 'posValue')
      expect(found, String(pos)).toMatchObject({
        pos,
        panel: 1,
        detail: { value: pos, min: 2, max: 7 },
      })
    }
    // 番号が整数でないときも、画面の種別で置ける番号の範囲を言う(M は 2〜7、MAIN は 1〜7)
    for (const [screen, min] of [
      [1, 2],
      [0, 1],
    ] as const) {
      const doc = valid()
      ;(doc.screens[screen].panels[0] as { pos?: unknown }).pos = 'x'
      const found = checkMasumel(doc, OPTIONS).errors.find((e) => e.code === 'posValue')
      expect(found, String(screen)).toMatchObject({ detail: { value: 'x', min, max: 7 } })
    }
    const dup = valid()
    dup.screens[1].panels[1].pos = 2
    expect(checkMasumel(dup, OPTIONS).errors).toContainEqual(
      expect.objectContaining({ code: 'duplicatePos', pos: 2, panel: 2 }),
    )
  })

  it('MAIN の画面は 1 番にも置ける', () => {
    const doc = valid()
    expect(doc.screens[0].panels[0].pos).toBe(1)
    expect(checkMasumel(doc, OPTIONS).errors).toEqual([])
  })

  it('urgent・ask は esuna では書けない', () => {
    for (const key of ['urgent', 'ask']) {
      const doc = valid()
      doc.screens[1].panels[1][key] = key === 'urgent' ? true : 'painIntensity'
      expect(checkMasumel(doc, OPTIONS).errors).toContainEqual(
        expect.objectContaining({ code: 'appKey', detail: { key, app: 'esuna' } }),
      )
    }
  })

  it('keyboard・pattern は esuna では使えない', () => {
    for (const type of ['keyboard', 'pattern']) {
      const doc = valid()
      doc.screens[1].panels.push({ pos: 3, type, label: '文字盤' })
      expect(checkMasumel(doc, OPTIONS).errors).toContainEqual(
        expect.objectContaining({ code: 'appPanelType', detail: { value: type, app: 'esuna' } }),
      )
    }
  })

  it('builtin の名前は esuna の一覧と予約名だけ。libra の名前は使えない', () => {
    const doc = valid()
    doc.screens[1].panels.push({ pos: 3, type: 'builtin', name: 'letters', label: '文字盤' })
    expect(codes(checkMasumel(doc, OPTIONS).errors)).toContain('builtinName')
    const reserved = valid()
    reserved.screens[1].panels.push({ pos: 3, type: 'builtin', name: 'pause', label: '止める' })
    const result = checkMasumel(reserved, OPTIONS)
    expect(result.errors).toEqual([])
    expect(codes(result.warnings)).toEqual(['reservedBuiltin'])
  })

  it('esuna の builtin の名前は、画面の id にも行き先にも使えない', () => {
    const id = valid()
    id.screens[1].id = 'timer'
    expect(codes(checkMasumel(id, OPTIONS).errors)).toContain('appScreenId')
    const to = valid()
    to.screens[0].panels[0].to = 'timer'
    expect(codes(checkMasumel(to, OPTIONS).errors)).toContain('appScreenTarget')
  })

  it('MAIN の画面は行き先にできない', () => {
    const doc = valid()
    doc.screens[1].panels.push({ pos: 3, type: 'screen', to: 'main', label: '戻る先' })
    expect(codes(checkMasumel(doc, OPTIONS).errors)).toContain('rootTargeted')
  })
})

describe('checkMasumel: esuna の介助者メニューへの入口(仕様 9.6)', () => {
  it('入口(builtin の caregiver-menu)が無いファイルはエラー', () => {
    const doc = valid()
    doc.screens[1].panels.splice(0, 1)
    const result = checkMasumel(doc, OPTIONS)
    expect(result.doc).toBeNull()
    expect(result.errors).toEqual([
      { code: 'caregiverMissing', detail: { name: 'caregiver-menu' } },
    ])
  })

  it('入口が、ルートからたどり着けない画面にしか無いときもエラー', () => {
    const doc = valid()
    doc.screens[0].panels[0] = { pos: 1, type: 'empty' }
    const result = checkMasumel(doc, OPTIONS)
    expect(codes(result.warnings)).toContain('unreachable')
    expect(codes(result.errors)).toEqual(['caregiverMissing'])
  })

  it('入口がメインメニューに直接あってもよい', () => {
    const doc = valid()
    doc.screens[0].panels[2] = { pos: 3, type: 'builtin', name: 'caregiver-menu', label: '介助' }
    doc.screens[1].panels.splice(0, 1)
    expect(checkMasumel(doc, OPTIONS).errors).toEqual([])
  })

  it('libra には、この規則が無い', () => {
    const libra = {
      format: 'masumel/1',
      app: 'libra',
      base: 'libra-standard/1',
      locale: 'ja',
      screens: [{ id: 'home', title: 'ホーム', panels: [] }],
    }
    const result = checkMasumel(libra, {
      ...OPTIONS,
      app: 'libra',
      standardBases: ['libra-standard/1'],
    })
    expect(result.errors).toEqual([])
  })
})

describe('serializeMasumel: esuna', () => {
  it('画面の kind は title の次、パネルの pos は先頭に書く。書き出したものは同じに読める', () => {
    const doc = checkMasumel(valid(), OPTIONS).doc
    if (!doc) throw new Error('invalid')
    const yaml = serializeMasumel(doc)
    expect(yaml).toContain(
      [
        '  - id: settings',
        '    title: 設定',
        '    kind: M',
        '    panels:',
        '      - { pos: 2, type: builtin, name: caregiver-menu, label: 介助者メニュー }',
        '      - { pos: 7, type: phrase, id: hello, label: あいさつ, text: こんにちは。 }',
      ].join('\n'),
    )
  })
})
