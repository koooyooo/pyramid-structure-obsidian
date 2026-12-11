import { App, PluginSettingTab, Setting } from "obsidian";
import { CORNER_NAMES, MODE_NAMES, SKIN_NAMES, type CornerName, type ModeName, type SkinName } from "../core";
import type PyramidPlugin from "./main";

export interface PyramidSettings {
  /** Skin for blocks that do not set `skin:`. */
  defaultSkin: SkinName;
  /** Color mode for blocks that do not set `mode:`. */
  defaultMode: ModeName;
  /** Corner shape for blocks that do not set `corner:`. */
  defaultCorner: CornerName;
  /** Emphasize the root in blocks that do not set `highlightRoot:`. */
  highlightRoot: boolean;
  /** Skin for "Copy as PNG": "same" exports what the block shows. */
  exportSkin: SkinName | "same";
  /** Color mode for "Copy as PNG": "same" exports what the block shows. */
  exportMode: ModeName | "same";
}

export const DEFAULT_SETTINGS: PyramidSettings = {
  defaultSkin: "note",
  defaultMode: "auto",
  defaultCorner: "auto",
  highlightRoot: true,
  exportSkin: "same",
  exportMode: "same",
};

/** Saved data may be missing or hand-edited: keep only known values. */
export function sanitizeSettings(data: unknown): PyramidSettings {
  const d = (data ?? {}) as Partial<Record<keyof PyramidSettings, unknown>>;
  const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
    (allowed as readonly unknown[]).includes(v) ? (v as T) : fallback;
  return {
    defaultSkin: pick(d.defaultSkin, SKIN_NAMES, DEFAULT_SETTINGS.defaultSkin),
    defaultMode: pick(d.defaultMode, MODE_NAMES, DEFAULT_SETTINGS.defaultMode),
    defaultCorner: pick(d.defaultCorner, CORNER_NAMES, DEFAULT_SETTINGS.defaultCorner),
    highlightRoot: typeof d.highlightRoot === "boolean" ? d.highlightRoot : DEFAULT_SETTINGS.highlightRoot,
    exportSkin: pick(d.exportSkin, ["same", ...SKIN_NAMES], DEFAULT_SETTINGS.exportSkin),
    exportMode: pick(d.exportMode, ["same", ...MODE_NAMES], DEFAULT_SETTINGS.exportMode),
  };
}

const SKIN_LABELS: Record<SkinName, string> = {
  note: "Note（角丸カード）",
  slide: "Slide（紺の角型カード・スライド向け）",
  minimal: "Minimal（枠線なし・薄い塗りと線）",
  sketch: "Sketch（手書き風の線・検討中の下書き向け）",
  pen: "Pen（フリーハンドのペン書き・濃いめの線）",
  branch: "Branch（枝ごとに色分け）",
  print: "Print（白黒・印刷向け）",
};

const MODE_LABELS: Record<ModeName, string> = {
  auto: "Auto（Obsidian のテーマに追従）",
  light: "Light（固定の明るい配色）",
  dark: "Dark（固定の暗い配色）",
};

const CORNER_LABELS: Record<CornerName, string> = {
  auto: "Auto（スキン本来の角）",
  round: "Round（丸い角）",
  square: "Square（角ばった角）",
};

const SAME_LABEL = "ブロックの表示と同じ";

export class PyramidSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: PyramidPlugin,
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;

    this.dropdown(
      "既定のスキン",
      "`skin:` を書いていないブロックの形です。ブロックごとに `skin: note | slide | minimal | sketch | pen | branch | print` で上書きできます。",
      SKIN_LABELS,
      s.defaultSkin,
      (v) => (s.defaultSkin = v),
    );
    this.dropdown(
      "既定のモード",
      "`mode:` を書いていないブロックの配色です。Auto は Obsidian の配色（アクセントカラーを含む）をそのまま使い、" +
        "Light / Dark はどの環境でも同じ固定の配色になります。ブロックごとに `mode: auto | light | dark` で上書きできます。",
      MODE_LABELS,
      s.defaultMode,
      (v) => (s.defaultMode = v),
    );
    this.dropdown(
      "既定の角の形",
      "`corner:` を書いていないブロックの角です。Auto はスキン本来の角（Note / Branch は丸、Slide / Print は角）です。" +
        "Minimal・Sketch・Pen には効きません。ブロックごとに `corner: auto | round | square` で上書きできます。",
      CORNER_LABELS,
      s.defaultCorner,
      (v) => (s.defaultCorner = v),
    );
    new Setting(containerEl)
      .setName("ルートを強調")
      .setDesc(
        "結論（ルート）のノードをアクセント色の太い枠で描きます。オフにするとほかのノードと同じ枠になります。" +
          "ブロックごとに `highlightRoot: true | false` で上書きできます。",
      )
      .addToggle((t) =>
        t.setValue(s.highlightRoot).onChange(async (v) => {
          s.highlightRoot = v;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl).setName("PNG コピー").setHeading();
    this.dropdown(
      "PNG コピー時のスキン",
      "ノートでの表示とは別のスキンで書き出せます。",
      { same: SAME_LABEL, ...SKIN_LABELS },
      s.exportSkin,
      (v) => (s.exportSkin = v),
    );
    this.dropdown(
      "PNG コピー時のモード",
      "ダークモードで作業していても白背景で貼り付けたいときは Light を選んでください。",
      { same: SAME_LABEL, ...MODE_LABELS },
      s.exportMode,
      (v) => (s.exportMode = v),
    );
  }

  private dropdown<T extends string>(
    name: string,
    desc: string,
    labels: Record<T, string>,
    value: T,
    set: (v: T) => void,
  ): void {
    new Setting(this.containerEl)
      .setName(name)
      .setDesc(desc)
      .addDropdown((d) => {
        for (const [k, label] of Object.entries(labels) as [T, string][]) d.addOption(k, label);
        d.setValue(value).onChange(async (v) => {
          set(v as T);
          await this.plugin.saveSettings();
        });
      });
  }
}
