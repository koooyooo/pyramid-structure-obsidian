import { App, PluginSettingTab, Setting } from "obsidian";
import { CORNER_NAMES, MODE_NAMES, SKIN_NAMES, type CornerName, type ModeName, type SkinName } from "../core";
import { uiText } from "./i18n";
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
    const t = uiText();

    this.dropdown(t.defaultSkin, t.skins, s.defaultSkin, (v) => (s.defaultSkin = v));
    this.dropdown(t.defaultMode, t.modes, s.defaultMode, (v) => (s.defaultMode = v));
    this.dropdown(t.defaultCorner, t.corners, s.defaultCorner, (v) => (s.defaultCorner = v));
    new Setting(containerEl)
      .setName(t.highlightRoot[0])
      .setDesc(formatDesc(t.highlightRoot[1]))
      .addToggle((toggle) =>
        toggle.setValue(s.highlightRoot).onChange(async (v) => {
          s.highlightRoot = v;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl).setName(t.pngHeading).setHeading();
    this.dropdown(t.exportSkin, { same: t.sameAsBlock, ...t.skins }, s.exportSkin, (v) => (s.exportSkin = v));
    this.dropdown(t.exportMode, { same: t.sameAsBlock, ...t.modes }, s.exportMode, (v) => (s.exportMode = v));
  }

  private dropdown<T extends string>(
    [name, desc]: [string, string],
    labels: Record<T, string>,
    value: T,
    set: (v: T) => void,
  ): void {
    new Setting(this.containerEl)
      .setName(name)
      .setDesc(formatDesc(desc))
      .addDropdown((d) => {
        for (const [k, label] of Object.entries(labels) as [T, string][]) d.addOption(k, label);
        d.setValue(value).onChange(async (v) => {
          set(v as T);
          await this.plugin.saveSettings();
        });
      });
  }
}

/** Renders backtick-wrapped spans in setting descriptions as inline `<code>` elements. */
function formatDesc(text: string): DocumentFragment {
  return createFragment((frag) => {
    text.split(/`([^`]+)`/).forEach((part, i) => {
      if (!part) return;
      if (i % 2 === 1) frag.createEl("code", { text: part });
      else frag.appendText(part);
    });
  });
}
