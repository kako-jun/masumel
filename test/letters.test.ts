// 文字盤の文字の並びと、濁点・半濁点・小さい字への変え方(src/letters.ts。仕様 6.6)
import { describe, expect, it } from 'vitest'
import {
  KANA_LETTER_ROWS,
  LATIN_LETTER_ROWS,
  applyLetterVariant,
  letterRowsFor,
  nextLetterVariant,
} from '../src/index.js'

describe('文字盤の行', () => {
  it('日本語は清音 46 字と長音で 10 行。英語は A〜Z で 5 行', () => {
    const kana = KANA_LETTER_ROWS.flatMap((row) => row.chars)
    expect(KANA_LETTER_ROWS).toHaveLength(10)
    expect(kana).toHaveLength(47)
    expect(new Set(kana).size).toBe(47)
    expect(kana.at(-1)).toBe('ー')
    expect(LATIN_LETTER_ROWS.flatMap((row) => row.chars).join('')).toBe(
      'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    )
    // どの行も 6 字まで(esuna の 2〜7 にも、libra の 1 画面の 6 マスにも収まる)
    for (const row of [...KANA_LETTER_ROWS, ...LATIN_LETTER_ROWS])
      expect(row.chars.length).toBeLessThanOrEqual(6)
  })

  it('ja は日本語、それ以外は英語の行', () => {
    expect(letterRowsFor('ja')).toBe(KANA_LETTER_ROWS)
    expect(letterRowsFor('en')).toBe(LATIN_LETTER_ROWS)
  })
})

describe('字の形を変える', () => {
  it('濁点・半濁点・小さい字の順に回り、最後の次は最初に戻る', () => {
    expect(nextLetterVariant('か')).toBe('が')
    expect(nextLetterVariant('が')).toBe('か')
    expect(nextLetterVariant('は')).toBe('ば')
    expect(nextLetterVariant('ば')).toBe('ぱ')
    expect(nextLetterVariant('ぱ')).toBe('は')
    expect(nextLetterVariant('つ')).toBe('っ')
    expect(nextLetterVariant('っ')).toBe('づ')
    expect(nextLetterVariant('づ')).toBe('つ')
    expect(nextLetterVariant('や')).toBe('ゃ')
    expect(nextLetterVariant('あ')).toBe('ぁ')
    expect(nextLetterVariant('A')).toBe('a')
    expect(nextLetterVariant('a')).toBe('A')
  })

  it('変えられない字は null', () => {
    for (const c of ['な', 'ん', 'ー', 'ら', '1', '、']) expect(nextLetterVariant(c)).toBeNull()
  })

  it('文の最後の字だけを変える。空や変えられない字なら null', () => {
    expect(applyLetterVariant('ありかと')).toBe('ありかど')
    expect(applyLetterVariant('ありがとう')).toBe('ありがとぅ')
    expect(applyLetterVariant('')).toBeNull()
    expect(applyLetterVariant('こんにちわん')).toBeNull()
  })

  it('どの清音の字も、変えられる字は回って元に戻る', () => {
    for (const c of KANA_LETTER_ROWS.flatMap((row) => row.chars)) {
      let x: string | null = c
      for (let i = 0; i < 4 && x !== null; i++) {
        x = nextLetterVariant(x)
        if (x === c) break
      }
      expect(x === null || x === c).toBe(true)
    }
  })
})
