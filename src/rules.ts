import type { Rule, Severity } from './types';

export const RULES: Rule[] = [
  {
    id: 'no-hard-wait',
    severity: 'high',
    title: 'Hard-coded wait',
    why: 'Fixed sleeps are timing-dependent: too short masks real failures, too long slows the suite. Playwright auto-waits for actionability before actions and assertions.',
    recommendation: 'Remove waitForTimeout and wait for a real condition instead: a role locator, toBeVisible/toContainText, a response, or navigation.',
    match(line: string): string | null {
      return line.includes('.waitForTimeout(') ? '.waitForTimeout()' : null;
    },
  },
  {
    id: 'no-test-only',
    severity: 'high',
    title: 'Focused test',
    why: '.only runs a single test or describe block and hides regressions in everything else. It is easily committed by accident and fails CI when forbidOnly is on.',
    recommendation: 'Remove .only so the whole suite runs; debug a single test temporarily and revert before committing.',
    match(line: string): string | null {
      return line.includes('.only(') ? '.only()' : null;
    },
  },
  {
    id: 'no-page-pause',
    severity: 'high',
    title: 'Interactive pause',
    why: 'page.pause() stops execution and opens the inspector. A test containing it can never run unattended in CI.',
    recommendation: 'Delete page.pause() calls; they are debug leftovers, not test assertions.',
    match(line: string): string | null {
      return line.includes('page.pause(') ? 'page.pause()' : null;
    },
  },
  {
    id: 'no-networkidle',
    severity: 'medium',
    title: 'networkidle wait',
    why: 'networkidle is unreliable: background requests keep the network "busy" forever, or a quiet moment is mistaken for idle. Both make tests flaky.',
    recommendation: 'Wait for a specific response/request, or for the UI state the request produces, instead of networkidle.',
    match(line: string): string | null {
      return /['"]networkidle['"]/.test(line) ? 'networkidle' : null;
    },
  },
  {
    id: 'no-nth-child-selector',
    severity: 'medium',
    title: 'nth-child/nth-of-type selector',
    why: 'Positional selectors break whenever the list changes order or an item is added or removed. They couple tests to markup structure instead of behaviour.',
    recommendation: 'Use getByRole, getByLabel, getByPlaceholder, or a data-testid attribute instead of :nth-child/:nth-of-type.',
    match(line: string): string | null {
      return /:nth-child\(|:nth-of-type\(/.test(line) ? ':nth-child() / :nth-of-type()' : null;
    },
  },
  {
    id: 'no-random-data',
    severity: 'medium',
    title: 'Random data',
    why: 'Math.random() makes inputs and assertions non-deterministic: a failure cannot be reproduced from the test alone.',
    recommendation: 'Use fixed, seeded data. If you need uniqueness, derive it from a constant counter or a fixed fixture, not Math.random().',
    match(line: string): string | null {
      return line.includes('Math.random(') ? 'Math.random()' : null;
    },
  },
  {
    id: 'no-manual-timeout',
    severity: 'medium',
    title: 'Manual setTimeout',
    why: 'setTimeout in a test is a hard-coded guess about timing, just like waitForTimeout, and it waits for no condition at all.',
    recommendation: 'Replace setTimeout with an auto-waiting Playwright assertion that retries until the condition holds.',
    match(line: string): string | null {
      return line.includes('setTimeout(') ? 'setTimeout()' : null;
    },
  },
  {
    id: 'no-retries',
    severity: 'medium',
    title: 'Non-zero retries',
    why: 'retries greater than zero hides flaky tests by re-running them until they pass. Green becomes meaningless and failures become harder to reproduce.',
    recommendation: 'Set retries to 0 and fix the underlying flakiness instead of retrying past it.',
    match(line: string): string | null {
      const m = /retries\s*:\s*([0-9]+)/.exec(line);
      if (!m) return null;
      const value = Number(m[1]);
      return value > 0 ? `retries: ${value}` : null;
    },
  },
  {
    id: 'no-serial-mode',
    severity: 'medium',
    title: 'Serial test mode',
    why: "mode: 'serial' forces a suite or file to run one test at a time, serializing CI and hiding concurrency issues instead of surfacing them.",
    recommendation: 'Run tests in parallel and keep each test isolated; remove mode: \'serial\'.',
    match(line: string): string | null {
      return /mode\s*:\s*['"]serial['"]/.test(line) ? "mode: 'serial'" : null;
    },
  },
];

const SEVERITY_ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

export function severityRank(severity: Severity): number {
  return SEVERITY_ORDER[severity];
}

export function ruleById(id: string): Rule | undefined {
  return RULES.find((rule) => rule.id === id);
}
