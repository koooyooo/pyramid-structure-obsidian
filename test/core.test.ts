import { describe, expect, it } from "vitest";
import {
  approxMeasure,
  layoutPyramid,
  LIGHT_THEME,
  parsePyramid,
  pyramidTemplate,
  renderPyramid,
  isDarkColor,
  PALETTES,
  BRANCH_COLORS,
  mixColor,
  tokenize,
  parseWikiLinks,
  lineSpans,
  quoteLeadingWikiLinks,
  wrapText,
  toLang,
  type Theme,
} from "../src/core";

const SAMPLE = `direction: right
root:
  issue: この投資を実行すべきか
  message: 今実行すべき
  children:
    - issue: 市場は魅力的か
      message: 年率15%で伸びている
      children:
        - message: 調査会社Xのレポート（2025）
    - issue: 勝てるのか
      message: 既存顧客基盤で優位に立てる
    - issue: 海外展開は可能か
      message: 2年目以降に検討
      hidden: true
`;

const opts = { fontFamily: "sans-serif", showHiddenBadges: true };

describe("parsePyramid", () => {
  it("parses issue / message / children / hidden", () => {
    const { doc, diagnostics } = parsePyramid(SAMPLE);
    expect(diagnostics).toEqual([]);
    expect(doc?.root.issue).toBe("この投資を実行すべきか");
    expect(doc?.root.children).toHaveLength(3);
    expect(doc?.root.children[0].children[0].message).toBe("調査会社Xのレポート（2025）");
    expect(doc?.root.children[2].hidden).toBe(true);
    expect(doc?.root.children[1].line).toBe(10);
  });

  it("reports YAML syntax errors with a line and returns no doc", () => {
    const { doc, diagnostics } = parsePyramid("root:\n  message: a\n   - broken: [");
    expect(doc).toBeUndefined();
    expect(diagnostics[0].severity).toBe("error");
    expect(diagnostics[0].line).toBeGreaterThan(0);
  });

  it("tolerates keys that are still being typed", () => {
    const { doc, diagnostics } = parsePyramid("root:\n  message: a\n  children:\n");
    expect(doc?.root.message).toBe("a");
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  });

  it("ignores hidden on root with a warning", () => {
    const { doc, diagnostics } = parsePyramid("root:\n  message: a\n  hidden: true\n");
    expect(doc?.root.hidden).toBe(false);
    expect(diagnostics.some((d) => d.message.includes("hidden"))).toBe(true);
  });

  it("requires root", () => {
    expect(parsePyramid("direction: right\n").doc).toBeUndefined();
  });

  it("keeps drawable siblings when one child is malformed", () => {
    const { doc, diagnostics } = parsePyramid("root:\n  message: a\n  children:\n    - just a string\n    - message: b\n");
    expect(doc?.root.children.map((c) => c.message)).toEqual(["b"]);
    expect(diagnostics.some((d) => d.severity === "error")).toBe(true);
  });
});

describe("YAML error hints", () => {
  const T = "\t";

  it("explains tab indentation instead of raw parser errors", () => {
    const { doc, diagnostics } = parsePyramid(`root:\n  message: |\n${T}一行目\n${T}二行目\n`, "ja");
    expect(doc).toBeUndefined();
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({ severity: "error", line: 3 });
    expect(diagnostics[0].message).toContain("タブ");
    expect(diagnostics[0].message).toContain("ほか 1 行");
  });

  it("explains a block scalar indented no deeper than its key, in a child list", () => {
    const { diagnostics } = parsePyramid("root:\n  message: a\n  children:\n    - message: |\n      一行目\n      二行目\n", "ja");
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({ severity: "error", line: 5 });
    expect(diagnostics[0].message).toContain("スペース 8 個");
    expect(diagnostics[0].message).toContain("いまは 6 個");
  });

  it("accepts correctly indented block scalars and keeps their line breaks", () => {
    const { doc, diagnostics } = parsePyramid("root:\n  message: a\n  children:\n    - message: |\n        一行目\n        二行目\n");
    expect(diagnostics).toEqual([]);
    expect(doc?.root.children[0].message).toBe("一行目\n二行目");
  });

  it("keeps other syntax errors as they are", () => {
    const { diagnostics } = parsePyramid("root:\n  message: a\n   - broken: [", "ja");
    expect(diagnostics.length).toBeGreaterThan(0);
    expect(diagnostics.every((d) => d.message.startsWith("YAML の構文エラー"))).toBe(true);
    const en = parsePyramid("root:\n  message: a\n   - broken: [");
    expect(en.diagnostics.every((d) => d.message.startsWith("YAML syntax error"))).toBe(true);
  });
});

