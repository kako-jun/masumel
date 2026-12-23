// 掲示板(BBS)を読む部品(src/bbs.ts)と、bbs パネルの検査・編集・書き出し(仕様 6.4)。
// 本物のサーバーにはつながない(fetch を差し替える)。
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import {
  BBS_AUTHOR_MAX,
  BBS_BOARD_ID_PATTERN,
  BBS_MESSAGE_MAX,
  STANDARD_BBS_BOARDS,
  bbsBoardId,
  bbsReadUrl,
  checkMasumel,
  makePanel,
  panelKey,
  parseBbsResponse,
  readBbs,
  serializeMasumel,
  speakableBbsText,
  type MasumelApp,
  type MasumelCheckOptions,
  type MasumelDoc,
} from '../src/index.js'

const options = (app: MasumelApp): MasumelCheckOptions => ({
  app,
  locales: ['ja'],
  standardBases: [`${app}-standard/1`],
  isKnownIcon: () => true,
})

/** 掲示板のパネルを 1 つ持つ libra のパネル定義 */
function libraWith(bbs: Record<string, unknown>): Record<string, unknown> {
  return {
    format: 'masumel/1',
    app: 'libra',
    base: 'libra-standard/1',
    locale: 'ja',
    screens: [
      { id: 'home', title: 'ホーム', panels: [{ type: 'screen', to: 'other', label: 'その他' }] },
      { id: 'other', title: 'その他', panels: [bbs] },
    ],
  }
}

const zatsudan = { id: 'github-9731ab06', name: '雑談' }

describe('板の公開 ID', () => {
  it('標準の板の id は、key から Nostalgic BBS と同じ求め方で求めた値', async () => {
    for (const board of STANDARD_BBS_BOARDS) {
      expect(await bbsBoardId(board.key)).toBe(board.id)
      expect(board.id).toMatch(BBS_BOARD_ID_PATTERN)
    }
    expect(STANDARD_BBS_BOARDS.map((b) => b.names)).toEqual([{ ja: '雑談', en: 'Chat' }])
  })

  it('ホスト名の先頭の www. を除き、最初の部分を使う。ドキュメントの例の形になる', async () => {
    expect(await bbsBoardId('https://www.example.com/page')).toMatch(/^example-[0-9a-f]{8}$/)
    expect(await bbsBoardId('https://a.example.com')).not.toBe(
      await bbsBoardId('https://a.example.com/'),
    )
  })

  it('読む URL は action=get と id と limit', () => {
    expect(bbsReadUrl('github-9731ab06', 5)).toBe(
      'https://api.nostalgic.llll-ll.com/bbs?action=get&id=github-9731ab06&limit=5',
    )
  })
})

