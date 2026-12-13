import { moment } from "obsidian";
import { toLang, type CornerName, type Lang, type ModeName, type SkinName } from "../core";

/** Obsidian sets moment's locale to its UI language ("en", "ja", ...). */
export function currentLang(): Lang {
  return toLang(moment.locale());
}

export interface UiText {
  skins: Record<SkinName, string>;
  modes: Record<ModeName, string>;
  corners: Record<CornerName, string>;
  sameAsBlock: string;
  defaultSkin: [name: string, desc: string];
  defaultMode: [name: string, desc: string];
  defaultCorner: [name: string, desc: string];
  highlightRoot: [name: string, desc: string];
  pngHeading: string;
  exportSkin: [name: string, desc: string];
  exportMode: [name: string, desc: string];
  copyAsPng: string;
  editSource: string;
  insertTemplate: string;
  insertTemplateMenu: string;
  copied: string;
  copyFailed(reason: string): string;
  staleNotice: string;
  renderFailed: string;
  line(n: number): string;
}

const EN: UiText = {
  skins: {
    note: "Note (rounded cards)",
    slide: "Slide (navy square cards, for slides)",
    minimal: "Minimal (no borders, light fills and lines)",
    sketch: "Sketch (hand-drawn lines, for rough drafts)",
    pen: "Pen (freehand pen strokes, darker lines)",
    branch: "Branch (a color per branch)",
    print: "Print (black and white, for printing)",
  },
  modes: {
    auto: "Auto (follow the Obsidian theme)",
    light: "Light (fixed light colors)",
    dark: "Dark (fixed dark colors)",
  },
  corners: {
    auto: "Auto (the skin's own corners)",
    round: "Round",
    square: "Square",
  },
  sameAsBlock: "Same as the block",
  defaultSkin: [
    "Default skin",
    "Shape of blocks without `skin:`. Override per block with `skin: note | slide | minimal | sketch | pen | branch | print`.",
  ],
  defaultMode: [
    "Default mode",
    "Colors of blocks without `mode:`. Auto uses the Obsidian colors (including the accent color); " +
      "Light / Dark use the same fixed colors everywhere. Override per block with `mode: auto | light | dark`.",
  ],
  defaultCorner: [
    "Default corners",
    "Corners of blocks without `corner:`. Auto keeps the skin's own corners (round for Note / Branch, square for Slide / Print). " +
      "Has no effect on Minimal, Sketch and Pen. Override per block with `corner: auto | round | square`.",
  ],
  highlightRoot: [
    "Emphasize the root",
    "Draw the conclusion (root) with a thick accent-colored border. When off, it gets the same border as the other nodes. " +
      "Override per block with `highlightRoot: true | false`.",
  ],
  pngHeading: "Copy as PNG",
  exportSkin: ["Skin for PNG copies", "Export with a different skin from the one shown in the note."],
  exportMode: ["Mode for PNG copies", "Choose Light to paste on a white background even while working in dark mode."],
  copyAsPng: "Copy as PNG",
  editSource: "Edit the YAML",
  insertTemplate: "Insert template",
  insertTemplateMenu: "Insert pyramid template",
  copied: "Pyramid: copied the PNG to the clipboard",
  copyFailed: (reason) => `Pyramid: copy failed (${reason})`,
  staleNotice: "The YAML has errors, so the last diagram that rendered is shown.",
  renderFailed: "Could not draw the diagram.",
  line: (n) => `Line ${n}: `,
};

const JA: UiText = {
  skins: {
    note: "Note（角丸カード）",
    slide: "Slide（紺の角型カード・スライド向け）",
    minimal: "Minimal（枠線なし・薄い塗りと線）",
    sketch: "Sketch（手書き風の線・検討中の下書き向け）",
    pen: "Pen（フリーハンドのペン書き・濃いめの線）",
    branch: "Branch（枝ごとに色分け）",
    print: "Print（白黒・印刷向け）",
  },
  modes: {
    auto: "Auto（Obsidian のテーマに追従）",
    light: "Light（固定の明るい配色）",
    dark: "Dark（固定の暗い配色）",
  },
  corners: {
    auto: "Auto（スキン本来の角）",
    round: "Round（丸い角）",
    square: "Square（角ばった角）",
  },
  sameAsBlock: "ブロックの表示と同じ",
  defaultSkin: [
    "既定のスキン",
    "`skin:` を書いていないブロックの形です。ブロックごとに `skin: note | slide | minimal | sketch | pen | branch | print` で上書きできます。",
  ],
  defaultMode: [
    "既定のモード",
    "`mode:` を書いていないブロックの配色です。Auto は Obsidian の配色（アクセントカラーを含む）をそのまま使い、" +
      "Light / Dark はどの環境でも同じ固定の配色になります。ブロックごとに `mode: auto | light | dark` で上書きできます。",
  ],
  defaultCorner: [
    "既定の角の形",
    "`corner:` を書いていないブロックの角です。Auto はスキン本来の角（Note / Branch は丸、Slide / Print は角）です。" +
      "Minimal・Sketch・Pen には効きません。ブロックごとに `corner: auto | round | square` で上書きできます。",
  ],
  highlightRoot: [
    "ルートを強調",
    "結論（ルート）のノードをアクセント色の太い枠で描きます。オフにするとほかのノードと同じ枠になります。" +
      "ブロックごとに `highlightRoot: true | false` で上書きできます。",
  ],
  pngHeading: "PNG コピー",
  exportSkin: ["PNG コピー時のスキン", "ノートでの表示とは別のスキンで書き出せます。"],
  exportMode: ["PNG コピー時のモード", "ダークモードで作業していても白背景で貼り付けたいときは Light を選んでください。"],
  copyAsPng: "PNG としてコピー",
  editSource: "YAML を編集",
  insertTemplate: "テンプレートを挿入",
  insertTemplateMenu: "ピラミッドのテンプレートを挿入",
  copied: "Pyramid: PNG をクリップボードにコピーしました",
  copyFailed: (reason) => `Pyramid: コピーに失敗しました（${reason}）`,
  staleNotice: "YAML にエラーがあるため、直前に描画できた図を表示しています。",
  renderFailed: "図を描画できませんでした。",
  line: (n) => `${n}行目: `,
};

export function uiText(lang: Lang = currentLang()): UiText {
  return lang === "ja" ? JA : EN;
}
