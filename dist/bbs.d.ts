/** Nostalgic BBS の API の場所 */
export declare const NOSTALGIC_BBS_API = "https://api.nostalgic.llll-ll.com/bbs";
/** 投稿の本文の上限(Nostalgic BBS の決まり) */
export declare const BBS_MESSAGE_MAX = 420;
/** 投稿者の名前の上限(Nostalgic BBS の決まり) */
export declare const BBS_AUTHOR_MAX = 20;
/** 読む・書くのを待つ時間の既定(ミリ秒)。過ぎたら止めて、時間切れとして返す */
export declare const BBS_TIMEOUT_MS = 8000;
/** 標準ツリーに書く板 1 つ(仕様 6.4)。key は板を作るときに Nostalgic BBS に渡す URL で、id はその公開 ID */
export interface StandardBbsBoard {
    key: string;
    id: string;
    /** 言語ごとの板の名前(標準ツリーの言語) */
    names: Readonly<Record<string, string>>;
}
/**
 * 両アプリの標準ツリーに書く板。今は「雑談」1 枚。板は両アプリで共通で、全員が同じ板を読む(設計 §4.5)。
 * id は key から bbsBoardId で求めた値(テストで確かめる)。板は持ち主が持ち主のトークンで作る(仕様 6.4)
 */
export declare const STANDARD_BBS_BOARDS: readonly StandardBbsBoard[];
/**
 * 板の URL(key)から、Nostalgic BBS が付ける公開 ID を求める。サーバーと同じ求め方で、
 * 「ホスト名(先頭の www. を除く)の最初の部分」と「URL の sha256 の 16 進の先頭 8 字」を - でつなぐ
 */
export declare function bbsBoardId(url: string): Promise<string>;
/** 板の新しい投稿を limit 件読む URL */
export declare function bbsReadUrl(boardId: string, limit: number, api?: string): string;
/** 投稿 1 つ */
export interface BbsPost {
    id: string;
    /** 投稿者の名前(空のこともある) */
    author: string;
    /** 本文 */
    message: string;
    /** 投稿した時刻。読めなければ null */
    time: Date | null;
}
/** 板を読んだ結果 */
export type BbsReadResult = 
/** 読めた。posts は新しい順。total は板にある投稿の数 */
{
    status: 'ok';
    posts: BbsPost[];
    total: number;
}
/** 板がまだ無い(作られていない・消された)。サーバーが 404 と error 'BBS not found' を返したとき */
 | {
    status: 'missing';
}
/**
 * 読めなかった。offline はつながらない、timeout は時間切れ、http はサーバーがエラーを返した
 * (板が無いと言っていない 404 も含む)、
 * format は返事の形が違う、aborted は呼んだ側が止めた
 */
 | {
    status: 'failed';
    reason: 'offline' | 'timeout' | 'http' | 'format' | 'aborted';
};
/**
 * action=get の返事(JSON を読んだ値)から投稿を取り出す。形が違えば null。
 * 本文の無い投稿は飛ばす。新しい順(サーバーの順)のまま返す。
 * 本文は BBS_MESSAGE_MAX 字、投稿者の名前は BBS_AUTHOR_MAX 字までに切る(サーバーの決まりを超えた値が来ても、画面と読み上げを長くしないため)
 */
export declare function parseBbsResponse(json: unknown): {
    posts: BbsPost[];
    total: number;
} | null;
export interface BbsReadOptions {
    /** 読む投稿の数(新しい順)。既定 20 */
    limit?: number;
    /** 待つ時間(ミリ秒)。既定 BBS_TIMEOUT_MS */
    timeoutMs?: number;
    /** 呼んだ側が止めるための信号(画面を離れたときなど) */
    signal?: AbortSignal;
    /** fetch の差し替え(テスト用)。既定は globalThis.fetch */
    fetch?: typeof fetch;
    /** API の場所の差し替え。既定は NOSTALGIC_BBS_API */
    api?: string;
}
/**
 * 板の新しい投稿を読む。例外は投げず、結果の値で返す(BbsReadResult)。
 * 時間切れ(timeoutMs)か呼んだ側の信号で、通信を止める
 */
export declare function readBbs(boardId: string, options?: BbsReadOptions): Promise<BbsReadResult>;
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
export declare function speakableBbsText(message: string, locale: string): string;
/**
 * 本文の長さ。Nostalgic BBS と同じ数え方(JavaScript の文字列の長さ。UTF-16 の単位で、絵文字などは 2 つに数える)。
 * 送る前の長さの確かめに使う(サーバーと数え方が違うと、送ってから断られるため)
 */
export declare function bbsMessageLength(message: string): number;
/**
 * 送る本文に整える。改行は \n にそろえ、前後の空白と改行を除く。
 * 中の改行と空白はそのまま(読む側の speakableBbsText が、改行を文の区切りにする)
 */
export declare function normalizeBbsMessage(message: string): string;
/** 本文を送る前に確かめる。空なら 'empty'、BBS_MESSAGE_MAX を超えたら 'tooLong'、書けるなら null */
export declare function bbsMessageProblem(message: string): 'empty' | 'tooLong' | null;
/**
 * 板に書く URL(action=post)。GET で送る。Nostalgic BBS は書くのも GET で受け、GET はどのページからも受ける
 * (POST はサーバーの決めた場所のページからしか受けない)。投稿者の名前は、渡したときだけ付ける
 * (付けなければ、サーバーの既定の名前 Anonymous になる)
 */
export declare function bbsPostUrl(boardId: string, message: string, author?: string, api?: string): string;
/** 書いた結果 */
export type BbsPostResult = 
/** 書けた */
{
    status: 'ok';
}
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
    status: 'failed';
    reason: 'empty' | 'tooLong' | 'missing' | 'rateLimited' | 'rejected' | 'offline' | 'timeout' | 'http' | 'format' | 'aborted';
    /** rateLimited のときだけ。サーバーが言った待つ秒数(言わないか、本文が読めなければ null) */
    waitSeconds?: number | null;
};
export interface BbsPostOptions {
    /**
     * 投稿者の名前。既定は付けない(サーバーの既定の名前 Anonymous)。サーバーと同じく、前後の空白を除いて
     * UTF-16 の単位で BBS_AUTHOR_MAX までに切る(サロゲートペアの前半だけが残れば除く)
     */
    author?: string;
    /** 待つ時間(ミリ秒)。既定 BBS_TIMEOUT_MS */
    timeoutMs?: number;
    /** 呼んだ側が止めるための信号 */
    signal?: AbortSignal;
    /** fetch の差し替え(テスト用)。既定は globalThis.fetch */
    fetch?: typeof fetch;
    /** API の場所の差し替え。既定は NOSTALGIC_BBS_API */
    api?: string;
}
/**
 * 板に書く。例外は投げず、結果の値で返す(BbsPostResult)。本文は normalizeBbsMessage で整えてから送り、
 * 空か長すぎれば送らない。時間切れ(timeoutMs)か呼んだ側の信号で、通信を止める。
 * 1 回呼ぶと 1 回だけ送る(自分で送り直さない。時間切れのとき、届いていれば 2 回書くことになるため)
 */
export declare function postBbs(boardId: string, message: string, options?: BbsPostOptions): Promise<BbsPostResult>;
