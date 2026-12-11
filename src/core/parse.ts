import { isMap, isScalar, isSeq, LineCounter, parseDocument, type Node as YamlNode } from "yaml";
import {
  CORNER_NAMES,
  MODE_NAMES,
  SKIN_NAMES,
  type CornerName,
  type Diagnostic,
  type Direction,
  type ModeName,
  type ParseResult,
  type PyramidNode,
  type SkinName,
} from "./types";
import { parseMessages, type Lang, type ParseMessages } from "./i18n";

const NODE_KEYS = new Set(["issue", "message", "children", "hidden"]);
const TOP_KEYS = new Set(["direction", "skin", "mode", "corner", "highlightRoot", "root"]);

/**
 * Parses the contents of a ```pyramid code block.
 * Never throws: problems are reported as diagnostics, and a tree is returned whenever one can be built.
 */
export function parsePyramid(source: string, lang: Lang = "en"): ParseResult {
  const t = parseMessages(lang);
  const diagnostics: Diagnostic[] = [];
  const lineCounter = new LineCounter();
  const yamlDoc = parseDocument(quoteLeadingWikiLinks(source), { lineCounter, prettyErrors: false });

  const lineOf = (node: YamlNode | null | undefined): number | undefined =>
    node?.range ? lineCounter.linePos(node.range[0]).line : undefined;

  if (yamlDoc.errors.length > 0) {
    const raw: Diagnostic[] = yamlDoc.errors.map((err) => ({
      severity: "error",
      message: t.yamlSyntax(firstLine(err.message)),
      line: lineCounter.linePos(err.pos[0]).line,
    }));
    diagnostics.push(...explainYamlErrors(source, raw, t));
    return { diagnostics };
  }

  const top = yamlDoc.contents;
  if (top === null) {
    diagnostics.push({ severity: "error", message: t.empty });
    return { diagnostics };
  }
  if (!isMap(top)) {
    diagnostics.push({ severity: "error", message: t.topNotMap, line: lineOf(top) });
    return { diagnostics };
  }

  let direction: Direction = "down";
  let skin: SkinName | undefined;
  let mode: ModeName | undefined;
  let corner: CornerName | undefined;
  let highlightRoot: boolean | undefined;
  let rootYaml: YamlNode | null = null;

  for (const pair of top.items) {
    const key = isScalar(pair.key) ? String(pair.key.value) : "";
    const value = pair.value as YamlNode | null;
    if (!TOP_KEYS.has(key)) {
      diagnostics.push({ severity: "warning", message: t.unknownKey(key), line: lineOf(pair.key as YamlNode) });
      continue;
    }
    if (key === "direction") {
      const v = isScalar(value) ? String(value.value) : "";
      if (v === "right" || v === "down") direction = v;
      else {
        diagnostics.push({ severity: "warning", message: t.badDirection(v), line: lineOf(value) });
      }
    } else if (key === "highlightRoot") {
      if (value === null || (isScalar(value) && value.value === null)) continue; // still being typed
      if (isScalar(value) && typeof value.value === "boolean") highlightRoot = value.value;
      else {
        const v = isScalar(value) ? String(value.value) : "";
        diagnostics.push({
          severity: "warning",
          message: t.badHighlightRoot(v),
          line: lineOf(value),
        });
      }
    } else if (key === "skin" || key === "mode" || key === "corner") {
      if (value === null || (isScalar(value) && value.value === null)) continue; // still being typed
      const v = isScalar(value) ? String(value.value) : "";
      const allowed: readonly string[] = key === "skin" ? SKIN_NAMES : key === "mode" ? MODE_NAMES : CORNER_NAMES;
      if (!allowed.includes(v)) {
        diagnostics.push({
          severity: "warning",
          message: t.badChoice(key, allowed, v),
          line: lineOf(value),
        });
      } else if (key === "skin") skin = v as SkinName;
      else if (key === "mode") mode = v as ModeName;
      else corner = v as CornerName;
    } else {
      rootYaml = value;
    }
  }

  if (!rootYaml) {
    diagnostics.push({ severity: "error", message: t.noRoot });
    return { diagnostics };
  }

  const root = convertNode(rootYaml, "root", diagnostics, lineOf, t);
  if (!root) return { diagnostics };

  if (root.hidden) {
    diagnostics.push({ severity: "warning", message: t.hiddenRoot, line: root.line });
    root.hidden = false;
  }

  return { doc: { direction, skin, mode, corner, highlightRoot, root }, diagnostics };
}

