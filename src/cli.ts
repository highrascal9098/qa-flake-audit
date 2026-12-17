#!/usr/bin/env node

import { writeFileSync } from 'node:fs';
import { scanDir } from './scanner.js';
import { formatReport, worstSeverity } from './report.js';
import type { CliOptions, Severity } from './types';

const VERSION = '1.0.0';
const SEVERITY_RANK: Record<Severity | 'none', number> = {
  none: 99,
  high: 0,
  medium: 1,
  low: 2,
};

type Parsed =
  | { kind: 'run'; options: CliOptions }
  | { kind: 'help' }
  | { kind: 'version' };

function printHelp(): void {
  process.stdout.write(
    `Usage: qa-flake-audit [path] [options]

Static-analysis CLI that scans Playwright/Cypress-style test suites for
flakiness risks and prints a prioritized Markdown or JSON report.

By default only test/config files are scanned (*.spec.*, *.test.*,
*.config.*, *.setup.*). node_modules, .git, dist, playwright-report,
test-results, coverage, build and .next are skipped. Blank lines and
comment lines are ignored.

Options:
  --format <md|json>  Report format (default: md)
  --out <file>        Write the report to this file (default: stdout only)
  --fail-on <level>   Exit 1 when findings reach this level:
                      none | low | medium | high (default: none)
  --all               Scan all .ts/.js/.mjs/.cjs/.tsx/.jsx files
  --help              Show this help
  --version           Print the version and exit

Examples:
  qa-flake-audit
  qa-flake-audit tests --format json --out audit.json
  qa-flake-audit . --format md --out REPORT.md --fail-on high
`,
  );
}

function parseArgs(argv: string[]): Parsed {
  const options: CliOptions = {
    path: '.',
    format: 'md',
    out: undefined,
    failOn: 'none',
    all: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === undefined) continue;
    if (arg === '--help') return { kind: 'help' };
    if (arg === '--version') return { kind: 'version' };
    if (arg === '--all') { options.all = true; continue; }

    if (arg.startsWith('--')) {
      const [key, value] = arg.split(/=(.*)/s);
      if (value !== undefined) {
        if (key === '--format') options.format = value as 'md' | 'json';
        else if (key === '--out') options.out = value;
        else if (key === '--fail-on') options.failOn = value as Severity | 'none';
        else throw new Error(`Unknown option: ${key}`);
        continue;
      }
      const next = argv[i + 1];
      if (key === '--format' && next !== undefined) {
        options.format = next as 'md' | 'json';
        i += 1;
      } else if (key === '--out' && next !== undefined) {
        options.out = next;
        i += 1;
      } else if (key === '--fail-on' && next !== undefined) {
        options.failOn = next as Severity | 'none';
        i += 1;
      } else {
        throw new Error(`Unknown option: ${key}`);
      }
      continue;
    }

    options.path = arg;
  }

  return { kind: 'run', options };
}

export function main(argv: string[]): number {
  try {
    const parsed = parseArgs(argv);

    if (parsed.kind === 'version') {
      process.stdout.write(`qa-flake-audit v${VERSION}\n`);
      return 0;
    }
    if (parsed.kind === 'help') {
      printHelp();
      return 0;
    }

    const options = parsed.options;

    const validFormats = ['md', 'json'] as const;
    if (!validFormats.includes(options.format)) {
      process.stderr.write(`Invalid --format: ${options.format} (use md or json)\n`);
      return 2;
    }
    const validLevels = ['none', 'low', 'medium', 'high'] as const;
    if (!validLevels.includes(options.failOn)) {
      process.stderr.write(
        `Invalid --fail-on: ${options.failOn} (use none, low, medium or high)\n`,
      );
      return 2;
    }

    const result = scanDir(options.path, { all: options.all });
    const report = formatReport(result, options.format);

    if (options.out) {
      writeFileSync(options.out, report, 'utf8');
      const { summary } = result;
      process.stdout.write(
        `Wrote ${options.out} — ${result.filesScanned} files scanned, ${result.findings.length} findings ` +
        `(high: ${summary.high}, medium: ${summary.medium}, low: ${summary.low}).\n`,
      );
    } else {
      process.stdout.write(report);
    }

    const failOn = options.failOn;
    if (failOn !== 'none') {
      const worst = worstSeverity(result.findings);
      if (
        worst !== undefined &&
        SEVERITY_RANK[worst] <= SEVERITY_RANK[failOn as Severity | 'none']
      ) {
        return 1;
      }
    }
    return 0;
  } catch (error) {
    process.stderr.write(
      `qa-flake-audit: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    return 1;
  }
}

const script = process.argv[1] ?? '';
if (/[/\\]cli\.ts$/i.test(script) || /[/\\]cli\.js$/i.test(script)) {
  process.exitCode = main(process.argv.slice(2));
}
