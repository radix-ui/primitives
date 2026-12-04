// @ts-check
import path from 'node:path';
import fs from 'node:fs';
import * as esbuild from 'esbuild';
import * as tsup from 'tsup';

const DECLARATION_FILE_REGEX = /\.d\.(ts|mts)$/;
const REACT_MODULE_AUGMENTATION_START_REGEX = /declare module ['"]react['"]\s*\{/g;

/**
 * @param {string} relativePath
 */
export async function build(relativePath) {
  const packageJsonPath = path.resolve(relativePath, 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    return;
  }

  const packageJsonContents = await fs.promises.readFile(packageJsonPath, 'utf-8').catch(() => {
    console.error(`Failed to read package.json file at ${packageJsonPath}`);
    process.exit(1);
  });

  /** @type {PackageJson} */
  let packageJson;
  try {
    packageJson = JSON.parse(packageJsonContents);
  } catch {
    console.error(`Failed to parse package.json file at ${packageJsonPath}`);
    process.exit(1);
  }

  const tasks = [];
  const pkg = packageJson.name;
  const files = ['index.ts'];

  const PACKAGES_WITH_SUBPATH_EXPORTS = new Set(['radix-ui']);
  const bundle = !PACKAGES_WITH_SUBPATH_EXPORTS.has(pkg);

  if (pkg === '@radix-ui/env-check') {
    // Additional files exposed to consumers
    files.push(
      //
      'internal/is-development.false.ts',
      'internal/is-development.true.ts',
    );
  } else if (PACKAGES_WITH_SUBPATH_EXPORTS.has(pkg)) {
    // These packages expose every module in `src` as its own subpath entry
    // point, so build all of them
    files.push(...listAdditionalSourceEntryFiles(relativePath));
  }

  const packageDir = relativePath || '.';
  const entryPoints = files.map((file) => `${packageDir}/src/${file}`);
  const dist = `${packageDir}/dist`;
  const tsconfigPath = path.join(packageDir, 'tsconfig.lib.json');
  const tsconfig = fs.existsSync(tsconfigPath) ? tsconfigPath : undefined;

  /** @type {esbuild.BuildOptions} */
  const esbuildConfig = {
    entryPoints: entryPoints,
    bundle,
    sourcemap: true,
    format: 'cjs',
    target: 'es2022',
    outdir: dist,
    keepNames: true,
    tsconfig,
  };

  if (bundle) {
    // Left as imports so each package can be resolved by the consumer.
    esbuildConfig.external = ['@radix-ui/*'];
    esbuildConfig.packages = 'external';
  }

  tasks.push(esbuild.build(esbuildConfig).then(() => console.log(`CJS: Built ${relativePath}`)));
  tasks.push(
    esbuild
      .build(createEsmBuildConfig(esbuildConfig, bundle))
      .then(() => console.log(`ESM: Built ${relativePath}`)),
  );

  // tsup is used to emit d.ts files only (esbuild can't do that).
  //
  // Notes:
  // 1. Emitting d.ts files is super slow for whatever reason.
  // 2. It could have fully replaced esbuild (as it uses that internally),
  //    but at the moment its esbuild version is somewhat outdated.
  //    It’s also harder to configure and esbuild docs are more thorough.
  tasks.push(
    tsup
      .build({
        entry: entryPoints,
        format: ['cjs', 'esm'],
        dts: { only: true },
        tsconfig,
        outDir: dist,
        silent: true,
        bundle,
        external: [/@radix-ui\/.+/],
      })
      .then(() => console.log(`TSC: Built ${relativePath}`)),
  );

  await Promise.all(tasks);
  await stripLeakedReactModuleAugmentations(dist);
  if (!bundle) {
    await addExplicitExtensionsToEsmDeclarations(dist);
  }
}

/**
 * Source imports use a `.js` extension so TypeScript can resolve them to `.ts`.
 * Published ESM files are `.mjs`, next to the CommonJS `.js` build, so those
 * relative specifiers are rewritten to `.mjs`. Otherwise `react.mjs` would
 * load the CommonJS sibling. Bundling is enabled only to perform that rewrite
 * and mark the imports external, which keeps one output file per source module.
 * @param {esbuild.BuildOptions} esbuildConfig
 * @param {boolean} bundle
 * @returns {esbuild.BuildOptions}
 */
function createEsmBuildConfig(esbuildConfig, bundle) {
  /** @type {esbuild.BuildOptions} */
  const esmBuildConfig = {
    ...esbuildConfig,
    format: 'esm',
    outExtension: { '.js': '.mjs' },
  };

  if (!bundle) {
    esmBuildConfig.bundle = true;
    esmBuildConfig.packages = 'external';
    esmBuildConfig.external = ['@radix-ui/*'];
    esmBuildConfig.plugins = [explicitRelativeEsmExtensionPlugin()];
  }

  return esmBuildConfig;
}

const SCRIPT_MODULE_EXTENSION_REGEX = /\.(tsx|ts|mts|cts|jsx|js|mjs|cjs)$/;

/**
 * @returns {esbuild.Plugin}
 */
function explicitRelativeEsmExtensionPlugin() {
  return {
    name: 'explicit-relative-esm-extension',
    setup(build) {
      build.onResolve({ filter: /^\.{1,2}\// }, (args) => {
        if (args.kind === 'entry-point') {
          return null;
        }

        const fileName = args.path.split('/').pop() ?? '';
        const isScriptModule =
          SCRIPT_MODULE_EXTENSION_REGEX.test(fileName) || !fileName.includes('.');
        if (!isScriptModule) {
          return { path: args.path, external: true };
        }

        const specifierWithoutExtension = args.path.replace(SCRIPT_MODULE_EXTENSION_REGEX, '');
        return {
          path: `${specifierWithoutExtension}.mjs`,
          external: true,
        };
      });
    },
  };
}

const RELATIVE_SPECIFIER_PATTERN =
  /(?<=(?:\bfrom\s*|\bimport\s*\(|\bimport\s+))(['"])(\.\.?\/[^'"]+)\1/g;

/**
 * TypeScript's Node16 resolution maps a `.mjs` specifier in a `.d.mts` file to
 * the sibling `.d.mts`. Source `.js` specifiers stay `.js` in the declaration
 * emit, which would resolve to the CommonJS `.d.ts` instead.
 * @param {string} distDirectoryPath
 */
async function addExplicitExtensionsToEsmDeclarations(distDirectoryPath) {
  const distEntries = await fs.promises.readdir(distDirectoryPath, { recursive: true });
  const declarationFiles = distEntries
    .map((entry) => entry.toString())
    .filter((fileName) => fileName.endsWith('.d.mts'))
    .map((fileName) => path.resolve(distDirectoryPath, fileName));

  await Promise.all(
    declarationFiles.map((declarationFilePath) =>
      addExplicitExtensionsToDeclarationFile(declarationFilePath),
    ),
  );
}

/**
 * @param {string} declarationFilePath
 */
async function addExplicitExtensionsToDeclarationFile(declarationFilePath) {
  const declarationContents = await fs.promises.readFile(declarationFilePath, 'utf-8');
  const declarationContentsWithExtensions = declarationContents.replace(
    RELATIVE_SPECIFIER_PATTERN,
    (match, quote, specifier) => {
      const fileName = specifier.split('/').pop() ?? '';
      if (fileName.endsWith('.js')) {
        return `${quote}${specifier.slice(0, -'.js'.length)}.mjs${quote}`;
      }
      if (fileName.includes('.')) {
        return match;
      }
      return `${quote}${specifier}.mjs${quote}`;
    },
  );

  if (declarationContents === declarationContentsWithExtensions) {
    return;
  }

  await fs.promises.writeFile(declarationFilePath, declarationContentsWithExtensions, 'utf-8');
}

/**
 * Source modules exposed as subpath entry points, relative to `src`.
 * `index.ts` is added separately by the caller.
 * @param {string} relativePath
 */
function listAdditionalSourceEntryFiles(relativePath) {
  const sourceDirectory = path.resolve(relativePath || '.', 'src');
  return fs
    .readdirSync(sourceDirectory, { recursive: true })
    .map((entry) => entry.toString().split(path.sep).join('/'))
    .filter((file) => isSourceEntryFile(file) && file !== 'index.ts')
    .sort();
}

/**
 * @param {string} file
 */
function isSourceEntryFile(file) {
  const isTypeScriptModule =
    (file.endsWith('.ts') || file.endsWith('.tsx')) && !file.endsWith('.d.ts');
  const isTest = file.endsWith('.test.ts') || file.endsWith('.test.tsx');
  return isTypeScriptModule && !isTest;
}

/**
 * @typedef {{ name: string }} PackageJson
 */

/**
 * Prevent global React module augmentations from leaking to consumers through published types.
 * @param {string} distDirectoryPath
 */
async function stripLeakedReactModuleAugmentations(distDirectoryPath) {
  const distEntries = await fs.promises
    .readdir(distDirectoryPath, { recursive: true })
    .catch(() => []);
  const declarationFilePaths = distEntries
    .map((entry) => entry.toString())
    .filter((fileName) => DECLARATION_FILE_REGEX.test(fileName))
    .map((fileName) => path.resolve(distDirectoryPath, fileName));

  await Promise.all(
    declarationFilePaths.map((declarationFilePath) =>
      stripReactModuleAugmentationsFromDeclarationFile(declarationFilePath),
    ),
  );
}

/**
 * @param {string} declarationFilePath
 */
async function stripReactModuleAugmentationsFromDeclarationFile(declarationFilePath) {
  const declarationContents = await fs.promises.readFile(declarationFilePath, 'utf-8');
  const declarationContentsWithoutAugmentations =
    removeReactModuleAugmentations(declarationContents);

  if (declarationContents === declarationContentsWithoutAugmentations) {
    return;
  }

  await fs.promises.writeFile(
    declarationFilePath,
    declarationContentsWithoutAugmentations,
    'utf-8',
  );
}

/**
 * @param {string} declarationContents
 */
function removeReactModuleAugmentations(declarationContents) {
  REACT_MODULE_AUGMENTATION_START_REGEX.lastIndex = 0;

  let strippedDeclarationContents = '';
  let contentCursor = 0;
  let reactModuleAugmentationMatch;

  while (
    (reactModuleAugmentationMatch =
      REACT_MODULE_AUGMENTATION_START_REGEX.exec(declarationContents)) !== null
  ) {
    const augmentationStartIndex = reactModuleAugmentationMatch.index;
    const openingBraceIndex = REACT_MODULE_AUGMENTATION_START_REGEX.lastIndex - 1;
    const augmentationEndIndex = getMatchingClosingBraceIndex(
      declarationContents,
      openingBraceIndex,
    );

    if (augmentationEndIndex === -1) {
      throw new Error(
        `Could not find end of React module augmentation near index ${augmentationStartIndex}.`,
      );
    }

    strippedDeclarationContents += declarationContents.slice(contentCursor, augmentationStartIndex);
    contentCursor = augmentationEndIndex + 1;

    while (
      contentCursor < declarationContents.length &&
      /\s/.test(declarationContents.charAt(contentCursor))
    ) {
      contentCursor += 1;
    }

    if (declarationContents.charAt(contentCursor) === ';') {
      contentCursor += 1;
    }

    while (
      contentCursor < declarationContents.length &&
      (declarationContents.charAt(contentCursor) === '\n' ||
        declarationContents.charAt(contentCursor) === '\r')
    ) {
      contentCursor += 1;
    }

    REACT_MODULE_AUGMENTATION_START_REGEX.lastIndex = contentCursor;
  }

  if (contentCursor === 0) {
    return declarationContents;
  }

  strippedDeclarationContents += declarationContents.slice(contentCursor);
  return strippedDeclarationContents;
}

/**
 * @param {string} content
 * @param {number} openingBraceIndex
 */
function getMatchingClosingBraceIndex(content, openingBraceIndex) {
  let braceDepth = 1;
  let index = openingBraceIndex + 1;

  while (index < content.length) {
    const currentCharacter = content[index];
    const nextCharacter = content[index + 1];

    if (currentCharacter === "'" || currentCharacter === '"' || currentCharacter === '`') {
      index = skipStringLiteral(content, index, currentCharacter);
      continue;
    }

    if (currentCharacter === '/' && nextCharacter === '/') {
      index = skipLineComment(content, index);
      continue;
    }

    if (currentCharacter === '/' && nextCharacter === '*') {
      index = skipBlockComment(content, index);
      continue;
    }

    if (currentCharacter === '{') {
      braceDepth += 1;
    } else if (currentCharacter === '}') {
      braceDepth -= 1;

      if (braceDepth === 0) {
        return index;
      }
    }

    index += 1;
  }

  return -1;
}

/**
 * @param {string} content
 * @param {number} startIndex
 * @param {"'" | '"' | "`"} quoteCharacter
 */
function skipStringLiteral(content, startIndex, quoteCharacter) {
  let index = startIndex + 1;

  while (index < content.length) {
    const currentCharacter = content[index];

    if (currentCharacter === '\\') {
      index += 2;
      continue;
    }

    if (currentCharacter === quoteCharacter) {
      return index + 1;
    }

    index += 1;
  }

  return index;
}

/**
 * @param {string} content
 * @param {number} startIndex
 */
function skipLineComment(content, startIndex) {
  let index = startIndex + 2;

  while (index < content.length && content[index] !== '\n') {
    index += 1;
  }

  return index;
}

/**
 * @param {string} content
 * @param {number} startIndex
 */
function skipBlockComment(content, startIndex) {
  let index = startIndex + 2;

  while (index < content.length - 1) {
    if (content[index] === '*' && content[index + 1] === '/') {
      return index + 2;
    }

    index += 1;
  }

  return content.length;
}
