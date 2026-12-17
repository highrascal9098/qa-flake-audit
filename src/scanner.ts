import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { AuditResult, Finding, Rule } from './types';
import { RULES, severityRank } from './rules';

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'playwright-report',
  'test-results',
  'coverage',
  'build',
  '.next',
]);

const TEST_FILE_RE = /\.(spec|test|config|setup)\.[jt]sx?$/;
const ALL_FILE_RE = /\.(m?j|t)sx?$/;

function isIgnoredLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed === '') return true;
  return (
    trimmed.startsWith('//') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*') ||
    trimmed.startsWith('*/')
  );
}

function shouldScan(fileName: string, all: boolean): boolean {
  return all ? ALL_FILE_RE.test(fileName) : TEST_FILE_RE.test(fileName);
}

interface Summary {
  high: number;
  medium: number;
  low: number;
  total: number;
}

function summarize(findings: Finding[]): Summary {
  const summary: Summary = { high: 0, medium: 0, low: 0, total: findings.length };
  for (const finding of findings) summary[finding.severity] += 1;
  return summary;
}

function scanFile(
  filePath: string,
  root: string,
  rules: Rule[],
  findings: Finding[],
): void {
  const text = readFileSync(filePath, 'utf8');
  const lines = text.split(/\r?\n/);
  const file = relative(root, filePath).split(sep).join('/');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    if (isIgnoredLine(line)) continue;
    for (const rule of rules) {
      const code = rule.match(line);
      if (code === null) continue;
      findings.push({
        file,
        line: i + 1,
        rule: rule.id,
        severity: rule.severity,
        code,
      });
    }
  }
}

function walk(
  dir: string,
  root: string,
  rules: Rule[],
  all: boolean,
  findings: Finding[],
  filesScanned: { value: number },
): void {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(full, root, rules, all, findings, filesScanned);
    } else if (entry.isFile() && shouldScan(entry.name, all)) {
      scanFile(full, root, rules, findings);
      filesScanned.value += 1;
    }
  }
}

export function scanDir(
  target: string,
  { all }: { all: boolean },
): AuditResult {
  const rules = RULES;
  const findings: Finding[] = [];
  const filesScanned = { value: 0 };

  walk(target, target, rules, all, findings, filesScanned);

  findings.sort((a, b) => {
    const sa = severityRank(a.severity);
    const sb = severityRank(b.severity);
    if (sa !== sb) return sa - sb;
    if (a.file < b.file) return -1;
    if (a.file > b.file) return 1;
    return a.line - b.line;
  });

  return {
    target,
    filesScanned: filesScanned.value,
    findings,
    summary: summarize(findings),
  };
}
