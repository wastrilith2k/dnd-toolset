# Setup

How to set up dnd-toolset, and an app that uses it, on a new machine. Everything here was run on a fresh clone (2026-11-07).

## What you need

- **Node 22.18 or later.** The tests run the TypeScript directly (Node's type stripping). Check with `node --version`.
- **Git**, to clone the public repository [wastrilith2k/dnd-toolset](https://github.com/wastrilith2k/dnd-toolset). Reading needs no account; pushing a change needs write access (`gh auth login`, or an SSH key on the account).
- **Docker** with Docker Compose v2, only to build an app's image (see below).

## The library

```
git clone https://github.com/wastrilith2k/dnd-toolset.git
cd dnd-toolset
npm ci              # installs, and builds dist/ on prepare
npm test            # every test passes
npm run typecheck
```

`npm ci` also installs the git hooks (husky, `.husky/`): the pre-commit refuses newly added skipped or focused tests, `@ts-ignore`-style suppressions and TODO-style comments; the pre-push runs `npm run typecheck` and `npm test` (about 3 minutes). There is no linter or formatter. `dist/` is gitignored: `npm ci` (or `npm run build`) makes it. zod 4 comes in as a dev dependency here; an app supplies its own (it's a peer dependency).

Then read `CLAUDE.md`, `docs/design.md` and the newest plan in `docs/plans/` before changing anything.

An app calls the tools through one `dndTools(...)` value per scene: that value runs a step's parallel tool calls one at a time. With several values or several processes over one scene, the app serialises them itself or uses its store's locking (README, "Parallel tool calls").

## An app that uses it (solo-adventuring)

The app pins a commit in its `package.json`:

```
"dnd-toolset": "github:wastrilith2k/dnd-toolset#<full commit sha>"
```

- `npm ci` in the app, locally or in its Docker image, downloads that commit over HTTPS and builds it. No GitHub key, token or git is needed (checked 2026-12-19 in a plain `node:22-alpine` image). Its lockfile records `git+ssh://git@github.com/wastrilith2k/dnd-toolset.git#<sha>`; keep the full sha, which is what lets npm use the archive instead of cloning.
- An app's Dockerfile written while the repository was private (solo-adventuring's) still passes a `GH_TOKEN` build secret and installs git. It is harmless and can be deleted the next time that file is touched.

solo-adventuring's own setup (its `.env`, the shared Postgres, the frontend) is in its README and `docs/architecture.md`, section 8.

## Changing the library, then moving an app to it

1. In dnd-toolset: change it, with a test; `npm test` and `npm run typecheck`; commit; `git push`. An app can only pin a pushed commit.
2. In the app: `npm install dnd-toolset@github:wastrilith2k/dnd-toolset#<full sha>`, run its tests, and commit `package.json` with `package-lock.json`.
3. Rebuild its image: `docker compose build` (with `GH_TOKEN=$(gh auth token)` in front while its Dockerfile still asks for one).

## Working on the library and an app together

In the app, `npm install ../dnd-toolset` links the library's working tree instead of the pinned commit. Build the library after each change (`npm run build` there) since the app reads `dist/`. Don't commit that link: before committing the app, install the pin again (step 2 above).

## Troubleshooting

- **`npm ci` tries SSH and fails** (`Permission denied (publickey)`): the pin isn't a full commit sha, or the archive download failed and npm fell back to cloning. Use the full sha and try again.
- **`Cannot find package 'zod'`** in an app: install `zod@^4` there (a peer dependency).
- **`npm test` fails on syntax** in a `.ts` file: Node is older than 22.18.
- **An app using a link sees old behaviour**: rebuild the library's `dist/` (`npm run build`).
