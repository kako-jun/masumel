// 編集画面の部品(src/editor)。libra(並び順・赤フラグ)と esuna(9 マスの番号)の両方で描いて操作する。
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal } from 'solid-js'
import {
  checkMasumel,
  serializeMasumel,
  type MasumelApp,
  type MasumelDoc,
  type MasumelIssue,
} from '../src/index.js'
import {
  PanelEditor,
  editorMessages,
  type PanelEditorProps,
  type PanelFile,
  type PanelFileRead,
} from '../src/editor/index.js'

afterEach(cleanup)

function libraDoc(): MasumelDoc {
  return {
    format: 'masumel/1',
    app: 'libra',
    base: 'libra-standard/2',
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
          { type: 'phrase', id: 'wait', label: '待って', text: '待ってください。', icon: 'wait' },
        ],
      },
      {
        id: 'requests',
        title: '要望',
        panels: [
          { type: 'phrase', id: 'help', label: '助けて', text: '助けてください。', urgent: true },
        ],
      },
    ],
  }
}

function esunaDoc(): MasumelDoc {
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
          { pos: 2, type: 'empty' },
        ],
      },
      {
        id: 'settings',
        title: '設定',
        kind: 'M',
        panels: [{ pos: 2, type: 'builtin', name: 'caregiver-menu', label: '介助者メニュー' }],
      },
    ],
  }
}

const describeIssue = (issue: MasumelIssue) =>
  `${issue.screen?.id ?? ''}:${issue.panel ?? ''}:${issue.code}。`

function mount(app: MasumelApp, initial: MasumelDoc, extra: Partial<PanelEditorProps> = {}) {
  const [doc, setDoc] = createSignal(initial)
  const saved: (MasumelDoc | null)[] = []
  const check = (d: MasumelDoc) =>
    checkMasumel(d, {
      app,
      locales: ['ja'],
      standardBases: [initial.base],
      isKnownIcon: () => true,
    })
  const view = render(() => (
    <PanelEditor
      app={app}
      uiLocale="ja"
      doc={doc()}
      standard={initial}
      check={check}
      describe={describeIssue}
      save={(next) => {
        saved.push(next)
        setDoc(next ?? initial)
        return true
      }}
      fixedLabels={(_screen, isRoot) =>
        app === 'libra'
          ? isRoot
            ? ['緊急', 'もう一度', 'はい', 'いいえ']
            : ['戻る', '緊急']
          : isRoot
            ? ['一時停止', '画面案内']
            : ['戻る', '一時停止', '画面案内']
      }
      {...extra}
    />
  ))
  const editor = view.container.querySelector('.mm-editor') as HTMLElement
  const q = <T extends Element = HTMLElement>(sel: string) => editor.querySelector(sel) as T
  const click = (sel: string) => fireEvent.click(q(sel))
  const byName = (sel: string, name: string) =>
    Array.from(editor.querySelectorAll(sel)).find(
      (b) => b.querySelector('.mm-name')?.textContent === name,
    ) as HTMLElement
  const openPanel = (label: string) => fireEvent.click(byName('.mm-panel-button', label))
  /** 下の画面へ進むパネルの「開く」で中へ進む */
  const openScreen = (label: string) =>
    fireEvent.click(q(`.mm-open-screen[aria-label="${label} を開く"]`))
  /** マス目の中身(固定マスは「固定:名前」、空きマスは「追加」) */
  const cells = () =>
    Array.from(editor.querySelectorAll('.mm-grid > .mm-cell')).map((cell) => {
      const name = cell.querySelector('.mm-name')?.textContent
      if (cell.classList.contains('mm-fixed')) return `固定:${name}`
      return name ?? '追加'
    })
  return { editor, saved, doc, q, click, openScreen, openPanel, cells }
}

/** 2 回押し */
// 1 回目の直後の押下は数えないので、少し時間を進めてから 2 回目を押す
const twice = (el: () => HTMLElement) => {
  vi.useFakeTimers()
  fireEvent.click(el())
  vi.advanceTimersByTime(500)
  fireEvent.click(el())
  vi.useRealTimers()
}

