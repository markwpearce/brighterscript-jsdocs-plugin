# AGENTS.md

Instructions for AI coding agents (Claude Code, Copilot, Cursor, etc.) working in this repository.

## What this project is

A JSDoc plugin (`convert-brighterscript-docs.js`) that rewrites BrightScript/BrighterScript
source into JSDoc-compatible pseudo-JS before JSDoc parses it, so BrightScriptDoc-style comments
(`' @param {type} name description`) produce real JSDoc output. The entire implementation lives
in `src/convert-brighterscript-docs.ts`; there is no runtime beyond that one file plus a thin
`beforeParse` JSDoc hook.

## Build, lint, test

```
npm install
npm run build      # tsc -> dist/
npm run lint        # eslint "src/**"
npm test            # mocha, spec pattern: src/**/*.spec.ts
npm run testdocs     # scripts/test.sh - runs the plugin against examples/ and diffs output
npm run docs        # builds + generates ./docs from examples/ (uses jsdoc.json + docdash)
```

`npm run preversion` (build + lint + test) is what CI and `npm pack` (via `prepack`) run — keep all
three green before proposing a change is done.

## Releasing

Releases go through GitHub Actions, following the same flow as RokuCommunity projects (brighterscript,
bslint) so the RokuCommunity release tracker can follow them. Don't publish from a local machine.

1. Run the **Initialize Release** workflow (`.github/workflows/initialize-release.yml`) with the branch
   (`v1` for alphas, `master` for the stable line) and a release type. It upgrades `brighterscript`
   (lockstep: if both are on `alpha.N` and brighterscript `alpha.N+1` exists, it installs exactly that),
   bumps the version, moves the CHANGELOG `[Unreleased]` section to the new version, and opens a
   `release/<version>` PR plus a draft GitHub release.
2. Edit `CHANGELOG.md` on the release branch if needed.
3. Merge the PR: `publish-release.yml` packs the merge commit, publishes to npm (`next` dist-tag for
   prereleases, so `npm install brighterscript-jsdocs-plugin` still resolves to the stable line;
   `latest` otherwise), tags it, and publishes the GitHub release with the `.tgz` attached. Closing the
   PR without merging deletes the draft release and branch.

Helpers for these workflows live in `scripts/release.mjs` (Node built-ins only). Keep the version in
lockstep with brighterscript's alpha number on `v1`; the release tracker assumes it.

## Code layout

- `src/convert-brighterscript-docs.ts` — everything: comment parsing regexes, `getTypeName`,
  per-statement processors (`processFunction`, `processClass`, `processNamespace`, `processEnum`,
  `processConst`, `processInterface`), and the exported `handlers.beforeParse` JSDoc hook.
- `src/convert-brighterscript-docs.spec.ts` — mocha/chai tests. Uses `expectOutput` from
  `src/testHelpers.spec.ts`, which runs both actual and expected strings through `undent` before
  comparing, so indentation in test literals doesn't matter — write fixtures at whatever
  indentation reads clearly.
- `examples/` — real-ish `.bs`/`.brs` sample files used by `npm run docs` and `npm run testdocs`.
  If you add support for new syntax, consider adding an example here too so generated docs
  exercise it, in addition to a unit test.

## Working with types

Type names in output JSDoc come from `getTypeName(type)`, which asks the BrighterScript AST node
for its type. This project always tracks the `brighterscript` package's type system directly —
when BrighterScript adds new type constructs (unions, new built-in types, etc.), `getTypeName`
and the param/return parsing regexes are the place to extend. Prefer widening `getTypeName` to
handle a new `bs.is*Type()` guard over adding special-case string parsing, and add a matching
mocha test with a minimal `.bs` snippet next to the existing type tests.

## Conventions

- No runtime dependencies beyond `brighterscript` and `jsdoc` itself — this stays a small,
  single-file plugin. Don't introduce new dependencies without a strong reason.
- Tests are the source of truth for expected output formatting; when in doubt about exact
  whitespace/tag ordering in generated JSDoc, run `npm test` rather than guessing.
- Keep `CHANGELOG.md` updated (Keep a Changelog format) for user-facing behavior changes.
- This repo is maintained for both BrightScript (`.brs`) and BrighterScript (`.bs`) syntax — when
  adding a feature, consider whether it's BrighterScript-only (namespaces, classes, interfaces,
  enums, typed params) or applies to plain BrightScript too.
