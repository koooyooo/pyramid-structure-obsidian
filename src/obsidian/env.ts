import type { MeasureText, Theme } from "../core";

let measureCtx: CanvasRenderingContext2D | null = null;

/** Measures text with the same fonts Obsidian uses for display. */
export const canvasMeasure: MeasureText = (text, font) => {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return text.length * 14;
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
};

/**
 * Resolves Obsidian's CSS variables to concrete colors, so the SVG looks the same
 * inside the note and after being pasted elsewhere.
 */
export function readTheme(el: HTMLElement): Theme {
  // The block is often rendered before it is attached to the DOM, where getComputedStyle returns "".
  // Attach the probe to the document body in that case so light/dark and accent colors still resolve.
  const host = el.isConnected ? el : el.ownerDocument.body;
  const probe = host.createSpan({ cls: "pyramid-theme-probe" });
  const resolve = (cssVar: string, fallback: string): string => {
    probe.setCssProps({ color: fallback });
    probe.setCssProps({ color: `var(${cssVar}, ${fallback})` });
    return getComputedStyle(probe).color || fallback;
  };
  const theme: Theme = {
    background: resolve("--background-primary", "#ffffff"),
    nodeFill: resolve("--background-primary", "#ffffff"),
    nodeStroke: resolve("--background-modifier-border", "#c9ccd1"),
    issueFill: resolve("--background-secondary", "#f3f4f6"),
    issueText: resolve("--text-muted", "#5c6370"),
    issueLabel: resolve("--interactive-accent", "#7c5cff"),
    messageText: resolve("--text-normal", "#1f2328"),
    mutedText: resolve("--text-faint", "#8a9099"),
    accent: resolve("--interactive-accent", "#7c5cff"),
    edge: resolve("--text-faint", "#9aa0a8"),
    fontFamily: getComputedStyle(el.isConnected ? el : probe).fontFamily || "sans-serif",
  };
  probe.remove();
  return theme;
}

/**
 * Rasterizes an SVG string and puts it on the clipboard as PNG.
 * The clipboard write starts synchronously with a promise of the PNG: Safari / iOS only allow clipboard
 * writes that begin inside the user's tap, not after an await.
 */
export async function copySvgAsPng(svg: string, width: number, height: number, scale = 2): Promise<void> {
  const png = rasterize(svg, width, height, scale);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}

async function rasterize(svg: string, width: number, height: number, scale: number): Promise<Blob> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG encoding failed");
  return blob;
}
