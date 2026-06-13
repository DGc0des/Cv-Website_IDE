# Dimitris Gkrezios — Portfolio (IDE edition)

A personal portfolio that works like a code editor. The whole site is a
VS Code-style workspace: the CV lives in "files" (`README.md`,
`projects.md`, `skills.json`, `education.md`, …) with a file explorer,
tabs, a working command palette, color themes, and a fake terminal that
"runs" `contact.sh` to open the visitor's mail app.

Plain HTML, CSS, and JavaScript. **No frameworks, no build step, zero
dependencies** — open `index.html` in a browser and it works.

## Structure

```
web_cv/
├── index.html        # everything: chrome + all "files" (sections)
├── css/style.css     # 4 editor themes, workbench layout, print styles
├── js/main.js        # tabs, palette, themes, terminal, easter eggs
└── classic/          # the regular-website version, for visitors who
                      # don't want an IDE (linked both ways)
```

## Features

- **File explorer + tabs** — each CV section is a file; tabs open/close,
  middle-click closes, session is restored on reload (localStorage).
- **Command palette** — `⌘K` / `⌘P` / `⌘⇧P` (Ctrl on Windows/Linux).
  Fuzzy search across files and commands; arrowing over themes
  live-previews them, like real VS Code.
- **4 color themes** — Dark+ (default), Light+, Monokai, SynthWave '84
  (with glow). Persisted across visits.
- **Source/preview toggle** — markdown files render like a normal site
  (recruiter-friendly) but can be flipped to raw "source" (`⌘⇧V`).
- **Run contact.sh** — the ▶ run button opens a terminal panel, "executes"
  the script, then opens the visitor's mail client.
- **Zen mode** — palette → "Toggle Zen Mode" flattens everything into one
  plain scrolling page. `Esc` returns to the editor.
- **Classic site** — `classic/` is a traditional portfolio page for
  recruiters who don't live in editors. Reachable from the titlebar
  "classic site" button, the explorer footer, the palette, and a one-time
  toast; it links back via "</> Editor view" in its nav.
- **Easter eggs** — `.env` file in the explorer, console message, the red
  traffic light, the git/extensions icons, `keybindings.json` via the palette.
- **Graceful fallbacks** — no-JS visitors get all content stacked as one
  page; `@media print` produces a clean document; `prefers-reduced-motion`
  is respected; mobile gets a drawer + horizontal tabs.

## Run it locally

Open `index.html` directly, or serve it:

```bash
python3 -m http.server 8000     # then visit http://localhost:8000
```

## ✏️ Notes

All content is real — student at IHU, the Advanced Excel Search / getAticket /
Freshy / Cash Register Reconciliation projects, and the actual stack. The site
is intentionally **photo-free** and has **no résumé download** (no `assets/`).

Optional: add exact university dates / expected graduation in `#f-edu`
(IDE) and the `#education` section (classic) if you want them shown.

## Customizing

- **Themes / colors** — each theme is a CSS variable block at the top of
  `css/style.css` (`body[data-theme="..."]`). Add a theme there, then
  register it in the `THEMES` array in `js/main.js`.
- **Add a file/section** — copy a `<section class="file">` block in
  `index.html`, give it a unique `data-file`, and add a matching
  `<button class="ti" data-open="...">` to the explorer tree. The tabs,
  palette, and zen mode pick it up automatically.
- **Palette commands** — `buildPaletteItems()` in `js/main.js`.

## Deploy

Fully static — GitHub Pages, Netlify, Vercel, or Cloudflare Pages, no
build command needed.