describe('PanelEditor: libra', () => {
  it('本人の画面と同じマス目を出す。固定マスは先頭で押せず、下の画面へ進んで「戻る」で上がる', () => {
    const { editor, click, openScreen, cells } = mount('libra', libraDoc())
    expect(cells()).toEqual([
      '固定:緊急',
      '固定:もう一度',
      '固定:はい',
      '固定:いいえ',
      '返事',
      '要望',
      '追加',
      '追加',
    ])
    expect(editor.querySelectorAll('.mm-fixed button')).toHaveLength(0)
    openScreen('返事')
    expect(cells().slice(0, 4)).toEqual(['固定:‹ 戻る', '固定:緊急', '続けて', '待って'])
    click('.mm-up')
    expect(cells()[4]).toBe('返事')
  })

  it('消せないパネルは灰色で、押せない', () => {
    const { q, openScreen } = mount('libra', libraDoc(), {
      isLocked: (_s, p) => p.type === 'phrase' && p.id === 'continue',
    })
    openScreen('返事')
    const locked = q('.mm-cell[data-panel-index="0"]')
    expect(locked.classList.contains('mm-fixed')).toBe(true)
    expect(locked.querySelector('button')).toBeNull()
  })

  it('名前と伝える文を直して確定する。絵の付いたパネルは名前を変えると絵が外れる', () => {
    const { q, click, saved, openScreen, openPanel } = mount('libra', libraDoc())
    openScreen('返事')
    openPanel('待って')
    fireEvent.input(q('.mm-label'), { target: { value: 'ちょっと待って' } })
    click('.mm-done')
    click('.mm-save')
    expect(saved).toHaveLength(1)
    expect(saved[0]?.screens[1].panels[1]).toEqual({
      type: 'phrase',
      id: 'wait',
      label: 'ちょっと待って',
      text: '待ってください。',
    })
  })

  it('赤フラグは urgent を渡したときだけ出て、付け外しできる', () => {
    const plain = mount('libra', libraDoc())
    plain.openScreen('要望')
    plain.openPanel('助けて')
    expect(plain.editor.querySelector('.mm-urgent-toggle')).toBeNull()
    cleanup()
    const { q, click, saved, openScreen, openPanel } = mount('libra', libraDoc(), { urgent: true })
    openScreen('要望')
    openPanel('助けて')
    const toggle = q<HTMLInputElement>('.mm-urgent-toggle')
    expect(toggle.checked).toBe(true)
    fireEvent.click(toggle)
    click('.mm-done')
    click('.mm-save')
    expect(saved[0]?.screens[2].panels[0]).toEqual({
      type: 'phrase',
      id: 'help',
      label: '助けて',
      text: '助けてください。',
    })
  })

  it('検査でエラーがあれば確定できない。理由を出し、そのマスに色を付ける', () => {
    const { editor, q, click, saved, openScreen, openPanel } = mount('libra', libraDoc())
    openScreen('要望')
    openPanel('助けて')
    fireEvent.input(q('.mm-text'), { target: { value: '' } })
    expect(q('.mm-text').getAttribute('aria-invalid')).toBe('true')
    click('.mm-done')
    expect(q<HTMLButtonElement>('.mm-save').disabled).toBe(true)
    expect(editor.querySelector('[role="alert"]')?.textContent).toContain('requests:1:notText。')
    expect(editor.querySelector('.mm-bad')).not.toBeNull()
    expect(saved).toHaveLength(0)
  })

  it('移動: 選んだマスへ入れる。間のパネルはずれる', () => {
    const doc = libraDoc()
    doc.screens[1].panels.push({ type: 'phrase', id: 'more', label: 'もっと', text: 'もっと。' })
    const { editor, click, openScreen, openPanel, cells } = mount('libra', doc)
    openScreen('返事')
    openPanel('続けて')
    click('.mm-move')
    fireEvent.click(
      Array.from(editor.querySelectorAll('.mm-destination')).find((b) =>
        b.textContent?.startsWith('もっと'),
      ) as HTMLElement,
    )
    expect(cells().slice(2, 5)).toEqual(['待って', 'もっと', '続けて'])
  })

  it('下の画面へ進むパネルは、行き先に変えられないパネルがあれば消せない', () => {
    const { q, click, openPanel } = mount('libra', libraDoc(), {
      isLocked: (_s, p) => p.type === 'phrase' && p.id === 'continue',
    })
    openPanel('返事')
    expect(q<HTMLButtonElement>('.mm-remove').disabled).toBe(true)
    click('.mm-done')
    openPanel('要望')
    expect(q<HTMLButtonElement>('.mm-remove').disabled).toBe(false)
  })

  it('どの画面からも進めない画面があれば、まとめて消せる', () => {
    const doc = libraDoc()
    doc.screens.push({ id: 'lost', title: '迷子', panels: [] })
    const { editor, q, click, saved } = mount('libra', doc)
    expect(q('.mm-remove-unreachable').textContent).toBe('使わない画面を消す 1')
    twice(() => q('.mm-remove-unreachable'))
    expect(editor.querySelector('.mm-remove-unreachable')).toBeNull()
    click('.mm-save')
    expect(saved[0]?.screens.map((s) => s.id)).toEqual(['home', 'reply', 'requests'])
  })

  it('パネルを足す: 種類を選ぶと新しいパネルの編集へ進む。insertIndex の位置に入る', () => {
    const { editor, q, click, openScreen, cells } = mount('libra', libraDoc(), {
      insertIndex: () => 0,
      addableTypes: ['phrase', 'keyboard'],
    })
    openScreen('返事')
    click('.mm-add-here')
    expect(
      Array.from(editor.querySelectorAll('.mm-type-button')).map((b) =>
        b.getAttribute('data-type'),
      ),
    ).toEqual(['phrase', 'keyboard'])
    click('.mm-type-button[data-type="phrase"]')
    fireEvent.input(q('.mm-label'), { target: { value: '水' } })
    click('.mm-done')
    expect(cells().slice(2, 5)).toEqual(['水', '続けて', '待って'])
  })

  it('消すは 2 回押しで、取り消すと保存してあるパネルに戻る', () => {
    const { q, openScreen, openPanel, cells } = mount('libra', libraDoc())
    openScreen('返事')
    openPanel('待って')
    twice(() => q('.mm-remove'))
    expect(cells().slice(2, 4)).toEqual(['続けて', '追加'])
    twice(() => q('.mm-discard'))
    expect(cells().slice(2, 4)).toEqual(['続けて', '待って'])
  })

  it('標準に戻す: 変わるマスに色を付けて見せ、すべての画面は null で保存する', () => {
    const changed = libraDoc()
    changed.screens[0].panels.pop()
    changed.screens.pop()
    const [current] = createSignal(changed)
    const saved: (MasumelDoc | null)[] = []
    const { editor, click } = mount('libra', libraDoc(), {
      get doc() {
        return current()
      },
      save: (d) => {
        saved.push(d)
        return true
      },
    })
    click('.mm-reset')
    click('.mm-reset-all')
    expect(editor.querySelectorAll('.mm-changed').length).toBeGreaterThan(0)
    click('.mm-yes')
    expect(saved).toEqual([null])
  })

  it('下書きの置き場を渡すと、編集画面を作り直しても変更が残る', () => {
    const [draft, setDraft] = createSignal<MasumelDoc | null>(null)
    const first = mount('libra', libraDoc(), { draft: { get: draft, set: setDraft } })
    first.openScreen('返事')
    first.openPanel('待って')
    fireEvent.input(first.q('.mm-label'), { target: { value: 'まって' } })
    cleanup()
    const second = mount('libra', libraDoc(), { draft: { get: draft, set: setDraft } })
    expect(second.editor.querySelector('.mm-save')).not.toBeNull()
    second.openScreen('返事')
    expect(second.cells()).toContain('まって')
  })

  it('base が標準より古いと、増えたパネルをマス目で見せて足せる', () => {
    const doc = libraDoc()
    doc.base = 'libra-standard/1'
    doc.screens[2].panels = []
    const { editor, q, click } = mount('libra', libraDoc(), {
      doc,
      check: (d) =>
        checkMasumel(d, {
          app: 'libra',
          locales: ['ja'],
          standardBases: ['libra-standard/1', 'libra-standard/2'],
          isKnownIcon: () => true,
        }),
    })
    expect(q('.mm-additions').textContent).toBe('増えたパネル 1')
    click('.mm-additions')
    expect(q('.mm-changed').textContent).toContain('助けて')
    click('.mm-add-addition')
    expect(editor.querySelector('.mm-additions')).toBeNull()
  })
})