describe("wrapText", () => {
  it("keeps a full-width space at the start of a written line, not on wrapped lines", () => {
    expect(wrapText("　字下げ\n二行目", 500, "14px x", approxMeasure)).toEqual(["　字下げ", "二行目"]);
    const wrapped = wrapText("あいうえお　かきくけこ", 70, "14px x", approxMeasure);
    expect(wrapped.slice(1).every((l) => !l.startsWith("　"))).toBe(true);
  });

  it("keeps a leading full-width space through parsing", () => {
    expect(parsePyramid("root:\n  message: |\n    　字下げ\n").doc?.root.message).toBe("　字下げ");
  });

  it("keeps closing punctuation off the line start", () => {
    const tokens = tokenize("市場が伸びている。");
    expect(tokens[tokens.length - 1]).toBe("る。");
  });

  it("keeps latin words intact", () => {
    expect(tokenize("ARR 10M達成")).toContain("ARR ");
  });

  it("wraps within max width", () => {
    const lines = wrapText("あいうえおかきくけこさしすせそ", 70, "14px x", approxMeasure);
    expect(lines.every((l) => approxMeasure(l, "14px x") <= 70)).toBe(true);
    expect(lines.join("")).toBe("あいうえおかきくけこさしすせそ");
  });

  it("hard-breaks a token longer than the width", () => {
    const lines = wrapText("supercalifragilistic", 50, "14px x", approxMeasure);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join("")).toBe("supercalifragilistic");
  });

  it("avoids a single character alone on the last line", () => {
    const lines = wrapText("あいうえおかきくけこさ", 140, "14px x", approxMeasure);
    // 10 full-width chars fit per line; without the rule "さ" would be alone.
    expect(lines).toEqual(["あいうえおかきくけ", "こさ"]);
  });

  it("keeps explicit newlines", () => {
    expect(wrapText("a\nb", 500, "14px x", approxMeasure)).toEqual(["a", "b"]);
  });
});

describe("layoutPyramid", () => {
  const { doc } = parsePyramid(SAMPLE);

  it("excludes hidden nodes and counts them on the parent", () => {
    const layout = layoutPyramid(doc!, approxMeasure, opts);
    expect(layout.root.children).toHaveLength(2);
    expect(layout.root.hiddenCount).toBe(1);
    expect(layout.root.badgeH).toBeGreaterThan(0);
  });

  it("omits badges when exporting", () => {
    const layout = layoutPyramid(doc!, approxMeasure, { ...opts, showHiddenBadges: false });
    expect(layout.root.badgeH).toBe(0);
  });

  it("widens a short node enough to fit its hidden badge", () => {
    const shortDoc = parsePyramid("direction: right\nroot:\n  message: A\n  children:\n    - message: B\n      hidden: true\n").doc!;
    const shown = layoutPyramid(shortDoc, approxMeasure, opts);
    const hidden = layoutPyramid(shortDoc, approxMeasure, { ...opts, showHiddenBadges: false });
    const badgeW = approxMeasure("+1 hidden", "400 11px sans-serif");
    expect(shown.root.w).toBeGreaterThanOrEqual(Math.ceil(badgeW) + 24);
    expect(hidden.root.w).toBeLessThan(shown.root.w);
  });

  it("gives every node in a column the same width and x", () => {
    const layout = layoutPyramid(doc!, approxMeasure, opts);
    const col1 = layout.all.filter((n) => n.depth === 1);
    expect(new Set(col1.map((n) => n.w)).size).toBe(1);
    expect(new Set(col1.map((n) => n.x)).size).toBe(1);
  });

  it("never overlaps nodes in the same column", () => {
    const layout = layoutPyramid(doc!, approxMeasure, opts);
    for (const depth of [1, 2]) {
      const col = layout.all.filter((n) => n.depth === depth).sort((a, b) => a.y - b.y);
      for (let i = 1; i < col.length; i++) expect(col[i].y).toBeGreaterThanOrEqual(col[i - 1].y + col[i - 1].h);
    }
  });

  it("fits inside the canvas", () => {
    const layout = layoutPyramid(doc!, approxMeasure, opts);
    for (const n of layout.all) {
      expect(n.x + n.w).toBeLessThanOrEqual(layout.width);
      expect(n.y + n.h).toBeLessThanOrEqual(layout.height);
    }
  });
});

