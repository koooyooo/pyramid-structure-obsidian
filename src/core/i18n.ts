/** Languages for user-facing text. English is the default; Japanese is used when Obsidian is set to Japanese. */
export type Lang = "en" | "ja";

/** Picks a supported language from a locale string such as "ja", "ja-JP" or "en-US". */
export function toLang(locale: string | null | undefined): Lang {
  return locale?.toLowerCase().startsWith("ja") ? "ja" : "en";
}

/** Diagnostics produced while parsing a ```pyramid block. */
export interface ParseMessages {
  yamlSyntax(detail: string): string;
  empty: string;
  topNotMap: string;
  unknownKey(key: string): string;
  badDirection(value: string): string;
  badHighlightRoot(value: string): string;
  /** `what` is "skin" / "mode" / "corner". */
  badChoice(key: "skin" | "mode" | "corner", allowed: readonly string[], value: string): string;
  noRoot: string;
  hiddenRoot: string;
  nodeNotMap(path: string): string;
  nodeUnknownKey(path: string, key: string): string;
  notString(path: string): string;
  hiddenNotBoolean(path: string): string;
  childrenNotList(path: string): string;
  emptyNode(path: string): string;
  tabs(moreLines: number): string;
  blockIndent(key: string, indicator: string, need: number, now: number): string;
}

const EN: ParseMessages = {
  yamlSyntax: (detail) => `YAML syntax error: ${detail}`,
  empty: "The block is empty. Write `root:`.",
  topNotMap: "The top level must be a map with `direction:` and `root:`.",
  unknownKey: (key) => `Unknown key \`${key}\` is ignored.`,
  badDirection: (v) => `direction must be right or down (\`${v}\` is ignored).`,
  badHighlightRoot: (v) => `highlightRoot must be true or false (\`${v}\` is ignored; the setting is used).`,
  badChoice: (key, allowed, v) =>
    `${key} must be one of ${allowed.join(" / ")} (\`${v}\` is ignored; the default ${key} is used).`,
  noRoot: "`root:` is missing.",
  hiddenRoot: "`root` cannot be `hidden: true` (ignored).",
  nodeNotMap: (path) => `${path}: write a node as a map with \`issue\` / \`message\`.`,
  nodeUnknownKey: (path, key) => `${path}: unknown key \`${key}\` is ignored.`,
  notString: (path) => `${path}: write text here.`,
  hiddenNotBoolean: (path) => `${path}.hidden: write true or false.`,
  childrenNotList: (path) => `${path}.children: write a list whose items start with \`- \`.`,
  emptyNode: (path) => `${path}: has neither \`issue\` nor \`message\`.`,
  tabs: (more) =>
    `Tabs are used for indentation${more > 0 ? ` (and on ${more} more line${more > 1 ? "s" : ""})` : ""}. ` +
    `YAML needs spaces (turn off Settings → Editor → "Indent using tabs" so that Tab inserts spaces).`,
  blockIndent: (key, ind, need, now) =>
    `Indent the text of \`${key}: ${ind}\` deeper than the key \`${key}\` (${need} spaces at the start of the line; now ${now}).`,
};

const JA_LABEL = { skin: "スキン", mode: "モード", corner: "角の形" } as const;

const JA: ParseMessages = {
  yamlSyntax: (detail) => `YAML の構文エラー: ${detail}`,
  empty: "内容が空です。`root:` を書いてください。",
  topNotMap: "トップレベルは `direction:` と `root:` を持つマップにしてください。",
  unknownKey: (key) => `不明なキー \`${key}\` は無視されます。`,
  badDirection: (v) => `direction は right / down のいずれかです（\`${v}\` は無視）。`,
  badHighlightRoot: (v) => `highlightRoot は true / false のいずれかです（\`${v}\` は無視して既定の設定で描画）。`,
  badChoice: (key, allowed, v) =>
    `${key} は ${allowed.join(" / ")} のいずれかです（\`${v}\` は無視して既定の${JA_LABEL[key]}で描画）。`,
  noRoot: "`root:` がありません。",
  hiddenRoot: "`root` に `hidden: true` は指定できません（無視して描画します）。",
  nodeNotMap: (path) => `${path}: ノードは \`issue\` / \`message\` などを持つマップで書いてください。`,
  nodeUnknownKey: (path, key) => `${path}: 不明なキー \`${key}\` は無視されます。`,
  notString: (path) => `${path}: 文字列で書いてください。`,
  hiddenNotBoolean: (path) => `${path}.hidden: true / false で書いてください。`,
  childrenNotList: (path) => `${path}.children: \`- \` で始まるリストで書いてください。`,
  emptyNode: (path) => `${path}: \`issue\` も \`message\` もありません。`,
  tabs: (more) =>
    `インデントにタブ文字が使われています${more > 0 ? `（ほか ${more} 行）` : ""}。YAML ではスペースで字下げしてください` +
    `（Obsidian の設定 → エディタ →「タブでインデント」をオフにすると、Tab キーでスペースが入ります）。`,
  blockIndent: (key, ind, need, now) =>
    `\`${key}: ${ind}\` の本文は、キー \`${key}\` より深く字下げしてください（行頭にスペース ${need} 個。いまは ${now} 個）。`,
};

export function parseMessages(lang: Lang = "en"): ParseMessages {
  return lang === "ja" ? JA : EN;
}

const TEMPLATE_EN = [
  "# direction: down          # down (top-down) / right (left-to-right)",
  "# skin: note               # note / slide / minimal / sketch / pen / branch / print",
  "# mode: auto               # auto / light / dark",
  "# corner: auto             # auto / round / square",
  "# highlightRoot: true      # true / false",
  "root:",
  "  issue: Key question",
  "  message: Main conclusion",
  "  children:",
  "    - issue: Supporting question 1",
  "      message: Key point 1",
  "      children:",
  "        - message: Evidence or fact",
  "    - issue: Supporting question 2",
  "      message: Key point 2",
  "      # hidden: true       # Hide this node and its descendants",
  "    - issue: Open question (issue only)",
].join("\n");

const TEMPLATE_JA = [
  "# direction: down          # down（上→下）/ right（左→右）",
  "# skin: note               # note / slide / minimal / sketch / pen / branch / print",
  "# mode: auto               # auto / light / dark",
  "# corner: auto             # auto / round / square",
  "# highlightRoot: true      # true / false",
  "root:",
  "  issue: 中心となる問い",
  "  message: 結論",
  "  children:",
  "    - issue: 論点 1",
  "      message: 主張 1",
  "      children:",
  "        - message: 根拠・ファクト",
  "    - issue: 論点 2",
  "      message: 主張 2",
  "      # hidden: true       # 子孫ごと非表示にする",
  "    - issue: 未回答の問い（issue のみで点線）",
].join("\n");

/** Minimal starter YAML inserted by the "Insert template" command. */
export function pyramidTemplate(lang: Lang = "en"): string {
  return lang === "ja" ? TEMPLATE_JA : TEMPLATE_EN;
}
