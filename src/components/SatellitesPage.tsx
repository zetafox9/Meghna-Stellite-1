import { useState } from 'react';
import { ArrowDown, Flame, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import {
  BASE_ORBIT_RADIUS,
  BURN_ORBIT_RADIUS,
  CONJUNCTION_HOUR,
  DEB_PERIOD_HOURS,
  SAT_PERIOD_HOURS,
} from '../lib/orbital';
import { SatelliteSpeedControl } from './SatelliteSpeedControl';
import { ScrollUpButton } from './ScrollUpButton';

interface SatellitesPageProps {
  missDistanceM: number;
  sigmaM: number;
  timeHours: number;
  burnPreview: boolean;
  isPlaying: boolean;
  onTogglePlay: () => void;
  satelliteSpeed: number;
  onSpeedChange: (speed: number) => void;
  onToggleBurn: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
}

export function SatellitesPage({
  missDistanceM,
  sigmaM,
  timeHours,
  burnPreview,
  isPlaying,
  onTogglePlay,
  satelliteSpeed,
  onSpeedChange,
  onToggleBurn,
  onZoomIn,
  onZoomOut,
  onResetView,
}: SatellitesPageProps) {
  const [showScrollUp, setShowScrollUp] = useState(false);

  const scrollToDetails = () => {
    setShowScrollUp(true);
    document.getElementById('satellites-details')?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollBackUp = () => {
    setShowScrollUp(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section className="w-full">
      {/* Large full-screen 3D Satellite Free View beside the Explore menu */}
      <div
        data-free-view-zone
        data-testid="satellites-free-view"
        style={{ touchAction: 'none' }}
        className="pointer-events-auto relative flex h-[calc(100svh-128px)] min-h-[380px] w-full flex-col justify-between pt-2 pb-2"
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div
            data-ui-panel
            className="rounded-xl border border-[var(--line)]/50 bg-[var(--panel-solid)] px-3.5 py-2"
          >
            <p className="text-xs font-semibold text-[var(--ink)] leading-tight">Meghna-Sat 1</p>
            <p className="text-[10.5px] text-[var(--dim)]">
              Drag to rotate · Right-drag or Shift+drag to pan · Scroll or pinch to zoom
            </p>
          </div>

          <div
            data-ui-panel
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--line)]/50 bg-[var(--panel-solid)] p-1.5"
          >
            <button
              type="button"
              aria-pressed={burnPreview}
              onClick={onToggleBurn}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                burnPreview
                  ? 'border-[var(--deb)] bg-[var(--deb)] text-[var(--well)]'
                  : 'border-[var(--line)]/50 bg-[var(--well)] text-[var(--ink)] hover:border-[var(--deb)]'
              }`}
            >
              <Flame className="h-3 w-3" />
              Preview burn
            </button>
            <button
              type="button"
              aria-pressed={isPlaying}
              onClick={onTogglePlay}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                isPlaying
                  ? 'border-[var(--sat)] bg-[var(--sat)] text-[var(--well)]'
                  : 'border-[var(--line)]/50 bg-[var(--well)] text-[var(--ink)] hover:border-[var(--sat)]'
              }`}
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isPlaying ? 'Pause time' : 'Play time'}
            </button>
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom out"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)]/50 bg-[var(--well)] text-[var(--ink)] hover:border-[var(--sun)] cursor-pointer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Zoom in"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)]/50 bg-[var(--well)] text-[var(--ink)] hover:border-[var(--sun)] cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onResetView}
              aria-label="Reset camera view"
              title="Reset view"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)]/50 bg-[var(--well)] text-[var(--ink)] hover:border-[var(--sun)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Visible swipe-safe strip below the 3D view for phones & desktop jump button */}
      <div
        data-testid="satellites-swipe-strip"
        style={{ touchAction: 'pan-y' }}
        className="pointer-events-auto flex min-h-[72px] w-full items-center justify-center py-3"
      >
        <button
          type="button"
          onClick={scrollToDetails}
          data-testid="satellites-scroll-btn"
          className="inline-flex items-center gap-2 rounded-full border border-[#0A4FB0] bg-[#03142E]/95 px-5 py-2 text-xs font-semibold text-[var(--ink)] shadow-[0_0_16px_rgba(30,144,255,0.22)] transition-colors hover:border-[#1E90FF] hover:text-white cursor-pointer"
        >
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          Scroll for details
        </button>
      </div>

      {/* Existing details, labels, speed control, and cards cleanly below the free view */}
      <div
        id="satellites-details"
        className="pointer-events-auto -mx-4 sm:-mx-6 lg:-ml-[244px] lg:-mr-7 border-t border-[#0A4FB0]/45 bg-[var(--bg)] px-4 sm:px-6 lg:pl-[244px] lg:pr-7 pt-10 pb-24 space-y-6"
      >
        <div>
          <h1 className="text-xl font-bold text-[var(--ink)] leading-tight">
            Satellites — Meghna-Sat 1
          </h1>
          <p className="mt-1 text-xs text-[var(--dim)]">
            3D Satellite View · Drag anywhere to rotate 360° around Meghna-Sat 1 · Scroll to zoom
          </p>
        </div>

        {/* Reused Satellite speed slider, presets & Play/Pause control (shared with Live Tracking) */}
        <div
          data-ui-panel
          data-testid="satellites-speed-panel"
          className="w-full max-w-[700px] rounded-xl border border-[var(--line)]/50 bg-[var(--panel-solid)] p-4 sm:p-5"
        >
          <SatelliteSpeedControl
            satelliteSpeed={satelliteSpeed}
            onSpeedChange={onSpeedChange}
            isPlaying={isPlaying}
            onTogglePlay={onTogglePlay}
            inputId="satellites-speed-range"
            showPlayButton={true}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-[700px]">
          <div
            data-ui-panel
            data-testid="sat-detail-card"
            className="rounded-xl border border-[var(--sat)]/45 bg-[var(--panel-solid)] p-5 space-y-2.5"
          >
            <h2 className="text-sm font-semibold text-[var(--sat)]">Meghna-Sat 1</h2>
            <dl className="grid grid-cols-2 gap-y-1.5 text-[11.5px]">
              <dt className="text-[var(--dim)]">Orbit period</dt>
              <dd className="font-mono-num font-semibold text-right text-[var(--ink)]">
                {SAT_PERIOD_HOURS.toFixed(2)} h
              </dd>
              <dt className="text-[var(--dim)]">Orbit radius (model)</dt>
              <dd className="font-mono-num text-right text-[var(--ink)]">
                {(burnPreview ? BURN_ORBIT_RADIUS : BASE_ORBIT_RADIUS).toFixed(2)} R⊕
              </dd>
              <dt className="text-[var(--dim)]">Closest approach</dt>
              <dd className="font-mono-num text-right text-[var(--ink)]">
                90°E, 24°N
              </dd>
              <dt className="text-[var(--dim)]">Current time</dt>
              <dd className="font-mono-num text-right text-[var(--ink)]">
                {timeHours.toFixed(1)} h / {CONJUNCTION_HOUR} h
              </dd>
            </dl>
          </div>

          <div
            data-ui-panel
            data-testid="debris-detail-card"
            className="rounded-xl border border-[var(--deb)]/45 bg-[var(--panel-solid)] p-5 space-y-2.5"
          >
            <h2 className="text-sm font-semibold text-[var(--deb)]">Debris fragment</h2>
            <dl className="grid grid-cols-2 gap-y-1.5 text-[11.5px]">
              <dt className="text-[var(--dim)]">Orbit period</dt>
              <dd className="font-mono-num font-semibold text-right text-[var(--ink)]">
                {DEB_PERIOD_HOURS.toFixed(2)} h
              </dd>
              <dt className="text-[var(--dim)]">Orbit radius (model)</dt>
              <dd className="font-mono-num text-right text-[var(--ink)]">
                {BASE_ORBIT_RADIUS.toFixed(2)} R⊕
              </dd>
              <dt className="text-[var(--dim)]">Miss distance</dt>
              <dd className="font-mono-num text-right text-[var(--ink)]">
                {missDistanceM} m
              </dd>
              <dt className="text-[var(--dim)]">Uncertainty (1σ)</dt>
              <dd className="font-mono-num text-right text-[var(--ink)]">
                {sigmaM} m
              </dd>
            </dl>
          </div>
        </div>
      </div>

      <ScrollUpButton
        visible={showScrollUp}
        onClick={scrollBackUp}
        testId="satellites-scroll-up-btn"
      />
    </section>
  );
}