describe('bbs パネルの検査', () => {
  it('libra でも esuna でも書ける。板は id と name', () => {
    const result = checkMasumel(
      libraWith({ type: 'bbs', label: '掲示板', boards: [zatsudan] }),
      options('libra'),
    )
    expect(result.errors).toEqual([])
    expect(result.doc?.screens[1].panels[0]).toEqual({
      type: 'bbs',
      label: '掲示板',
      boards: [zatsudan],
    })
    const esuna = {
      format: 'masumel/1',
      app: 'esuna',
      base: 'esuna-standard/1',
      locale: 'ja',
      screens: [
        {
          id: 'main',
          title: 'メイン',
          kind: 'MAIN',
          panels: [
            { pos: 1, type: 'bbs', label: '掲示板', boards: [zatsudan] },
            { pos: 2, type: 'builtin', name: 'caregiver-menu', label: '介助者メニュー' },
          ],
        },
      ],
    }
    expect(checkMasumel(esuna, options('esuna')).errors).toEqual([])
  })

  it('板は 1〜6 つ', () => {
    const codes = (boards: unknown) =>
      checkMasumel(
        libraWith({ type: 'bbs', label: '掲示板', boards }),
        options('libra'),
      ).errors.map((e) => [e.code, e.detail])
    expect(codes([])).toEqual([['boardsCount', { count: 0, min: 1, max: 6 }]])
    const seven = Array.from({ length: 7 }, (_, i) => ({ id: `a-0000000${i}`, name: `板${i}` }))
    expect(codes(seven)).toEqual([['boardsCount', { count: 7, min: 1, max: 6 }]])
    expect(codes('雑談')).toEqual([['notArray', { key: 'boards' }]])
    expect(
      checkMasumel(libraWith({ type: 'bbs', label: '掲示板' }), options('libra')).errors.map(
        (e) => e.code,
      ),
    ).toEqual(['missingKey'])
  })

  it('板の id の形・重なり・キー・名前を、何番目の板かを付けて返す', () => {
    const result = checkMasumel(
      libraWith({
        type: 'bbs',
        label: '掲示板',
        boards: [
          zatsudan,
          { id: 'github-9731ab06', name: '同じ' },
          { id: 'Bad id', name: '形' },
          { id: 'x-0000aaaa', name: '', url: 'https://example.com' },
          { name: 'id が無い' },
          'not an object',
        ],
      }),
      options('libra'),
    )
    expect(result.doc).toBeNull()
    expect(result.errors.map((e) => [e.code, e.detail, e.screen?.id, e.panel])).toEqual([
      ['duplicateBoard', { board: 2, id: 'github-9731ab06' }, 'other', 1],
      ['boardId', { board: 3, value: 'Bad id' }, 'other', 1],
      ['unknownKey', { key: 'url', board: 4 }, 'other', 1],
      ['notText', { key: 'name', board: 4 }, 'other', 1],
      ['missingKey', { key: 'id', board: 5 }, 'other', 1],
      ['notObjectValue', { key: 'boards', board: 6 }, 'other', 1],
    ])
  })

  it('知らないキーはエラー', () => {
    const result = checkMasumel(
      libraWith({ type: 'bbs', label: '掲示板', boards: [zatsudan], text: '読む' }),
      options('libra'),
    )
    expect(result.errors.map((e) => [e.code, e.detail])).toEqual([['unknownKey', { key: 'text' }]])
  })
})

describe('bbs パネルの編集と書き出し', () => {
  const doc = checkMasumel(
    libraWith({
      type: 'bbs',
      label: '掲示板',
      boards: [zatsudan, { id: 'b-1234abcd', name: 'a: b' }],
    }),
    options('libra'),
  ).doc as MasumelDoc

  it('新しいパネルは、渡した板の写しを持つ。鍵は画面の id と種類', () => {
    const boards = [zatsudan]
    const made = makePanel(doc, 'other', 'bbs', '掲示板', { boards })
    expect(made.panel).toEqual({ type: 'bbs', label: '掲示板', boards: [zatsudan] })
    if (made.panel.type === 'bbs') expect(made.panel.boards).not.toBe(boards)
    expect(makePanel(doc, 'other', 'bbs', '掲示板').panel).toEqual({
      type: 'bbs',
      label: '掲示板',
      boards: [],
    })
    expect(panelKey('other', made.panel)).toBe('bbs:other')
  })

  it('板の一覧はフロー形式の並びで書き出し、読み直すと同じ', () => {
    const text = serializeMasumel(doc)
    expect(text).toContain(
      '- { type: bbs, label: 掲示板, boards: [{ id: github-9731ab06, name: 雑談 }, { id: b-1234abcd, name: "a: b" }] }',
    )
    expect(checkMasumel(parse(text), options('libra')).doc).toEqual(doc)
  })
})

/** 決まった返事を返す fetch */
function fakeFetch(respond: (url: string, init?: RequestInit) => Promise<Response>) {
  const calls: string[] = []
  const f = ((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(String(input))
    return respond(String(input), init)
  }) as typeof fetch
  return { f, calls }
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  )

const sample = {
  success: true,
  data: {
    id: 'github-9731ab06',
    title: '雑談',
    totalMessages: 3,
    messages: [
      { id: 'm2', author: 'A', message: '>>1 そうですね', timestamp: '2026-12-23 10:00:00Z' },
      { id: 'm1', author: '', message: 'こんにちは', timestamp: 'bad' },
      { id: 'm0', author: 'B', message: '   ', timestamp: '2026-12-22 09:00:00Z' },
    ],
  },
}

