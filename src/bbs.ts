// 掲示板(BBS)を読む部品と書く部品(仕様 6.4・6.5)。esuna と libra が同じものを使う。
// 板は Nostalgic BBS(https://api.nostalgic.llll-ll.com/bbs)にあり、公開 ID で読み(action=get)、書く(action=post)。
// 消す・直すは扱わない。
// 通信の失敗(つながらない・時間切れ・板がまだ無い・形が違う・連投の制限)は、どれも例外にせず結果の値で返す。
// アプリの本体(libra の緊急や伝達、esuna の読み上げ)を、掲示板の失敗で止めないため。

/** Nostalgic BBS の API の場所 */
export const NOSTALGIC_BBS_API = 'https://api.nostalgic.llll-ll.com/bbs'
/** 投稿の本文の上限(Nostalgic BBS の決まり) */
export const BBS_MESSAGE_MAX = 420
/** 投稿者の名前の上限(Nostalgic BBS の決まり) */
export const BBS_AUTHOR_MAX = 20
/** 読む・書くのを待つ時間の既定(ミリ秒)。過ぎたら止めて、時間切れとして返す */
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
  /** 板がまだ無い(作られていない・消された)。サーバーが 404 と error 'BBS not found' を返したとき */
  | { status: 'missing' }
  /**
   * 読めなかった。offline はつながらない、timeout は時間切れ、http はサーバーがエラーを返した
   * (板が無いと言っていない 404 も含む)、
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

/** 字(コードポイント)で数えて max 字までに切る。サロゲートペアの途中では切らない */
function clip(text: string, max: number): string {
  const chars = Array.from(text)
  return chars.length > max ? chars.slice(0, max).join('') : text
}

