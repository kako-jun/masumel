// 標準ツリーの名前と版(base。仕様 4 章・12.2)を比べる関数。

/** 標準ツリーの名前と版(例 libra-standard/3)を、名前と版の番号に分ける。形が違えば null */
export function parseStandardBase(base: string): { name: string; version: number } | null {
  const match = /^([a-z]+-standard)\/([1-9][0-9]*)$/.exec(base)
  return match ? { name: match[1], version: Number(match[2]) } : null
}

/**
 * パネル定義の base と、アプリの標準ツリーの base の関係(仕様 11.2・12.2)。
 * - same: 同じ名前・同じ版
 * - older: 同じ名前で、パネル定義の版が古い(取り込んだあと「標準に増えたパネル」を出せる)
 * - newer: 同じ名前で、パネル定義の版が新しい(新しい版のアプリで作ったファイル)
 * - other: 名前が違う、または読めない
 */
export type BaseRelation = 'same' | 'older' | 'newer' | 'other'

export function baseRelation(base: string, standardBase: string): BaseRelation {
  const a = parseStandardBase(base)
  const b = parseStandardBase(standardBase)
  if (a === null || b === null || a.name !== b.name) return 'other'
  if (a.version === b.version) return 'same'
  return a.version < b.version ? 'older' : 'newer'
}
