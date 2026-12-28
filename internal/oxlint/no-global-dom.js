// @ts-check

const DEFAULT_ALLOWED_WINDOW_PROPERTIES = [
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'queueMicrotask',
];

const RESTRICTED_GLOBALS = ['document', 'window', 'globalThis', 'global'];

const MESSAGES = {
  document:
    'Use `getOwnerDocument` from `@radix-ui/utils/dom` instead of the global `document`. If global `document` is intentional, disable this rule with a comment explaining why.',
  window:
    'Use `getOwnerWindow` from `@radix-ui/utils/dom` instead of the global `window`. If global `window` is intentional, disable this rule with a comment explaining why.',
  globalThis:
    'Avoid accessing `globalThis` directly; use `getOwnerDocument` or `getOwnerWindow` from `@radix-ui/utils/dom` for DOM access. If `globalThis` is intentional, disable this rule with a comment explaining why.',
  global:
    'Avoid accessing `global` directly; use `getOwnerDocument` or `getOwnerWindow` from `@radix-ui/utils/dom` for DOM access. If `global` is intentional, disable this rule with a comment explaining why.',
};

/**
 * @param {any} identifier
 * @param {Set<string>} allowedWindowProperties
 */
function isAllowedWindowMemberAccess(identifier, allowedWindowProperties) {
  const parent = identifier.parent;
  if (!parent || parent.type !== 'MemberExpression' || parent.object !== identifier) {
    return false;
  }

  if (!parent.computed && parent.property.type === 'Identifier') {
    return allowedWindowProperties.has(parent.property.name);
  }

  if (
    parent.computed &&
    parent.property.type === 'Literal' &&
    typeof parent.property.value === 'string'
  ) {
    return allowedWindowProperties.has(parent.property.value);
  }

  return false;
}

const noGlobalDom = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: {
          allowWindowProperties: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        additionalProperties: false,
      },
    ],
  },
  /**
   * @param {any} context
   */
  create(context) {
    const options = context.options[0] ?? {};
    const allowedWindowProperties = new Set(
      options.allowWindowProperties ?? DEFAULT_ALLOWED_WINDOW_PROPERTIES,
    );

    return {
      /**
       * @param {any} programNode
       */
      'Program:exit'(programNode) {
        const globalScope = context.sourceCode.getScope(programNode);
        const reported = new Set();

        /**
         * @param {any} reference
         */
        function checkReference(reference) {
          const identifier = reference.identifier;
          if (!identifier || reported.has(identifier)) {
            return;
          }

          const name = identifier.name;
          if (!Object.prototype.hasOwnProperty.call(MESSAGES, name)) {
            return;
          }

          if (
            name === 'window' &&
            isAllowedWindowMemberAccess(identifier, allowedWindowProperties)
          ) {
            return;
          }

          reported.add(identifier);
          context.report({
            node: identifier,
            message: MESSAGES[/** @type {keyof typeof MESSAGES} */ (name)],
          });
        }

        for (const reference of globalScope.through) {
          checkReference(reference);
        }

        for (const name of RESTRICTED_GLOBALS) {
          const variable = globalScope.set.get(name);
          if (variable) {
            for (const reference of variable.references) {
              checkReference(reference);
            }
          }
        }
      },
    };
  },
};

module.exports = {
  noGlobalDom,
};
