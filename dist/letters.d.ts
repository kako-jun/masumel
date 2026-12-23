/** 文字盤の行 1 つ。name は行の名前(画面に出し、読み上げる)、chars はその行の文字 */
export interface LetterRow {
    name: string;
    chars: readonly string[];
}
/** 日本語の文字盤の行。清音 46 字と長音「ー」 */
export declare const KANA_LETTER_ROWS: readonly LetterRow[];
/** 英語の文字盤の行。A〜Z を 5 字ずつ(最後の行は 6 字) */
export declare const LATIN_LETTER_ROWS: readonly LetterRow[];
/** 言語の文字盤の行。ja は KANA_LETTER_ROWS、それ以外は LATIN_LETTER_ROWS */
export declare function letterRowsFor(locale: string): readonly LetterRow[];
/** 字 char の次の形(濁点・半濁点・小さい字・小文字)。変えられない字は null */
export declare function nextLetterVariant(char: string): string | null;
/**
 * 文の最後の字を、次の形に変えた文。最後の字が変えられない字か、文が空なら null
 * (字はコードポイントで数える)
 */
export declare function applyLetterVariant(text: string): string | null;
