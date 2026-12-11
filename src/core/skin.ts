import type { CornerName, ModeName, SkinName, Theme } from "./types";

/** Corner radius of note and branch, also used by corner: round. */
export const ROUND_RADIUS = 6;

/** Shape parameters of a skin. Colors come from the mode; layout is shared by all skins. */
export interface SkinStyle {
  /** Corner radius of node boxes. */
  radius: number;
  /** box: a filled card with a border / bar: no border, a tinted fill and a bar on the side edges come in from. */
  frame: "box" | "bar";
  /** Fill the issue ("Q") area as a band. Without it, box frames separate issue and message with a line. */
  issueBand: boolean;
  /** Border width of the root and of the other nodes (box frames). */
  rootStroke: number;
  stroke: number;
  /**
   * Hand-drawn borders and edges. rough: each side gently bowed and drawn twice /
   * freehand: one wavy pen stroke per line, like PlantUML's handwritten mode.
   */
  sketch: false | "rough" | "freehand";
}

export const SKIN_STYLES: Record<SkinName, SkinStyle> = {
  note: { radius: ROUND_RADIUS, frame: "box", issueBand: true, rootStroke: 2, stroke: 1, sketch: false },
  slide: { radius: 0, frame: "box", issueBand: true, rootStroke: 2, stroke: 1, sketch: false },
  minimal: { radius: 0, frame: "bar", issueBand: false, rootStroke: 2, stroke: 1, sketch: false },
  sketch: { radius: 0, frame: "box", issueBand: false, rootStroke: 2, stroke: 1.3, sketch: "rough" },
  pen: { radius: 0, frame: "box", issueBand: false, rootStroke: 2, stroke: 1.3, sketch: "freehand" },
  branch: { radius: ROUND_RADIUS, frame: "box", issueBand: true, rootStroke: 2, stroke: 1.5, sketch: false },
  print: { radius: 0, frame: "box", issueBand: false, rootStroke: 2.5, stroke: 1.25, sketch: false },
};

/**
 * Applies corner: round / square to a skin. auto keeps the skin's own corners; skins without boxes (minimal)
 * and with hand-drawn lines (sketch / pen) are left as they are.
 */
export function applyCorner(style: SkinStyle, corner: CornerName): SkinStyle {
  if (corner === "auto" || style.frame !== "box" || style.sketch) return style;
  return { ...style, radius: corner === "round" ? ROUND_RADIUS : 0 };
}

export type Palette = Omit<Theme, "fontFamily">;

/**
 * Fixed palettes for mode: light / dark. note, minimal, sketch, pen and branch share the base pair;
 * slide has its own navy pair and print a black-and-white one.
 */
export const PALETTES: Record<"base" | "slide" | "print", Record<"light" | "dark", Palette>> = {
  base: {
    light: {
      background: "#ffffff",
      nodeFill: "#ffffff",
      nodeStroke: "#c9ccd1",
      issueFill: "#f3f4f6",
      issueText: "#5c6370",
      issueLabel: "#7c5cff",
      messageText: "#1f2328",
      mutedText: "#8a9099",
      accent: "#7c5cff",
      edge: "#9aa0a8",
    },
    dark: {
      background: "#1e1e1e",
      nodeFill: "#1e1e1e",
      nodeStroke: "#3f3f46",
      issueFill: "#2a2a2e",
      issueText: "#b3b3b8",
      issueLabel: "#a68cff",
      messageText: "#e6e6e6",
      mutedText: "#7a7a80",
      accent: "#a68cff",
      edge: "#6b6b72",
    },
  },
  slide: {
    light: {
      background: "#ffffff",
      nodeFill: "#ffffff",
      nodeStroke: "#1f3a5f",
      issueFill: "#e8eef6",
      issueText: "#1f3a5f",
      issueLabel: "#1f3a5f",
      messageText: "#111827",
      mutedText: "#6b7686",
      accent: "#1f3a5f",
      edge: "#1f3a5f",
    },
    dark: {
      background: "#0f1b2d",
      nodeFill: "#0f1b2d",
      nodeStroke: "#7f9fc8",
      issueFill: "#1b2d47",
      issueText: "#c9d8ec",
      issueLabel: "#c9d8ec",
      messageText: "#f3f6fa",
      mutedText: "#8ea0b8",
      accent: "#e8eef6",
      edge: "#7f9fc8",
    },
  },
  print: {
    light: {
      background: "#ffffff",
      nodeFill: "#ffffff",
      nodeStroke: "#000000",
      issueFill: "#ffffff",
      issueText: "#333333",
      issueLabel: "#000000",
      messageText: "#000000",
      mutedText: "#666666",
      accent: "#000000",
      edge: "#000000",
    },
    dark: {
      background: "#000000",
      nodeFill: "#000000",
      nodeStroke: "#ffffff",
      issueFill: "#000000",
      issueText: "#cccccc",
      issueLabel: "#ffffff",
      messageText: "#ffffff",
      mutedText: "#999999",
      accent: "#ffffff",
      edge: "#ffffff",
    },
  },
};

