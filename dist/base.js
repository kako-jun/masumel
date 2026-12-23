// 標準ツリーの名前と版(base。仕様 4 章・12.2)を比べる関数。
/** 標準ツリーの名前と版(例 libra-standard/3)を、名前と版の番号に分ける。形が違えば null */
export function parseStandardBase(base) {
    const match = /^([a-z]+-standard)\/([1-9][0-9]*)$/.exec(base);
    return match ? { name: match[1], version: Number(match[2]) } : null;
}
export function baseRelation(base, standardBase) {
    const a = parseStandardBase(base);
    const b = parseStandardBase(standardBase);
    if (a === null || b === null || a.name !== b.name)
        return 'other';
    if (a.version === b.version)
        return 'same';
    return a.version < b.version ? 'older' : 'newer';
}
