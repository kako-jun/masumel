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
import { isRootScreen, askNames, builtinNames, panelCapacity, positionsOf, reservedNames, unsupportedTypes, LIBRA_FIXED_CELLS, ESUNA_FIXED_POSITIONS, ESUNA_POSITIONS, ESUNA_CAREGIVER_ENTRY, BBS_BOARDS, BBS_BOARD_ID_PATTERN, } from './apps.js';
import { baseRelation } from './base.js';
import { ESUNA_KINDS, MASUMEL_APPS, MASUMEL_FORMAT, PANEL_TYPES, } from './types.js';
export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const ICON_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const LOCALE_PATTERN = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const BASE_PATTERN = /^(libra|esuna)-standard\/[1-9][0-9]*$/;
const TOP_KEYS = ['format', 'app', 'base', 'locale', 'meta', 'screens'];
const META_KEYS = ['title', 'author'];
const SCREEN_KEYS = ['id', 'title', 'kind', 'panels'];
/** 種類ごとに書けるキー(仕様 6.2)。pos は esuna だけ(下で見る) */
const PANEL_KEYS = {
    phrase: ['pos', 'type', 'id', 'label', 'text', 'ask', 'urgent', 'icon'],
    screen: ['pos', 'type', 'to', 'label', 'icon'],
    keyboard: ['pos', 'type', 'label', 'icon'],
    pattern: ['pos', 'type', 'label', 'icon'],
    bbs: ['pos', 'type', 'label', 'boards', 'icon'],
    builtin: ['pos', 'type', 'name', 'label', 'icon'],
    empty: ['pos', 'type'],
};
/** bbs パネルの板 1 つに書けるキー(仕様 6.4)。どちらも必須 */
const BOARD_KEYS = ['id', 'name'];
/** 種類ごとの必須のキー(esuna の pos は下で見る) */
const PANEL_REQUIRED = {
    phrase: ['type', 'id', 'label', 'text'],
    screen: ['type', 'to', 'label'],
    keyboard: ['type', 'label'],
    pattern: ['type', 'label'],
    bbs: ['type', 'label', 'boards'],
    builtin: ['type', 'name', 'label'],
    empty: ['type'],
};
function isPlainObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isText(value) {
    return typeof value === 'string' && value.length > 0;
}
/** known のうち、base と同じ名前の標準ツリーで一番新しい版。同じ名前が無ければ undefined */
function newestBase(base, known) {
    let newest;
    for (const k of known) {
        const relation = baseRelation(k, base);
        if (relation === 'other')
            continue;
        if (newest === undefined || baseRelation(k, newest) === 'newer')
            newest = k;
    }
    return newest;
}
/**
 * パネル定義を検査する(仕様 10 章)。data は YAML を読んだあとのデータ。
 * エラーも警告も全部集めて返す(最初の 1 つで止めない)。ただし、ファイルの形が全く違う
 * (オブジェクトでない)ときと、別のアプリのファイルのときは、そこで止める。
 */
