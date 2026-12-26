/**
 * Adapted from Base UI
 * https://github.com/mui/base-ui/blob/master/packages/utils/src/platform/index.ts
 *
 * MIT License
 *
 * Copyright (c) 2019 Material-UI SAS
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

/**
 * Static platform detection, evaluated once at module load.
 *
 * The boolean groups (`os`, `engine`, `screenReader`, `env`) derive their flags
 * from `navigator` and are SSR-safe — every flag is `false` when `navigator` is
 * undefined. The `mediaQuery` group instead exposes CSS query strings, constant
 * in every environment and evaluated by the browser at style-resolution time.
 *
 * Scope is intentionally limited to traits that don't change at runtime (OS,
 * rendering engine, environment). Dynamic capabilities like input modality
 * (pointer/touch/hover) belong in a separate feature-detection layer because
 * they can change mid-session (e.g. plugging in a mouse).
 *
 * Import as a namespace and pick the most precise group for the quirk:
 *
 * ```ts
 * import { platform } from '@radix-ui/utils/platform';
 * if (platform.os.mac) { ... }
 * if (platform.engine.webkit) { ... }
 * ```
 *
 * Each category is its own module under `./platform/*`, so unused namespaces
 * tree-shake away.
 *
 *   - `os.*` for OS-specific behavior (keyboard shortcuts, native menus).
 *   - `engine.*` for rendering-engine bugs (CSS, layout, focus).
 *   - `screenReader.*` for AT-specific accessibility workarounds.
 *   - `env.*` for test-environment gating.
 *   - `mediaQuery.*` for CSS-side platform detection (`@supports`/`@media` query strings).
 */
export * as platform from './platform/parts.js';
