// 介助者メニューのパネルの編集画面(設計 §4.6)。esuna と libra で同じ部品を使い、同じ見た目・同じ操作にする。
// アプリごとに違うのは「出る項目と検査」だけなので、アプリは props で次を渡す:
// - パネル定義(保存してあるもの、無ければ標準ツリー)と、標準ツリー
// - 検査(仕様 10 章とアプリの規則)と、検査の結果を読める文にする関数
// - 保存の関数、固定マスの名前、消せないパネル、足せるパネルの種類、赤フラグを出すか、ファイルの読み書き など
//
// 本人の画面と同じマス目を出す。マスを押すと、マス目と入れ替わりに 1 つのパネルを直す画面になる。
// 下の画面へは中へ進み、固定マスの「戻る」で上がる。説明文は置かず、理由は起きたときだけ短く出す。
// 直したものは下書きに持ち、「確定」で検査を通ったときだけ保存する(守れない変更は保存しない)。
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  on,
  onCleanup,
  type JSX,
} from 'solid-js'
import { BBS_BOARDS, isRootScreen, layoutOf, panelCapacity, positionsOf } from '../apps.js'
import type { MasumelCheckResult, MasumelIssue } from '../check.js'
import {
  addPanel,
  addStandardPanel,
  canRemovePanel,
  changePanelType,
  defaultBuiltinName,
  findScreen,
  fixedPositions,
  isOlderBase,
  makePanel,
  orderedPanels,
  placePanel,
  removePanel,
  removeUnreachableScreens,
  removedScreenCount,
  resetScreen,
  sameDoc,
  screenOutline,
  setScreenTitle,
  standardAdditions,
  subtreeHasPanels,
  unreachableScreens,
  updatePanel,
  type LockedPanel,
  type StandardAddition,
} from '../edit.js'
import { serializeMasumel } from '../serialize.js'
import { compareMasumel, stableStringify } from '../summary.js'
import type {
  BbsBoard,
  BbsPanel,
  MasumelApp,
  MasumelDoc,
  PanelDef,
  PanelType,
  PhrasePanel,
  ScreenDef,
} from '../types.js'
import { editorMessages, type EditorMessages } from './messages.js'

/**
 * 新しい bbs パネルに入れる板。アプリが渡した板の先頭から、上限(BBS_BOARDS.max)までの写し。
 * アプリが上限より多く渡しても、検査を通らないパネルを作らないため
 */
function firstBoards(boards: readonly BbsBoard[]): BbsBoard[] {
  return boards.slice(0, BBS_BOARDS.max).map((board) => ({ ...board }))
}

/** 理由の一覧で、文を出す数。超えた分は数だけを言う */
const ISSUES_SHOWN = 3

/** 伝える前の段(libra の痛みの強さなど)の選択肢 */
export interface AskOption {
  name: string
  label: string
}

/** builtin のパネルで選べる機能 1 つ(アプリが決める。name は仕様 8.3・9.4 の名前) */
export interface BuiltinOption {
  name: string
  /** 編集画面に出す機能の名前。新しいパネルの表示名にも使う */
  label: string
}

/** 下書きの置き場。アプリが渡すと、編集画面を閉じても保存していない変更が残る */
export interface DraftStore {
  get: () => MasumelDoc | null
  set: (doc: MasumelDoc | null) => void
}

/** 読み込むファイルを調べた結果 */
export type PanelFileRead =
  | {
      ok: true
      doc: MasumelDoc
      /** doc が置き換える、今のパネル定義(同じ言語) */
      current: MasumelDoc
      /** 確認の画面に短く出す注意 */
      warnings?: string[]
      /** 表示中と違う言語のファイルのときの、言語の名前 */
      language?: string
    }
  | { ok: false; errors: string[] }

/** パネルのファイル(YAML)の保存と読み込み。アプリが渡すと、マス目の下に 2 つのボタンが出る */
export interface PanelFile {
  /** 保存するファイルの名前 */
  name: () => string
  /** 選ばれたファイルを読んで検査する */
  read: (file: File) => Promise<PanelFileRead>
  /** 読み込んだパネル定義に置き換える。保存できなければ false */
  apply: (doc: MasumelDoc) => boolean
}

export interface PanelEditorProps {
  /** アプリの名前。パネルの位置の決まり方(並び順かマスの番号か)とマスの数を決める */
  app: MasumelApp
  /** 編集画面の言葉の言語(ja・en。ほかは日本語) */
  uiLocale: string
  /** 今のパネル定義(保存してあるもの、無ければ標準ツリー) */
  doc: MasumelDoc
  /** 同じ言語の標準ツリー(「標準に戻す」と「標準に増えたパネル」に使う) */
  standard: MasumelDoc
  /** パネル定義の検査(仕様 10 章とアプリの規則) */
  check: (doc: MasumelDoc) => MasumelCheckResult
  /** 検査で見つけたこと 1 つを、読める文にする */
  describe: (issue: MasumelIssue) => string
  /** 保存する。doc が null なら標準ツリーに戻す(保存を消す)。保存できなければ false */
  save: (doc: MasumelDoc | null) => boolean
  /** 画面の固定マスの名前。libra は並びの先頭から順に、esuna は固定マスの番号の小さい順に */
  fixedLabels: (screen: ScreenDef, isRoot: boolean) => string[]
  /** 変えられない・動かせない・消せないパネル(アプリが決める) */
  isLocked?: LockedPanel
  /** 足せるパネルの種類(省くと、定型文と下の画面) */
  addableTypes?: readonly PanelType[]
  /**
   * builtin のパネルで選べる機能(addableTypes に builtin を入れたときに使う)。新しい builtin のパネルは、
   * まだパネル定義に無い最初の機能になる。今の機能がこの一覧に無いときも、今の機能は選べるように出す
   */
  builtins?: readonly BuiltinOption[]
  /**
   * 掲示板のパネル(bbs)で読める板(アプリが知っている板。addableTypes に bbs を入れたときに使う)。新しい掲示板の
   * パネルは、この板を全部持つ。パネルを開くと、この板と今の板を並べて、読む板を選べる(1 つは残す)
   */
  bbsBoards?: readonly BbsBoard[]
  /** 赤フラグ(押すと緊急になる)の切り替えを出すか。libra だけ */
  urgent?: boolean
  /** 画面ごとの、伝える前の段の選択肢(libra の痛い場所の画面の、痛みの強さ) */
  asks?: (screenId: string) => readonly AskOption[]
  /** 新しいパネルに付ける既定の値(libra の痛い場所の定型文の ask など) */
  newPanelDefaults?: (screenId: string, type: PanelType) => Partial<PanelDef>
  /** libra: 新しいパネルを入れる添字(省くと末尾)。esuna では使わない */
  insertIndex?: (screen: ScreenDef, panel: PanelDef) => number
  /** 文字数の上限 */
  limits?: { label?: number; text?: number; title?: number }
  /** パネルの絵(本人の画面で絵を出すアプリ) */
  icon?: (panel: PanelDef) => JSX.Element
  /** パネルのファイルの保存と読み込み */
  file?: PanelFile
  /** 下書きの置き場 */
  draft?: DraftStore
  /** 言葉の差し替え */
  messages?: Partial<EditorMessages>
}