export function checkMasumel(data, options) {
    const app = options.app;
    const errors = [];
    const warnings = [];
    const fail = () => ({ doc: null, errors, warnings });
    if (!isPlainObject(data)) {
        errors.push({ code: 'notObject' });
        return fail();
    }
    // ---- トップ ----
    if (data.format === undefined)
        errors.push({ code: 'missingKey', detail: { key: 'format' } });
    else if (data.format !== MASUMEL_FORMAT)
        errors.push({ code: 'format', detail: { value: String(data.format) } });
    if (data.app === undefined)
        errors.push({ code: 'missingKey', detail: { key: 'app' } });
    else if (!MASUMEL_APPS.includes(data.app))
        errors.push({ code: 'app', detail: { value: String(data.app) } });
    else if (data.app !== app) {
        errors.push({ code: 'appMismatch', detail: { value: String(data.app), app } });
        return fail();
    }
    for (const key of Object.keys(data)) {
        if (!TOP_KEYS.includes(key))
            errors.push({ code: 'unknownKey', detail: { key } });
    }
    if (data.base === undefined)
        errors.push({ code: 'missingKey', detail: { key: 'base' } });
    else if (typeof data.base !== 'string' ||
        !BASE_PATTERN.test(data.base) ||
        !data.base.startsWith(`${app}-standard/`))
        errors.push({ code: 'base', detail: { value: String(data.base), app } });
    else if (!options.standardBases.includes(data.base)) {
        const newest = newestBase(data.base, options.standardBases);
        warnings.push(newest !== undefined && baseRelation(data.base, newest) === 'newer'
            ? { code: 'baseNewer', detail: { value: data.base, known: newest } }
            : { code: 'baseUnknown', detail: { value: data.base } });
    }
    if (data.locale === undefined)
        errors.push({ code: 'missingKey', detail: { key: 'locale' } });
    else if (typeof data.locale !== 'string' ||
        !LOCALE_PATTERN.test(data.locale) ||
        !options.locales.includes(data.locale))
        errors.push({
            code: 'locale',
            detail: { value: String(data.locale), locales: options.locales.join(', ') },
        });
    if (data.meta !== undefined) {
        if (!isPlainObject(data.meta)) {
            errors.push({ code: 'notObjectValue', detail: { key: 'meta' } });
        }
        else {
            for (const [key, value] of Object.entries(data.meta)) {
                if (!META_KEYS.includes(key))
                    errors.push({ code: 'unknownKey', detail: { key: `meta.${key}` } });
                else if (typeof value !== 'string')
                    errors.push({ code: 'notString', detail: { key: `meta.${key}` } });
            }
        }
    }
    if (data.screens === undefined) {
        errors.push({ code: 'missingKey', detail: { key: 'screens' } });
        return fail();
    }
    if (!Array.isArray(data.screens)) {
        errors.push({ code: 'notArray', detail: { key: 'screens' } });
        return fail();
    }
    if (data.screens.length === 0) {
        errors.push({ code: 'screensEmpty' });
        return fail();
    }
    // ---- 画面とパネル(構造) ----
    const screens = data.screens;
    /** 構造の検査を通った画面だけ(木の検査に使う) */
    const okScreens = [];
    const seenIds = new Set();
    const appBuiltins = builtinNames(app);
    const rootIds = [];
    screens.forEach((raw, i) => {
        const index = i + 1;
        if (!isPlainObject(raw)) {
            errors.push({ code: 'notObjectValue', screen: { index }, detail: { key: 'screens' } });
            return;
        }
        const id = typeof raw.id === 'string' ? raw.id : undefined;
        const title = typeof raw.title === 'string' ? raw.title : undefined;
        const where = { index, ...(id !== undefined ? { id } : {}), ...(title ? { title } : {}) };
        let screenOk = true;
        for (const key of Object.keys(raw)) {
            if (!SCREEN_KEYS.includes(key)) {
                errors.push({ code: 'unknownKey', screen: where, detail: { key } });
                screenOk = false;
            }
            else if (key === 'kind' && app === 'libra') {
                errors.push({ code: 'appKey', screen: where, detail: { key, app } });
                screenOk = false;
            }
        }
        if (raw.id === undefined) {
            errors.push({ code: 'missingKey', screen: where, detail: { key: 'id' } });
            screenOk = false;
        }
        else if (typeof raw.id !== 'string' || !ID_PATTERN.test(raw.id)) {
            errors.push({
                code: 'idPattern',
                screen: where,
                detail: { key: 'id', value: String(raw.id) },
            });
            screenOk = false;
        }
        else if (seenIds.has(raw.id)) {
            errors.push({ code: 'duplicateScreen', screen: where, detail: { id: raw.id } });
            screenOk = false;
        }
        else if (appBuiltins.includes(raw.id)) {
            // 中身をアプリが作る画面と同じ id の画面は作れない。libra では、作れると screen パネルから
            // 緊急の手順を通らずに緊急を解除の画面へ進めてしまう。esuna では builtin と区別がつかない(仕様 8.3・9.4)
            errors.push({ code: 'appScreenId', screen: where, detail: { id: raw.id } });
            seenIds.add(raw.id);
            screenOk = false;
        }
        else {
            seenIds.add(raw.id);
        }
        if (raw.title === undefined) {
            errors.push({ code: 'missingKey', screen: where, detail: { key: 'title' } });
            screenOk = false;
        }
        else if (!isText(raw.title)) {
            errors.push({ code: 'notText', screen: where, detail: { key: 'title' } });
            screenOk = false;
        }
        let kind;
        if (app === 'esuna') {
            if (raw.kind === undefined) {
                errors.push({ code: 'missingKey', screen: where, detail: { key: 'kind' } });
                screenOk = false;
            }
            else if (!ESUNA_KINDS.includes(raw.kind)) {
                errors.push({ code: 'kindValue', screen: where, detail: { value: String(raw.kind) } });
                screenOk = false;
            }
            else {
                kind = raw.kind;
                if (kind === 'MAIN' && id !== undefined && !rootIds.includes(id))
                    rootIds.push(id);
            }
        }
        else if (id !== undefined && isRootScreen(app, { id }) && !rootIds.includes(id)) {
            // 同じ id の画面が 2 つあるときは duplicateScreen だけを返す(ルートを 2 つと数えない)
            rootIds.push(id);
        }
        if (raw.panels === undefined) {
            errors.push({ code: 'missingKey', screen: where, detail: { key: 'panels' } });
            return;
        }
        if (!Array.isArray(raw.panels)) {
            errors.push({ code: 'notArray', screen: where, detail: { key: 'panels' } });
            return;
        }
        const panels = [];
        const phraseIds = new Set();
        const usedPos = new Set();
        const positions = positionsOf({ kind: kind ?? 'M' });
        raw.panels.forEach((p, j) => {
            const at = { screen: where, panel: j + 1 };
            const panel = checkPanel(p, at, errors, warnings, options, kind);
            if (!panel) {
                screenOk = false;
                return;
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
                    });
                    screenOk = false;
                }
                else if (usedPos.has(panel.pos)) {
                    errors.push({ ...at, pos: panel.pos, code: 'duplicatePos', detail: { pos: panel.pos } });
                    screenOk = false;
                }
                usedPos.add(panel.pos);
            }
            if (panel.type === 'phrase') {
                if (phraseIds.has(panel.id)) {
                    errors.push({
                        ...at,
                        ...(panel.pos !== undefined ? { pos: panel.pos } : {}),
                        code: 'duplicatePhraseId',
                        detail: { id: panel.id },
                    });
                    screenOk = false;
                }
                phraseIds.add(panel.id);
            }
            panels.push(panel);
        });
        // マスの上限(仕様 8.1・9.2)。libra はアプリが差し込む項目も数える
        const count = raw.panels.length;
        const screenShape = { id: id ?? '', ...(kind ? { kind } : {}) };
        const maxPanels = panelCapacity(app, screenShape);
        const fixed = app === 'libra'
            ? isRootScreen(app, screenShape)
                ? LIBRA_FIXED_CELLS.root
                : LIBRA_FIXED_CELLS.other
            : ESUNA_FIXED_POSITIONS[kind ?? 'M'].length;
        const inserted = app === 'libra' && typeof raw.id === 'string' ? (options.insertedCells?.(raw.id) ?? 0) : 0;
        if (count > maxPanels) {
            errors.push({
                code: 'tooManyPanels',
                screen: where,
                detail: { count, max: maxPanels, fixed },
            });
            screenOk = false;
        }
        else if (inserted > 0 && count + inserted > maxPanels) {
            errors.push({
                code: 'tooManyCells',
                screen: where,
                detail: { count, max: maxPanels - inserted, inserted },
            });
            screenOk = false;
        }
        if (screenOk && id !== undefined && title !== undefined) {
            okScreens.push({
                def: { id, title, ...(kind ? { kind } : {}), panels },
                where: { index, id, title },
            });
        }
    });
    // ---- 木 ----
    const byId = new Map(okScreens.map((s) => [s.def.id, s]));
    const allIds = new Set(screens
        .filter(isPlainObject)
        .map((s) => s.id)
        .filter((sid) => typeof sid === 'string'));
    if (rootIds.length === 0)
        errors.push({ code: 'noRoot', detail: { app } });
    else if (rootIds.length > 1)
        errors.push({ code: 'multipleRoots', detail: { ids: rootIds.join(', ') } });
    const root = rootIds[0];
    const parents = new Map();
    for (const { def, where } of okScreens) {
        def.panels.forEach((panel, j) => {
            if (panel.type !== 'screen')
                return;
            const at = {
                screen: where,
                panel: j + 1,
                ...(panel.pos !== undefined ? { pos: panel.pos } : {}),
            };
            if (appBuiltins.includes(panel.to)) {
                // 中身をアプリが作る画面へは、screen パネルからは進めない(入口は builtin。libra の文字盤は keyboard)
                errors.push({ ...at, code: 'appScreenTarget', detail: { to: panel.to } });
                return;
            }
            if (!allIds.has(panel.to)) {
                errors.push({ ...at, code: 'targetMissing', detail: { to: panel.to } });
                return;
            }
            if (rootIds.includes(panel.to)) {
                errors.push({ ...at, code: 'rootTargeted', detail: { to: panel.to } });
                return;
            }
            const seen = parents.get(panel.to) ?? 0;
            if (seen >= 1)
                errors.push({ ...at, code: 'multipleParents', detail: { to: panel.to } });
            parents.set(panel.to, seen + 1);
        });
    }
    if (errors.length > 0 || root === undefined)
        return fail();
    // ルートからたどり着けない画面は警告(使わない)
    const reached = new Set([root]);
    const queue = [root];
    while (queue.length > 0) {
        const current = byId.get(queue.shift());
        if (!current)
            continue;
        for (const panel of current.def.panels) {
            if (panel.type === 'screen' && !reached.has(panel.to)) {
                reached.add(panel.to);
                queue.push(panel.to);
            }
        }
    }
    for (const { def, where } of okScreens) {
        if (!reached.has(def.id))
            warnings.push({ code: 'unreachable', screen: where });
    }
    // esuna: 介助者メニューへの入口が、ルートからたどり着ける画面に 1 つは要る(仕様 9.6)。
    // この検査は、ここまでの検査でエラーが 1 つも無いときだけ行う(画面の木が組めないと、たどり着けるかを
    // 決められないため)。ほかのエラーがあるファイルでは caregiverMissing は出ない。
    // 入口が無ければ、このエラーを足してすぐ返す(それより後の検査は無い。警告はここまでに集めたものを返す)
    if (app === 'esuna') {
        const hasEntry = okScreens.some(({ def }) => reached.has(def.id) &&
            def.panels.some((p) => p.type === 'builtin' && p.name === ESUNA_CAREGIVER_ENTRY));
        if (!hasEntry) {
            errors.push({ code: 'caregiverMissing', detail: { name: ESUNA_CAREGIVER_ENTRY } });
            return fail();
        }
    }
    const doc = {
        format: data.format,
        app: data.app,
        base: data.base,
        locale: data.locale,
        ...(isPlainObject(data.meta) ? { meta: { ...data.meta } } : {}),
        screens: okScreens.map((s) => s.def),
    };
    return { doc, errors, warnings };
}
/** パネル 1 つの構造を検査する。通れば正規化したパネル、通らなければ null */
function checkPanel(raw, where, errors, warnings, options, 
/** esuna: 画面の種別(読めたときだけ)。マスの番号の範囲に使う */
kind) {
    const app = options.app;
    const pos = isPlainObject(raw) && Number.isInteger(raw.pos) ? raw.pos : undefined;
    const at = { screen: where.screen, panel: where.panel, ...(pos !== undefined ? { pos } : {}) };
    if (!isPlainObject(raw)) {
        errors.push({ ...at, code: 'notObjectValue', detail: { key: 'panels' } });
        return null;
    }
    if (raw.type === undefined) {
        errors.push({ ...at, code: 'missingKey', detail: { key: 'type' } });
        return null;
    }
    if (typeof raw.type !== 'string' || !PANEL_TYPES.includes(raw.type)) {
        errors.push({ ...at, code: 'panelType', detail: { value: String(raw.type) } });
        return null;
    }
    if (unsupportedTypes(app).includes(raw.type)) {
        errors.push({ ...at, code: 'appPanelType', detail: { value: raw.type, app } });
        return null;
    }
    const type = raw.type;
    let ok = true;
    for (const key of Object.keys(raw)) {
        if (!PANEL_KEYS[type].includes(key)) {
            errors.push({ ...at, code: 'unknownKey', detail: { key } });
            ok = false;
        }
        else if ((key === 'pos' && app === 'libra') ||
            ((key === 'urgent' || key === 'ask') && app === 'esuna')) {
            errors.push({ ...at, code: 'appKey', detail: { key, app } });
            ok = false;
        }
    }
    const required = app === 'esuna' ? [...PANEL_REQUIRED[type], 'pos'] : PANEL_REQUIRED[type];
    for (const key of required) {
        if (raw[key] === undefined) {
            errors.push({ ...at, code: 'missingKey', detail: { key } });
            ok = false;
        }
    }
    if (app === 'esuna' && raw.pos !== undefined && !Number.isInteger(raw.pos)) {
        // 種別が読めないときは、どちらかの種別で置ける番号の範囲(1〜7)を言う
        const positions = kind !== undefined ? positionsOf({ kind }) : ESUNA_POSITIONS.MAIN;
        errors.push({
            ...at,
            code: 'posValue',
            detail: {
                value: String(raw.pos),
                min: positions[0],
                max: positions[positions.length - 1],
                ...(kind !== undefined ? { kind } : {}),
            },
        });
        ok = false;
    }
    if (!ok)
        return null;
    const text = (key) => {
        if (isText(raw[key]))
            return true;
        errors.push({ ...at, code: 'notText', detail: { key } });
        return false;
    };
    const icon = () => {
        if (raw.icon === undefined)
            return true;
        if (typeof raw.icon !== 'string' || !ICON_PATTERN.test(raw.icon)) {
            errors.push({ ...at, code: 'iconPattern', detail: { value: String(raw.icon) } });
            return false;
        }
        if (!options.isKnownIcon(raw.icon))
            warnings.push({ ...at, code: 'iconUnknown', detail: { value: raw.icon } });
        return true;
    };
    /** pos(esuna)と icon を、決まった順で付ける */
    const finish = (panel) => {
        const out = { ...(pos !== undefined ? { pos } : {}), ...panel };
        return typeof raw.icon === 'string' ? { ...out, icon: raw.icon } : out;
    };
    switch (type) {
        case 'phrase': {
            if (typeof raw.id !== 'string' || !ID_PATTERN.test(raw.id)) {
                errors.push({ ...at, code: 'idPattern', detail: { key: 'id', value: String(raw.id) } });
                ok = false;
            }
            ok = text('label') && ok;
            ok = text('text') && ok;
            if (raw.ask !== undefined &&
                (typeof raw.ask !== 'string' || !askNames(app).includes(raw.ask))) {
                errors.push({ ...at, code: 'askValue', detail: { value: String(raw.ask) } });
                ok = false;
            }
            if (raw.urgent !== undefined && raw.urgent !== true) {
                errors.push({ ...at, code: 'notTrue', detail: { key: 'urgent' } });
                ok = false;
            }
            ok = icon() && ok;
            if (!ok)
                return null;
            return finish({
                type,
                id: raw.id,
                label: raw.label,
                text: raw.text,
                ...(raw.ask !== undefined ? { ask: raw.ask } : {}),
                ...(raw.urgent === true ? { urgent: true } : {}),
            });
        }
        case 'screen': {
            if (typeof raw.to !== 'string' || !ID_PATTERN.test(raw.to)) {
                errors.push({ ...at, code: 'idPattern', detail: { key: 'to', value: String(raw.to) } });
                ok = false;
            }
            ok = text('label') && ok;
            ok = icon() && ok;
            if (!ok)
                return null;
            return finish({ type, to: raw.to, label: raw.label });
        }
        case 'keyboard': {
            ok = text('label') && ok;
            ok = icon() && ok;
            if (!ok)
                return null;
            return finish({ type, label: raw.label });
        }
        case 'pattern': {
            ok = text('label') && ok;
            ok = icon() && ok;
            if (!ok)
                return null;
            return finish({ type, label: raw.label });
        }
        case 'bbs': {
            ok = text('label') && ok;
            const boards = checkBoards(raw.boards, at, errors);
            ok = boards !== null && ok;
            ok = icon() && ok;
            if (!ok || boards === null)
                return null;
            return finish({ type, label: raw.label, boards });
        }
        case 'builtin': {
            const names = [...builtinNames(app), ...reservedNames(app)];
            if (typeof raw.name !== 'string' || !names.includes(raw.name)) {
                errors.push({
                    ...at,
                    code: 'builtinName',
                    detail: { value: String(raw.name), names: builtinNames(app).join(', ') },
                });
                ok = false;
            }
            else if (reservedNames(app).includes(raw.name)) {
                warnings.push({ ...at, code: 'reservedBuiltin', detail: { name: raw.name } });
            }
            ok = text('label') && ok;
            ok = icon() && ok;
            if (!ok)
                return null;
            return finish({ type, name: raw.name, label: raw.label });
        }
        case 'empty':
            return finish({ type });
    }
}
/**
 * bbs パネルの板の一覧を検査する(仕様 6.4)。1〜6 つの板で、どれも id(Nostalgic BBS の公開 ID の形)と
 * name(空でない文字列)だけを持ち、同じパネルの中で id が重ならない。通れば正規化した板の一覧、通らなければ null。
 * 板のことは detail.board(1 から)で場所を言う
 */
