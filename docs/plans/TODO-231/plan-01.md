# Plan: TODO-231, light/dark theme toggle

**Ticket:** [`docs/tickets/TODO-231.md`](../../tickets/TODO-231.md)
**Revision:** 01
**Status:** Superseded by [plan-02](plan-02.md)
**Baseline:** Jest 45/45 passing, Java 25 tests
**Fences:** Frontend only. No Java changes. No new dependencies. If this plan and the ticket disagree, the ticket wins.

## Decisions made

| Question | Decision |
|---|---|
| Default theme when nothing is saved (the ticket's open question) | Follow the OS setting (`prefers-color-scheme`) |
| How the toggle shows what a click will do (AC-1) | Text that names the theme you'll get: "Dark theme" / "Light theme" |

### New acceptance criterion (AC-4)

> When no theme is saved, the dashboard follows the OS setting (`prefers-color-scheme`).
> If the OS has no preference, or the browser can't report one, it uses light.
> A saved choice always wins over the OS setting.

## Files to touch

| File | Change | Why |
|---|---|---|
| `docs/tickets/TODO-231.md` | Answer the open question and add AC-4 | The ticket file is the source of truth, so the decision belongs there |
| `src/main/resources/static/index.html` | Add `<button id="theme-toggle" type="button">` as the last item in the header | AC-1 |
| `src/main/resources/static/style.css` | Move every hardcoded colour into variables on `:root` (light). Add a `[data-theme="dark"]` block that overrides the same variables. Set `color-scheme` so the date inputs follow the theme | AC-2. The chart bars and labels already get their colour from CSS classes (`.bar`, `.bar.warn`, `.bar-label`, `.bar-value`), so the charts need no JS changes |
| `src/main/resources/static/app.js` | Add a pure helper `resolveTheme(stored, prefersDark)` and export it. In `initApp`: apply `data-theme` to `<html>`, set the button label, toggle on click, save to `localStorage` | AC-1, AC-3, AC-4 |
| `src/test/javascript/setup/loadApp.js` | Add `theme-toggle` to `REGISTERED_IDS` | Definition of done; the harness test fails without it |
| `src/test/javascript/helpers.test.js` | Unit tests for `resolveTheme` | AC-4 logic |
| `src/test/javascript/theme.test.js` (new) | Tests for the user flows | AC-1 to AC-4 |

## Tests first

### `resolveTheme` (pure function, `helpers.test.js`)

1. A saved `light` or `dark` wins over the OS preference.
2. Nothing saved: dark OS gives `dark`, otherwise `light`.
3. A saved value that isn't `light` or `dark` is ignored, and the OS preference is used.

### User flows (`theme.test.js`, through `loadApp`)

4. **AC-1:** the toggle is inside `#app-header`. Clicking it switches `data-theme` on `<html>`, and the label always names the other theme.
5. **AC-3:** after a click, the choice is saved in `localStorage`. Loading the app again restores it.
6. **AC-4:** nothing saved and the OS prefers dark: the app starts dark. If the OS prefers light, or `matchMedia` isn't available, it starts light.
7. **AC-4:** a saved choice wins over the OS preference when the app loads.
8. **Robustness:** if `localStorage` throws (private mode, storage blocked), the app still loads and the toggle still works for that session.
9. **AC-2 guard (reads the files directly):** `style.css` has no colour values outside the two theme blocks, and `app.js` has no colour values at all. The test environment (jsdom) doesn't work out CSS variables, so checking the source files is the reliable way to enforce "no colour duplicated in JS".

### Test setup notes

- `loadApp` only replaces `<body>`, so the theme attribute on `<html>` and `localStorage` carry over between tests in the same file. `theme.test.js` resets both before each test.
- jsdom has no `matchMedia`, so the tests stub it.

### Expected counts

- Jest: around 55. That is higher than the lab-2 release-check baseline of 48, which only fails on lower counts.
- Java: stays at 25.

## Design notes

- **Security:** the saved value is checked against `light` and `dark` before it is used. The label is set with `textContent`. Reading and writing `localStorage` is wrapped in try/catch so storage errors can't break the page.
- **Simple and reusable:** theme code is about 25 lines of plain JS that follows the existing `initApp` pattern. `initApp` gets one new method, `setTheme`, alongside `load` and `selectPreset`.
- **Contrast:** check the dark palette against WCAG AA contrast (4.5:1 for text) with a quick script while building, not by eye.
- **Known small risk:** the theme is applied when `initApp` runs, at `DOMContentLoaded`. In practice that is before the first paint, but a very slow load could briefly show light. The usual fix is an inline script in `<head>`, which would put theme logic in two places. Leave it out unless a flicker shows up.

## Open decision (needs an answer before building)

**Should the dashboard keep following the OS while it stays open?**

The page runs all day on the wall screen. If that machine switches to dark mode automatically at night, a dashboard that only reads the setting at load would never switch on its own. Listening for OS changes (until someone clicks the toggle) adds about 5 lines and 1 test.

- **Recommendation:** include it.
- **If left out:** raise a follow-up ticket.

## Definition of done

- Run `./mvnw test` and `npm test` and report both counts.
- `theme-toggle` is registered in `src/test/javascript/setup/loadApp.js`.
- Restart the app so the reviewer can click it at http://localhost:8080.
