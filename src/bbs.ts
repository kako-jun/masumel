// 掲示板(BBS)を読む部品(仕様 6.4)。esuna と libra が同じものを使う。
// 板は Nostalgic BBS(https://api.nostalgic.llll-ll.com/bbs)にあり、公開 ID で読む(action=get)。
// 読むだけで、書く・消すは扱わない(書くのは後の段で足す)。
// 通信の失敗(つながらない・時間切れ・板がまだ無い・形が違う)は、どれも例外にせず結果の値で返す。
// アプリの本体(libra の緊急や伝達、esuna の読み上げ)を、掲示板の失敗で止めないため。

/** Nostalgic BBS の API の場所 */
export const NOSTALGIC_BBS_API = 'https://api.nostalgic.llll-ll.com/bbs'
/** 投稿の本文の上限(Nostalgic BBS の決まり) */
export const BBS_MESSAGE_MAX = 420
/** 投稿者の名前の上限(Nostalgic BBS の決まり) */
export const BBS_AUTHOR_MAX = 20
/** 読むのを待つ時間の既定(ミリ秒)。過ぎたら止めて、時間切れとして返す */
export const BBS_TIMEOUT_MS = 8000

/** 標準ツリーに書く板 1 つ(仕様 6.4)。key は板を作るときに Nostalgic BBS に渡す URL で、id はその公開 ID */
export interface StandardBbsBoard {
  key: string
  id: string
  /** 言語ごとの板の名前(標準ツリーの言語) */
  names: Readonly<Record<string, string>>
}

/**
 * 両アプリの標準ツリーに書く板。今は「雑談」1 枚。板は両アプリで共通で、全員が同じ板を読む(設計 §4.5)。
 * id は key から bbsBoardId で求めた値(テストで確かめる)。板は持ち主が持ち主のトークンで作る(仕様 6.4)
 */
export const STANDARD_BBS_BOARDS: readonly StandardBbsBoard[] = [
  {
    key: 'https://github.com/kako-jun/masumel/bbs/zatsudan',
    id: 'github-9731ab06',
    names: { ja: '雑談', en: 'Chat' },
  },
]

/**
 * 板の URL(key)から、Nostalgic BBS が付ける公開 ID を求める。サーバーと同じ求め方で、
 * 「ホスト名(先頭の www. を除く)の最初の部分」と「URL の sha256 の 16 進の先頭 8 字」を - でつなぐ
 */
export async function bbsBoardId(url: string): Promise<string> {
  const host = new URL(url).hostname.replace(/^www\./, '').split('.')[0]
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(url))
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return `${host}-${hex.slice(0, 8)}`
}

/** 板の新しい投稿を limit 件読む URL */
export function bbsReadUrl(
  boardId: string,
  limit: number,
  api: string = NOSTALGIC_BBS_API,
): string {
  const params = new URLSearchParams({ action: 'get', id: boardId, limit: String(limit) })
  return `${api}?${params.toString()}`
}

/** 投稿 1 つ */
export interface BbsPost {
  id: string
  /** 投稿者の名前(空のこともある) */
  author: string
  /** 本文 */
  message: string
  /** 投稿した時刻。読めなければ null */
  time: Date | null
}

/** 板を読んだ結果 */
export type BbsReadResult =
  /** 読めた。posts は新しい順。total は板にある投稿の数 */
  | { status: 'ok'; posts: BbsPost[]; total: number }
  /** 板がまだ無い(作られていない・消された) */
  | { status: 'missing' }
  /**
   * 読めなかった。offline はつながらない、timeout は時間切れ、http はサーバーがエラーを返した、
   * format は返事の形が違う、aborted は呼んだ側が止めた
   */
  | { status: 'failed'; reason: 'offline' | 'timeout' | 'http' | 'format' | 'aborted' }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** サーバーの時刻(例 2026-12-23 10:00:00Z)を Date にする。読めなければ null */
function parseTime(value: unknown): Date | null {
  if (typeof value !== 'string' || value === '') return null
  const time = new Date(value.replace(' ', 'T'))
  return Number.isNaN(time.getTime()) ? null : time
}

/**
 * action=get の返事(JSON を読んだ値)から投稿を取り出す。形が違えば null。
 * 本文の無い投稿は飛ばす。新しい順(サーバーの順)のまま返す
 */
export function parseBbsResponse(json: unknown): { posts: BbsPost[]; total: number } | null {
  if (!isRecord(json) || json.success !== true || !isRecord(json.data)) return null
  const messages = json.data.messages
  if (!Array.isArray(messages)) return null
  const posts: BbsPost[] = []
  for (const item of messages) {
    if (!isRecord(item) || typeof item.message !== 'string' || item.message.trim() === '') continue
    posts.push({
      id: typeof item.id === 'string' ? item.id : String(posts.length),
      author: typeof item.author === 'string' ? item.author : '',
      message: item.message,
      time: parseTime(item.timestamp),
    })
  }
  const total = json.data.totalMessages
  return {
    posts,
    total: typeof total === 'number' && Number.isFinite(total) ? total : posts.length,
  }
}

