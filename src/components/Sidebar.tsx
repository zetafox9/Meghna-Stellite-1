import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Compass,
  Flame,
  Home,
  LayoutDashboard,
  Menu,
  Radar,
  Satellite,
  X,
} from 'lucide-react';
import { NavTarget, routeToHash } from '../lib/orbital';

interface SidebarProps {
  activeNav: NavTarget;
  onNavigate: (target: NavTarget) => void;
  alertCount: number;
  desktopOpen: boolean;
  onDesktopOpenChange: (open: boolean) => void;
}

interface NavItem {
  id: NavTarget;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'homepage', label: 'Homepage', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'satellites', label: 'Satellites', icon: Satellite },
  { id: 'tracking', label: 'Live Tracking', icon: Radar },
  { id: 'debris-sim', label: 'Debris Simulation', icon: Flame },
  { id: 'analytics', label: 'Data & Analytics', icon: BarChart3 },
  { id: 'missions', label: 'Missions', icon: Compass },
  { id: 'alerts', label: 'Alerts', icon: AlertTriangle },
];

export function Sidebar({
  activeNav,
  onNavigate,
  alertCount,
  desktopOpen,
  onDesktopOpenChange,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: NavTarget) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const renderNavContent = (onClose: () => void) => (
    <div className="explore-sidebar-surface flex h-full flex-col text-[#f4e7d3] border-r border-[#0A4FB0]">
      <div className="flex items-center justify-between px-4 pt-5 pb-4 border-b border-[#0A4FB0]/70">
        <p className="truncate text-sm font-semibold tracking-tight text-[#f4e7d3]">
          Explore
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Explore menu"
          data-testid="sidebar-close-btn"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#0A4FB0] bg-[#010A1A] text-[#c7b097] transition-colors hover:border-[#1E90FF] hover:text-[#f4e7d3] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Explore navigation">
        <ul className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            const isAlerts = item.id === 'alerts';

            return (
              <li key={item.id}>
                <a
                  href={routeToHash(item.id)}
                  onClick={(e) => {
                    e.preventDefault();
                    handleSelect(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  data-testid={`nav-${item.id}`}
                  className={`group flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] font-medium transition-all ${
                    isActive
                      ? 'border-[#1E90FF] bg-[#1E90FF]/20 text-[#f4e7d3] shadow-[0_0_18px_rgba(30,144,255,0.42)]'
                      : 'border-transparent text-[#f4e7d3]/85 hover:border-[#0A4FB0] hover:bg-[#010A1A]/80 hover:text-[#f4e7d3]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#1E90FF]' : 'text-[#c7b097] group-hover:text-[#1E90FF]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {isAlerts && alertCount > 0 && (
                    <span
                      data-testid="alerts-badge"
                      aria-label={`${alertCount} active alert`}
                      className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white font-mono-num"
                    >
                      {alertCount}
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );

  return (
    <>
      {/* Mobile collapsed menu trigger */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open Explore menu"
        aria-expanded={mobileOpen}
        data-testid="mobile-menu-btn"
        className="explore-sidebar-surface fixed left-3.5 top-3.5 z-40 inline-flex h-10 items-center gap-2 rounded-xl border border-[#0A4FB0] px-3 text-xs font-medium text-[#f4e7d3] shadow-[0_0_14px_rgba(30,144,255,0.25)] lg:hidden cursor-pointer"
      >
        <Menu className="h-4 w-4 text-[#1E90FF]" />
        <span>Explore</span>
        {alertCount > 0 && (
          <span
            aria-label={`${alertCount} active alert`}
            className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 py-0.5 text-[10px] font-bold leading-none text-white font-mono-num"
          >
            {alertCount}
          </span>
        )}
      </button>

      {/* Desktop reopen trigger when Explore sidebar is closed */}
      {!desktopOpen && (
        <button
          type="button"
          onClick={() => onDesktopOpenChange(true)}
          aria-label="Open Explore menu"
          aria-expanded={false}
          data-testid="desktop-menu-btn"
          className="explore-sidebar-surface fixed left-3.5 top-3.5 z-40 hidden h-10 items-center gap-2 rounded-xl border border-[#0A4FB0] px-3 text-xs font-medium text-[#f4e7d3] shadow-[0_0_14px_rgba(30,144,255,0.25)] transition-colors hover:border-[#1E90FF] lg:inline-flex cursor-pointer"
        >
          <Menu className="h-4 w-4 text-[#1E90FF]" />
          <span>Explore</span>
          {alertCount > 0 && (
            <span
              aria-label={`${alertCount} active alert`}
              className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 py-0.5 text-[10px] font-bold leading-none text-white font-mono-num"
            >
              {alertCount}
            </span>
          )}
        </button>
      )}

      {/* Desktop fixed navy sidebar */}
      {desktopOpen && (
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-[220px] lg:block" data-ui-panel>
          {renderNavContent(() => onDesktopOpenChange(false))}
        </aside>
      )}

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-[240px] max-w-[82vw] shadow-2xl" data-ui-panel>
            {renderNavContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}
    </>
  );
}
