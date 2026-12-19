const {test, beforeEach} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SRC = path.join(__dirname, '..', 'src');
const FONT_FILES = {
    'Sans Serif': 'NotoSans-Medium.woff2',
    'Serif': 'SourceSerifPro-Regular.woff2',
    'Handwriting': 'handlee-regular.woff2',
    'Marker': 'Knewave.woff2',
    'Curly': 'Griffy-Regular.woff2',
    'Pixel': 'Grand9K-Pixel.woff2',
    'Scratch': 'ScratchSavers_b2.woff2'
};

let woff2Export;
let fetchCalls;
let failingFile;
let styleTags;
let loadedFonts;

require.extensions['.woff2'] = (module, filename) => {
    module.exports = woff2Export(`/static/${path.basename(filename)}`);
};

global.fetch = url => {
    fetchCalls.push(url);
    const file = path.basename(url);
    if (file === failingFile) {
        return Promise.resolve({ok: false, status: 404});
    }
    const data = fs.readFileSync(path.join(SRC, file));
    return Promise.resolve({
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.resolve(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
    });
};

global.FileReader = class {
    readAsDataURL (blob) {
        blob.arrayBuffer().then(buffer => {
            this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString('base64')}`;
            this.onload();
        });
    }
};

global.document = {
    getElementById: id => styleTags.find(tag => tag.id === id) || null,
    createElement: () => ({}),
    body: {
        firstChild: null,
        insertBefore: tag => styleTags.push(tag)
    },
    fonts: {
        load: font => {
            loadedFonts.push(font);
            return Promise.resolve([]);
        }
    }
};

const freshModule = () => {
    for (const key of Object.keys(require.cache)) {
        if (key.startsWith(SRC)) {
            delete require.cache[key];
        }
    }
    return require('../src/index.js');
};

beforeEach(() => {
    woff2Export = url => url;
    fetchCalls = [];
    failingFile = null;
    styleTags = [];
    loadedFonts = [];
});

test('can be required without a bundler', () => {
    delete require.extensions['.woff2'];
    try {
        const getFonts = freshModule();
        assert.equal(typeof getFonts, 'function');
        assert.deepEqual(getFonts(), {});
    } finally {
        require.extensions['.woff2'] = (module, filename) => {
            module.exports = woff2Export(`/static/${path.basename(filename)}`);
        };
    }
});

test('loadFonts loads every font as an inline woff2 @font-face', async () => {
    const getFonts = freshModule();
    assert.deepEqual(getFonts(), {});
    await getFonts.loadFonts();

    const fonts = getFonts();
    assert.deepEqual(Object.keys(fonts), Object.keys(FONT_FILES));
    for (const [fontName, file] of Object.entries(FONT_FILES)) {
        const base64 = fs.readFileSync(path.join(SRC, file)).toString('base64');
        const expected = `@font-face{font-family:"${fontName}";src:url("data:font/woff2;base64,${base64}");}`;
        assert.equal(fonts[fontName], expected);
    }
    assert.equal(getFonts.FONTS, fonts);
    assert.equal(getFonts.getFonts, getFonts);
});

test('loadFonts adds one style tag in a stable order and waits for each font', async () => {
    const getFonts = freshModule();
    await getFonts.loadFonts();
    assert.equal(styleTags.length, 1);
    assert.equal(styleTags[0].id, 'scratch-font-styles');
    const expectedCSS = Object.keys(FONT_FILES)
        .map(name => getFonts()[name])
        .join('');
    assert.equal(styleTags[0].textContent, expectedCSS);
    assert.deepEqual(loadedFonts, Object.keys(FONT_FILES).map(name => `12px "${name}"`));
});

test('loadFonts only fetches once', async () => {
    const getFonts = freshModule();
    const first = getFonts.loadFonts();
    const second = getFonts.loadFonts();
    assert.equal(first, second);
    await first;
    await getFonts.loadFonts();
    assert.equal(fetchCalls.length, Object.keys(FONT_FILES).length);
});

test('adds the style tag to <head> if <body> does not exist yet', async () => {
    const body = global.document.body;
    const headTags = [];
    global.document.body = null;
    global.document.head = {firstChild: null, insertBefore: tag => headTags.push(tag)};
    try {
        const getFonts = freshModule();
        await getFonts.loadFonts();
        assert.equal(headTags.length, 1);
        assert.equal(headTags[0].id, 'scratch-font-styles');
    } finally {
        global.document.body = body;
        delete global.document.head;
    }
});

test('accepts loaders that export an ES module default', async () => {
    woff2Export = url => ({default: url, __esModule: true});
    const getFonts = freshModule();
    await getFonts.loadFonts();
    assert.equal(Object.keys(getFonts()).length, Object.keys(FONT_FILES).length);
    assert.ok(fetchCalls.every(url => url.startsWith('/static/')));
});

test('uses data: URLs from the loader without fetching them', async () => {
    woff2Export = url => `data:font/woff2;base64,${fs.readFileSync(path.join(SRC, path.basename(url))).toString('base64')}`;
    const getFonts = freshModule();
    await getFonts.loadFonts();
    assert.equal(fetchCalls.length, 0);
    for (const [fontName, file] of Object.entries(FONT_FILES)) {
        assert.ok(getFonts()[fontName].includes(fs.readFileSync(path.join(SRC, file)).toString('base64')));
    }
});

test('a font that fails to load is skipped', async t => {
    failingFile = 'Knewave.woff2';
    const errors = [];
    t.mock.method(console, 'error', (...args) => errors.push(args));
    const getFonts = freshModule();
    await getFonts.loadFonts();
    assert.equal('Marker' in getFonts(), false);
    assert.equal(Object.keys(getFonts()).length, Object.keys(FONT_FILES).length - 1);
    assert.equal(errors.length, 1);
    assert.equal(errors[0][0], 'Cannot load font: Marker');
    assert.equal(errors[0][1].message, 'HTTP status 404 for /static/Knewave.woff2');
});
