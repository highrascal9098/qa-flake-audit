import type { Finding, Report, Rule, Severity } from './types';
import { RULES, severityRank } from './rules';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function summarize(findings: Finding[]): Report['summary'] {
  const summary = { high: 0, medium: 0, low: 0, total: findings.length };
  for (const finding of findings) summary[finding.severity] += 1;
  return summary;
}

export function formatMarkdown(result: Report): string {
  const { target, filesScanned, findings } = result;
  const summary = summarize(findings);
  const lines: string[] = [];

  lines.push('# Flakiness audit report');
  lines.push('');
  lines.push(`- Target: ${escapeHtml(target)}`);
  lines.push(`- Files scanned: ${filesScanned}`);
  lines.push(
    `- Findings: ${summary.total} (high: ${summary.high}, medium: ${summary.medium}, low: ${summary.low})`,
  );
  lines.push('');

  if (findings.length === 0) {
    lines.push('No flakiness risks found.');
    return lines.join('\n') + '\n';
  }

  lines.push('## Summary by severity and rule');
  lines.push('');
  lines.push('| Severity | Rule | Findings |');
  lines.push('|----------|------|----------|');
  for (const rule of RULES) {
    const count = findings.filter((f) => f.rule === rule.id).length;
    if (count === 0) continue;
    lines.push(`| ${rule.severity} | ${rule.id} | ${count} |`);
  }

  lines.push('');
  lines.push('## Findings by file');
  lines.push('');

  const byFile = new Map<string, Finding[]>();
  for (const finding of findings) {
    const group = byFile.get(finding.file) ?? [];
    group.push(finding);
    byFile.set(finding.file, group);
  }

  for (const [file, fileFindings] of byFile) {
    lines.push(`### ${file}`);
    lines.push('');
    lines.push('| Line | Severity | Rule | Code | Recommendation |');
    lines.push('|------|----------|------|------|----------------|');
    for (const finding of fileFindings) {
      const rule = RULES.find((r) => r.id === finding.rule);
      const recommendation = rule?.recommendation ?? '';
      lines.push(
        `| ${finding.line} | ${finding.severity} | ${finding.rule} | <code>${escapeHtml(
          finding.code,
        )}</code> | ${escapeHtml(recommendation)} |`,
      );
    }
    lines.push('');
  }

  return lines.join('\n') + '\n';
}

export function formatJson(result: Report): string {
  return (
    JSON.stringify(
      {
        target: result.target,
        filesScanned: result.filesScanned,
        findings: result.findings,
        summary: summarize(result.findings),
      },
      null,
      2,
    ) + '\n'
  );
}

export function formatReport(result: Report, format: 'md' | 'json'): string {
  return format === 'json' ? formatJson(result) : formatMarkdown(result);
}

export function worstSeverity(findings: Finding[]): Severity | undefined {
  let worst: Severity | undefined;
  for (const finding of findings) {
    if (
      worst === undefined ||
      severityRank(finding.severity) < severityRank(worst)
    ) {
      worst = finding.severity;
    }
  }
  return worst;
}
