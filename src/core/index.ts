import { layoutPyramid } from "./layout";
import { parsePyramid } from "./parse";
import type { Lang } from "./i18n";
import { renderSvg } from "./render";
import { applyCorner, PALETTES, resolveSkin } from "./skin";
import type { CornerName, Diagnostic, MeasureText, ModeName, SkinName, Theme } from "./types";

export * from "./types";
export { parseMessages, pyramidTemplate, toLang, type Lang, type ParseMessages } from "./i18n";
export { parsePyramid, quoteLeadingWikiLinks } from "./parse";
export { layoutPyramid, METRICS } from "./layout";
export { renderSvg, type RenderSvgOptions } from "./render";
export {
  applyCorner,
  BRANCH_COLORS,
  branchTheme,
  isDarkColor,
  mixColor,
  PALETTES,
  resolveSkin,
  ROUND_RADIUS,
  SKIN_STYLES,
  type Palette,
  type SkinStyle,
} from "./skin";
export { wrapText, tokenize } from "./wrap";
export { lineSpans, parseWikiLinks, type InlineLink, type RichText, type Span } from "./links";

/** Environment colors outside Obsidian (tests, CLI): the fixed light palette. */
export const LIGHT_THEME: Theme = {
  ...PALETTES.base.light,
  fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', 'Segoe UI', sans-serif",
};

export interface RenderOptions {
  /** Language of diagnostics. Default: en. */
  lang?: Lang;
  /** Colors of the environment (the Obsidian theme), used by mode: auto. */
  theme: Theme;
  /** Skin used when the block does not name one. Default: note. */
  defaultSkin?: SkinName;
  /** Forces a skin regardless of the block (e.g. a dedicated export skin). */
  skin?: SkinName;
  /** Mode used when the block does not name one. Default: auto. */
  defaultMode?: ModeName;
  /** Forces a mode regardless of the block (e.g. a dedicated export mode). */
  mode?: ModeName;
  /** Corner shape when the block does not name one. Default: auto (the skin's own). */
  defaultCorner?: CornerName;
  /** Emphasize the root when the block does not say. Default: true. */
  defaultHighlightRoot?: boolean;
  measure: MeasureText;
  showHiddenBadges: boolean;
}

export interface RenderResult {
  /** Undefined when nothing could be drawn. */
  svg?: string;
  width: number;
  height: number;
  /** Horizontal centre of the root node, to bring the conclusion into view when the diagram is wider than its container. */
  rootCenterX: number;
  /** The skin and mode actually used. */
  skin: SkinName;
  mode: ModeName;
  diagnostics: Diagnostic[];
}

/** One-shot: YAML source → SVG string + diagnostics. */
export function renderPyramid(source: string, opts: RenderOptions): RenderResult {
  const { doc, diagnostics } = parsePyramid(source, opts.lang);
  const skin = opts.skin ?? doc?.skin ?? opts.defaultSkin ?? "note";
  const mode = opts.mode ?? doc?.mode ?? opts.defaultMode ?? "auto";
  if (!doc) return { width: 0, height: 0, rootCenterX: 0, skin, mode, diagnostics };
  const resolved = resolveSkin(skin, mode, opts.theme);
  const theme = resolved.theme;
  const style = applyCorner(resolved.style, doc.corner ?? opts.defaultCorner ?? "auto");
  const layout = layoutPyramid(doc, opts.measure, {
    showHiddenBadges: opts.showHiddenBadges,
    fontFamily: theme.fontFamily,
  });
  return {
    svg: renderSvg(layout, theme, style, { highlightRoot: doc.highlightRoot ?? opts.defaultHighlightRoot ?? true }),
    width: layout.width,
    height: layout.height,
    rootCenterX: layout.root.x + layout.root.w / 2,
    skin,
    mode,
    diagnostics,
  };
}

/**
 * Rough width estimate for environments without a canvas (tests, CLI):
 * full-width characters = 1em, others ≈ 0.6em.
 */
export const approxMeasure: MeasureText = (text, font) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 14);
  let w = 0;
  for (const ch of text) {
    // Latin-1 and half-width katakana are narrow; everything else counts as full width.
    const c = ch.codePointAt(0) ?? 0;
    w += c <= 0xff || (c >= 0xff61 && c <= 0xff9f) ? 0.6 : 1;
  }
  return w * size;
};
