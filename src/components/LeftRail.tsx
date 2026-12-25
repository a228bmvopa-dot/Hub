import {
  Activity,
  Compass,
  Play,
  Plus,
  Settings,
  User,
} from 'lucide-react';
import type { HubSettingsTab, MainView, ServerInstance } from '../types/server';
import { ServerIcon } from './ServerIcon';

interface LeftRailProps {
  mainView: MainView;
  servers: ServerInstance[];
  activeServerId: string;
  accentColor: string;
  hostUsername: string;
  hostAvatarUrl?: string;
  settingsOpen?: boolean;
  showAllMonitoringButton?: boolean;
  showProfileButton?: boolean;
  maxServersVisible?: number;
  onChangeView: (view: MainView) => void;
  onSelectServer: (serverId: string) => void;
  onOpenCreateModal: () => void;
  onOpenSettings: (tab?: HubSettingsTab) => void;
}

export function LeftRail({
  mainView,
  servers,
  activeServerId,
  accentColor,
  hostUsername,
  hostAvatarUrl,
  settingsOpen = false,
  showAllMonitoringButton = true,
  showProfileButton = true,
  maxServersVisible = 20,
  onChangeView,
  onSelectServer,
  onOpenCreateModal,
  onOpenSettings,
}: LeftRailProps) {
  const visibleServers = servers.slice(0, Math.max(0, maxServersVisible));
  return (
    <aside
      aria-label="Боковая панель навигации"
      className="hidden md:flex w-14 bg-[#1a1c21] border-r border-[#2a2d35] flex-col items-center py-2.5 justify-between shrink-0 select-none z-20"
    >
      <div className="flex flex-col items-center gap-1.5 w-full">
        <button
          type="button"
          onClick={() => onChangeView('server')}
          aria-label="Мои серверы"
          title="Мои серверы"
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            mainView === 'server'
              ? 'bg-[#1d3b29] text-white'
              : 'text-slate-400 hover:text-white hover:bg-[#242730]'
          }`}
          style={mainView === 'server' ? { color: accentColor } : undefined}
        >
          <Play className="w-4.5 h-4.5" />
        </button>

        <button
          type="button"
          onClick={() => onChangeView('discover')}
          aria-label="Каталог модов и ядер"
          title="Поиск серверов и модов"
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            mainView === 'discover' || mainView === 'project' || mainView === 'author'
              ? 'bg-[#1d3b29] text-white'
              : 'text-slate-400 hover:text-white hover:bg-[#242730]'
          }`}
          style={
            mainView === 'discover' || mainView === 'project' || mainView === 'author'
              ? { color: accentColor }
              : undefined
          }
        >
          <Compass className="w-4.5 h-4.5" />
        </button>

        {showAllMonitoringButton && (
          <button
            type="button"
            onClick={() => onChangeView('monitoring_all')}
            aria-label="Общий мониторинг"
            title="Общий мониторинг CPU / GPU / RAM"
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              mainView === 'monitoring_all'
                ? 'bg-[#1d3b29] text-white'
                : 'text-slate-400 hover:text-white hover:bg-[#242730]'
            }`}
            style={mainView === 'monitoring_all' ? { color: accentColor } : undefined}
          >
            <Activity className="w-4.5 h-4.5" />
          </button>
        )}

        <div className="w-7 h-px bg-[#2d3139] my-1.5" />

        {/* Server icons list */}
        <div className="flex flex-col items-center gap-2 max-h-[calc(100vh-310px)] overflow-y-auto py-0.5 px-1">
          {visibleServers.map((srv) => {
            const isSelected = mainView === 'server' && srv.id === activeServerId;
            const isRunning = srv.status === 'running' || srv.status === 'restarting';
            return (
              <div key={srv.id} className="relative group">
                {isSelected && (
                  <span
                    className="absolute -left-2 top-1.5 bottom-1.5 w-1 rounded-r-full"
                    style={{ backgroundColor: accentColor }}
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSelectServer(srv.id)}
                  aria-label={`Сервер ${srv.name}`}
                  title={`${srv.name} (${srv.core} ${srv.mcVersion})`}
                  className={`p-0.5 rounded-xl transition-transform cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-white/70 scale-[1.03]'
                      : 'opacity-85 hover:opacity-100 hover:scale-[1.03]'
                  }`}
                >
                  <ServerIcon
                    iconId={srv.iconId}
                    customIconUrl={srv.customIconUrl}
                    name={srv.name}
                    size="sm"
                  />
                </button>
                {isRunning && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#1a1c21]"
                    style={{ backgroundColor: accentColor }}
                    title="Сервер запущен"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Divider line between created servers and + button (as shown in screenshot) */}
        <div className="w-7 h-px bg-[#2d3139] my-1" />

        {/* Create new server button (matches Modrinth clean + icon) */}
        <button
          type="button"
          onClick={onOpenCreateModal}
          aria-label="Создать сервер"
          title="Создать локальный сервер"
          className="w-10 h-10 rounded-full text-slate-300 hover:text-white hover:bg-[#242730] flex items-center justify-center transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom settings & host profile */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenSettings('appearance')}
          aria-label="Настройки хаба"
          title="Настройки"
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
            settingsOpen || mainView === 'settings'
              ? 'bg-[#2a2e37] text-white'
              : 'text-slate-400 hover:text-white hover:bg-[#242730]'
          }`}
          style={settingsOpen || mainView === 'settings' ? { color: accentColor } : undefined}
        >
          <Settings className="w-4.5 h-4.5" />
        </button>

        {showProfileButton && (
          <button
            type="button"
            onClick={() => onOpenSettings('profile')}
            aria-label={`Профиль ${hostUsername}`}
            title={`Профиль: ${hostUsername}`}
            className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-br from-amber-500 to-rose-600 text-white flex items-center justify-center text-xs font-bold border border-white/15 cursor-pointer hover:ring-2 hover:ring-white/30 transition-all"
          >
            {hostAvatarUrl ? (
              <img
                src={hostAvatarUrl}
                alt={hostUsername}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
    </aside>
  );
}
