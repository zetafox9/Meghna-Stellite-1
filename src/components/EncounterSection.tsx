import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { estimateCollisionProbability } from '../lib/orbital';

interface EncounterSectionProps {
  missDistanceM: number;
  sigmaM: number;
  onMissChange: (value: number) => void;
  onSigmaChange: (value: number) => void;
}

export function EncounterSection({
  missDistanceM,
  sigmaM,
  onMissChange,
  onSigmaChange,
}: EncounterSectionProps) {
  const [collapsed, setCollapsed] = useState(false);
  const estimate = estimateCollisionProbability(missDistanceM, sigmaM);

  return (
    <section
      id="uncertainty"
      data-section-index="1"
      className="min-h-[92vh] grid content-center justify-start gap-4 py-16"
    >
      <div
        data-ui-panel
        className="w-full max-w-[340px] rounded-2xl border border-[var(--line)] bg-[var(--panel-solid)] p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[1.35rem] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)] [text-wrap:balance]">
            A near miss is only as good as its error bar
          </h2>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--well)] px-2.5 py-1 text-[11px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
          >
            {collapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            {collapsed ? 'Show' : 'Hide'}
          </button>
        </div>

        {!collapsed && (
          <div className="mt-3">
            <p className="text-xs leading-relaxed text-[var(--dim)] mb-4">
              Widen or narrow the position uncertainty and watch the 1σ, 2σ, and 3σ shells and estimated collision risk shift in real time.
            </p>

            <div className="space-y-3.5">
              <label className="block">
                <span className="flex items-baseline justify-between text-sm text-[var(--ink)] mb-1">
                  <span>Miss distance</span>
                  <span data-testid="miss-value" className="font-mono-num font-semibold text-[var(--sun)]">
                    {missDistanceM} m
                  </span>
                </span>
                <input
                  id="miss-distance-input"
                  type="range"
                  min={0}
                  max={2000}
                  step={10}
                  value={missDistanceM}
                  onChange={(e) => onMissChange(Number(e.target.value))}
                  className="og-range"
                />
              </label>

              <label className="block">
                <span className="flex items-baseline justify-between text-sm text-[var(--ink)] mb-1">
                  <span>Uncertainty (1σ)</span>
                  <span data-testid="sigma-value" className="font-mono-num font-semibold text-[var(--sun)]">
                    {sigmaM} m
                  </span>
                </span>
                <input
                  id="sigma-input"
                  type="range"
                  min={20}
                  max={1500}
                  step={10}
                  value={sigmaM}
                  onChange={(e) => onSigmaChange(Number(e.target.value))}
                  className="og-range"
                />
              </label>
            </div>

            <div className="mt-4 pt-3.5 border-t border-[var(--line-soft)] space-y-1">
              <p data-testid="pc-readout" className="text-xs font-medium text-[var(--ink)] font-mono-num">
                Estimated Pc: {estimate.pc.toExponential(1)} ·{' '}
                <span className={estimate.aboveThreshold ? 'text-[var(--deb)]' : 'text-[var(--sat)]'}>
                  {estimate.aboveThreshold ? 'Above 10⁻⁴ threshold' : 'Below 10⁻⁴ threshold'}
                </span>
              </p>
              <p data-testid="hits-readout" className="text-xs text-[var(--dim)] font-mono-num">
                About {estimate.hitsPerTenThousand.toLocaleString()} of 10,000 identical passes end in a collision.
              </p>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-[var(--dim)]">
              Illustration only: assumes a circular error and a 10 m combined size. Operations use the official Pc in the Conjunction Data Message (CDM).
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
