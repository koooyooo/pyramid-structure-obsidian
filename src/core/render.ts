import { METRICS, type FontSpec, type LaidOutNode, type Layout } from "./layout";
import type { Span } from "./links";
import { branchTheme, SKIN_STYLES, type SkinStyle } from "./skin";
import type { Direction, Theme } from "./types";

/** Renders a layout to a standalone SVG string with concrete colors (safe to export as-is). */
export interface RenderSvgOptions {
  /** Emphasize the root: accent color and a thicker border / bar. Off draws it like any other node. */
  highlightRoot: boolean;
}

export function renderSvg(
  layout: Layout,
  theme: Theme,
  style: SkinStyle = SKIN_STYLES.note,
  opts: RenderSvgOptions = { highlightRoot: true },
): string {
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" ` +
      `viewBox="0 0 ${layout.width} ${layout.height}" font-family="${esc(theme.fontFamily)}">`,
  );
  parts.push(`<rect width="100%" height="100%" fill="${esc(theme.background)}"/>`);

  // Edges first so nodes are drawn on top. With branch colors, the shared trunk keeps the parent's color and
  // only the last leg into each child takes the child's, so overlapping trunks never mix colors.
  const caps = style.sketch ? ` stroke-linecap="round"` : "";
  parts.push(`<g fill="none" stroke="${esc(theme.edge)}" stroke-width="1.5"${caps}>`);
  for (const n of layout.all) {
    if (n.children.length === 0) continue;
    for (const c of n.children) {
      const pts: [number, number][] = [];
      if (layout.direction === "down") {
        // Elbow: parent's bottom centre → mid-gap → child's top centre.
        const px = n.x + n.w / 2;
        const my = n.y + n.h + METRICS.rowGap / 2;
        const cx = c.x + c.w / 2;
        pts.push([px, n.y + n.h], [px, my], [cx, my], [cx, c.y]);
      } else {
        // Elbow: parent's right middle → mid-gap → child's left middle.
        const py = n.y + n.h / 2;
        const mx = n.x + n.w + METRICS.columnGap / 2;
        const cy = c.y + c.h / 2;
        pts.push([n.x + n.w, py], [mx, py], [mx, cy], [c.x, cy]);
      }
      const rand = style.sketch ? hand(style.sketch, rng(c.x, c.y, 1)) : undefined;
      const trunk = branchTheme(theme, n.branch).edge;
      const leg = branchTheme(theme, c.branch).edge;
      const attr = (color: string) => (color === theme.edge ? "" : ` stroke="${esc(color)}"`);
      if (trunk === leg) {
        parts.push(`<path d="${polyline(pts, rand)}"${attr(leg)}/>`);
      } else {
        parts.push(`<path d="${polyline(pts.slice(0, 3), rand)}"${attr(trunk)}/>`);
        parts.push(`<path d="${polyline(pts.slice(2), rand)}"${attr(leg)}/>`);
      }
    }
  }
  parts.push(`</g>`);

  for (const n of layout.all) {
    parts.push(renderNode(n, branchTheme(theme, n.branch), style, layout.direction, opts.highlightRoot && n.depth === 0));
  }
  parts.push(`</svg>`);
  return parts.join("\n");
}