type View =
  | { name: 'grid'; screenId: string }
  | { name: 'edit'; screenId: string; index: number }
  | { name: 'add'; screenId: string; pos?: number }
  | { name: 'move'; screenId: string; index: number }
  | { name: 'reset'; screenId: string; target?: 'screen' | 'all' }
  | { name: 'additions'; screenId: string }
  | { name: 'load'; screenId: string; file: Extract<PanelFileRead, { ok: true }> }

/** 2 回押しの 1 回目の直後、押しても数えない時間 */
const TWO_STEP_GUARD_MS = 400

const DEFAULT_ADDABLE: readonly PanelType[] = ['phrase', 'screen']

export function PanelEditor(props: PanelEditorProps) {
  const m = (): EditorMessages => ({ ...editorMessages(props.uiLocale), ...props.messages })

  // ---- 下書き ----
  const [ownDraft, setOwnDraft] = createSignal<MasumelDoc | null>(null)
  const readDraft = () => (props.draft ? props.draft.get() : ownDraft())
  const writeDraft = (doc: MasumelDoc | null) =>
    props.draft ? props.draft.set(doc) : setOwnDraft(doc)
  /** 編集中のパネル定義。下書きが無い、または別の言語・別のアプリの下書きなら、今のパネル定義 */
  const doc = (): MasumelDoc => {
    const d = readDraft()
    return d && d.locale === props.doc.locale && d.app === props.doc.app ? d : props.doc
  }
  const dirty = createMemo(() => !sameDoc(doc(), props.doc))
  /** 起きたことの短い知らせ(失敗は error) */
  const [notice, setNotice] = createSignal<{ error: boolean; lines: string[] } | null>(null)
  const edit = (next: MasumelDoc) => {
    setNotice(null)
    writeDraft(sameDoc(next, props.doc) ? null : next)
  }
  const fail = () => setNotice({ error: true, lines: [m().saveFailed] })

  const result = createMemo(() => props.check(doc()))
  const errorLines = () => {
    const errors = result().errors
    const lines = errors.slice(0, ISSUES_SHOWN).map((issue) => props.describe(issue))
    if (errors.length > ISSUES_SHOWN) lines.push(m().more(errors.length - ISSUES_SHOWN))
    return lines
  }

  /** 保存できるが気をつけること。短く 1 行で出す */
  const warningLines = () => {
    const warnings = result().warnings
    if (warnings.length === 0) return []
    const rest = warnings.length > 1 ? ` ${m().more(warnings.length - 1)}` : ''
    return [`${props.describe(warnings[0])}${rest}`]
  }
  /** そのパネルについての、保存できない理由 */
  const panelErrorLines = (screenId: string, panel: PanelDef, index: number) => {
    const errors = result().errors.filter((issue) => isAbout(issue, screenId, panel, index))
    const lines = errors.slice(0, ISSUES_SHOWN).map((issue) => props.describe(issue))
    if (errors.length > ISSUES_SHOWN) lines.push(m().more(errors.length - ISSUES_SHOWN))
    return lines
  }

  const save = () => {
    if (result().errors.length > 0) return
    const next = doc()
    if (!props.save(sameDoc(next, props.standard) ? null : next)) return fail()
    writeDraft(null)
    setNotice(null)
  }

  // ---- 画面の移り ----
  const rootId = () => screenOutline(doc())[0]?.screen.id ?? doc().screens[0]?.id ?? ''
  const [view, setView] = createSignal<View>({ name: 'grid', screenId: '' })
  const screenId = () => (findScreen(doc(), view().screenId) ? view().screenId : rootId())
  let rootEl: HTMLElement | undefined
  const go = (next: View) => {
    setNotice(null)
    setView(next)
    // 読み上げとキーボードの位置を、新しい画面の見出しへ移す
    // 読み込みの確認だけは、誤って置き換えないよう「やめる」に置く
    const target = next.name === 'load' ? '.mm-cancel' : '.mm-heading'
    queueMicrotask(() => rootEl?.querySelector<HTMLElement>(target)?.focus())
  }
  const home = (id = screenId()) => go({ name: 'grid', screenId: id })
  const current = <N extends View['name']>(name: N) => {
    const v = view()
    return v.name === name ? (v as Extract<View, { name: N }>) : undefined
  }
  // 見ていたパネルが無くなったら(取り消した・戻したなど)、マス目へ戻す
  createEffect(
    on(doc, (d) => {
      const v = view()
      if (v.name !== 'edit' && v.name !== 'move') return
      const screen = findScreen(d, v.screenId)
      if (!screen || !orderedPanels(d, screen)[v.index])
        setView({ name: 'grid', screenId: v.screenId })
    }),
  )

  const locked = (id: string, panel: PanelDef) => props.isLocked?.(id, panel) ?? false
  const fixedOf = (screen: ScreenDef) => props.fixedLabels(screen, isRootScreen(props.app, screen))
  /** 新しい builtin のパネルの機能(まだパネル定義に無い最初の機能)。選べる機能が無ければ undefined */
  const newBuiltin = (d: MasumelDoc): BuiltinOption | undefined => {
    const options = props.builtins ?? []
    const name = defaultBuiltinName(
      d,
      options.map((o) => o.name),
    )
    return options.find((o) => o.name === name)
  }

  const gridScreen = () => (view().name === 'grid' ? findScreen(doc(), screenId()) : undefined)
  const editTarget = () => {
    const v = current('edit')
    if (!v) return undefined
    const screen = findScreen(doc(), v.screenId)
    const panel = screen ? orderedPanels(doc(), screen)[v.index] : undefined
    return screen && panel ? { screen, panel, index: v.index } : undefined
  }

  const addPanelOfType = (type: PanelType, v: Extract<View, { name: 'add' }>) => {
    const d = doc()
    const screen = findScreen(d, v.screenId)
    if (!screen) return
    const builtin = type === 'builtin' ? newBuiltin(d) : undefined
    const made = makePanel(d, screen.id, type, builtin?.label ?? '', {
      ...(props.newPanelDefaults?.(screen.id, type) ?? {}),
      ...(builtin ? { name: builtin.name } : {}),
      ...(type === 'bbs' ? { boards: firstBoards(props.bbsBoards ?? []) } : {}),
    })
    const at = layoutOf(props.app) === 'pos' ? v.pos : props.insertIndex?.(screen, made.panel)
    const added = addPanel(d, screen.id, made.panel, at, made.screen)
    if (!added) return
    edit(added.doc)
    go({ name: 'edit', screenId: screen.id, index: added.index })
  }

  return (
    <section
      class="mm-editor"
      data-app={props.app}
      aria-label={m().editor}
      ref={(el) => (rootEl = el)}
    >
      <Show when={gridScreen()}>
        {(screen) => (
          <GridView
            m={m()}
            app={props.app}
            doc={doc()}
            standard={props.standard}
            screen={screen()}
            fixedLabels={fixedOf(screen())}
            locked={locked}
            limits={props.limits}
            icon={props.icon}
            dirty={dirty()}
            errorLines={dirty() ? errorLines() : []}
            warningLines={dirty() ? warningLines() : []}
            badPanels={dirty() ? result().errors : []}
            notice={notice()}
            file={props.file}
            savedDoc={props.doc}
            onNotice={setNotice}
            onEdit={edit}
            onSave={save}
            onDiscard={() => {
              writeDraft(null)
              setNotice(null)
            }}
            onGo={go}
          />
        )}
      </Show>

      <Show when={editTarget()}>
        {(target) => (
          <EditView
            m={m()}
            app={props.app}
            doc={doc()}
            screen={target().screen}
            panel={target().panel}
            index={target().index}
            isLocked={props.isLocked}
            types={props.addableTypes ?? DEFAULT_ADDABLE}
            builtins={props.builtins ?? []}
            bbsBoards={props.bbsBoards ?? []}
            newBuiltin={newBuiltin}
            urgent={props.urgent ?? false}
            asks={props.asks?.(target().screen.id) ?? []}
            limits={props.limits}
            errorLines={
              dirty() ? panelErrorLines(target().screen.id, target().panel, target().index) : []
            }
            newPanelDefaults={props.newPanelDefaults}
            onDone={() => home(target().screen.id)}
            onOpenScreen={(id) => home(id)}
            onMove={() => go({ name: 'move', screenId: target().screen.id, index: target().index })}
            onEdit={edit}
          />
        )}
      </Show>

      <Show when={current('add')}>
        {(v) => (
          <div class="mm-view mm-choose mm-add-view">
            <h3 class="mm-heading mm-sr-only" tabindex="-1">
              {m().add}
            </h3>
            <For each={props.addableTypes ?? DEFAULT_ADDABLE}>
              {(type) => (
                <button
                  type="button"
                  class="mm-button mm-type-button"
                  data-type={type}
                  onClick={() => addPanelOfType(type, v())}
                >
                  {m().types[type]}
                </button>
              )}
            </For>
            <button type="button" class="mm-button mm-primary mm-cancel" onClick={() => home()}>
              {m().cancel}
            </button>
          </div>
        )}
      </Show>

      <Show
        when={(() => {
          const v = current('move')
          const screen = v ? findScreen(doc(), v.screenId) : undefined
          return v && screen ? { screen, index: v.index } : undefined
        })()}
      >
        {(target) => (
          <div class="mm-view mm-screen mm-move-view">
            <h3 class="mm-heading mm-sr-only" tabindex="-1">
              {m().move}
            </h3>
            <Grid
              app={props.app}
              doc={doc()}
              screen={target().screen}
              fixedLabels={fixedOf(target().screen)}
              cell={(row) => {
                const to = row.kind === 'free' ? row.pos : row.kind === 'panel' ? row.index : -1
                const place =
                  layoutOf(props.app) === 'pos' && row.kind === 'panel' ? (row.panel.pos ?? -1) : to
                const moved =
                  row.kind === 'fixed'
                    ? null
                    : placePanel(doc(), target().screen.id, target().index, place, props.isLocked)
                const self = row.kind === 'panel' && row.index === target().index
                const label = row.kind === 'panel' ? labelOf(row.panel, m()) : ''
                return (
                  <div
                    class="mm-cell"
                    classList={{
                      'mm-fixed':
                        row.kind === 'fixed' ||
                        (row.kind === 'panel' && locked(target().screen.id, row.panel)),
                      'mm-free': row.kind === 'free',
                      'mm-moving': self,
                    }}
                  >
                    <Show
                      when={moved}
                      fallback={
                        <span class="mm-face">
                          <span class="mm-name">{row.kind === 'fixed' ? row.label : label}</span>
                        </span>
                      }
                    >
                      {(next) => (
                        <button
                          type="button"
                          class="mm-face mm-destination"
                          onClick={() => {
                            const id = target().screen.id
                            edit(next())
                            home(id)
                          }}
                        >
                          <span class="mm-name">{label}</span>
                          <span class="mm-sub">{m().moveHere}</span>
                        </button>
                      )}
                    </Show>
                  </div>
                )
              }}
            />
            <div class="mm-bottom">
              <button type="button" class="mm-button mm-cancel" onClick={() => home()}>
                {m().cancel}
              </button>
            </div>
          </div>
        )}
      </Show>

      <Show when={current('reset')}>
        {(v) => {
          const next = () =>
            v().target === 'all' ? props.standard : resetScreen(doc(), props.standard, v().screenId)
          return (
            <Show
              when={v().target}
              fallback={
                <div class="mm-view mm-choose mm-reset-view">
                  <h3 class="mm-heading mm-sr-only" tabindex="-1">
                    {m().reset}
                  </h3>
                  <button
                    type="button"
                    class="mm-button mm-reset-screen"
                    disabled={
                      !findScreen(props.standard, v().screenId) ||
                      sameDoc(resetScreen(doc(), props.standard, v().screenId), doc())
                    }
                    onClick={() => go({ ...v(), target: 'screen' })}
                  >
                    {m().resetScreen}
                  </button>
                  <button
                    type="button"
                    class="mm-button mm-reset-all"
                    onClick={() => go({ ...v(), target: 'all' })}
                  >
                    {m().resetAll}
                  </button>
                  <button
                    type="button"
                    class="mm-button mm-primary mm-cancel"
                    onClick={() => home()}
                  >
                    {m().cancel}
                  </button>
                </div>
              }
            >
              <Preview
                m={m()}
                app={props.app}
                before={doc()}
                after={next()}
                start={v().screenId}
                fixedLabels={fixedOf}
                locked={locked}
                icon={props.icon}
                yes={m().resetDo}
                onCancel={() => home()}
                onYes={() => {
                  const id = v().screenId
                  if (v().target === 'all') {
                    const saved = props.save(null)
                    if (saved) writeDraft(null)
                    home(id)
                    if (!saved) fail()
                  } else {
                    edit(next())
                    home(id)
                  }
                }}
              />
            </Show>
          )
        }}
      </Show>

      <Show when={current('additions')}>
        {(v) => (
          <Additions
            m={m()}
            app={props.app}
            doc={doc()}
            standard={props.standard}
            fixedLabels={fixedOf}
            locked={locked}
            icon={props.icon}
            insertIndex={props.insertIndex}
            onEdit={edit}
            onClose={() => home(v().screenId)}
          />
        )}
      </Show>

      <Show when={current('load')}>
        {(v) => (
          <Preview
            m={m()}
            app={props.app}
            before={v().file.current}
            after={v().file.doc}
            start={v().screenId}
            fixedLabels={fixedOf}
            locked={locked}
            icon={props.icon}
            note={dirty() && !v().file.language ? m().draftLost : undefined}
            yes={m().fileLoadDo}
            language={v().file.language}
            warnings={v().file.warnings}
            onCancel={() => home()}
            onYes={() => {
              const { doc: next, language } = v().file
              const saved = props.file?.apply(next) ?? false
              if (saved && !language) writeDraft(null)
              home()
              if (!saved) fail()
              else
                setNotice({
                  error: false,
                  lines: [language ? `${m().fileLoaded}（${language}）` : m().fileLoaded],
                })
            }}
          />
        )}
      </Show>
    </section>
  )
}

