import type { MasumelDoc } from './types.js';
/** パネルのキーの並び順(仕様 3 章の勧める順。pos は esuna だけ) */
export declare const PANEL_KEY_ORDER: readonly ["pos", "type", "id", "to", "name", "label", "boards", "text", "ask", "urgent", "icon"];
/**
 * 文字列を YAML のスカラーにする。必要なときだけダブルクォートで囲み、エスケープする。
 * context が 'flow' のときは、FLOW_QUOTE_CHARS の文字がどこかにあれば囲む
 */
export declare function yamlScalar(value: string, context?: 'block' | 'flow'): string;
/** パネル定義を YAML の文字列にする(末尾は改行 1 つ) */
export declare function serializeMasumel(doc: MasumelDoc): string;
