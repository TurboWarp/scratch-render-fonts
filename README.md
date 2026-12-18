# @turbowarp/scratch-render-fonts

```js
const {loadFonts, getFonts} = require('@turbowarp/scratch-render-fonts');

await loadFonts();

console.log(getFonts());
// {
//   'Sans Serif': '@font-face{font-family:"Sans Serif";src:url("data:font/woff2;base64,...");}',
//   'Serif': '@font-face{font-family:"Serif";src:url("data:font/woff2;base64,...");}',
//   ...
// }
```

You'll need to configure your bundler to handle how to import `.woff2` files:

```js
// webpack 5
{test: /\.woff2$/, type: 'asset/resource'} // or 'asset/inline' for a single-file build

// webpack 4
{test: /\.woff2$/, loader: 'url-loader', options: {esModule: false}}
```