function renderNode(n: LaidOutNode, theme: Theme, style: SkinStyle, direction: Direction, highlight: boolean): string {
  const M = METRICS;
  const out: string[] = [];
  const issueOnly = n.issueLines.length > 0 && n.messageLines.length === 0;
  const rad = style.radius;
  const box = style.frame === "box";
  // Hand-drawn lines: a fresh but reproducible wobble per node.
  const rand = style.sketch ? hand(style.sketch, rng(n.x, n.y, 0)) : undefined;
  const corners: [number, number][] = [
    [n.x, n.y],
    [n.x + n.w, n.y],
    [n.x + n.w, n.y + n.h],
    [n.x, n.y + n.h],
  ];
  // freehand: fill and border share one wavy outline, so the fill never pokes out.
  const outline = rand?.kind === "freehand" ? freehand(corners, true, rand) : undefined;

  out.push(`<g class="pyramid-node">`);
  // bar frames fill only answered nodes: an open question stays unfilled so it reads as not yet settled.
  if (box || !issueOnly) {
    out.push(
      rand
        ? `<path d="${outline ?? jitterRect(n.x, n.y, n.w, n.h, rand)}" fill="${esc(theme.nodeFill)}"/>`
        : `<rect x="${r(n.x)}" y="${r(n.y)}" width="${r(n.w)}" height="${r(n.h)}" rx="${rad}" fill="${esc(theme.nodeFill)}"/>`,
    );
  }

  if (n.issueBandH > 0) {
    if (style.issueBand) {
      const bandH = issueOnly ? n.h : n.issueBandH;
      out.push(`<path d="${topRoundedRect(n.x, n.y, n.w, bandH, rad, issueOnly)}" fill="${esc(theme.issueFill)}"/>`);
    }
    if (!issueOnly && box) {
      const y = n.y + n.issueBandH;
      const d = polyline([[n.x, y], [n.x + n.w, y]], rand);
      const sw = style.sketch || !style.issueBand ? ` stroke-width="${style.stroke * 0.8}"` : "";
      out.push(`<path d="${d}" fill="none" stroke="${esc(theme.nodeStroke)}"${sw}/>`);
    }
    const top = n.y + (M.padY * 1.5) / 2;
    out.push(text(n.x + M.padX, baseline(top, 0, M.issueFont), "Q", M.issueFont, theme.issueLabel, 700));
    n.issueSpans.forEach((spans, i) => {
      out.push(text(n.x + M.padX + M.issueLabelW, baseline(top, i, M.issueFont), spans, M.issueFont, theme.issueText, undefined, theme.accent));
    });
  }

  if (n.messageLines.length > 0) {
    const top = n.y + n.issueBandH + M.padY;
    n.messageSpans.forEach((spans, i) => {
      out.push(text(n.x + M.padX, baseline(top, i, n.messageFont), spans, n.messageFont, theme.messageText, undefined, theme.accent));
    });
  }

  if (n.badgeH > 0) {
    const top = n.y + n.h - n.badgeH - 2;
    out.push(text(n.x + M.padX, baseline(top, 0, M.badgeFont), `+${n.hiddenCount} hidden`, M.badgeFont, theme.mutedText));
  }

  // An issue without a message is an open question: dashed outline / bar.
  const dash = issueOnly ? ` stroke-dasharray="4 3"` : "";
  const stroke = esc(highlight ? theme.accent : box ? theme.nodeStroke : theme.edge);
  if (box) {
    const sw = highlight ? style.rootStroke : style.stroke;
    if (rand) {
      // rough: two loose passes, like a pen going round twice. freehand: the shared wavy outline, once.
      const d = outline ?? roughRect(n.x, n.y, n.w, n.h, rand) + roughRect(n.x, n.y, n.w, n.h, rand);
      out.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"${dash}/>`);
    } else {
      out.push(
        `<rect x="${r(n.x)}" y="${r(n.y)}" width="${r(n.w)}" height="${r(n.h)}" rx="${rad}" fill="none" ` +
          `stroke="${stroke}" stroke-width="${sw}"${dash}/>`,
      );
    }
  } else {
    // Bar on the side edges arrive at: left for right, top for down. Inset by half the width so it stays inside the node.
    const bw = highlight ? 4 : 2.5;
    const d =
      direction === "down"
        ? `M${r(n.x)} ${r(n.y + bw / 2)}H${r(n.x + n.w)}`
        : `M${r(n.x + bw / 2)} ${r(n.y)}V${r(n.y + n.h)}`;
    out.push(`<path d="${d}" stroke="${stroke}" stroke-width="${bw}" fill="none"${dash}/>`);
  }
  out.push(`</g>`);
  return out.join("");
}

// ---- Hand-drawn lines (skin: sketch) ----

type Rand = (() => number) & { kind?: "rough" | "freehand" };

function hand(kind: "rough" | "freehand", rand: () => number): Rand {
  return Object.assign(rand, { kind });
}

