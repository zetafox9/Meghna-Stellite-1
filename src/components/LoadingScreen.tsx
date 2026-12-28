import { TEAM_INFO } from '../lib/orbital';

interface LoadingScreenProps {
  visible: boolean;
  progress: number;
  ready: boolean;
  onEnter: () => void;
}

const LOADER_METEORS = [
  { top: '12%', left: '78%', len: 150, dur: '2.8s', delay: '0s', angle: '148deg', color: '#ffd996' },
  { top: '22%', left: '96%', len: 185, dur: '3.4s', delay: '0.9s', angle: '152deg', color: '#9ef0df' },
  { top: '8%', left: '54%', len: 130, dur: '2.6s', delay: '1.7s', angle: '145deg', color: '#fff2d8' },
  { top: '42%', left: '98%', len: 165, dur: '3.1s', delay: '2.1s', angle: '155deg', color: '#ffb580' },
  { top: '64%', left: '86%', len: 140, dur: '2.9s', delay: '0.45s', angle: '150deg', color: '#b7ddff' },
  { top: '28%', left: '42%', len: 115, dur: '2.5s', delay: '1.35s', angle: '149deg', color: '#ffe5a8' },
];

const LOADER_STARS = Array.from({ length: 46 }, (_, i) => {
  const s1 = Math.sin(i * 19.7 + 1.3) * 43758.5453;
  const s2 = Math.sin(i * 41.3 + 2.9) * 43758.5453;
  const s3 = Math.sin(i * 73.1 + 4.1) * 43758.5453;
  return {
    left: `${(s1 - Math.floor(s1)) * 100}%`,
    top: `${(s2 - Math.floor(s2)) * 100}%`,
    size: 1.4 + (s3 - Math.floor(s3)) * 2.2,
    delay: `${(s3 - Math.floor(s3)) * 3.2}s`,
    dur: `${2.2 + (s1 - Math.floor(s1)) * 2.8}s`,
  };
});

export function LoadingScreen({ visible, progress, ready, onEnter }: LoadingScreenProps) {
  return (
    <div
      data-testid="loading-screen"
      aria-hidden={!visible}
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden px-6 transition-opacity duration-500 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        background:
          'radial-gradient(circle at 22% 18%, rgba(232,177,90,0.22) 0%, transparent 42%), radial-gradient(circle at 80% 78%, rgba(88,150,224,0.18) 0%, transparent 45%), radial-gradient(circle at 52% 48%, #22150f 0%, #0f0906 64%, #070403 100%)',
      }}
    >
      {/* Slowly drifting solar-system atmosphere glows */}
      <div
        aria-hidden="true"
        className="loader-nebula pointer-events-none absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full opacity-40"
        style={{
          background: 'radial-gradient(circle, rgba(242,165,90,0.45) 0%, rgba(242,128,92,0.08) 55%, transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="loader-nebula-slow pointer-events-none absolute -bottom-28 -right-20 h-[460px] w-[460px] rounded-full opacity-35"
        style={{
          background: 'radial-gradient(circle, rgba(105,175,245,0.42) 0%, rgba(127,209,189,0.09) 55%, transparent 72%)',
        }}
      />

      {/* Twinkling starfield */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {LOADER_STARS.map((st, idx) => (
          <span
            key={idx}
            className="loader-star absolute rounded-full bg-[#f7efe2]"
            style={{
              left: st.left,
              top: st.top,
              width: `${st.size}px`,
              height: `${st.size}px`,
              animationDelay: st.delay,
              animationDuration: st.dur,
            }}
          />
        ))}
      </div>

      {/* Animated meteors streaking across the loading sky */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {LOADER_METEORS.map((m, idx) => (
          <span
            key={idx}
            className="loader-meteor absolute block h-[2px] rounded-full"
            style={
              {
                top: m.top,
                left: m.left,
                width: `${m.len}px`,
                transformOrigin: 'left center',
                background: `linear-gradient(90deg, #ffffff 0%, ${m.color} 28%, rgba(255,255,255,0) 100%)`,
                animationDuration: m.dur,
                animationDelay: m.delay,
                '--m-angle': m.angle,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Rotating concentric orbital rings framing the central card */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="loader-orbit-ring relative h-[560px] w-[560px] sm:h-[640px] sm:w-[640px] rounded-full border border-[rgba(232,177,90,0.16)]">
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[var(--sat)] shadow-[0_0_16px_rgba(127,209,189,0.9)]" />
        </div>
        <div className="loader-orbit-ring-reverse absolute h-[430px] w-[430px] sm:h-[500px] sm:w-[500px] rounded-full border border-dashed border-[rgba(242,128,92,0.18)]">
          <span className="absolute top-1/2 -right-1 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[var(--deb)] shadow-[0_0_12px_rgba(242,128,92,0.85)]" />
        </div>
      </div>

      {/* Moved intro card (strictly NO "OrbitGuard 3D" label) */}
      <div className="loader-card relative z-10 w-full max-w-[520px] rounded-2xl border border-[var(--line)] bg-[rgba(24,14,9,0.9)] p-7 sm:p-9">
        <h1 className="text-[clamp(2.2rem,5vw,3.4rem)] font-bold leading-[1.03] tracking-[-0.025em] text-[var(--ink)] [text-wrap:balance]">
          Move, wait, or stay?
        </h1>
        <p className="mt-3 text-sm sm:text-base leading-relaxed text-[var(--dim)]">
          A dead rocket fragment is predicted to pass 420 m from Meghna-Sat 1 in 26 hours. Scrub through the night and inspect the realistic 3D Earth or rotate freely around the satellite.
        </p>

        <div className="mt-5 pt-4 border-t border-[var(--line-soft)] text-xs sm:text-sm leading-relaxed text-[var(--dim)]">
          <p>
            <strong className="font-semibold text-[var(--ink)]">{TEAM_INFO.teamName}</strong>
            <span aria-hidden="true"> · </span>
            <span>Authors: {TEAM_INFO.authors.join(', ')}</span>
          </p>
          <p className="mt-0.5">Co-Authors: {TEAM_INFO.coAuthors.join(', ')}</p>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between text-xs text-[var(--dim)] mb-2">
            <span>{ready ? 'Scene ready' : 'Loading solar system, Earth, and meteors…'}</span>
            <span className="font-mono-num">{Math.round(progress)}%</span>
          </div>
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--well)] border border-[var(--line-soft)]">
            <div
              className="loader-progress-bar h-full rounded-full transition-all duration-300 ease-out"
              style={{ width: `${Math.min(100, Math.max(6, progress))}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onEnter}
            className="whitespace-nowrap shrink-0 rounded-full border border-[var(--sun)] bg-[var(--sun)] px-5 py-2 text-sm font-semibold text-[var(--well)] transition-opacity hover:opacity-90 cursor-pointer"
          >
            Enter view
          </button>
        </div>
      </div>
    </div>
  );
}