function checkBoards(raw, at, errors) {
    if (!Array.isArray(raw)) {
        errors.push({ ...at, code: 'notArray', detail: { key: 'boards' } });
        return null;
    }
    let ok = true;
    if (raw.length < BBS_BOARDS.min || raw.length > BBS_BOARDS.max) {
        errors.push({
            ...at,
            code: 'boardsCount',
            detail: { count: raw.length, min: BBS_BOARDS.min, max: BBS_BOARDS.max },
        });
        ok = false;
    }
    const boards = [];
    const seen = new Set();
    raw.forEach((item, i) => {
        const board = i + 1;
        if (!isPlainObject(item)) {
            errors.push({ ...at, code: 'notObjectValue', detail: { key: 'boards', board } });
            ok = false;
            return;
        }
        let boardOk = true;
        for (const key of Object.keys(item)) {
            if (!BOARD_KEYS.includes(key)) {
                errors.push({ ...at, code: 'unknownKey', detail: { key, board } });
                boardOk = false;
            }
        }
        for (const key of BOARD_KEYS) {
            if (item[key] === undefined) {
                errors.push({ ...at, code: 'missingKey', detail: { key, board } });
                boardOk = false;
            }
        }
        if (item.id !== undefined) {
            if (typeof item.id !== 'string' || !BBS_BOARD_ID_PATTERN.test(item.id)) {
                errors.push({ ...at, code: 'boardId', detail: { board, value: String(item.id) } });
                boardOk = false;
            }
            else if (seen.has(item.id)) {
                errors.push({ ...at, code: 'duplicateBoard', detail: { board, id: item.id } });
                boardOk = false;
            }
            else {
                seen.add(item.id);
            }
        }
        if (item.name !== undefined && !isText(item.name)) {
            errors.push({ ...at, code: 'notText', detail: { key: 'name', board } });
            boardOk = false;
        }
        if (boardOk)
            boards.push({ id: item.id, name: item.name });
        else
            ok = false;
    });
    return ok ? boards : null;
}