/**
 * action=get の返事(JSON を読んだ値)から投稿を取り出す。形が違えば null。
 * 本文の無い投稿は飛ばす。新しい順(サーバーの順)のまま返す。
 * 本文は BBS_MESSAGE_MAX 字、投稿者の名前は BBS_AUTHOR_MAX 字までに切る(サーバーの決まりを超えた値が来ても、画面と読み上げを長くしないため)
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
      author: typeof item.author === 'string' ? clip(item.author, BBS_AUTHOR_MAX) : '',
      message: clip(item.message, BBS_MESSAGE_MAX),
      time: parseTime(item.timestamp),
    })
  }
  const total = json.data.totalMessages
  return {
    posts,
    total: typeof total === 'number' && Number.isFinite(total) ? total : posts.length,
  }
}

/** 404 の返事の本文が、板が無いことを言っているか(error が 'BBS not found') */
function isBoardMissing(body: unknown): boolean {
  return (
    isRecord(body) &&
    typeof body.error === 'string' &&
    body.error.trim().toLowerCase() === 'bbs not found'
  )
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
  // 止めたら(時間切れ・呼んだ側)、fetch や本文の読み込みが信号を見ない作りでも、待つのをやめる
  // (読んでいる途中のまま止まらないため。postBbs と同じ)
  const aborted = new Promise<never>((_resolve, reject) => {
    controller.signal.addEventListener('abort', () => reject(new Error('aborted')))
  })
  aborted.catch(() => {})
  try {
    let response: Response
    try {
      // ヘッダは足さない(足すと、ブラウザが先に問い合わせ(CORS の preflight)を送るため)
      response = await Promise.race([
        doFetch(bbsReadUrl(boardId, options.limit ?? 20, options.api), {
          signal: controller.signal,
        }),
        aborted,
      ])
    } catch {
      return controller.signal.aborted ? stopped() : { status: 'failed', reason: 'offline' }
    }
    if (response.status === 404) {
      // 板が無いときだけ、サーバーは error 'BBS not found' を付けて 404 を返す。
      // それ以外の 404(API の場所の違いや、途中の機器の返事など)は、板が無いとは言えないのでエラーにする
      let body: unknown
      try {
        body = await Promise.race([response.json(), aborted])
      } catch {
        if (controller.signal.aborted) return stopped()
        return { status: 'failed', reason: 'http' }
      }
      return isBoardMissing(body) ? { status: 'missing' } : { status: 'failed', reason: 'http' }
    }
    if (!response.ok) return { status: 'failed', reason: 'http' }
    let json: unknown
    try {
      json = await Promise.race([response.json(), aborted])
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
const SPEAK_WORDS: Record<
  string,
  {
    reply: (n: string) => string
    replyRange: (from: string, to: string) => string
    link: string
    picture: string
  }
> = {
  ja: {
    reply: (n) => `${n} へ。`,
    replyRange: (from, to) => `${from}から${to} へ。`,
    link: 'リンク',
    picture: '文字の絵',
  },
  en: {
    reply: (n) => `To ${n}. `,
    replyRange: (from, to) => `To ${from} to ${to}. `,
    link: 'link',
    picture: 'a text picture',
  },
}

/** 文字と数字の割合がこれより低い行は、文字で描いた絵(AA)とみなして読まない */
const PICTURE_RATIO = 0.3

/** 文の終わりや間に使う記号(「！！！！」「…………」のように、これだけでできた行は絵とみなさない) */
const SENTENCE_MARKS = /^[!?！？。．.、，,…‥・ー～〜~]+$/u

/**
 * 文字で描いた絵(AA)の行か。空白を除いて 3 字以上あり、文字と数字が 3 割に満たない行。
 * ただし、文の記号(！・？・…・ー など)だけでできた行は、気持ちを表す文の一部なので絵とみなさない
 */
function isPictureLine(line: string): boolean {
  const chars = Array.from(line.replace(/\s/g, ''))
  if (chars.length < 3) return false
  if (SENTENCE_MARKS.test(chars.join(''))) return false
  const letters = chars.filter((c) => /[\p{L}\p{N}]/u.test(c)).length
  return letters / chars.length < PICTURE_RATIO
}

/** URL の最後に来てよい字。これ以外の記号(「.」「,」「)」「!」「?」など)は、URL の後ろの文の記号とみなす */
const URL_LAST_CHAR = /[A-Za-z0-9/=\-_~#%&+*]/

/**
 * URL を言葉(「リンク」)に置き換える。URL は ASCII の字が続くところまでとし、
 * 最後に来た文の記号(「.」「,」「)」「!」「?」「:」「;」「'」「"」「]」「>」など)は URL に入れずに残す。
 * 「)」は、URL の中に対になる「(」があるときだけ URL に入れる(「https://ja.wikipedia.org/wiki/A_(B)」など)
 */
function replaceUrls(line: string, word: string): string {
  return line.replace(/https?:\/\/[!-~]+/g, (found) => {
    let end = found.length
    while (end > 0) {
      const last = found[end - 1]
      if (last === ')') {
        const url = found.slice(0, end)
        const opens = url.split('(').length - 1
        const closes = url.split(')').length - 1
        if (opens >= closes) break
      } else if (URL_LAST_CHAR.test(last)) {
        break
      }
      end -= 1
    }
    return word + found.slice(end)
  })
}

/**
 * 投稿の本文を、読み上げやすい文にする(設計 §4.5)。投稿者の名前と時刻は入れない(本文だけ)。
 * - 「>>1」(全角の「＞＞１」も)を「1 へ。」に、「>>1-3」を「1から3 へ。」にする(英語は To 1. ・ To 1 to 3.)
 * - URL を「リンク」にする。URL は ASCII の字が続くところまでとし、すぐ後ろに続く日本語は残す。
 *   URL の最後の文の記号(「.」「,」「)」など)は URL に入れずに残す。「)」は URL の中に「(」があるときだけ URL に入れる
 * - 文字で描いた絵(AA)の行は読まない。全部が絵なら「文字の絵」とだけ言う。文の記号だけの行(！！！！ など)は絵としない
 * - 数字と空白でない同じ字が 4 つ以上続くところ(ｗｗｗｗ・！！！！ など)は 3 つにする。
 *   数字は変えない(「10000円」や電話番号を変えないため)
 * - 改行は文の区切りにする(英語でも、行が「。！？」で終わっていれば区切りを足さない)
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
    replaceUrls(line, words.link)
      .replace(
        /(?:>|＞|&gt;){2,3}\s*([0-9０-９]+)(?:\s*[-－‐−~～〜]\s*([0-9０-９]+))?\s*/g,
        (_, from: string, to: string | undefined) =>
          to === undefined ? words.reply(toHalf(from)) : words.replyRange(toHalf(from), toHalf(to)),
      )
      .replace(/([^\p{N}\s])\1{3,}/gu, '$1$1$1')
      .trim(),
  )
  const end = locale === 'ja' ? /[。、！？!?…」』)）]$/ : /[.!?…:;,)。！？]$/
  const joint = locale === 'ja' ? '。' : '. '
  return sentences
    .filter((s) => s !== '')
    .map((s, i, all) => (i < all.length - 1 && !end.test(s) ? `${s}${joint}` : s))
    .join(locale === 'ja' ? '' : ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

// ---- 書く(仕様 6.5) ----

/**
 * 本文の長さ。Nostalgic BBS と同じ数え方(JavaScript の文字列の長さ。UTF-16 の単位で、絵文字などは 2 つに数える)。
 * 送る前の長さの確かめに使う(サーバーと数え方が違うと、送ってから断られるため)
 */
export function bbsMessageLength(message: string): number {
  return message.length
}

/**
 * 送る本文に整える。改行は \n にそろえ、前後の空白と改行を除く。
 * 中の改行と空白はそのまま(読む側の speakableBbsText が、改行を文の区切りにする)
 */
export function normalizeBbsMessage(message: string): string {
  return message.replace(/\r\n?/g, '\n').trim()
}

/** 本文を送る前に確かめる。空なら 'empty'、BBS_MESSAGE_MAX を超えたら 'tooLong'、書けるなら null */
export function bbsMessageProblem(message: string): 'empty' | 'tooLong' | null {
  const text = normalizeBbsMessage(message)
  if (text === '') return 'empty'
  if (bbsMessageLength(text) > BBS_MESSAGE_MAX) return 'tooLong'
  return null
}

/**
 * 投稿者の名前を、サーバーと同じ切り方で BBS_AUTHOR_MAX までに切る(前後の空白を除き、UTF-16 の単位で切る)。
 * 切った最後がサロゲートペアの前半だけになったら、その 1 つを除く(壊れた字を送らないため)
 */
function clipAuthor(author: string): string {
  const cut = author.trim().slice(0, BBS_AUTHOR_MAX)
  const last = cut.charCodeAt(cut.length - 1)
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut
}

/**
 * 板に書く URL(action=post)。GET で送る。Nostalgic BBS は書くのも GET で受け、GET はどのページからも受ける
 * (POST はサーバーの決めた場所のページからしか受けない)。投稿者の名前は、渡したときだけ付ける
 * (付けなければ、サーバーの既定の名前 Anonymous になる)
 */
export function bbsPostUrl(
  boardId: string,
  message: string,
  author?: string,
  api: string = NOSTALGIC_BBS_API,
): string {
  const params = new URLSearchParams({ action: 'post', id: boardId, message })
  if (author !== undefined && author.trim() !== '') params.set('author', clipAuthor(author))
  return `${api}?${params.toString()}`
}

/** 書いた結果 */
export type BbsPostResult =
  /** 書けた */
  | { status: 'ok' }
  /**
   * 書けなかった。
   * - empty: 本文が空(送っていない)
   * - tooLong: 本文が BBS_MESSAGE_MAX を超える(送っていない)
   * - missing: 板がまだ無い(サーバーが 404 と error 'BBS not found' を返した)
   * - rateLimited: 続けて書きすぎた(サーバーが 429 を返した。同じ人は 10 秒に 1 回)。waitSeconds は
   *   サーバーが言った待つ秒数(言わないか、本文が時間内に読めなければ null)
   * - rejected: サーバーが本文を断った(400)
   * - offline: つながらない
   * - timeout: 時間切れ。サーバーに届いたかどうかは分からない(届いて書けていることもある)
   * - http: サーバーがそのほかのエラーを返した(板が無いと言っていない 404 も含む)
   * - format: 返事の形が違う
   * - aborted: 呼んだ側が止めた
   */
  | {
      status: 'failed'
      reason:
        | 'empty'
        | 'tooLong'
        | 'missing'
        | 'rateLimited'
        | 'rejected'
        | 'offline'
        | 'timeout'
        | 'http'
        | 'format'
        | 'aborted'
      /** rateLimited のときだけ。サーバーが言った待つ秒数(言わないか、本文が読めなければ null) */
      waitSeconds?: number | null
    }

export interface BbsPostOptions {
  /**
   * 投稿者の名前。既定は付けない(サーバーの既定の名前 Anonymous)。サーバーと同じく、前後の空白を除いて
   * UTF-16 の単位で BBS_AUTHOR_MAX までに切る(サロゲートペアの前半だけが残れば除く)
   */
  author?: string
  /** 待つ時間(ミリ秒)。既定 BBS_TIMEOUT_MS */
  timeoutMs?: number
  /** 呼んだ側が止めるための信号 */
  signal?: AbortSignal
  /** fetch の差し替え(テスト用)。既定は globalThis.fetch */
  fetch?: typeof fetch
  /** API の場所の差し替え。既定は NOSTALGIC_BBS_API */
  api?: string
}

/** 429 の返事の error(例 'Please wait 7 seconds before posting again')から、待つ秒数を読む。読めなければ null */
function waitSecondsOf(body: unknown): number | null {
  if (!isRecord(body) || typeof body.error !== 'string') return null
  const found = /wait\s+(\d+)\s+second/i.exec(body.error)
  if (!found) return null
  const seconds = Number(found[1])
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null
}

/**
 * 板に書く。例外は投げず、結果の値で返す(BbsPostResult)。本文は normalizeBbsMessage で整えてから送り、
 * 空か長すぎれば送らない。時間切れ(timeoutMs)か呼んだ側の信号で、通信を止める。
 * 1 回呼ぶと 1 回だけ送る(自分で送り直さない。時間切れのとき、届いていれば 2 回書くことになるため)
 */
export async function postBbs(
  boardId: string,
  message: string,
  options: BbsPostOptions = {},
): Promise<BbsPostResult> {
  const problem = bbsMessageProblem(message)
  if (problem) return { status: 'failed', reason: problem }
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
  const stopped = (): BbsPostResult => ({
    status: 'failed',
    reason: timedOut ? 'timeout' : 'aborted',
  })
  // 止めたら(時間切れ・呼んだ側)、fetch や本文の読み込みが信号を見ない作りでも、待つのをやめる
  // (書いている途中のまま止まらないため)
  const aborted = new Promise<never>((_resolve, reject) => {
    controller.signal.addEventListener('abort', () => reject(new Error('aborted')))
  })
  aborted.catch(() => {})
  /** 返事の本文を JSON として読む。読めないか止めたら undefined */
  const readJson = async (response: Response): Promise<unknown> => {
    try {
      return await Promise.race([response.json(), aborted])
    } catch {
      return undefined
    }
  }
  try {
    let response: Response
    try {
      // ヘッダは足さない(足すと、ブラウザが先に問い合わせ(CORS の preflight)を送るため)。
      // 書いた結果を、ブラウザや途中の機器にためさせない(no-store)
      response = await Promise.race([
        doFetch(bbsPostUrl(boardId, normalizeBbsMessage(message), options.author, options.api), {
          signal: controller.signal,
          cache: 'no-store',
        }),
        aborted,
      ])
    } catch {
      return controller.signal.aborted ? stopped() : { status: 'failed', reason: 'offline' }
    }
    // 状態の番号だけで決まるもの(400・そのほかのエラー)は、本文を待たずに決める。
    // 本文を待つのは、404(板が無いのかを本文で見分ける)・429(待つ秒数を読む)・成功(success を確かめる)だけ。
    // 429 の本文が時間内に読めなくても、連投の制限には違いないので、秒数を null にして返す
    if (response.status === 400) return { status: 'failed', reason: 'rejected' }
    if (response.status === 429) {
      return {
        status: 'failed',
        reason: 'rateLimited',
        waitSeconds: waitSecondsOf(await readJson(response)),
      }
    }
    if (response.status !== 404 && !response.ok) return { status: 'failed', reason: 'http' }
    const body = await readJson(response)
    if (controller.signal.aborted) return stopped()
    if (response.status === 404) {
      return isBoardMissing(body)
        ? { status: 'failed', reason: 'missing' }
        : { status: 'failed', reason: 'http' }
    }
    return isRecord(body) && body.success === true
      ? { status: 'ok' }
      : { status: 'failed', reason: 'format' }
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', onAbort)
  }
}
