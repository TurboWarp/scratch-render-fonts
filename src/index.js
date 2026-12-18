const FONTS = {};

// Lazy so that Node can load this module without a .woff2 loader.
const getFontSources = () => ({
    /* eslint-disable global-require */
    'Sans Serif': require('./NotoSans-Medium.woff2'),
    'Serif': require('./SourceSerifPro-Regular.woff2'),
    'Handwriting': require('./handlee-regular.woff2'),
    'Marker': require('./Knewave.woff2'),
    'Curly': require('./Griffy-Regular.woff2'),
    'Pixel': require('./Grand9K-Pixel.woff2'),
    'Scratch': require('./ScratchSavers_b2.woff2')
    /* eslint-enable global-require */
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

const loadFont = (fontName, source) => fetch(toURL(source))
    .then(res => {
        if (!res.ok) {
            throw new Error(`HTTP status ${res.status}`);
        }
        return res.arrayBuffer();
    })
    .then(buffer => readAsDataURL(new Blob([buffer], {type: 'font/woff2'})))
    .then(url => {
        FONTS[fontName] = `@font-face{font-family:"${fontName}";src:url("${url}");}`;
    })
    .catch(err => {
        // eslint-disable-next-line no-console
        console.error(`Cannot load font: ${fontName}`, err);
    });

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

const waitForFontsToLoad = () => {
    const promises = [];
    if (document.fonts && document.fonts.load) {
        for (const fontName of Object.keys(FONTS)) {
            promises.push(document.fonts.load(`12px ${fontName}`));
        }
    }
    return Promise.all(promises);
};

let loadPromise = null;

const loadFonts = () => {
    if (!loadPromise) {
        const sources = getFontSources();
        const fontNames = Object.keys(sources);
        loadPromise = Promise.all(fontNames.map(fontName => loadFont(fontName, sources[fontName])))
            .then(() => {
                addFontsToDocument(fontNames);
                return waitForFontsToLoad();
            })
            .then(() => {})
            .catch(err => {
                // eslint-disable-next-line no-console
                console.error('Cannot load fonts', err);
            });
    }
    return loadPromise;
};

const getFonts = () => FONTS;

// scratch-svg-renderer calls require('@turbowarp/scratch-render-fonts')()
module.exports = getFonts;
module.exports.getFonts = getFonts;
module.exports.loadFonts = loadFonts;
module.exports.FONTS = FONTS;
