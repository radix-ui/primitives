# Radix Primitives

Radix Primitives is for building high-quality, accessible design systems and web apps.

## Architecture

This project is a monorepo managed with [pnpm](https://pnpm.io/). It uses the following tools:

- [vitest](https://vitest.dev/) for unit testing
- [storybook](https://storybook.js.org/) for component documentation
- [playwright](https://playwright.dev/) for end-to-end testing
- [Changesets](https://github.com/Changesets/Changesets) for versioning and publishing
- [oxlint](https://oxc.rs/docs/guide/usage/linter) for linting
- [oxfmt](https://oxc.rs/docs/guide/usage/formatter) for formatting

## Tech Constraints

- **pnpm** only
- **TypeScript** only (local scripts can use JavaScript with `// @ts-check` and type annotations)

## Commands

```bash
pnpm lint         # Lint the project
pnpm format       # Format the project
pnpm types:check  # Type check the project
pnpm test         # Run tests
pnpm build        # Build the project
```

## Adding a new package

Most packages are React-specific and live in a directory that matches the convention `packages/react/{package-id}`. For example, `@radix-ui/react-accordion` lives in `packages/react/accordion`.

New packages should follow the same general folder structure as existing packages:

```
packages/react/
  - {package-id}/
    - src/
      - {package-id}.tsx
      - index.ts
    - CHANGELOG.md
    - package.json
    - README.md
    - tsconfig.json
```

Reference other packages and copy their `package.json`, `README.md`, and `tsconfig.json` structure for new packages. devDependencies and peerDependencies should use consistent version ranges across the repo.

## Testing

- Prefer repetition over abstraction in tests

## Code conventions

- [ ] Prefer braces for control flow statements (if, for, while, etc.) over the `one-liner` syntax
- [ ] Prefer braces for switch cases
- [ ] Explicitly check `never` cases for more exhaustive type checking (eg. `value satisfies never`)
- [ ] Prefer clear variable/function names over abbreviations (long descriptive names are good if they clarify the intent)

## State updates on mount

Mounting a closed or idle component shouldn't schedule a state update unless its rendered output depends on one. Setting state from a callback ref or a layout effect renders the component a second time, synchronously. In React 19, enough of those in a row throw "Maximum update depth exceeded", even without an infinite loop (see [#4339](https://github.com/radix-ui/primitives/issues/4339) and [#4477](https://github.com/radix-ui/primitives/issues/4477)).

- This includes state setters passed through context (eg. `ref={context.onTriggerChange}`) and updates that set the same value.
- If only event handlers or effects need a DOM node, store it in a ref instead of state.
- If mounted content needs to re-render when the node changes, store it in a ref and let the content subscribe to changes. See `subscribeToAnchorChange` in `packages/react/popper/src/popper.tsx`.
- Setting state from a callback ref is fine in content that only mounts once it's open.

`packages/react/radix-ui/src/mount-updates.test.tsx` checks this for every public primitive. Add new primitives to it, and don't add to `KNOWN_FAILURES` to get a change passing.

## Pre-commit checklist

- [ ] Run `pnpm lint --fix` to handle auto-fixable linting errors, then fix any remaining linting errors
- [ ] Run `pnpm format`

## PR checklist

- [ ] `pnpm format:check` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes
- [ ] `pnpm types:check` passes
- [ ] Follows commit message conventions:
  - [ ] Commit message is succinct and prefixed with the affected package name. Exceptions to the prefix rule:
    - If changes are wide-ranging and affect multiple packages, omit the package name if it makes a succinct headline commit is too long
    - No packages are affected (cosmetic )
  - [ ] Avoid Conventional Commit message format (`feat:`, `fix:`, `feat!:` for breaking)
  - [ ] Avoid including too many implementation details in the commit message; prefer concise descriptions
- [ ] PR title follows same conventions as commit messages
- [ ] PR description is concise and includes a summary of the changes. Again, avoid including too many implementation details; prefer concise descriptions.
- [ ] Include a link to the relevant issue in the PR description (if applicable)
- [ ] Include a Changeset if the change affects a published package. See below for details on how to write a Changeset.

## Writing a Changeset

A Changeset is a file that describes a change to a package. It is used to generate a changelog and to version the package.

The Changeset file is located in the `changesets` directory. It is named after the package that is being changed.

To create a new Changeset, run `pnpm changeset` and follow the prompts.

## Changeset guidelines

- Include the `radix-ui` package in the changeset even if it is not the package that is directly being changed.
  - All changes should trigger a new release of the `radix-ui` package, but note that a minor or major release of a sub-package does not necessarily trigger the same type of release for the `radix-ui` package. For example, an internal utility package may make major changes that don't impact the public API of the `radix-ui` package. Use judgment here.
- Keep change entries succinct. Avoid using too many words or implementation details; prefer concise descriptions of what the end-user needs to know and how they are impacted.
- Changesets should follow consistent formatting, tense, and writing style.
  - Start with a past tense action verb ("Fixed...", "Removed...", "Added...", etc.)
  - End single-sentence entries with a period.
- If a change necessitates a release but does not have any behavioral impact that is relevant to the end-user, the entry can simply say "Internal changes only". The entry should be manually excluded from the changelog ahead of publishing.
- When using the name of a Radix component, format it as the component's name in PascalCase wrapped in backticks, ex: `Tooltip`, `Checkbox`, `RadioGroup`, etc. However if you are referring to the general concept of the UI that shares the same name, you can use the name in sentence case, ex: "tooltip", "checkbox", "radio group", etc.
