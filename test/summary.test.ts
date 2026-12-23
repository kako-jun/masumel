// 取り込む前の確認の関数(src/summary.ts・src/base.ts。仕様 11.2)。
import { describe, expect, it } from 'vitest'
import {
  baseRelation,
  compareMasumel,
  parseStandardBase,
  summarizeMasumel,
  type MasumelDoc,
} from '../src/index.js'

/** libra の小さな木: ホーム → 返事(続けて・その他 → 返事のその他) と 要望(空) */
function libra(): MasumelDoc {
  return {
    format: 'masumel/1',
    app: 'libra',
    base: 'libra-standard/2',
    locale: 'ja',
    meta: { title: '病室用', author: '家族' },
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
          { type: 'screen', to: 'replyMore', label: 'その他' },
        ],
      },
      {
        id: 'replyMore',
        title: 'その他',
        panels: [{ type: 'phrase', id: 'thanks', label: 'ありがとう', text: 'ありがとう。' }],
      },
      { id: 'requests', title: '要望', panels: [] },
    ],
  }
}

/** esuna の小さな木: メインメニュー → 設定 */
function esuna(): MasumelDoc {
  return {
    format: 'masumel/1',
    app: 'esuna',
    base: 'esuna-standard/3',
    locale: 'ja',
    screens: [
      {
        id: 'main',
        title: 'メインメニュー',
        kind: 'MAIN',
        panels: [
          { pos: 1, type: 'screen', to: 'settings', label: '設定' },
          { pos: 2, type: 'builtin', name: 'novel-list', label: '青空文庫' },
          { pos: 3, type: 'empty' },
        ],
      },
      {
        id: 'settings',
        title: '設定',
        kind: 'M',
        panels: [
          { pos: 2, type: 'builtin', name: 'caregiver-menu', label: '介助者メニュー' },
          { pos: 3, type: 'empty' },
        ],
      },
    ],
  }
}

describe('parseStandardBase・baseRelation', () => {
  it('名前と版の番号に分ける。形が違えば null', () => {
    expect(parseStandardBase('libra-standard/12')).toEqual({ name: 'libra-standard', version: 12 })
    expect(parseStandardBase('libra-standard/0')).toBeNull()
    expect(parseStandardBase('libra/1')).toBeNull()
  })

  it('同じ名前なら版で same・older・newer、名前が違うか読めなければ other', () => {
    expect(baseRelation('libra-standard/4', 'libra-standard/4')).toBe('same')
    expect(baseRelation('libra-standard/2', 'libra-standard/4')).toBe('older')
    expect(baseRelation('libra-standard/10', 'libra-standard/4')).toBe('newer')
    expect(baseRelation('esuna-standard/1', 'libra-standard/4')).toBe('other')
    expect(baseRelation('libra-standard/x', 'libra-standard/4')).toBe('other')
  })
})

describe('summarizeMasumel', () => {
  it('たどれる画面の数と、空きマスでないパネルの数、meta を返す', () => {
    expect(summarizeMasumel(libra())).toEqual({
      app: 'libra',
      base: 'libra-standard/2',
      locale: 'ja',
      title: '病室用',
      author: '家族',
      screens: 4,
      panels: 5,
      unusedScreens: 0,
    })
  })

  it('esuna の空きマスは数えない。meta が無ければ title・author を持たない', () => {
    const summary = summarizeMasumel(esuna())
    expect(summary).toEqual({
      app: 'esuna',
      base: 'esuna-standard/3',
      locale: 'ja',
      screens: 2,
      panels: 3,
      unusedScreens: 0,
    })
    expect('title' in summary).toBe(false)
  })

  it('たどれない画面は、画面とパネルの数に入れず、unusedScreens に数える', () => {
    const doc = libra()
    doc.screens.push({
      id: 'lonely',
      title: 'ひとり',
      panels: [{ type: 'phrase', id: 'a', label: 'a', text: 'a' }],
    })
    expect(summarizeMasumel(doc)).toMatchObject({ screens: 4, panels: 5, unusedScreens: 1 })
  })
})

describe('compareMasumel', () => {
  it('同じ中身なら same。base と meta は比べない', () => {
    const incoming = { ...libra(), base: 'libra-standard/4', meta: { title: '別の名前' } }
    expect(compareMasumel(libra(), incoming)).toEqual({
      added: [],
      removed: [],
      changed: [],
      same: true,
    })
  })

  it('増える画面・なくなる画面・中身が変わる画面を、画面の一覧の順で返す', () => {
    const current = libra()
    const incoming = libra()
    // 返事の「その他」を消して(返事のその他がなくなる)、要望に定型文を足し、ホームに新しい画面を足す
    incoming.screens[1].panels.splice(1, 1)
    incoming.screens.splice(2, 1)
    incoming.screens[2].panels.push({
      type: 'phrase',
      id: 'water',
      label: '水',
      text: '水がほしい。',
    })
    incoming.screens[0].panels.push({ type: 'screen', to: 'mine', label: '私の言葉' })
    incoming.screens.push({ id: 'mine', title: '私の言葉', panels: [] })
    expect(compareMasumel(current, incoming)).toEqual({
      added: [{ id: 'mine', title: '私の言葉' }],
      removed: [{ id: 'replyMore', title: 'その他' }],
      changed: [
        { id: 'home', title: 'ホーム' },
        { id: 'reply', title: '返事' },
        { id: 'requests', title: '要望' },
      ],
      same: false,
    })
  })

  it('題名だけが変わっても、変わる画面に入れる(取り込むファイルの題名で返す)', () => {
    const incoming = libra()
    incoming.screens[3].title = 'お願い'
    expect(compareMasumel(libra(), incoming).changed).toEqual([{ id: 'requests', title: 'お願い' }])
  })

  it('esuna はマスの番号の順で比べる(ファイルでの並びが違っても同じ)', () => {
    const incoming = esuna()
    incoming.screens[0].panels.reverse()
    expect(compareMasumel(esuna(), incoming).same).toBe(true)
    incoming.screens[0].panels[0] = { pos: 3, type: 'builtin', name: 'radio', label: 'ラジオ' }
    expect(compareMasumel(esuna(), incoming).changed).toEqual([
      { id: 'main', title: 'メインメニュー' },
    ])
  })

  it('たどれない画面は比べない', () => {
    const incoming = libra()
    incoming.screens.push({ id: 'lonely', title: 'ひとり', panels: [] })
    expect(compareMasumel(libra(), incoming).same).toBe(true)
  })
})
