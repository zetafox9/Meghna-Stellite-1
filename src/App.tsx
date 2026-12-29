import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import {
  ACTION_PC_THRESHOLD,
  CameraMode,
  CONJUNCTION_HOUR,
  NavTarget,
  TEAM_INFO,
  evaluateDecision,
  getAlertBadgeCount,
  parseHashRoute,
  routeToHash,
} from './lib/orbital';
import { OrbitSceneController } from './three/OrbitScene';
import { Sidebar } from './components/Sidebar';
import { TimerPill } from './components/TimerPill';
import { ViewportControls } from './components/ViewportControls';
import { SatellitesPage } from './components/SatellitesPage';
import { EncounterSection } from './components/EncounterSection';
import { MissionsPage } from './components/MissionsPage';
import { DecisionSection } from './components/DecisionSection';
import { LoadingScreen } from './components/LoadingScreen';
import { OrbitJoystick } from './components/OrbitJoystick';
import { HomepageStorySections } from './components/HomepageStorySections';
import { DebrisSimPage } from './components/DebrisSimPage';
import { DebrisAudioEngine } from './lib/debrisAudio';

const SIDEBAR_WIDTH_PX = 220;
const DASHBOARD_BG_URL = `${import.meta.env.BASE_URL}assets/aistudio/image_22f7c0e0.png`;

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<OrbitSceneController | null>(null);
  const debrisAudioRef = useRef<DebrisAudioEngine | null>(null);
  const debrisSimSpeedRef = useRef(1);

  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [showLoader, setShowLoader] = useState(!autostart);
  const [texturesReady, setTexturesReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(autostart ? 100 : 12);

  // Hash-based routing so refreshing works on GitHub Pages
  const [route, setRoute] = useState(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '')
  );

  // Shared state across all 7 pages
  const [trackingMode, setTrackingMode] = useState<CameraMode>('orbit');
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

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [assumptionsCollapsed, setAssumptionsCollapsed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [debrisSimSpeed, setDebrisSimSpeed] = useState(1);
  const [debrisSimSec, setDebrisSimSec] = useState(0);
  const [debrisSoundEnabled, setDebrisSoundEnabled] = useState(false);

  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 1024
  );

  // Listen to hash changes (back/forward browser navigation or direct URL hash)
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Track desktop breakpoint so 3D Earth centers right of the fixed sidebar
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const decision = useMemo(
    () =>
      evaluateDecision({
        pcRaw,
        radarHour,
        deadlineHour,
        currentHour: timeHours,
        floodMapping,
      }),
    [pcRaw, radarHour, deadlineHour, timeHours, floodMapping]
  );

  // Red badge shows 1 when Pc >= 10^-4, hidden otherwise
  const alertCount = useMemo(() => getAlertBadgeCount(pcRaw), [pcRaw]);

  // Active 3D camera mode driven by current page
  const effectiveMode: CameraMode =
    route.page === 'satellites'
      ? 'satellite'
      : route.page === 'tracking'
        ? trackingMode
        : 'orbit';

  // Map current page to persistent 3D scene choreography
  const sceneIndex =
    route.page === 'analytics'
      ? 1
      : route.page === 'alerts'
        ? 2
        : route.page === 'dashboard'
          ? 3
          : route.page === 'missions'
            ? 4
            : route.page === 'homepage'
              ? 5
              : route.page === 'debris-sim'
                ? 6
                : 0;

  const navigateTo = useCallback((target: NavTarget) => {
    const nextHash = routeToHash(target);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(parseHashRoute(nextHash));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Smooth loading screen progress & auto-dismiss after Earth textures load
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
        const target = texturesReady
          ? Math.max(prev, timeRatio * 100)
          : Math.min(86, 12 + timeRatio * 74);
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

  // Initialize isolated Three.js WebGL scene once (never torn down on page switch)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ctrl = new OrbitSceneController(
      el,
      {
        mode: effectiveMode,
        timeHours: 0,
        burnPreview: false,
        radarHour: 5,
        deadlineHour: 14,
        missDistanceM: 420,
        sigmaM: 300,
        sectionIndex: sceneIndex,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        satelliteSpeed: 0.25,
        isPlaying: false,
        sidebarOffsetPx: window.innerWidth >= 1024 ? SIDEBAR_WIDTH_PX : 0,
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
      mode: effectiveMode,
      burnPreview,
      radarHour,
      deadlineHour,
      missDistanceM,
      sigmaM,
      sectionIndex: sceneIndex,
      reducedMotion,
      satelliteSpeed: isPlaying ? satelliteSpeed : 0,
      debrisSimSpeed,
      isPlaying,
      sidebarOffsetPx: isDesktop && sidebarOpen ? SIDEBAR_WIDTH_PX : 0,
    });
  }, [
    effectiveMode,
    burnPreview,
    radarHour,
    deadlineHour,
    missDistanceM,
    sigmaM,
    sceneIndex,
    reducedMotion,
    satelliteSpeed,
    debrisSimSpeed,
    isPlaying,
    isDesktop,
    sidebarOpen,
  ]);

  // Sync displayed orbital clock at 5 Hz while playing (zero React re-renders per frame)
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      const t = ctrl.getTimeHours();
      setTimeHours((prev) => (Math.abs(t - prev) > 0.01 ? t : prev));
    }, 200);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  // Manage Debris Simulation audio lifecycle (strictly isolated to debris-sim page)
  useEffect(() => {
    const engine = new DebrisAudioEngine();
    debrisAudioRef.current = engine;
    return () => {
      engine.dispose();
      debrisAudioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = debrisAudioRef.current;
    if (!engine) return;
    if (route.page === 'debris-sim') {
      engine.setEnabled(debrisSoundEnabled);
    } else {
      engine.setEnabled(false);
    }
  }, [debrisSoundEnabled, route.page]);

  useEffect(() => {
    debrisSimSpeedRef.current = debrisSimSpeed;
  }, [debrisSimSpeed]);

  // Sync Debris Simulation clock (5 Hz React UI) and audio triggers (~16 Hz, zero extra React renders)
  useEffect(() => {
    if (route.page !== 'debris-sim') {
      debrisAudioRef.current?.update(0, 0, false);
      return;
    }
    setDebrisSimSec(0);
    debrisAudioRef.current?.reset(0);
    let lastUiUpdate = 0;
    const id = window.setInterval(() => {
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      const t = ctrl.getDebrisSimSec();
      debrisAudioRef.current?.update(t, debrisSimSpeedRef.current, true);
      const now = performance.now();
      if (now - lastUiUpdate >= 180) {
        lastUiUpdate = now;
        setDebrisSimSec((prev) => (Math.abs(t - prev) > 0.04 ? t : prev));
      }
    }, 60);
    return () => {
      window.clearInterval(id);
      debrisAudioRef.current?.update(0, 0, false);
    };
  }, [route.page]);

  // Pause WebGL completely on Homepage and Dashboard, or when scrolled past the top free-view hero
  useEffect(() => {
    const syncOverlayPause = () => {
      const covered =
        route.page === 'homepage' ||
        route.page === 'dashboard' ||
        ((route.page === 'analytics' ||
          route.page === 'satellites' ||
          route.page === 'debris-sim') &&
          window.scrollY > window.innerHeight * 0.92);
      controllerRef.current?.setOverlayPaused(covered);
    };
    syncOverlayPause();
    if (
      route.page !== 'homepage' &&
      route.page !== 'dashboard' &&
      route.page !== 'analytics' &&
      route.page !== 'satellites' &&
      route.page !== 'debris-sim'
    ) {
      return;
    }
    window.addEventListener('scroll', syncOverlayPause, { passive: true });
    window.addEventListener('resize', syncOverlayPause, { passive: true });
    return () => {
      window.removeEventListener('scroll', syncOverlayPause);
      window.removeEventListener('resize', syncOverlayPause);
    };
  }, [route.page]);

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

  const handleModeChange = useCallback(
    (nextMode: CameraMode) => {
      if (nextMode === 'satellite') {
        navigateTo('satellites');
      } else {
        setTrackingMode(nextMode);
      }
    },
    [navigateTo]
  );

  const handleSpeedChange = useCallback((nextSpeed: number) => {
    setSatelliteSpeed(nextSpeed);
    setIsPlaying(nextSpeed > 0);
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

  const handleTimeChange = useCallback((nextHours: number) => {
    controllerRef.current?.setTimeHours(nextHours);
    setTimeHours(nextHours);
  }, []);

  const handleSatelliteMove = useCallback((deltaHours: number) => {
    const base = controllerRef.current ? controllerRef.current.getTimeHours() : timeHours;
    let next = (base + deltaHours) % CONJUNCTION_HOUR;
    if (next < 0) next += CONJUNCTION_HOUR;
    controllerRef.current?.setTimeHours(next);
    setTimeHours(next);
  }, [timeHours]);

  const handleRequestSatelliteView = useCallback(() => {
    navigateTo('satellites');
  }, [navigateTo]);

  const handleReplayDebrisSim = useCallback(() => {
    controllerRef.current?.resetDebrisSim();
    debrisAudioRef.current?.reset(0);
    setDebrisSimSec(0);
    if (debrisSimSpeed === 0) {
      setDebrisSimSpeed(1);
    }
  }, [debrisSimSpeed]);

  const handleToggleDebrisSound = useCallback(() => {
    setDebrisSoundEnabled((prev) => {
      const next = !prev;
      debrisAudioRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const verdictColor =
    decision.key === 'stay'
      ? 'text-[var(--sat)]'
      : decision.key === 'escalate' || decision.key === 'move'
        ? 'text-[var(--deb)]'
        : 'text-[var(--sun)]';

  const parsedPc = parseFloat(pcRaw);
  const pcFormatted = Number.isFinite(parsedPc) ? parsedPc.toExponential(1) : pcRaw;
  const pcHigh = Number.isFinite(parsedPc) && parsedPc >= ACTION_PC_THRESHOLD;
  const hoursRemaining = Math.max(0, CONJUNCTION_HOUR - timeHours);

  const assumptionsCard = (
    <div
      data-ui-panel
      className="w-full rounded-xl border border-[var(--line)]/50 bg-[var(--panel-solid)] p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.05rem] font-semibold leading-[1.25] text-[var(--ink)]">
          Assumptions
        </h2>
        <button
          type="button"
          onClick={() => setAssumptionsCollapsed((c) => !c)}
          aria-expanded={!assumptionsCollapsed}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)]/45 bg-[var(--well)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--dim)] transition-colors hover:border-[var(--sun)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
        >
          {assumptionsCollapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {assumptionsCollapsed ? 'Show' : 'Hide'}
        </button>
      </div>
      {!assumptionsCollapsed && (
        <p className="mt-2.5 text-[11px] leading-[1.65] text-[var(--dim)]">
          The action threshold is 10⁻⁴, and agencies differ. At least 2 hours must remain between the radar update and the upload deadline. Orbit height and burn size are exaggerated on screen. The tool advises and a person decides.
        </p>
      )}
    </div>
  );

  const hideScene = route.page === 'homepage' || route.page === 'dashboard';

  return (
    <div
      className={`relative w-full overflow-x-clip ${
        route.page === 'dashboard'
          ? 'h-[100svh] overflow-hidden bg-black'
          : route.page === 'homepage'
            ? 'min-h-screen bg-black'
            : 'min-h-screen'
      }`}
    >
      {/* Loading screen with orbital horizon background (no "OrbitGuard 3D" label) */}
      <LoadingScreen
        visible={showLoader}
        progress={loadProgress}
        ready={texturesReady}
        onEnter={() => setShowLoader(false)}
      />

      {/* Persistent full-viewport WebGL 3D background (hidden & paused on Homepage and Dashboard) */}
      <div
        ref={mountRef}
        data-testid="scene-container"
        aria-hidden={hideScene}
        className={`fixed inset-0 h-full w-full z-0 ${
          hideScene ? 'invisible pointer-events-none' : ''
        }`}
        style={{
          background:
            route.page === 'debris-sim'
              ? '#000000'
              : 'radial-gradient(circle at 55% 42%, #241712 0%, #0d0806 68%, #070403 100%)',
        }}
      />

      {/* Dashboard-only static background photo covering the area beside the Explore menu */}
      {route.page === 'dashboard' && (
        <div
          data-testid="dashboard-bg"
          aria-hidden="true"
          className={`fixed inset-0 z-0 bg-cover bg-center bg-no-repeat ${
            sidebarOpen ? 'lg:left-[220px]' : 'lg:left-0'
          }`}
          style={{ backgroundImage: `url(${DASHBOARD_BG_URL})` }}
        />
      )}

      {/* Explore sidebar (#03142E) with electric blue highlight (#1E90FF) */}
      <Sidebar
        activeNav={route.nav}
        onNavigate={navigateTo}
        alertCount={alertCount}
        desktopOpen={sidebarOpen}
        onDesktopOpenChange={setSidebarOpen}
      />

      {/* Persistent presentation stopwatch (visible only on Live Tracking, keeps running across pages) */}
      <TimerPill visible={route.page === 'tracking'} />

      {/* Main content area offset beside desktop sidebar and cleanly below fixed top TimerPill/Menu */}
      <main
        className={`relative z-10 w-full max-w-none px-4 sm:px-6 lg:pr-7 pointer-events-none ${
          sidebarOpen ? 'lg:pl-[244px]' : 'lg:pl-7'
        } ${route.page === 'dashboard' ? 'pt-14 lg:pt-0 h-full' : 'pt-14'}`}
      >
        {/* PAGE 1: Homepage (full-screen Supernova-21 box followed by four long-scroll photo sections) */}
        {route.page === 'homepage' && (
          <>
            <section className="pt-2 pb-6">
              <div
                data-ui-panel
                data-testid="mission-team-card"
                className="pointer-events-auto flex min-h-[calc(100svh-84px)] w-full flex-col items-center justify-center rounded-3xl border border-[#0A4FB0] bg-[#03142E] px-8 py-14 text-center shadow-[0_0_28px_rgba(30,144,255,0.2)] sm:px-14"
              >
                <p className="text-base sm:text-lg font-semibold tracking-wide text-[var(--sun)] mb-4">
                  Mission team
                </p>
                <h1 className="text-[clamp(2.8rem,7vw,5.4rem)] font-bold leading-[1.04] tracking-[-0.03em] text-[var(--ink)]">
                  {TEAM_INFO.teamName}
                </h1>
                <p className="mt-6 max-w-2xl text-lg sm:text-2xl font-medium leading-[1.5] text-[var(--dim)]">
                  Meghna-Sat 1 Conjunction Decision Simulator
                </p>
              </div>
            </section>

            <div
              className={`-mx-4 sm:-mx-6 lg:-mr-7 ${
                sidebarOpen ? 'lg:-ml-[244px]' : 'lg:-ml-7'
              }`}
            >
              <HomepageStorySections reducedMotion={reducedMotion} />
            </div>
          </>
        )}

        {/* PAGE 2: Dashboard (centered KPI cards over static background image, fits one screen with no scroll) */}
        {route.page === 'dashboard' && (
          <div
            data-testid="dashboard-screen"
            className="flex h-full w-full items-center justify-center overflow-hidden pb-6 pt-2 lg:py-8"
          >
            <div className="pointer-events-auto grid w-full max-w-[1040px] grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5 lg:gap-6">
              <div
                data-ui-panel
                data-testid="kpi-pc"
                className="flex min-h-[clamp(6.4rem,17svh,11rem)] flex-col items-center justify-center rounded-2xl border border-[var(--line)]/50 bg-[var(--panel-solid)] px-4 py-4 text-center sm:px-6 sm:py-6 lg:px-8 lg:py-8"
              >
                <p className="text-[clamp(0.75rem,1.25vw,1rem)] text-[var(--dim)]">Current Pc</p>
                <p
                  className={`mt-1.5 font-mono-num text-[clamp(1.2rem,2.3vw,2.05rem)] font-bold leading-tight ${
                    pcHigh ? 'text-[var(--deb)]' : 'text-[var(--sat)]'
                  }`}
                >
                  {pcFormatted}
                </p>
              </div>

              <div
                data-ui-panel
                data-testid="kpi-miss"
                className="flex min-h-[clamp(6.4rem,17svh,11rem)] flex-col items-center justify-center rounded-2xl border border-[var(--line)]/50 bg-[var(--panel-solid)] px-4 py-4 text-center sm:px-6 sm:py-6 lg:px-8 lg:py-8"
              >
                <p className="text-[clamp(0.75rem,1.25vw,1rem)] text-[var(--dim)]">Miss distance</p>
                <p className="mt-1.5 font-mono-num text-[clamp(1.2rem,2.3vw,2.05rem)] font-bold leading-tight text-[var(--ink)]">
                  {missDistanceM} m
                </p>
              </div>

              <div
                data-ui-panel
                data-testid="kpi-sigma"
                className="flex min-h-[clamp(6.4rem,17svh,11rem)] flex-col items-center justify-center rounded-2xl border border-[var(--line)]/50 bg-[var(--panel-solid)] px-4 py-4 text-center sm:px-6 sm:py-6 lg:px-8 lg:py-8"
              >
                <p className="text-[clamp(0.75rem,1.25vw,1rem)] text-[var(--dim)]">Uncertainty (1σ)</p>
                <p className="mt-1.5 font-mono-num text-[clamp(1.2rem,2.3vw,2.05rem)] font-bold leading-tight text-[var(--ink)]">
                  {sigmaM} m
                </p>
              </div>

              <div
                data-ui-panel
                data-testid="kpi-hours"
                className="flex min-h-[clamp(6.4rem,17svh,11rem)] flex-col items-center justify-center rounded-2xl border border-[var(--line)]/50 bg-[var(--panel-solid)] px-4 py-4 text-center sm:px-6 sm:py-6 lg:px-8 lg:py-8"
              >
                <p className="text-[clamp(0.75rem,1.25vw,1rem)] text-[var(--dim)]">Closest approach</p>
                <p className="mt-1.5 font-mono-num text-[clamp(1.2rem,2.3vw,2.05rem)] font-bold leading-tight text-[var(--sun)]">
                  {hoursRemaining.toFixed(1)} h
                </p>
              </div>

              <div
                data-ui-panel
                data-testid="kpi-deadline"
                className="flex min-h-[clamp(6.4rem,17svh,11rem)] flex-col items-center justify-center rounded-2xl border border-[var(--line)]/50 bg-[var(--panel-solid)] px-4 py-4 text-center sm:px-6 sm:py-6 lg:px-8 lg:py-8"
              >
                <p className="text-[clamp(0.75rem,1.25vw,1rem)] text-[var(--dim)]">Upload deadline</p>
                <p className="mt-1.5 font-mono-num text-[clamp(1.2rem,2.3vw,2.05rem)] font-bold leading-tight text-[var(--ink)]">
                  Hour {deadlineHour}
                </p>
              </div>

              <div
                data-ui-panel
                data-testid="kpi-verdict"
                className="flex min-h-[clamp(6.4rem,17svh,11rem)] flex-col items-center justify-center rounded-2xl border border-[var(--line)]/50 bg-[var(--panel-solid)] px-4 py-4 text-center sm:px-6 sm:py-6 lg:px-8 lg:py-8"
              >
                <p className="text-[clamp(0.75rem,1.25vw,1rem)] text-[var(--dim)]">Verdict</p>
                <p
                  data-testid="dashboard-verdict"
                  className={`mt-1.5 text-[clamp(1.05rem,2.05vw,1.85rem)] font-bold leading-tight ${verdictColor}`}
                >
                  {decision.verdict}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* PAGE 3: Satellites (3D Satellite View of Meghna-Sat 1 + orbital period details) */}
        {route.page === 'satellites' && (
          <SatellitesPage
            missDistanceM={missDistanceM}
            sigmaM={sigmaM}
            timeHours={timeHours}
            burnPreview={burnPreview}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            satelliteSpeed={satelliteSpeed}
            onSpeedChange={handleSpeedChange}
            onToggleBurn={() => setBurnPreview((b) => !b)}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onResetView={handleResetView}
          />
        )}

        {/* PAGE 3: Live Tracking (Simulation label, time remaining, 3D Orbit/2D Top-Down, timeline, speed, joystick) */}
        {route.page === 'tracking' && (
          <section
            data-section-index="0"
            className="min-h-[calc(100svh-56px)] flex flex-col justify-between pt-2 pb-16 lg:pb-5"
          >
            <div className="pointer-events-auto flex flex-wrap items-center gap-2.5">
              <div
                data-ui-panel
                data-testid="simulation-notice"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--sun)]/50 bg-[var(--panel-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--sun)]"
              >
                <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Simulation
              </div>

              <div
                data-ui-panel
                data-testid="tracking-time-remaining"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)]/50 bg-[var(--panel-solid)] px-3 py-1.5 text-xs text-[var(--ink)] font-mono-num"
              >
                <span className="text-[var(--dim)] font-sans">Time remaining:</span>
                <strong>{hoursRemaining.toFixed(1)} h</strong>
              </div>
            </div>

            <div className="pointer-events-auto mt-auto pt-4 flex flex-col gap-3">
              <ViewportControls
                mode={effectiveMode}
                onModeChange={handleModeChange}
                burnPreview={burnPreview}
                onToggleBurn={() => setBurnPreview((b) => !b)}
                isPlaying={isPlaying}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                satelliteSpeed={satelliteSpeed}
                onSpeedChange={handleSpeedChange}
                timeHours={timeHours}
                onTimeChange={handleTimeChange}
                radarHour={radarHour}
                deadlineHour={deadlineHour}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onResetView={handleResetView}
                collapsed={dockCollapsed}
                onToggleCollapse={() => setDockCollapsed((c) => !c)}
              />
              <OrbitJoystick
                cameraMode={effectiveMode}
                onRequestSatelliteView={handleRequestSatelliteView}
                onEarthRotate={handleEarthRotate}
                onSatelliteRotate={handleSatelliteRotate}
                onSatelliteMove={handleSatelliteMove}
              />
            </div>
          </section>
        )}

        {/* PAGE 4: Debris Simulation (isolated 7-object impact simulation with 0x-3x speed + Replay + sound + info panel) */}
        {route.page === 'debris-sim' && (
          <DebrisSimPage
            simSec={debrisSimSec}
            simSpeed={debrisSimSpeed}
            soundEnabled={debrisSoundEnabled}
            onToggleSound={handleToggleDebrisSound}
            onSpeedChange={setDebrisSimSpeed}
            onReplay={handleReplayDebrisSim}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onResetView={handleResetView}
          />
        )}

        {/* PAGE 5: Data & Analytics (large free view -> sliders + 3 live SVG charts + Assumptions) */}
        {route.page === 'analytics' && (
          <EncounterSection
            missDistanceM={missDistanceM}
            sigmaM={sigmaM}
            onMissChange={setMissDistanceM}
            onSigmaChange={setSigmaM}
            radarHour={radarHour}
            deadlineHour={deadlineHour}
            currentHour={timeHours}
            floodMapping={floodMapping}
            assumptionsSlot={assumptionsCard}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onResetView={handleResetView}
          />
        )}

        {/* PAGE 5: Missions (localStorage list with Add mission form & delete) */}
        {route.page === 'missions' && (
          <MissionsPage
            floodMapping={floodMapping}
            onFloodChange={setFloodMapping}
          />
        )}

        {/* PAGE 6: Alerts (conjunction alert + Enter the alert + Four checks + verdict) */}
        {route.page === 'alerts' && (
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
              missDistanceM={missDistanceM}
              sigmaM={sigmaM}
            />
          </div>
        )}
      </main>
    </div>
  );
}
