# Developing offset!

[Back to the dashboard guide](../README.md)

Use Node.js 24 and npm. Run commands from the repository root. The application builds without personal credentials, a hosted database or a private Git remote.

## Local workflow

| Command | Behavior |
| --- | --- |
| `npm ci` | Install the versions in the lockfile. |
| `npm run dev` | Build once and start the loopback server. Restart after source changes. |
| `npm run check` | Type-check the UI, both server adapters and tests. |
| `npm test` | Run offline tests with Node’s test runner. |
| `npm run build` | Write the browser bundle, SQLite server, schema, licenses and Windows launcher into `outputs/Offset`. |
| `npm start` | Serve the last build without rebuilding. |
| `npm start -- --port=5300 --memory` | Use a different local port with temporary storage. |
| `npm run verify` | Run type checks, offline tests, a production build and a local server smoke test. |

The server listens on `127.0.0.1`. Use the exact address it prints. The first launch creates `outputs/Offset/offset.sqlite`. Stop the server and make a backup before deleting the build directory or moving your archive. The database can reveal which public profiles were viewed. Keep it out of issues, commits and release archives.

### Windows

After building, run `outputs/Offset/Start-Offset.cmd`. It opens your browser and starts the local server. The launcher uses Node from PATH, or an adjacent `node.exe` when supplied separately. Press **Ctrl+C** in the terminal to stop. The source repository contains no runtime executables.

### Try these local links

- [English home](http://127.0.0.1:5268/?lang=en)
- [Profile overview](http://127.0.0.1:5268/?u=mrekk&lang=en)
- [Practice streams](http://127.0.0.1:5268/?u=mrekk&tab=maps&focus=stream&lang=en)
- [Compare mrekk and WhiteCat](http://127.0.0.1:5268/?u=mrekk&view=comparison&vs=WhiteCat&lang=en)

The links assume the default port. The language parameter sets a browser preference and is then removed from the address. Profile links still work if you switch languages afterward.

## Architecture

The browser requests `GET /api/data?part=…` from the same origin. Both server adapters use the same request validation, provider clients and archive logic. Serving the static directory by itself will display the UI but cannot resolve live player searches.

| File | Responsibility |
| --- | --- |
| [app/main.tsx](../app/main.tsx) and [components](../components) | Browser entry, navigation, profile panels and SVG charts |
| [lib/client.ts](../lib/client.ts) | URL state, formatting, browser storage, requests and exports |
| [lib/api.ts](../lib/api.ts) | Request validation and dispatch |
| [lib/providers.ts](../lib/providers.ts) and [lib/normalize.ts](../lib/normalize.ts) | Public data sources and normalization |
| [lib/store.ts](../lib/store.ts) and [drizzle](../drizzle) | Snapshots, cached responses, archive and schema |
| [lib/pattern.ts](../lib/pattern.ts) and [lib/practice.ts](../lib/practice.ts) | Hit-object analysis and practice selection |
| [scripts/local](../scripts/local) | Loopback HTTP server and SQLite adapter |
| [worker/index.ts](../worker/index.ts) | Optional Worker entry for D1 and static assets |

### Optional Cloudflare deployment

Build with `npm run build`. Copy [wrangler.example.jsonc](../wrangler.example.jsonc) to `wrangler.jsonc`, supply your own D1 database ID and matching database name, and keep the local configuration untracked. Bind the database as `DB` and static assets as `ASSETS`. Apply [the schema](../drizzle/0000_busy_crystal.sql) to the target D1 database before testing the worker.

The assets directory must point to **`outputs/Offset/web` only**. Publishing its parent would expose server files and could expose the SQLite archive. The Worker shares its D1 history across users of that deployment. Configure access and request limits appropriate for your audience before exposing it. Local and hosted archives are independent.

## Contributing

1. Reproduce the issue with the smallest example you can. Include the ruleset, browser, language and expected result.
2. Add regression coverage in [tests](../tests) using synthetic fixtures. Keep tests independent of live services.
3. For UI changes, test RU and EN at desktop and phone widths. Russian source strings map to [English messages](../lib/en.json) via [the locale helper](../lib/i18n.ts). Keep usernames and map titles intact.
4. Run `npm run verify`. Check your diff for local paths, player exports and secrets before sharing it.

For a provider outage, check the snapshot date and retry after a short pause. Data coverage depends on the profile, ruleset and upstream service.