describe('PanelEditor: 標準に増えたパネルを出さないとき', () => {
  it('base が標準と同じか新しい・読めないときは出さない(確かめたで base を古くしない)', () => {
    for (const base of ['libra-standard/2', 'libra-standard/3', 'libra-standard/x']) {
      const doc = libraDoc()
      doc.base = base
      const view = render(() => (
        <PanelEditor
          app="libra"
          uiLocale="ja"
          doc={doc}
          standard={libraDoc()}
          check={(d) =>
            checkMasumel(d, {
              app: 'libra',
              locales: ['ja'],
              standardBases: ['libra-standard/2'],
              isKnownIcon: () => true,
            })
          }
          describe={describeIssue}
          save={() => true}
          fixedLabels={() => []}
        />
      ))
      expect(view.container.querySelector('button.mm-additions'), base).toBeNull()
      cleanup()
    }
  })
})

describe('PanelEditor: esuna', () => {
  it('9 マスの番号の順に、固定マス(MAIN は 8・9、M は 1・8・9)と空きマスを出す', () => {
    const { openScreen, cells } = mount('esuna', esunaDoc())
    expect(cells()).toEqual([
      '設定',
      '追加',
      '追加',
      '追加',
      '追加',
      '追加',
      '追加',
      '固定:一時停止',
      '固定:画面案内',
    ])
    openScreen('設定')
    expect(cells()[0]).toBe('固定:‹ 戻る')
    expect(cells().slice(-2)).toEqual(['固定:一時停止', '固定:画面案内'])
  })

  it('移動は、選んだマスと入れ替える', () => {
    const { editor, click, openPanel, cells } = mount('esuna', esunaDoc())
    openPanel('設定')
    click('.mm-move')
    fireEvent.click(editor.querySelectorAll('.mm-destination')[3] as HTMLElement)
    expect(cells().slice(0, 5)).toEqual(['追加', '追加', '追加', '追加', '設定'])
  })

  it('空きマスを押すと、そのマスにパネルを足す', () => {
    const { editor, q, click, saved, openScreen } = mount('esuna', esunaDoc())
    openScreen('設定')
    fireEvent.click(editor.querySelectorAll('.mm-grid > .mm-cell')[4].querySelector('button')!)
    click('.mm-type-button[data-type="phrase"]')
    fireEvent.input(q('.mm-label'), { target: { value: 'あいさつ' } })
    fireEvent.input(q('.mm-text'), { target: { value: 'こんにちは。' } })
    expect(editor.querySelector('.mm-urgent-toggle')).toBeNull()
    click('.mm-done')
    click('.mm-save')
    expect(saved[0]?.screens[1].panels).toEqual([
      { pos: 2, type: 'builtin', name: 'caregiver-menu', label: '介助者メニュー' },
      { pos: 5, type: 'phrase', id: 'custom-1', label: 'あいさつ', text: 'こんにちは。' },
    ])
  })
})

