const fs = require('fs');
const path = require('path');
const { loadApp, APP_PATH } = require('./setup/loadApp');

const CSS_PATH = path.join(path.dirname(APP_PATH), 'style.css');
const STORAGE_KEY = 'ops-dashboard-theme';
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)a?\(/;

function theme() {
  return document.documentElement.getAttribute('data-theme');
}

function toggle() {
  return document.getElementById('theme-toggle');
}

/**
 * Fake the OS appearance setting. jsdom has no matchMedia, so the app falls back to
 * light unless a test calls this. switchTo() simulates the OS changing while the page
 * is open.
 */
function stubOs(prefersDark) {
  const listeners = [];
  const query = {
    matches: prefersDark,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (type, fn) => { if (type === 'change') listeners.push(fn); },
    removeEventListener: () => {}
  };
  window.matchMedia = jest.fn(() => query);
  return {
    switchTo(dark) {
      query.matches = dark;
      listeners.forEach((fn) => fn({ matches: dark, media: query.media }));
    }
  };
}

/** One top-level CSS block, e.g. ':root { ... }'. Empty when the stylesheet has none. */
function cssBlock(css, selector) {
  const start = css.indexOf(selector + ' {');
  return start === -1 ? '' : css.slice(start, css.indexOf('}', start) + 1);
}

// Properties that take a colour. Outside the theme blocks their values may only be
// var(--...) plus sizes and line styles, so a named colour like `white` is caught too.
const COLOUR_PROPERTY = /^(?:color|fill|stroke|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?|box-shadow|text-shadow)$/;
const NON_COLOUR_TOKEN = /^(?:\d*\.?\d+(?:px|rem|em|%)?|solid|dashed|dotted|none|inherit|currentColor|transparent)$/;

/** Every colour written directly in a stylesheet, as 'property: value'. */
function hardcodedColours(css) {
  const found = [];
  const declaration = /([\w-]+)\s*:\s*([^;{}]+);/g;
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let match;
  while ((match = declaration.exec(plain)) !== null) {
    const [, property, value] = match;
    const rest = value.replace(/var\(--[\w-]+\)/g, ' ').trim();
    const tokens = rest ? rest.split(/\s+/) : [];
    if (COLOUR.test(value) || (COLOUR_PROPERTY.test(property) && !tokens.every((t) => NON_COLOUR_TOKEN.test(t)))) {
      found.push(property + ': ' + value.trim());
    }
  }
  return found;
}

function variableNames(block) {
  return (block.match(/--[\w-]+(?=\s*:)/g) || []).sort();
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  delete window.matchMedia;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('theme toggle (AC-1)', () => {
  test('sits in the header and switches the theme, naming the theme you will get', async () => {
    await loadApp();
    expect(document.querySelector('#app-header #theme-toggle')).not.toBeNull();
    expect(theme()).toBe('light');
    expect(toggle().textContent).toBe('Dark theme');

    toggle().click();
    expect(theme()).toBe('dark');
    expect(toggle().textContent).toBe('Light theme');

    toggle().click();
    expect(theme()).toBe('light');
    expect(toggle().textContent).toBe('Dark theme');
  });
});

describe('setTheme', () => {
  test('ignores anything but light or dark', async () => {
    const { app } = await loadApp();
    app.setTheme('blue');
    app.setTheme('Dark');
    expect(theme()).toBe('light');
    expect(toggle().textContent).toBe('Dark theme');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('saved choice (AC-3)', () => {
  test('a click is saved and restored when the page loads again', async () => {
    await loadApp();
    toggle().click();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');

    document.documentElement.removeAttribute('data-theme');
    await loadApp();
    expect(theme()).toBe('dark');
    expect(toggle().textContent).toBe('Light theme');
  });

  test('if storage is blocked, the page still loads and the toggle works for the session', async () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const { app } = await loadApp();
    expect(app.state.error).toBeNull();
    expect(theme()).toBe('light');

    toggle().click();
    expect(theme()).toBe('dark');
  });
});

describe('default follows the OS (AC-4)', () => {
  test('nothing saved and the OS prefers dark: starts dark', async () => {
    stubOs(true);
    await loadApp();
    expect(theme()).toBe('dark');
    expect(toggle().textContent).toBe('Light theme');
  });

  test('nothing saved and the OS prefers light, or cannot say: starts light', async () => {
    stubOs(false);
    await loadApp();
    expect(theme()).toBe('light');

    delete window.matchMedia;
    document.documentElement.removeAttribute('data-theme');
    await loadApp();
    expect(theme()).toBe('light');
  });

  test('a saved choice wins over the OS preference', async () => {
    stubOs(true);
    window.localStorage.setItem(STORAGE_KEY, 'light');
    await loadApp();
    expect(theme()).toBe('light');
  });
});

describe('live OS following (AC-5)', () => {
  test('follows the OS while nothing is saved, and stops once a theme is chosen', async () => {
    const os = stubOs(false);
    await loadApp();
    expect(theme()).toBe('light');

    os.switchTo(true);
    expect(theme()).toBe('dark');
    expect(toggle().textContent).toBe('Light theme');

    toggle().click();
    expect(theme()).toBe('light');
    os.switchTo(false);
    os.switchTo(true);
    expect(theme()).toBe('light');
  });
});

describe('colours live in CSS variables (AC-2)', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');
  const light = cssBlock(css, ':root');
  const dark = cssBlock(css, '[data-theme="dark"]');

  test('no colour is written outside the two theme blocks, and none in app.js', () => {
    expect(light).not.toBe('');
    expect(dark).not.toBe('');
    const rest = css.replace(light, '').replace(dark, '');
    expect(hardcodedColours(rest)).toEqual([]);
    expect(fs.readFileSync(APP_PATH, 'utf8')).not.toMatch(COLOUR);
  });

  test('the guard catches hex, rgb() and named colours, and allows variables', () => {
    expect(hardcodedColours('.a { color: white; border: 1px solid black; fill: #fff; background: rgb(0, 0, 0); }'))
      .toEqual(['color: white', 'border: 1px solid black', 'fill: #fff', 'background: rgb(0, 0, 0)']);
    expect(hardcodedColours('.b { color: var(--text); border-left: 4px solid var(--border); border-radius: 4px; }'))
      .toEqual([]);
  });

  test('the dark theme sets every colour variable the light theme defines', () => {
    expect(variableNames(light).length).toBeGreaterThan(0);
    expect(variableNames(dark)).toEqual(variableNames(light));
  });
});