/** Deterministic PRNG (mulberry32) seeded by a position, so the same diagram always wobbles the same way. */
function rng(x: number, y: number, salt: number): Rand {
  let a = (Math.round(x * 10) * 73856093) ^ (Math.round(y * 10) * 19349663) ^ (salt * 83492791);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A straight segment, or with `rand` a slightly bowed stroke that wanders off its ends a little. */
function line(x1: number, y1: number, x2: number, y2: number, rand?: Rand, overshoot = 0): string {
  if (!rand) return `M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}`;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
  const j = (k: number) => (rand() - 0.5) * 2 * k;
  const o1 = overshoot * rand();
  const o2 = overshoot * rand();
  const ax = x1 - ux * o1 + j(0.8);
  const ay = y1 - uy * o1 + j(0.8);
  const bx = x2 + ux * o2 + j(0.8);
  const by = y2 + uy * o2 + j(0.8);
  // Bow the middle sideways by up to 1.5% of the length (at most 3.5px).
  const bow = j(Math.min(3.5, len * 0.015));
  const t = 0.35 + rand() * 0.3;
  const cx = ax + (bx - ax) * t - uy * bow;
  const cy = ay + (by - ay) * t + ux * bow;
  return `M${r(ax)} ${r(ay)}Q${r(cx)} ${r(cy)} ${r(bx)} ${r(by)}`;
}

function roughRect(x: number, y: number, w: number, h: number, rand: Rand): string {
  return (
    line(x, y, x + w, y, rand, 3) +
    line(x + w, y, x + w, y + h, rand, 3) +
    line(x + w, y + h, x, y + h, rand, 3) +
    line(x, y + h, x, y, rand, 3)
  );
}

/** The fill under a rough border: the rect with its corners nudged a little. */
function jitterRect(x: number, y: number, w: number, h: number, rand: Rand): string {
  const j = () => (rand() - 0.5) * 2;
  return `M${r(x + j())} ${r(y + j())}L${r(x + w + j())} ${r(y + j())}L${r(x + w + j())} ${r(y + h + j())}L${r(x + j())} ${r(y + h + j())}Z`;
}

/** Connected segments, straight or (with `rand`) hand-drawn. */
function polyline(pts: [number, number][], rand?: Rand): string {
  if (!rand) {
    return pts
      .map(([x, y], i) =>
        i === 0 ? `M${r(x)} ${r(y)}` : y === pts[i - 1][1] ? `H${r(x)}` : x === pts[i - 1][0] ? `V${r(y)}` : `L${r(x)} ${r(y)}`,
      )
      .join("");
  }
  if (rand.kind === "freehand") return freehand(pts, false, rand);
  return pts
    .slice(1)
    .map(([x, y], i) => line(pts[i][0], pts[i][1], x, y, rand))
    .join("");
}

/**
 * One continuous pen stroke through `pts` (a closed outline when `closed`): points every ~10px drift
 * sideways in a smoothed random walk, then a curve runs through their midpoints, like PlantUML's handwritten lines.
 */
function freehand(pts: [number, number][], closed: boolean, rand: Rand): string {
  const j = (k: number) => (rand() - 0.5) * 2 * k;
  const path = closed ? [...pts, pts[0]] : pts;
  const out: [number, number][] = [];
  let drift = 0;
  for (let s = 0; s < path.length - 1; s++) {
    const [x1, y1] = path[s];
    const [x2, y2] = path[s + 1];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [nx, ny] = [-(y2 - y1) / len, (x2 - x1) / len];
    const steps = Math.max(1, Math.round(len / 10));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      // Corners stay close to where they belong; in between, the line wanders.
      drift = k === 0 ? j(0.45) : drift * 0.6 + j(0.7);
      out.push([x1 + (x2 - x1) * t + nx * drift, y1 + (y2 - y1) * t + ny * drift]);
    }
  }
  const mid = (p: [number, number], q: [number, number]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  if (closed) {
    // Start halfway between the last point and the first, so the first corner is rounded off by a curve
    // like every other corner, instead of being where the stroke begins and ends.
    const [sx, sy] = mid(out[out.length - 1], out[0]);
    let d = `M${r(sx)} ${r(sy)}`;
    for (let i = 0; i < out.length; i++) {
      const [mx, my] = mid(out[i], out[(i + 1) % out.length]);
      d += `Q${r(out[i][0])} ${r(out[i][1])} ${r(mx)} ${r(my)}`;
    }
    return d + "Z";
  }
  const [lx, ly] = path[path.length - 1];
  out.push([lx + j(0.45), ly + j(0.45)]);

  let d = `M${r(out[0][0])} ${r(out[0][1])}`;
  for (let i = 1; i < out.length - 1; i++) {
    const [mx, my] = [(out[i][0] + out[i + 1][0]) / 2, (out[i][1] + out[i + 1][1]) / 2];
    d += `Q${r(out[i][0])} ${r(out[i][1])} ${r(mx)} ${r(my)}`;
  }
  const [ex, ey] = out[out.length - 1];
  return d + `L${r(ex)} ${r(ey)}`;
}

function baseline(top: number, lineIndex: number, f: FontSpec): number {
  return top + lineIndex * f.lineHeight + (f.lineHeight - f.size) / 2 + f.size * 0.85;
}

/**
 * One line of text. Link runs become `<tspan class="pyramid-link" data-href>` with the link color
 * and an underline, so they also read as links in exported images; the plugin makes them clickable.
 */
function text(
  x: number,
  y: number,
  s: string | Span[],
  f: FontSpec,
  fill: string,
  weight = f.weight,
  linkFill = fill,
): string {
  const body =
    typeof s === "string"
      ? esc(s)
      : s
          .map((sp) =>
            sp.href === undefined
              ? esc(sp.text)
              : `<tspan class="pyramid-link" data-href="${esc(sp.href)}" fill="${esc(linkFill)}" text-decoration="underline">${esc(sp.text)}</tspan>`,
          )
          .join("");
  return `<text x="${r(x)}" y="${r(y)}" font-size="${f.size}" font-weight="${weight}" fill="${esc(fill)}">${body}</text>`;
}

/** Rect path with rounded top corners (and bottom corners too when `allRounded`). */
function topRoundedRect(x: number, y: number, w: number, h: number, rad: number, allRounded: boolean): string {
  if (rad === 0) return `M${r(x)} ${r(y)}H${r(x + w)}V${r(y + h)}H${r(x)}Z`;
  const b = allRounded ? rad : 0;
  return [
    `M${r(x)} ${r(y + rad)}`,
    `A${rad} ${rad} 0 0 1 ${r(x + rad)} ${r(y)}`,
    `H${r(x + w - rad)}`,
    `A${rad} ${rad} 0 0 1 ${r(x + w)} ${r(y + rad)}`,
    `V${r(y + h - b)}`,
    b ? `A${b} ${b} 0 0 1 ${r(x + w - b)} ${r(y + h)}` : "",
    `H${r(x + b)}`,
    b ? `A${b} ${b} 0 0 1 ${r(x)} ${r(y + h - b)}` : "",
    "Z",
  ].join("");
}

function r(n: number): string {
  return String(Math.round(n * 10) / 10);
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