describe('PanelEditor: builtin の機能を選ぶ', () => {
  const builtins = [
    { name: 'read-time', label: '今の時刻を読む' },
    { name: 'caregiver-menu', label: '介助者メニューを開く' },
    { name: 'timer', label: 'タイマー' },
  ]

  it('新しい builtin のパネルは、まだパネル定義に無い最初の機能で、表示名もその名前になる', () => {
    const { editor, saved, openScreen } = mount('esuna', esunaDoc(), {
      addableTypes: ['phrase', 'screen', 'builtin'],
      builtins,
    })
    fireEvent.click(editor.querySelectorAll('.mm-grid > .mm-cell')[2].querySelector('button')!)
    fireEvent.click(editor.querySelector('.mm-type-button[data-type="builtin"]') as HTMLElement)
    expect((editor.querySelector('.mm-label') as HTMLInputElement).value).toBe('今の時刻を読む')
    const select = editor.querySelector('.mm-builtins') as HTMLSelectElement
    expect(Array.from(select.options).map((o) => o.value)).toEqual([
      'read-time',
      'caregiver-menu',
      'timer',
    ])
    expect(select.value).toBe('read-time')
    // 機能を変えると、前の機能の名前のままの表示名も変わる
    fireEvent.change(select, { target: { value: 'timer' } })
    expect((editor.querySelector('.mm-label') as HTMLInputElement).value).toBe('タイマー')
    fireEvent.click(editor.querySelector('.mm-done') as HTMLElement)
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved[0]?.screens[0].panels).toContainEqual({
      pos: 3,
      type: 'builtin',
      name: 'timer',
      label: 'タイマー',
    })
  })

  it('自分で付けた表示名は、機能を変えても残す', () => {
    const { editor, openScreen, openPanel } = mount('esuna', esunaDoc(), { builtins })
    openScreen('設定')
    openPanel('介助者メニュー')
    fireEvent.change(editor.querySelector('.mm-builtins') as HTMLSelectElement, {
      target: { value: 'timer' },
    })
    expect((editor.querySelector('.mm-label') as HTMLInputElement).value).toBe('介助者メニュー')
  })

  it('今の機能が選べる一覧に無いときも、今の機能を出す', () => {
    const { editor, openScreen, openPanel } = mount('esuna', esunaDoc(), {
      builtins: [{ name: 'timer', label: 'タイマー' }],
    })
    openScreen('設定')
    openPanel('介助者メニュー')
    const select = editor.querySelector('.mm-builtins') as HTMLSelectElement
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      'caregiver-menu（一覧に無い機能）',
      'タイマー',
    ])
    expect(select.value).toBe('caregiver-menu')
  })

  it('builtins を渡さないアプリでは、機能の欄を出さない', () => {
    const { editor, openScreen, openPanel } = mount('esuna', esunaDoc())
    openScreen('設定')
    openPanel('介助者メニュー')
    expect(editor.querySelector('.mm-builtins')).toBeNull()
  })
})

describe('言葉', () => {
  it('短い名前だけで、句読点で終わらない(日本語)', () => {
    const m = editorMessages('ja')
    const names = Object.values(m).filter((v): v is string => typeof v === 'string')
    for (const s of [...names, ...Object.values(m.types)])
      expect(/[。、．，.,！!？?]$/.test(s), s).toBe(false)
  })

  it('英語の言葉は、日本語と同じ項目を持つ', () => {
    expect(Object.keys(editorMessages('en')).sort()).toEqual(
      Object.keys(editorMessages('ja')).sort(),
    )
    expect(editorMessages('fr')).toBe(editorMessages('ja'))
  })
})

describe('PanelEditor: 掲示板(bbs)の板を選ぶ', () => {
  const zatsudan = { id: 'github-9731ab06', name: '雑談' }
  const other = { id: 'github-0123abcd', name: '趣味' }

  it('新しい掲示板のパネルは、アプリが渡した板を全部持つ', () => {
    const { editor, saved } = mount('esuna', esunaDoc(), {
      addableTypes: ['phrase', 'screen', 'bbs'],
      bbsBoards: [zatsudan],
    })
    fireEvent.click(editor.querySelectorAll('.mm-grid > .mm-cell')[2].querySelector('button')!)
    fireEvent.click(editor.querySelector('.mm-type-button[data-type="bbs"]') as HTMLElement)
    fireEvent.input(editor.querySelector('.mm-label') as HTMLElement, {
      target: { value: '掲示板' },
    })
    const boxes = Array.from(editor.querySelectorAll('.mm-boards input')) as HTMLInputElement[]
    expect(boxes.map((b) => [b.value, b.checked, b.disabled])).toEqual([
      ['github-9731ab06', true, true],
    ])
    fireEvent.click(editor.querySelector('.mm-done') as HTMLElement)
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved[0]?.screens[0].panels).toContainEqual({
      pos: 3,
      type: 'bbs',
      label: '掲示板',
      boards: [zatsudan],
    })
  })

  it('板を入れる・外す。入れた板は後ろに足し、最後の 1 つは外せない。アプリが知らない板は書き添える', () => {
    const doc = esunaDoc()
    doc.screens[0].panels[1] = {
      pos: 2,
      type: 'bbs',
      label: '掲示板',
      boards: [{ id: 'old-0000ffff', name: '昔の板' }],
    }
    const { editor, saved, openPanel } = mount('esuna', doc, {
      bbsBoards: [zatsudan, other],
    })
    openPanel('掲示板')
    const labels = () =>
      Array.from(editor.querySelectorAll('.mm-boards .mm-choice span')).map((s) => s.textContent)
    const boxes = () =>
      Array.from(editor.querySelectorAll('.mm-boards input')) as HTMLInputElement[]
    expect(labels()).toEqual(['昔の板（知らない板）', '雑談', '趣味'])
    fireEvent.click(boxes()[2])
    expect(boxes().map((b) => [b.value, b.checked])).toEqual([
      ['old-0000ffff', true],
      ['github-0123abcd', true],
      ['github-9731ab06', false],
    ])
    fireEvent.click(boxes()[0])
    expect(boxes()[0].disabled).toBe(true)
    fireEvent.click(editor.querySelector('.mm-done') as HTMLElement)
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved[0]?.screens[0].panels[1]).toEqual({
      pos: 2,
      type: 'bbs',
      label: '掲示板',
      boards: [other],
    })
  })

  /** 板を n 枚(公開 ID の形を満たす) */
  const manyBoards = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: `github-0000000${i}`,
      name: `板${i + 1}`,
    }))

  it('アプリが上限(6)より多く板を渡しても、新しい掲示板のパネルは先頭の 6 つだけ持つ', () => {
    const { editor, saved } = mount('esuna', esunaDoc(), {
      addableTypes: ['phrase', 'screen', 'bbs'],
      bbsBoards: manyBoards(8),
    })
    fireEvent.click(editor.querySelectorAll('.mm-grid > .mm-cell')[2].querySelector('button')!)
    fireEvent.click(editor.querySelector('.mm-type-button[data-type="bbs"]') as HTMLElement)
    fireEvent.input(editor.querySelector('.mm-label') as HTMLElement, {
      target: { value: '掲示板' },
    })
    const boxes = Array.from(editor.querySelectorAll('.mm-boards input')) as HTMLInputElement[]
    expect(boxes.map((b) => [b.checked, b.disabled])).toEqual([
      ...Array.from({ length: 6 }, () => [true, false]),
      [false, true],
      [false, true],
    ])
    fireEvent.click(boxes[6])
    fireEvent.click(editor.querySelector('.mm-done') as HTMLElement)
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved[0]?.screens[0].panels).toContainEqual({
      pos: 3,
      type: 'bbs',
      label: '掲示板',
      boards: manyBoards(6),
    })
  })

  it('板が 6 つあると、ほかの板は入れられない。1 つ外すと入れられる', () => {
    const doc = esunaDoc()
    doc.screens[0].panels[1] = {
      pos: 2,
      type: 'bbs',
      label: '掲示板',
      boards: manyBoards(6),
    }
    const { editor, saved, openPanel } = mount('esuna', doc, {
      bbsBoards: manyBoards(7),
    })
    openPanel('掲示板')
    const boxes = () =>
      Array.from(editor.querySelectorAll('.mm-boards input')) as HTMLInputElement[]
    expect(boxes()[6].disabled).toBe(true)
    fireEvent.click(boxes()[0])
    expect(boxes().map((b) => b.disabled)).toEqual(Array.from({ length: 7 }, () => false))
    const seventh = boxes().find((b) => b.value === 'github-00000006') as HTMLInputElement
    fireEvent.click(seventh)
    fireEvent.click(editor.querySelector('.mm-done') as HTMLElement)
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved[0]?.screens[0].panels[1]).toEqual({
      pos: 2,
      type: 'bbs',
      label: '掲示板',
      boards: [...manyBoards(7).slice(1)],
    })
  })
})

