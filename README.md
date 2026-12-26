<img src="assets/icon.svg" width="64" height="64" alt="">

# Tools

Small web tools at [tools.bwees.io](https://tools.bwees.io). One SvelteKit app that runs on Cloudflare Workers.

## Add a tool

Each tool is one folder in `src/routes/`. The folder name is the URL. The root page finds the tools automatically.

| File                               | Purpose                                       |
| ---------------------------------- | --------------------------------------------- |
| `src/routes/<slug>/tool.ts`        | Name, description, and icon for the directory |
| `src/routes/<slug>/+page.svelte`   | The page                                      |
| `src/routes/<slug>/api/+server.ts` | Optional. Work that runs on the Worker        |

```ts
// src/routes/json-viewer/tool.ts
import type { Tool } from '#lib/tool.js';
import Braces from '@lucide/svelte/icons/braces';

export default {
	name: 'JSON Viewer',
	description: 'Format and search JSON',
	icon: Braces
} satisfies Tool;
```

- Keep the components, logic, and tests of a tool in its folder. Put shared code in `src/lib/`.
- The layout supplies the header, the `h1`, and the page title.
- To use the full window without margins, put `fullPage: true` in `tool.ts`.
- Pages are prerendered and do not use the Worker. To render a page on the Worker, put `export const prerender = false` in its `+page.server.ts`.
- For work on the Worker, add an endpoint such as `src/routes/<slug>/api/+server.ts`.
- To add a shadcn component, run `pnpm dlx shadcn-svelte@latest add <name>`.

## Development

```sh
mise run install
mise run setup:workerd # NixOS only
mise run dev
```

Other tasks: `format`, `lint`, `check`, `test`, `build`, `preview`.

## Deployment

- `tofu/` deploys the build: the Worker, its version, and the domain. GitHub Actions builds and applies `main`.
- Each pull request gets a preview from `cf`. A comment on the pull request links to the tools that it changes.
- `cloudflare.config.ts` has the Worker settings. The build writes them to a file that `tofu/` reads. Add a binding there and in `tofu/main.tf`.

To run `tofu` locally, do `mise run build` first, and make `tofu/.env`. GitHub Actions has the same values as repository secrets.

- `CLOUDFLARE_API_TOKEN`: token from the "Edit Cloudflare Workers" template, for the `bwees.io` zone. Add DNS:Edit and Single Redirect:Edit for that zone
- `AWS_ACCESS_KEY_ID`: ID of that token, for the state in the R2 bucket `tools-tofu-state`
- `AWS_SECRET_ACCESS_KEY`: SHA-256 hash of that token
