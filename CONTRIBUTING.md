# Contributing

Thanks for interest in TabFlow.

## Setup

```bash
npm install --prefix extension
npm run build
```

Load `extension/` as an unpacked extension in Chrome (`chrome://extensions` → Developer mode → Load unpacked).

## Changes

1. Edit TypeScript under `extension/`
2. Run `npm run build`
3. Click **Reload** on the extension card
4. Open a pull request with a short description of what changed

## Scope

TabFlow is intentionally small: session save/restore/export. Prefer simple fixes over new frameworks or payment systems.
