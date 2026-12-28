import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { DecisionCheck, evaluateDecision } from '../lib/orbital';

interface DecisionSectionProps {
  pcRaw: string;
  onPcChange: (v: string) => void;
  radarHour: number;
  onRadarChange: (v: number) => void;
  deadlineHour: number;
  onDeadlineChange: (v: number) => void;
  floodMapping: boolean;
  onFloodChange: (v: boolean) => void;
  currentHour: number;
}

function CheckIcon({ tone }: { tone: DecisionCheck['tone'] }) {
  if (tone === 'alert') {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--deb)]" aria-hidden="true" />;
  }
  if (tone === 'warn') {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--sun)]" aria-hidden="true" />;
  }
  if (tone === 'ok') {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--sat)]" aria-hidden="true" />;
  }
  return <Info className="h-4 w-4 shrink-0 text-[var(--dim)]" aria-hidden="true" />;
}

export function DecisionSection({
  pcRaw,
  onPcChange,
  radarHour,
  onRadarChange,
  deadlineHour,
  onDeadlineChange,
  floodMapping,
  onFloodChange,
  currentHour,
}: DecisionSectionProps) {
  const [alertCollapsed, setAlertCollapsed] = useState(false);
  const [checksCollapsed, setChecksCollapsed] = useState(false);

  const result = evaluateDecision({
    pcRaw,
    radarHour,
    deadlineHour,
    currentHour,
    floodMapping,
  });

  const verdictColor =
    result.key === 'stay'
      ? 'text-[var(--sat)]'
      : result.key === 'escalate' || result.key === 'move'
        ? 'text-[var(--deb)]'
        : 'text-[var(--sun)]';

  return (
    <section
      id="decision"
      data-section-index="2"
      className="min-h-[92vh] w-full flex flex-col lg:flex-row lg:items-center lg:justify-between justify-center gap-4 py-16"
    >
      <div
        data-ui-panel
        className="w-full max-w-[340px] lg:w-[300px] xl:w-[320px] rounded-2xl border border-[var(--line)] bg-[var(--panel-solid)] p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[1.35rem] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)]">
            Enter the alert
          </h2>
          <button
            type="button"
            onClick={() => setAlertCollapsed((c) => !c)}
            aria-expanded={!alertCollapsed}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--well)] px-2.5 py-1 text-[11px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
          >
            {alertCollapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            {alertCollapsed ? 'Show' : 'Hide'}
          </button>
        </div>

        {!alertCollapsed && (
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="block text-xs text-[var(--dim)] mb-1">Pc from the CDM</span>
              <input
                id="pc-input"
                type="number"
                value={pcRaw}
                step={0.00001}
                min={0}
                max={1}
                onChange={(e) => onPcChange(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--well)] px-3 py-1.5 text-sm text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="block text-xs text-[var(--dim)] mb-1">Fresh radar (h)</span>
                <input
                  id="radar-input"
                  type="number"
                  value={radarHour}
                  min={0}
                  max={26}
                  step={0.5}
                  onChange={(e) => onRadarChange(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--well)] px-2.5 py-1.5 text-sm text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[var(--dim)] mb-1">Deadline (h)</span>
                <input
                  id="deadline-input"
                  type="number"
                  value={deadlineHour}
                  min={0}
                  max={26}
                  step={0.5}
                  onChange={(e) => onDeadlineChange(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--well)] px-2.5 py-1.5 text-sm text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
                />
              </label>
            </div>

            <label className="flex items-start gap-2 pt-1 text-xs text-[var(--ink)] cursor-pointer select-none">
              <input
                id="flood-checkbox"
                type="checkbox"
                checked={floodMapping}
                onChange={(e) => onFloodChange(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 rounded border-[var(--line)] bg-[var(--well)] accent-[var(--sun)]"
              />
              <span>Flood mapping is scheduled at hour 18</span>
            </label>
          </div>
        )}
      </div>

      <div
        data-ui-panel
        aria-live="polite"
        className="w-full max-w-[340px] lg:w-[300px] xl:w-[320px] rounded-2xl border border-[var(--line)] bg-[var(--panel-solid)] p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[1.35rem] font-semibold leading-tight text-[var(--ink)]">
            Four checks
          </h2>
          <button
            type="button"
            onClick={() => setChecksCollapsed((c) => !c)}
            aria-expanded={!checksCollapsed}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--well)] px-2.5 py-1 text-[11px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
          >
            {checksCollapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            {checksCollapsed ? 'Show' : 'Hide'}
          </button>
        </div>

        {!checksCollapsed && (
          <div className="mt-3">
            {result.checks.length > 0 && (
              <ol className="divide-y divide-dashed divide-[var(--line)]">
                {result.checks.map((check) => (
                  <li key={check.label} className="flex items-start gap-2 py-2 text-xs leading-snug">
                    <CheckIcon tone={check.tone} />
                    <span>
                      <strong className="font-semibold text-[var(--ink)]">{check.label}:</strong>{' '}
                      <span className="text-[var(--dim)]">{check.detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <div
              key={result.key}
              data-testid="decision-verdict"
              className={`verdict-pop mt-3 text-[1.95rem] font-bold leading-none tracking-[-0.02em] ${verdictColor}`}
            >
              {result.verdict}
            </div>
            <p data-testid="decision-reason" className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
              {result.reason}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
