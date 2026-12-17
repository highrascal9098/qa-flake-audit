export type Severity = 'high' | 'medium' | 'low';

export interface Rule {
  id: string;
  severity: Severity;
  title: string;
  why: string;
  recommendation: string;
  match(line: string): string | null;
}

export interface Finding {
  file: string;
  line: number;
  rule: string;
  severity: Severity;
  code: string;
}

export interface AuditResult {
  target: string;
  filesScanned: number;
  findings: Finding[];
  summary: Summary;
}

export interface Summary {
  high: number;
  medium: number;
  low: number;
  total: number;
}

export interface Report {
  target: string;
  filesScanned: number;
  findings: Finding[];
  summary: Summary;
}

export interface CliOptions {
  path: string;
  format: 'md' | 'json';
  out: string | undefined;
  failOn: Severity | 'none';
  all: boolean;
}
