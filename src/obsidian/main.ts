import {
  getLinkpath,
  Keymap,
  MarkdownRenderChild,
  MarkdownView,
  Notice,
  Plugin,
  setIcon,
  type Editor,
  type HoverParent,
  type HoverPopover,
  type MarkdownPostProcessorContext,
  type PaneType,
} from "obsidian";
import { pyramidTemplate, renderPyramid, type Diagnostic, type ModeName, type SkinName } from "../core";
import { currentLang, uiText } from "./i18n";
import { canvasMeasure, copySvgAsPng, readTheme } from "./env";
import { PyramidSettingTab, sanitizeSettings, type PyramidSettings } from "./settings";

/** Hover source for page previews of wikilinks; toggled in Settings → Page preview. */
const HOVER_SOURCE = "pyramid-structure";

export default class PyramidPlugin extends Plugin {
  settings: PyramidSettings = sanitizeSettings(null);
  /** Last source that rendered successfully, per code block. Used while the YAML is mid-edit and broken. */
  readonly lastGoodSource = new Map<string, string>();
  /** Blocks currently on screen, re-rendered when settings change. */
  readonly blocks = new Set<PyramidBlock>();

  async onload(): Promise<void> {
    this.settings = sanitizeSettings(await this.loadData());
    this.addSettingTab(new PyramidSettingTab(this.app, this));
    this.registerHoverLinkSource(HOVER_SOURCE, { display: "Pyramid Structure", defaultMod: true });
    this.addCommand({
      id: "insert-template",
      name: uiText().insertTemplate,
      editorCallback: (editor) => insertTemplate(editor),
    });
    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, editor) => {
        menu.addItem((item) =>
          item
            .setTitle(uiText().insertTemplateMenu)
            .setIcon("network")
            .onClick(() => insertTemplate(editor)),
        );
      }),
    );
    this.registerMarkdownCodeBlockProcessor("pyramid", (source, el, ctx) => {
      ctx.addChild(new PyramidBlock(el, source, this, blockKey(el, ctx), ctx));
    });
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    for (const b of this.blocks) b.render();
  }

  /** Skin / mode for PNG export: the dedicated export setting, or undefined to export what the block shows. */
  get exportSkin(): SkinName | undefined {
    return this.settings.exportSkin === "same" ? undefined : this.settings.exportSkin;
  }

  get exportMode(): ModeName | undefined {
    return this.settings.exportMode === "same" ? undefined : this.settings.exportMode;
  }
}

function blockKey(el: HTMLElement, ctx: MarkdownPostProcessorContext): string | undefined {
  const info = ctx.getSectionInfo(el);
  return info ? `${ctx.sourcePath}#${info.lineStart}` : undefined;
}

/** Inserts a starter ```pyramid block at the cursor and selects the root's issue placeholder. */
function insertTemplate(editor: Editor): void {
  const from = editor.getCursor("from");
  const to = editor.getCursor("to");
  const before = editor.getLine(from.line).slice(0, from.ch);
  const after = editor.getLine(to.line).slice(to.ch);
  const prefix = before.length > 0 ? "\n" : "";
  const suffix = after.length > 0 ? "\n" : "";
  const body = pyramidTemplate(currentLang());
  const block = `${prefix}\`\`\`pyramid\n${body}\n\`\`\`${suffix}`;
  editor.replaceRange(block, from, to);

  const lines = body.split("\n");
  const issueIdx = lines.findIndex((l) => l.startsWith("  issue: "));
  if (issueIdx >= 0) {
    const line = from.line + (prefix ? 1 : 0) + 1 + issueIdx;
    editor.setSelection({ line, ch: "  issue: ".length }, { line, ch: lines[issueIdx].length });
  }
}

class PyramidBlock extends MarkdownRenderChild implements HoverParent {
  private resizeObserver?: ResizeObserver;
  hoverPopover: HoverPopover | null = null;

  constructor(
    containerEl: HTMLElement,
    private readonly source: string,
    private readonly plugin: PyramidPlugin,
    private readonly key: string | undefined,
    private readonly ctx: MarkdownPostProcessorContext,
  ) {
    super(containerEl);
  }

  private get sourcePath(): string {
    return this.ctx.sourcePath;
  }

  onload(): void {
    this.plugin.blocks.add(this);
    this.render();
    // Follow light/dark theme and accent color changes.
    this.registerEvent(this.plugin.app.workspace.on("css-change", () => this.render()));
    // Notes created / renamed / deleted change which links resolve.
    this.registerEvent(this.plugin.app.metadataCache.on("resolved", () => this.markUnresolved()));
  }

