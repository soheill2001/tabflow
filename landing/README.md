# Landing pages

Optional static pages for the project site (or GitHub Pages).

| File | Purpose |
|------|---------|
| `index.html` | Project overview + install steps |
| `privacy.html` | Privacy policy |

The extension works without hosting these. To publish with GitHub Pages after the repo exists:

1. Copy `landing/*` into a `docs/` folder at the repo root, **or** move the HTML files to the repo root
2. Repo **Settings → Pages** → Source: `main` → folder `/docs` (or `/` if at root)

Public URLs (example with `/docs`):

- `https://soheill2001.github.io/tabflow/`
- `https://soheill2001.github.io/tabflow/privacy.html`