describe("layoutPyramid (direction: down)", () => {
  const { doc, diagnostics } = parsePyramid(SAMPLE.replace("direction: right", "direction: down"));

  it("accepts direction: down without warnings", () => {
    expect(diagnostics).toEqual([]);
    expect(doc?.direction).toBe("down");
  });

  it("gives every node in a row the same height and y, below its parent", () => {
    const layout = layoutPyramid(doc!, approxMeasure, opts);
    expect(layout.direction).toBe("down");
    const row1 = layout.all.filter((n) => n.depth === 1);
    expect(new Set(row1.map((n) => n.h)).size).toBe(1);
    expect(new Set(row1.map((n) => n.y)).size).toBe(1);
    expect(row1[0].y).toBeGreaterThan(layout.root.y + layout.root.h);
  });

  it("never overlaps nodes in the same row", () => {
    const layout = layoutPyramid(doc!, approxMeasure, opts);
    for (const depth of [1, 2]) {
      const row = layout.all.filter((n) => n.depth === depth).sort((a, b) => a.x - b.x);
      for (let i = 1; i < row.length; i++) expect(row[i].x).toBeGreaterThanOrEqual(row[i - 1].x + row[i - 1].w);
    }
  });

  it("centres a parent over its children and fits inside the canvas", () => {
    const layout = layoutPyramid(doc!, approxMeasure, opts);
    const kids = layout.root.children;
    const mid = (kids[0].x + kids[0].w / 2 + kids[kids.length - 1].x + kids[kids.length - 1].w / 2) / 2;
    expect(layout.root.x + layout.root.w / 2).toBeCloseTo(mid, 5);
    for (const n of layout.all) {
      expect(n.x + n.w).toBeLessThanOrEqual(layout.width);
      expect(n.y + n.h).toBeLessThanOrEqual(layout.height);
    }
  });

  it("draws vertical elbow edges", () => {
    const { svg } = renderPyramid(SAMPLE.replace("direction: right", "direction: down"), {
      theme: LIGHT_THEME,
      measure: approxMeasure,
      showHiddenBadges: true,
    });
    expect(svg).toMatch(/<path d="M[\d.]+ [\d.]+V[\d.]+H[\d.]+V[\d.]+"\/>/);
  });
});

describe("renderPyramid", () => {
  it("produces an SVG with escaped text and no hidden content", () => {
    const { svg } = renderPyramid(SAMPLE.replace("今実行すべき", "A < B & C"), {
      theme: LIGHT_THEME,
      measure: approxMeasure,
      showHiddenBadges: false,
    });
    expect(svg).toMatch(/^<svg /);
    expect(svg).toContain("A &lt; B &amp; C");
    expect(svg).not.toContain("海外展開");
    expect(svg).not.toContain("hidden");
  });
});