// ---- ここから: パネルのファイル・2 回押し・下書き・確認の画面 ----

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

/** 保存に失敗する save を渡す(呼ばれた値は calls に残す) */
const failingSave = () => {
  const calls: (MasumelDoc | null)[] = []
  return {
    calls,
    save: (next: MasumelDoc | null) => {
      calls.push(next)
      return false
    },
  }
}

describe('PanelEditor: 保存に失敗したとき', () => {
  it('確定: 下書きが残り、失敗を知らせる', () => {
    const { calls, save } = failingSave()
    const view = mount('libra', libraDoc(), { save })
    view.openScreen('返事')
    view.openPanel('待って')
    fireEvent.input(view.q('.mm-label'), { target: { value: 'まって' } })
    view.click('.mm-done')
    view.click('.mm-save')
    expect(calls).toHaveLength(1)
    expect(view.q('[role="alert"]').textContent).toBe('保存できませんでした')
    expect(view.cells()).toContain('まって')
    expect(view.editor.querySelector('.mm-save')).not.toBeNull()
  })

  it('すべての画面を戻す: 下書きが残り、失敗を知らせる', () => {
    const { calls, save } = failingSave()
    const view = mount('libra', libraDoc(), { save })
    view.openScreen('返事')
    view.openPanel('待って')
    fireEvent.input(view.q('.mm-label'), { target: { value: 'まって' } })
    view.click('.mm-done')
    view.click('.mm-reset')
    view.click('.mm-reset-all')
    view.click('.mm-yes')
    expect(calls).toEqual([null])
    expect(view.q('[role="alert"]').textContent).toBe('保存できませんでした')
    expect(view.cells()).toContain('まって')
    expect(view.editor.querySelector('.mm-save')).not.toBeNull()
  })

  it('この画面を戻すは下書きに入るだけで、確定まで保存しない', () => {
    const current = libraDoc()
    current.screens[1].panels.pop()
    const saved: (MasumelDoc | null)[] = []
    const view = mount('libra', libraDoc(), {
      doc: current,
      save: (next) => {
        saved.push(next)
        return true
      },
    })
    view.openScreen('返事')
    view.click('.mm-reset')
    view.click('.mm-reset-screen')
    view.click('.mm-yes')
    expect(view.cells()).toContain('待って')
    expect(saved).toEqual([])
    view.click('.mm-save')
    expect(saved).toHaveLength(1)
  })
})

/** 読み込みの確認を開くための、アプリ側の代わり */
function panelFile(read: PanelFile['read'], apply: PanelFile['apply'] = () => true) {
  return { name: () => 'panels.yaml', read: vi.fn(read), apply: vi.fn(apply) }
}

const fileInput = (editor: HTMLElement) =>
  editor.querySelector('.mm-file-input') as HTMLInputElement

/** ファイルを 1 つ選ぶ(jsdom は files を書き換えられないので差し替える) */
const pick = (editor: HTMLElement, name = 'a.yaml') => {
  const input = fileInput(editor)
  Object.defineProperty(input, 'files', { value: [new File(['x'], name)], configurable: true })
  fireEvent.change(input)
}

const renamed = (base: MasumelDoc, title: string): MasumelDoc => {
  const next = structuredClone(base)
  next.screens[0].title = title
  return next
}

const ok = (doc: MasumelDoc, extra: { language?: string } = {}): PanelFileRead => ({
  ok: true,
  doc,
  current: libraDoc(),
  ...extra,
})

