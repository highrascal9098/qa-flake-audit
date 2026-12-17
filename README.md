# qa-flake-audit

[![CI](https://github.com/highrascal9098/qa-flake-audit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/highrascal9098/qa-flake-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Static-analysis CLI that scans Playwright/Cypress-style test suites for
flakiness risks and generates a prioritized Markdown or JSON audit report.

Zero runtime dependencies. TypeScript, ESM, Node >= 20.

## Install

```bash
npm install --save-dev qa-flake-audit
```

Or run it locally from this repo:

```bash
npm install
npm run build
```

## Usage

```bash
qa-flake-audit [path] [options]
```

`path` defaults to `.`. By default only test/config files are scanned
(`*.spec.*`, `*.test.*`, `*.config.*`, `*.setup.*`); `node_modules`, `.git`,
`dist`, `playwright-report`, `test-results`, `coverage`, `build` and `.next`
are skipped. Blank lines and comment lines are ignored.

| Option | Meaning |
|--------|---------|
| `--format <md\|json>` | Report format (default: `md`) |
| `--out <file>` | Write the report to this file (default: stdout only) |
| `--fail-on <level>` | Exit 1 when findings reach this level: `none` \| `low` \| `medium` \| `high` (default: `none`) |
| `--all` | Scan all `.ts`/`.js`/`.mjs`/`.cjs`/`.tsx`/`.jsx` files |
| `--help` | Show help |
| `--version` | Print the version |

Without `--out` the report prints to stdout. With `--out` the file is written
and a one-line summary plus the path prints to stdout.

## Rules

| Rule | Severity | What it flags |
|------|----------|---------------|
| no-hard-wait | high | `.waitForTimeout(` |
| no-test-only | high | `.only(` |
| no-page-pause | high | `page.pause(` |
| no-networkidle | medium | `'networkidle'` / `"networkidle"` |
| no-nth-child-selector | medium | `:nth-child(` / `:nth-of-type(` |
| no-random-data | medium | `Math.random(` |
| no-manual-timeout | medium | `setTimeout(` |
| no-retries | medium | `retries: <non-zero number>` |
| no-serial-mode | medium | `mode: 'serial'` / `"serial"` |

Every rule ships with a reason and a recommendation in the report: prefer
role/label/test-id locators, auto-waiting assertions, deterministic data,
zero retries, parallel tests, and no debug leftovers.

## Example

```bash
qa-flake-audit examples/flaky-suite --format md --out examples/sample-report.md
```

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run build` | Compiles `src/` to `dist/` with `tsc` |
| `npm run typecheck` | Strict TypeScript check |
| `npm test` | Runs the `node:test` suite |
| `npm run audit:demo` | Scans `examples/flaky-suite` and writes `examples/sample-report.md` |

## CI

The GitHub Actions workflow runs `npm ci`, typecheck, build, test, and the
audit demo on every push and pull request.

## License

MIT © 2026 Unnamed
