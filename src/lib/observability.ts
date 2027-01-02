/**
 * v1.0.50 item 1 — privacy-safe observability with SLOs / error budget.
 *
 * Local-first, no server: metrics never leave this device unless the
 * owner exports the redacted JSON from Owner Panel → System → Health.
 * Cardinality guard: every label comes from a fixed set below — no
 * free-form identifiers (no emails, names, file paths, project names,
 * tokens) can enter the store; free text passes through redactText.
 */

export const METRICS_KEY = 'vexora.metrics.v1';
export const METRICS_CAP = 500;
export const SLO_WINDOW_DAYS = 30;

export const METRIC_KINDS = ['launch', 'export', 'update', 'error'] as const;
export type MetricKind = (typeof METRIC_KINDS)[number];
export const METRIC_OUTCOMES = ['success', 'failure'] as const;
export type MetricOutcome = (typeof METRIC_OUTCOMES)[number];
export const METRIC_ENVS = ['desktop', 'mobile', 'web'] as const;
export type MetricEnv = (typeof METRIC_ENVS)[number];
/** Fixed error classes — never a raw error message. */
export const ERROR_CLASSES = ['render', 'export', 'update', 'storage', 'network', 'unknown'] as const;
export type ErrorClass = (typeof ERROR_CLASSES)[number];

export interface MetricEvent {
  at: string; // ISO timestamp
  kind: MetricKind;
  outcome: MetricOutcome;
  durationMs?: number;
  version: string;
  env: MetricEnv;
  /** Feature-flag state at record time: flag key -> enabled. Keys are
   * from the fixed flag registry only. */
  flags: Record<string, boolean>;
  errorClass?: ErrorClass;
}

export interface SloDef {
  kind: MetricKind;
  label: string;
  /** Target success ratio, e.g. 0.99 = 99%. */
  target: number;
  /** Pre-agreed action when the budget is exhausted. */
  budgetAction: string;
}

export const SLOS: SloDef[] = [
  {
    budgetAction: 'Budget khatam: naye features freeze karein, pehle launch masla theek karein.',
    kind: 'launch',
    label: 'App launch kamyabi',
    target: 0.99,
  },
  {
    budgetAction: 'Budget khatam: rollout rok dein, pehle export masla theek karein.',
    kind: 'export',
    label: 'Export kamyabi',
    target: 0.98,
  },
  {
    budgetAction: 'Budget khatam: agli update rok kar pehle update wala masla theek karein.',
    kind: 'update',
    label: 'Update kamyabi',
    target: 0.95,
  },
];

/* ------------------------------------------------------------------ */
/* Redaction                                                           */
/* ------------------------------------------------------------------ */