// ---- マス目 ----

/** 画面の 1 マス(固定マス・パネル・空きマス)。esuna はマスの番号の順、libra は固定マスの後に並び順 */
type Row =
  | { kind: 'fixed'; label: string; pos?: number }
  | { kind: 'panel'; panel: PanelDef; index: number }
  | { kind: 'free'; pos: number }

function rowsOf(app: MasumelApp, doc: MasumelDoc, screen: ScreenDef, fixed: string[]): Row[] {
  const panels = orderedPanels(doc, screen)
  if (layoutOf(app) === 'order') {
    const free = Math.max(0, panelCapacity(app, screen) - panels.length)
    return [
      ...fixed.map((label): Row => ({ kind: 'fixed', label })),
      ...panels.map((panel, index): Row => ({ kind: 'panel', panel, index })),
      // 空きマスの pos は、移動先の添字(末尾)に使う
      ...Array.from({ length: free }, (_, i): Row => ({ kind: 'free', pos: panels.length + i })),
    ]
  }
  const fixedPos = fixedPositions(screen)
  const rows: Row[] = []
  for (let pos = 1; pos <= 9; pos += 1) {
    const f = fixedPos.indexOf(pos)
    if (f >= 0) {
      rows.push({ kind: 'fixed', label: fixed[f] ?? '', pos })
      continue
    }
    if (!positionsOf(screen).includes(pos)) continue
    const index = panels.findIndex((p) => p.pos === pos)
    if (index >= 0 && panels[index].type !== 'empty')
      rows.push({ kind: 'panel', panel: panels[index], index })
    else rows.push({ kind: 'free', pos })
  }
  return rows
}

