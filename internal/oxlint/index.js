// @ts-check

const requireJsExtensionPlugin = require('./require-js-extension.js');
const { noGlobalDom } = require('./no-global-dom.js');

module.exports = {
  meta: { name: 'radix' },
  rules: {
    ...requireJsExtensionPlugin.rules,
    'no-global-dom': noGlobalDom,
  },
};
