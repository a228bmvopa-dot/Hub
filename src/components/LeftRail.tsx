import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ChevronRight,
  Compass,
  Copy,
  FolderOpen,
  Link2,
  Palette,
  Play,
  Plus,
  Settings,
  Square,
  Trash2,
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
  visibleCount?: number;
  onChangeVisibleCount?: (count: number) => void;
  onChangeView: (view: MainView) => void;
  onSelectServer: (serverId: string) => void;
  onStartServer?: (serverId: string) => void;
  onStopServer?: (serverId: string) => void;
  onOpenFolder?: (serverId: string) => void;
  onOpenIconEditor?: (serverId: string) => void;
  onResetIcon?: (serverId: string) => void;
  onDuplicateServer?: (serverId: string) => void;
  onCreateShortcut?: (serverId: string) => void;
  onOpenServerSettings?: (serverId: string) => void;
  onDeleteServer?: (serverId: string) => void;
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
  visibleCount,
  onChangeVisibleCount,
  onChangeView,
  onSelectServer,
  onStartServer,
  onStopServer,
  onOpenFolder,
  onOpenIconEditor,
  onResetIcon,
  onDuplicateServer,
  onCreateShortcut,
  onOpenServerSettings,
  onDeleteServer,
  onOpenCreateModal,
  onOpenSettings,
}: LeftRailProps) {
  const [ctxMenu, setCtxMenu] = useState<{ serverId: string; x: number; y: number } | null>(null);
  const [iconSubOpen, setIconSubOpen] = useState(false);
  const [dragLimitError, setDragLimitError] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const effectiveLimit = Math.max(
    1,
    Math.min(maxServersVisible, visibleCount ?? servers.length),
  );
  const visibleServers = servers.slice(0, Math.min(servers.length, effectiveLimit));

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setCtxMenu(null);
        setIconSubOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCtxMenu(null);
        setIconSubOpen(false);
      }
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleResizeStart = (e: React.MouseEvent) => {
    if (!onChangeVisibleCount || servers.length === 0) return;
    e.preventDefault();
    const startY = e.clientY;
    const startCount = visibleCount ?? servers.length;
    const rowHeight = 48;

    const onMove = (ev: MouseEvent) => {
      const deltaRows = Math.round((ev.clientY - startY) / rowHeight);
      const target = startCount + deltaRows;
      if (target > servers.length || target < 1) {
        setDragLimitError(true);
      } else {
        setDragLimitError(false);
      }
      const clamped = Math.max(1, Math.min(servers.length, target));
      onChangeVisibleCount(clamped);
    };
    const onUp = () => {
      setDragLimitError(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const ctxServer = ctxMenu ? servers.find((s) => s.id === ctxMenu.serverId) ?? null : null;
  const ctxRunning = ctxServer
    ? ctxServer.status === 'running' || ctxServer.status === 'restarting'
    : false;

  return (
    <aside
      aria-label="Боковая панель навигации"
      className="hidden md:flex w-14 bg-[#1a1c21] border-r border-[#2a2d35] flex-col items-center py-2.5 justify-between shrink-0 select-none z-20"
    >
      <div className="flex flex-col items-center gap-1.5 w-full">
        {/* Top-left triangle opens Home / Library ("Главная") */}
        <button
          type="button"
          onClick={() => onChangeView('home')}
          aria-label="Главная"
          title="Главная (Недавние и Библиотека)"
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            mainView === 'home'
              ? 'bg-[#1d3b29] text-white'
              : 'text-slate-400 hover:text-white hover:bg-[#242730]'
          }`}
          style={mainView === 'home' ? { color: accentColor } : undefined}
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

        <div className="w-7 h-px bg-[#2d3139] my-1" />

        {/* Server icons list with right-click context menu */}
        <div className="flex flex-col items-center gap-2 max-h-[calc(100vh-320px)] overflow-y-auto py-0.5 px-1">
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
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setIconSubOpen(false);
                    setCtxMenu({
                      serverId: srv.id,
                      x: Math.min(window.innerWidth - 240, e.clientX + 4),
                      y: Math.min(window.innerHeight - 320, e.clientY + 4),
                    });
                  }}
                  aria-label={`Сервер ${srv.name}`}
                  title={`${srv.name} (${srv.core} ${srv.mcVersion}) — ПКМ для действий`}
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

        {/* Two subtle resize grip bars under server icons */}
        {servers.length > 0 && (
          <div
            role="separator"
            aria-orientation="horizontal"
            title="Потяните для изменения числа отображаемых серверов"
            onMouseDown={handleResizeStart}
            className="w-8 py-1.5 flex flex-col items-center gap-0.5 cursor-ns-resize group"
          >
            <span
              className={`w-6 h-0.5 rounded-full transition-colors ${
                dragLimitError
                  ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]'
                  : 'bg-[#3c4250] group-hover:bg-slate-300'
              }`}
            />
            <span
              className={`w-6 h-0.5 rounded-full transition-colors ${
                dragLimitError
                  ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]'
                  : 'bg-[#3c4250] group-hover:bg-slate-300'
              }`}
            />
          </div>
        )}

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
            className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-br from-amber-500 to-rose-600 text-white flex items-center justify-center font-bold border border-white/15 cursor-pointer hover:ring-2 hover:ring-white/30 transition-all"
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

      {/* Right-click context menu on server icons */}
      {ctxMenu && ctxServer && (
        <div
          ref={menuRef}
          role="menu"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          className="fixed w-56 bg-[#20232a] border border-[#353a46] rounded-xl shadow-2xl py-1.5 z-50"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              if (ctxRunning) onStopServer?.(ctxServer.id);
              else onStartServer?.(ctxServer.id);
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
          >
            {ctxRunning ? (
              <>
                <Square className="w-4 h-4 text-rose-400 fill-current" />
                <span>Остановить</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 text-[#1bd96a] fill-current" />
                <span>Играть</span>
              </>
            )}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onOpenFolder?.(ctxServer.id);
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 text-slate-400" />
            <span>Открыть папку</span>
          </button>

          <div
            className="relative"
            onMouseEnter={() => setIconSubOpen(true)}
            onMouseLeave={() => setIconSubOpen(false)}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => setIconSubOpen((v) => !v)}
              className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Palette className="w-4 h-4 text-slate-400" />
                <span>Изменить иконку</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
            {iconSubOpen && (
              <div className="absolute left-full top-0 ml-1 w-48 bg-[#20232a] border border-[#353a46] rounded-xl shadow-2xl py-1.5 z-50">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onOpenIconEditor?.(ctxServer.id);
                    setCtxMenu(null);
                    setIconSubOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] cursor-pointer"
                >
                  Изменить иконку
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onResetIcon?.(ctxServer.id);
                    setCtxMenu(null);
                    setIconSubOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-rose-300 hover:bg-[#2b303a] cursor-pointer"
                >
                  Удалить иконку
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDuplicateServer?.(ctxServer.id);
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
          >
            <Copy className="w-4 h-4 text-slate-400" />
            <span>Создать копию</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCreateShortcut?.(ctxServer.id);
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
          >
            <Link2 className="w-4 h-4 text-slate-400" />
            <span>Создать ярлык</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onOpenServerSettings?.(ctxServer.id);
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-400" />
            <span>Настройки</span>
          </button>

          <div className="my-1 border-t border-[#2f343f]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteServer?.(ctxServer.id);
              setCtxMenu(null);
            }}
            className="w-full px-3.5 py-2 text-left text-rose-400 hover:bg-rose-500/15 flex items-center gap-2.5 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Удалить</span>
          </button>
        </div>
      )}
    </aside>
  );
}
