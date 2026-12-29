import { useState } from 'react';
import { ChevronDown, Minus, Plus, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  DEBRIS_SIM_ITEMS,
  SIM_SPEED_PRESETS,
  SIM_TOTAL_DURATION_SEC,
  evaluateDebrisSnapshot,
} from '../lib/debrisSimulation';
import { ScrollUpButton } from './ScrollUpButton';

interface DebrisSimPageProps {
  simSec: number;
  simSpeed: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSpeedChange: (speed: number) => void;
  onReplay: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
}

export function DebrisSimPage({
  simSec,
  simSpeed,
  soundEnabled,
  onToggleSound,
  onSpeedChange,
  onReplay,
  onZoomIn,
  onZoomOut,
  onResetView,
}: DebrisSimPageProps) {
  const [showScrollUp, setShowScrollUp] = useState(false);

  const satHitsCount = DEBRIS_SIM_ITEMS.filter(
    (item) => item.hitsSatellite && item.satHitSec !== null && simSec >= item.satHitSec
  ).length;
  const earthImpactsCount = DEBRIS_SIM_ITEMS.filter((item) => simSec >= item.impactSec).length;
  const isComplete = simSec >= SIM_TOTAL_DURATION_SEC - 0.05;

  const handleScrollDown = () => {
    setShowScrollUp(true);
    const el = document.getElementById('debris-sim-details');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="relative">
      {/* Full-screen interactive 3D Debris Simulation viewport */}
      <section
        data-free-view-zone
        data-testid="debris-sim-view"
        className="relative flex h-[calc(100svh-56px)] min-h-[500px] w-full flex-col justify-between py-2"
      >
        {/* Top bar: simulation label + live counters + zoom/reset view */}
        <div className="pointer-events-auto flex flex-wrap items-start justify-between gap-2.5">
          <div
            data-ui-panel
            className="rounded-xl border border-[#0A4FB0] bg-[var(--panel-solid)] px-3.5 py-2"
          >
            <p className="text-xs font-semibold text-[var(--ink)]">Debris Simulation</p>
            <p className="text-[10.5px] text-[var(--dim)]">
              7 incoming objects · Drag to rotate · Scroll to zoom
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              data-ui-panel
              data-testid="debris-sim-clock"
              className="rounded-xl border border-[#0A4FB0] bg-[var(--panel-solid)] px-3 py-1.5 text-[11px] font-mono-num text-[var(--ink)]"
            >
              t = <strong>{simSec.toFixed(1)} s</strong>
              <span className="mx-2 text-[var(--dim)]">·</span>
              <span className="text-[#ffc86b]">Sat hits: {satHitsCount}/2</span>
              <span className="mx-2 text-[var(--dim)]">·</span>
              <span className="text-[var(--deb)]">Earth impacts: {earthImpactsCount}/7</span>
            </div>

            <button
              type="button"
              data-ui-panel
              data-testid="debris-sim-sound-btn"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'Mute simulation sound' : 'Turn on simulation sound'}
              title={soundEnabled ? 'Mute sound' : 'Turn on sound'}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                soundEnabled
                  ? 'border-[#1E90FF] bg-[#06244f] text-[#eaf4ff] shadow-[0_0_12px_rgba(30,144,255,0.35)]'
                  : 'border-[#0A4FB0] bg-[var(--panel-solid)] text-[var(--dim)] hover:border-[#1E90FF] hover:text-[var(--ink)]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#5cb3ff]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            <div
              data-ui-panel
              className="inline-flex items-center gap-1 rounded-xl border border-[#0A4FB0] bg-[var(--panel-solid)] p-1"
            >
              <button
                type="button"
                onClick={onZoomOut}
                aria-label="Zoom out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--dim)] hover:border-[#0A4FB0] hover:text-[var(--ink)] cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onZoomIn}
                aria-label="Zoom in"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--dim)] hover:border-[#0A4FB0] hover:text-[var(--ink)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onResetView}
                aria-label="Reset camera view"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--dim)] hover:border-[#0A4FB0] hover:text-[var(--ink)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom dock: Simulation Speed (0x - 3x), presets, Replay/Reset, and Scroll for details */}
        <div className="pointer-events-auto flex flex-col gap-2.5 pb-1">
          <div
            data-ui-panel
            data-testid="debris-sim-controls"
            className="w-full rounded-2xl border border-[#0A4FB0] bg-[var(--panel-solid)] px-4 py-3 sm:px-5"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <button
                type="button"
                onClick={onReplay}
                data-testid="debris-sim-replay-btn"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#1E90FF] bg-[#1E90FF]/20 px-3.5 py-1.5 text-xs font-semibold text-[#f4e7d3] transition-colors hover:bg-[#1E90FF]/35 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {isComplete ? 'Replay Simulation' : 'Reset Simulation'}
              </button>

              <div className="flex min-w-[210px] flex-1 items-center gap-3">
                <label
                  htmlFor="debris-sim-speed"
                  className="shrink-0 text-xs font-medium text-[var(--dim)]"
                >
                  Simulation speed
                </label>
                <input
                  id="debris-sim-speed"
                  data-testid="debris-sim-speed-slider"
                  type="range"
                  min={0}
                  max={3}
                  step={0.1}
                  value={simSpeed}
                  onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
                  className="og-range flex-1"
                  aria-label="Simulation speed multiplier from 0x to 3x"
                />
                <span
                  data-testid="debris-sim-speed-value"
                  className="w-16 shrink-0 text-right font-mono-num text-xs font-semibold text-[var(--sun)]"
                >
                  {simSpeed === 0 ? '0× (paused)' : `${Number(simSpeed.toFixed(1))}×`}
                </span>
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Simulation speed presets"
              >
                {SIM_SPEED_PRESETS.map((preset) => {
                  const active = Math.abs(simSpeed - preset) < 0.01;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onSpeedChange(preset)}
                      data-testid={`debris-sim-preset-${preset}`}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-mono-num font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[var(--sat)] bg-[var(--sat)] text-[#010A1A]'
                          : 'border-[#0A4FB0] bg-[#010A1A] text-[var(--dim)] hover:border-[#1E90FF] hover:text-[var(--ink)]'
                      }`}
                    >
                      {preset}×
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleScrollDown}
              data-testid="debris-sim-scroll-btn"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#0A4FB0] bg-[var(--panel-solid)] px-4 py-1.5 text-xs font-medium text-[var(--ink)] shadow-[0_0_16px_rgba(30,144,255,0.28)] transition-colors hover:border-[#1E90FF] cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5 text-[#1E90FF]" aria-hidden="true" />
              Scroll for details
            </button>
          </div>
        </div>
      </section>

      {/* Scrollable Simulation Info / Readout Panel */}
      <section
        id="debris-sim-details"
        data-testid="debris-sim-details"
        className="pointer-events-auto relative z-10 space-y-5 bg-black px-1 pt-8 pb-24"
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div
            data-ui-panel
            className="rounded-2xl border border-[#0A4FB0] bg-[var(--panel-solid)] p-5"
          >
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Why not all debris hit Meghna-Sat 1
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--dim)]">
              Even though all <strong className="text-[var(--ink)]">7 debris objects</strong> plunge inward toward Earth, only <strong className="text-[#ffc86b]">2 of them (DEB-02 and DEB-05)</strong> occupy the exact same altitude, orbital plane, and timing as Meghna-Sat 1 along its 1.32 R⊕ orbit. The other <strong className="text-[var(--ink)]">5 fragments</strong> miss the satellite due to phase timing mismatch, steeper inclination, southern hemisphere offset, or cross-track separation.
            </p>
          </div>

          <div
            data-ui-panel
            className="rounded-2xl border border-[#0A4FB0] bg-[var(--panel-solid)] p-5"
          >
            <h2 className="text-base font-semibold text-[var(--ink)]">
              How debris traveled &amp; hit Earth
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--dim)]">
              In vacuum above 1.13 R⊕, satellite collisions produce a brief white-blue kinetic flash and zero-gravity shrapnel dispersing straight outward without lingering smoke. As each fragment drops below the atmosphere boundary, aerodynamic heating generates a glowing white-to-crimson plasma ablation streak followed by a surface impact flash, dual expanding shockwave rings, incandescent ejecta plume, and ballistic embers.
            </p>
          </div>
        </div>

        {/* Per-debris trajectory & impact time table */}
        <div
          data-ui-panel
          className="rounded-2xl border border-[#0A4FB0] bg-[var(--panel-solid)] p-5 overflow-x-auto"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Impact timeline &amp; trajectory breakdown (at 1× speed)
            </h2>
            <span className="text-xs font-mono-num text-[var(--dim)]">
              Atmospheric entry: r = 1.13 R⊕ · Surface impact: r = 1.00 R⊕
            </span>
          </div>

          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#0A4FB0]/60 text-[var(--dim)]">
                <th className="py-2.5 pr-3 font-medium">Object</th>
                <th className="py-2.5 pr-3 font-medium">Satellite encounter</th>
                <th className="py-2.5 pr-3 font-medium">Trajectory &amp; impact region</th>
                <th className="py-2.5 pr-3 font-medium text-right">Impact time</th>
                <th className="py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0A4FB0]/30">
              {DEBRIS_SIM_ITEMS.map((item) => {
                const snap = evaluateDebrisSnapshot(item, simSec);
                const statusLabel =
                  snap.phase === 'impacted'
                    ? 'Impacted Earth'
                    : snap.phase === 'entry'
                      ? 'Atmospheric entry'
                      : snap.satHitActive
                        ? 'Post-collision dive'
                        : 'In transit';
                const statusColor =
                  snap.phase === 'impacted'
                    ? 'text-[var(--deb)]'
                    : snap.phase === 'entry'
                      ? 'text-[#ffc86b]'
                      : snap.satHitActive
                        ? 'text-[#7fd1bd]'
                        : 'text-[var(--dim)]';

                return (
                  <tr key={item.id} className="align-top">
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <p className="font-mono-num font-semibold text-[var(--ink)]">{item.id}</p>
                      <p className="text-[11px] text-[var(--dim)]">{item.label}</p>
                    </td>
                    <td className="py-3 pr-3 max-w-[260px]">
                      <p
                        className={`font-semibold ${
                          item.hitsSatellite ? 'text-[#ffc86b]' : 'text-[var(--sat)]'
                        }`}
                      >
                        {item.hitsSatellite
                          ? `Hits Meghna-Sat 1 at ${item.satHitSec?.toFixed(1)} s`
                          : 'Misses satellite'}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
                        {item.missReason}
                      </p>
                    </td>
                    <td className="py-3 pr-3 max-w-[280px]">
                      <p className="font-medium text-[var(--ink)]">
                        {item.entryType} → {item.impactRegion}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
                        {item.trajectorySummary}
                      </p>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-num font-semibold text-[var(--sun)] whitespace-nowrap">
                      {item.impactSec.toFixed(1)} s
                    </td>
                    <td className={`py-3 text-right font-semibold whitespace-nowrap ${statusColor}`}>
                      {statusLabel}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <ScrollUpButton visible={showScrollUp} testId="debris-sim-scroll-up-btn" />
    </div>
  );
}
