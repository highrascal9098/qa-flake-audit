import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert/strict';
import { formatMarkdown, formatJson, formatReport, summarize } from '../src/report.ts';

const result = {
  target: 'examples/flaky-suite',
  filesScanned: 2,
  findings: [
    { file: 'a.spec.ts', line: 3, rule: 'no-hard-wait', severity: 'high' as const, code: '.waitForTimeout()' },
    { file: 'a.spec.ts', line: 1, rule: 'no-test-only', severity: 'high' as const, code: '.only()' },
  ],
  summary: { high: 2, medium: 0, low: 0, total: 2 },
};

describe('report', () => {
  test('summarize counts by severity', () => {
    assert.deepStrictEqual(summarize(result.findings), result.summary);
  });

  test('markdown report has header, counts, summary table and grouped findings', () => {
    const md = formatMarkdown(result);
    assert.ok(md.includes('# Flakiness audit report'));
    assert.ok(md.includes('- Target: examples/flaky-suite'));
    assert.ok(md.includes('- Files scanned: 2'));
    assert.ok(md.includes('- Findings: 2 (high: 2, medium: 0, low: 0)'));
    assert.ok(md.includes('| Severity | Rule | Findings |'));
    assert.ok(md.includes('| high | no-test-only | 1 |'));
    assert.ok(md.includes('| high | no-hard-wait | 1 |'));
    assert.ok(md.includes('### a.spec.ts'));
    assert.ok(md.includes('| 1 | high | no-test-only | <code>.only()</code> |'));
    assert.ok(md.includes('| 3 | high | no-hard-wait | <code>.waitForTimeout()</code> |'));
    assert.ok(md.includes('Remove .only so the whole suite runs'));
  });

  test('clean result says no risks found', () => {
    const clean = {
      target: '.',
      filesScanned: 0,
      findings: [],
      summary: { high: 0, medium: 0, low: 0, total: 0 },
    };
    const md = formatMarkdown(clean);
    assert.ok(md.includes('No flakiness risks found.'));
    assert.ok(!md.includes('## Findings by file'));
  });

  test('json report has the expected shape', () => {
    const json = JSON.parse(formatJson(result));
    assert.deepStrictEqual(json.target, result.target);
    assert.deepStrictEqual(json.filesScanned, result.filesScanned);
    assert.deepStrictEqual(json.summary, result.summary);
    assert.deepStrictEqual(json.findings, result.findings);
  });

  test('formatReport dispatches by format', () => {
    assert.ok(formatReport(result, 'json').startsWith('{'));
    assert.ok(formatReport(result, 'md').startsWith('# Flakiness audit report'));
  });
});
