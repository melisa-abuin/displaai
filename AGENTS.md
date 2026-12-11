# Agent Instructions

- Only run unit tests when explicitly requested by the user.

## Project structure

Code in `src/` is organised by feature:

- `features/<name>/` holds one feature: its components, hooks, CSS modules, tests and `constants.ts`. Current features: `editor`, `folders`, `gallery`, `lightbox`, `map`, `settings`, `sidebar`, `tags`, `views`. Create a new folder for a new feature instead of adding to an unrelated one.
- `ui/` holds generic, domain-agnostic components (`Button`, `Switch`, `Dropdown`, ...). Features may import from `ui/`, but `ui/` must not import from `features/`.
- `drive/` is the Google Drive data layer (API calls, React Query hooks, local library store), `auth/` handles sign-in, `vision/` is on-device detection, and `lib/` holds shared helpers (`format`, `photoSort`, `mediaKind`, `router`).
- Shared types live in `src/interfaces.ts`.
- Keep a component's `.module.css` and `.test.tsx` next to it.
- Split large components into smaller ones rather than growing one file.
- Once a feature has more than a few files, group them in `components/`, `hooks/` and `utils/` subfolders (see `features/sidebar/`, `features/editor/`, `features/map/`). The feature's entry component, its `.module.css`, its `.test.tsx` and `constants.ts` stay at the feature root; subfolders import them with `../`. A test sits next to the module it covers (`utils/edit.test.ts`). Small features of a few files stay flat. Domain-specific groups such as `features/editor/panels/` can sit beside these folders. Don't use `ui/` for these subfolders: `src/ui/` is reserved for generic components.

## Constants

- Put module-level constants (storage keys, URLs, limits, timings, option lists, SVG data, static presets) in the `constants.ts` of the feature or module that owns them, not at the top of component or logic files. Export them and import where used.
- If a constant is needed by several features, put it in the shared module (`ui/constants.ts`, `lib/constants.ts`, ...) instead of duplicating it.
- Name constants in `UPPER_SNAKE_CASE`, specific enough to be clear outside their original file (`VIEWS_STORAGE_KEY`, not `STORAGE_KEY`).
- Types used by a constants file belong in `src/interfaces.ts`, or in the constants file itself, so there are no circular imports.
- Identity-sensitive placeholders such as `EMPTY` or `NO_FILTERS` (stable references used with `useSyncExternalStore` or memoised values) stay next to the code that relies on them.

## Design tokens

- `src/styles/tokens.css` is the single source of truth for colors, spacing, sizes (font sizes, radii, icon/control sizes, layout widths), shadows, z-indexes and durations. Component CSS must use these variables instead of hardcoded values; add a token there when none fits.
- There are two themes, light and dark. Theme-dependent colors are written once as `light-dark(<light>, <dark>)`. The theme follows the system and can be forced with `<html data-theme="light|dark">`. Don't add `@media (prefers-color-scheme)` blocks to components.
- App chrome uses the themed tokens (`--color-bg`, `--color-text`, `--color-surface`, `--color-border`, ...). Photo-viewing surfaces (lightbox, editor, overlays on photos) are always dark and use `--color-media-*`, `--color-white-N` and `--color-black-N`.
- Spacing tokens are named after their px value (`--space-8`), as are control sizes (`--size-32`). Media queries can't use variables, so the breakpoints (640px, 720px) stay literal.

## Code style

- Don't write multi-statement inline functions in JSX props (`onChange={(x) => { ... }}`). Define a named function above the `return` and pass it, or call it in a one-liner (`onChange={(x) => toggle(value, x)}`). Short one-expression arrows are fine.
