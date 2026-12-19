# Contributing

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Setup

You need Node 22.14 or later and pnpm (`corepack enable` gets you the right version).

```sh
pnpm install
pnpm build        # the library
pnpm dev          # the docs site and demos, at http://localhost:4321/pierlight/
```

## Checks

```sh
pnpm test             # unit tests (math, options, scheduling), in Node
pnpm test:visual      # scene and screenshot tests in Chromium
pnpm lint
pnpm typecheck
pnpm size             # bundle size budgets
pnpm check            # package exports and types
```

Screenshot tests render fixed moments (a set seed and time) on both renderers and compare them with images in `packages/pierlight/test/browser/__screenshots__`. WebGL runs on SwiftShader, a software GPU, so results match across machines. If you change how something looks on purpose, delete the affected images, run `pnpm test:visual` to write new ones, and look at them before committing. If Chromium isn't installed, run `pnpm exec playwright install chromium`, or point `CHROME_PATH` at a Chrome.

## Code

- `src/core` is the scene and the services it uses; it never imports a concrete effect.
- Each effect in `src/effects/<name>` has an `index.ts` (options and the effect), a model where it has one (`field.ts`, pure data, tested in Node), and one painter per renderer. Canvas2D painters are loaded on demand.
- Keep anything that runs every frame free of allocations where you reasonably can.
- New options need a default, a check with a readable message, a docs entry and a test.

## Branches

- `development` is where work lands. Open pull requests against it.
- `main` is what's released. It only changes through a pull request from `development`, squash merged, once CI passes.

## Changes and releases

Add a changeset to any pull request that changes the package:

```sh
pnpm changeset
```

Merging the release pull request that Changesets opens publishes to npm. See [RELEASING.md](RELEASING.md).