export interface BbsReadOptions {
  /** 読む投稿の数(新しい順)。既定 20 */
  limit?: number
  /** 待つ時間(ミリ秒)。既定 BBS_TIMEOUT_MS */
  timeoutMs?: number
  /** 呼んだ側が止めるための信号(画面を離れたときなど) */
  signal?: AbortSignal
  /** fetch の差し替え(テスト用)。既定は globalThis.fetch */
  fetch?: typeof fetch
  /** API の場所の差し替え。既定は NOSTALGIC_BBS_API */
  api?: string
}

/**
 * 板の新しい投稿を読む。例外は投げず、結果の値で返す(BbsReadResult)。
 * 時間切れ(timeoutMs)か呼んだ側の信号で、通信を止める
 */
export async function readBbs(
  boardId: string,
  options: BbsReadOptions = {},
): Promise<BbsReadResult> {
  const doFetch = options.fetch ?? globalThis.fetch
  if (typeof doFetch !== 'function') return { status: 'failed', reason: 'offline' }
  if (options.signal?.aborted) return { status: 'failed', reason: 'aborted' }
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, options.timeoutMs ?? BBS_TIMEOUT_MS)
  const onAbort = () => controller.abort()
  options.signal?.addEventListener('abort', onAbort)
  const stopped = (): BbsReadResult => ({
    status: 'failed',
    reason: timedOut ? 'timeout' : 'aborted',
  })
  try {
    let response: Response
    try {
      // ヘッダは足さない(足すと、ブラウザが先に問い合わせ(CORS の preflight)を送るため)
      response = await doFetch(bbsReadUrl(boardId, options.limit ?? 20, options.api), {
        signal: controller.signal,
      })
    } catch {
      return controller.signal.aborted ? stopped() : { status: 'failed', reason: 'offline' }
    }
    if (response.status === 404) return { status: 'missing' }
    if (!response.ok) return { status: 'failed', reason: 'http' }
    let json: unknown
    try {
      json = await response.json()
    } catch {
      return controller.signal.aborted ? stopped() : { status: 'failed', reason: 'format' }
    }
    const parsed = parseBbsResponse(json)
    return parsed ? { status: 'ok', ...parsed } : { status: 'failed', reason: 'format' }
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', onAbort)
  }
}

/** 読み上げの整形に使う言葉(言語ごと) */
const SPEAK_WORDS: Record<string, { reply: (n: string) => string; link: string; picture: string }> =
  {
    ja: { reply: (n) => `${n} へ。`, link: 'リンク', picture: '文字の絵' },
    en: { reply: (n) => `To ${n}. `, link: 'link', picture: 'a text picture' },
  }

/** 文字と数字の割合がこれより低い行は、文字で描いた絵(AA)とみなして読まない */
const PICTURE_RATIO = 0.3

/** 文字で描いた絵(AA)の行か。空白を除いて 3 字以上あり、文字と数字が 3 割に満たない行 */
function isPictureLine(line: string): boolean {
  const chars = Array.from(line.replace(/\s/g, ''))
  if (chars.length < 3) return false
  const letters = chars.filter((c) => /[\p{L}\p{N}]/u.test(c)).length
  return letters / chars.length < PICTURE_RATIO
}

/**
 * 投稿の本文を、読み上げやすい文にする(設計 §4.5)。投稿者の名前と時刻は入れない(本文だけ)。
 * - 「>>1」(全角の「＞＞１」も)を「1 へ。」にする(英語は To 1.)
 * - URL を「リンク」にする
 * - 文字で描いた絵(AA)の行は読まない。全部が絵なら「文字の絵」とだけ言う
 * - 同じ字が 4 つ以上続くところ(ｗｗｗｗ・！！！！ など)は 3 つにする
 * - 改行は文の区切りにする
 */
export function speakableBbsText(message: string, locale: string): string {
  const words = SPEAK_WORDS[locale] ?? SPEAK_WORDS.en
  const toHalf = (s: string) =>
    s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
  const lines = message
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
  const kept = lines.filter((line) => !isPictureLine(line))
  if (kept.length === 0) return lines.length > 0 ? words.picture : ''
  const sentences = kept.map((line) =>
    line
      .replace(/https?:\/\/[^\s]+/g, words.link)
      .replace(/(?:>|＞|&gt;){2,3}\s*([0-9０-９]+)\s*/g, (_, n: string) => words.reply(toHalf(n)))
      .replace(/(.)\1{3,}/gu, '$1$1$1')
      .trim(),
  )
  const end = locale === 'ja' ? /[。、！？!?…」』)）]$/ : /[.!?…:;,)]$/
  const joint = locale === 'ja' ? '。' : '. '
  return sentences
    .filter((s) => s !== '')
    .map((s, i, all) => (i < all.length - 1 && !end.test(s) ? `${s}${joint}` : s))
    .join(locale === 'ja' ? '' : ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}
