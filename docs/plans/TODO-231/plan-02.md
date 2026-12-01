# Plan: TODO-231, light/dark theme toggle

**Ticket:** [`docs/tickets/TODO-231.md`](../../tickets/TODO-231.md)
**Revision:** 02
**Status:** Superseded by [plan-03](plan-03.md)
**Baseline:** Jest 45/45 passing, Java 25 tests
**Fences:** Frontend only. No Java changes. No new dependencies. If this plan and the ticket disagree, the ticket wins.

## Revision reason

**Why:** [plan-01](plan-01.md) left one decision open: should the dashboard keep following the OS while it stays open, or only read the OS setting at page load? The user chose to include live following.

**What changed from plan-01:**

- New acceptance criterion **AC-5**: live OS following while no theme is saved.
- `app.js` listens for OS appearance changes, in addition to reading the setting at load.
- One new test (test 10) for AC-5. Expected Jest count goes from about 55 to about 56.
- The "Open decision" section is closed. Nothing is left open.

## Decisions made

| Question | Decision |
|---|---|
| Default theme when nothing is saved (the ticket's open question) | Follow the OS setting (`prefers-color-scheme`) |
| How the toggle shows what a click will do (AC-1) | Text that names the theme you'll get: "Dark theme" / "Light theme" |
| Follow the OS only at page load, or also while the page stays open? | Also while open (live following). New AC-5 |

### New acceptance criteria

> **AC-4** When no theme is saved, the dashboard follows the OS setting (`prefers-color-scheme`).
> If the OS has no preference, or the browser can't report one, it uses light.
> A saved choice always wins over the OS setting.
>
> **AC-5** While no theme is saved, the dashboard follows the OS setting as it changes, with no
> refresh. For example, if the OS switches to dark at sunset, the open dashboard switches to dark
> too. Once a theme is saved, OS changes no longer affect the dashboard.

## Files to touch

| File | Change | Why |
|---|---|---|
| `docs/tickets/TODO-231.md` | Answer the open question and add AC-4 and AC-5 | The ticket file is the source of truth, so the decisions belong there |
| `src/main/resources/static/index.html` | Add `<button id="theme-toggle" type="button">` as the last item in the header | AC-1 |
| `src/main/resources/static/style.css` | Move every hardcoded colour into variables on `:root` (light). Add a `[data-theme="dark"]` block that overrides the same variables. Set `color-scheme` so the date inputs follow the theme | AC-2. The chart bars and labels already get their colour from CSS classes (`.bar`, `.bar.warn`, `.bar-label`, `.bar-value`), so the charts need no JS changes |
| `src/main/resources/static/app.js` | Add a pure helper `resolveTheme(stored, prefersDark)` and export it. In `initApp`: apply `data-theme` to `<html>`, set the button label, toggle on click, save to `localStorage`, and listen for `change` on the `(prefers-color-scheme: dark)` media query | AC-1, AC-3, AC-4, AC-5 |
| `src/test/javascript/setup/loadApp.js` | Add `theme-toggle` to `REGISTERED_IDS` | Definition of done; the harness test fails without it |
| `src/test/javascript/helpers.test.js` | Unit tests for `resolveTheme` | AC-4 logic |
| `src/test/javascript/theme.test.js` (new) | Tests for the user flows | AC-1 to AC-5 |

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
10. **AC-5 (new in this revision):** with nothing saved, simulate the OS switching from light to dark: `data-theme` and the button label follow. Then click the toggle to save a choice, simulate another OS switch, and check that the dashboard stays on the saved theme.

### Test setup notes

- `loadApp` only replaces `<body>`, so the theme attribute on `<html>` and `localStorage` carry over between tests in the same file. `theme.test.js` resets both before each test.
- jsdom has no `matchMedia`, so the tests stub it. For AC-5 the stub records the `change` listener so the test can fire an OS switch.

### Expected counts

- Jest: about 56. That is higher than the lab-2 release-check baseline of 48, which only fails on lower counts.
- Java: stays at 25.

## Design notes

- **Security:** the saved value is checked against `light` and `dark` before it is used. The label is set with `textContent`. Reading and writing `localStorage` is wrapped in try/catch so storage errors can't break the page.
- **Simple and reusable:** theme code is about 30 lines of plain JS that follows the existing `initApp` pattern. `initApp` gets one new method, `setTheme`, alongside `load` and `selectPreset`.
- **Live following:** when the OS changes, the handler reads `localStorage` at that moment, so a choice saved in another tab is respected too. Both the load path and the change handler go through `resolveTheme`, so there is one rule, not two. If the browser doesn't support listening on the media query, the dashboard falls back to reading the setting at load only.
- **Contrast:** check the dark palette against WCAG AA contrast (4.5:1 for text) with a quick script while building, not by eye.
- **Known small risk:** the theme is applied when `initApp` runs, at `DOMContentLoaded`. In practice that is before the first paint, but a very slow load could briefly show light. The usual fix is an inline script in `<head>`, which would put theme logic in two places. Leave it out unless a flicker shows up.
- **Out of scope:** a "reset to follow OS" control. Once someone clicks the toggle, the only way back to following the OS is clearing site data. Raise it as a follow-up ticket if the team wants it.

## Open decisions

None.

## Definition of done

- Run `./mvnw test` and `npm test` and report both counts.
- `theme-toggle` is registered in `src/test/javascript/setup/loadApp.js`.
- Restart the app so the reviewer can click it at http://localhost:8080.
