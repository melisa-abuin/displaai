<div align="center">
  <img src="public/logo.png" alt="" width="120" />
  <h1>Displaai</h1>
  <p>
    Browse, map, tag and edit your Google Drive photos, or pick photos and
    folders from your own device, right in the browser.
  </p>
  <p>
    <a href="https://displaai.mkdir.no"><strong>Visit the site &rarr;</strong></a>
  </p>
</div>

## Getting started

**Prerequisites:** Node 24 (see [.nvmrc](.nvmrc)) and [pnpm](https://pnpm.io/).

1. In [Google Cloud Console](https://console.cloud.google.com/), enable the **Google Drive API**.
2. Configure the **OAuth consent screen** and add yourself as a test user.
3. Create an **OAuth client ID** of type _Web application_ and add `http://localhost:5173` to **Authorized JavaScript origins**. No client secret is needed.
4. Copy `.env.example` to `.env.local` and set `VITE_GOOGLE_CLIENT_ID`.
5. Install and start:

   ```sh
   pnpm install
   pnpm dev
   ```

## Commands

| Command             | Description                         |
| ------------------- | ----------------------------------- |
| `pnpm dev`          | Start the dev server                |
| `pnpm build`        | Type-check and build for production |
| `pnpm preview`      | Preview the production build        |
| `pnpm test`         | Run the tests                       |
| `pnpm typecheck`    | Type-check the project              |
| `pnpm lint`         | Lint the code                       |
| `pnpm format`       | Format the code with Prettier       |
| `pnpm format:check` | Check formatting without writing    |

## Contributing

Code in `src/` is organised by feature, and conventions are in [AGENTS.md](AGENTS.md).

- Put a feature's components, hooks, CSS modules, tests and `constants.ts` in `src/features/<name>/`. Create a new folder for a new feature.
- Keep generic, domain-agnostic components in `src/ui/`. It must not import from `features/`.
- Keep a component's `.module.css` and `.test.tsx` next to it, and split large components instead of growing one file.
- Put module-level constants in the owning module's `constants.ts`, named in `UPPER_SNAKE_CASE`.
- Before opening a pull request, run `pnpm lint`, `pnpm format:check` and `pnpm test`.
