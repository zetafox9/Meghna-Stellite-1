import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { CameraMode, CONJUNCTION_HOUR, TEAM_INFO } from './lib/orbital';
import { OrbitSceneController } from './three/OrbitScene';
import { TimerPill } from './components/TimerPill';
import { ViewportControls } from './components/ViewportControls';
import { EncounterSection } from './components/EncounterSection';
import { DecisionSection } from './components/DecisionSection';
import { LoadingScreen } from './components/LoadingScreen';
import { OrbitJoystick } from './components/OrbitJoystick';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<OrbitSceneController | null>(null);

  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [showLoader, setShowLoader] = useState(!autostart);
  const [texturesReady, setTexturesReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(autostart ? 100 : 12);

  const [mode, setMode] = useState<CameraMode>('orbit');
  const [burnPreview, setBurnPreview] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [satelliteSpeed, setSatelliteSpeed] = useState(0.25);
  const [timeHours, setTimeHours] = useState(0);
  const [missDistanceM, setMissDistanceM] = useState(420);
  const [sigmaM, setSigmaM] = useState(300);
  const [pcRaw, setPcRaw] = useState('0.00021');
  const [radarHour, setRadarHour] = useState(5);
  const [deadlineHour, setDeadlineHour] = useState(14);
  const [floodMapping, setFloodMapping] = useState(true);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [assumptionsCollapsed, setAssumptionsCollapsed] = useState(false);
  const [teamCollapsed, setTeamCollapsed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const speedRef = useRef(satelliteSpeed);
  useEffect(() => {
    speedRef.current = satelliteSpeed;
  }, [satelliteSpeed]);

  // Smooth loading screen progress & auto-dismiss after Earth textures load + brief readable dwell
  useEffect(() => {
    if (!showLoader) return;
    let cancelled = false;
    const startMs = performance.now();
    const minDwellMs = 3600;

    const timer = window.setInterval(() => {
      if (cancelled) return;
      const elapsed = performance.now() - startMs;
      const timeRatio = Math.min(1, elapsed / minDwellMs);
      setLoadProgress((prev) => {
        const target = texturesReady ? Math.max(prev, timeRatio * 100) : Math.min(86, 12 + timeRatio * 74);
        return Math.max(prev, target);
      });
      if (texturesReady && elapsed >= minDwellMs) {
        setLoadProgress(100);
        window.setTimeout(() => {
          if (!cancelled) setShowLoader(false);
        }, 280);
        window.clearInterval(timer);
      }
    }, 80);

    // Fallback safety so loader never blocks indefinitely if a texture stalls
    const fallback = window.setTimeout(() => {
      if (!cancelled) {
        setLoadProgress(100);
        setShowLoader(false);
      }
    }, 5500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearTimeout(fallback);
    };
  }, [showLoader, texturesReady]);

  // Detect user reduced-motion preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Initialize isolated Three.js WebGL scene once (never torn down on HUD updates)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ctrl = new OrbitSceneController(
      el,
      {
        mode: 'orbit',
        timeHours: 0,
        burnPreview: false,
        radarHour: 5,
        deadlineHour: 14,
        missDistanceM: 420,
        sigmaM: 300,
        sectionIndex: 0,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        satelliteSpeed: 0.25,
      },
      () => setTexturesReady(true)
    );
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Push latest React state into the persistent Three.js controller
  useEffect(() => {
    controllerRef.current?.updateState({
      mode,
      timeHours,
      burnPreview,
      radarHour,
      deadlineHour,
      missDistanceM,
      sigmaM,
      sectionIndex,
      reducedMotion,
      satelliteSpeed: isPlaying ? satelliteSpeed : 0,
    });
  }, [
    mode,
    timeHours,
    burnPreview,
    radarHour,
    deadlineHour,
    missDistanceM,
    sigmaM,
    sectionIndex,
    reducedMotion,
    satelliteSpeed,
    isPlaying,
  ]);

  // Smooth timeline playback loop scaled by ultra-slow-capable satelliteSpeed
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 60);
      last = now;
      const spd = speedRef.current;
      if (spd > 0) {
        setTimeHours((prev) => (prev + (dt / 2400) * spd) % CONJUNCTION_HOUR);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Scroll-linked 3D scene choreography
  useEffect(() => {
    const onScroll = () => {
      const sections = Array.from(document.querySelectorAll<HTMLElement>('section[data-section-index]'));
      const midY = window.innerHeight * 0.5;
      let active = 0;
      for (const sec of sections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top < midY && rect.bottom > midY) {
          active = Number(sec.dataset.sectionIndex || 0);
          break;
        }
      }
      setSectionIndex(active);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Keyboard shortcut 'H' to collapse/expand bottom control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleModeChange = useCallback((nextMode: CameraMode) => {
    setMode(nextMode);
    if (window.scrollY > window.innerHeight * 0.45) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleSpeedChange = useCallback((nextSpeed: number) => {
    setSatelliteSpeed(nextSpeed);
    if (nextSpeed > 0) {
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, []);

  const handleResetView = useCallback(() => {
    controllerRef.current?.resetCamera();
  }, []);

  const handleZoomIn = useCallback(() => {
    controllerRef.current?.zoomBy(0.84);
  }, []);

  const handleZoomOut = useCallback(() => {
    controllerRef.current?.zoomBy(1.18);
  }, []);

  const handleEarthRotate = useCallback((dx: number, dy: number) => {
    controllerRef.current?.rotateEarthBy(dx, dy);
  }, []);

  const handleSatelliteRotate = useCallback((dx: number, dy: number) => {
    controllerRef.current?.rotateSatelliteBy(dx, dy);
  }, []);

  const handleSatelliteMove = useCallback((deltaHours: number) => {
    setTimeHours((prev) => {
      const next = (prev + deltaHours) % CONJUNCTION_HOUR;
      return next < 0 ? next + CONJUNCTION_HOUR : next;
    });
  }, []);

  const handleRequestSatelliteView = useCallback(() => {
    setMode('satellite');
    if (window.scrollY > window.innerHeight * 0.45) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  return (
    <div className="relative min-h-screen w-full overflow-x-clip">
      {/* Intro loading screen with moved card (no "OrbitGuard 3D" label) */}
      <LoadingScreen
        visible={showLoader}
        progress={loadProgress}
        ready={texturesReady}
        onEnter={() => setShowLoader(false)}
      />

      {/* Persistent full-viewport WebGL 3D background */}
      <div
        ref={mountRef}
        data-testid="scene-container"
        className="fixed inset-0 h-full w-full z-0"
        style={{
          background: 'radial-gradient(circle at 55% 42%, #241712 0%, #0d0806 68%, #070403 100%)',
        }}
      />

      {/* Fixed compact presentation stopwatch */}
      <TimerPill />

      {/* Compact virtual joystick for Earth rotation, satellite movement, and 360° satellite view */}
      <OrbitJoystick
        cameraMode={mode}
        onRequestSatelliteView={handleRequestSatelliteView}
        onEarthRotate={handleEarthRotate}
        onSatelliteRotate={handleSatelliteRotate}
        onSatelliteMove={handleSatelliteMove}
      />

      {/* Full-width narrative container so boxes hug outer edges far away from orbital paths */}
      <main className="relative z-10 w-full max-w-none px-3 sm:px-5 lg:px-6 pointer-events-none">
        {/* Hero stage: 100% unobstructed centered realistic 3D Earth + bottom dock */}
        <div className="min-h-[100svh] flex flex-col justify-end pb-4 sm:pb-5">
          <div className="pointer-events-auto">
            <ViewportControls
              mode={mode}
              onModeChange={handleModeChange}
              burnPreview={burnPreview}
              onToggleBurn={() => setBurnPreview((b) => !b)}
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              satelliteSpeed={satelliteSpeed}
              onSpeedChange={handleSpeedChange}
              timeHours={timeHours}
              onTimeChange={setTimeHours}
              radarHour={radarHour}
              deadlineHour={deadlineHour}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onResetView={handleResetView}
              collapsed={dockCollapsed}
              onToggleCollapse={() => setDockCollapsed((c) => !c)}
            />
          </div>
        </div>

        {/* Section 1: Uncertainty shells & Pc explorer */}
        <div className="pointer-events-auto">
          <EncounterSection
            missDistanceM={missDistanceM}
            sigmaM={sigmaM}
            onMissChange={setMissDistanceM}
            onSigmaChange={setSigmaM}
          />
        </div>

        {/* Section 2: Alert inputs, four checks & verdict */}
        <div className="pointer-events-auto">
          <DecisionSection
            pcRaw={pcRaw}
            onPcChange={setPcRaw}
            radarHour={radarHour}
            onRadarChange={setRadarHour}
            deadlineHour={deadlineHour}
            onDeadlineChange={setDeadlineHour}
            floodMapping={floodMapping}
            onFloodChange={setFloodMapping}
            currentHour={timeHours}
          />
        </div>

        {/* Section 3: Edge-pinned Assumptions & prominent Team Supernova-21 credits */}
        <section
          id="about"
          data-section-index="3"
          className="pointer-events-auto min-h-[82vh] grid content-center justify-start gap-5 py-16 pb-32 lg:pb-24"
        >
          <div
            data-ui-panel
            className="w-full max-w-[360px] rounded-2xl border border-[var(--line)] bg-[var(--panel-solid)] p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[1.35rem] font-semibold text-[var(--ink)]">
                Assumptions
              </h2>
              <button
                type="button"
                onClick={() => setAssumptionsCollapsed((c) => !c)}
                aria-expanded={!assumptionsCollapsed}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--well)] px-2.5 py-1 text-[11px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
              >
                {assumptionsCollapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
                {assumptionsCollapsed ? 'Show' : 'Hide'}
              </button>
            </div>
            {!assumptionsCollapsed && (
              <p className="mt-2.5 text-xs leading-relaxed text-[var(--dim)]">
                The action threshold is 10⁻⁴, and agencies differ. At least 2 hours must remain between the radar update and the upload deadline. Orbit height and burn size are exaggerated on screen. The tool advises and a person decides.
              </p>
            )}
          </div>

          <footer
            id="mission-team"
            data-ui-panel
            className="mt-10 sm:mt-14 w-full max-w-[440px] rounded-3xl border border-[var(--line)] bg-[var(--panel-solid)] p-6 sm:p-8"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[var(--sun)] mb-1">
                  Mission team
                </p>
                <h2 className="text-[clamp(2rem,3.6vw,2.75rem)] font-bold leading-[1.04] tracking-[-0.025em] text-[var(--ink)]">
                  {TEAM_INFO.teamName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTeamCollapsed((c) => !c)}
                aria-expanded={!teamCollapsed}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--well)] px-2.5 py-1 text-[11px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
              >
                {teamCollapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
                {teamCollapsed ? 'Show' : 'Hide'}
              </button>
            </div>

            {!teamCollapsed && (
              <>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-[var(--line)]">
                  <div>
                    <p className="text-xs font-medium text-[var(--sun)] mb-1.5">Authors</p>
                    <p className="text-lg font-semibold leading-snug text-[var(--ink)]">
                      {TEAM_INFO.authors.join(', ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[var(--sat)] mb-1.5">Co-Authors</p>
                    <p className="text-lg font-semibold leading-snug text-[var(--ink)]">
                      {TEAM_INFO.coAuthors.join(', ')}
                    </p>
                  </div>
                </div>

                <p className="mt-6 pt-3.5 border-t border-[var(--line-soft)] text-xs text-[var(--dim)]">
                  Meghna-Sat 1 Conjunction Decision Simulator
                </p>
              </>
            )}
          </footer>
        </section>
      </main>
    </div>
  );
}
