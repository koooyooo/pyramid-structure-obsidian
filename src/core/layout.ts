import type { Direction, MeasureText, PyramidDoc, PyramidNode } from "./types";
import { lineSpans, parseWikiLinks, type Span } from "./links";
import { wrapText } from "./wrap";

export interface LayoutOptions {
  /** Show "+N hidden" badges (preview). Exports pass false. */
  showHiddenBadges: boolean;
  fontFamily: string;
}

export interface FontSpec {
  size: number;
  weight: number;
  lineHeight: number;
}

export interface LaidOutNode {
  source: PyramidNode;
  depth: number;
  /** Index of the top-level branch (visible child of the root) the node belongs to; -1 for the root. */
  branch: number;
  x: number;
  y: number;
  w: number;
  h: number;
  issueLines: string[];
  messageLines: string[];
  /** The same lines split into link / non-link runs. */
  issueSpans: Span[][];
  messageSpans: Span[][];
  /** Height of the issue band (0 when there is no issue). */
  issueBandH: number;
  messageFont: FontSpec;
  hiddenCount: number;
  badgeH: number;
  isLeaf: boolean;
  children: LaidOutNode[];
}

export interface Layout {
  direction: Direction;
  width: number;
  height: number;
  root: LaidOutNode;
  all: LaidOutNode[];
}

export const METRICS = {
  margin: 16,
  padX: 12,
  padY: 8,
  /** Gap between depths (columns for right, rows for down). */
  columnGap: 56,
  rowGap: 40,
  siblingGap: 14,
  /** Wider gap between siblings laid out side by side (direction: down). */
  siblingGapDown: 16,
  maxTextWidth: 220,
  /** Narrower text in direction: down, where siblings share horizontal space. */
  maxTextWidthDown: 160,
  issueFont: { size: 12, weight: 400, lineHeight: 17 } as FontSpec,
  messageFont: { size: 14, weight: 700, lineHeight: 20 } as FontSpec,
  leafFont: { size: 13, weight: 400, lineHeight: 18 } as FontSpec,
  badgeFont: { size: 11, weight: 400, lineHeight: 16 } as FontSpec,
  /** Width reserved for the "Q" label in the issue band. */
  issueLabelW: 16,
};

export function cssFont(f: FontSpec, family: string): string {
  return `${f.weight} ${f.size}px ${family}`;
}

/**
 * Lays out the visible tree. Depth runs along the main axis (x for right, y for down);
 * siblings are packed along the cross axis. Nodes of the same depth share the main-axis size
 * (and, for down, their width too, so each row reads as a row of equal cards).
 */
