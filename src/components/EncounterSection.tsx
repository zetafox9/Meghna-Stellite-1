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
  const estimate = estimateCollisionProbability(missDistanceM, sigmaM);

  return (
    <section
      id="uncertainty"
      data-section-index="1"
      className="min-h-[92vh] grid content-center justify-start gap-4 py-16"
    >
      <div
        data-ui-panel
        className="w-full max-w-[440px] rounded-2xl border border-[var(--line)] bg-[var(--panel-solid)] p-6"
      >
        <h2 className="text-[1.65rem] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)] mb-2 [text-wrap:balance]">
          A near miss is only as good as its error bar
        </h2>
        <p className="text-sm leading-relaxed text-[var(--dim)] mb-5">
          Widen or narrow the position uncertainty and watch the 1σ, 2σ, and 3σ shells and estimated collision risk shift in real time.
        </p>

        <div className="space-y-4">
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

        <div className="mt-5 pt-4 border-t border-[var(--line-soft)] space-y-1.5">
          <p data-testid="pc-readout" className="text-sm font-medium text-[var(--ink)] font-mono-num">
            Estimated Pc: {estimate.pc.toExponential(1)} ·{' '}
            <span className={estimate.aboveThreshold ? 'text-[var(--deb)]' : 'text-[var(--sat)]'}>
              {estimate.aboveThreshold ? 'Above 10⁻⁴ threshold' : 'Below 10⁻⁴ threshold'}
            </span>
          </p>
          <p data-testid="hits-readout" className="text-sm text-[var(--dim)] font-mono-num">
            About {estimate.hitsPerTenThousand.toLocaleString()} of 10,000 identical passes end in a collision.
          </p>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[var(--dim)]">
          Illustration only: assumes a circular error and a 10 m combined size. Operations use the official Pc in the Conjunction Data Message (CDM).
        </p>
      </div>
    </section>
  );
}
