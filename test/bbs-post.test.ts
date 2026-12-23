// 掲示板に書く部品(src/bbs.ts の postBbs など。仕様 6.5)。
// 本物のサーバーにはつながない(fetch を差し替える)。
import { describe, expect, it } from 'vitest'
import {
  BBS_AUTHOR_MAX,
  BBS_MESSAGE_MAX,
  bbsMessageLength,
  bbsMessageProblem,
  bbsPostUrl,
  normalizeBbsMessage,
  postBbs,
} from '../src/index.js'

function fakeFetch(respond: (url: string, init?: RequestInit) => Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = []
  const f = ((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init })
    return respond(String(input), init)
  }) as typeof fetch
  return { f, calls }
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  )

const posted = () => json({ success: true, data: { id: 'github-9731ab06', messages: [] } })

/** 信号で止まるまで返事をしない fetch */
const hanging = () =>
  fakeFetch(
    (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        )
      }),
  )

describe('本文を確かめる', () => {
  it('長さは Nostalgic BBS と同じ数え方(UTF-16 の単位。絵文字は 2)', () => {
    expect(bbsMessageLength('こんにちは')).toBe(5)
    expect(bbsMessageLength('😀')).toBe(2)
  })

  it('前後の空白と改行を除き、改行は \\n にそろえる。中の改行は残す', () => {
    expect(normalizeBbsMessage('  おはよう\r\nございます \n')).toBe('おはよう\nございます')
  })

  it('空・空白だけは empty、420 を超えると tooLong、420 ちょうどは書ける', () => {
    expect(bbsMessageProblem('')).toBe('empty')
    expect(bbsMessageProblem(' \n ')).toBe('empty')
    expect(bbsMessageProblem('あ'.repeat(BBS_MESSAGE_MAX))).toBeNull()
    expect(bbsMessageProblem(`  ${'あ'.repeat(BBS_MESSAGE_MAX)}  `)).toBeNull()
    expect(bbsMessageProblem('あ'.repeat(BBS_MESSAGE_MAX + 1))).toBe('tooLong')
    expect(bbsMessageProblem('😀'.repeat(BBS_MESSAGE_MAX / 2 + 1))).toBe('tooLong')
  })
})

describe('書く URL', () => {
  it('action=post と id と message。名前は渡したときだけ付け、20 字までに切る', () => {
    expect(bbsPostUrl('github-9731ab06', 'こんにちは')).toBe(
      'https://api.nostalgic.llll-ll.com/bbs?action=post&id=github-9731ab06&message=%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF',
    )
    const url = new URL(bbsPostUrl('x-00000000', 'a&b=c #d', 'あ'.repeat(30)))
    expect(url.searchParams.get('action')).toBe('post')
    expect(url.searchParams.get('message')).toBe('a&b=c #d')
    expect(url.searchParams.get('author')).toBe('あ'.repeat(BBS_AUTHOR_MAX))
    expect(new URL(bbsPostUrl('x-00000000', 'a', '  ')).searchParams.has('author')).toBe(false)
  })

  it('名前はサーバーと同じく、前後の空白を除いて UTF-16 の単位で 20 までに切る。ペアの前半だけは残さない', () => {
    const author = (name: string) =>
      new URL(bbsPostUrl('x-00000000', 'a', name)).searchParams.get('author')
    // 絵文字は UTF-16 で 2 つ。10 個でちょうど 20
    expect(author(`  ${'😀'.repeat(12)}  `)).toBe('😀'.repeat(10))
    // 19 字の後ろに絵文字。20 で切るとペアの前半だけが残るので、それを除いて 19
    const cut = author(`${'a'.repeat(19)}😀b`)
    expect(cut).toBe('a'.repeat(19))
    expect(cut?.length).toBe(19)
    expect(author('a'.repeat(25))).toBe('a'.repeat(BBS_AUTHOR_MAX))
  })
})

