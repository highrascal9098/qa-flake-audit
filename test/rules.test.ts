import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanDir } from '../src/scanner';
import { RULES } from '../src/rules';

function fixtureDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'qa-flake-audit-'));
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content, 'utf8');
  }
  return dir;
}

describe('rules', () => {
  test('each rule flags its pattern and reports the right line', () => {
    const dir = fixtureDir({
      'suite.spec.ts': [
        'await page.waitForTimeout(1000);',
        'test.only("x", () => {});',
        'await page.pause();',
        "await page.waitForResponse('**/x', { state: 'networkidle' });",
        "page.locator(':nth-child(2)');",
        'const s = Math.random();',
        'setTimeout(() => {}, 500);',
        "retries: 2,",
        "mode: 'serial',",
      ].join('\n'),
    });

    const result = scanDir(dir, { all: false });
    assert.strictEqual(result.filesScanned, 1);

    const byLine = new Map(result.findings.map((f) => [f.line, f.rule]));
    assert.strictEqual(byLine.get(1)!, 'no-hard-wait');
    assert.strictEqual(byLine.get(2)!, 'no-test-only');
    assert.strictEqual(byLine.get(3)!, 'no-page-pause');
    assert.strictEqual(byLine.get(4)!, 'no-networkidle');
    assert.strictEqual(byLine.get(5)!, 'no-nth-child-selector');
    assert.strictEqual(byLine.get(6)!, 'no-random-data');
    assert.strictEqual(byLine.get(7)!, 'no-manual-timeout');
    assert.strictEqual(byLine.get(8)!, 'no-retries');
    assert.strictEqual(byLine.get(9)!, 'no-serial-mode');
  });

  test('no-retries ignores retries: 0', () => {
    const dir = fixtureDir({
      'suite.spec.ts': ['retries: 0,'].join('\n'),
    });
    const result = scanDir(dir, { all: false });
    assert.strictEqual(result.findings.length, 0);
  });

  test('comment lines are ignored', () => {
    const dir = fixtureDir({
      'suite.spec.ts': [
        '// await page.waitForTimeout(1000);',
        '/* test.only("x", () => {}); */',
        '  // page.pause();',
        'await page.waitForTimeout(1000);',
      ].join('\n'),
    });
    const result = scanDir(dir, { all: false });
    assert.strictEqual(result.filesScanned, 1);
    assert.strictEqual(result.findings.length, 1);
    assert.strictEqual(result.findings[0]!.line, 4);
    assert.strictEqual(result.findings[0]!.rule, 'no-hard-wait');
  });

  test('blank lines are ignored', () => {
    const dir = fixtureDir({
      'suite.spec.ts': ['', '   ', 'await page.waitForTimeout(1);'].join('\n'),
    });
    const result = scanDir(dir, { all: false });
    assert.strictEqual(result.findings.length, 1);
    assert.strictEqual(result.findings[0]!.line, 3);
  });

  test('clean file produces zero findings', () => {
    const dir = fixtureDir({
      'suite.spec.ts': [
        'import { test, expect } from "@playwright/test";',
        'test("stable", async ({ page }) => {',
        '  await page.goto("/");',
        '  await expect(page.locator("text=ok")).toBeVisible();',
        '});',
      ].join('\n'),
    });
    const result = scanDir(dir, { all: false });
    assert.strictEqual(result.findings.length, 0);
    assert.strictEqual(result.summary.total, 0);
  });

  test('findings are sorted by severity, file, then line', () => {
    const dir = fixtureDir({
      'b.spec.ts': ['await page.pause();', 'await page.waitForTimeout(1);'].join('\n'),
      'a.spec.ts': ['await page.waitForTimeout(2);', 'await page.pause();'].join('\n'),
    });
    const result = scanDir(dir, { all: false });
    assert.strictEqual(result.findings.length, 4);
    assert.deepStrictEqual(result.findings.map((f) => `${f.file}:${f.line}:${f.rule}`), [
      'a.spec.ts:1:no-hard-wait',
      'a.spec.ts:2:no-page-pause',
      'b.spec.ts:1:no-page-pause',
      'b.spec.ts:2:no-hard-wait',
    ]);
  });

  test('rule metadata is present for every rule', () => {
    for (const rule of RULES) {
      assert.ok(rule.id);
      assert.ok(['high', 'medium'].includes(rule.severity));
      assert.ok(rule.title);
      assert.ok(rule.why);
      assert.ok(rule.recommendation);
      assert.ok(typeof rule.match === 'function');
    }
  });
});

test('scanner ignores node_modules and non-test files by default', () => {
  const dir = fixtureDir({
    'suite.spec.ts': ['await page.waitForTimeout(1);'].join('\n'),
  });
  mkdirSync(join(dir, 'node_modules'), { recursive: true });
  writeFileSync(join(dir, 'node_modules', 'bad.spec.ts'), 'await page.waitForTimeout(1);', 'utf8');
  writeFileSync(join(dir, 'plain.ts'), 'await page.waitForTimeout(1);\ntest.only("x", () => {});', 'utf8');

  const result = scanDir(dir, { all: false });
  rmSync(dir, { recursive: true, force: true });

  assert.strictEqual(result.filesScanned, 1);
  assert.strictEqual(result.findings.length, 1);
  assert.strictEqual(result.findings[0]!.file, 'suite.spec.ts');
});

test('scanner with --all scans ts/js files but still skips skipped dirs', () => {
  const dir = fixtureDir({
    'plain.ts': ['await page.waitForTimeout(1);'].join('\n'),
    'plain.js': ['test.only("x");'].join('\n'),
    'README.md': ['await page.waitForTimeout(1);'].join('\n'),
  });
  mkdirSync(join(dir, 'node_modules'), { recursive: true });
  writeFileSync(join(dir, 'node_modules', 'x.spec.ts'), 'await page.waitForTimeout(1);', 'utf8');

  const result = scanDir(dir, { all: true });
  rmSync(dir, { recursive: true, force: true });

  assert.strictEqual(result.filesScanned, 2);
  const files = new Set(result.findings.map((f) => f.file));
  assert.ok(files.has('plain.ts'));
  assert.ok(files.has('plain.js'));
});