function convertNode(
  y: YamlNode | null,
  path: string,
  diagnostics: Diagnostic[],
  lineOf: (n: YamlNode | null | undefined) => number | undefined,
  t: ParseMessages,
): PyramidNode | undefined {
  const line = lineOf(y);
  if (!isMap(y)) {
    diagnostics.push({
      severity: "error",
      message: t.nodeNotMap(path),
      line,
    });
    return undefined;
  }

  const node: PyramidNode = { hidden: false, children: [], line };

  for (const pair of y.items) {
    const key = isScalar(pair.key) ? String(pair.key.value) : "";
    const value = pair.value as YamlNode | null;
    if (!NODE_KEYS.has(key)) {
      diagnostics.push({ severity: "warning", message: t.nodeUnknownKey(path, key), line: lineOf(pair.key as YamlNode) });
      continue;
    }
    switch (key) {
      case "issue":
      case "message": {
        if (value === null || (isScalar(value) && value.value === null)) break; // `message:` written but empty yet
        if (!isScalar(value)) {
          diagnostics.push({ severity: "warning", message: t.notString(`${path}.${key}`), line: lineOf(value) });
          break;
        }
        // Keep leading indentation inside the text (e.g. a full-width space); drop only blank lines before it.
        const text = String(value.value).replace(/^(?:[ \t]*\r?\n)+/, "").trimEnd();
        if (text) node[key] = text;
        break;
      }
      case "hidden": {
        if (isScalar(value) && typeof value.value === "boolean") node.hidden = value.value;
        else diagnostics.push({ severity: "warning", message: t.hiddenNotBoolean(path), line: lineOf(value) });
        break;
      }
      case "children": {
        if (value === null || (isScalar(value) && value.value === null)) break; // `children:` being typed
        if (!isSeq(value)) {
          diagnostics.push({ severity: "error", message: t.childrenNotList(path), line: lineOf(value) });
          break;
        }
        value.items.forEach((item, i) => {
          const child = convertNode(item as YamlNode | null, `${path}.children[${i}]`, diagnostics, lineOf, t);
          if (child) node.children.push(child);
        });
        break;
      }
    }
  }

  if (!node.issue && !node.message) {
    diagnostics.push({ severity: "warning", message: t.emptyNode(path), line });
  }
  return node;
}

/**
 * `message: [[Note]] は…` is a YAML flow sequence (or a syntax error), not text. issue / message only take text,
 * so a plain value starting with a wikilink is wrapped in single quotes before parsing. Line count is unchanged.
 */
export function quoteLeadingWikiLinks(source: string): string {
  return source.replace(
    /^([ \t]*(?:- +)?(?:issue|message):[ \t]+)(!?\[\[.*?)[ \t]*$/gm,
    (_, head: string, value: string) => `${head}'${value.replace(/'/g, "''")}'`,
  );
}

/**
 * Replaces the parser's English messages with concrete hints for the indentation mistakes that are easy to
 * make in an Obsidian code block. Raw errors on lines that got a hint are dropped; the rest are kept.
 */
export function explainYamlErrors(source: string, raw: Diagnostic[], t: ParseMessages = parseMessages()): Diagnostic[] {
  const lines = source.split(/\r?\n/);
  const errorLines = new Set(raw.map((d) => d.line));
  const hints: Diagnostic[] = [];
  const covered = new Set<number>();

  // 1. Tabs in indentation (Obsidian's default "Indent using tabs" inserts them on Tab).
  const tabLines = lines.flatMap((l, i) => (/^[ \t]*\t/.test(l) && l.trim() !== "" ? [i + 1] : []));
  if (tabLines.length > 0) {
    hints.push({ severity: "error", line: tabLines[0], message: t.tabs(tabLines.length - 1) });
    tabLines.forEach((l) => covered.add(l));
  }

  // 2. A `|` / `>` block whose text is not indented deeper than its key.
  const header = /^( *)(- +)?([^\s#:'"][^:#]*?):\s*([|>][-+0-9]*)\s*(?:#.*)?$/;
  lines.forEach((l, i) => {
    const m = header.exec(l);
    if (!m) return;
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === "") j++;
    if (j >= lines.length || covered.has(j + 1) || !errorLines.has(j + 1)) return;
    const keyCol = m[1].length + (m[2]?.length ?? 0);
    const indent = /^ */.exec(lines[j])![0].length;
    if (indent > keyCol) return;
    hints.push({
      severity: "error",
      line: j + 1,
      message: t.blockIndent(m[3], m[4], keyCol + 2, indent),
    });
    covered.add(j + 1);
  });

  const rest = raw.filter((d) => d.line === undefined || !covered.has(d.line));
  return [...hints, ...rest].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
}

function firstLine(s: string): string {
  return s.split("\n")[0];
}
