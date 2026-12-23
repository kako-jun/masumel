// 編集画面の部品(src/editor)。libra(並び順・赤フラグ)と esuna(9 マスの番号)の両方で描いて操作する。
import { afterEach, describe, expect, it } from 'vitest'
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
  const openScreen = (name: string) =>
    fireEvent.click(
      Array.from(editor.querySelectorAll('.mm-screen-button')).find(
        (b) => b.getAttribute('aria-label')?.replace(/（[^（]*）$/, '') === name,
      ) as HTMLElement,
    )
  const openPanel = (label: string) =>
    fireEvent.click(
      Array.from(editor.querySelectorAll('.mm-panel-button')).find(
        (b) => b.querySelector('.mm-row-label')?.textContent === label,
      ) as HTMLElement,
    )
  const rows = () =>
    Array.from(editor.querySelectorAll('.mm-panel-row')).map(
      (row) =>
        `${row.querySelector('.mm-position')?.textContent}:${row.querySelector('.mm-row-label')?.textContent}`,
    )
  return { editor, saved, doc, openScreen, openPanel, rows }
}

describe('PanelEditor: libra', () => {
  it('画面の一覧 → 画面のパネル。固定マスは先頭に灰色で出て、押せない', () => {
    const { editor, openScreen, rows } = mount('libra', libraDoc())
    expect(
      Array.from(editor.querySelectorAll('.mm-screen-button')).map((b) =>
        b.getAttribute('aria-label'),
      ),
    ).toEqual(['ホーム（パネル 2 / 4）', '返事（パネル 2 / 6）', '要望（パネル 1 / 6）'])
    openScreen('返事')
    expect(rows()).toEqual(['1 番目:戻る', '2 番目:緊急', '3 番目:続けて', '4 番目:待って'])
    expect(editor.querySelectorAll('.mm-fixed button')).toHaveLength(0)
    expect(editor.textContent).toContain('空きは 4 マスです。')
  })

  it('消せないパネルは灰色で、開けず、動かせない', () => {
    const { editor, openScreen } = mount('libra', libraDoc(), {
      isLocked: (_s, p) => p.type === 'phrase' && p.id === 'continue',
    })
    openScreen('返事')
    const locked = editor.querySelector('.mm-locked') as HTMLElement
    expect(locked.querySelector('.mm-panel-button')?.hasAttribute('disabled')).toBe(true)
    expect(locked.querySelector('.mm-move-up')).toBeNull()
    expect(locked.textContent).toContain('変えられない')
  })

  it('表示名と伝える文を直して保存する。絵の付いたパネルは表示名を変えると絵が外れる', () => {
    const { editor, saved, openScreen, openPanel } = mount('libra', libraDoc())
    openScreen('返事')
    openPanel('待って')
    expect(editor.textContent).toContain('絵が付いています。')
    fireEvent.input(editor.querySelector('.mm-label') as HTMLElement, {
      target: { value: 'ちょっと待って' },
    })
    expect(editor.textContent).not.toContain('絵が付いています。')
    expect(editor.textContent).toContain('保存していない変更があります。')
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved).toHaveLength(1)
    expect(saved[0]?.screens[1].panels[1]).toEqual({
      type: 'phrase',
      id: 'wait',
      label: 'ちょっと待って',
      text: '待ってください。',
    })
    expect(editor.textContent).toContain('保存しました。')
  })

  it('赤フラグは urgent を渡したときだけ出て、付け外しできる', () => {
    const plain = mount('libra', libraDoc())
    plain.openScreen('要望')
    plain.openPanel('助けて')
    expect(plain.editor.querySelector('.mm-urgent-toggle')).toBeNull()
    cleanup()
    const { editor, saved, openScreen, openPanel } = mount('libra', libraDoc(), { urgent: true })
    openScreen('要望')
    openPanel('助けて')
    const toggle = editor.querySelector('.mm-urgent-toggle') as HTMLInputElement
    expect(toggle.checked).toBe(true)
    expect(editor.querySelector('.mm-urgent-note')?.textContent).toBe('押すと緊急になります。')
    fireEvent.click(toggle)
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved[0]?.screens[2].panels[0]).toEqual({
      type: 'phrase',
      id: 'help',
      label: '助けて',
      text: '助けてください。',
    })
  })

  it('検査でエラーがあれば保存しない。理由を出す', () => {
    const { editor, saved, openScreen, openPanel } = mount('libra', libraDoc())
    openScreen('要望')
    openPanel('助けて')
    fireEvent.input(editor.querySelector('.mm-text') as HTMLElement, { target: { value: '' } })
    expect(editor.textContent).toContain('伝える文を書いてください。')
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved).toHaveLength(0)
    expect(editor.querySelector('[role="alert"]')?.textContent).toContain('保存しませんでした')
    expect(editor.querySelector('.mm-issues-error')?.textContent).toContain('requests:1:notText。')
  })

  it('パネルを開くと、開いたパネルのエラーと警告を分けて出す', () => {
    const { editor, openScreen, openPanel } = mount('libra', libraDoc(), {
      check: (d) =>
        checkMasumel(d, {
          app: 'libra',
          locales: ['ja'],
          standardBases: ['libra-standard/2'],
          isKnownIcon: () => false,
        }),
    })
    openScreen('返事')
    openPanel('待って')
    const panel = editor.querySelector('.mm-panel') as HTMLElement
    expect(panel.querySelector('.mm-issues-warn')?.textContent).toContain('reply:2:iconUnknown。')
    expect(panel.querySelector('.mm-issues-error')).toBeNull()
    // 色に頼らず見分けられるよう、警告には見出しを付ける
    expect(panel.querySelector('.mm-issues-warn .mm-issues-title')?.textContent).toBe(
      '注意（このまま保存できます）',
    )
  })

  it('画面とパネルのエラーにも見出しを付ける', () => {
    const { editor, openScreen, openPanel } = mount('libra', libraDoc())
    openScreen('要望')
    openPanel('助けて')
    fireEvent.input(editor.querySelector('.mm-text') as HTMLElement, { target: { value: '' } })
    const panel = editor.querySelector('.mm-panel') as HTMLElement
    expect(panel.querySelector('.mm-issues-error .mm-issues-title')?.textContent).toBe(
      '保存できない理由',
    )
    fireEvent.click(panel.querySelector('.mm-back') as HTMLElement)
    fireEvent.input(editor.querySelector('.mm-screen-title') as HTMLElement, {
      target: { value: '' },
    })
    const screen = editor.querySelector('.mm-screen') as HTMLElement
    expect(screen.querySelector('.mm-issues-error .mm-issues-title')?.textContent).toBe(
      '保存できない理由',
    )
  })

  it('入力欄の誤りの文は label の外にあり、aria-describedby と aria-invalid で入力欄に結ぶ', () => {
    const { editor, openScreen, openPanel } = mount('libra', libraDoc())
    openScreen('要望')
    openPanel('助けて')
    const text = editor.querySelector('.mm-text') as HTMLInputElement
    expect(text.hasAttribute('aria-invalid')).toBe(false)
    expect(text.hasAttribute('aria-describedby')).toBe(false)
    fireEvent.input(text, { target: { value: '' } })
    expect(text.getAttribute('aria-invalid')).toBe('true')
    const problem = editor.querySelector(`#${text.getAttribute('aria-describedby')}`) as HTMLElement
    expect(problem.textContent).toBe('伝える文を書いてください。')
    expect(problem.closest('label')).toBeNull()
    expect(editor.querySelector(`label[for="${text.id}"]`)?.textContent).toBe('伝える文')

    const label = editor.querySelector('.mm-label') as HTMLInputElement
    fireEvent.input(label, { target: { value: ' ' } })
    expect(label.getAttribute('aria-invalid')).toBe('true')
    const ids = (label.getAttribute('aria-describedby') ?? '').split(' ')
    expect(ids.map((id) => editor.querySelector(`#${id}`)?.textContent)).toEqual([
      'パネルに出る短い名前です。',
      '表示名を書いてください。',
    ])
  })

  it('前へ・後ろへで動かしても、動かしたパネルの同じボタンにキーボードの位置が残る', async () => {
    const doc = libraDoc()
    doc.screens[1].panels.push({ type: 'phrase', id: 'more', label: 'もっと', text: 'もっと。' })
    const { editor, openScreen, rows } = mount('libra', doc)
    openScreen('返事')
    const button = (label: string, cls: string) =>
      Array.from(editor.querySelectorAll('.mm-panel-row'))
        .find((row) => row.querySelector('.mm-row-label')?.textContent === label)
        ?.querySelector(cls) as HTMLButtonElement
    const down = button('続けて', '.mm-move-down')
    down.focus()
    fireEvent.click(down)
    await Promise.resolve()
    expect(rows().slice(2)).toEqual(['3 番目:待って', '4 番目:続けて', '5 番目:もっと'])
    expect(document.activeElement).toBe(button('続けて', '.mm-move-down'))
    // 端に着いて同じボタンが押せなくなったら、反対のボタンへ
    fireEvent.click(button('続けて', '.mm-move-down'))
    await Promise.resolve()
    expect(rows().slice(2)).toEqual(['3 番目:待って', '4 番目:もっと', '5 番目:続けて'])
    expect(button('続けて', '.mm-move-down').disabled).toBe(true)
    expect(document.activeElement).toBe(button('続けて', '.mm-move-up'))
  })

  it('パネルひとつの画面でも、前へ・後ろへの後に同じボタン、端では反対のボタンへキーボードの位置が残る', async () => {
    const doc = libraDoc()
    doc.screens[1].panels.push({ type: 'phrase', id: 'more', label: 'もっと', text: 'もっと。' })
    const { editor, openScreen, openPanel } = mount('libra', doc)
    openScreen('返事')
    openPanel('待って')
    await Promise.resolve()
    const up = () => editor.querySelector('.mm-panel .mm-move-up') as HTMLButtonElement
    const down = () => editor.querySelector('.mm-panel .mm-move-down') as HTMLButtonElement
    const place = () => editor.querySelector('.mm-panel .mm-place')?.textContent
    expect(place()).toBe('返事 · 2 番目')
    down().focus()
    fireEvent.click(down())
    await Promise.resolve()
    expect(place()).toBe('返事 · 3 番目')
    expect(down().disabled).toBe(true)
    expect(document.activeElement).toBe(up())
    fireEvent.click(up())
    await Promise.resolve()
    expect(place()).toBe('返事 · 2 番目')
    expect(document.activeElement).toBe(up())
    fireEvent.click(up())
    await Promise.resolve()
    expect(place()).toBe('返事 · 1 番目')
    expect(up().disabled).toBe(true)
    expect(document.activeElement).toBe(down())
  })

  it('下の画面へ進むパネルは、行き先に変えられないパネルがあれば消せない。理由を出す', () => {
    const { editor, openScreen, openPanel } = mount('libra', libraDoc(), {
      isLocked: (_s, p) => p.type === 'phrase' && p.id === 'continue',
    })
    openScreen('ホーム')
    openPanel('返事')
    expect(editor.querySelector('.mm-remove')).toBeNull()
    expect(editor.querySelector('.mm-remove-locked')?.textContent).toBe(
      '行き先の画面か、行き先の下にある画面に、変えられないパネルがあるので、このパネルは消せません。',
    )
    fireEvent.click(editor.querySelector('.mm-back') as HTMLElement)
    openPanel('要望')
    expect(editor.querySelector('.mm-remove')).not.toBeNull()
    expect(editor.querySelector('.mm-remove-locked')).toBeNull()
  })

  it('どの画面からも進めない画面があれば、まとめて消せる', () => {
    const doc = libraDoc()
    doc.screens.push({ id: 'lost', title: '迷子', panels: [] })
    const { editor, saved } = mount('libra', doc)
    const section = () => editor.querySelector('.mm-unreachable') as HTMLElement | null
    expect(section()?.textContent).toContain('どの画面からも進めない画面が 1 個あります。')
    for (let i = 0; i < 2; i += 1)
      fireEvent.click(section()?.querySelector('.mm-danger') as HTMLElement)
    expect(section()).toBeNull()
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved[0]?.screens.map((s) => s.id)).toEqual(['home', 'reply', 'requests'])
  })

  it('パネルを足す: 種類を選ぶと新しいパネルの編集へ進む。insertIndex の位置に入る', () => {
    const { editor, openScreen, rows } = mount('libra', libraDoc(), {
      insertIndex: () => 0,
      addableTypes: ['phrase', 'keyboard'],
    })
    openScreen('返事')
    fireEvent.click(editor.querySelector('.mm-add') as HTMLElement)
    expect(
      Array.from(editor.querySelectorAll('.mm-type-button')).map((b) =>
        b.getAttribute('data-type'),
      ),
    ).toEqual(['phrase', 'keyboard'])
    fireEvent.click(editor.querySelector('.mm-type-button[data-type="phrase"]') as HTMLElement)
    fireEvent.input(editor.querySelector('.mm-label') as HTMLElement, { target: { value: '水' } })
    fireEvent.click(editor.querySelector('.mm-back') as HTMLElement)
    expect(rows().slice(2)).toEqual(['3 番目:水', '4 番目:続けて', '5 番目:待って'])
  })

  it('消すは 2 回押しで、変更を捨てると保存してあるパネルに戻る', () => {
    const { editor, openScreen, openPanel, rows } = mount('libra', libraDoc())
    openScreen('返事')
    openPanel('待って')
    const remove = () => editor.querySelector('.mm-remove .mm-danger') as HTMLElement
    fireEvent.click(remove())
    expect(editor.querySelector('.mm-remove')?.textContent).toContain('このパネルを消します。')
    fireEvent.click(remove())
    expect(rows()).toEqual(['1 番目:戻る', '2 番目:緊急', '3 番目:続けて'])
    for (let i = 0; i < 2; i += 1)
      fireEvent.click(editor.querySelector('.mm-discard .mm-danger') as HTMLElement)
    expect(rows()).toEqual(['1 番目:戻る', '2 番目:緊急', '3 番目:続けて', '4 番目:待って'])
  })

  it('全部の画面を標準に戻すと、null で保存する', () => {
    const { editor, saved } = mount('libra', libraDoc())
    for (let i = 0; i < 2; i += 1)
      fireEvent.click(editor.querySelector('.mm-reset-all .mm-danger') as HTMLElement)
    expect(saved).toEqual([null])
  })

  it('下書きの置き場を渡すと、編集画面を作り直しても変更が残る', () => {
    const [draft, setDraft] = createSignal<MasumelDoc | null>(null)
    const first = mount('libra', libraDoc(), { draft: { get: draft, set: setDraft } })
    first.openScreen('返事')
    first.openPanel('待って')
    fireEvent.input(first.editor.querySelector('.mm-label') as HTMLElement, {
      target: { value: 'まって' },
    })
    cleanup()
    const second = mount('libra', libraDoc(), { draft: { get: draft, set: setDraft } })
    expect(second.editor.textContent).toContain('保存していない変更があります。')
    second.openScreen('返事')
    expect(second.rows()).toContain('4 番目:まって')
  })

  it('base が標準より古いと、標準に増えたパネルを出して足せる', () => {
    const doc = libraDoc()
    doc.base = 'libra-standard/1'
    doc.screens[2].panels = []
    const [current] = createSignal(doc)
    const standard = libraDoc()
    const view = render(() => (
      <PanelEditor
        app="libra"
        uiLocale="ja"
        doc={current()}
        standard={standard}
        check={(d) =>
          checkMasumel(d, {
            app: 'libra',
            locales: ['ja'],
            standardBases: ['libra-standard/1', 'libra-standard/2'],
            isKnownIcon: () => true,
          })
        }
        describe={describeIssue}
        save={() => true}
        fixedLabels={() => []}
      />
    ))
    const additions = view.container.querySelector('.mm-additions') as HTMLElement
    expect(additions.textContent).toContain('libra-standard/1')
    expect(additions.textContent).toContain('要望 に「助けて」')
    expect(additions.querySelector('.mm-add-addition')?.getAttribute('aria-label')).toBe(
      '要望 に「助けて」を足す',
    )
    fireEvent.click(additions.querySelector('.mm-add-addition') as HTMLElement)
    expect(view.container.querySelector('.mm-additions')?.textContent).toContain(
      '足せるパネルはありません。',
    )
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
      expect(view.container.querySelector('.mm-additions'), base).toBeNull()
      cleanup()
    }
  })
})

