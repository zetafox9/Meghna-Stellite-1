import {
  ChevronDown,
  ChevronUp,
  Flame,
  Globe,
  Minus,
  Orbit,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Satellite,
} from 'lucide-react';
import {
  CameraMode,
  CONJUNCTION_HOUR,
  SPEED_PRESETS,
  buildTimelineMarks,
  formatSpeedLabel,
  formatTimelineStatus,
  sliderToSpeed,
  speedToSlider,
} from '../lib/orbital';

interface ViewportControlsProps {
  mode: CameraMode;
  onModeChange: (mode: CameraMode) => void;
  burnPreview: boolean;
  onToggleBurn: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  satelliteSpeed: number;
  onSpeedChange: (speed: number) => void;
  timeHours: number;
  onTimeChange: (hours: number) => void;
  radarHour: number;
  deadlineHour: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function ViewportControls({
  mode,
  onModeChange,
  burnPreview,
  onToggleBurn,
  isPlaying,
  onTogglePlay,
  satelliteSpeed,
  onSpeedChange,
  timeHours,
  onTimeChange,
  radarHour,
  deadlineHour,
  onZoomIn,
  onZoomOut,
  onResetView,
  collapsed,
  onToggleCollapse,
}: ViewportControlsProps) {
  const marks = buildTimelineMarks(radarHour, deadlineHour);
  const statusText = formatTimelineStatus(timeHours, radarHour, deadlineHour);
  const sliderPos = speedToSlider(satelliteSpeed);

  return (
    <div data-ui-panel className="w-full max-w-[920px] lg:max-w-[calc(100%-220px)] lg:mx-0 mx-auto">
      <div className="flex justify-center lg:justify-start mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--panel-solid)] px-3.5 py-1 text-xs font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap shrink-0"
        >
          {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {collapsed ? 'Show controls' : 'Hide controls'}
        </button>
      </div>

      {!collapsed && (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel-solid)] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Camera perspective">
              <button
                type="button"
                aria-pressed={mode === 'orbit'}
                onClick={() => onModeChange('orbit')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  mode === 'orbit'
                    ? 'border-[var(--sun)] bg-[var(--sun)] text-[var(--well)]'
                    : 'border-[var(--line)] bg-[var(--well)] text-[var(--ink)] hover:border-[var(--sun)]'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                3D Orbit
              </button>
              <button
                type="button"
                aria-pressed={mode === 'satellite'}
                onClick={() => onModeChange('satellite')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  mode === 'satellite'
                    ? 'border-[var(--sun)] bg-[var(--sun)] text-[var(--well)]'
                    : 'border-[var(--line)] bg-[var(--well)] text-[var(--ink)] hover:border-[var(--sun)]'
                }`}
              >
                <Satellite className="h-3.5 w-3.5" />
                Satellite View
              </button>
              <button
                type="button"
                aria-pressed={mode === 'topdown'}
                onClick={() => onModeChange('topdown')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  mode === 'topdown'
                    ? 'border-[var(--sun)] bg-[var(--sun)] text-[var(--well)]'
                    : 'border-[var(--line)] bg-[var(--well)] text-[var(--ink)] hover:border-[var(--sun)]'
                }`}
              >
                <Orbit className="h-3.5 w-3.5" />
                2D Top-Down
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={burnPreview}
                onClick={onToggleBurn}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  burnPreview
                    ? 'border-[var(--deb)] bg-[var(--deb)] text-[var(--well)]'
                    : 'border-[var(--line)] bg-[var(--well)] text-[var(--ink)] hover:border-[var(--deb)]'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                Preview burn
              </button>
              <button
                type="button"
                aria-pressed={isPlaying}
                onClick={onTogglePlay}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  isPlaying
                    ? 'border-[var(--sat)] bg-[var(--sat)] text-[var(--well)]'
                    : 'border-[var(--line)] bg-[var(--well)] text-[var(--ink)] hover:border-[var(--sat)]'
                }`}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pause time' : 'Play time'}
              </button>

              <div className="flex items-center gap-1 pl-1">
                <button
                  type="button"
                  onClick={onZoomOut}
                  aria-label="Zoom out"
                  title="Zoom out"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--well)] text-[var(--ink)] transition-colors hover:border-[var(--sun)] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onZoomIn}
                  aria-label="Zoom in"
                  title="Zoom in"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--well)] text-[var(--ink)] transition-colors hover:border-[var(--sun)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onResetView}
                  aria-label="Reset camera view"
                  title="Reset camera view"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--well)] text-[var(--ink)] transition-colors hover:border-[var(--sun)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="pt-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
              <label htmlFor="timeline-range" className="text-xs font-medium text-[var(--dim)]">
                Conjunction timeline (0 to {CONJUNCTION_HOUR} hours)
              </label>
              <span className="text-xs text-[var(--dim)]">
                {mode === 'satellite'
                  ? 'Drag anywhere to freely rotate 360° around Meghna-Sat 1 · Scroll to zoom'
                  : 'Drag to orbit globe · Arrow keys nudge view'}
              </span>
            </div>

            <input
              id="timeline-range"
              type="range"
              min={0}
              max={CONJUNCTION_HOUR}
              step={0.02}
              value={timeHours}
              onChange={(e) => onTimeChange(parseFloat(e.target.value))}
              aria-label="Hours from alert"
              className="og-range"
            />

            <div className="relative h-10 sm:h-7 text-[10px] sm:text-xs text-[var(--dim)] select-none">
              {marks.map((mark, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === marks.length - 1;
                const transform = isFirst
                  ? 'none'
                  : isLast
                    ? 'translateX(-100%)'
                    : 'translateX(-50%)';
                const rowTop = idx % 2 === 1 ? 'top-4 sm:top-0' : 'top-0';
                const shortLabel =
                  mark.label === 'Upload deadline'
                    ? 'Deadline'
                    : mark.label === 'Flood mapping'
                      ? 'Flood map'
                      : mark.label === 'Closest approach'
                        ? 'Closest'
                        : mark.label;
                return (
                  <span
                    key={`${mark.label}-${idx}`}
                    style={{ left: `${mark.pct}%`, transform }}
                    className={`absolute whitespace-nowrap font-mono-num ${rowTop}`}
                  >
                    {mark.hour.toFixed(0)} h <span className="sm:hidden">{shortLabel}</span>
                    <span className="hidden sm:inline">{mark.label}</span>
                  </span>
                );
              })}
            </div>

            <p data-testid="timeline-status" className="mt-2 text-sm text-[var(--ink)] font-mono-num">
              {statusText}
            </p>
          </div>

          <div className="mt-3 pt-3 border-t border-[var(--line-soft)] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-3 min-w-[200px]">
              <label
                htmlFor="speed-range"
                className="whitespace-nowrap shrink-0 text-xs font-medium text-[var(--dim)]"
              >
                Satellite speed
              </label>
              <input
                id="speed-range"
                type="range"
                min={0}
                max={100}
                step={1}
                value={sliderPos}
                onChange={(e) => onSpeedChange(sliderToSpeed(Number(e.target.value)))}
                aria-label="Satellite speed multiplier"
                className="og-range flex-1"
              />
              <span
                data-testid="speed-value"
                className="font-mono-num text-xs font-semibold text-[var(--sat)] whitespace-nowrap shrink-0 min-w-[5.2em] text-right"
              >
                {formatSpeedLabel(satelliteSpeed)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Speed presets">
              {SPEED_PRESETS.map((preset) => {
                const active = Math.abs(satelliteSpeed - preset.value) < 0.0004;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSpeedChange(preset.value)}
                    className={`font-mono-num whitespace-nowrap shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--sat)] bg-[var(--sat)] text-[var(--well)]'
                        : 'border-[var(--line)] bg-[var(--well)] text-[var(--dim)] hover:border-[var(--sat)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
