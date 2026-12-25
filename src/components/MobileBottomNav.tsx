import React from 'react';
import { Activity, Compass, Layers, Server } from 'lucide-react';
import type { MainView } from '../types/server';

interface MobileBottomNavProps {
  mainView: MainView;
  sheetsOpen: boolean;
  accentColor: string;
  runningCount: number;
  onSelectActiveServer: () => void;
  onOpenMonitoring: () => void;
  onOpenDiscover: () => void;
  onOpenServersSheet: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  mainView,
  sheetsOpen,
  accentColor,
  runningCount,
  onSelectActiveServer,
  onOpenMonitoring,
  onOpenDiscover,
  onOpenServersSheet,
}) => {
  const isServerActive = !sheetsOpen && mainView === 'server';
  const isMonitoringActive = !sheetsOpen && mainView === 'monitoring_all';
  const isCatalogActive =
    !sheetsOpen &&
    (mainView === 'discover' || mainView === 'project' || mainView === 'author');

  return (
    <nav
      aria-label="Мобильная навигация"
      className="md:hidden shrink-0 border-t border-[#262932] bg-[#16181c]/95 backdrop-blur-md px-2 pt-1 pb-[max(6px,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-4 gap-1">
        <button
          type="button"
          onClick={onSelectActiveServer}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition cursor-pointer ${
            isServerActive
              ? 'bg-[#252932] text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          style={isServerActive ? { color: accentColor } : undefined}
        >
          <Server className="w-5 h-5" />
          <span>Сервер</span>
        </button>

        <button
          type="button"
          onClick={onOpenMonitoring}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition cursor-pointer ${
            isMonitoringActive
              ? 'bg-[#252932] text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          style={isMonitoringActive ? { color: accentColor } : undefined}
        >
          <Activity className="w-5 h-5" />
          <span>Монитор</span>
        </button>

        <button
          type="button"
          onClick={onOpenDiscover}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition cursor-pointer ${
            isCatalogActive
              ? 'bg-[#252932] text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          style={isCatalogActive ? { color: accentColor } : undefined}
        >
          <Compass className="w-5 h-5" />
          <span>Каталог</span>
        </button>

        <button
          type="button"
          onClick={onOpenServersSheet}
          className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition cursor-pointer ${
            sheetsOpen
              ? 'bg-[#252932] text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          style={sheetsOpen ? { color: accentColor } : undefined}
        >
          <div className="relative">
            <Layers className="w-5 h-5" />
            {runningCount > 0 && (
              <span
                className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-[#111417] flex items-center justify-center"
                style={{ backgroundColor: accentColor }}
              >
                {runningCount}
              </span>
            )}
          </div>
          <span>Серверы</span>
        </button>
      </div>
    </nav>
  );
};
