import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const repoRoot = process.cwd();
const cli = join(repoRoot, 'src/cli.ts');

function runCli(args: string[]): ReturnType<typeof spawnSync> {
  return spawnSync(process.execPath, ['--import', 'tsx', cli, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

function badFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'qa-flake-audit-cli-'));
  writeFileSync(
    join(dir, 'bad.spec.ts'),
    [
      'test.only("guest checkout", async ({ page }) => {',
      '  await page.waitForTimeout(1000);',
      '});',
    ].join('\n'),
    'utf8',
  );
  return dir;
}

describe('cli', () => {
  test('--help prints usage and exits 0', () => {
    const res = runCli(['--help']);
    assert.strictEqual(res.status, 0);
    assert.ok(res.stdout.includes('Usage: qa-flake-audit'));
  });

  test('--version prints version and exits 0', () => {
    const res = runCli(['--version']);
    assert.strictEqual(res.status, 0);
    assert.strictEqual(String(res.stdout).trim(), 'qa-flake-audit v1.0.0');
  });

  test('default markdown on a clean dir prints the no-findings message', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qa-flake-audit-clean-'));
    writeFileSync(join(dir, 'clean.spec.ts'), 'test("ok", async ({ page }) => {});', 'utf8');
    const res = runCli([dir]);
    rmSync(dir, { recursive: true, force: true });
    assert.strictEqual(res.status, 0);
    assert.ok(res.stdout.includes('No flakiness risks found.'));
  });

  test('--fail-on high exits 1 on high-severity findings', () => {
    const dir = badFixture();
    const res = runCli([dir, '--fail-on', 'high']);
    rmSync(dir, { recursive: true, force: true });
    assert.strictEqual(res.status, 1);
  });

  test('--fail-on none exits 0 even with findings', () => {
    const dir = badFixture();
    const res = runCli([dir, '--fail-on', 'none']);
    rmSync(dir, { recursive: true, force: true });
    assert.strictEqual(res.status, 0);
  });

  test('--format json --out writes the file and prints a summary', () => {
    const dir = badFixture();
    const out = join(dir, 'report.json');
    const res = runCli([dir, '--format', 'json', '--out', out]);
    assert.strictEqual(res.status, 0);
    assert.ok(res.stdout.includes('Wrote'));
    assert.ok(res.stdout.includes(out));
    assert.ok(existsSync(out));
    const report = JSON.parse(readFileSync(out, 'utf8'));
    rmSync(dir, { recursive: true, force: true });
    assert.deepStrictEqual(Object.keys(report), ['target', 'filesScanned', 'findings', 'summary']);
    assert.ok(report.findings.length > 0);
    assert.ok(report.summary.high > 0);
  });

  test('unknown option exits non-zero', () => {
    const res = runCli(['--bogus']);
    assert.ok(res.status !== 0);
  });
});
