export type Direction = "right" | "down";

export const SKIN_NAMES = ["note", "slide", "minimal", "sketch", "pen", "branch", "print"] as const;
/**
 * note: rounded cards / slide: square navy cards, for slides / minimal: no borders, tinted fills and lines /
 * sketch: hand-drawn lines / pen: freehand pen strokes with darker lines / branch: one color per top-level branch / print: black and white only.
 */
export type SkinName = (typeof SKIN_NAMES)[number];

export const MODE_NAMES = ["auto", "light", "dark"] as const;
/** auto: follow the environment (Obsidian's light / dark theme) / light, dark: fixed colors. */
export type ModeName = (typeof MODE_NAMES)[number];

export const CORNER_NAMES = ["auto", "round", "square"] as const;
/** auto: the skin's own corners / round, square: override them (box skins only, not sketch / pen). */
export type CornerName = (typeof CORNER_NAMES)[number];

/** A node as written by the user (after validation). */
export interface PyramidNode {
  issue?: string;
  message?: string;
  hidden: boolean;
  children: PyramidNode[];
  /** 1-based source line of the node, when known. */
  line?: number;
}

export interface PyramidDoc {
  direction: Direction;
  /** Skin written in the block; undefined means "use the plugin default". */
  skin?: SkinName;
  /** Color mode written in the block; undefined means "use the plugin default". */
  mode?: ModeName;
  /** Corner shape written in the block; undefined means "use the plugin default". */
  corner?: CornerName;
  /** Whether the root is emphasized (accent color, thicker border); undefined means "use the plugin default". */
  highlightRoot?: boolean;
  root: PyramidNode;
}

export type Severity = "error" | "warning";

export interface Diagnostic {
  severity: Severity;
  message: string;
  /** 1-based line in the code block, when known. */
  line?: number;
}

export interface ParseResult {
  /** Undefined when the input could not be turned into a drawable tree. */
  doc?: PyramidDoc;
  diagnostics: Diagnostic[];
}

/** Concrete colors (no CSS variables) so the SVG renders identically when exported. */
export interface Theme {
  background: string;
  nodeFill: string;
  nodeStroke: string;
  issueFill: string;
  issueText: string;
  /** Color of the "Q" label in front of an issue. */
  issueLabel: string;
  messageText: string;
  mutedText: string;
  accent: string;
  edge: string;
  fontFamily: string;
  /** Per-branch colors (skin: branch). Each top-level branch and its descendants use one, in order. */
  branchColors?: string[];
}

/** Returns the rendered width in px of `text` drawn with CSS font shorthand `font`. */
export type MeasureText = (text: string, font: string) => number;
