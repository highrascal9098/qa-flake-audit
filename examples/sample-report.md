# Flakiness audit report

- Target: examples/flaky-suite
- Files scanned: 2
- Findings: 9 (high: 3, medium: 6, low: 0)

## Summary by severity and rule

| Severity | Rule | Findings |
|----------|------|----------|
| high | no-hard-wait | 1 |
| high | no-test-only | 1 |
| high | no-page-pause | 1 |
| medium | no-networkidle | 1 |
| medium | no-nth-child-selector | 1 |
| medium | no-random-data | 1 |
| medium | no-manual-timeout | 1 |
| medium | no-retries | 1 |
| medium | no-serial-mode | 1 |

## Findings by file

### examples/flaky-suite/checkout.spec.ts

| Line | Severity | Rule | Code | Recommendation |
|------|----------|------|------|----------------|
| 3 | high | no-test-only | <code>.only()</code> | Remove .only so the whole suite runs; debug a single test temporarily and revert before committing. |
| 6 | high | no-hard-wait | <code>.waitForTimeout()</code> | Remove waitForTimeout and wait for a real condition instead: a role locator, toBeVisible/toContainText, a response, or navigation. |
| 8 | medium | no-nth-child-selector | <code>:nth-child() / :nth-of-type()</code> | Use getByRole, getByLabel, getByPlaceholder, or a data-testid attribute instead of :nth-child/:nth-of-type. |
| 11 | medium | no-networkidle | <code>networkidle</code> | Wait for a specific response/request, or for the UI state the request produces, instead of networkidle. |
| 13 | high | no-page-pause | <code>page.pause()</code> | Delete page.pause() calls; they are debug leftovers, not test assertions. |
| 15 | medium | no-manual-timeout | <code>setTimeout()</code> | Replace setTimeout with an auto-waiting Playwright assertion that retries until the condition holds. |
| 19 | medium | no-random-data | <code>Math.random()</code> | Use fixed, seeded data. If you need uniqueness, derive it from a constant counter or a fixed fixture, not Math.random(). |
| 25 | medium | no-serial-mode | <code>mode: 'serial'</code> | Run tests in parallel and keep each test isolated; remove mode: 'serial'. |

### examples/flaky-suite/playwright.config.ts

| Line | Severity | Rule | Code | Recommendation |
|------|----------|------|------|----------------|
| 5 | medium | no-retries | <code>retries: 2</code> | Set retries to 0 and fix the underlying flakiness instead of retrying past it. |
