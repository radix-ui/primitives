// @ts-check

/**
 * Relative imports of TypeScript source use a `.js` extension. TypeScript and
 * the bundler resolve that specifier to the `.ts` / `.tsx` file, and Node can
 * load the emitted `.js` file.
 */

const ALLOWED_EXTENSIONS = new Set([
  //
  'js',
  'mjs',
  'cjs',
  'css',
  'json',
  'node',
]);

const SOURCE_EXTENSIONS = new Set(['ts', 'tsx', 'jsx']);

/**
 * @param {string} specifier
 */
function getExtension(specifier) {
  const path = specifier.split('?')[0]?.split('#')[0] ?? specifier;
  const fileName = path.split('/').pop() ?? '';
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex <= 0) {
    return null;
  }
  return fileName.slice(dotIndex + 1);
}

/**
 * @param {string} specifier
 */
function isRelativeSpecifier(specifier) {
  return (
    specifier === '.' ||
    specifier === '..' ||
    specifier.startsWith('./') ||
    specifier.startsWith('../')
  );
}

/**
 * @param {string} specifier
 */
function isDirectorySpecifier(specifier) {
  return specifier === '.' || specifier === '..' || specifier.endsWith('/');
}

/**
 * @param {string} specifier
 */
function getReportMessage(specifier) {
  if (isDirectorySpecifier(specifier)) {
    const indexSpecifier = `${specifier.replace(/\/$/, '')}/index.js`;
    return `Directory import "${specifier}" must reference a file, e.g. "${indexSpecifier}".`;
  }
  if (SOURCE_EXTENSIONS.has(getExtension(specifier) ?? '')) {
    return `Import "${specifier}" with a .js extension. TypeScript resolves it to the TypeScript source.`;
  }
  return `Relative import "${specifier}" must include a .js extension.`;
}

/**
 * @param {{ report: (descriptor: { node: object, message: string }) => void }} context
 * @param {{ value?: unknown }} source
 */
function checkSpecifier(context, source) {
  if (typeof source.value !== 'string' || !isRelativeSpecifier(source.value)) {
    return;
  }

  const extension = getExtension(source.value);
  if (extension && ALLOWED_EXTENSIONS.has(extension)) {
    return;
  }

  context.report({
    node: source,
    message: getReportMessage(source.value),
  });
}

const requireJsExtension = {
  meta: {
    type: 'problem',
    schema: [],
  },
  /**
   * @param {{ report: (descriptor: { node: object, message: string }) => void }} context
   */
  create(context) {
    /**
     * @param {{ source?: { value?: unknown, type?: string } | null }} node
     */
    function checkDeclaration(node) {
      if (node.source) {
        checkSpecifier(context, node.source);
      }
    }

    return {
      ImportDeclaration: checkDeclaration,
      ExportAllDeclaration: checkDeclaration,
      ExportNamedDeclaration: checkDeclaration,
      /**
       * @param {{ source: { type?: string, value?: unknown } }} node
       */
      ImportExpression(node) {
        if (node.source.type === 'Literal') {
          checkSpecifier(context, node.source);
        }
      },
    };
  },
};

module.exports = {
  meta: { name: 'radix' },
  rules: {
    'require-js-extension': requireJsExtension,
  },
};
