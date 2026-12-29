import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { formatElapsedClock } from '../lib/orbital';

interface TimerPillProps {
  visible?: boolean;
}

export function TimerPill({ visible = true }: TimerPillProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [accumulatedMs, setAccumulatedMs] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const elapsedSec = (accumulatedMs + (startedAt !== null ? nowMs - startedAt : 0)) / 1000;
  const running = startedAt !== null;

  const handleToggle = () => {
    const t = Date.now();
    setNowMs(t);
    if (startedAt !== null) {
      setAccumulatedMs((prev) => prev + (t - startedAt));
      setStartedAt(null);
    } else {
      setStartedAt(t);
    }
  };

  const handleReset = () => {
    setAccumulatedMs(0);
    setStartedAt(null);
    setNowMs(Date.now());
  };

  return (
    <div
      data-ui-panel
      data-testid="timer-pill"
      aria-hidden={!visible}
      className={`fixed right-3.5 top-3.5 sm:right-5 sm:top-4 z-30 flex items-center gap-1.5 rounded-full border border-[var(--line)]/50 bg-[var(--panel-solid)] px-3 py-1.5 ${
        visible ? '' : 'hidden'
      }`}
      aria-label="Presentation timer"
    >
      <span
        data-testid="timer-clock"
        className="font-mono-num min-w-[2.9em] text-xs font-semibold text-[var(--ink)]"
      >
        {formatElapsedClock(elapsedSec)}
      </span>
      {!collapsed && (
        <>
          <button
            type="button"
            onClick={handleToggle}
            className="whitespace-nowrap shrink-0 rounded-full border border-[var(--line)]/55 px-2.5 py-1 text-[11px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--sun)] hover:text-[var(--sun)] cursor-pointer"
          >
            {running ? 'Pause' : 'Start timer'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="whitespace-nowrap shrink-0 rounded-full border border-[var(--line)]/50 px-2 py-1 text-[11px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--line)] hover:text-[var(--ink)] cursor-pointer"
          >
            Reset
          </button>
        </>
      )}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show timer controls' : 'Hide timer controls'}
        title={collapsed ? 'Show controls' : 'Hide controls'}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--line)]/50 text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer"
      >
        {collapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
      </button>
    </div>
  );
}