describe('PanelEditor: ファイルの読み込み', () => {
  it('「読み込む」を押すまで apply せず、押すと置き換えて知らせる', async () => {
    const next = renamed(libraDoc(), '新しいホーム')
    const file = panelFile(async () => ok(next))
    const view = mount('libra', libraDoc(), { file })
    pick(view.editor)
    await tick()
    expect(view.editor.querySelector('.mm-preview')).not.toBeNull()
    expect(file.apply).not.toHaveBeenCalled()
    view.click('.mm-yes')
    expect(file.apply).toHaveBeenCalledExactlyOnceWith(next)
    expect(view.q('[role="status"]').textContent).toBe('読み込みました')
  })

  it('「やめる」では何も変わらない', async () => {
    const file = panelFile(async () => ok(renamed(libraDoc(), '新しいホーム')))
    const view = mount('libra', libraDoc(), { file })
    const before = view.cells()
    pick(view.editor)
    await tick()
    view.click('.mm-cancel')
    expect(file.apply).not.toHaveBeenCalled()
    expect(view.cells()).toEqual(before)
    expect(view.editor.querySelector('[role="status"], [role="alert"]')).toBeNull()
    expect(view.saved).toEqual([])
  })

  it('apply が false なら失敗を知らせ、成功の知らせは出さない', async () => {
    const file = panelFile(
      async () => ok(renamed(libraDoc(), '新しいホーム')),
      () => false,
    )
    const view = mount('libra', libraDoc(), { file })
    pick(view.editor)
    await tick()
    view.click('.mm-yes')
    expect(view.q('[role="alert"]').textContent).toBe('保存できませんでした')
    expect(view.editor.querySelector('[role="status"]')).toBeNull()
  })

  it('下書きがあるときの確認には「消えます」が出て、読み込むと下書きが消える', async () => {
    let resolve!: (read: PanelFileRead) => void
    const file = panelFile(() => new Promise((r) => (resolve = r)))
    const [draft, setDraft] = createSignal<MasumelDoc | null>(null)
    const view = mount('libra', libraDoc(), { file, draft: { get: draft, set: setDraft } })
    pick(view.editor)
    fireEvent.input(view.q('.mm-screen-title'), { target: { value: '書きかけ' } })
    resolve(ok(renamed(libraDoc(), '新しいホーム')))
    await tick()
    expect(view.q('[role="alert"]').textContent).toBe('確定していない変更は消えます')
    view.click('.mm-yes')
    expect(draft()).toBeNull()
  })

  it('別の言語のファイルを読み込んでも、表示中の言語の下書きは残る', async () => {
    let resolve!: (read: PanelFileRead) => void
    const file = panelFile(() => new Promise((r) => (resolve = r)))
    const [draft, setDraft] = createSignal<MasumelDoc | null>(null)
    const view = mount('libra', libraDoc(), { file, draft: { get: draft, set: setDraft } })
    pick(view.editor)
    fireEvent.input(view.q('.mm-screen-title'), { target: { value: '書きかけ' } })
    resolve(ok(renamed(libraDoc(), 'Home'), { language: 'English' }))
    await tick()
    expect(view.editor.querySelector('.mm-preview [role="alert"]')).toBeNull()
    view.click('.mm-yes')
    expect(draft()?.screens[0].title).toBe('書きかけ')
    expect(view.q('[role="status"]').textContent).toBe('読み込みました（English）')
  })

  it('read が例外を投げたら、読めなかったことを知らせる', async () => {
    const file = panelFile(async () => {
      throw new Error('x')
    })
    const view = mount('libra', libraDoc(), { file })
    pick(view.editor)
    await tick()
    expect(view.q('[role="alert"]').textContent).toBe('ファイルを読めませんでした')
  })

  it.each([
    [2, ['理由1', '理由2']],
    [3, ['理由1', '理由2', '理由3']],
    [4, ['理由1', '理由2', '理由3', 'ほか 1 件']],
  ])('ok:false の理由が %i 件なら、3 件まで文で残りは数で出す', async (n, shown) => {
    const file = panelFile(async () => ({
      ok: false,
      errors: Array.from({ length: n }, (_, i) => `理由${i + 1}`),
    }))
    const view = mount('libra', libraDoc(), { file })
    pick(view.editor)
    await tick()
    expect(
      Array.from(view.editor.querySelectorAll('[role="alert"] p')).map((p) => p.textContent),
    ).toEqual(shown)
  })

  it('続けて 2 つ選ぶと、先の読み込みが後に終わっても、後に選んだほうを出す', async () => {
    const resolvers: ((read: PanelFileRead) => void)[] = []
    const file = panelFile(() => new Promise((r) => resolvers.push(r)))
    const view = mount('libra', libraDoc(), { file })
    pick(view.editor, 'first.yaml')
    pick(view.editor, 'second.yaml')
    resolvers[1](ok(renamed(libraDoc(), '2 つめ')))
    await tick()
    resolvers[0](ok(renamed(libraDoc(), '1 つめ')))
    await tick()
    expect(view.q('.mm-preview .mm-heading').textContent).toContain('2 つめ')
  })

  it.each([
    ['パネルの編集', '.mm-panel-button', '.mm-panel'],
    ['下の画面', '.mm-open-screen', '.mm-screen'],
    ['標準に戻す', '.mm-reset', '.mm-reset-view'],
  ])('読み込み中に%sを開いたら、確認の画面で奪わない', async (_name, button, shown) => {
    let resolve!: (read: PanelFileRead) => void
    const file = panelFile(() => new Promise((r) => (resolve = r)))
    const view = mount('libra', libraDoc(), { file })
    if (button === '.mm-panel-button') view.openScreen('返事')
    pick(view.editor)
    view.click(button)
    resolve(ok(renamed(libraDoc(), '新しいホーム')))
    await tick()
    expect(view.editor.querySelector('.mm-preview')).toBeNull()
    expect(view.editor.querySelector(shown)).not.toBeNull()
  })

  it('同じファイルをもう一度選べるよう、選んだ後は選択を空に戻す', async () => {
    const file = panelFile(async () => ({ ok: false, errors: ['理由'] }))
    const view = mount('libra', libraDoc(), { file })
    const written: string[] = []
    Object.defineProperty(fileInput(view.editor), 'value', {
      configurable: true,
      get: () => 'C:\\fakepath\\a.yaml',
      set: (v: string) => written.push(v),
    })
    pick(view.editor)
    await tick()
    expect(written).toEqual([''])
  })

  it('確認の画面の最初の位置は「やめる」', async () => {
    const file = panelFile(async () => ok(renamed(libraDoc(), '新しいホーム')))
    const view = mount('libra', libraDoc(), { file })
    pick(view.editor)
    await tick()
    await tick()
    expect(document.activeElement).toBe(view.q('.mm-cancel'))
  })

  /** 色の付いたマスの番号(0 始まり) */
  const changedCells = (editor: HTMLElement) =>
    Array.from(editor.querySelectorAll('.mm-preview .mm-grid > .mm-cell')).flatMap((cell, i) =>
      cell.classList.contains('mm-changed') ? [i] : [],
    )

  const previewEsuna = async (next: MasumelDoc) => {
    const file = panelFile(async () => ({ ok: true, doc: next, current: esunaDoc() }))
    const view = mount('esuna', esunaDoc(), { file })
    pick(view.editor)
    await tick()
    return view
  }

  it('変わったマスと、パネルが無くなって空いたマスだけに色を付ける', async () => {
    const next = esunaDoc()
    next.screens[0].panels = [
      { pos: 3, type: 'phrase', id: 'hi', label: 'こんにちは', text: 'こんにちは。' },
      { pos: 4, type: 'screen', to: 'settings', label: '設定' },
    ]
    const view = await previewEsuna(next)
    // 1 番は無くなった、3・4 番は入った。2 番はもともと空き
    expect(changedCells(view.editor)).toEqual([0, 2, 3])
  })

  it('画面の題名だけが違うときは、題名だけに色を付ける', async () => {
    const view = await previewEsuna(renamed(esunaDoc(), '新しい題名'))
    expect(view.q('.mm-preview .mm-heading').classList.contains('mm-changed')).toBe(true)
    expect(changedCells(view.editor)).toEqual([])
  })

  it('変わる画面が複数あれば左右で送り、端では押せない', async () => {
    const next = renamed(esunaDoc(), '1 枚目')
    next.screens[1].title = '2 枚目'
    const view = await previewEsuna(next)
    const prev = () => view.q<HTMLButtonElement>('.mm-prev-page')
    const forward = () => view.q<HTMLButtonElement>('.mm-next-page')
    expect(view.q('.mm-count').textContent).toBe('1 / 2')
    expect([prev().disabled, forward().disabled]).toEqual([true, false])
    fireEvent.click(forward())
    expect(view.q('.mm-preview .mm-heading').textContent).toContain('2 枚目')
    expect([prev().disabled, forward().disabled]).toEqual([false, true])
    fireEvent.click(prev())
    expect(view.q('.mm-count').textContent).toBe('1 / 2')
  })

  it('変わる画面が 1 つなら、矢印も番号も出さない', async () => {
    const view = await previewEsuna(renamed(esunaDoc(), '新しい題名'))
    expect(view.editor.querySelector('.mm-prev-page, .mm-next-page, .mm-count')).toBeNull()
  })

  it('今と同じファイルなら、開いていた画面を色なしで出す', async () => {
    const view = await previewEsuna(esunaDoc())
    expect(view.q('.mm-preview .mm-heading').textContent).toBe('メインメニュー')
    expect(view.editor.querySelectorAll('.mm-preview .mm-changed')).toHaveLength(0)
  })
})

