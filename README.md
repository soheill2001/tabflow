# TabFlow — Chrome Tab & Session Manager

Free, open-source **Manifest V3** Chrome extension. Save your windows, tabs, and tab groups as named sessions, restore them in one click, export as JSON/HTML, sync labels, and auto-restore on startup.

**No payments · No accounts · No Chrome Web Store required**

| | |
|---|---|
| Author | [soheill2001](https://github.com/soheill2001) (Soheil Salehi) |
| Email | salehi.soheil79@gmail.com |
| License | [MIT](LICENSE) |

---

## Install in Chrome (end users)

You do **not** need the Chrome Web Store.

### Option A — Download ZIP (easiest)

1. On GitHub, click **Code → Download ZIP** (or grab a Release if published).
2. Unzip the folder.
3. Open Chrome → go to `chrome://extensions`
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked**.
6. Select the **`extension`** folder inside the unzipped project  
   (the folder that contains `manifest.json` — not the parent folder, not `dist/`).

### Option B — Clone with Git

```bash
git clone https://github.com/soheill2001/tabflow.git
cd tabflow
```

Then load unpacked as in steps 3–6 above (select `extension/`).

> This repo includes prebuilt files under `extension/dist/`, so you normally **do not need Node.js** just to install and use TabFlow.

### After install

- Click the TabFlow icon in the toolbar to save / restore / export sessions.
- Right-click the icon → **Options** for auto-restore settings.
- Pin the extension from the puzzle icon if you want it always visible.

---

## Features

- Save current session (windows, tabs, tab groups, pinned tabs)
- Restore a session (rebuilds windows and groups — replaces current windows)
- Unlimited saved sessions
- Export a session as **JSON** or **HTML**
- Edit labels (synced via `chrome.storage.sync` when signed into Chrome)
- Auto-restore last session when Chrome starts

---

## Develop / rebuild (contributors)

Requires **Node.js 18+**.

```bash
git clone https://github.com/soheill2001/tabflow.git
cd tabflow
npm install --prefix extension
npm run build
```

Watch mode:

```bash
npm run watch --prefix extension
```

Optional zip of the runtime package:

```bash
npm run package
# → dist/tabflow-v1.0.0.zip
```

After changing TypeScript, run `npm run build` again, then click **Reload** on the extension card in `chrome://extensions`.

---

## Project layout

```text
tabflow/
├── extension/           ← load this folder in Chrome (Load unpacked)
│   ├── manifest.json
│   ├── popup.html / popup.ts / popup.css
│   ├── options.html / options.ts / options.css
│   ├── background.ts
│   ├── icons/
│   ├── src/             # storage, tab manager, types
│   └── dist/            # compiled JS (committed for easy install)
├── landing/             # optional project + privacy pages
├── scripts/package.ps1  # optional packaging script
├── LICENSE
└── README.md
```

---

## Permissions

| Permission | Why |
|------------|-----|
| `tabs` | Read titles/URLs to save and restore sessions |
| `tabGroups` | Preserve and restore Chrome tab groups |
| `storage` | Save sessions and settings locally (labels may sync via Chrome sync) |

No content scripts. No remote code. No analytics.

---

## Privacy

All session data stays in your browser (`chrome.storage.local` / `chrome.storage.sync`). TabFlow does not send your tabs or sessions to any server.

Details: [`landing/privacy.html`](landing/privacy.html)

---

## Publish this repo on GitHub (for you)

1. Create a **public** repository named `tabflow` at https://github.com/new (owner: `soheill2001`).
2. From this folder:

```bash
cd path/to/01-chrome-extension
git init
git add .
git commit -m "Initial release: TabFlow free Chrome session manager"
git branch -M main
git remote add origin https://github.com/soheill2001/tabflow.git
git push -u origin main
```

3. On the repo page, add a short description:  
   `Free Chrome extension to save & restore tab sessions with tab groups`
4. (Optional) Create a **Release**, attach `dist/tabflow-v1.0.0.zip` from `npm run package`, and mention “Download → Load unpacked → select extension folder”.
5. (Optional) Enable **GitHub Pages**: copy `landing/` files into `docs/`, then Settings → Pages → `/docs`.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| “Manifest file is missing or unreadable” | You selected the wrong folder — select `extension/` (has `manifest.json`). |
| Extension is blank / errors | Run `npm run build`, then Reload the extension. |
| Restore closed my other windows | Expected — restore replaces the current window set. Save first if needed. |
| Labels don’t sync | Sign into Chrome and enable sync; labels use `chrome.storage.sync`. |

---

## License

[MIT](LICENSE) © 2026 Soheil Salehi