describe('PanelEditor: esuna', () => {
  it('9 マスの番号の順に、固定マス(MAIN は 8・9、M は 1・8・9)と空きマスを出す', () => {
    const { editor, openScreen, rows } = mount('esuna', esunaDoc(), {
      addableTypes: ['phrase', 'screen', 'empty'],
    })
    openScreen('メインメニュー')
    expect(rows()).toEqual([
      '1 番:設定',
      '2 番:空きマス',
      '3 番:空きマス',
      '4 番:空きマス',
      '5 番:空きマス',
      '6 番:空きマス',
      '7 番:空きマス',
      '8 番:一時停止',
      '9 番:画面案内',
    ])
    fireEvent.click(editor.querySelector('.mm-back') as HTMLElement)
    openScreen('設定')
    expect(rows()[0]).toBe('1 番:戻る')
    expect(rows().slice(-2)).toEqual(['8 番:一時停止', '9 番:画面案内'])
  })

  it('空きマス(empty)の行には、前へ・後ろへを出さない', () => {
    const { editor, openScreen } = mount('esuna', esunaDoc())
    openScreen('メインメニュー')
    const row = (pos: string) =>
      Array.from(editor.querySelectorAll('.mm-panel-row')).find((r) =>
        r.textContent?.startsWith(pos),
      ) as HTMLElement
    expect(row('2 番').querySelector('.mm-move-up')).toBeNull()
    expect(row('1 番').querySelector('.mm-move-down')).not.toBeNull()
  })

  it('空きマスを押すと、そのマスにパネルを足す', () => {
    const { editor, saved, openScreen } = mount('esuna', esunaDoc())
    openScreen('設定')
    const free = Array.from(editor.querySelectorAll('.mm-panel-row')).find((row) =>
      row.textContent?.startsWith('5 番'),
    ) as HTMLElement
    fireEvent.click(free.querySelector('button') as HTMLElement)
    fireEvent.click(editor.querySelector('.mm-type-button[data-type="phrase"]') as HTMLElement)
    fireEvent.input(editor.querySelector('.mm-label') as HTMLElement, {
      target: { value: 'あいさつ' },
    })
    fireEvent.input(editor.querySelector('.mm-text') as HTMLElement, {
      target: { value: 'こんにちは。' },
    })
    expect(editor.querySelector('.mm-urgent-toggle')).toBeNull()
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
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
    openScreen('メインメニュー')
    const free = Array.from(editor.querySelectorAll('.mm-panel-row')).find((row) =>
      row.textContent?.startsWith('3 番'),
    ) as HTMLElement
    fireEvent.click(free.querySelector('button') as HTMLElement)
    fireEvent.click(editor.querySelector('.mm-type-button[data-type="builtin"]') as HTMLElement)
    expect((editor.querySelector('.mm-label') as HTMLInputElement).value).toBe('今の時刻を読む')
    const choices = Array.from(editor.querySelectorAll('.mm-builtins input')) as HTMLInputElement[]
    expect(choices.map((c) => c.value)).toEqual(['read-time', 'caregiver-menu', 'timer'])
    expect(choices[0].checked).toBe(true)
    // 機能を変えると、前の機能の名前のままの表示名も変わる
    fireEvent.click(choices[2])
    expect((editor.querySelector('.mm-label') as HTMLInputElement).value).toBe('タイマー')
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
    const choices = Array.from(editor.querySelectorAll('.mm-builtins input')) as HTMLInputElement[]
    fireEvent.click(choices.find((c) => c.value === 'timer') as HTMLInputElement)
    expect((editor.querySelector('.mm-label') as HTMLInputElement).value).toBe('介助者メニュー')
  })

  it('今の機能が選べる一覧に無いときも、今の機能を出す', () => {
    const { editor, openScreen, openPanel } = mount('esuna', esunaDoc(), {
      builtins: [{ name: 'timer', label: 'タイマー' }],
    })
    openScreen('設定')
    openPanel('介助者メニュー')
    const choices = Array.from(editor.querySelectorAll('.mm-builtins input')) as HTMLInputElement[]
    expect(choices.map((c) => [c.value, c.checked])).toEqual([
      ['caregiver-menu', true],
      ['timer', false],
    ])
    // 一覧に無い機能は、名前に「一覧に無い機能」と書き添えて出す
    const labels = Array.from(editor.querySelectorAll('.mm-builtins .mm-choice span')).map(
      (span) => span.textContent,
    )
    expect(labels).toEqual(['caregiver-menu（選べる一覧に無い機能）', 'タイマー'])
  })

  it('builtins を渡さないアプリでは、機能の欄を出さない', () => {
    const { editor, openScreen, openPanel } = mount('esuna', esunaDoc())
    openScreen('設定')
    openPanel('介助者メニュー')
    expect(editor.querySelector('.mm-builtins')).toBeNull()
  })
})

