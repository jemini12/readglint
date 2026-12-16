# readglint — Codex project instructions

## Goal

Maintain readglint, a Safari Web Extension that helps a reader study AI answers without losing their position in the original conversation. The default workflow is to open the same conversation in a new tab, identify the selected answer, and enter native focus mode.

## Architecture and invariants

- The extension lives in `extension/`; `extension/manifest.json` is its Safari Manifest V3 entry point.
- Preserve native focus: the selected answer's live DOM subtree stays in its original position. Do not clone, reparent, sanitize, or re-render it in native mode. Mask only neighboring branches, retaining their layout, and restore them on exit.
- New-tab focus is implemented by `background.js` (tab creation, one-use session ticket), `focus-target.js` (message IDs and text fingerprints), `content.js` (UI and matching), and `native-focus.js/css` (masking/restoration).
- The independent Reader is a separate fallback; `reader-core.js`, `visual-core.js`, `mermaid-lite.js`, `reader.html` and the locally vendored Markdown parser implement it. Do not substitute the fallback for native focus.
- Never modify the original composer, automatically send questions, access login tokens, invoke private APIs, or transmit answer data to a third-party service. Keep the four existing host matches and minimal permissions unless the user approves a justified scope increase.
- Do not automatically select a different or ambiguous answer. Preserve manual selection, existing-tab Shift+click, Escape, and native restoration. No raw answer text in tab tickets. Keep tickets scoped to the destination tab, short-lived, and one-use.
- Public product name is **readglint**; its tagline is **Your reading companion for AI.**. The legacy implementation identifiers `Sidechat*`, `sidechat:*`, and `data-sidechat-*` are intentionally retained for compatibility; don't rename them casually.
- Keep extension and package versions aligned. Preserve the vendored Marked license. No network/build dependency is needed for development tests.

## Verification

Before returning changes:
1. Run `npm run verify` (syntax, local references, mock DOM/API regressions).
2. Add tests for any behavior you modify. The v0.3.1 baseline has 53 passing tests.
3. Run `npm run package` to produce a root-manifest ZIP under `dist/`; the packaging script verifies file-for-file contents.
4. For release confidence, conduct the manual Safari checks in `docs/SAFARI-TEST.md`. If unable to use macOS Safari, explicitly label real-browser behavior unverified. Do not present mock tests as live service testing.

## Working conventions

Use straightforward JavaScript and CSS, minimize changes, and keep the Korean UI concise. Keep user-facing changes and known limitations in the README/changelog. Don't add external dependencies, make irreversible changes, or deploy/publish without a reason and appropriate user authorization. The roadmap is guidance, not a request to implement every item at once.