export function layoutPyramid(doc: PyramidDoc, measure: MeasureText, opts: LayoutOptions): Layout {
  const M = METRICS;
  const down = doc.direction === "down";
  const maxTextWidth = down ? M.maxTextWidthDown : M.maxTextWidth;
  const all: LaidOutNode[] = [];

  // Pass 1: text wrapping and natural sizes.
  const build = (n: PyramidNode, depth: number, branch: number): LaidOutNode => {
    const visible = n.children.filter((c) => !c.hidden);
    const hiddenCount = n.children.length - visible.length;
    const isLeaf = visible.length === 0 && depth > 0;
    const messageFont = isLeaf ? M.leafFont : M.messageFont;

    const issueFontCss = cssFont(M.issueFont, opts.fontFamily);
    const msgFontCss = cssFont(messageFont, opts.fontFamily);
    // Wikilinks are measured and wrapped as the label they display.
    const issue = n.issue ? parseWikiLinks(n.issue) : undefined;
    const message = n.message ? parseWikiLinks(n.message) : undefined;
    const issueLines = issue ? wrapText(issue.text, maxTextWidth - M.issueLabelW, issueFontCss, measure) : [];
    const messageLines = message ? wrapText(message.text, maxTextWidth, msgFontCss, measure) : [];

    const badgeH = opts.showHiddenBadges && hiddenCount > 0 ? M.badgeFont.lineHeight + 2 : 0;
    const badgeW = badgeH > 0 ? measure(`+${hiddenCount} hidden`, cssFont(M.badgeFont, opts.fontFamily)) : 0;

    const textW = Math.max(
      0,
      badgeW,
      ...issueLines.map((l) => measure(l, issueFontCss) + M.issueLabelW),
      ...messageLines.map((l) => measure(l, msgFontCss)),
    );

    const issueBandH = issueLines.length ? issueLines.length * M.issueFont.lineHeight + M.padY * 1.5 : 0;
    const messageH = messageLines.length ? messageLines.length * messageFont.lineHeight + M.padY * 2 : 0;

    const node: LaidOutNode = {
      source: n,
      depth,
      branch,
      x: 0,
      y: 0,
      w: Math.ceil(textW) + M.padX * 2,
      h: Math.max(issueBandH + messageH + badgeH, 28),
      issueLines,
      messageLines,
      issueSpans: issue ? lineSpans(issue, issueLines) : [],
      messageSpans: message ? lineSpans(message, messageLines) : [],
      issueBandH,
      messageFont,
      hiddenCount,
      badgeH,
      isLeaf,
      children: [],
    };
    all.push(node);
    node.children = visible.map((c, i) => build(c, depth + 1, depth === 0 ? i : branch));
    return node;
  };
  const root = build(doc.root, 0, -1);

  // Axis accessors: "main" follows depth, "cross" packs siblings.
  const mainSize = (n: LaidOutNode) => (down ? n.h : n.w);
  const setMainSize = (n: LaidOutNode, v: number) => (down ? (n.h = v) : (n.w = v));
  const setMainPos = (n: LaidOutNode, v: number) => (down ? (n.y = v) : (n.x = v));
  const crossSize = (n: LaidOutNode) => (down ? n.w : n.h);
  const crossPos = (n: LaidOutNode) => (down ? n.x : n.y);
  const setCrossPos = (n: LaidOutNode, v: number) => (down ? (n.x = v) : (n.y = v));
  const depthGap = down ? M.rowGap : M.columnGap;
  const siblingGap = down ? M.siblingGapDown : M.siblingGap;

  // Pass 2: equal main-axis size per depth, main-axis positions.
  const bandSize: number[] = [];
  const bandW: number[] = [];
  for (const n of all) {
    bandSize[n.depth] = Math.max(bandSize[n.depth] ?? 0, mainSize(n));
    bandW[n.depth] = Math.max(bandW[n.depth] ?? 0, n.w);
  }
  const bandPos: number[] = [];
  let main = M.margin;
  bandSize.forEach((size, d) => {
    bandPos[d] = main;
    main += size + depthGap;
  });
  for (const n of all) {
    if (down) n.w = bandW[n.depth];
    setMainSize(n, bandSize[n.depth]);
    setMainPos(n, bandPos[n.depth]);
  }

  // Pass 3: cross-axis positions. Parents are centred on their children; subtrees never overlap.
  const shift = (n: LaidOutNode, d: number) => {
    setCrossPos(n, crossPos(n) + d);
    n.children.forEach((c) => shift(c, d));
  };
  const place = (n: LaidOutNode, start: number): number => {
    const size = crossSize(n);
    if (n.children.length === 0) {
      setCrossPos(n, start);
      return size;
    }
    let cursor = start;
    for (const c of n.children) cursor += place(c, cursor) + siblingGap;
    const childrenSize = cursor - siblingGap - start;
    if (size >= childrenSize) {
      n.children.forEach((c) => shift(c, (size - childrenSize) / 2));
      setCrossPos(n, start);
      return size;
    }
    const first = n.children[0];
    const last = n.children[n.children.length - 1];
    const center = (crossPos(first) + crossSize(first) / 2 + crossPos(last) + crossSize(last) / 2) / 2;
    setCrossPos(n, Math.min(Math.max(center - size / 2, start), start + childrenSize - size));
    return childrenSize;
  };
  const treeCross = place(root, M.margin);

  const mainExtent = Math.ceil(main - depthGap + M.margin);
  const crossExtent = Math.ceil(treeCross + M.margin * 2);
  return {
    direction: doc.direction,
    width: down ? crossExtent : mainExtent,
    height: down ? mainExtent : crossExtent,
    root,
    all,
  };
}