describe('PanelEditor: ファイルに保存', () => {
  afterEach(() => vi.restoreAllMocks())

  it('保存してある定義を serializeMasumel した中身で、file.name() の名前で保存する', async () => {
    const blobs: Blob[] = []
    const names: string[] = []
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => (blobs.push(blob), 'blob:x'),
      revokeObjectURL: () => {},
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download)
    })
    // 別の言語の下書きは表示中の定義ではないので、保存するのは保存してある定義
    const other = renamed(libraDoc(), 'Home')
    other.locale = 'en'
    const view = mount('libra', libraDoc(), {
      file: panelFile(async () => ({ ok: false, errors: [] })),
      draft: { get: () => other, set: () => {} },
    })
    view.click('.mm-file-save')
    const text = await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.readAsText(blobs[0])
    })
    expect(text).toBe(serializeMasumel(libraDoc()))
    expect(names).toEqual(['panels.yaml'])
    expect(view.q('[role="status"]').textContent).toBe('保存: panels.yaml')
  })

  it('確定していない変更がある間は、保存と読み込みを出さない', () => {
    const view = mount('libra', libraDoc(), {
      file: panelFile(async () => ({ ok: false, errors: [] })),
    })
    expect(view.editor.querySelector('.mm-file-save')).not.toBeNull()
    fireEvent.input(view.q('.mm-screen-title'), { target: { value: '書きかけ' } })
    expect(view.editor.querySelector('.mm-file-save, .mm-file-load, .mm-file-input')).toBeNull()
  })
})