  onunload(): void {
    this.plugin.blocks.delete(this);
    this.resizeObserver?.disconnect();
  }

  render(): void {
    const el = this.containerEl;
    // Keep the horizontal scroll position across re-renders (e.g. theme changes).
    const prevScroll = el.querySelector<HTMLElement>(".pyramid-svg-host")?.scrollLeft;
    this.resizeObserver?.disconnect();
    el.empty();
    const root = el.createDiv({ cls: "pyramid-block" });
    const opts = {
      theme: readTheme(root),
      measure: canvasMeasure,
      showHiddenBadges: true,
      lang: currentLang(),
      defaultSkin: this.plugin.settings.defaultSkin,
      defaultMode: this.plugin.settings.defaultMode,
      defaultCorner: this.plugin.settings.defaultCorner,
      defaultHighlightRoot: this.plugin.settings.highlightRoot,
    };

    let source = this.source;
    let result = renderPyramid(source, opts);
    let stale = false;

    if (result.svg) {
      if (this.key) this.plugin.lastGoodSource.set(this.key, source);
    } else {
      const previous = this.key ? this.plugin.lastGoodSource.get(this.key) : undefined;
      if (previous !== undefined) {
        const fallback = renderPyramid(previous, opts);
        if (fallback.svg) {
          result = { ...fallback, diagnostics: result.diagnostics };
          source = previous;
          stale = true;
        }
      }
    }

    if (result.svg) {
      const toolbar = root.createDiv({ cls: "pyramid-toolbar" });
      toolbar.addEventListener("mousedown", (evt) => evt.stopPropagation());
      // Live Preview only: there is no hover on touch screens, and a tap on the diagram does not
      // open the source, so offer a button that puts the cursor into the block's YAML.
      const editBtn = toolbar.createEl("button", { cls: "clickable-icon pyramid-edit", attr: { "aria-label": uiText().editSource } });
      setIcon(editBtn, "code");
      editBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        this.editSource();
      });
      const copyBtn = toolbar.createEl("button", { cls: "clickable-icon", attr: { "aria-label": uiText().copyAsPng } });
      setIcon(copyBtn, "image");
      copyBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        void this.copyPng(source);
      });

      const host = root.createDiv({ cls: `pyramid-svg-host is-skin-${result.skin} is-mode-${result.mode}` + (stale ? " is-stale" : "") });
      const svgEl = new DOMParser().parseFromString(result.svg, "image/svg+xml").documentElement;
      host.appendChild(document.importNode(svgEl, true));
      this.setupLinks(host);
      this.setupScroll(host, prevScroll, result.rootCenterX);
    }

    renderDiagnostics(root, result.diagnostics, stale);
  }

  /** Makes wikilinks in the SVG behave like note links: click / mod-click / middle-click, page preview on hover. */
  private setupLinks(host: HTMLElement): void {
    const { workspace } = this.plugin.app;
    const linkAt = (target: EventTarget | null): Element | null =>
      target instanceof Element ? target.closest(".pyramid-link[data-href]") : null;
    const open = (evt: MouseEvent, newLeaf: PaneType | boolean) => {
      const link = linkAt(evt.target);
      if (!link) return;
      evt.preventDefault();
      evt.stopPropagation();
      void workspace.openLinkText(link.getAttribute("data-href") ?? "", this.sourcePath, newLeaf);
    };
    // Keep Live Preview from moving the cursor into the code block when a link is clicked.
    host.addEventListener("mousedown", (evt) => {
      if (linkAt(evt.target)) evt.stopPropagation();
    });
    host.addEventListener("click", (evt) => {
      if (linkAt(evt.target)) return open(evt, Keymap.isModEvent(evt));
      // A click (or tap) elsewhere on the diagram opens its YAML, like other Live Preview blocks.
      // Not after selecting text by dragging; a swipe that scrolls never fires click.
      if (!(window.getSelection()?.isCollapsed ?? true)) return;
      evt.preventDefault();
      this.editSource();
    });
    host.addEventListener("auxclick", (evt) => {
      if (evt.button === 1) open(evt, true);
    });
    host.addEventListener("mouseover", (evt) => {
      const link = linkAt(evt.target);
      if (!link) return;
      workspace.trigger("hover-link", {
        event: evt,
        source: HOVER_SOURCE,
        hoverParent: this,
        targetEl: link,
        linktext: link.getAttribute("data-href") ?? "",
        sourcePath: this.sourcePath,
      });
    });
    this.markUnresolved();
  }

  /** Dims links whose note does not exist, like Obsidian does. Same-note links ("#Heading") always resolve. */
  private markUnresolved(): void {
    const { metadataCache } = this.plugin.app;
    this.containerEl.querySelectorAll(".pyramid-link[data-href]").forEach((link) => {
      const path = getLinkpath(link.getAttribute("data-href") ?? "");
      const resolved = path === "" || metadataCache.getFirstLinkpathDest(path, this.sourcePath) !== null;
      link.classList.toggle("is-unresolved", !resolved);
    });
  }

  /** Wide diagrams scroll horizontally; fade the edge(s) that hide more content. */
  private setupScroll(host: HTMLElement, prevScroll: number | undefined, rootCenterX: number): void {
    // The block is often rendered before it is attached, so position it once it has a real width:
    // later renders keep the user's position, the first one brings the root (the conclusion) into view.
    // scrollLeft is clamped by the browser, so a root near the left edge simply stays at 0.
    let positioned = false;
    const update = () => {
      if (host.clientWidth === 0) return;
      // Attached now: mark Live Preview's widget so styles.css can hide Obsidian's own edit button,
      // which our toolbar covers and replaces.
      host.closest(".cm-embed-block")?.addClass("pyramid-embed");
      if (!positioned) {
        host.scrollLeft = prevScroll ?? Math.max(0, rootCenterX - host.clientWidth / 2);
        positioned = true;
      }
      const max = host.scrollWidth - host.clientWidth;
      host.toggleClass("can-scroll-left", max > 1 && host.scrollLeft > 1);
      host.toggleClass("can-scroll-right", max > 1 && host.scrollLeft < max - 1);
    };
    host.addEventListener("scroll", update, { passive: true });
    this.resizeObserver = new ResizeObserver(update);
    this.resizeObserver.observe(host);
    update();
  }

  /** Moves the editor cursor to the first line inside this code block, which shows its YAML in Live Preview. */
  private editSource(): void {
    const info = this.ctx.getSectionInfo(this.containerEl);
    if (!info) return;
    let view: MarkdownView | undefined;
    this.plugin.app.workspace.iterateAllLeaves((leaf) => {
      if (!view && leaf.view instanceof MarkdownView && leaf.view.containerEl.contains(this.containerEl)) view = leaf.view;
    });
    if (!view || view.getMode() !== "source") return;
    const line = Math.min(info.lineStart + 1, info.lineEnd);
    view.editor.setCursor({ line, ch: 0 });
    view.editor.focus();
  }

  private async copyPng(source: string): Promise<void> {
    try {
      // Exports never show "+N hidden" badges.
      const { svg, width, height } = renderPyramid(source, {
        theme: readTheme(this.containerEl),
        measure: canvasMeasure,
        showHiddenBadges: false,
        defaultSkin: this.plugin.settings.defaultSkin,
        defaultMode: this.plugin.settings.defaultMode,
        defaultCorner: this.plugin.settings.defaultCorner,
        defaultHighlightRoot: this.plugin.settings.highlightRoot,
        skin: this.plugin.exportSkin,
        mode: this.plugin.exportMode,
      });
      if (!svg) throw new Error("nothing to export");
      await copySvgAsPng(svg, width, height);
      new Notice(uiText().copied);
    } catch (e) {
      console.error(e);
      new Notice(uiText().copyFailed(e instanceof Error ? e.message : String(e)));
    }
  }
}

function renderDiagnostics(root: HTMLElement, diagnostics: Diagnostic[], stale: boolean): void {
  if (diagnostics.length === 0 && !stale) return;
  const t = uiText();
  const box = root.createDiv({ cls: "pyramid-diagnostics" });
  if (stale) box.createDiv({ cls: "pyramid-diag is-error", text: t.staleNotice });
  else if (diagnostics.some((d) => d.severity === "error") && !root.querySelector(".pyramid-svg-host")) {
    box.createDiv({ cls: "pyramid-diag is-error", text: t.renderFailed });
  }
  for (const d of diagnostics) {
    box.createDiv({
      cls: `pyramid-diag is-${d.severity}`,
      text: `${d.line ? t.line(d.line) : ""}${d.message}`,
    });
  }
}