describe('板を読む(readBbs・parseBbsResponse)', () => {
  it('新しい順の投稿と、板の投稿の数を返す。本文の無い投稿は飛ばし、読めない時刻は null', async () => {
    const { f, calls } = fakeFetch(() => json(sample))
    const result = await readBbs('github-9731ab06', { fetch: f, limit: 5 })
    expect(calls).toEqual([
      'https://api.nostalgic.llll-ll.com/bbs?action=get&id=github-9731ab06&limit=5',
    ])
    expect(result).toEqual({
      status: 'ok',
      total: 3,
      posts: [
        {
          id: 'm2',
          author: 'A',
          message: '>>1 そうですね',
          time: new Date('2026-12-23T10:00:00Z'),
        },
        { id: 'm1', author: '', message: 'こんにちは', time: null },
      ],
    })
  })

  it('板がまだ無い(404 と error BBS not found)は missing', async () => {
    const { f } = fakeFetch(() => json({ error: 'BBS not found' }, 404))
    expect(await readBbs('github-9731ab06', { fetch: f })).toEqual({ status: 'missing' })
  })

  it('板が無いと言っていない 404 は、missing ではなく http のエラー', async () => {
    for (const respond of [
      () => json({ error: 'Not Found' }, 404),
      () => json({}, 404),
      () => Promise.resolve(new Response('<html>not found</html>', { status: 404 })),
    ]) {
      expect(await readBbs('github-9731ab06', { fetch: fakeFetch(respond).f })).toEqual({
        status: 'failed',
        reason: 'http',
      })
    }
  })

  it('サーバーのエラー・形の違い・つながらない は、例外にせず failed で返す', async () => {
    expect(await readBbs('x-00000000', { fetch: fakeFetch(() => json({}, 500)).f })).toEqual({
      status: 'failed',
      reason: 'http',
    })
    expect(
      await readBbs('x-00000000', { fetch: fakeFetch(() => json({ success: false })).f }),
    ).toEqual({
      status: 'failed',
      reason: 'format',
    })
    const notJson = fakeFetch(() => Promise.resolve(new Response('<html>', { status: 200 })))
    expect(await readBbs('x-00000000', { fetch: notJson.f })).toEqual({
      status: 'failed',
      reason: 'format',
    })
    const offline = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')))
    expect(await readBbs('x-00000000', { fetch: offline.f })).toEqual({
      status: 'failed',
      reason: 'offline',
    })
  })

  /** 信号で止まるまで返事をしない fetch */
  const hanging = fakeFetch(
    (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        )
      }),
  )

  it('時間切れは timeout。通信を止める', async () => {
    expect(await readBbs('x-00000000', { fetch: hanging.f, timeoutMs: 5 })).toEqual({
      status: 'failed',
      reason: 'timeout',
    })
  })

  it('信号を見ない fetch でも、時間切れで待つのをやめる(読んでいる途中のまま止まらない)', async () => {
    const deaf = fakeFetch(() => new Promise<Response>(() => {}))
    expect(await readBbs('x-00000000', { fetch: deaf.f, timeoutMs: 5 })).toEqual({
      status: 'failed',
      reason: 'timeout',
    })
    const body = (status: number) =>
      fakeFetch(() =>
        Promise.resolve({
          status,
          ok: status === 200,
          json: () => new Promise(() => {}),
        } as Response),
      )
    expect(await readBbs('x-00000000', { fetch: body(200).f, timeoutMs: 5 })).toEqual({
      status: 'failed',
      reason: 'timeout',
    })
    expect(await readBbs('x-00000000', { fetch: body(404).f, timeoutMs: 5 })).toEqual({
      status: 'failed',
      reason: 'timeout',
    })
  })

  it('呼んだ側が止めたら aborted。止めてから呼んでも通信しない', async () => {
    const controller = new AbortController()
    const pending = readBbs('x-00000000', {
      fetch: hanging.f,
      signal: controller.signal,
      timeoutMs: 10_000,
    })
    controller.abort()
    expect(await pending).toEqual({ status: 'failed', reason: 'aborted' })
    const before = hanging.calls.length
    expect(await readBbs('x-00000000', { fetch: hanging.f, signal: controller.signal })).toEqual({
      status: 'failed',
      reason: 'aborted',
    })
    expect(hanging.calls.length).toBe(before)
  })

  it('本文は BBS_MESSAGE_MAX 字、投稿者の名前は BBS_AUTHOR_MAX 字までに切る(字はサロゲートペアで割らない)', () => {
    const long = '😀'.repeat(BBS_MESSAGE_MAX + 5)
    const name = 'あ'.repeat(BBS_AUTHOR_MAX + 3)
    const parsed = parseBbsResponse({
      success: true,
      data: { messages: [{ id: 'm', author: name, message: long }] },
    })
    expect(Array.from(parsed?.posts[0].message ?? '')).toHaveLength(BBS_MESSAGE_MAX)
    expect(parsed?.posts[0].message).toBe('😀'.repeat(BBS_MESSAGE_MAX))
    expect(parsed?.posts[0].author).toBe('あ'.repeat(BBS_AUTHOR_MAX))
    const short = parseBbsResponse({
      success: true,
      data: { messages: [{ author: 'A', message: 'こんにちは' }] },
    })
    expect(short?.posts[0]).toMatchObject({ author: 'A', message: 'こんにちは' })
  })

  it('totalMessages が無ければ、投稿の数', () => {
    expect(parseBbsResponse({ success: true, data: { messages: [{ message: 'a' }] } })).toEqual({
      total: 1,
      posts: [{ id: '0', author: '', message: 'a', time: null }],
    })
    expect(parseBbsResponse(null)).toBeNull()
    expect(parseBbsResponse({ success: true, data: { messages: 'x' } })).toBeNull()
  })
})

