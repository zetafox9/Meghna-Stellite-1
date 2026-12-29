import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Info } from 'lucide-react';
import {
  ACTION_PC_THRESHOLD,
  CONJUNCTION_HOUR,
  DecisionCheck,
  evaluateDecision,
} from '../lib/orbital';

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
  missDistanceM: number;
  sigmaM: number;
}

function CheckIcon({ tone }: { tone: DecisionCheck['tone'] }) {
  if (tone === 'alert') {
    return <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--deb)] mt-0.5" aria-hidden="true" />;
  }
  if (tone === 'warn') {
    return <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--sun)] mt-0.5" aria-hidden="true" />;
  }
  if (tone === 'ok') {
    return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--sat)] mt-0.5" aria-hidden="true" />;
  }
  return <Info className="h-3.5 w-3.5 shrink-0 text-[var(--dim)] mt-0.5" aria-hidden="true" />;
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
  missDistanceM,
  sigmaM,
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

  const pcNum = parseFloat(pcRaw);
  const isHighRisk = Number.isFinite(pcNum) && pcNum >= ACTION_PC_THRESHOLD;
  const hoursLeft = Math.max(0, CONJUNCTION_HOUR - currentHour);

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
      className="pt-2 pb-12 space-y-5"
    >
      {/* Conjunction Alert summary banner immediately visible at the top */}
      <div
        data-ui-panel
        data-testid="conjunction-alert-card"
        className={`rounded-xl border bg-[var(--panel-solid)] p-4 sm:p-5 max-w-none ${
          isHighRisk ? 'border-[var(--deb)]/65' : 'border-[var(--sat)]/55'
        }`}
      >
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {isHighRisk ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--deb)] mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--sat)] mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <h1 className="text-base font-bold text-[var(--ink)]">
                {isHighRisk ? 'Conjunction alert active' : 'Conjunction alert below threshold'}
              </h1>
              <p className="text-xs leading-relaxed text-[var(--dim)]">
                Meghna-Sat 1 vs. dead rocket fragment · Miss distance{' '}
                <span className="font-mono-num text-[var(--ink)]">{missDistanceM} m</span> · Uncertainty (1σ){' '}
                <span className="font-mono-num text-[var(--ink)]">{sigmaM} m</span> · Closest approach in{' '}
                <span className="font-mono-num text-[var(--ink)]">{hoursLeft.toFixed(1)} h</span>.
              </p>
            </div>
          </div>

          <span
            className={`font-mono-num rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              isHighRisk
                ? 'border-[var(--deb)]/60 bg-[var(--deb)]/15 text-[var(--deb)]'
                : 'border-[var(--sat)]/60 bg-[var(--sat)]/15 text-[var(--sat)]'
            }`}
          >
            Pc: {Number.isFinite(pcNum) ? pcNum.toExponential(1) : pcRaw}
          </span>
        </div>
      </div>

      {/* Enter the alert & Four checks immediately visible side-by-side */}
      <div className="w-full flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
        <div
          id="alerts-section"
          data-ui-panel
          className="w-full max-w-[300px] lg:w-[290px] rounded-xl border border-[var(--line)]/50 bg-[var(--panel-solid)] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[1.05rem] font-semibold leading-[1.25] tracking-[-0.015em] text-[var(--ink)]">
              Enter the alert
            </h2>
            <button
              type="button"
              onClick={() => setAlertCollapsed((c) => !c)}
              aria-expanded={!alertCollapsed}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)]/45 bg-[var(--well)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
            >
              {alertCollapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
              {alertCollapsed ? 'Show' : 'Hide'}
            </button>
          </div>

          {!alertCollapsed && (
            <div className="mt-3.5 space-y-3">
              <label className="block space-y-1">
                <span className="block text-[11px] text-[var(--dim)]">Pc from the CDM</span>
                <input
                  id="pc-input"
                  type="number"
                  value={pcRaw}
                  step={0.00001}
                  min={0}
                  max={1}
                  onChange={(e) => onPcChange(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)]/50 bg-[var(--well)] px-2.5 py-1.5 text-xs text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="block text-[11px] text-[var(--dim)]">Fresh radar (h)</span>
                  <input
                    id="radar-input"
                    type="number"
                    value={radarHour}
                    min={0}
                    max={26}
                    step={0.5}
                    onChange={(e) => onRadarChange(Number(e.target.value))}
                    className="w-full rounded-lg border border-[var(--line)]/50 bg-[var(--well)] px-2.5 py-1.5 text-xs text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="block text-[11px] text-[var(--dim)]">Deadline (h)</span>
                  <input
                    id="deadline-input"
                    type="number"
                    value={deadlineHour}
                    min={0}
                    max={26}
                    step={0.5}
                    onChange={(e) => onDeadlineChange(Number(e.target.value))}
                    className="w-full rounded-lg border border-[var(--line)]/50 bg-[var(--well)] px-2.5 py-1.5 text-xs text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
                  />
                </label>
              </div>

              <label
                id="missions-section"
                className="flex items-start gap-2.5 rounded-lg border border-transparent hover:border-[var(--line)]/45 p-2 text-[11.5px] leading-[1.55] text-[var(--ink)] cursor-pointer select-none"
              >
                <input
                  id="flood-checkbox"
                  type="checkbox"
                  checked={floodMapping}
                  onChange={(e) => onFloodChange(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-[var(--line)]/60 bg-[var(--well)] accent-[var(--sun)]"
                />
                <span>Flood mapping is scheduled at hour 18</span>
              </label>
            </div>
          )}
        </div>

        <div
          data-ui-panel
          aria-live="polite"
          className="w-full max-w-[300px] lg:w-[290px] rounded-xl border border-[var(--line)]/50 bg-[var(--panel-solid)] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[1.05rem] font-semibold leading-[1.25] text-[var(--ink)]">
              Four checks
            </h2>
            <button
              type="button"
              onClick={() => setChecksCollapsed((c) => !c)}
              aria-expanded={!checksCollapsed}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)]/45 bg-[var(--well)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
            >
              {checksCollapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
              {checksCollapsed ? 'Show' : 'Hide'}
            </button>
          </div>

          {!checksCollapsed && (
            <div className="mt-3">
              {result.checks.length > 0 && (
                <ol className="divide-y divide-dashed divide-[var(--line)]/45">
                  {result.checks.map((check) => (
                    <li key={check.label} className="flex items-start gap-2.5 py-2 text-[11px] leading-[1.55]">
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
                className={`verdict-pop mt-3.5 text-[1.5rem] font-bold leading-none tracking-[-0.02em] ${verdictColor}`}
              >
                {result.verdict}
              </div>
              <p data-testid="decision-reason" className="mt-2 text-[11px] leading-[1.6] text-[var(--dim)]">
                {result.reason}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