/** Branch colors for skin: branch, distinguishable on light and on dark backgrounds respectively. */
export const BRANCH_COLORS: Record<"light" | "dark", string[]> = {
  light: ["#2f6fdb", "#d9480f", "#2b8a3e", "#9c36b5", "#c2255c", "#0c8599", "#b35c00", "#5f3dc4"],
  dark: ["#74a7ff", "#ff8a5c", "#69db7c", "#da77f2", "#f783ac", "#3bc9db", "#ffc078", "#9775fa"],
};

/** Fonts tried first by skin: sketch and pen (handwriting-style Japanese faces), before the environment's font. */
const SKETCH_FONTS = `"Klee", "Klee One", "Yomogi"`;

/**
 * Picks the colors and shape for a skin and mode.
 * - auto: note / minimal / sketch / pen / branch use the environment's colors as they are (the Obsidian theme);
 *   slide and print keep their own palettes, light or dark to match the environment's background.
 * - light / dark: fixed palettes, identical in every environment and in exports.
 */
export function resolveSkin(name: SkinName, mode: ModeName, env: Theme): { theme: Theme; style: SkinStyle } {
  const style = SKIN_STYLES[name];
  const font = { fontFamily: env.fontFamily };
  const shade = mode === "auto" ? (isDarkColor(env.background) ? "dark" : "light") : mode;

  let theme: Theme;
  if (name === "slide" || name === "print") theme = { ...PALETTES[name][shade], ...font };
  else if (mode === "auto") theme = env;
  else theme = { ...PALETTES.base[shade], ...font };

  // minimal has no borders: a tint one step off the background marks each node's area.
  if (name === "minimal") theme = { ...theme, nodeFill: theme.issueFill };
  if (name === "sketch" || name === "pen") theme = { ...theme, fontFamily: `${SKETCH_FONTS}, ${theme.fontFamily}` };
  // pen: ink-like lines, darker than the usual faint borders: the text color thinned toward the background.
  if (name === "pen") {
    theme = {
      ...theme,
      nodeStroke: mixColor(theme.messageText, theme.background, 0.6),
      edge: mixColor(theme.messageText, theme.background, 0.6),
    };
  }
  if (name === "branch") theme = { ...theme, branchColors: BRANCH_COLORS[shade] };
  return { theme, style };
}

/**
 * Colors for one node of skin: branch: border, "Q" and edge in the branch color, issue band tinted with it.
 * Returns the theme unchanged for the root and for skins without branch colors.
 */
export function branchTheme(theme: Theme, branch: number): Theme {
  const colors = theme.branchColors;
  if (!colors?.length || branch < 0) return theme;
  const c = colors[branch % colors.length];
  return { ...theme, nodeStroke: c, issueLabel: c, edge: c, issueFill: mixColor(c, theme.background, 0.14) };
}

/** `a` mixed into `b` at ratio `t` (0 → b, 1 → a), as #rrggbb. Falls back to `b` for unknown formats. */
export function mixColor(a: string, b: string, t: number): string {
  const ca = parseRgb(a);
  const cb = parseRgb(b);
  if (!ca || !cb) return b;
  return "#" + ca.map((v, i) => Math.round(v * t + cb[i] * (1 - t)).toString(16).padStart(2, "0")).join("");
}

function parseRgb(color: string): number[] | undefined {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(color.trim());
  return m ? [m[1], m[2], m[3]].map(Number) : undefined;
}

/** True when a CSS color (#rgb, #rrggbb, rgb()/rgba()) is dark. Unknown formats count as light. */
export function isDarkColor(color: string): boolean {
  const rgb = parseRgb(color);
  if (!rgb) return false;
  const [r, g, b] = rgb;
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}