describe("skins", () => {
  const DARK: Theme = { ...LIGHT_THEME, background: "#1e1e1e", nodeFill: "#1e1e1e", messageText: "#dddddd" };
  const render = (src: string, extra: { defaultSkin?: "note" | "slide" | "minimal"; skin?: "note" | "slide" | "minimal" } = {}) =>
    renderPyramid(src, { theme: DARK, measure: approxMeasure, showHiddenBadges: true, ...extra });

  it("parses skin and warns on unknown values", () => {
    expect(parsePyramid("skin: slide\nroot:\n  message: a\n").doc?.skin).toBe("slide");
    const bad = parsePyramid("skin: fancy\nroot:\n  message: a\n");
    expect(bad.doc?.skin).toBeUndefined();
    expect(bad.diagnostics[0]).toMatchObject({ severity: "warning", line: 1 });
    expect(parsePyramid("skin:\nroot:\n  message: a\n").diagnostics).toEqual([]);
  });

  it("resolves block skin over the default, and a forced skin over both", () => {
    const src = "skin: minimal\nroot:\n  message: a\n";
    expect(render("root:\n  message: a\n").skin).toBe("note");
    expect(render("root:\n  message: a\n", { defaultSkin: "slide" }).skin).toBe("slide");
    expect(render(src, { defaultSkin: "slide" }).skin).toBe("minimal");
    expect(render(src, { skin: "slide" }).skin).toBe("slide");
  });

  it("slide in auto mode picks its navy palette matching the environment's brightness", () => {
    expect(render(SAMPLE, { skin: "slide" }).svg).toContain(`fill="${PALETTES.slide.dark.background}"`);
    const light = renderPyramid(SAMPLE, { theme: LIGHT_THEME, measure: approxMeasure, showHiddenBadges: true, skin: "slide" });
    expect(light.svg).toContain(`fill="${PALETTES.slide.light.background}"`);
    expect(light.svg).not.toContain(`rx="6"`);
  });

  it("note follows the environment theme with rounded boxes", () => {
    const { svg } = render(SAMPLE);
    expect(svg).toContain(`fill="#1e1e1e"`);
    expect(svg).toContain(`rx="6"`);
  });

  it("minimal fills nodes with a tint but draws no borders, and keeps the same layout size", () => {
    const minimal = render(SAMPLE, { skin: "minimal" });
    const note = render(SAMPLE);
    expect(minimal.svg).toContain(`fill="${DARK.issueFill}"`);
    expect(minimal.svg).not.toMatch(/<rect [^>]*stroke=/);
    expect([minimal.width, minimal.height]).toEqual([note.width, note.height]);
  });

  it("minimal leaves an open question (issue only) unfilled", () => {
    const { svg } = render("root:\n  issue: q\n", { skin: "minimal" });
    expect(svg).not.toMatch(/<rect x=/);
    expect(svg).toContain(`stroke-dasharray`);
  });
});

describe("sketch / branch / print skins", () => {
  const render = (src: string, skin: "note" | "sketch" | "pen" | "branch" | "print", mode?: "light" | "dark") =>
    renderPyramid(src, { theme: LIGHT_THEME, measure: approxMeasure, showHiddenBadges: true, skin, mode });
  const BRANCHES = `root:
  message: r
  children:
    - message: a
      children:
        - message: a1
    - message: b
`;

  it("keeps the layout size of note", () => {
    const note = render(SAMPLE, "note");
    for (const skin of ["sketch", "pen", "branch", "print"] as const) {
      const r = render(SAMPLE, skin);
      expect([r.width, r.height]).toEqual([note.width, note.height]);
    }
  });

  it("sketch draws wobbly curves, the same way every time", () => {
    const a = render(SAMPLE, "sketch").svg!;
    expect(a).toContain("Q");
    expect(a).not.toMatch(/<rect x=/);
    expect(a).toContain("Klee");
    expect(render(SAMPLE, "sketch").svg).toBe(a);
  });

  it("pen draws one wavy stroke per border, darker than sketch's lines, the same way every time", () => {
    const pen = render(SAMPLE, "pen").svg!;
    expect(pen).toBe(render(SAMPLE, "pen").svg);
    expect(pen).not.toMatch(/<rect x=/);
    expect(pen).toContain("Klee");
    // Darker lines: the text color thinned toward the background, instead of the faint border color.
    const ink = mixColor(LIGHT_THEME.messageText, LIGHT_THEME.background, 0.6);
    expect(pen).toContain(`stroke="${ink}"`);
    expect(pen).not.toContain(`stroke="${LIGHT_THEME.nodeStroke}"`);
    // Fill and border share one closed outline.
    const fill = /<path d="([^"]+Z)" fill="#ffffff"\/>/.exec(pen)![1];
    expect(pen).toContain(`<path d="${fill}" fill="none"`);
  });

  it("branch colors each top-level branch, its descendants and its edges alike", () => {
    const svg = render(BRANCHES, "branch").svg!;
    const [c0, c1] = BRANCH_COLORS.light;
    // a, a1, the last leg of the root → a edge and the a → a1 edge; the trunk out of the root stays neutral.
    expect(svg.match(new RegExp(`stroke="${c0}"`, "g"))?.length).toBe(4);
    expect(svg.match(new RegExp(`stroke="${c1}"`, "g"))?.length).toBe(2); // b and the last leg into it
    expect(render(BRANCHES, "branch", "dark").svg).toContain(BRANCH_COLORS.dark[0]);
  });

  it("print uses black and white only, in either mode", () => {
    const light = render(SAMPLE, "print").svg!;
    const colors = new Set(light.match(/#[0-9a-f]{6}/g));
    for (const c of colors) expect(Object.values(PALETTES.print.light)).toContain(c);
    expect(light).toContain(`fill="#ffffff"`);
    expect(render(SAMPLE, "print", "dark").svg).toContain(`fill="#000000"`);
  });

  it("mixes colors for the branch tint", () => {
    expect(mixColor("#ffffff", "#000000", 0.5)).toBe("#808080");
    expect(mixColor("rgb(255, 0, 0)", "#ffffff", 0)).toBe("#ffffff");
  });
});

