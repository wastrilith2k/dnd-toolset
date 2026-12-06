# Setup

How to set up dnd-toolset, and an app that uses it, on a new machine. Everything here was run on a fresh clone (2026-11-07).

## What you need

- **Node 22.18 or later.** The tests run the TypeScript directly (Node's type stripping). Check with `node --version`.
- **Git, with read access to the private repository** [wastrilith2k/dnd-toolset](https://github.com/wastrilith2k/dnd-toolset). Either way works:
  - SSH: a key on the GitHub account. `ssh -T git@github.com` should greet you by name.
  - The GitHub CLI: `gh auth login`, then `gh auth setup-git` so plain git uses it over HTTPS.
- **Docker** with BuildKit and Docker Compose v2, only to build an app's image (see below).

## The library

```
git clone git@github.com:wastrilith2k/dnd-toolset.git
cd dnd-toolset
npm ci              # installs, and builds dist/ on prepare
npm test            # every test passes
npm run typecheck
```

`dist/` is gitignored: `npm ci` (or `npm run build`) makes it. zod 4 comes in as a dev dependency here; an app supplies its own (it's a peer dependency).

Then read `CLAUDE.md`, `docs/design.md` and the newest plan in `docs/plans/` before changing anything.

An app calls the tools through one `dndTools(...)` value per scene: that value runs a step's parallel tool calls one at a time. With several values or several processes over one scene, the app serialises them itself or uses its store's locking (README, "Parallel tool calls").

## An app that uses it (solo-adventuring)

The app pins a commit in its `package.json`:

```
"dnd-toolset": "github:wastrilith2k/dnd-toolset#<full commit sha>"
```

- **Locally**, `npm ci` in the app clones the library at that commit over git and builds it. It needs the same GitHub access as above. Its lockfile records `git+ssh://git@github.com/wastrilith2k/dnd-toolset.git#<sha>`.
- **Docker**: the image installs git, and `npm ci` gets a GitHub token as a BuildKit secret. Build with:

  ```
  GH_TOKEN=$(gh auth token) docker compose build
  ```

  Without the GitHub CLI, make a fine-grained personal access token with read-only Contents access to `wastrilith2k/dnd-toolset`, and `export GH_TOKEN=<it>` before building. The token never lands in an image layer: the Dockerfile rewrites git's SSH URL to HTTPS only in that one `RUN`'s environment. A plain `docker compose build`, with no `GH_TOKEN`, fails at `npm ci`.

  The pattern, for another app's Dockerfile (Alpine; on Debian, `apt-get install -y git`):

  ```dockerfile
  RUN apk add --no-cache git
  COPY package.json package-lock.json ./
  RUN --mount=type=secret,id=gh_token,env=GH_TOKEN \
      GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="url.https://x-access-token:${GH_TOKEN}@github.com/.insteadOf" GIT_CONFIG_VALUE_0="ssh://git@github.com/" \
      npm ci
  ```

  and in its `docker-compose.yml`:

  ```yaml
  services:
    app:
      build:
        context: .
        secrets:
          - gh_token
  secrets:
    gh_token:
      environment: GH_TOKEN
  ```

solo-adventuring's own setup (its `.env`, the shared Postgres, the frontend) is in its README and `docs/architecture.md`, section 8.

## Changing the library, then moving an app to it

1. In dnd-toolset: change it, with a test; `npm test` and `npm run typecheck`; commit; `git push`. An app can only pin a pushed commit.
2. In the app: `npm install dnd-toolset@github:wastrilith2k/dnd-toolset#<full sha>`, run its tests, and commit `package.json` with `package-lock.json`.
3. Rebuild its image: `GH_TOKEN=$(gh auth token) docker compose build`.

## Working on the library and an app together

In the app, `npm install ../dnd-toolset` links the library's working tree instead of the pinned commit. Build the library after each change (`npm run build` there) since the app reads `dist/`. Don't commit that link: before committing the app, install the pin again (step 2 above).

## Troubleshooting

- **`Permission denied (publickey)` or `Repository not found`** while cloning or in an app's `npm ci`: this machine can't read the private repository. Check `ssh -T git@github.com`, or `gh auth status` and `gh auth setup-git`.
- **A Docker build fails at `npm ci`** (`could not read Username`, or the clone is refused): `GH_TOKEN` wasn't set for `docker compose build`, or the token can't read the repository.
- **`Cannot find package 'zod'`** in an app: install `zod@^4` there (a peer dependency).
- **`npm test` fails on syntax** in a `.ts` file: Node is older than 22.18.
- **An app using a link sees old behaviour**: rebuild the library's `dist/` (`npm run build`).
