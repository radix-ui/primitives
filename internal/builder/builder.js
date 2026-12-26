// @ts-check
import path from 'node:path';
import fs from 'node:fs';
import * as esbuild from 'esbuild';
import ts from 'typescript';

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
  const files = [getIndexEntryFile(relativePath)];

  const PACKAGES_WITH_SUBPATH_EXPORTS = new Set(['radix-ui', '@radix-ui/utils']);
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

  // Declarations are emitted per source module rather than bundled so that
  // declaration maps can point "Go to Definition" at the published `src` files.
  tasks.push(
    emitDeclarations({
      packageDirectoryPath: packageDir,
      tsconfigPath: tsconfig ?? path.join(packageDir, 'tsconfig.json'),
      distDirectoryPath: dist,
    }).then(() => console.log(`TSC: Built ${relativePath}`)),
  );

  await Promise.all(tasks);
  await stripLeakedReactModuleAugmentations(dist);
  await createEsmDeclarations(dist);
}

/**
 * Emits a `.d.ts` file and `.d.ts.map` declaration map for each of the
 * package's own source modules. Sibling workspace packages are resolved as
 * external libraries, so their sources are type-checked but not emitted.
 *
 * @param {{ packageDirectoryPath: string, tsconfigPath: string, distDirectoryPath: string }} options
 */
async function emitDeclarations({ packageDirectoryPath, tsconfigPath, distDirectoryPath }) {
  const sourceDirectoryPath = path.resolve(packageDirectoryPath, 'src');
  const configFile = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  if (configFile.error) {
    throw new Error(formatDiagnostics([configFile.error]));
  }

  const parsedConfig = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    path.dirname(tsconfigPath),
    {
      noEmit: false,
      declaration: true,
      declarationMap: true,
      emitDeclarationOnly: true,
      rootDir: sourceDirectoryPath,
      declarationDir: path.resolve(distDirectoryPath),
    },
    tsconfigPath,
  );
  if (parsedConfig.errors.length > 0) {
    throw new Error(formatDiagnostics(parsedConfig.errors));
  }

  const program = ts.createProgram({
    rootNames: parsedConfig.fileNames,
    options: parsedConfig.options,
    projectReferences: parsedConfig.projectReferences,
  });
  const packageSourceFiles = program
    .getSourceFiles()
    .filter(
      (sourceFile) =>
        !sourceFile.isDeclarationFile && isPathInside(sourceFile.fileName, sourceDirectoryPath),
    );

  /** @type {ts.Diagnostic[]} */
  const diagnostics = [...program.getOptionsDiagnostics(), ...program.getGlobalDiagnostics()];
  for (const sourceFile of packageSourceFiles) {
    diagnostics.push(
      ...program.getSyntacticDiagnostics(sourceFile),
      ...program.getSemanticDiagnostics(sourceFile),
      ...program.emit(sourceFile, undefined, undefined, true).diagnostics,
    );
  }

  if (diagnostics.length > 0) {
    throw new Error(formatDiagnostics(diagnostics));
  }
}

/**
 * @param {readonly ts.Diagnostic[]} diagnostics
 */
function formatDiagnostics(diagnostics) {
  return ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCanonicalFileName: (fileName) => fileName,
    getCurrentDirectory: ts.sys.getCurrentDirectory,
    getNewLine: () => ts.sys.newLine,
  });
}

/**
 * @param {string} filePath
 * @param {string} directoryPath
 */
function isPathInside(filePath, directoryPath) {
  const relativePath = path.relative(directoryPath, path.resolve(filePath));
  return relativePath !== '' && !relativePath.startsWith('..') && !path.isAbsolute(relativePath);
}

/**
 * Source imports use a `.js` extension so TypeScript can resolve them to `.ts` or `.tsx`.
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

const SOURCE_MODULE_EXTENSION_REGEX = /\.(tsx|ts|jsx|js)$/;
const PRESERVED_EXTENSION_REGEX = /\.(mjs|cjs|json|css|node)$/;

/**
 * Points a relative specifier at the `.mjs` build of a source module.
 * Specifiers for files that aren't built from source are returned unchanged.
 * @param {string} specifier
 */
