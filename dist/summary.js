import { orderedPanels, screenOutline } from './edit.js';
function ref(screen) {
    return { id: screen.id, title: screen.title };
}
/** パネル定義のあらまし(仕様 11.2) */
export function summarizeMasumel(doc) {
    const outline = screenOutline(doc);
    let panels = 0;
    for (const { screen } of outline) {
        for (const panel of screen.panels)
            if (panel.type !== 'empty')
                panels++;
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
    };
}
/** キーの順に左右されない JSON の文字列(同じ中身のパネル定義を同じと比べるため) */
export function stableStringify(value) {
    return JSON.stringify(value, (_key, v) => v !== null && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
        : v);
}
/** 画面の中身を比べるための文字列(パネルは見える順に並べる) */
function screenShape(doc, screen) {
    return stableStringify([screen.title, screen.kind ?? null, orderedPanels(doc, screen)]);
}
/**
 * 今のパネル定義(current)を、取り込むパネル定義(incoming)に置き換えると変わること(仕様 11.2)。
 * 画面は id で対応させる。どちらもルート画面からたどれる画面だけを比べる(たどれない画面はアプリが使わないため)
 */
export function compareMasumel(current, incoming) {
    const now = new Map(screenOutline(current).map(({ screen }) => [screen.id, screen]));
    const next = screenOutline(incoming).map(({ screen }) => screen);
    const nextIds = new Set(next.map((s) => s.id));
    const added = [];
    const changed = [];
    for (const screen of next) {
        const before = now.get(screen.id);
        if (!before)
            added.push(ref(screen));
        else if (screenShape(current, before) !== screenShape(incoming, screen))
            changed.push(ref(screen));
    }
    const removed = [...now.values()].filter((s) => !nextIds.has(s.id)).map(ref);
    return {
        added,
        removed,
        changed,
        same: added.length === 0 && removed.length === 0 && changed.length === 0,
    };
}
