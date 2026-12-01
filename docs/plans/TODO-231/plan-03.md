# Plan: TODO-231, light/dark theme toggle

**Ticket:** [`docs/tickets/TODO-231.md`](../../tickets/TODO-231.md)
**Revision:** 03
**Status:** Approved
**Baseline:** Jest 59/59 passing, Java 25 tests (branch `feature/TODO-231-theme-toggle`, PR open on the fork)
**Fences:** Frontend only. No Java changes. No new dependencies. If this plan and the ticket disagree, the ticket wins.

## Revision reason

**Why:** after the PR was opened, the user changed the default theme decision: ignore the OS setting and start in dark mode by default. This replaces the "follow the OS" decision from plan-01/plan-02.

**What changed from plan-02:**

- **AC-4 rewritten:** with nothing saved, the dashboard starts dark. The OS setting is ignored.
- **AC-5 removed:** live OS following no longer applies, since the OS setting isn't used at all.
- **`app.js`:** remove the OS code (`matchMedia`, the change listener, `themeChosen`). `resolveTheme(stored)` loses its second parameter. The theme code gets smaller.
- **`index.html`:** `<html data-theme="dark">` and the button starts as "Light theme", so the default paints dark before the script runs. This also fixes /code-review finding #3 (flash of light on load) for everyone on the default.
- **Tests:** update the AC-1, AC-3, AC-4 and `setTheme` tests for the dark default. Remove the AC-5 test. Add one test that the page is dark before the script runs.

## Decisions made

| Question | Decision |
|---|---|
| Default theme when nothing is saved | **Dark. The OS setting is ignored** (changed in this revision; was "follow the OS") |
| How the toggle shows what a click will do (AC-1) | Text that names the theme you'll get: "Dark theme" / "Light theme" |
| Follow OS changes while the page is open? | No longer applies (AC-5 removed) |

### Acceptance criteria changes in the ticket

> **AC-4** When no theme is saved, the dashboard starts in the dark theme. The OS setting
> (`prefers-color-scheme`) is ignored. A saved choice always wins.
>
> ~~AC-5~~ Removed.

## Files to touch

| File | Change | Why |
|---|---|---|
| `docs/tickets/TODO-231.md` | Rewrite AC-4, remove AC-5, update the Decisions section | The ticket is the source of truth |
| `src/main/resources/static/index.html` | `<html lang="en" data-theme="dark">`; the toggle's starting label becomes "Light theme" | The default paints dark before `app.js` runs, with no light flash |
| `src/main/resources/static/app.js` | Delete `DARK_QUERY`, `darkQuery`, `onOsThemeChange`, the change listener and `state.themeChosen`. `resolveTheme(stored)` returns the saved theme if valid, otherwise `'dark'` | AC-4; removes code that no longer has a job |
| `src/test/javascript/helpers.test.js` | Update the 3 `resolveTheme` tests for the new rule | AC-4 |
| `src/test/javascript/theme.test.js` | Update the tests for the dark default, remove AC-5, add the first-paint test | AC-1, AC-3, AC-4 |

`style.css` doesn't change: both palettes stay as they are.

## Tests first

### `resolveTheme` (`helpers.test.js`)

1. A saved `light` or `dark` is used.
2. Nothing saved gives `dark`.
3. A saved value that isn't `light` or `dark` is ignored and gives `dark`.

### User flows (`theme.test.js`)

4. **AC-1:** the toggle starts as "Light theme" on a dark page. A click switches to light, and another click switches back.
5. **AC-3:** a click saves `light`, and loading again restores light.
6. **AC-3, robustness:** with storage blocked, the page loads dark and the toggle still works.
7. **AC-4:** nothing saved and the OS prefers light: the page still starts dark.
8. **AC-4:** a saved `light` wins over the dark default.
9. **AC-4, first paint (new):** `index.html` has `data-theme="dark"` on `<html>` and the toggle starts as "Light theme", so the page is dark before `app.js` runs.
10. **`setTheme`:** ignores anything but `light` or `dark`; the page stays dark.
11. **AC-2 guards:** unchanged.

Removed: the AC-5 live-following test and the "no `matchMedia` gives light" test.

### Expected counts

- Jest: 58 (59, minus the AC-5 test, minus one AC-4 test, plus the first-paint test). Still above the lab-2 baseline of 48.
- Java: 25, unchanged.

## Design notes

- **Simpler:** the OS code was the most complex part of the feature. Removing it leaves one rule: saved choice, otherwise dark.
- **Default in two places:** "dark" now appears in `index.html` (first paint) and in `resolveTheme` (the rule). The first-paint test (9) fails if they ever disagree.
- **Trade-off:** someone who saved `light` sees the dark default for a moment on a slow load, before `app.js` applies their choice. That's the reverse of the old flash, and it only affects people who chose light, not the night wall screen.
- **Security:** unchanged. The saved value is still checked against `light` and `dark`, and storage errors are still caught.
- **Review findings:** #2 (old Safari) and #5 (saved theme overridden by the OS) were both about OS following, so they no longer apply. #3 (flash) is fixed for the default case.

## Shipping

- One new commit on `feature/TODO-231-theme-toggle`: "TODO-231: start in dark theme, ignore the OS setting".
- Push to the fork, which updates PR #1.
- Update the PR description: the How, How to verify and Left out sections still describe OS following.

## Open decisions

None.

## Definition of done

- Run `./mvnw test` and `npm test` and report both counts.
- No new element ids (the harness registration is unchanged).
- Restart the app so the reviewer can click it at http://localhost:8080.
