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

const NODE_KEYS = new Set(["issue", "message", "children", "hidden"]);
const TOP_KEYS = new Set(["direction", "skin", "mode", "corner", "highlightRoot", "root"]);

/**
 * Parses the contents of a ```pyramid code block.
 * Never throws: problems are reported as diagnostics, and a tree is returned whenever one can be built.
 */
export function parsePyramid(source: string): ParseResult {
  const diagnostics: Diagnostic[] = [];
  const lineCounter = new LineCounter();
  const yamlDoc = parseDocument(quoteLeadingWikiLinks(source), { lineCounter, prettyErrors: false });

  const lineOf = (node: YamlNode | null | undefined): number | undefined =>
    node?.range ? lineCounter.linePos(node.range[0]).line : undefined;

  if (yamlDoc.errors.length > 0) {
    const raw: Diagnostic[] = yamlDoc.errors.map((err) => ({
      severity: "error",
      message: `YAML の構文エラー: ${firstLine(err.message)}`,
      line: lineCounter.linePos(err.pos[0]).line,
    }));
    diagnostics.push(...explainYamlErrors(source, raw));
    return { diagnostics };
  }

  const top = yamlDoc.contents;
  if (top === null) {
    diagnostics.push({ severity: "error", message: "内容が空です。`root:` を書いてください。" });
    return { diagnostics };
  }
  if (!isMap(top)) {
    diagnostics.push({ severity: "error", message: "トップレベルは `direction:` と `root:` を持つマップにしてください。", line: lineOf(top) });
    return { diagnostics };
  }

  let direction: Direction = "right";
  let skin: SkinName | undefined;
  let mode: ModeName | undefined;
  let corner: CornerName | undefined;
  let highlightRoot: boolean | undefined;
  let rootYaml: YamlNode | null = null;

  for (const pair of top.items) {
    const key = isScalar(pair.key) ? String(pair.key.value) : "";
    const value = pair.value as YamlNode | null;
    if (!TOP_KEYS.has(key)) {
      diagnostics.push({ severity: "warning", message: `不明なキー \`${key}\` は無視されます。`, line: lineOf(pair.key as YamlNode) });
      continue;
    }
    if (key === "direction") {
      const v = isScalar(value) ? String(value.value) : "";
      if (v === "right" || v === "down") direction = v;
      else {
        diagnostics.push({ severity: "warning", message: `direction は right / down のいずれかです（\`${v}\` は無視）。`, line: lineOf(value) });
      }
    } else if (key === "highlightRoot") {
      if (value === null || (isScalar(value) && value.value === null)) continue; // still being typed
      if (isScalar(value) && typeof value.value === "boolean") highlightRoot = value.value;
      else {
        const v = isScalar(value) ? String(value.value) : "";
        diagnostics.push({
          severity: "warning",
          message: `highlightRoot は true / false のいずれかです（\`${v}\` は無視して既定の設定で描画）。`,
          line: lineOf(value),
        });
      }
    } else if (key === "skin" || key === "mode" || key === "corner") {
      if (value === null || (isScalar(value) && value.value === null)) continue; // still being typed
      const v = isScalar(value) ? String(value.value) : "";
      const [allowed, label]: [readonly string[], string] =
        key === "skin" ? [SKIN_NAMES, "スキン"] : key === "mode" ? [MODE_NAMES, "モード"] : [CORNER_NAMES, "角の形"];
      if (!allowed.includes(v)) {
        diagnostics.push({
          severity: "warning",
          message: `${key} は ${allowed.join(" / ")} のいずれかです（\`${v}\` は無視して既定の${label}で描画）。`,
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
    diagnostics.push({ severity: "error", message: "`root:` がありません。" });
    return { diagnostics };
  }

  const root = convertNode(rootYaml, "root", diagnostics, lineOf);
  if (!root) return { diagnostics };

  if (root.hidden) {
    diagnostics.push({ severity: "warning", message: "`root` に `hidden: true` は指定できません（無視して描画します）。", line: root.line });
    root.hidden = false;
  }

  return { doc: { direction, skin, mode, corner, highlightRoot, root }, diagnostics };
}

function convertNode(
  y: YamlNode | null,
  path: string,
  diagnostics: Diagnostic[],
  lineOf: (n: YamlNode | null | undefined) => number | undefined,
): PyramidNode | undefined {
  const line = lineOf(y);
  if (!isMap(y)) {
    diagnostics.push({
      severity: "error",
      message: `${path}: ノードは \`issue\` / \`message\` などを持つマップで書いてください。`,
      line,
    });
    return undefined;
  }

  const node: PyramidNode = { hidden: false, children: [], line };

  for (const pair of y.items) {
    const key = isScalar(pair.key) ? String(pair.key.value) : "";
    const value = pair.value as YamlNode | null;
    if (!NODE_KEYS.has(key)) {
      diagnostics.push({ severity: "warning", message: `${path}: 不明なキー \`${key}\` は無視されます。`, line: lineOf(pair.key as YamlNode) });
      continue;
    }
    switch (key) {
      case "issue":
      case "message": {
        if (value === null || (isScalar(value) && value.value === null)) break; // `message:` written but empty yet
        if (!isScalar(value)) {
          diagnostics.push({ severity: "warning", message: `${path}.${key}: 文字列で書いてください。`, line: lineOf(value) });
          break;
        }
        // Keep leading indentation inside the text (e.g. a full-width space); drop only blank lines before it.
        const text = String(value.value).replace(/^(?:[ \t]*\r?\n)+/, "").trimEnd();
        if (text) node[key] = text;
        break;
      }
      case "hidden": {
        if (isScalar(value) && typeof value.value === "boolean") node.hidden = value.value;
        else diagnostics.push({ severity: "warning", message: `${path}.hidden: true / false で書いてください。`, line: lineOf(value) });
        break;
      }
      case "children": {
        if (value === null || (isScalar(value) && value.value === null)) break; // `children:` being typed
        if (!isSeq(value)) {
          diagnostics.push({ severity: "error", message: `${path}.children: \`- \` で始まるリストで書いてください。`, line: lineOf(value) });
          break;
        }
        value.items.forEach((item, i) => {
          const child = convertNode(item as YamlNode | null, `${path}.children[${i}]`, diagnostics, lineOf);
          if (child) node.children.push(child);
        });
        break;
      }
    }
  }

  if (!node.issue && !node.message) {
    diagnostics.push({ severity: "warning", message: `${path}: \`issue\` も \`message\` もありません。`, line });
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
export function explainYamlErrors(source: string, raw: Diagnostic[]): Diagnostic[] {
  const lines = source.split(/\r?\n/);
  const errorLines = new Set(raw.map((d) => d.line));
  const hints: Diagnostic[] = [];
  const covered = new Set<number>();

  // 1. Tabs in indentation (Obsidian's default "Indent using tabs" inserts them on Tab).
  const tabLines = lines.flatMap((l, i) => (/^[ \t]*\t/.test(l) && l.trim() !== "" ? [i + 1] : []));
  if (tabLines.length > 0) {
    const more = tabLines.length > 1 ? `（ほか ${tabLines.length - 1} 行）` : "";
    hints.push({
      severity: "error",
      line: tabLines[0],
      message:
        `インデントにタブ文字が使われています${more}。YAML ではスペースで字下げしてください` +
        `（Obsidian の設定 → エディタ →「タブでインデント」をオフにすると、Tab キーでスペースが入ります）。`,
    });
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
      message:
        `\`${m[3]}: ${m[4]}\` の本文は、キー \`${m[3]}\` より深く字下げしてください` +
        `（行頭にスペース ${keyCol + 2} 個。いまは ${indent} 個）。`,
    });
    covered.add(j + 1);
  });

  const rest = raw.filter((d) => d.line === undefined || !covered.has(d.line));
  return [...hints, ...rest].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
}

function firstLine(s: string): string {
  return s.split("\n")[0];
}
