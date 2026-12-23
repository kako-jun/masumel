// 文字盤の文字の並びと、濁点・半濁点・小さい字への変え方(仕様 6.6)。esuna と libra が同じものを使う。
// 文字盤は「行 → 文字」の 2 段で選ぶ。日本語は清音 46 字と長音「ー」、英語は A〜Z。
// 濁点・半濁点・小さい字は行に置かず、入れた最後の字を変える操作で書く(行と文字を増やさないため)。

/** 文字盤の行 1 つ。name は行の名前(画面に出し、読み上げる)、chars はその行の文字 */
export interface LetterRow {
  name: string
  chars: readonly string[]
}

/** 日本語の文字盤の行。清音 46 字と長音「ー」 */
export const KANA_LETTER_ROWS: readonly LetterRow[] = [
  { name: 'あ行', chars: ['あ', 'い', 'う', 'え', 'お'] },
  { name: 'か行', chars: ['か', 'き', 'く', 'け', 'こ'] },
  { name: 'さ行', chars: ['さ', 'し', 'す', 'せ', 'そ'] },
  { name: 'た行', chars: ['た', 'ち', 'つ', 'て', 'と'] },
  { name: 'な行', chars: ['な', 'に', 'ぬ', 'ね', 'の'] },
  { name: 'は行', chars: ['は', 'ひ', 'ふ', 'へ', 'ほ'] },
  { name: 'ま行', chars: ['ま', 'み', 'む', 'め', 'も'] },
  { name: 'や行', chars: ['や', 'ゆ', 'よ'] },
  { name: 'ら行', chars: ['ら', 'り', 'る', 'れ', 'ろ'] },
  { name: 'わ行', chars: ['わ', 'を', 'ん', 'ー'] },
]

/** 英語の文字盤の行。A〜Z を 5 字ずつ(最後の行は 6 字) */
export const LATIN_LETTER_ROWS: readonly LetterRow[] = [
  { name: 'A-E', chars: ['A', 'B', 'C', 'D', 'E'] },
  { name: 'F-J', chars: ['F', 'G', 'H', 'I', 'J'] },
  { name: 'K-O', chars: ['K', 'L', 'M', 'N', 'O'] },
  { name: 'P-T', chars: ['P', 'Q', 'R', 'S', 'T'] },
  { name: 'U-Z', chars: ['U', 'V', 'W', 'X', 'Y', 'Z'] },
]

/** 言語の文字盤の行。ja は KANA_LETTER_ROWS、それ以外は LATIN_LETTER_ROWS */
export function letterRowsFor(locale: string): readonly LetterRow[] {
  return locale === 'ja' ? KANA_LETTER_ROWS : LATIN_LETTER_ROWS
}

/**
 * 字を変える順。押すたびに次の字になり、最後の次は最初に戻る。
 * か→が→か、は→ば→ぱ→は、つ→っ→づ→つ、や→ゃ→や、あ→ぁ→あ。英語は大文字→小文字→大文字
 */
const VARIANT_CYCLES: readonly (readonly string[])[] = [
  ...['かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ'].map((s) =>
    Array.from(s),
  ),
  ...['ただ', 'ちぢ', 'つっづ', 'てで', 'とど'].map((s) => Array.from(s)),
  ...['はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ'].map((s) => Array.from(s)),
  ...['あぁ', 'いぃ', 'うぅ', 'えぇ', 'おぉ', 'やゃ', 'ゆゅ', 'よょ'].map((s) => Array.from(s)),
  ...LATIN_LETTER_ROWS.flatMap((row) => row.chars).map((c) => [c, c.toLowerCase()]),
]

/** 字 char の次の形(濁点・半濁点・小さい字・小文字)。変えられない字は null */
export function nextLetterVariant(char: string): string | null {
  for (const cycle of VARIANT_CYCLES) {
    const index = cycle.indexOf(char)
    if (index >= 0) return cycle[(index + 1) % cycle.length]
  }
  return null
}

/**
 * 文の最後の字を、次の形に変えた文。最後の字が変えられない字か、文が空なら null
 * (字はコードポイントで数える)
 */
export function applyLetterVariant(text: string): string | null {
  const chars = Array.from(text)
  const last = chars.pop()
  if (last === undefined) return null
  const next = nextLetterVariant(last)
  return next === null ? null : chars.join('') + next
}
