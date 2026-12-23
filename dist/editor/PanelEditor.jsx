// 介助者メニューのパネルの編集画面(設計 §4.6)。esuna と libra で同じ部品を使い、同じ見た目・同じ操作にする。
// アプリごとに違うのは「出る項目と検査」だけなので、アプリは props で次を渡す:
// - パネル定義(保存してあるもの、無ければ標準ツリー)と、標準ツリー
// - 検査(仕様 10 章とアプリの規則)と、検査の結果を読める文にする関数
// - 保存の関数、固定マスの名前、消せないパネル、足せるパネルの種類、赤フラグを出すか など
//
// 操作の流れ: ① 画面の一覧から画面を選ぶ → ② 画面のパネルが並び順に出る → ③ パネルを選んで直す・動かす・消す
// → ④ 空きマスに新しいパネルを足す → ⑤ 保存。1 つの画面で 1 つのことだけをさせる(狭い画面のため)。
// 直したものは下書きに持ち、「保存」で検査を通ったときだけ保存する(守れない変更は保存しない)。
import { For, Show, createEffect, createMemo, createSignal, createUniqueId, on, } from 'solid-js';
import { BBS_BOARDS, isRootScreen, layoutOf, panelCapacity, positionsOf } from '../apps.js';
import { addPanel, addStandardPanel, canMovePanel, canRemovePanel, changePanelType, defaultBuiltinName, findScreen, fixedPositions, freePositions, isOlderBase, makePanel, movePanel, orderedPanels, removePanel, removeUnreachableScreens, removedScreenCount, resetScreen, sameDoc, screenOutline, setScreenTitle, standardAdditions, subtreeHasPanels, unreachableScreens, updatePanel, } from '../edit.js';
import { editorMessages } from './messages.js';
/**
 * 新しい bbs パネルに入れる板。アプリが渡した板の先頭から、上限(BBS_BOARDS.max)までの写し。
 * アプリが上限より多く渡しても、検査を通らないパネルを作らないため
 */