describe("corner", () => {
  type Skin = "note" | "slide" | "minimal" | "sketch" | "pen" | "branch" | "print";
  const render = (src: string, skin: Skin, defaultCorner?: "auto" | "round" | "square") =>
    renderPyramid(src, { theme: LIGHT_THEME, measure: approxMeasure, showHiddenBadges: true, skin, defaultCorner }).svg!;
  const rounded = /rx="6"/;

  it("parses corner and warns on unknown values", () => {
    expect(parsePyramid("corner: square\nroot:\n  message: a\n").doc?.corner).toBe("square");
    const bad = parsePyramid("corner: soft\nroot:\n  message: a\n", "ja");
    expect(bad.doc?.corner).toBeUndefined();
    expect(bad.diagnostics[0]).toMatchObject({ severity: "warning", line: 1 });
    expect(bad.diagnostics[0].message).toContain("角の形");
  });

  it("auto keeps each skin's own corners", () => {
    expect(render(SAMPLE, "note")).toMatch(rounded);
    expect(render(SAMPLE, "slide")).not.toMatch(rounded);
  });

  it("square and round override box skins", () => {
    expect(render(SAMPLE, "note", "square")).not.toMatch(rounded);
    expect(render(SAMPLE, "branch", "square")).not.toMatch(rounded);
    expect(render(SAMPLE, "slide", "round")).toMatch(rounded);
    expect(render(SAMPLE, "print", "round")).toMatch(rounded);
  });

  it("lets the block override the default, and leaves minimal / sketch / pen alone", () => {
    expect(render(`corner: round\n${SAMPLE}`, "slide", "square")).toMatch(rounded);
    for (const skin of ["minimal", "sketch", "pen"] as const) {
      expect(render(SAMPLE, skin, "round")).toBe(render(SAMPLE, skin));
    }
  });
});

describe("highlightRoot", () => {
  const render = (src: string, extra: { defaultHighlightRoot?: boolean; skin?: "note" | "minimal" | "print" } = {}) =>
    renderPyramid(src, { theme: LIGHT_THEME, measure: approxMeasure, showHiddenBadges: true, ...extra }).svg!;
  const accentStroke = `stroke="${LIGHT_THEME.accent}"`;

  it("parses true / false and warns on other values", () => {
    expect(parsePyramid("highlightRoot: false\nroot:\n  message: a\n").doc?.highlightRoot).toBe(false);
    expect(parsePyramid("root:\n  message: a\n").doc?.highlightRoot).toBeUndefined();
    expect(parsePyramid("highlightRoot:\nroot:\n  message: a\n").diagnostics).toEqual([]);
    const bad = parsePyramid("highlightRoot: maybe\nroot:\n  message: a\n");
    expect(bad.doc?.highlightRoot).toBeUndefined();
    expect(bad.diagnostics[0]).toMatchObject({ severity: "warning", line: 1 });
  });

  it("emphasizes the root by default, and draws it like other nodes when off", () => {
    expect(render(SAMPLE)).toContain(`${accentStroke} stroke-width="2"`);
    const off = render(SAMPLE, { defaultHighlightRoot: false });
    expect(off).not.toContain(accentStroke);
    expect(off).not.toContain(`stroke-width="2"`);
    expect(render(SAMPLE, { skin: "minimal", defaultHighlightRoot: false })).not.toContain(`stroke-width="4"`);
  });

  it("lets the block override the default", () => {
    expect(render(`highlightRoot: false\n${SAMPLE}`)).not.toContain(accentStroke);
    expect(render(`highlightRoot: true\n${SAMPLE}`, { defaultHighlightRoot: false })).toContain(accentStroke);
  });
});