describe('板に書く(postBbs)', () => {
  it('書けたら ok。GET で 1 回だけ送り、本文は整えた形。名前は付けない。ためさせない', async () => {
    const { f, calls } = fakeFetch(posted)
    expect(await postBbs('github-9731ab06', '  おはよう \n', { fetch: f })).toEqual({
      status: 'ok',
    })
    expect(calls).toHaveLength(1)
    const url = new URL(calls[0].url)
    expect(url.origin + url.pathname).toBe('https://api.nostalgic.llll-ll.com/bbs')
    expect([...url.searchParams.keys()]).toEqual(['action', 'id', 'message'])
    expect(url.searchParams.get('id')).toBe('github-9731ab06')
    expect(url.searchParams.get('message')).toBe('おはよう')
    expect(calls[0].init?.method).toBeUndefined()
    expect(calls[0].init?.headers).toBeUndefined()
    expect(calls[0].init?.cache).toBe('no-store')
  })

  it('空・長すぎる本文は送らずに empty・tooLong', async () => {
    const { f, calls } = fakeFetch(posted)
    expect(await postBbs('x-00000000', ' ', { fetch: f })).toEqual({
      status: 'failed',
      reason: 'empty',
    })
    expect(await postBbs('x-00000000', 'あ'.repeat(BBS_MESSAGE_MAX + 1), { fetch: f })).toEqual({
      status: 'failed',
      reason: 'tooLong',
    })
    expect(calls).toHaveLength(0)
  })

  it('板がまだ無い(404 と BBS not found)は missing。そのほかの 404 は http', async () => {
    expect(
      await postBbs('x-00000000', 'a', {
        fetch: fakeFetch(() => json({ error: 'BBS not found' }, 404)).f,
      }),
    ).toEqual({ status: 'failed', reason: 'missing' })
    expect(
      await postBbs('x-00000000', 'a', {
        fetch: fakeFetch(() => Promise.resolve(new Response('<html>', { status: 404 }))).f,
      }),
    ).toEqual({ status: 'failed', reason: 'http' })
  })

  it('連投の制限(429)は rateLimited。サーバーが言った秒数を読む。言わなければ null', async () => {
    expect(
      await postBbs('x-00000000', 'a', {
        fetch: fakeFetch(() => json({ error: 'Please wait 7 seconds before posting again' }, 429))
          .f,
      }),
    ).toEqual({ status: 'failed', reason: 'rateLimited', waitSeconds: 7 })
    expect(
      await postBbs('x-00000000', 'a', {
        fetch: fakeFetch(() => json({ error: 'Rate limit exceeded. Please try again later.' }, 429))
          .f,
      }),
    ).toEqual({ status: 'failed', reason: 'rateLimited', waitSeconds: null })
  })

  it('サーバーが本文を断った(400)は rejected、そのほかのエラーは http、形の違いは format', async () => {
    const at = (respond: () => Promise<Response>) =>
      postBbs('x-00000000', 'a', { fetch: fakeFetch(respond).f })
    expect(await at(() => json({ error: 'Message must be 420 characters or less' }, 400))).toEqual({
      status: 'failed',
      reason: 'rejected',
    })
    expect(await at(() => json({ error: 'User identification is not configured' }, 503))).toEqual({
      status: 'failed',
      reason: 'http',
    })
    expect(await at(() => json({ success: false }))).toEqual({ status: 'failed', reason: 'format' })
    expect(await at(() => Promise.resolve(new Response('<html>', { status: 200 })))).toEqual({
      status: 'failed',
      reason: 'format',
    })
  })

  it('本文が時間内に読めなくても、状態の番号で決まるものは timeout にしない', async () => {
    const noBody = (status: number) =>
      fakeFetch(() =>
        Promise.resolve({
          status,
          ok: status >= 200 && status < 300,
          json: () => new Promise(() => {}),
        } as Response),
      )
    const at = (status: number) =>
      postBbs('x-00000000', 'a', { fetch: noBody(status).f, timeoutMs: 5 })
    expect(await at(429)).toEqual({ status: 'failed', reason: 'rateLimited', waitSeconds: null })
    expect(await at(400)).toEqual({ status: 'failed', reason: 'rejected' })
    expect(await at(500)).toEqual({ status: 'failed', reason: 'http' })
    expect(await at(503)).toEqual({ status: 'failed', reason: 'http' })
    // 404 は板が無いのかを本文で見分け、200 は success を確かめるので、読めなければ時間切れ
    expect(await at(404)).toEqual({ status: 'failed', reason: 'timeout' })
    expect(await at(200)).toEqual({ status: 'failed', reason: 'timeout' })
  })

  it('400 とそのほかのエラーは、本文を読まずに決める', async () => {
    let read = 0
    const at = (status: number) =>
      postBbs('x-00000000', 'a', {
        fetch: fakeFetch(() =>
          Promise.resolve({
            status,
            ok: false,
            json: () => {
              read += 1
              return Promise.resolve({})
            },
          } as Response),
        ).f,
      })
    expect(await at(400)).toEqual({ status: 'failed', reason: 'rejected' })
    expect(await at(502)).toEqual({ status: 'failed', reason: 'http' })
    expect(read).toBe(0)
  })

  it('つながらないは offline(例外にしない)', async () => {
    const offline = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')))
    expect(await postBbs('x-00000000', 'a', { fetch: offline.f })).toEqual({
      status: 'failed',
      reason: 'offline',
    })
  })

  it('時間切れは timeout。通信を止め、送り直さない', async () => {
    const h = hanging()
    expect(await postBbs('x-00000000', 'a', { fetch: h.f, timeoutMs: 5 })).toEqual({
      status: 'failed',
      reason: 'timeout',
    })
    expect(h.calls).toHaveLength(1)
    expect(h.calls[0].init?.signal?.aborted).toBe(true)
  })

  it('信号を見ない fetch でも、時間切れで待つのをやめる(書いている途中のまま止まらない)', async () => {
    const deaf = fakeFetch(() => new Promise<Response>(() => {}))
    expect(await postBbs('x-00000000', 'a', { fetch: deaf.f, timeoutMs: 5 })).toEqual({
      status: 'failed',
      reason: 'timeout',
    })
    const slowBody = fakeFetch(() =>
      Promise.resolve({ status: 200, ok: true, json: () => new Promise(() => {}) } as Response),
    )
    expect(await postBbs('x-00000000', 'a', { fetch: slowBody.f, timeoutMs: 5 })).toEqual({
      status: 'failed',
      reason: 'timeout',
    })
  })

  it('呼んだ側が止めたら aborted。止めてから呼んでも送らない', async () => {
    const h = hanging()
    const controller = new AbortController()
    const pending = postBbs('x-00000000', 'a', {
      fetch: h.f,
      signal: controller.signal,
      timeoutMs: 10_000,
    })
    controller.abort()
    expect(await pending).toEqual({ status: 'failed', reason: 'aborted' })
    expect(await postBbs('x-00000000', 'a', { fetch: h.f, signal: controller.signal })).toEqual({
      status: 'failed',
      reason: 'aborted',
    })
    expect(h.calls).toHaveLength(1)
  })

  it('名前を渡したときだけ author を付ける', async () => {
    const { f, calls } = fakeFetch(posted)
    await postBbs('x-00000000', 'a', { fetch: f, author: 'libra' })
    expect(new URL(calls[0].url).searchParams.get('author')).toBe('libra')
  })
})