function firstBoards(boards) {
    return boards.slice(0, BBS_BOARDS.max).map((board) => ({ ...board }));
}
const DEFAULT_ADDABLE = ['phrase', 'screen'];
export function PanelEditor(props) {
    const m = () => ({ ...editorMessages(props.uiLocale), ...props.messages });
    const layout = () => layoutOf(props.app);
    // ---- 下書き ----
    const [ownDraft, setOwnDraft] = createSignal(null);
    const readDraft = () => (props.draft ? props.draft.get() : ownDraft());
    const writeDraft = (doc) => props.draft ? props.draft.set(doc) : setOwnDraft(doc);
    /** 編集中のパネル定義。下書きが無い、または別の言語・別のアプリの下書きなら、今のパネル定義 */
    const doc = () => {
        const d = readDraft();
        return d && d.locale === props.doc.locale && d.app === props.doc.app ? d : props.doc;
    };
    const dirty = createMemo(() => !sameDoc(doc(), props.doc));
    const edit = (next) => {
        setNotice(null);
        writeDraft(sameDoc(next, props.doc) ? null : next);
    };
    const result = createMemo(() => props.check(doc()));
    const [notice, setNotice] = createSignal(null);
    const save = () => {
        if (result().errors.length > 0) {
            setNotice('notSaved');
            return;
        }
        const next = doc();
        if (!props.save(sameDoc(next, props.standard) ? null : next)) {
            setNotice('failed');
            return;
        }
        writeDraft(null);
        setNotice('saved');
    };
    // ---- 画面の移り ----
    const [view, setView] = createSignal({ name: 'screens' });
    let headingEl;
    const go = (next) => {
        setView(next);
        // 読み上げとキーボードの位置を、新しい見出しへ移す
        queueMicrotask(() => headingEl?.focus());
    };
    // 選んでいた画面やパネルが無くなったら(標準に戻した・捨てたなど)、一覧へ戻す
    createEffect(on(doc, (current) => {
        const v = view();
        if (v.name === 'screens')
            return;
        const screen = findScreen(current, v.screenId);
        if (!screen)
            setView({ name: 'screens' });
        else if (v.name === 'panel' && !orderedPanels(current, screen)[v.index])
            setView({ name: 'screen', screenId: v.screenId });
    }));
    const outline = createMemo(() => screenOutline(doc()));
    const isRoot = (screen) => isRootScreen(props.app, screen);
    const locked = (screenId, panel) => props.isLocked?.(screenId, panel) ?? false;
    /** 新しい builtin のパネルの機能(まだパネル定義に無い最初の機能)。選べる機能が無ければ undefined */
    const newBuiltin = (current) => {
        const options = props.builtins ?? [];
        const name = defaultBuiltinName(current, options.map((o) => o.name));
        return options.find((o) => o.name === name);
    };
    const pathOf = (screenId) => {
        const item = outline().find((o) => o.screen.id === screenId);
        if (!item)
            return screenId;
        return item.path.length === 0 ? item.screen.title : item.path.join(' › ');
    };
    /** 画面(panel を省く)か、画面のパネル 1 つで見つけたこと。エラーと警告を分けて返す */
    const issuesAt = (screenId, panel) => {
        const at = (issue) => {
            if (issue.screen?.id !== screenId)
                return false;
            if (!panel)
                return issue.panel === undefined;
            if (layout() === 'pos' && panel.pos !== undefined && issue.pos !== undefined)
                return issue.pos === panel.pos;
            return issue.panel === panel.index + 1;
        };
        return { errors: result().errors.filter(at), warnings: result().warnings.filter(at) };
    };
    return (<section class="mm-editor" aria-label={m().editor}>
      <p class="mm-lead">{m().lead}</p>

      <SaveBar m={m()} dirty={dirty()} notice={notice()} result={result()} describe={props.describe} onSave={save} onDiscard={() => {
            writeDraft(null);
            setNotice(null);
        }}/>

      <Show when={view().name === 'screens'}>
        <ScreensView m={m()} app={props.app} doc={doc()} standard={props.standard} outline={outline()} pathOf={pathOf} headingRef={(el) => (headingEl = el)} onOpen={(screenId) => go({ name: 'screen', screenId })} onEdit={edit} onResetAll={() => {
            writeDraft(null);
            if (!props.save(null))
                setNotice('failed');
            else
                setNotice('saved');
        }} insertIndex={props.insertIndex}/>
      </Show>

      <Show when={(() => {
            const v = view();
            return v.name === 'screen' ? findScreen(doc(), v.screenId) : undefined;
        })()}>
        {(screen) => (<ScreenView m={m()} app={props.app} doc={doc()} standard={props.standard} screen={screen()} root={isRoot(screen())} fixedLabels={props.fixedLabels(screen(), isRoot(screen()))} locked={locked} limits={props.limits} note={props.screenNote?.(screen().id)} issues={issuesAt(screen().id)} describe={props.describe} headingRef={(el) => (headingEl = el)} onBack={() => go({ name: 'screens' })} onOpenPanel={(index) => go({ name: 'panel', screenId: screen().id, index })} onOpenScreen={(screenId) => go({ name: 'screen', screenId })} onAdd={(at) => go({ name: 'add', screenId: screen().id, ...(at !== undefined ? { at } : {}) })} onEdit={edit}/>)}
      </Show>

      <Show when={(() => {
            const v = view();
            return v.name === 'add' ? v : undefined;
        })()}>
        {(v) => (<AddView m={m()} types={props.addableTypes ?? DEFAULT_ADDABLE} title={findScreen(doc(), v().screenId)?.title ?? ''} headingRef={(el) => (headingEl = el)} onBack={() => go({ name: 'screen', screenId: v().screenId })} onChoose={(type) => {
                const current = doc();
                const screen = findScreen(current, v().screenId);
                if (!screen)
                    return;
                const builtin = type === 'builtin' ? newBuiltin(current) : undefined;
                const made = makePanel(current, screen.id, type, builtin?.label ?? '', {
                    ...(props.newPanelDefaults?.(screen.id, type) ?? {}),
                    ...(builtin ? { name: builtin.name } : {}),
                    ...(type === 'bbs' ? { boards: firstBoards(props.bbsBoards ?? []) } : {}),
                });
                const at = layout() === 'pos' ? v().at : props.insertIndex?.(screen, made.panel);
                const added = addPanel(current, screen.id, made.panel, at, made.screen);
                if (!added)
                    return;
                edit(added.doc);
                go({ name: 'panel', screenId: screen.id, index: added.index });
            }}/>)}
      </Show>

      <Show when={(() => {
            const v = view();
            if (v.name !== 'panel')
                return undefined;
            const screen = findScreen(doc(), v.screenId);
            const panel = screen ? orderedPanels(doc(), screen)[v.index] : undefined;
            return screen && panel ? { screen, panel, index: v.index } : undefined;
        })()}>
        {(target) => (<PanelView m={m()} app={props.app} doc={doc()} screen={target().screen} panel={target().panel} index={target().index} locked={locked(target().screen.id, target().panel)} isLocked={props.isLocked} types={props.addableTypes ?? DEFAULT_ADDABLE} builtins={props.builtins ?? []} bbsBoards={props.bbsBoards ?? []} newBuiltin={newBuiltin} urgent={props.urgent ?? false} asks={props.asks?.(target().screen.id) ?? []} limits={props.limits} notes={props.panelNotes?.(target().screen.id, target().panel) ?? []} issues={issuesAt(target().screen.id, {
                index: target().index,
                ...(target().panel.pos !== undefined ? { pos: target().panel.pos } : {}),
            })} describe={props.describe} newPanelDefaults={props.newPanelDefaults} headingRef={(el) => (headingEl = el)} onBack={() => go({ name: 'screen', screenId: target().screen.id })} onOpenScreen={(screenId) => go({ name: 'screen', screenId })} onMoved={(index) => setView({ name: 'panel', screenId: target().screen.id, index })} onRemoved={() => go({ name: 'screen', screenId: target().screen.id })} onEdit={edit}/>)}
      </Show>
    </section>);
}
// ---- 保存の欄(どの画面でも上に出す) ----
function SaveBar(props) {
    return (<div class="mm-savebar">
      <Show when={props.notice === 'saved'}>
        <p class="mm-status" role="status">
          {props.m.savedNow}
        </p>
      </Show>
      <Show when={props.notice === 'failed'}>
        <p class="mm-status mm-error" role="alert">
          {props.m.saveFailed}
        </p>
      </Show>
      <Show when={props.notice === 'notSaved'}>
        <p class="mm-status mm-error" role="alert">
          {props.m.notSaved}
        </p>
      </Show>
      <Show when={props.dirty}>
        <p class="mm-status mm-warn" role="status">
          {props.m.unsaved}
        </p>
      </Show>
      <Show when={props.dirty || props.result.errors.length > 0}>
        <IssueList title={props.m.errorsTitle} kind="error" issues={props.result.errors} describe={props.describe}/>
      </Show>
      <Show when={props.dirty}>
        <IssueList title={props.m.warningsTitle} kind="warn" issues={props.result.warnings} describe={props.describe}/>
      </Show>
      <Show when={props.dirty}>
        <div class="mm-actions">
          <TwoStep m={props.m} label={props.m.discard} confirmLabel={props.m.discardConfirm} warning={props.m.discardWarning} class="mm-discard" onConfirm={props.onDiscard}/>
          <button type="button" class="mm-button mm-primary mm-save" onClick={() => props.onSave()}>
            {props.m.save}
          </button>
        </div>
      </Show>
    </div>);
}
function IssueList(props) {
    return (<Show when={props.issues.length > 0}>
      <div class={`mm-issues mm-issues-${props.kind}`}>
        <Show when={props.title}>
          <p class="mm-issues-title">{props.title}</p>
        </Show>
        <ul>
          <For each={props.issues}>{(issue) => <li>{props.describe(issue)}</li>}</For>
        </ul>
      </div>
    </Show>);
}
// ---- ① 画面の一覧 ----
function ScreensView(props) {
    const count = (screen) => screen.panels.filter((p) => p.type !== 'empty').length;
    return (<div class="mm-view mm-screens">
      <h3 class="mm-heading" tabindex="-1" ref={props.headingRef}>
        {props.m.screensTitle}
      </h3>
      <p class="mm-note">{props.m.screensLead}</p>
      <ul class="mm-screen-list">
        <For each={props.outline}>
          {(item) => (<li class="mm-screen-item" style={{ '--mm-depth': String(item.depth) }}>
              <button type="button" class="mm-row-button mm-screen-button" aria-label={props.m.screenButton(item.path.length === 0 ? item.screen.title : item.path.join(' › '), props.m.panelCount(count(item.screen), panelCapacity(props.app, item.screen)))} onClick={() => props.onOpen(item.screen.id)}>
                <span class="mm-row-label">
                  {item.path.length === 0 ? item.screen.title : item.path[item.path.length - 1]}
                </span>
                <span class="mm-row-meta">
                  {props.m.panelCount(count(item.screen), panelCapacity(props.app, item.screen))}
                </span>
              </button>
            </li>)}
        </For>
      </ul>

      {/* 取り込んだファイルにある、どの画面からも進めない画面は、パネルの画面に出ないので消せるようにする */}
      <Show when={unreachableScreens(props.doc).length}>
        {(n) => (<div class="mm-unreachable">
            <p class="mm-note">{props.m.unreachableNote(n())}</p>
            <TwoStep m={props.m} label={props.m.removeUnreachable} confirmLabel={props.m.removeUnreachableConfirm} warning={props.m.removeUnreachableWarning(n())} class="mm-remove-unreachable" onConfirm={() => props.onEdit(removeUnreachableScreens(props.doc))}/>
          </div>)}
      </Show>

      {/* 標準ツリーより古い base のときだけ出す(新しい・読めない base を「確かめた」で古くしないため) */}
      <Show when={isOlderBase(props.doc.base, props.standard.base)}>
        <Additions m={props.m} doc={props.doc} standard={props.standard} pathOf={props.pathOf} onEdit={props.onEdit} insertIndex={props.insertIndex}/>
      </Show>

      {/* 今のパネルが標準と同じでも出す(保存した値に誤りがあって標準で開いているときに、保存を消すため) */}
      <div class="mm-reset">
        <TwoStep m={props.m} label={props.m.resetAll} confirmLabel={props.m.resetAllConfirm} warning={props.m.resetAllWarning} class="mm-reset-all" onConfirm={props.onResetAll}/>
      </div>
    </div>);
}
/** 標準に増えたパネル(仕様 §12.2)。保存したパネルの base が今の標準ツリーより古いときだけ出す */
function Additions(props) {
    const list = createMemo(() => standardAdditions(props.doc, props.standard));
    const place = (addition) => {
        const screen = findScreen(props.doc, addition.screenId);
        if (!screen || props.doc.app === 'esuna')
            return undefined;
        return props.insertIndex?.(screen, addition.panel);
    };
    const tryAdd = (addition) => addStandardPanel(props.doc, props.standard, addition, place(addition));
    return (<div class="mm-additions">
      <h4 class="mm-subheading">{props.m.additionsTitle}</h4>
      <p class="mm-note">{props.m.additionsLead(props.doc.base, props.standard.base)}</p>
      <Show when={list().length > 0} fallback={<p class="mm-note">{props.m.additionsNone}</p>}>
        <ul class="mm-addition-list">
          <For each={list()}>
            {(addition) => (<li class="mm-addition">
                <span class="mm-row-label">
                  {props.m.additionItem(props.pathOf(addition.screenId), addition.panel.type === 'empty' ? '' : addition.panel.label)}
                </span>
                <Show when={addition.screens > 0}>
                  <span class="mm-note">{props.m.additionScreens(addition.screens)}</span>
                </Show>
                <Show when={tryAdd(addition)} fallback={<span class="mm-note">{props.m.additionFull}</span>}>
                  {(next) => (<button type="button" class="mm-button mm-add-addition" aria-label={props.m.addAdditionFor(props.m.additionItem(props.pathOf(addition.screenId), addition.panel.type === 'empty' ? '' : addition.panel.label))} onClick={() => props.onEdit(next())}>
                      {props.m.addAddition}
                    </button>)}
                </Show>
              </li>)}
          </For>
        </ul>
      </Show>
      <div class="mm-actions">
        <button type="button" class="mm-button mm-additions-done" onClick={() => props.onEdit({ ...props.doc, base: props.standard.base })}>
          {props.m.additionsDone}
        </button>
      </div>
    </div>);
}
function rowsOf(app, doc, screen, fixed) {
    const panels = orderedPanels(doc, screen);
    if (layoutOf(app) === 'order') {
        return [
            ...fixed.map((label) => ({ kind: 'fixed', label })),
            ...panels.map((panel, index) => ({ kind: 'panel', panel, index })),
        ];
    }
    const fixedPos = fixedPositions(screen);
    const rows = [];
    for (let pos = 1; pos <= 9; pos += 1) {
        const f = fixedPos.indexOf(pos);
        if (f >= 0) {
            rows.push({ kind: 'fixed', label: fixed[f] ?? '', pos });
            continue;
        }
        if (!positionsOf(screen).includes(pos))
            continue;
        const index = panels.findIndex((p) => p.pos === pos);
        rows.push(index >= 0 ? { kind: 'panel', panel: panels[index], index } : { kind: 'free', pos });
    }
    return rows;
}
function ScreenView(props) {
    const rows = () => rowsOf(props.app, props.doc, props.screen, props.fixedLabels);
    const free = () => freePositions(props.doc, props.screen.id);
    const isLocked = (screenId, panel) => props.locked(screenId, panel);
    let listEl;
    /**
     * 前へ・後ろへで動かすと行を作り直すので、動かしたパネルの行の同じボタンへキーボードの位置を戻す。
     * 端に着いて同じボタンが押せなくなったら、反対のボタン、それも押せなければパネルのボタンへ
     */
    const focusMoved = (index, delta) => queueMicrotask(() => {
        const row = listEl?.querySelector(`[data-panel-index="${index}"]`);
        if (!row)
            return;
        const same = delta < 0 ? '.mm-move-up' : '.mm-move-down';
        const other = delta < 0 ? '.mm-move-down' : '.mm-move-up';
        const target = [same, other, '.mm-panel-button']
            .map((sel) => row.querySelector(sel))
            .find((b) => b !== null && !b.disabled);
        target?.focus();
    });
    const position = (row, n) => layoutOf(props.app) === 'pos' && 'pos' in row && row.pos !== undefined
        ? props.m.cellNumber(row.pos)
        : row.kind === 'panel' && row.panel.pos !== undefined
            ? props.m.cellNumber(row.panel.pos)
            : props.m.orderNumber(n);
    return (<div class="mm-view mm-screen">
      <button type="button" class="mm-button mm-back" onClick={() => props.onBack()}>
        {props.m.backToScreens}
      </button>
      <h3 class="mm-heading" tabindex="-1" ref={props.headingRef}>
        {props.m.screenHeading(props.screen.title)}
      </h3>
      <label class="mm-field">
        <span class="mm-field-name">{props.m.screenTitleField}</span>
        <input type="text" class="mm-input mm-screen-title" value={props.screen.title} maxLength={props.limits?.title ?? props.limits?.label} onInput={(e) => props.onEdit(setScreenTitle(props.doc, props.screen.id, e.currentTarget.value))}/>
      </label>
      <Show when={props.note}>{(note) => <p class="mm-note">{note()}</p>}</Show>
      <IssueList title={props.m.errorsTitle} kind="error" issues={props.issues.errors} describe={props.describe}/>
      <IssueList title={props.m.warningsTitle} kind="warn" issues={props.issues.warnings} describe={props.describe}/>

      <ol class="mm-panel-list" ref={listEl}>
        <For each={rows()}>
          {(row, n) => (<li data-panel-index={row.kind === 'panel' ? row.index : undefined} class="mm-panel-row" classList={{
                'mm-fixed': row.kind === 'fixed',
                'mm-free': row.kind === 'free',
                'mm-locked': row.kind === 'panel' && props.locked(props.screen.id, row.panel),
                'mm-urgent': row.kind === 'panel' && row.panel.type === 'phrase' && row.panel.urgent === true,
            }}>
              <span class="mm-position">{position(row, n() + 1)}</span>
              <Show when={row.kind === 'fixed' && row}>
                {(r) => (<span class="mm-row-static">
                    <span class="mm-row-label">{r().label}</span>
                    <span class="mm-tag">{props.m.fixedTag}</span>
                  </span>)}
              </Show>
              <Show when={row.kind === 'free' && row}>
                {(r) => (<button type="button" class="mm-row-button mm-add-here" onClick={() => props.onAdd(r().pos)}>
                    <span class="mm-row-label">{props.m.emptyCell}</span>
                    <span class="mm-row-meta">{props.m.addHere}</span>
                  </button>)}
              </Show>
              <Show when={row.kind === 'panel' && row}>
                {(r) => (<PanelRow m={props.m} doc={props.doc} screenId={props.screen.id} panel={r().panel} index={r().index} locked={props.locked(props.screen.id, r().panel)} movable={!(r().panel.type === 'empty' && layoutOf(props.app) === 'pos')} isLocked={isLocked} onMoved={focusMoved} onOpen={() => r().panel.type === 'empty' && layoutOf(props.app) === 'pos'
                    ? props.onAdd(r().panel.pos)
                    : props.onOpenPanel(r().index)} onOpenScreen={props.onOpenScreen} onEdit={props.onEdit}/>)}
              </Show>
            </li>)}
        </For>
      </ol>

      <Show when={layoutOf(props.app) === 'order'}>
        <Show when={free().length > 0} fallback={<p class="mm-note mm-full">{props.m.full}</p>}>
          <p class="mm-note">{props.m.freeCells(free().length)}</p>
          <div class="mm-actions">
            <button type="button" class="mm-button mm-add" onClick={() => props.onAdd()}>
              {props.m.addPanel}
            </button>
          </div>
        </Show>
      </Show>

      <Show when={findScreen(props.standard, props.screen.id) &&
            !sameDoc(resetScreen(props.doc, props.standard, props.screen.id), props.doc)}>
        <div class="mm-reset">
          <TwoStep m={props.m} label={props.m.resetScreen} confirmLabel={props.m.resetScreenConfirm} warning={props.m.resetScreenWarning} class="mm-reset-screen" onConfirm={() => props.onEdit(resetScreen(props.doc, props.standard, props.screen.id))}/>
        </div>
      </Show>
    </div>);
}
function PanelRow(props) {
    const label = () => (props.panel.type === 'empty' ? props.m.emptyCell : props.panel.label);
    const move = (delta) => {
        const moved = movePanel(props.doc, props.screenId, props.index, delta, props.isLocked);
        props.onEdit(moved.doc);
        props.onMoved(moved.index, delta);
    };
    return (<>
      <button type="button" class="mm-row-button mm-panel-button" onClick={() => props.onOpen()} disabled={props.locked}>
        <span class="mm-row-label">{label() || '—'}</span>
        <span class="mm-row-meta">
          {props.m.types[props.panel.type]}
          <Show when={props.panel.type === 'phrase' && props.panel.urgent}>
            {' '}
            <span class="mm-tag mm-tag-urgent">{props.m.urgentTag}</span>
          </Show>
          <Show when={props.locked}>
            {' '}
            <span class="mm-tag">{props.m.lockedTag}</span>
          </Show>
        </span>
      </button>
      <Show when={!props.locked}>
        <span class="mm-row-actions">
          <Show when={props.movable}>
            <button type="button" class="mm-icon-button mm-move-up" aria-label={`${label()} ${props.m.moveUp}`} title={props.m.moveUp} disabled={!canMovePanel(props.doc, props.screenId, props.index, -1, props.isLocked)} onClick={() => move(-1)}>
              ↑
            </button>
            <button type="button" class="mm-icon-button mm-move-down" aria-label={`${label()} ${props.m.moveDown}`} title={props.m.moveDown} disabled={!canMovePanel(props.doc, props.screenId, props.index, 1, props.isLocked)} onClick={() => move(1)}>
              ↓
            </button>
          </Show>
          <Show when={props.panel.type === 'screen' && props.panel}>
            {(p) => (<button type="button" class="mm-button mm-open-screen" aria-label={`${p().label} ${props.m.open}`} onClick={() => props.onOpenScreen(p().to)}>
                {props.m.open}
              </button>)}
          </Show>
        </span>
      </Show>
    </>);
}
// ---- ④ 足すパネルの種類 ----
function AddView(props) {
    return (<div class="mm-view mm-add-view">
      <button type="button" class="mm-button mm-back" onClick={() => props.onBack()}>
        {props.m.backToPanels(props.title)}
      </button>
      <h3 class="mm-heading" tabindex="-1" ref={props.headingRef}>
        {props.m.addTitle}
      </h3>
      <p class="mm-note">{props.m.addLead}</p>
      <ul class="mm-type-list">
        <For each={props.types}>
          {(type) => (<li>
              <button type="button" class="mm-row-button mm-type-button" data-type={type} onClick={() => props.onChoose(type)}>
                <span class="mm-row-label">{props.m.types[type]}</span>
                <span class="mm-row-meta">{props.m.typeHelp[type]}</span>
              </button>
            </li>)}
        </For>
      </ul>
    </div>);
}
// ---- ③ パネル 1 つ ----
function PanelView(props) {
    const update = (next) => props.onEdit(updatePanel(props.doc, props.screen.id, props.index, next));
    const setLabel = (label) => {
        const panel = props.panel;
        if (panel.type === 'empty')
            return;
        const next = { ...panel, label };
        // 絵の付いたパネルは、表示名を変えると絵が外れる(絵が言葉と合わなくなるため)
        if (next.icon !== undefined && label !== panel.label)
            delete next.icon;
        let doc = updatePanel(props.doc, props.screen.id, props.index, next);
        // 下の画面へ進むパネル: 行き先の画面の名前が、パネルの名前と同じか空なら、いっしょに変える
        if (panel.type === 'screen') {
            const target = findScreen(doc, panel.to);
            if (target && (target.title === '' || target.title === panel.label))
                doc = setScreenTitle(doc, panel.to, label);
        }
        props.onEdit(doc);
    };
    const choices = () => {
        const list = [...props.types];
        if (!list.includes(props.panel.type))
            list.unshift(props.panel.type);
        return list;
    };
    const typeLocked = () => props.panel.type === 'screen' && subtreeHasPanels(props.doc, props.panel.to);
    const changeType = (type) => {
        const builtin = type === 'builtin' ? props.newBuiltin(props.doc) : undefined;
        const next = changePanelType(props.doc, props.screen.id, props.index, type, {
            ...(props.newPanelDefaults?.(props.screen.id, type) ?? {}),
            ...(builtin ? { name: builtin.name } : {}),
            ...(type === 'bbs' ? { boards: firstBoards(props.bbsBoards) } : {}),
        });
        if (next)
            props.onEdit(next);
    };
    const builtin = () => (props.panel.type === 'builtin' ? props.panel : undefined);
    /**
     * 選べる機能。今の機能が一覧に無いときは、今の機能を先頭に足す(名前に「一覧に無い機能」と書き添える。
     * 取り込んだファイルにあった機能など)
     */
    const builtinChoices = () => {
        const current = builtin();
        const list = [...props.builtins];
        if (current && !list.some((o) => o.name === current.name))
            list.unshift({ name: current.name, label: props.m.builtinUnlisted(current.name) });
        return list;
    };
    /** 機能を変える。表示名が空か、前の機能の名前のままなら、表示名も新しい機能の名前にする */
    const changeBuiltin = (option) => {
        const current = builtin();
        if (!current || current.name === option.name)
            return;
        const before = props.builtins.find((o) => o.name === current.name)?.label;
        const relabel = current.label.trim() === '' || current.label === before;
        const next = { ...current, name: option.name, ...(relabel ? { label: option.label } : {}) };
        if (relabel && next.icon !== undefined)
            delete next.icon;
        update(next);
    };
    const bbs = () => (props.panel.type === 'bbs' ? props.panel : undefined);
    /**
     * 読む板を選ぶ欄に並べる板。今の板(パネルの順)の後ろに、アプリが知っていて今は無い板を続ける。
     * アプリが知らない今の板(取り込んだファイルにあった板など)は、名前に「アプリが知らない板」と書き添える
     */
    const boardChoices = () => {
        const current = bbs()?.boards ?? [];
        const known = (id) => props.bbsBoards.some((b) => b.id === id);
        return [
            ...current.map((board) => ({
                board,
                label: known(board.id) ? board.name : props.m.boardUnlisted(board.name),
                on: true,
            })),
            ...props.bbsBoards
                .filter((board) => !current.some((b) => b.id === board.id))
                .map((board) => ({ board, label: board.name, on: false })),
        ];
    };
    /** 板が上限(BBS_BOARDS.max)まであるか。あれば、ほかの板は入れられない */
    const boardsFull = () => (bbs()?.boards.length ?? 0) >= BBS_BOARDS.max;
    /** 板を入れる・外す。入れる板はいちばん後ろに足す。最後の 1 つは外さず、上限を超えては入れない */
    const toggleBoard = (board, on) => {
        const current = bbs();
        if (!current)
            return;
        if (on && current.boards.length >= BBS_BOARDS.max)
            return;
        const boards = on
            ? [...current.boards, { ...board }]
            : current.boards.filter((b) => b.id !== board.id);
        if (boards.length === 0)
            return;
        update({ ...current, boards });
    };
    let rootEl;
    /**
     * 前へ・後ろへを押した後、同じボタンへキーボードの位置を戻す。端に着いて同じボタンが押せなくなったら、
     * 反対のボタン、それも押せなければパネルの見出し、それも無ければ戻るボタンへ(行の ↑↓ と同じ)
     */
    const focusMoved = (delta) => queueMicrotask(() => {
        const root = rootEl;
        if (!root)
            return;
        const same = delta < 0 ? '.mm-move-up' : '.mm-move-down';
        const other = delta < 0 ? '.mm-move-down' : '.mm-move-up';
        const button = [same, other]
            .map((sel) => root.querySelector(sel))
            .find((b) => b !== null && !b.disabled);
        const target = button ??
            root.querySelector('.mm-heading') ??
            root.querySelector('.mm-back');
        target?.focus();
    });
    const move = (delta) => {
        const moved = movePanel(props.doc, props.screen.id, props.index, delta, props.isLocked);
        props.onMoved(moved.index);
        props.onEdit(moved.doc);
        focusMoved(delta);
    };
    const phrase = () => (props.panel.type === 'phrase' ? props.panel : undefined);
    const position = () => props.panel.pos !== undefined
        ? props.m.cellNumber(props.panel.pos)
        : props.m.orderNumber(props.index + 1);
    const fieldId = `mm-panel-${createUniqueId()}`;
    const removed = () => removedScreenCount(props.doc, props.panel);
    const removable = () => canRemovePanel(props.doc, props.screen.id, props.index, props.isLocked);
    const labelMissing = () => props.panel.type !== 'empty' && props.panel.label.trim() === '';
    const textMissing = () => phrase()?.text.trim() === '';
    return (<div class="mm-view mm-panel" ref={rootEl}>
      <button type="button" class="mm-button mm-back" onClick={() => props.onBack()}>
        {props.m.backToPanels(props.screen.title)}
      </button>
      <h3 class="mm-heading" tabindex="-1" ref={props.headingRef}>
        {props.m.panelHeading}
      </h3>
      <p class="mm-place">
        {props.screen.title} · {position()}
      </p>

      <Show when={props.locked}>
        <p class="mm-note">{props.m.lockedNote}</p>
      </Show>

      <Show when={!props.locked}>
        <fieldset class="mm-field mm-types">
          <legend class="mm-field-name">{props.m.typeField}</legend>
          <For each={choices()}>
            {(type) => (<label class="mm-choice">
                <input type="radio" name={`${fieldId}-type`} value={type} checked={props.panel.type === type} disabled={typeLocked() && type !== props.panel.type} onChange={() => changeType(type)}/>
                <span>{props.m.types[type]}</span>
              </label>)}
          </For>
          <Show when={typeLocked()}>
            <p class="mm-note">{props.m.typeLockedScreen}</p>
          </Show>
        </fieldset>

        <Show when={builtin() && props.builtins.length > 0}>
          <fieldset class="mm-field mm-builtins">
            <legend class="mm-field-name">{props.m.builtinField}</legend>
            <For each={builtinChoices()}>
              {(option) => (<label class="mm-choice">
                  <input type="radio" name={`${fieldId}-builtin`} value={option.name} checked={builtin()?.name === option.name} onChange={() => changeBuiltin(option)}/>
                  <span>{option.label}</span>
                </label>)}
            </For>
          </fieldset>
        </Show>

        <Show when={bbs()}>
          <fieldset class="mm-field mm-boards" aria-describedby={`${fieldId}-boards-hint`}>
            <legend class="mm-field-name">{props.m.boardsField}</legend>
            <span class="mm-hint" id={`${fieldId}-boards-hint`}>
              {props.m.boardsHint}
            </span>
            <For each={boardChoices()}>
              {(choice) => (<label class="mm-choice">
                  <input type="checkbox" value={choice.board.id} checked={choice.on} disabled={choice.on ? (bbs()?.boards.length ?? 0) <= 1 : boardsFull()} onChange={(e) => toggleBoard(choice.board, e.currentTarget.checked)}/>
                  <span>{choice.label}</span>
                </label>)}
            </For>
            <Show when={(bbs()?.boards.length ?? 0) <= 1}>
              <p class="mm-note">{props.m.boardLastNote}</p>
            </Show>
            <Show when={boardsFull() && boardChoices().some((choice) => !choice.on)}>
              <p class="mm-note">{props.m.boardMaxNote(BBS_BOARDS.max)}</p>
            </Show>
          </fieldset>
        </Show>

        {/* 誤りの文は label の外に置き、aria-describedby で入力欄に結ぶ(読み上げ名を長くしないため) */}
        <Show when={props.panel.type !== 'empty'}>
          <div class="mm-field">
            <label class="mm-field-name" for={`${fieldId}-label`}>
              {props.m.labelField}
            </label>
            <span class="mm-hint" id={`${fieldId}-label-hint`}>
              {props.m.labelHint}
            </span>
            <input type="text" id={`${fieldId}-label`} class="mm-input mm-label" value={props.panel.type === 'empty' ? '' : props.panel.label} maxLength={props.limits?.label} aria-describedby={labelMissing()
            ? `${fieldId}-label-hint ${fieldId}-label-problem`
            : `${fieldId}-label-hint`} aria-invalid={labelMissing() ? 'true' : undefined} onInput={(e) => setLabel(e.currentTarget.value)}/>
            <Show when={labelMissing()}>
              <span class="mm-field-problem" id={`${fieldId}-label-problem`}>
                {props.m.labelMissing}
              </span>
            </Show>
          </div>
        </Show>

        <Show when={phrase()}>
          {(p) => (<>
              <div class="mm-field">
                <label class="mm-field-name" for={`${fieldId}-text`}>
                  {props.m.textField}
                </label>
                <input type="text" id={`${fieldId}-text`} class="mm-input mm-text" value={p().text} maxLength={props.limits?.text} aria-describedby={textMissing() ? `${fieldId}-text-problem` : undefined} aria-invalid={textMissing() ? 'true' : undefined} onInput={(e) => update({ ...p(), text: e.currentTarget.value })}/>
                <Show when={textMissing()}>
                  <span class="mm-field-problem" id={`${fieldId}-text-problem`}>
                    {props.m.textMissing}
                  </span>
                </Show>
              </div>
              <Show when={props.urgent}>
                <label class="mm-choice mm-urgent-field">
                  <input type="checkbox" class="mm-urgent-toggle" checked={p().urgent === true} onChange={(e) => {
                const next = { ...p() };
                if (e.currentTarget.checked)
                    next.urgent = true;
                else
                    delete next.urgent;
                update(next);
            }}/>
                  <span>{props.m.urgentField}</span>
                </label>
                <Show when={p().urgent}>
                  <p class="mm-note mm-urgent-note" role="note">
                    {props.m.urgentNote}
                  </p>
                </Show>
              </Show>
              <For each={props.asks}>
                {(ask) => (<label class="mm-choice mm-ask-field">
                    <input type="checkbox" checked={p().ask === ask.name} onChange={(e) => {
                    const next = { ...p() };
                    if (e.currentTarget.checked)
                        next.ask = ask.name;
                    else
                        delete next.ask;
                    update(next);
                }}/>
                    <span>{ask.label}</span>
                  </label>)}
              </For>
            </>)}
        </Show>

        <Show when={props.panel.type !== 'empty' && props.panel.icon !== undefined}>
          <p class="mm-note" role="note">
            {props.m.iconNote}
          </p>
        </Show>
      </Show>

      <For each={props.notes}>
        {(note) => (<p class="mm-note" role="note">
            {note}
          </p>)}
      </For>
      <IssueList title={props.m.errorsTitle} kind="error" issues={props.issues.errors} describe={props.describe}/>
      <IssueList title={props.m.warningsTitle} kind="warn" issues={props.issues.warnings} describe={props.describe}/>

      <Show when={props.panel.type === 'screen' && props.panel}>
        {(p) => (<div class="mm-actions">
            <button type="button" class="mm-button mm-open-target" onClick={() => props.onOpenScreen(p().to)}>
              {props.m.openTarget(findScreen(props.doc, p().to)?.title ?? p().to)}
            </button>
          </div>)}
      </Show>

      <Show when={!props.locked}>
        <div class="mm-actions">
          <button type="button" class="mm-button mm-move-up" disabled={!canMovePanel(props.doc, props.screen.id, props.index, -1, props.isLocked)} onClick={() => move(-1)}>
            {props.m.moveUp}
          </button>
          <button type="button" class="mm-button mm-move-down" disabled={!canMovePanel(props.doc, props.screen.id, props.index, 1, props.isLocked)} onClick={() => move(1)}>
            {props.m.moveDown}
          </button>
        </div>
        <Show when={!removable()}>
          <p class="mm-note mm-remove-locked">{props.m.removeLockedScreen}</p>
        </Show>
        <Show when={removable() && (props.panel.type !== 'empty' || layoutOf(props.app) === 'order')}>
          <div class="mm-reset">
            <TwoStep m={props.m} label={props.m.remove} confirmLabel={props.m.removeConfirm} warning={removed() > 0 ? props.m.removeWarningScreens(removed()) : props.m.removeWarning} class="mm-remove" onConfirm={() => {
            // 消すとこの画面(パネル 1 つ)は無くなるので、先に戻り先へ移ってから消す
            const next = removePanel(props.doc, props.screen.id, props.index, props.isLocked);
            if (!next)
                return;
            props.onRemoved();
            props.onEdit(next);
        }}/>
          </div>
        </Show>
      </Show>
    </div>);
}
// ---- 2 回押し(消す・戻す・捨てる) ----
/** 1 回目は、何が起きるかを出すだけ。2 回目で実行する。「やめる」で取り消す */
function TwoStep(props) {
    const [armed, setArmed] = createSignal(false);
    return (<div class={`mm-twostep ${props.class}`}>
      <Show when={armed()}>
        <p class="mm-status mm-warn" role="status">
          {props.warning}
        </p>
      </Show>
      <div class="mm-actions">
        <Show when={armed()}>
          <button type="button" class="mm-button mm-cancel" onClick={() => setArmed(false)}>
            {props.m.cancel}
          </button>
        </Show>
        <button type="button" class="mm-button mm-danger" onClick={() => {
            if (!armed()) {
                setArmed(true);
                return;
            }
            setArmed(false);
            props.onConfirm();
        }}>
          {armed() ? props.confirmLabel : props.label}
        </button>
      </div>
    </div>);
}