describe("modes", () => {
  const DARK: Theme = { ...LIGHT_THEME, background: "rgb(30, 30, 30)", nodeFill: "rgb(30, 30, 30)", accent: "rgb(1, 2, 3)" };
  const render = (src: string, extra: Record<string, string> = {}) =>
    renderPyramid(src, { theme: DARK, measure: approxMeasure, showHiddenBadges: true, ...extra });

  it("parses mode and warns on unknown values", () => {
    expect(parsePyramid("mode: dark\nroot:\n  message: a\n").doc?.mode).toBe("dark");
    const bad = parsePyramid("mode: sepia\nroot:\n  message: a\n");
    expect(bad.doc?.mode).toBeUndefined();
    expect(bad.diagnostics[0]).toMatchObject({ severity: "warning", line: 1 });
  });

  it("resolves block mode over the default, and a forced mode over both", () => {
    expect(render("root:\n  message: a\n").mode).toBe("auto");
    expect(render("root:\n  message: a\n", { defaultMode: "dark" }).mode).toBe("dark");
    expect(render("mode: light\nroot:\n  message: a\n", { defaultMode: "dark" }).mode).toBe("light");
    expect(render("mode: light\nroot:\n  message: a\n", { mode: "dark" }).mode).toBe("dark");
  });

  it("auto keeps the environment's colors; light / dark use fixed palettes for every skin", () => {
    expect(render(SAMPLE).svg).toContain("rgb(1, 2, 3)");
    for (const skin of ["note", "minimal"]) {
      const light = render(SAMPLE, { skin, mode: "light" }).svg!;
      expect(light).toContain(`fill="${PALETTES.base.light.background}"`);
      expect(light).not.toContain("rgb(");
      expect(render(SAMPLE, { skin, mode: "dark" }).svg).toContain(`fill="${PALETTES.base.dark.background}"`);
    }
    expect(render(SAMPLE, { skin: "slide", mode: "light" }).svg).toContain(`fill="${PALETTES.slide.light.background}"`);
  });

  it("detects dark colors in hex and rgb() forms", () => {
    expect(isDarkColor("#1e1e1e")).toBe(true);
    expect(isDarkColor("#fff")).toBe(false);
    expect(isDarkColor("rgb(30, 30, 30)")).toBe(true);
    expect(isDarkColor("rgba(250, 250, 250, 1)")).toBe(false);
    expect(isDarkColor("var(--x)")).toBe(false);
  });
});

describe("wikilinks", () => {
  it("shows the label Obsidian shows and records where the link is", () => {
    expect(parseWikiLinks("see [[Note]] now")).toEqual({ text: "see Note now", links: [{ start: 4, end: 8, target: "Note" }] });
    expect(parseWikiLinks("[[Note|別名]]").text).toBe("別名");
    expect(parseWikiLinks("[[Note#見出し]]").text).toBe("Note > 見出し");
    expect(parseWikiLinks("[[#見出し]]").text).toBe("見出し");
    expect(parseWikiLinks("![[img.png]]")).toEqual({ text: "img.png", links: [{ start: 0, end: 7, target: "img.png" }] });
    expect(parseWikiLinks("[[]] and [x]").links).toEqual([]);
  });

  it("splits wrapped lines into link runs, including a link broken across lines", () => {
    const rich = parseWikiLinks("前置き[[長いノート名|リンク部分]]後ろ");
    const spans = lineSpans(rich, ["前置きリン", "ク部分後ろ"]);
    expect(spans).toEqual([
      [{ text: "前置き" }, { text: "リン", href: "長いノート名" }],
      [{ text: "ク部分", href: "長いノート名" }, { text: "後ろ" }],
    ]);
  });

  it("renders links as tspans with data-href and wraps by the label, not the raw syntax", () => {
    const src = "direction: right\nroot:\n  issue: \"[[問い]]は？\"\n  message: \"[[調査レポート|レポート]]によれば A & B\"\n";
    const { svg } = renderPyramid(src, { theme: LIGHT_THEME, measure: approxMeasure, showHiddenBadges: true });
    expect(svg).toContain(`<tspan class="pyramid-link" data-href="調査レポート"`);
    expect(svg).toContain(`>レポート</tspan>によれば A &amp; B</text>`);
    expect(svg).toContain(`data-href="問い"`);
    expect(svg).not.toContain("[[");
  });
});

