const FONTS = {};

// Lazy so that Node can load this module without a .woff2 loader.
const getFontSources = () => ({
    'Sans Serif': require('./NotoSans-Medium.woff2'),
    'Serif': require('./SourceSerifPro-Regular.woff2'),
    'Handwriting': require('./handlee-regular.woff2'),
    'Marker': require('./Knewave.woff2'),
    'Curly': require('./Griffy-Regular.woff2'),
    'Pixel': require('./Grand9K-Pixel.woff2'),
    'Scratch': require('./ScratchSavers_b2.woff2')
});

const toURL = source => {
    if (typeof source === 'string') {
        return source;
    }
    return source.default;
};

const readAsDataURL = blob => new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
});

const loadFont = async (fontName, source) => {
    const url = toURL(source);
    try {
        let dataURL = url;
        if (!url.startsWith('data:')) {
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error(`HTTP status ${res.status} for ${url}`);
            }
            const buffer = await res.arrayBuffer();
            dataURL = await readAsDataURL(new Blob([buffer], {type: 'font/woff2'}));
        }
        FONTS[fontName] = `@font-face{font-family:"${fontName}";src:url("${dataURL}");}`;
    } catch (err) {
        console.error(`Cannot load font: ${fontName}`, err);
    }
};

const addFontsToDocument = fontNames => {
    if (document.getElementById('scratch-font-styles')) {
        return;
    }
    let css = '';
    for (const fontName of fontNames) {
        if (FONTS[fontName]) {
            css += FONTS[fontName];
        }
    }
    const documentStyleTag = document.createElement('style');
    documentStyleTag.id = 'scratch-font-styles';
    documentStyleTag.textContent = css;
    const parent = document.body || document.head;
    parent.insertBefore(documentStyleTag, parent.firstChild);
};

const waitForFontsToLoad = async () => {
    if (document.fonts && document.fonts.load) {
        await Promise.all(Object.keys(FONTS).map(fontName => document.fonts.load(`12px "${fontName}"`)));
    }
};

let loadPromise = null;

const loadFonts = () => {
    if (!loadPromise) {
        loadPromise = (async () => {
            try {
                const sources = getFontSources();
                const fontNames = Object.keys(sources);
                await Promise.all(fontNames.map(fontName => loadFont(fontName, sources[fontName])));
                addFontsToDocument(fontNames);
                await waitForFontsToLoad();
            } catch (err) {
                console.error('Cannot load fonts', err);
            }
        })();
    }
    return loadPromise;
};

const getFonts = () => FONTS;

// scratch-svg-renderer calls require('@turbowarp/scratch-render-fonts')()
module.exports = getFonts;
module.exports.getFonts = getFonts;
module.exports.loadFonts = loadFonts;
module.exports.FONTS = FONTS;
