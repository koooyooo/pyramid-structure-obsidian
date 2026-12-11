// Renders a YAML file to SVG using the core (no Obsidian), for quick visual checks.
// Usage: npm run sample -- examples/sample.yaml [out/sample.svg] [note|slide|minimal] [auto|light|dark]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { approxMeasure, LIGHT_THEME, MODE_NAMES, renderPyramid, SKIN_NAMES, type ModeName, type SkinName } from "../src/core";

const [input = "examples/sample.yaml", output = "out/sample.svg", skinArg, modeArg] = process.argv.slice(2);
if (modeArg !== undefined && !(MODE_NAMES as readonly string[]).includes(modeArg)) {
  console.error(`unknown mode: ${modeArg} (${MODE_NAMES.join(" / ")})`);
  process.exit(1);
}
if (skinArg !== undefined && !(SKIN_NAMES as readonly string[]).includes(skinArg)) {
  console.error(`unknown skin: ${skinArg} (${SKIN_NAMES.join(" / ")})`);
  process.exit(1);
}
const { svg, diagnostics } = renderPyramid(readFileSync(input, "utf8"), {
  theme: LIGHT_THEME,
  measure: approxMeasure,
  showHiddenBadges: true,
  skin: skinArg as SkinName | undefined,
  mode: modeArg as ModeName | undefined,
});
for (const d of diagnostics) console.error(`${d.severity}${d.line ? ` (line ${d.line})` : ""}: ${d.message}`);
if (!svg) process.exit(1);
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, svg);
console.log(`wrote ${output}`);
