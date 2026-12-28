import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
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
      className="min-h-[92vh] grid content-center justify-start gap-4 py-16"
    >
      <div
        data-ui-panel
        className="w-full max-w-[440px] rounded-2xl border border-[var(--line)] bg-[var(--panel-solid)] p-6"
      >
        <h2 className="text-[1.65rem] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)] mb-4">
          Enter the alert
        </h2>

        <div className="space-y-3.5">
          <label className="block">
            <span className="block text-sm text-[var(--dim)] mb-1">Pc from the CDM</span>
            <input
              id="pc-input"
              type="number"
              value={pcRaw}
              step={0.00001}
              min={0}
              max={1}
              onChange={(e) => onPcChange(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--well)] px-3 py-2 text-sm text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-sm text-[var(--dim)] mb-1">Fresh radar (hour)</span>
              <input
                id="radar-input"
                type="number"
                value={radarHour}
                min={0}
                max={26}
                step={0.5}
                onChange={(e) => onRadarChange(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--well)] px-3 py-2 text-sm text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-sm text-[var(--dim)] mb-1">Upload deadline (hour)</span>
              <input
                id="deadline-input"
                type="number"
                value={deadlineHour}
                min={0}
                max={26}
                step={0.5}
                onChange={(e) => onDeadlineChange(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--well)] px-3 py-2 text-sm text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
              />
            </label>
          </div>

          <label className="flex items-start gap-2.5 pt-1 text-sm text-[var(--ink)] cursor-pointer select-none">
            <input
              id="flood-checkbox"
              type="checkbox"
              checked={floodMapping}
              onChange={(e) => onFloodChange(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-[var(--line)] bg-[var(--well)] accent-[var(--sun)]"
            />
            <span>Flood mapping is scheduled at hour 18</span>
          </label>
        </div>
      </div>

      <div
        data-ui-panel
        aria-live="polite"
        className="w-full max-w-[440px] rounded-2xl border border-[var(--line)] bg-[var(--panel-solid)] p-6"
      >
        <h2 className="text-[1.45rem] font-semibold leading-tight text-[var(--ink)] mb-3">
          Four checks
        </h2>

        {result.checks.length > 0 && (
          <ol className="divide-y divide-dashed divide-[var(--line)]">
            {result.checks.map((check) => (
              <li key={check.label} className="flex items-start gap-2.5 py-2.5 text-sm leading-snug">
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
          className={`verdict-pop mt-4 text-[2.3rem] font-bold leading-none tracking-[-0.02em] ${verdictColor}`}
        >
          {result.verdict}
        </div>
        <p data-testid="decision-reason" className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          {result.reason}
        </p>
      </div>
    </section>
  );
}