const REDACTIONS: [RegExp, string][] = [
  // emails
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  // bearer / api keys / tokens with a label
  [/\b(Bearer|token|api[_-]?key|secret|password|passwd|authorization)\b\s*[:=]?\s*\S+/gi, '$1 [redacted]'],
  // long hex / base64-looking secrets (32+ chars)
  [/\b[A-Fa-f0-9]{32,}\b/g, '[redacted]'],
  [/\b[A-Za-z0-9+/=_-]{40,}\b/g, '[redacted]'],
  // Windows paths C:\Users\... and UNC
  [/[A-Za-z]:\\[^\s"']*/g, '[path]'],
  [/\\\\[^\s"']+/g, '[path]'],
  // unix home / absolute paths with at least two segments
  [/\/(?:home|Users|root|tmp|var|etc|opt)\/[^\s"']*/g, '[path]'],
  // URLs: keep scheme+host, drop path/query (may carry ids/tokens)
  [/(https?:\/\/[^\s/"']+)\/[^\s"']*/g, '$1/[path]'],
  // phone-ish long digit runs
  [/\b\d[\d\s-]{9,}\d\b/g, '[number]'],
];

export function redactText(input: string): string {
  let out = input;
  for (const [re, sub] of REDACTIONS) out = out.replace(re, sub);
  return out;
}

/** Deep-redact any JSON-ish value; object keys that look secret are dropped. */
export function redactValue(value: unknown): unknown {
  if (typeof value === 'string') return redactText(value);
  if (Array.isArray(value)) return value.map(redactValue);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/pass|secret|token|key|auth|email|phone|cnic/i.test(k)) continue;
      out[k] = redactValue(v);
    }
    return out;
  }
  return value;
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function readMetrics(): MetricEvent[] {
  try {
    const raw = storage()?.getItem(METRICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMetricEvent).slice(-METRICS_CAP);
  } catch {
    return [];
  }
}

function isMetricEvent(v: unknown): v is MetricEvent {
  if (!v || typeof v !== 'object') return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.at === 'string' &&
    (METRIC_KINDS as readonly string[]).includes(e.kind as string) &&
    (METRIC_OUTCOMES as readonly string[]).includes(e.outcome as string) &&
    (METRIC_ENVS as readonly string[]).includes(e.env as string) &&
    typeof e.version === 'string'
  );
}

export function detectEnv(): MetricEnv {
  try {
    const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean }; vexora?: unknown };
    if (w.Capacitor?.isNativePlatform?.()) return 'mobile';
    if (w.vexora) return 'desktop';
    if (typeof navigator !== 'undefined' && /Android|iPhone|iPad/i.test(navigator.userAgent) && window.innerWidth <= 820) return 'mobile';
  } catch {
    /* ignore */
  }
  return 'web';
}

export interface RecordInput {
  kind: MetricKind;
  outcome: MetricOutcome;
  durationMs?: number;
  version: string;
  env?: MetricEnv;
  flags?: Record<string, boolean>;
  errorClass?: ErrorClass;
  at?: string;
}

/** Record one event. Labels are forced into the fixed sets; anything
 * outside them is dropped/coerced — cardinality stays bounded. */
export function recordMetric(input: RecordInput): MetricEvent {
  const flags: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(input.flags ?? {})) {
    if (/^[a-z0-9-]{1,40}$/.test(k)) flags[k] = Boolean(v);
  }
  const event: MetricEvent = {
    at: input.at ?? new Date().toISOString(),
    env: input.env && (METRIC_ENVS as readonly string[]).includes(input.env) ? input.env : detectEnv(),
    flags,
    kind: (METRIC_KINDS as readonly string[]).includes(input.kind) ? input.kind : 'error',
    outcome: input.outcome === 'failure' ? 'failure' : 'success',
    // version is our own semver; strip anything else
    version: /^[0-9.]{1,16}$/.test(input.version) ? input.version : 'unknown',
    ...(typeof input.durationMs === 'number' && Number.isFinite(input.durationMs)
      ? { durationMs: Math.max(0, Math.round(input.durationMs)) }
      : {}),
    ...(input.errorClass && (ERROR_CLASSES as readonly string[]).includes(input.errorClass)
      ? { errorClass: input.errorClass }
      : {}),
  };
  try {
    const all = [...readMetrics(), event].slice(-METRICS_CAP);
    storage()?.setItem(METRICS_KEY, JSON.stringify(all));
  } catch {
    /* storage full — metrics must never break the app */
  }
  return event;
}

export function clearMetrics(): void {
  try {
    storage()?.removeItem(METRICS_KEY);
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* SLI / SLO / error budget                                            */
/* ------------------------------------------------------------------ */

export type BudgetState = 'no-data' | 'ok' | 'warning' | 'exhausted';

export interface SloReport {
  kind: MetricKind;
  label: string;
  target: number;
  total: number;
  failures: number;
  /** Observed success ratio, null when no data. */
  sli: number | null;
  /** Failures the budget allows in this window at current volume. */
  allowedFailures: number;
  /** allowed - actual; negative = over budget. */
  budgetRemaining: number;
  /** Budget remaining as a fraction of allowed (1 = untouched). */
  budgetRemainingRatio: number | null;
  /** Observed error rate / allowed error rate. >1 burns too fast. */
  burnRate: number | null;
  state: BudgetState;
  budgetAction: string;
  avgDurationMs: number | null;
}

export function sloReport(
  events: MetricEvent[],
  def: SloDef,
  now: Date = new Date(),
  windowDays: number = SLO_WINDOW_DAYS,
): SloReport {
  const cutoff = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  const inWindow = events.filter((e) => e.kind === def.kind && new Date(e.at).getTime() >= cutoff);
  const total = inWindow.length;
  const failures = inWindow.filter((e) => e.outcome === 'failure').length;
  const durations = inWindow.map((e) => e.durationMs).filter((d): d is number => typeof d === 'number');
  const avgDurationMs = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;
  if (total === 0) {
    return {
      allowedFailures: 0,
      avgDurationMs,
      budgetAction: def.budgetAction,
      budgetRemaining: 0,
      budgetRemainingRatio: null,
      burnRate: null,
      failures: 0,
      kind: def.kind,
      label: def.label,
      sli: null,
      state: 'no-data',
      target: def.target,
      total: 0,
    };
  }
  const sli = (total - failures) / total;
  const allowedFailures = (1 - def.target) * total;
  const budgetRemaining = allowedFailures - failures;
  const budgetRemainingRatio = allowedFailures > 0 ? budgetRemaining / allowedFailures : failures === 0 ? 1 : -1;
  const burnRate = failures / total / (1 - def.target);
  const state: BudgetState = budgetRemaining < 0 ? 'exhausted' : budgetRemainingRatio <= 0.25 ? 'warning' : 'ok';
  return {
    allowedFailures: Math.round(allowedFailures * 100) / 100,
    avgDurationMs,
    budgetAction: def.budgetAction,
    budgetRemaining: Math.round(budgetRemaining * 100) / 100,
    budgetRemainingRatio: Math.round(budgetRemainingRatio * 1000) / 1000,
    burnRate: Math.round(burnRate * 100) / 100,
    failures,
    kind: def.kind,
    label: def.label,
    sli: Math.round(sli * 10000) / 10000,
    state,
    target: def.target,
    total,
  };
}

export function allSloReports(events: MetricEvent[] = readMetrics(), now: Date = new Date()): SloReport[] {
  return SLOS.map((def) => sloReport(events, def, now));
}

/** Worst budget state across SLOs — drives the local alert banner. */
export function worstBudgetState(reports: SloReport[]): BudgetState {
  if (reports.some((r) => r.state === 'exhausted')) return 'exhausted';
  if (reports.some((r) => r.state === 'warning')) return 'warning';
  if (reports.some((r) => r.state === 'ok')) return 'ok';
  return 'no-data';
}

/** Owner export: redacted JSON, fixed labels only. */
export function exportMetricsJson(events: MetricEvent[] = readMetrics()): string {
  const payload = {
    exportedAt: new Date().toISOString(),
    note: 'Local metrics, redacted. No emails, names, paths or secrets — fixed labels only.',
    reports: allSloReports(events),
    events,
  };
  return JSON.stringify(redactValue(payload), null, 2);
}

/** Install a window error listener that records error CLASS only —
 * never the message (messages can carry paths/names). Returns cleanup. */
export function installErrorMetrics(version: string, flags: () => Record<string, boolean>): () => void {
  const onError = () => recordMetric({ errorClass: 'render', flags: flags(), kind: 'error', outcome: 'failure', version });
  const onRejection = () => recordMetric({ errorClass: 'unknown', flags: flags(), kind: 'error', outcome: 'failure', version });
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