describe('読み上げの整形(speakableBbsText)', () => {
  it('>>1 を「1 へ。」にする(全角も)。英語は To 1.', () => {
    expect(speakableBbsText('>>1 そうですね', 'ja')).toBe('1 へ。そうですね')
    expect(speakableBbsText('＞＞１２　わかる', 'ja')).toBe('12 へ。わかる')
    expect(speakableBbsText('>>3 I agree', 'en')).toBe('To 3. I agree')
  })

  it('>>1-3 を「1から3 へ。」にする(全角も)。英語は To 1 to 3.', () => {
    expect(speakableBbsText('>>1-3 ありがとう', 'ja')).toBe('1から3 へ。ありがとう')
    expect(speakableBbsText('＞＞１－３　ありがとう', 'ja')).toBe('1から3 へ。ありがとう')
    expect(speakableBbsText('>>2〜5 みんな', 'ja')).toBe('2から5 へ。みんな')
    expect(speakableBbsText('>>1-3 thanks', 'en')).toBe('To 1 to 3. thanks')
  })

  it('数字は縮めない(金額・電話番号はそのまま)', () => {
    expect(speakableBbsText('10000円です', 'ja')).toBe('10000円です')
    expect(speakableBbsText('０９０－１１１１－２２２２ まで', 'ja')).toBe(
      '０９０－１１１１－２２２２ まで',
    )
    expect(speakableBbsText('call 090-1111-2222', 'en')).toBe('call 090-1111-2222')
    expect(speakableBbsText('It costs $10000', 'en')).toBe('It costs $10000')
  })

  it('URL は ASCII の字が続くところまでにし、すぐ後ろの日本語は残す', () => {
    expect(speakableBbsText('https://example.com/aこれ見て', 'ja')).toBe('リンクこれ見て')
    expect(speakableBbsText('see https://example.com/a?b=1。ok', 'en')).toBe('see link。ok')
  })

  it('URL の後ろのかっこは、URL に入れずに残す。URL の中に「(」があれば「)」は URL に入れる', () => {
    expect(speakableBbsText('(https://x.com/a)。', 'ja')).toBe('(リンク)。')
    expect(speakableBbsText('（https://x.com/a）を見て', 'ja')).toBe('（リンク）を見て')
    expect(speakableBbsText('see (https://x.com/a)', 'en')).toBe('see (link)')
    expect(speakableBbsText('https://ja.wikipedia.org/wiki/A_(B) です', 'ja')).toBe('リンク です')
    expect(speakableBbsText('(see https://ja.wikipedia.org/wiki/A_(B))', 'en')).toBe('(see link)')
    expect(speakableBbsText('[https://x.com/a] <https://x.com/b>', 'en')).toBe('[link] <link>')
  })

  it('URL の後ろの文の終わりの「.」「!」「?」は、URL に入れずに残す', () => {
    expect(speakableBbsText('See https://x.com/a.', 'en')).toBe('See link.')
    expect(speakableBbsText('Look at https://x.com/a!', 'en')).toBe('Look at link!')
    expect(speakableBbsText('Is it https://x.com/a?', 'en')).toBe('Is it link?')
    expect(speakableBbsText('See https://x.com/a.\nThanks', 'en')).toBe('See link. Thanks')
    expect(speakableBbsText('"https://x.com/a"; then \'https://x.com/b\':', 'en')).toBe(
      '"link"; then \'link\':',
    )
  })

  it('URL の後ろの「,」は、URL に入れずに残す', () => {
    expect(speakableBbsText('First https://x.com/a, then https://x.com/b.', 'en')).toBe(
      'First link, then link.',
    )
  })

  it('URL のすぐ後ろの日本語と文の記号は残す', () => {
    expect(speakableBbsText('https://x.com/a。見てね', 'ja')).toBe('リンク。見てね')
    expect(speakableBbsText('https://x.com/a、これ', 'ja')).toBe('リンク、これ')
    expect(speakableBbsText('https://x.com/a.これ', 'ja')).toBe('リンク.これ')
  })

  it('URL の問い合わせ(?a=1)や位置(#b)は URL に入れる', () => {
    expect(speakableBbsText('https://x.com/a?b=1&c=2#top です', 'ja')).toBe('リンク です')
    expect(speakableBbsText('https://x.com/search?q=a+b', 'en')).toBe('link')
    expect(speakableBbsText('https://x.com/a/#section-2.', 'en')).toBe('link.')
    expect(speakableBbsText('https://x.com/%E3%81%82?x=y_z~ ok', 'en')).toBe('link ok')
    expect(speakableBbsText('https://x.com/a/ ok', 'en')).toBe('link ok')
  })

  it('「！！！！」「…………」だけの行は、絵とせずに読む(4 つ以上は 3 つにする)', () => {
    expect(speakableBbsText('すごい\n！！！！\nほんとに', 'ja')).toBe('すごい。！！！ほんとに')
    expect(speakableBbsText('うーん\n…………', 'ja')).toBe('うーん。………')
    expect(speakableBbsText('(´・ω・｀)\n＿|￣|○', 'ja')).toBe('文字の絵')
  })

  it('英語でも、行が「。！？」で終われば区切りを足さない', () => {
    expect(speakableBbsText('こんにちは。\nHello', 'en')).toBe('こんにちは。 Hello')
    expect(speakableBbsText('すごい！\nWow', 'en')).toBe('すごい！ Wow')
    expect(speakableBbsText('Hi\nthere', 'en')).toBe('Hi. there')
  })

  it('URL は「リンク」にし、同じ字が 4 つ以上続くところは 3 つにする', () => {
    expect(speakableBbsText('見て https://example.com/a?b=1 ｗｗｗｗｗｗ', 'ja')).toBe(
      '見て リンク ｗｗｗ',
    )
  })

  it('改行は文の区切りにし、文字で描いた絵の行は読まない。全部が絵なら「文字の絵」', () => {
    expect(speakableBbsText('おはよう\n(´・ω・｀)\n今日は晴れ！\nまたね', 'ja')).toBe(
      'おはよう。今日は晴れ！またね',
    )
    expect(speakableBbsText('(´・ω・｀)\n＿|￣|○', 'ja')).toBe('文字の絵')
    expect(speakableBbsText('Hello\nSee you', 'en')).toBe('Hello. See you')
    expect(speakableBbsText('  \n ', 'ja')).toBe('')
  })
})