function labelOf(panel: PanelDef, m: EditorMessages): string {
  return panel.type === 'empty' ? m.emptyCell : panel.label
}

function Grid(props: {
  app: MasumelApp
  doc: MasumelDoc
  screen: ScreenDef
  fixedLabels: string[]
  cell: (row: Row) => JSX.Element
}) {
  return (
    <div class="mm-grid">
      <For each={rowsOf(props.app, props.doc, props.screen, props.fixedLabels)}>
        {(row) => props.cell(row)}
      </For>
    </div>
  )
}

function Face(props: {
  panel: PanelDef
  m: EditorMessages
  icon?: (panel: PanelDef) => JSX.Element
}) {
  return (
    <>
      {props.icon?.(props.panel)}
      <span class="mm-name">{labelOf(props.panel, props.m) || '—'}</span>
    </>
  )
}

function GridView(props: {
  m: EditorMessages
  app: MasumelApp
  doc: MasumelDoc
  standard: MasumelDoc
  screen: ScreenDef
  fixedLabels: string[]
  locked: (screenId: string, panel: PanelDef) => boolean
  limits?: { title?: number; label?: number }
  icon?: (panel: PanelDef) => JSX.Element
  dirty: boolean
  errorLines: string[]
  warningLines: string[]
  badPanels: MasumelIssue[]
  notice: { error: boolean; lines: string[] } | null
  file?: PanelFile
  savedDoc: MasumelDoc
  onNotice: (notice: { error: boolean; lines: string[] } | null) => void
  onEdit: (doc: MasumelDoc) => void
  onSave: () => void
  onDiscard: () => void
  onGo: (view: View) => void
}) {
  const parent = () =>
    screenOutline(props.doc).find((o) => o.screen.id === props.screen.id)?.parentId
  const additions = createMemo(() =>
    isOlderBase(props.doc.base, props.standard.base)
      ? standardAdditions(props.doc, props.standard).length
      : 0,
  )
  const unreachable = () =>
    isRootScreen(props.app, props.screen) ? unreachableScreens(props.doc).length : 0
  const bad = (row: Row) =>
    row.kind === 'panel' &&
    props.badPanels.some((issue) => isAbout(issue, props.screen.id, row.panel, row.index))

  let fileInput: HTMLInputElement | undefined
  // 最後に選んだファイルだけを使う(読み込みの完了の順で後勝ちが入れ替わらないように)
  let generation = 0
  let alive = true
  onCleanup(() => (alive = false))
  const choose = async (event: Event) => {
    const input = event.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    const mine = ++generation
    // 同じファイルをもう一度選んでも change が起きるよう、選択をすぐ空に戻す
    input.value = ''
    props.onNotice(null)
    if (!file || !props.file) return
    const screenId = props.screen.id
    let read: PanelFileRead
    try {
      read = await props.file.read(file)
    } catch {
      read = { ok: false, errors: [props.m.fileReadFailed] }
    }
    // 読んでいる間にほかの画面へ移っていたら(マス目のままの移りも含む)、結果は出さない
    if (mine !== generation || !alive || props.screen.id !== screenId) return
    if (read.ok) {
      props.onGo({ name: 'load', screenId, file: read })
      return
    }
    const lines = read.errors.slice(0, ISSUES_SHOWN)
    if (read.errors.length > ISSUES_SHOWN)
      lines.push(props.m.more(read.errors.length - ISSUES_SHOWN))
    props.onNotice({ error: true, lines })
  }
  const save = () => {
    if (!props.file) return
    const blob = new Blob([serializeMasumel(props.savedDoc)], { type: 'application/yaml' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = props.file.name()
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    props.onNotice({ error: false, lines: [props.m.fileSaved(link.download)] })
  }

  return (
    <div class="mm-view mm-screen">
      <h3 class="mm-heading mm-sr-only" tabindex="-1">
        {props.screen.title}
      </h3>
      <div class="mm-top">
        <input
          type="text"
          class="mm-input mm-screen-title"
          aria-label={props.m.screenTitleField}
          value={props.screen.title}
          maxLength={props.limits?.title ?? props.limits?.label}
          onInput={(e) =>
            props.onEdit(setScreenTitle(props.doc, props.screen.id, e.currentTarget.value))
          }
        />
        <Show when={additions() > 0}>
          <button
            type="button"
            class="mm-button mm-additions"
            onClick={() => props.onGo({ name: 'additions', screenId: props.screen.id })}
          >
            {props.m.additions(additions())}
          </button>
        </Show>
        <Show when={unreachable() > 0}>
          <TwoStep
            label={props.m.removeUnreachable(unreachable())}
            confirmLabel={props.m.removeUnreachableConfirm}
            class="mm-remove-unreachable"
            onConfirm={() => props.onEdit(removeUnreachableScreens(props.doc))}
          />
        </Show>
        <button
          type="button"
          class="mm-button mm-reset"
          onClick={() => props.onGo({ name: 'reset', screenId: props.screen.id })}
        >
          {props.m.reset}
        </button>
      </div>

      <Grid
        app={props.app}
        doc={props.doc}
        screen={props.screen}
        fixedLabels={props.fixedLabels}
        cell={(row) => {
          if (row.kind === 'fixed') {
            // 下の画面の「戻る」だけは、押すと上の画面へ上がる
            const up = () => row.label === props.fixedLabels[0] && parent() !== undefined
            return (
              <div class="mm-cell mm-fixed">
                <Show
                  when={up()}
                  fallback={
                    <span class="mm-face">
                      <span class="mm-name">{row.label}</span>
                    </span>
                  }
                >
                  <button
                    type="button"
                    class="mm-face mm-up"
                    onClick={() => props.onGo({ name: 'grid', screenId: parent() as string })}
                  >
                    <span class="mm-name">‹ {row.label}</span>
                  </button>
                </Show>
              </div>
            )
          }
          if (row.kind === 'free')
            return (
              <div class="mm-cell mm-free">
                <button
                  type="button"
                  class="mm-face mm-add-here"
                  onClick={() =>
                    props.onGo({
                      name: 'add',
                      screenId: props.screen.id,
                      ...(layoutOf(props.app) === 'pos' ? { pos: row.pos } : {}),
                    })
                  }
                >
                  <span class="mm-sub">{props.m.add}</span>
                </button>
              </div>
            )
          const isLocked = props.locked(props.screen.id, row.panel)
          const urgent = row.panel.type === 'phrase' && row.panel.urgent === true
          return (
            <div
              class="mm-cell"
              data-panel-index={row.index}
              classList={{ 'mm-fixed': isLocked, 'mm-urgent': urgent, 'mm-bad': bad(row) }}
            >
              <Show
                when={!isLocked}
                fallback={
                  <span class="mm-face">
                    <Face panel={row.panel} m={props.m} icon={props.icon} />
                  </span>
                }
              >
                <button
                  type="button"
                  class="mm-face mm-panel-button"
                  onClick={() =>
                    props.onGo({ name: 'edit', screenId: props.screen.id, index: row.index })
                  }
                >
                  <Face panel={row.panel} m={props.m} icon={props.icon} />
                  <Show when={urgent}>
                    <span class="mm-sr-only">{props.m.urgentTag}</span>
                  </Show>
                </button>
              </Show>
              <Show when={row.panel.type === 'screen' && row.panel}>
                {(p) => (
                  <button
                    type="button"
                    class="mm-button mm-open-screen"
                    aria-label={props.m.openFor(p().label)}
                    onClick={() => props.onGo({ name: 'grid', screenId: p().to })}
                  >
                    {props.m.open} ›
                  </button>
                )}
              </Show>
            </div>
          )
        }}
      />

      {/* 知らせは操作の列の外に置く(横向きでは上に全幅で出し、狭い右の列を縦に伸ばさない) */}
      <Show when={props.notice || props.errorLines.length > 0 || props.warningLines.length > 0}>
        <div class="mm-lines">
          <Show when={props.notice}>
            {(notice) => <Lines lines={notice().lines} error={notice().error} />}
          </Show>
          <Show when={props.errorLines.length > 0}>
            <Lines lines={props.errorLines} error />
          </Show>
          <Show when={props.warningLines.length > 0}>
            <Lines lines={props.warningLines} />
          </Show>
        </div>
      </Show>

      <div class="mm-bottom">
        <Show
          when={props.dirty}
          fallback={
            <Show when={props.file}>
              <div class="mm-actions">
                <button type="button" class="mm-button mm-file-save" onClick={save}>
                  {props.m.fileSave}
                </button>
                <button
                  type="button"
                  class="mm-button mm-file-load"
                  onClick={() => fileInput?.click()}
                >
                  {props.m.fileLoad}
                </button>
              </div>
              <input
                ref={fileInput}
                type="file"
                class="mm-file-input"
                accept=".yaml,.yml,application/yaml,text/yaml"
                tabIndex={-1}
                aria-hidden="true"
                onChange={choose}
              />
            </Show>
          }
        >
          <div class="mm-actions">
            <TwoStep
              label={props.m.discard}
              confirmLabel={props.m.discardConfirm}
              class="mm-discard"
              onConfirm={props.onDiscard}
            />
            <button
              type="button"
              class="mm-button mm-primary mm-save"
              disabled={props.errorLines.length > 0}
              onClick={() => props.onSave()}
            >
              {props.m.confirm}
            </button>
          </div>
        </Show>
      </div>
    </div>
  )
}

/** 起きたときだけ出す短い文 */
function Lines(props: { lines: string[]; error?: boolean }) {
  return (
    <div
      class="mm-status"
      classList={{ 'mm-error': props.error }}
      role={props.error ? 'alert' : 'status'}
    >
      <For each={props.lines}>{(line) => <p>{line}</p>}</For>
    </div>
  )
}

// ---- 変わるマスを見せる確認(読み込み・標準に戻す・増えたパネル) ----

function Pager(props: {
  m: EditorMessages
  title: string
  titleChanged?: boolean
  page: number
  pages: number
  onPage: (page: number) => void
}) {
  return (
    <div class="mm-top mm-pager">
      <Show when={props.pages > 1}>
        <button
          type="button"
          class="mm-button mm-prev-page"
          aria-label={props.m.previousPage}
          disabled={props.page === 0}
          onClick={() => props.onPage(props.page - 1)}
        >
          ‹
        </button>
      </Show>
      <h3 class="mm-heading" classList={{ 'mm-changed': props.titleChanged }} tabindex="-1">
        {props.title}
        <Show when={props.titleChanged}>
          <span class="mm-sr-only">{props.m.changedCell}</span>
        </Show>
        <Show when={props.pages > 1}>
          <span class="mm-count">
            {props.page + 1} / {props.pages}
          </span>
        </Show>
      </h3>
      <Show when={props.pages > 1}>
        <button
          type="button"
          class="mm-button mm-next-page"
          aria-label={props.m.nextPage}
          disabled={props.page === props.pages - 1}
          onClick={() => props.onPage(props.page + 1)}
        >
          ›
        </button>
      </Show>
    </div>
  )
}

/** 検査で見つけたことが、その画面のそのパネルについてか(esuna はマスの番号、libra は何番目か) */
function isAbout(issue: MasumelIssue, screenId: string, panel: PanelDef, index: number): boolean {
  if (issue.screen?.id !== screenId) return false
  return panel.pos !== undefined && issue.pos !== undefined
    ? issue.pos === panel.pos
    : issue.panel === index + 1
}

/** マスの中身を比べる鍵。libra は並びの添字、esuna はマスの番号で対応させる */
function cellKey(row: Row): string {
  if (row.kind === 'fixed') return `fixed:${row.label}`
  if (row.kind === 'free' || row.panel.type === 'empty') return ''
  const { pos: _pos, ...panel } = row.panel
  return stableStringify(panel)
}

/** 変わる後のマス目。changed が true を返すマスに色を付ける */
function ResultGrid(props: {
  m: EditorMessages
  app: MasumelApp
  doc: MasumelDoc
  screen: ScreenDef
  fixedLabels: string[]
  locked: (screenId: string, panel: PanelDef) => boolean
  icon?: (panel: PanelDef) => JSX.Element
  changed: (row: Row, at: number) => boolean
}) {
  const rows = createMemo(() =>
    rowsOf(props.app, props.doc, props.screen, props.fixedLabels).map((row, at) => ({ row, at })),
  )
  return (
    <div class="mm-grid">
      <For each={rows()}>
        {({ row, at }) => {
          const changed = () => props.changed(row, at)
          return (
            <div
              class="mm-cell"
              classList={{
                'mm-fixed':
                  row.kind === 'fixed' ||
                  (row.kind === 'panel' && props.locked(props.screen.id, row.panel)),
                'mm-free': row.kind === 'free',
                'mm-urgent':
                  row.kind === 'panel' && row.panel.type === 'phrase' && row.panel.urgent === true,
                'mm-changed': changed(),
              }}
            >
              <span class="mm-face">
                <Show when={row.kind === 'fixed' && row}>
                  {(r) => <span class="mm-name">{r().label}</span>}
                </Show>
                <Show when={row.kind === 'panel' && row}>
                  {(r) => <Face panel={r().panel} m={props.m} icon={props.icon} />}
                </Show>
                <Show when={changed()}>
                  <span class="mm-sr-only">{props.m.changedCell}</span>
                </Show>
              </span>
            </div>
          )
        }}
      </For>
    </div>
  )
}

/** before を after に置き換えると変わる画面を、1 画面ずつ左右で送って見せる */
function Preview(props: {
  m: EditorMessages
  app: MasumelApp
  before: MasumelDoc
  after: MasumelDoc
  /** 変わる画面が無いときに出す画面 */
  start: string
  fixedLabels: (screen: ScreenDef) => string[]
  locked: (screenId: string, panel: PanelDef) => boolean
  icon?: (panel: PanelDef) => JSX.Element
  /** 置き換えると失うものがあるときの短い注意 */
  note?: string
  yes: string
  language?: string
  warnings?: string[]
  onCancel: () => void
  onYes: () => void
}) {
  const pages = createMemo(() => {
    const changes = compareMasumel(props.before, props.after)
    const ids = [...changes.changed, ...changes.added, ...changes.removed].map((s) => s.id)
    if (ids.length) return ids
    return [findScreen(props.after, props.start) ? props.start : (props.after.screens[0]?.id ?? '')]
  })
  const [page, setPage] = createSignal(0)
  const at = () => Math.min(page(), pages().length - 1)
  const shown = () => {
    const id = pages()[at()]
    const after = findScreen(props.after, id)
    const before = findScreen(props.before, id)
    const reached = screenOutline(props.after).some((o) => o.screen.id === id)
    return after && reached
      ? { doc: props.after, screen: after, before, removed: false }
      : { doc: props.before, screen: before as ScreenDef, before, removed: true }
  }
  const title = () =>
    [
      shown().screen.title,
      props.language ? `（${props.language}）` : '',
      shown().removed ? `（${props.m.removedScreen}）` : '',
    ].join('')
  return (
    <div class="mm-view mm-screen mm-preview">
      <Pager
        m={props.m}
        title={title()}
        titleChanged={
          !shown().removed &&
          (!shown().before ||
            shown().before?.title !== shown().screen.title ||
            shown().before?.kind !== shown().screen.kind)
        }
        page={at()}
        pages={pages().length}
        onPage={setPage}
      />
      <Show when={shown()} keyed>
        {(target) => {
          const before = target.before
            ? rowsOf(props.app, props.before, target.before, props.fixedLabels(target.before))
            : []
          return (
            <ResultGrid
              m={props.m}
              app={props.app}
              doc={target.doc}
              screen={target.screen}
              fixedLabels={props.fixedLabels(target.screen)}
              locked={props.locked}
              icon={props.icon}
              changed={(row, i) =>
                row.kind !== 'fixed' &&
                (target.removed || cellKey(row) !== (before[i] ? cellKey(before[i]) : ''))
              }
            />
          )
        }}
      </Show>
      <Show when={props.note || props.warnings?.length}>
        <div class="mm-lines">
          <Show when={props.note}>{(note) => <Lines lines={[note()]} error />}</Show>
          <Show when={props.warnings?.length}>
            <Lines
              lines={[
                ...(props.warnings as string[]).slice(0, ISSUES_SHOWN),
                ...((props.warnings as string[]).length > ISSUES_SHOWN
                  ? [props.m.more((props.warnings as string[]).length - ISSUES_SHOWN)]
                  : []),
              ]}
            />
          </Show>
        </div>
      </Show>
      <div class="mm-bottom">
        <div class="mm-actions">
          <button type="button" class="mm-button mm-cancel" onClick={() => props.onCancel()}>
            {props.m.cancel}
          </button>
          <button type="button" class="mm-button mm-primary mm-yes" onClick={() => props.onYes()}>
            {props.yes}
          </button>
        </div>
      </div>
    </div>
  )
}

/** 標準に増えたパネル(仕様 §12.2)。1 つずつ、足した後のマス目を見せる */
function Additions(props: {
  m: EditorMessages
  app: MasumelApp
  doc: MasumelDoc
  standard: MasumelDoc
  fixedLabels: (screen: ScreenDef) => string[]
  locked: (screenId: string, panel: PanelDef) => boolean
  icon?: (panel: PanelDef) => JSX.Element
  insertIndex?: (screen: ScreenDef, panel: PanelDef) => number
  onEdit: (doc: MasumelDoc) => void
  onClose: () => void
}) {
  const list = createMemo(() => standardAdditions(props.doc, props.standard))
  const [page, setPage] = createSignal(0)
  const at = () => Math.max(0, Math.min(page(), list().length - 1))
  const place = (addition: StandardAddition): number | undefined => {
    const screen = findScreen(props.doc, addition.screenId)
    if (!screen || props.app === 'esuna') return undefined
    return props.insertIndex?.(screen, addition.panel)
  }
  const shown = createMemo(() => {
    const addition = list()[at()]
    if (!addition) return undefined
    const next = addStandardPanel(props.doc, props.standard, addition, place(addition))
    const doc = next ?? props.doc
    const screen = findScreen(doc, addition.screenId) as ScreenDef
    return { addition, next, doc, screen }
  })
  const add = () => {
    const next = shown()?.next
    if (!next) return
    // 標準ツリーに同じ鍵が 2 つあると 1 回で 2 件減るので、足した後の一覧で数える
    const last = standardAdditions(next, props.standard).length === 0
    // 閉じてから書き換える(書き換えると一覧が空になり、この画面の中身が消えるため)
    if (last) props.onClose()
    props.onEdit(last ? { ...next, base: props.standard.base } : next)
  }
  return (
    <Show when={shown()} keyed>
      {(target) => {
        const before = findScreen(props.doc, target.addition.screenId) as ScreenDef
        const keys = new Set(
          rowsOf(props.app, props.doc, before, props.fixedLabels(before)).map(cellKey),
        )
        return (
          <div class="mm-view mm-screen mm-additions-view">
            <Pager
              m={props.m}
              title={target.screen.title}
              page={at()}
              pages={list().length}
              onPage={setPage}
            />
            <ResultGrid
              m={props.m}
              app={props.app}
              doc={target.doc}
              screen={target.screen}
              fixedLabels={props.fixedLabels(target.screen)}
              locked={props.locked}
              icon={props.icon}
              changed={(row) => row.kind === 'panel' && !keys.has(cellKey(row))}
            />
            <div class="mm-bottom">
              <Show when={!target.next}>
                <Lines lines={[props.m.additionFull]} error />
              </Show>
              <div class="mm-actions">
                <button type="button" class="mm-button mm-cancel" onClick={() => props.onClose()}>
                  {props.m.cancel}
                </button>
                <button
                  type="button"
                  class="mm-button mm-additions-done"
                  onClick={() => {
                    props.onEdit({ ...props.doc, base: props.standard.base })
                    props.onClose()
                  }}
                >
                  {list().length > 1 ? props.m.additionSkipAll : props.m.additionSkip}
                </button>
                <button
                  type="button"
                  class="mm-button mm-primary mm-add-addition"
                  disabled={!target.next}
                  onClick={add}
                >
                  {props.m.additionDo}
                </button>
              </div>
            </div>
          </div>
        )
      }}
    </Show>
  )
}

// ---- 1 つのパネルを直す(マス目と入れ替わる) ----

function EditView(props: {
  m: EditorMessages
  app: MasumelApp
  doc: MasumelDoc
  screen: ScreenDef
  panel: PanelDef
  index: number
  isLocked?: LockedPanel
  types: readonly PanelType[]
  builtins: readonly BuiltinOption[]
  bbsBoards: readonly BbsBoard[]
  newBuiltin: (doc: MasumelDoc) => BuiltinOption | undefined
  urgent: boolean
  asks: readonly AskOption[]
  limits?: { label?: number; text?: number; title?: number }
  errorLines: string[]
  newPanelDefaults?: (screenId: string, type: PanelType) => Partial<PanelDef>
  onDone: () => void
  onOpenScreen: (screenId: string) => void
  onMove: () => void
  onEdit: (doc: MasumelDoc) => void
}) {
  const update = (next: PanelDef) =>
    props.onEdit(updatePanel(props.doc, props.screen.id, props.index, next))
  const setLabel = (label: string) => {
    const panel = props.panel
    if (panel.type === 'empty') return
    const next = { ...panel, label } as Exclude<PanelDef, { type: 'empty' }>
    // 絵の付いたパネルは、表示名を変えると絵が外れる(絵が言葉と合わなくなるため)
    if (next.icon !== undefined && label !== panel.label) delete next.icon
    let doc = updatePanel(props.doc, props.screen.id, props.index, next)
    // 下の画面へ進むパネル: 行き先の画面の名前が、パネルの名前と同じか空なら、いっしょに変える
    if (panel.type === 'screen') {
      const target = findScreen(doc, panel.to)
      if (target && (target.title === '' || target.title === panel.label))
        doc = setScreenTitle(doc, panel.to, label)
    }
    props.onEdit(doc)
  }
  const choices = (): PanelType[] => {
    const list = [...props.types]
    if (!list.includes(props.panel.type)) list.unshift(props.panel.type)
    return list
  }
  const typeLocked = () =>
    props.panel.type === 'screen' && subtreeHasPanels(props.doc, props.panel.to)
  const changeType = (type: PanelType) => {
    const builtin = type === 'builtin' ? props.newBuiltin(props.doc) : undefined
    const next = changePanelType(props.doc, props.screen.id, props.index, type, {
      ...(props.newPanelDefaults?.(props.screen.id, type) ?? {}),
      ...(builtin ? { name: builtin.name } : {}),
      ...(type === 'bbs' ? { boards: firstBoards(props.bbsBoards) } : {}),
    })
    if (next) props.onEdit(next)
  }
  const builtin = () => (props.panel.type === 'builtin' ? props.panel : undefined)
  /** 選べる機能。今の機能が一覧に無いときは、今の機能を先頭に足す(取り込んだファイルにあった機能など) */
  const builtinChoices = (): BuiltinOption[] => {
    const current = builtin()
    const list = [...props.builtins]
    if (current && !list.some((o) => o.name === current.name))
      list.unshift({ name: current.name, label: props.m.builtinUnlisted(current.name) })
    return list
  }
  /** 機能を変える。表示名が空か、前の機能の名前のままなら、表示名も新しい機能の名前にする */
  const changeBuiltin = (name: string) => {
    const current = builtin()
    const option = props.builtins.find((o) => o.name === name)
    if (!current || !option || current.name === option.name) return
    const before = props.builtins.find((o) => o.name === current.name)?.label
    const relabel = current.label.trim() === '' || current.label === before
    const next = { ...current, name: option.name, ...(relabel ? { label: option.label } : {}) }
    if (relabel && next.icon !== undefined) delete next.icon
    update(next)
  }
  const bbs = () => (props.panel.type === 'bbs' ? props.panel : undefined)
  /** 読む板を選ぶ欄に並べる板。今の板(パネルの順)の後ろに、アプリが知っていて今は無い板を続ける */
  const boardChoices = (): { board: BbsBoard; label: string; on: boolean }[] => {
    const current = bbs()?.boards ?? []
    const known = (id: string) => props.bbsBoards.some((b) => b.id === id)
    return [
      ...current.map((board) => ({
        board,
        label: known(board.id) ? board.name : props.m.boardUnlisted(board.name),
        on: true,
      })),
      ...props.bbsBoards
        .filter((board) => !current.some((b) => b.id === board.id))
        .map((board) => ({ board, label: board.name, on: false })),
    ]
  }
  /** 板が上限(BBS_BOARDS.max)まであるか。あれば、ほかの板は入れられない */
  const boardsFull = () => (bbs()?.boards.length ?? 0) >= BBS_BOARDS.max
  /** 板を入れる・外す。入れる板はいちばん後ろに足す。最後の 1 つは外さず、上限を超えては入れない */
  const toggleBoard = (board: BbsBoard, on: boolean) => {
    const current = bbs()
    if (!current) return
    if (on && current.boards.length >= BBS_BOARDS.max) return
    const boards = on
      ? [...current.boards, { ...board }]
      : current.boards.filter((b) => b.id !== board.id)
    if (boards.length === 0) return
    update({ ...current, boards } satisfies BbsPanel)
  }
  const phrase = () => (props.panel.type === 'phrase' ? props.panel : undefined)
  const fieldId = `mm-panel-${createUniqueId()}`
  const removed = () => removedScreenCount(props.doc, props.panel)
  const removable = () => canRemovePanel(props.doc, props.screen.id, props.index, props.isLocked)
  const labelMissing = () => props.panel.type !== 'empty' && props.panel.label.trim() === ''
  const textMissing = () => phrase()?.text.trim() === ''

  return (
    <div class="mm-view mm-panel">
      <h3 class="mm-heading mm-sr-only" tabindex="-1">
        {props.screen.title} {labelOf(props.panel, props.m)}
      </h3>
      <fieldset class="mm-field mm-types">
        <legend class="mm-sr-only">{props.m.typeField}</legend>
        <For each={choices()}>
          {(type) => (
            <label class="mm-choice">
              <input
                type="radio"
                name={`${fieldId}-type`}
                value={type}
                checked={props.panel.type === type}
                disabled={typeLocked() && type !== props.panel.type}
                onChange={() => changeType(type)}
              />
              <span>{props.m.types[type]}</span>
            </label>
          )}
        </For>
      </fieldset>

      <div class="mm-fields">
        <Show when={props.panel.type !== 'empty'}>
          <label class="mm-field">
            <span class="mm-field-name">{props.m.labelField}</span>
            <input
              type="text"
              id={`${fieldId}-label`}
              class="mm-input mm-label"
              value={props.panel.type === 'empty' ? '' : props.panel.label}
              maxLength={props.limits?.label}
              aria-invalid={labelMissing() ? 'true' : undefined}
              onInput={(e) => setLabel(e.currentTarget.value)}
            />
          </label>
        </Show>

        <Show when={phrase()}>
          {(p) => (
            <label class="mm-field">
              <span class="mm-field-name">{props.m.textField}</span>
              <input
                type="text"
                id={`${fieldId}-text`}
                class="mm-input mm-text"
                value={p().text}
                maxLength={props.limits?.text}
                aria-invalid={textMissing() ? 'true' : undefined}
                onInput={(e) => update({ ...p(), text: e.currentTarget.value })}
              />
            </label>
          )}
        </Show>

        <Show when={builtin() && props.builtins.length > 0}>
          <label class="mm-field">
            <span class="mm-field-name">{props.m.builtinField}</span>
            <select
              class="mm-input mm-builtins"
              onChange={(e) => changeBuiltin(e.currentTarget.value)}
            >
              <For each={builtinChoices()}>
                {(option) => (
                  <option value={option.name} selected={builtin()?.name === option.name}>
                    {option.label}
                  </option>
                )}
              </For>
            </select>
          </label>
        </Show>
      </div>

      <div class="mm-fields">
        <Show when={phrase()}>
          {(p) => (
            <div class="mm-checks">
              <Show when={props.urgent}>
                <label class="mm-choice mm-urgent-field">
                  <input
                    type="checkbox"
                    class="mm-urgent-toggle"
                    checked={p().urgent === true}
                    onChange={(e) => {
                      const next: PhrasePanel = { ...p() }
                      if (e.currentTarget.checked) next.urgent = true
                      else delete next.urgent
                      update(next)
                    }}
                  />
                  <span>{props.m.urgentField}</span>
                </label>
              </Show>
              <For each={props.asks}>
                {(ask) => (
                  <label class="mm-choice mm-ask-field">
                    <input
                      type="checkbox"
                      checked={p().ask === ask.name}
                      onChange={(e) => {
                        const next: PhrasePanel = { ...p() }
                        if (e.currentTarget.checked) next.ask = ask.name
                        else delete next.ask
                        update(next)
                      }}
                    />
                    <span>{ask.label}</span>
                  </label>
                )}
              </For>
            </div>
          )}
        </Show>

        <Show when={bbs()}>
          <fieldset class="mm-field mm-boards">
            <legend class="mm-field-name">{props.m.boardsField}</legend>
            <For each={boardChoices()}>
              {(choice) => (
                <label class="mm-choice">
                  <input
                    type="checkbox"
                    value={choice.board.id}
                    checked={choice.on}
                    disabled={choice.on ? (bbs()?.boards.length ?? 0) <= 1 : boardsFull()}
                    onChange={(e) => toggleBoard(choice.board, e.currentTarget.checked)}
                  />
                  <span>{choice.label}</span>
                </label>
              )}
            </For>
          </fieldset>
        </Show>

        <Show when={props.panel.type === 'screen' && props.panel}>
          {(p) => (
            <button
              type="button"
              class="mm-button mm-open-target"
              onClick={() => props.onOpenScreen(p().to)}
            >
              {props.m.open} ›
            </button>
          )}
        </Show>

        <div class="mm-actions">
          <button type="button" class="mm-button mm-move" onClick={() => props.onMove()}>
            {props.m.move}
          </button>
          <Show when={props.panel.type !== 'empty' || layoutOf(props.app) === 'order'}>
            <TwoStep
              label={props.m.remove}
              confirmLabel={
                removed() > 0 &&
                props.panel.type === 'screen' &&
                subtreeHasPanels(props.doc, props.panel.to)
                  ? props.m.removeScreensConfirm(removed())
                  : props.m.removeConfirm
              }
              class="mm-remove"
              disabled={!removable()}
              onConfirm={() => {
                // 消すとこの画面(パネル 1 つ)は無くなるので、先に戻り先へ移ってから消す
                const next = removePanel(props.doc, props.screen.id, props.index, props.isLocked)
                if (!next) return
                props.onDone()
                props.onEdit(next)
              }}
            />
          </Show>
        </div>
      </div>

      <Show when={props.errorLines.length > 0}>
        <Lines lines={props.errorLines} error />
      </Show>
      <div class="mm-actions mm-done-row">
        <button type="button" class="mm-button mm-primary mm-done" onClick={() => props.onDone()}>
          {props.m.done}
        </button>
      </div>
    </div>
  )
}

// ---- 2 回押し(消す・取り消す) ----

/**
 * 1 回目はボタンの文字が確かめる言葉に変わるだけ。2 回目で実行する。少し置くか、ほかへ移ると元に戻る。
 * ダブルタップや Enter の押しっぱなしで実行しないよう、1 回目の直後の押下とキーリピートは数えない
 */
function TwoStep(props: {
  label: string
  confirmLabel: string
  class: string
  disabled?: boolean
  onConfirm: () => void
}): JSX.Element {
  const [armed, setArmed] = createSignal(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let guard: ReturnType<typeof setTimeout> | undefined
  let tooSoon = false
  const clearTimers = () => {
    clearTimeout(timer)
    clearTimeout(guard)
  }
  const disarm = () => {
    clearTimers()
    setArmed(false)
  }
  onCleanup(clearTimers)
  return (
    <button
      type="button"
      class={`mm-button mm-twostep ${props.class}`}
      classList={{ 'mm-armed': armed() }}
      disabled={props.disabled}
      onBlur={disarm}
      onKeyDown={(e) => {
        if (e.repeat) e.preventDefault()
      }}
      onClick={() => {
        if (!armed()) {
          setArmed(true)
          tooSoon = true
          guard = setTimeout(() => (tooSoon = false), TWO_STEP_GUARD_MS)
          timer = setTimeout(disarm, 4000)
          return
        }
        if (tooSoon) return
        disarm()
        props.onConfirm()
      }}
    >
      {armed() ? props.confirmLabel : props.label}
    </button>
  )
}
