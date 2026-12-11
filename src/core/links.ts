/** A wikilink inside display text: [start, end) are offsets into `RichText.text`. */
export interface InlineLink {
  start: number;
  end: number;
  /** Link target as written, e.g. "Note", "Note#Heading", "#Heading". */
  target: string;
}

/** Text as displayed (wikilinks replaced by their labels) plus where the links are. */
export interface RichText {
  text: string;
  links: InlineLink[];
}

/** A run of text on one line; `href` is set when the run is (part of) a link. */
export interface Span {
  text: string;
  href?: string;
}

/** [[target]], [[target|label]], ![[embed]] (shown as a plain link). */
const WIKILINK = /!?\[\[([^\[\]|\n]+?)(?:\|([^\[\]\n]*))?\]\]/g;

/**
 * Replaces Obsidian wikilinks with the text Obsidian shows for them:
 * the label if given, otherwise the target with "#" shown as " > " (like reading view).
 */
export function parseWikiLinks(raw: string): RichText {
  const links: InlineLink[] = [];
  let text = "";
  let last = 0;
  for (const m of raw.matchAll(WIKILINK)) {
    const target = m[1].trim();
    if (target === "") continue;
    text += raw.slice(last, m.index);
    const label = m[2]?.trim() || defaultLabel(target);
    links.push({ start: text.length, end: text.length + label.length, target });
    text += label;
    last = m.index + m[0].length;
  }
  text += raw.slice(last);
  return { text, links };
}

function defaultLabel(target: string): string {
  const [file, ...sub] = target.split("#").map((s) => s.trim());
  const parts = [file, ...sub].filter((s) => s !== "");
  return parts.join(" > ") || target;
}

/**
 * Splits wrapped lines (substrings of `rich.text`, in order) into link / non-link runs.
 * Wrapping only trims whitespace at line edges and moves line breaks, so each line is found
 * at or after the end of the previous one.
 */
export function lineSpans(rich: RichText, lines: string[]): Span[][] {
  let cursor = 0;
  return lines.map((line) => {
    const found = rich.text.indexOf(line, cursor);
    const start = found < 0 ? cursor : found;
    const end = start + line.length;
    if (found >= 0) cursor = end;
    if (found < 0 || rich.links.length === 0) return [{ text: line }];

    const spans: Span[] = [];
    let pos = start;
    for (const l of rich.links) {
      if (l.end <= pos || l.start >= end) continue;
      const s = Math.max(l.start, pos);
      const e = Math.min(l.end, end);
      if (s > pos) spans.push({ text: rich.text.slice(pos, s) });
      spans.push({ text: rich.text.slice(s, e), href: l.target });
      pos = e;
    }
    if (pos < end) spans.push({ text: rich.text.slice(pos, end) });
    return spans;
  });
}