describe('PanelEditor: 2 回押し', () => {
  afterEach(() => vi.useRealTimers())

  const armedRemove = () => {
    const view = mount('libra', libraDoc())
    view.openScreen('返事')
    view.openPanel('待って')
    vi.useFakeTimers()
    view.click('.mm-remove')
    return view
  }
  const removeText = (view: ReturnType<typeof mount>) => view.q('.mm-remove').textContent

  it('1 回目から 400ms 未満の押下は数えず、400ms 経てば実行する', () => {
    const view = armedRemove()
    vi.advanceTimersByTime(399)
    view.click('.mm-remove')
    expect(removeText(view)).toBe('本当に消す')
    vi.advanceTimersByTime(1)
    view.click('.mm-remove')
    expect(view.cells()).not.toContain('待って')
  })

  it('キーリピートの押下は打ち消し、最初の押下は通す', () => {
    const view = armedRemove()
    expect(fireEvent.keyDown(view.q('.mm-remove'), { key: 'Enter', repeat: true })).toBe(false)
    expect(fireEvent.keyDown(view.q('.mm-remove'), { key: 'Enter' })).toBe(true)
  })

  it('時間が切れると元に戻り、次の押下はまた 1 回目になる', () => {
    const view = armedRemove()
    vi.advanceTimersByTime(4000)
    expect(removeText(view)).toBe('消す')
    view.click('.mm-remove')
    expect(removeText(view)).toBe('本当に消す')
  })

  it('フォーカスが外れると元に戻る', () => {
    const view = armedRemove()
    fireEvent.blur(view.q('.mm-remove'))
    expect(removeText(view)).toBe('消す')
  })

  it('下の画面に中身があるパネルは、確かめる言葉に消える画面の数を出す', () => {
    const view = mount('libra', libraDoc())
    view.openPanel('返事')
    view.click('.mm-remove')
    expect(removeText(view)).toBe('中の 1 画面も消す')
  })
})

describe('PanelEditor: 警告', () => {
  const warned = () =>
    mount('libra', libraDoc(), {
      check: (d) => ({
        doc: d,
        errors: [],
        warnings: [
          { code: 'notText', screen: { index: 1, id: 'home' } } as MasumelIssue,
          { code: 'notText', screen: { index: 2, id: 'reply' } } as MasumelIssue,
        ],
      }),
    })

  it('下書きがある間だけ、1 行にまとめて出し、確定は止めない', () => {
    const view = warned()
    expect(view.editor.querySelector('[role="status"]')).toBeNull()
    fireEvent.input(view.q('.mm-screen-title'), { target: { value: '書きかけ' } })
    const lines = view.editor.querySelectorAll('[role="status"] p')
    expect(Array.from(lines, (p) => p.textContent)).toEqual(['home::notText。 ほか 1 件'])
    expect(view.q<HTMLButtonElement>('.mm-save').disabled).toBe(false)
    view.click('.mm-save')
    expect(view.editor.querySelector('[role="status"]')).toBeNull()
  })
})

describe('PanelEditor: 標準に増えたパネルを足す・出さない', () => {
  const standard = (...names: string[]): MasumelDoc => {
    const next = esunaDoc()
    next.base = 'esuna-standard/2'
    next.screens[1].panels.push(
      ...names.map((name, i) => ({ pos: 3 + i, type: 'builtin' as const, name, label: name })),
    )
    return next
  }
  const open = (to: MasumelDoc, doc = esunaDoc()) => {
    const view = mount('esuna', esunaDoc(), {
      doc,
      standard: to,
      check: (d) => ({ doc: d, errors: [], warnings: [] }),
    })
    view.click('.mm-additions')
    return view
  }

  it('今後出さない: パネルは足さず、base だけを新しくする', () => {
    const view = open(standard('timer'))
    expect(view.q('.mm-additions-done').textContent).toBe('今後出さない')
    view.click('.mm-additions-done')
    expect(view.editor.querySelector('.mm-additions')).toBeNull()
    view.click('.mm-save')
    expect(view.saved[0]?.base).toBe('esuna-standard/2')
    expect(view.saved[0]?.screens).toEqual(esunaDoc().screens)
  })

  it('画面がいっぱいで置けないときは、理由を出して足せない', () => {
    const full = esunaDoc()
    full.screens[1].panels = [2, 3, 4, 5, 6, 7].map((pos) => ({
      pos,
      type: 'phrase',
      id: `p${pos}`,
      label: `p${pos}`,
      text: 'x',
    }))
    const view = open(standard('timer'), full)
    expect(view.q('[role="alert"]').textContent).toBe('いっぱいです')
    expect(view.q<HTMLButtonElement>('.mm-add-addition').disabled).toBe(true)
  })

  it('2 件以上なら番号と「すべて今後出さない」を出し、最後の 1 件を足したときに base を新しくする', () => {
    // 画面の題名を変えてある定義(足し切っても標準ツリーそのものにはならない)
    const view = open(standard('timer', 'read-time'), renamed(esunaDoc(), '自分の題名'))
    expect(view.q('.mm-count').textContent).toBe('1 / 2')
    expect(view.q('.mm-additions-done').textContent).toBe('すべて今後出さない')
    view.click('.mm-add-addition')
    expect(view.q('.mm-additions-done').textContent).toBe('今後出さない')
    view.click('.mm-add-addition')
    expect(view.editor.querySelector('.mm-additions-view')).toBeNull()
    view.click('.mm-save')
    expect(view.saved[0]?.base).toBe('esuna-standard/2')
    expect(view.saved[0]?.screens[1].panels).toHaveLength(3)
  })

  it('1 件だけ足して閉じると、base は古いままで残りをまた出す', () => {
    const view = open(standard('timer', 'read-time'))
    view.click('.mm-add-addition')
    view.click('.mm-cancel')
    expect(view.q('.mm-additions').textContent).toBe('増えたパネル 1')
    view.click('.mm-save')
    expect(view.saved[0]?.base).toBe('esuna-standard/1')
  })
})
