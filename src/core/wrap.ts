import type { MeasureText } from "./types";

/** Characters that must not start a line (Japanese kinsoku shori, simplified). */
const NO_LINE_START = new Set([..."、。，．・：；？！ー）」』】〕〉》”’ゝゞぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ%,.:;?!)]}"]);
/** Characters that must not end a line. */
const NO_LINE_END = new Set([..."（「『【〔〈《“‘([{"]);

/**
 * Splits text into unbreakable tokens: latin words (with trailing spaces), single CJK characters,
 * with kinsoku characters glued to their neighbours.
 */
export function tokenize(text: string): string[] {
  const raw: string[] = [];
  // A comma followed by a digit stays inside the word, so "4,900" is never broken after the comma.
  const re = /(?:[A-Za-z0-9_\-+#@&$'’./%]|,(?=\d))+\s*|\s+|./gsu;
  for (const m of text.matchAll(re)) raw.push(m[0]);

  const tokens: string[] = [];
  for (const t of raw) {
    const prev = tokens[tokens.length - 1];
    if (prev !== undefined && (NO_LINE_START.has(t[0]) || NO_LINE_END.has(prev[prev.length - 1]))) {
      tokens[tokens.length - 1] = prev + t;
    } else if (prev !== undefined && /^\s+$/.test(t)) {
      tokens[tokens.length - 1] = prev + t;
    } else {
      tokens.push(t);
    }
  }
  return tokens;
}

/**
 * Greedy line wrapping. Explicit newlines are kept. A token wider than `maxWidth` is split by character.
 */
export function wrapText(text: string, maxWidth: number, font: string, measure: MeasureText): string[] {
  const lines: string[] = [];
  let paragraphStart = 0;
  for (const paragraph of text.split(/\r?\n/)) {
    let current = "";
    for (let token of tokenize(paragraph)) {
      if (current !== "" && measure((current + token).trimEnd(), font) > maxWidth) {
        lines.push(current.trimEnd());
        current = "";
      }
      if (current === "") {
        // Wrapped continuation lines drop leading spaces; the first line of a paragraph keeps its
        // indentation (e.g. a full-width space written on purpose in a `|` block).
        if (lines.length > paragraphStart) token = token.trimStart();
        if (measure(token.trimEnd(), font) > maxWidth) {
          // Hard-break an over-long token character by character.
          for (const ch of token) {
            if (current !== "" && measure((current + ch).trimEnd(), font) > maxWidth) {
              lines.push(current.trimEnd());
              current = "";
            }
            current += ch;
          }
          continue;
        }
      }
      current += token;
    }
    lines.push(current.trimEnd());
    avoidWidow(lines, paragraphStart);
    paragraphStart = lines.length;
  }
  return lines;
}

const CJK = /[\u3000-\u9fff\uf900-\ufaff\uff00-\uffef]/u;

/** Avoids a single CJK character alone on the last line by pulling one character down. */
function avoidWidow(lines: string[], start: number): void {
  const n = lines.length;
  if (n - start < 2) return;
  const last = [...lines[n - 1]];
  const prev = [...lines[n - 2]];
  if (last.length !== 1 || prev.length < 4) return;
  const moved = prev[prev.length - 1];
  if (!CJK.test(moved) || NO_LINE_END.has(prev[prev.length - 2]) || NO_LINE_START.has(moved)) return;
  lines[n - 2] = prev.slice(0, -1).join("");
  lines[n - 1] = moved + last.join("");
}