function toEsmSpecifier(specifier) {
  if (PRESERVED_EXTENSION_REGEX.test(specifier)) {
    return specifier;
  }
  return `${specifier.replace(SOURCE_MODULE_EXTENSION_REGEX, '')}.mjs`;
}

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

        return {
          path: toEsmSpecifier(args.path),
          external: true,
        };
      });
    },
  };
}

const RELATIVE_SPECIFIER_PATTERN =
  /(?<=(?:\bfrom\s*|\bimport\s*\(|\bimport\s+))(['"])(\.\.?\/[^'"]+)\1/g;

const SOURCE_MAPPING_URL_PATTERN = /^\/\/# sourceMappingURL=(.+)\.d\.ts\.map$/m;

/**
 * Creates a `.d.mts` file and declaration map next to each emitted `.d.ts`.
 *
 * TypeScript's Node16 resolution maps a `.mjs` specifier in a `.d.mts` file to
 * the sibling `.d.mts`. Source `.js` specifiers stay `.js` in the declaration
 * emit, which would resolve to the CommonJS `.d.ts` instead.
 * @param {string} distDirectoryPath
 */
async function createEsmDeclarations(distDirectoryPath) {
  const distEntries = await fs.promises.readdir(distDirectoryPath, { recursive: true });
  const declarationFilePaths = distEntries
    .map((entry) => entry.toString())
    .filter((fileName) => fileName.endsWith('.d.ts'))
    .map((fileName) => path.resolve(distDirectoryPath, fileName));

  await Promise.all(
    declarationFilePaths.map((declarationFilePath) =>
      createEsmDeclarationFile(declarationFilePath),
    ),
  );
}

/**
 * @param {string} declarationFilePath
 */
async function createEsmDeclarationFile(declarationFilePath) {
  const esmDeclarationFilePath = declarationFilePath.replace(/\.d\.ts$/, '.d.mts');
  const declarationContents = await fs.promises.readFile(declarationFilePath, 'utf-8');
  const esmDeclarationContents = declarationContents
    .replace(
      RELATIVE_SPECIFIER_PATTERN,
      (_match, quote, specifier) => `${quote}${toEsmSpecifier(specifier)}${quote}`,
    )
    .replace(SOURCE_MAPPING_URL_PATTERN, '//# sourceMappingURL=$1.d.mts.map');
  await fs.promises.writeFile(esmDeclarationFilePath, esmDeclarationContents, 'utf-8');

  const declarationMapFilePath = `${declarationFilePath}.map`;
  if (!fs.existsSync(declarationMapFilePath)) {
    return;
  }

  /** @type {{ file: string }} */
  const declarationMap = JSON.parse(await fs.promises.readFile(declarationMapFilePath, 'utf-8'));
  declarationMap.file = path.basename(esmDeclarationFilePath);
  await fs.promises.writeFile(
    `${esmDeclarationFilePath}.map`,
    JSON.stringify(declarationMap),
    'utf-8',
  );
}

/**
 * Source modules exposed as subpath entry points, relative to `src`.
 * The package index entry is added separately by the caller.
 * @param {string} relativePath
 */
function listAdditionalSourceEntryFiles(relativePath) {
  const sourceDirectory = path.resolve(relativePath || '.', 'src');
  return fs
    .readdirSync(sourceDirectory, { recursive: true })
    .map((entry) => entry.toString().split(path.sep).join('/'))
    .filter((file) => isSourceEntryFile(file) && file !== 'index.ts' && file !== 'index.tsx')
    .sort();
}

/**
 * @param {string} relativePath
 * @returns {string}
 */
function getIndexEntryFile(relativePath) {
  const sourceDirectory = path.resolve(relativePath || '.', 'src');
  if (fs.existsSync(path.join(sourceDirectory, 'index.tsx'))) {
    return 'index.tsx';
  }
  return 'index.ts';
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

    // Line breaks are kept so declaration map line numbers stay accurate
    strippedDeclarationContents += declarationContents
      .slice(augmentationStartIndex, contentCursor)
      .replace(/[^\n]/g, '');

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
