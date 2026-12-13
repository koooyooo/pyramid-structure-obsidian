<img src="./logo.jpg" alt="Pyramid Structure">

# Pyramid Structure

English | [日本語](README_ja.md)

An Obsidian plugin that draws a Minto-style pyramid structure (logic tree) as an SVG from YAML written in a ```` ```pyramid ```` code block.

## Example

A decision written as a pyramid: the conclusion on the left, the questions it answers in the middle, and the evidence on the right. The underlined text is an Obsidian link (`[[Note]]`) that opens the source note in Obsidian. The dashed box is a question that is still open.

![A pyramid structure for the decision to launch a self-serve plan](images/showcase.svg)

The diagram above is drawn from [examples/showcase.yaml](examples/showcase.yaml).

## Syntax

Write a code block whose language is `pyramid`: open it with three **backticks** (`` ` ``) followed by `pyramid`, and close it with three backticks.

````markdown
```pyramid
root:
  message: Hello, pyramid
```
````

The fences must be backticks, not single quotes (`'''`), and the language must be `pyramid` (a ```` ```yaml ```` block is not drawn). You can also insert a starter block at the cursor from the command palette (**Pyramid Structure: Insert template**) or the editor's right-click menu (**Insert pyramid template**). Everything inside the block is YAML:

```yaml
direction: right            # Optional. Layout: down (top-down pyramid, default) / right (left-to-right logic tree)
skin: note                  # Optional. Shape: note / slide / minimal / sketch / pen / branch / print (defaults to the skin in settings)
mode: auto                  # Optional. Colors: auto / light / dark (defaults to the mode in settings)
corner: auto                # Optional. Corners: auto / round / square (defaults to the corner shape in settings)
highlightRoot: true         # Optional. Emphasize the root (conclusion) with a thick accent-colored border: true / false (defaults to the setting)
root:
  issue: Should we make this investment?   # The question this node's message answers
  message: Yes, now
  children:
    - issue: Is the market attractive?
      message: Growing 15% a year
      children:
        - message: Report by research firm X (2025)
    - issue: Is the regulatory risk acceptable?   # issue only = an open question (dashed outline)
    - message: Overseas expansion
      hidden: true                                # Hidden with all its descendants; the parent shows "+1 hidden"
```

Text with line breaks can be written with `|`. Indent the body deeper than the key, with spaces (YAML does not allow tabs).

```yaml
  children:
    - message: |
        First line       # start to the right of the "m" in message
        　Indented line  # a leading full-width space (U+3000) is kept as is
```

## Direction

`direction:` sets which way the tree grows from the root (the conclusion).

| Direction | Layout | Good for |
|---|---|---|
| `down` | The root at the top, children below it, siblings side by side (default) | The classic pyramid shape; trees that are deep but not very wide, such as a conclusion with 3 or 4 key points |
| `right` | The root on the left, children to its right, siblings stacked top to bottom | Logic trees and issue trees with many leaves or long text, which stay readable in a narrow note |

In both directions, nodes at the same depth get the same size. In `down` the text wraps at a narrower width, because siblings share the width of the note.
A diagram wider than the note scrolls horizontally, and is first shown with the root in view. When a `down` diagram gets very wide, switching to `right` is usually easier to read (the [example](#example) above uses `right` for this reason).

## Skins and modes

Switch them with `skin:` (shape), `mode:` (colors) and `corner:` (corner shape) in the block. When omitted, the defaults in settings are used.

| Skin | Look | Good for |
|---|---|---|
| `note` | Rounded cards (default) | Reading in a note |
| `slide` | Square navy cards | Pasting into slides |
| `minimal` | No borders, only light fills and lines; open questions are left unfilled, with a dashed bar | A light look |
| `sketch` | Hand-drawn lines (gently bowed, drawn twice) | Drafts still under discussion |
| `pen` | Wavy lines like a freehand pen (in the style of PlantUML's handwritten mode), darker than sketch | Drafts, with a pen-drawn feel |
| `branch` | Each branch under the root gets its own color, shared by its descendants | Following which evidence belongs to which claim in large diagrams |
| `print` | Black and white only; thick border on the root, dashed borders on open questions | Black-and-white printing, PDFs |

`sketch` and `pen` use the handwriting-style Japanese fonts Klee / Klee One / Yomogi if installed.

| Mode | Colors |
|---|---|
| `auto` | Follows Obsidian's colors (light / dark and the accent color) (default). `slide` and `print` use their own colors (navy / black and white), light or dark to match |
| `light` | Fixed light colors, the same in every environment |
| `dark` | Fixed dark colors, the same in every environment |

The corner shape can be changed with `corner:`, independently of the skin (e.g. a square-cornered note or a round-cornered slide).

| Corner | Look |
|---|---|
| `auto` | The skin's own corners (default): round for note / branch, square for slide / print |
| `round` | Rounded corners |
| `square` | Square corners |

It has no effect on `minimal` (no borders) or on `sketch` / `pen` (hand-drawn lines).

## Features

- Renders `pyramid` code blocks (`issue` / `message` / `children` / `hidden`)
- Insert a starter `pyramid` block at the cursor via the command palette (**Pyramid Structure: Insert template**) or the editor's right-click menu (**Insert pyramid template**)
- Automatic tree layout top-down (`down`, the default) or left-to-right (`right`): node sizes are aligned per depth, with line wrapping for Japanese text including simple kinsoku (line-break rules)
- Diagrams wider than the note scroll horizontally (the overflowing edge fades out, and the view first scrolls to show the conclusion node)
- While the YAML is half-written and invalid, the last diagram that rendered is shown faded, with the error line pointed out (for tab indentation or an under-indented `|` body, how to fix it is explained)
- Obsidian internal links in `issue` / `message` (`[[Note]]` / `[[Note|Alias]]` / `[[Note#Heading]]`) are shown as links
  - Click to open (Ctrl/Cmd+click or middle-click opens a new tab); Ctrl/Cmd+hover shows a page preview (toggle it under Settings → Page preview → "Pyramid Structure")
  - Links to notes that do not exist are shown faded. In PNG exports they remain as underlined text in the accent color
  - No quotes are needed when a value starts with `[[` (you can write `message: [[Note]] says…`)
- Skin (shape), mode (colors) and corner shape are chosen separately (with `skin:` / `mode:` / `corner:`, or the defaults in settings; see [Skins and modes](#skins-and-modes) for the list)
- Turn the emphasis on the root (conclusion) on or off (with `highlightRoot:`, or "Emphasize the root" in settings). When off, the root is drawn with the same border as the other nodes
- A setting to use a different skin and mode only when copying as PNG (e.g. work in dark mode but copy with light, exporting on a white background)
- A button at the top right of the block copies the diagram to the clipboard as PNG (without the `+N hidden` badges)
- In Live Preview, click the diagram (or the `</>` button at the top right) to show and edit its YAML. On phones and tablets the buttons are always shown
- The settings, notices and error messages are in English, or in Japanese when Obsidian is set to Japanese

## Network use and privacy

The plugin works entirely offline. It makes no network requests and sends no telemetry.

## Installation

### From Community plugins (recommended)

1. In Obsidian, open **Settings → Community plugins** and turn off **Restricted mode** if it is on.
2. Select **Browse**, search for **Pyramid Structure**, then **Install** and **Enable** it.

Works on desktop and mobile.

### With BRAT (for pre-releases)

To try a pre-release (`x.y.z-beta.N`), install it with [BRAT](https://github.com/TfTHacker/obsidian42-brat) (Beta Reviewers Auto-update Tester):

1. In Obsidian, open **Settings → Community plugins**, select **Browse**, search for **BRAT** (by TfTHacker), then **Install** and **Enable** it.
2. Open **Settings → BRAT** and select **Add Beta plugin**.
3. Enter the repository `koooyooo/pyramid-structure-obsidian`, pick the pre-release version you want to try, and turn on **Enable after installing the plugin**.
4. Select **Add Plugin**.

Updates: BRAT can check for updates when Obsidian starts (an option in **Settings → BRAT**), or run the command **BRAT: Check for updates to all beta plugins and UPDATE** from the command palette.

### From GitHub Releases

1. Download `pyramid-structure.zip` from the [latest release](https://github.com/koooyooo/pyramid-structure-obsidian/releases/latest) and extract it. It contains `main.js`, `manifest.json` and `styles.css`.
2. Put those three files in `<vault>/.obsidian/plugins/pyramid-structure/` (create the folder if needed; `.obsidian` is hidden, so show hidden files first).
3. Reload Obsidian and enable "Pyramid Structure" under Settings → Community plugins.

To update, replace the three files with the ones from the new release. Your settings (`data.json`) are kept.

## Feedback

Bug reports and feature requests are welcome on [GitHub Issues](https://github.com/koooyooo/pyramid-structure-obsidian/issues). If there are workflows you would like supported (such as slide export, structure checks, or additional syntax), feel free to open an issue.

## Development

```sh
npm install
npm test          # unit tests for the core
npm run build     # builds main.js
npm run dev       # watch build
npm run sample    # renders examples/sample.yaml to out/sample.svg (check without Obsidian)
```

### Installing into Obsidian

Run with the vault's path in `VAULT`, reload Obsidian, and enable the plugin under Settings → Community plugins.

```sh
make install   VAULT="/path/to/vault"   # build and copy main.js / manifest.json / styles.css
make link      VAULT="/path/to/vault"   # symlink the repository (for development together with npm run dev)
make uninstall VAULT="/path/to/vault"   # remove
```

Paths containing spaces (such as iCloud vaults) work as long as they are quoted. A leading `~` is expanded to your home directory, so you can write `VAULT="~/Documents/MyVault"`.

Copy `examples/demo.md` into the vault to see it in action.

## Structure

```
src/core/       UI-independent core (no dependency on Obsidian)
  parse.ts      YAML → tree + diagnostics (with line numbers)
  wrap.ts       text wrapping (kinsoku, avoiding orphaned characters)
  layout.ts     tree layout
  render.ts     SVG string generation (colors embedded as concrete values, so it can be exported as is)
src/obsidian/   Obsidian-specific parts (code block processing, reading the theme, PNG copy)
```

## License

[PolyForm Shield 1.0.0](LICENSE) — Copyright 2026 koooyooo.

You may use, change, and share this plugin for **any purpose, including at work and in companies**. What you may not do is provide a product that **competes** with this plugin, or with a product the author provides using it (for example, selling a copy of it or hosting it as a paid service). See [LICENSE](LICENSE) for the exact terms.
