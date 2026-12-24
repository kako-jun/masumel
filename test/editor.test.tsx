// 編集画面の部品(src/editor)。libra(並び順・赤フラグ)と esuna(9 マスの番号)の両方で描いて操作する。
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal } from 'solid-js'
import { checkMasumel, type MasumelApp, type MasumelDoc, type MasumelIssue } from '../src/index.js'
import { PanelEditor, editorMessages, type PanelEditorProps } from '../src/editor/index.js'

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
