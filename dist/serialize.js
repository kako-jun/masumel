/** パネルのキーの並び順(仕様 3 章の勧める順。pos は esuna だけ) */
export const PANEL_KEY_ORDER = [
    'pos',
    'type',
    'id',
    'to',
    'name',
    'label',
    'boards',
    'text',
    'ask',
    'urgent',
    'icon',
];
/** YAML 1.1 / 1.2 で文字列以外(真偽・null)や特別な型(= は値キー、<< はマージキー)に読まれうる語 */
const YAML_RESERVED_WORD = /^(?:true|false|yes|no|y|n|on|off|null|~|=|<<)$/i;
/** 数として読まれうる書き出し(.5・1字・.inf など) */
const NUMBER_LIKE = /^[-+]?(?:\.?\d|\.(?:inf|nan)$)/i;
/** 先頭に置くと YAML の記号になる文字 */
const LEADING_INDICATOR_CHARS = '-?:,[]{}#&*!|>\'"%@`';
/** フロー({ ... })の中では、どこにあっても囲む文字。フローの区切り(, [ ] { })に加えて、
 *  YAML の記号になりうる文字をすべて数える。パーサによってはフローの中の素の値を ? や : で
 *  切ってしまう(PyYAML は「What time is it?, icon: ...」を読めない)ので、どのパーサでも同じに
 *  読めるよう広めに囲む。先頭の - は LEADING_INDICATOR_CHARS で囲む(途中の - は囲まない) */
const FLOW_QUOTE_CHARS = '?:#,[]{}&*!|>\'"%@`';
/** 制御文字・改行・BOM(素のままでは書けない) */
const NON_PRINTABLE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\ufeff]/;
/**
 * 文字列を YAML のスカラーにする。必要なときだけダブルクォートで囲み、エスケープする。
 * context が 'flow' のときは、FLOW_QUOTE_CHARS の文字がどこかにあれば囲む
 */
export function yamlScalar(value, context = 'block') {
    const needsQuote = value === '' ||
        /^\s|\s$/.test(value) ||
        LEADING_INDICATOR_CHARS.includes(value.charAt(0)) ||
        value.includes(':') ||
        value.includes('#') ||
        NON_PRINTABLE.test(value) ||
        YAML_RESERVED_WORD.test(value) ||
        NUMBER_LIKE.test(value) ||
        (context === 'flow' && [...value].some((ch) => FLOW_QUOTE_CHARS.includes(ch)));
    return needsQuote ? doubleQuoted(value) : value;
}
function doubleQuoted(value) {
    let out = '"';
    for (const ch of value) {
        const code = ch.codePointAt(0) ?? 0;
        if (ch === '"')
            out += '\\"';
        else if (ch === '\\')
            out += '\\\\';
        else if (ch === '\n')
            out += '\\n';
        else if (ch === '\t')
            out += '\\t';
        else if (ch === '\r')
            out += '\\r';
        else if (NON_PRINTABLE.test(ch))
            out += `\\u${code.toString(16).padStart(4, '0')}`;
        else
            out += ch;
    }
    return `${out}"`;
}
/** 掲示板の板の一覧を、フロー形式の並び([{ id: ..., name: ... }, ...])にする */
function flowBoards(boards) {
    const items = boards.map((board) => `{ id: ${yamlScalar(board.id, 'flow')}, name: ${yamlScalar(board.name, 'flow')} }`);
    return `[${items.join(', ')}]`;
}
/** パネル 1 つを、決まったキー順のフロー形式({ type: ..., label: ... })にする */
function flowPanel(panel) {
    const fields = panel;
    const parts = [];
    for (const key of PANEL_KEY_ORDER) {
        const value = fields[key];
        if (value === undefined)
            continue;
        const text = typeof value === 'string'
            ? yamlScalar(value, 'flow')
            : Array.isArray(value)
                ? flowBoards(value)
                : String(value);
        parts.push(`${key}: ${text}`);
    }
    return `{ ${parts.join(', ')} }`;
}
/** パネル定義を YAML の文字列にする(末尾は改行 1 つ) */
export function serializeMasumel(doc) {
    const lines = [
        `format: ${yamlScalar(doc.format)}`,
        `app: ${yamlScalar(doc.app)}`,
        `base: ${yamlScalar(doc.base)}`,
        `locale: ${yamlScalar(doc.locale)}`,
    ];
    const meta = doc.meta;
    if (meta && (meta.title !== undefined || meta.author !== undefined)) {
        lines.push('meta:');
        if (meta.title !== undefined)
            lines.push(`  title: ${yamlScalar(meta.title)}`);
        if (meta.author !== undefined)
            lines.push(`  author: ${yamlScalar(meta.author)}`);
    }
    if (doc.screens.length === 0) {
        lines.push('screens: []');
    }
    else {
        lines.push('screens:');
        for (const screen of doc.screens) {
            lines.push(`  - id: ${yamlScalar(screen.id)}`);
            lines.push(`    title: ${yamlScalar(screen.title)}`);
            if (screen.kind !== undefined)
                lines.push(`    kind: ${yamlScalar(screen.kind)}`);
            if (screen.panels.length === 0) {
                lines.push('    panels: []');
                continue;
            }
            lines.push('    panels:');
            for (const panel of screen.panels)
                lines.push(`      - ${flowPanel(panel)}`);
        }
    }
    return `${lines.join('\n')}\n`;
}