describe("wikilinks at the start of a YAML value", () => {
  it("reads `message: [[Note]] ...` as text instead of a YAML list", () => {
    const { doc, diagnostics } = parsePyramid(
      "root:\n  issue: [[問い]]\n  message: [[Note|別名]] は重要\n  children:\n    - message: ![[img.png]] it's here\n",
    );
    expect(diagnostics).toEqual([]);
    expect(doc?.root.issue).toBe("[[問い]]");
    expect(doc?.root.message).toBe("[[Note|別名]] は重要");
    expect(doc?.root.children[0].message).toBe("![[img.png]] it's here");
    expect(doc?.root.children[0].line).toBe(5);
  });

  it("leaves quoted values and other keys alone", () => {
    expect(quoteLeadingWikiLinks(`  message: "[[a]]"\n  other: [[a]]`)).toBe(`  message: "[[a]]"\n  other: [[a]]`);
  });
});

describe("direction default", () => {
  it("is down when direction is omitted", () => {
    const { doc, diagnostics } = parsePyramid("root:\n  message: A\n");
    expect(diagnostics).toEqual([]);
    expect(doc?.direction).toBe("down");
  });
});

describe("diagnostics language", () => {
  it("is English by default and Japanese with lang: ja", () => {
    const src = "root:\n  message: a\n  colour: red\n";
    expect(parsePyramid(src).diagnostics[0].message).toBe("root: unknown key `colour` is ignored.");
    expect(parsePyramid(src, "ja").diagnostics[0].message).toBe("root: 不明なキー `colour` は無視されます。");
  });

  it("explains tabs and block indentation in English", () => {
    const tabs = parsePyramid("root:\n  message: |\n\tone\n\ttwo\n").diagnostics[0].message;
    expect(tabs).toContain("Tabs are used for indentation (and on 1 more line)");
    const indent = parsePyramid("root:\n  message: a\n  children:\n    - message: |\n      one\n      two\n").diagnostics[0].message;
    expect(indent).toContain("8 spaces at the start of the line; now 6");
  });

  it("toLang maps locales to en / ja", () => {
    expect(toLang("ja")).toBe("ja");
    expect(toLang("ja-JP")).toBe("ja");
    expect(toLang("en-gb")).toBe("en");
    expect(toLang(undefined)).toBe("en");
  });

  it("renderPyramid passes lang to the parser", () => {
    const { diagnostics } = renderPyramid("root:\n  message: a\n  colour: red\n", {
      theme: LIGHT_THEME,
      measure: approxMeasure,
      showHiddenBadges: true,
      lang: "ja",
    });
    expect(diagnostics[0].message).toContain("不明なキー");
  });
});

describe("numbers with thousands separators", () => {
  it("keeps 4,900 as one token", () => {
    expect(tokenize("月額 4,900 円")).toContain("4,900 ");
    expect(tokenize("1,100社")).toContain("1,100");
    expect(tokenize("a, b")).toEqual(["a, ", "b"]);
  });
});

describe("pyramidTemplate", () => {
  it("produces valid YAML that renders cleanly in both English and Japanese", () => {
    for (const lang of ["en", "ja"] as const) {
      const yaml = pyramidTemplate(lang);
      const { doc, diagnostics } = parsePyramid(yaml, lang);
      expect(diagnostics).toEqual([]);
      expect(doc?.root.issue).toBeTruthy();
      expect(doc?.root.message).toBeTruthy();
      expect(doc?.root.children).toHaveLength(3);
      expect(doc?.root.children[0].children).toHaveLength(1);
      expect(doc?.root.children[2].issue).toBeTruthy();
      expect(doc?.root.children[2].message).toBeUndefined();
      const rendered = renderPyramid(yaml, {
        theme: LIGHT_THEME,
        measure: approxMeasure,
        showHiddenBadges: true,
        lang,
      });
      expect(rendered.svg).toContain("<svg");
      expect(rendered.diagnostics).toEqual([]);
    }
  });
});
