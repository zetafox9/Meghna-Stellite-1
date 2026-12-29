import { TEAM_INFO } from '../lib/orbital';

interface LoadingScreenProps {
  visible: boolean;
  progress: number;
  ready: boolean;
  onEnter: () => void;
}

const HORIZON_BG_URL = `${import.meta.env.BASE_URL}assets/aistudio/image_86f726e6.png`;

const LOADER_METEORS = [
  { top: '10%', left: '78%', len: 150, dur: '2.8s', delay: '0s', angle: '148deg', color: '#ffd996' },
  { top: '20%', left: '96%', len: 185, dur: '3.4s', delay: '0.9s', angle: '152deg', color: '#a8e8ff' },
  { top: '7%', left: '54%', len: 130, dur: '2.6s', delay: '1.7s', angle: '145deg', color: '#fff2d8' },
  { top: '34%', left: '98%', len: 165, dur: '3.1s', delay: '2.1s', angle: '155deg', color: '#ffb580' },
  { top: '56%', left: '86%', len: 140, dur: '2.9s', delay: '0.45s', angle: '150deg', color: '#c8f1ff' },
  { top: '24%', left: '42%', len: 115, dur: '2.5s', delay: '1.35s', angle: '149deg', color: '#ffe5a8' },
];

const LOADER_STARS = Array.from({ length: 48 }, (_, i) => {
  const s1 = Math.sin(i * 19.7 + 1.3) * 43758.5453;
  const s2 = Math.sin(i * 41.3 + 2.9) * 43758.5453;
  const s3 = Math.sin(i * 73.1 + 4.1) * 43758.5453;
  return {
    left: `${(s1 - Math.floor(s1)) * 100}%`,
    // Concentrate most stars in the upper dark space & upper atmosphere band
    top: `${(s2 - Math.floor(s2)) * 58}%`,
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
        backgroundColor: '#02050c',
        backgroundImage: `linear-gradient(180deg, rgba(1,4,10,0.28) 0%, rgba(4,12,28,0.18) 48%, rgba(4,10,20,0.16) 78%, rgba(2,4,8,0.42) 100%), url("${HORIZON_BG_URL}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center bottom',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Slowly drifting atmospheric glows complementing the blue & amber horizon */}
      <div
        aria-hidden="true"
        className="loader-nebula pointer-events-none absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full opacity-35"
        style={{
          background: 'radial-gradient(circle, rgba(64,156,255,0.42) 0%, rgba(30,90,180,0.1) 55%, transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="loader-nebula-slow pointer-events-none absolute -bottom-24 -right-20 h-[460px] w-[460px] rounded-full opacity-30"
        style={{
          background: 'radial-gradient(circle, rgba(240,120,60,0.42) 0%, rgba(220,70,32,0.1) 55%, transparent 72%)',
        }}
      />

      {/* Twinkling starfield across upper space sky */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {LOADER_STARS.map((st, idx) => (
          <span
            key={idx}
            className="loader-star absolute rounded-full bg-[#eef6ff]"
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

      {/* Animated meteors streaking across the horizon sky */}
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
        <div className="loader-orbit-ring relative h-[560px] w-[560px] sm:h-[640px] sm:w-[640px] rounded-full border border-[rgba(154,216,255,0.22)]">
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[var(--sat)] shadow-[0_0_16px_rgba(124,230,210,0.9)]" />
        </div>
        <div className="loader-orbit-ring-reverse absolute h-[430px] w-[430px] sm:h-[500px] sm:w-[500px] rounded-full border border-dashed border-[rgba(242,124,84,0.28)]">
          <span className="absolute top-1/2 -right-1 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[var(--deb)] shadow-[0_0_12px_rgba(242,124,84,0.9)]" />
        </div>
      </div>

      {/* Moved intro card (strictly NO "OrbitGuard 3D" label) */}
      <div className="loader-card relative z-10 w-full max-w-[560px] rounded-2xl border border-[rgba(114,178,232,0.2)] bg-[rgba(7,15,29,0.86)] p-8 sm:p-11">
        <h1 className="text-[clamp(2.2rem,5vw,3.4rem)] font-bold leading-[1.08] tracking-[-0.025em] text-[#f3f7fb] [text-wrap:balance]">
          Move, wait, or stay?
        </h1>
        <p className="mt-5 text-sm sm:text-base leading-[1.72] text-[#b4c9dc]">
          A dead rocket fragment is predicted to pass 420 m from Meghna-Sat 1 in 26 hours. Scrub through the night and inspect the realistic 3D Earth or rotate freely around the satellite.
        </p>

        <div className="mt-7 pt-6 border-t border-[rgba(127,200,248,0.12)] text-xs sm:text-sm leading-[1.75] text-[#b4c9dc] space-y-1">
          <p>
            <strong className="font-semibold text-[#f3f7fb]">{TEAM_INFO.teamName}</strong>
            <span aria-hidden="true"> · </span>
            <span>Authors: {TEAM_INFO.authors.join(', ')}</span>
          </p>
          <p>Co-Authors: {TEAM_INFO.coAuthors.join(', ')}</p>
        </div>

        <div className="mt-7">
          <div className="flex items-center justify-between text-xs text-[#b4c9dc] mb-3">
            <span>{ready ? 'Scene ready' : 'Loading solar system, Earth, and meteors…'}</span>
            <span className="font-mono-num">{Math.round(progress)}%</span>
          </div>
          <div className="relative pt-4">
            <div
              data-testid="loader-bd-satellite"
              aria-hidden="true"
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 transition-all duration-300 ease-out"
              style={{ left: `${Math.min(100, Math.max(0, progress))}%` }}
            >
              <svg
                width="32"
                height="18"
                viewBox="0 0 32 18"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="block drop-shadow-[0_0_6px_rgba(30,144,255,0.65)]"
              >
                {/* Solar wing */}
                <rect x="0.5" y="6.5" width="7" height="5" rx="0.6" fill="#1E5AA8" stroke="#8CC8FF" strokeWidth="0.7" />
                <line x1="4" y1="6.5" x2="4" y2="11.5" stroke="#8CC8FF" strokeWidth="0.5" />
                {/* Connecting boom */}
                <line x1="7.5" y1="9" x2="9.5" y2="9" stroke="#d5e6f7" strokeWidth="1" />
                {/* Satellite body */}
                <rect x="9.5" y="5.5" width="6" height="7" rx="1" fill="#e5eef7" stroke="#6d8ba8" strokeWidth="0.7" />
                <circle cx="12.5" cy="9" r="1.2" fill="#1E90FF" />
                {/* Flag boom */}
                <line x1="15.5" y1="9" x2="18.2" y2="9" stroke="#d5e6f7" strokeWidth="0.9" />
                {/* Bangladesh flag (green field, red circle slightly left of centre) */}
                <rect x="18.2" y="4.5" width="13.2" height="8" rx="0.6" fill="#006A4E" stroke="#cfe8df" strokeWidth="0.4" />
                <circle cx="24" cy="8.5" r="2.5" fill="#F42A41" />
              </svg>
            </div>

            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#050c17] border border-[rgba(127,200,248,0.12)]">
              <div
                className="loader-progress-bar h-full rounded-full transition-all duration-300 ease-out"
                style={{ width: `${Math.min(100, Math.max(6, progress))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            type="button"
            onClick={onEnter}
            className="whitespace-nowrap shrink-0 rounded-full border border-[#f0b765] bg-[#f0b765] px-6 py-2.5 text-sm font-semibold text-[#050c17] transition-opacity hover:opacity-90 cursor-pointer"
          >
            Enter view
          </button>
        </div>
      </div>
    </div>
  );
}