describe('言葉', () => {
  it('文は「。」で終わり、ボタンと見出しの名前は句読点で終わらない(日本語)', () => {
    const m = editorMessages('ja')
    const sentences = [
      m.lead,
      m.unsaved,
      m.savedNow,
      m.saveFailed,
      m.discardWarning,
      m.notSaved,
      m.screensLead,
      m.resetAllWarning,
      m.full,
      m.resetScreenWarning,
      m.addLead,
      m.typeLockedScreen,
      m.labelHint,
      m.labelMissing,
      m.textMissing,
      m.urgentNote,
      m.iconNote,
      m.lockedNote,
      m.removeWarning,
      m.removeWarningScreens(2),
      m.additionsLead('a', 'b'),
      m.additionsNone,
      m.additionScreens(1),
      m.additionFull,
      m.freeCells(2),
      m.unreachableNote(2),
      m.removeUnreachableWarning(2),
      m.removeLockedScreen,
      m.boardLastNote,
      m.boardMaxNote(6),
      ...Object.values(m.typeHelp),
    ]
    for (const s of sentences) expect(s.endsWith('。'), s).toBe(true)
    const names = [
      m.save,
      m.discard,
      m.cancel,
      m.resetAll,
      m.backToScreens,
      m.addPanel,
      m.addHere,
      m.moveUp,
      m.moveDown,
      m.remove,
      m.resetScreen,
      m.addTitle,
      m.panelHeading,
      m.labelField,
      m.textField,
      m.urgentField,
      m.addAddition,
      m.additionsDone,
      m.removeUnreachable,
      m.removeUnreachableConfirm,
      ...Object.values(m.types),
    ]
    for (const s of names) expect(/[。、．，.,！!？?]$/.test(s), s).toBe(false)
    // 「その」のような、何を指すかを読み手が探す言い方をしない
    for (const s of [...sentences, ...names]) expect(s, s).not.toContain('その')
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
    const { editor, saved, openScreen } = mount('esuna', esunaDoc(), {
      addableTypes: ['phrase', 'screen', 'bbs'],
      bbsBoards: [zatsudan],
    })
    openScreen('メインメニュー')
    const free = Array.from(editor.querySelectorAll('.mm-panel-row')).find((row) =>
      row.textContent?.startsWith('3 番'),
    ) as HTMLElement
    fireEvent.click(free.querySelector('button') as HTMLElement)
    fireEvent.click(editor.querySelector('.mm-type-button[data-type="bbs"]') as HTMLElement)
    fireEvent.input(editor.querySelector('.mm-label') as HTMLElement, {
      target: { value: '掲示板' },
    })
    const boxes = Array.from(editor.querySelectorAll('.mm-boards input')) as HTMLInputElement[]
    expect(boxes.map((b) => [b.value, b.checked, b.disabled])).toEqual([
      ['github-9731ab06', true, true],
    ])
    expect(editor.textContent).toContain('板が 1 つだけなので、外せません。')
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
    const { editor, saved, openScreen, openPanel } = mount('esuna', doc, {
      bbsBoards: [zatsudan, other],
    })
    openScreen('メインメニュー')
    openPanel('掲示板')
    const labels = () =>
      Array.from(editor.querySelectorAll('.mm-boards .mm-choice span')).map((s) => s.textContent)
    const boxes = () =>
      Array.from(editor.querySelectorAll('.mm-boards input')) as HTMLInputElement[]
    expect(labels()).toEqual(['昔の板（アプリが知らない板）', '雑談', '趣味'])
    fireEvent.click(boxes()[2])
    expect(boxes().map((b) => [b.value, b.checked])).toEqual([
      ['old-0000ffff', true],
      ['github-0123abcd', true],
      ['github-9731ab06', false],
    ])
    fireEvent.click(boxes()[0])
    expect(boxes()[0].disabled).toBe(true)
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
    const { editor, saved, openScreen } = mount('esuna', esunaDoc(), {
      addableTypes: ['phrase', 'screen', 'bbs'],
      bbsBoards: manyBoards(8),
    })
    openScreen('メインメニュー')
    const free = Array.from(editor.querySelectorAll('.mm-panel-row')).find((row) =>
      row.textContent?.startsWith('3 番'),
    ) as HTMLElement
    fireEvent.click(free.querySelector('button') as HTMLElement)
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
    expect(editor.textContent).toContain(
      '板は 6 つまでです。ほかの板を入れるには、先にどれかを外してください。',
    )
    fireEvent.click(boxes[6])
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
    const { editor, saved, openScreen, openPanel } = mount('esuna', doc, {
      bbsBoards: manyBoards(7),
    })
    openScreen('メインメニュー')
    openPanel('掲示板')
    const boxes = () =>
      Array.from(editor.querySelectorAll('.mm-boards input')) as HTMLInputElement[]
    expect(boxes()[6].disabled).toBe(true)
    fireEvent.click(boxes()[0])
    expect(boxes().map((b) => b.disabled)).toEqual(Array.from({ length: 7 }, () => false))
    expect(editor.textContent).not.toContain('板は 6 つまでです。')
    const seventh = boxes().find((b) => b.value === 'github-00000006') as HTMLInputElement
    fireEvent.click(seventh)
    fireEvent.click(editor.querySelector('.mm-save') as HTMLElement)
    expect(saved[0]?.screens[0].panels[1]).toEqual({
      pos: 2,
      type: 'bbs',
      label: '掲示板',
      boards: [...manyBoards(7).slice(1)],
    })
  })
})
