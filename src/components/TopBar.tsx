import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Download,
  Home,
  MonitorDown,
  RotateCw,
  Smartphone,
  Square,
  Trash2,
} from 'lucide-react';
import type { CatalogTab, DownloadTask, MainView, ServerInstance } from '../types/server';
import { TAB_SEARCH_LABEL } from '../utils/catalogApi';
import { formatActiveServerSummary, formatRelativeTime } from '../utils/serverLogic';
import { SaturnLogo } from './SaturnLogo';
import { ServerIcon } from './ServerIcon';

interface TopBarProps {
  mainView: MainView;
  activeServer: ServerInstance | null;
  servers: ServerInstance[];
  downloads: DownloadTask[];
  canGoBack: boolean;
  canGoForward: boolean;
  accentColor: string;
  discoverTab?: CatalogTab;
  projectCrumb?: {
    name: string;
    iconUrl?: string;
    iconEmoji?: string;
    iconBg?: string;
  } | null;
  authorCrumb?: {
    name: string;
    avatarUrl?: string;
  } | null;
  onBack: () => void;
  onForward: () => void;
  onBackToDiscover?: () => void;
  onSelectServer: (serverId: string) => void;
  onRestartServer: (serverId: string) => void;
  onStopServer: (serverId: string) => void;
  onRemoveDownload: (taskId: string) => void;
  onClearDownloads: () => void;
  onOpenMobileConnect: () => void;
  onOpenDownloadApp?: () => void;
  showDownloadButton?: boolean;
  connectedClients?: number;
}

const KIND_LABELS: Record<DownloadTask['kind'], string> = {
  new_server: 'Новый сервер',
  ready_server: 'Готовый сервер',
  mod: 'Мод',
  core_update: 'Обновление ядра',
};

export function TopBar({
  mainView,
  activeServer,
  servers,
  downloads,
  canGoBack,
  canGoForward,
  accentColor,
  discoverTab = 'serverpacks',
  projectCrumb,
  authorCrumb,
  onBack,
  onForward,
  onBackToDiscover,
  onSelectServer,
  onRestartServer,
  onStopServer,
  onRemoveDownload,
  onClearDownloads,
  onOpenMobileConnect,
  onOpenDownloadApp,
  showDownloadButton = false,
  connectedClients = 1,
}: TopBarProps) {
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [completedExpanded, setCompletedExpanded] = useState(true);
  const [activePopoverOpen, setActivePopoverOpen] = useState(false);

  const downloadsRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (downloadsRef.current && !downloadsRef.current.contains(e.target as Node)) {
        setDownloadsOpen(false);
      }
      if (activeRef.current && !activeRef.current.contains(e.target as Node)) {
        setActivePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeDownloads = downloads.filter((d) => d.status === 'downloading');
  const completedDownloads = downloads.filter((d) => d.status !== 'downloading');
  const currentDownload = activeDownloads[0];

  const activeSummary = formatActiveServerSummary(servers);
  const discoverTitle = TAB_SEARCH_LABEL[discoverTab] ?? 'Поиск серверов';

  const breadcrumbTitle =
    mainView === 'home'
      ? 'Главная'
      : mainView === 'discover'
        ? discoverTitle
        : mainView === 'monitoring_all'
          ? 'Мониторинг всех серверов'
          : mainView === 'settings'
            ? 'Настройки и кастомизация'
            : activeServer?.name ?? 'Выберите сервер';

  return (
    <header className="h-12 px-2.5 sm:px-3 bg-[#1a1c21] border-b border-[#2a2d35] flex items-center justify-between gap-2 sm:gap-4 select-none shrink-0 z-30">
      {/* Left zone: Brand + Back/Forward arrows + Active server icon & name */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <div className="flex items-center gap-2 pr-0.5 sm:pr-1 shrink-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[#0e1522] border border-[#38bdf8]/30 shadow-sm"
            style={{ borderColor: `color-mix(in srgb, ${accentColor} 38%, transparent)` }}
          >
            <SaturnLogo size={26} color={accentColor} />
          </div>
          <span className="hidden sm:inline text-[15px] font-bold tracking-tight text-white whitespace-nowrap">
            SaturnHub
          </span>
        </div>

        {/* Photo 6: Left / Right navigation arrows */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Назад"
            title="Назад"
            className={`w-7 h-7 rounded-full border border-[#323640] flex items-center justify-center transition-colors ${
              canGoBack
                ? 'bg-[#24272f] text-slate-200 hover:bg-[#2f333d] hover:text-white cursor-pointer'
                : 'bg-[#1d1f25] text-slate-600 cursor-not-allowed'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Вперёд"
            title="Вперёд"
            className={`w-7 h-7 rounded-full border border-[#323640] flex items-center justify-center transition-colors ${
              canGoForward
                ? 'bg-[#24272f] text-slate-200 hover:bg-[#2f333d] hover:text-white cursor-pointer'
                : 'bg-[#1d1f25] text-slate-600 cursor-not-allowed'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Photos 5, 6, 7: Interactive breadcrumb trail */}
        <div className="flex items-center gap-1.5 pl-1 min-w-0">
          {mainView === 'server' && activeServer ? (
            <>
              <ServerIcon
                iconId={activeServer.iconId}
                customIconUrl={activeServer.customIconUrl}
                name={activeServer.name}
                size="xs"
              />
              <span className="text-sm font-semibold text-white truncate max-w-[260px]">
                {activeServer.name}
              </span>
            </>
          ) : (mainView === 'project' && projectCrumb) ||
            (mainView === 'author' && authorCrumb) ? (
            <div className="flex items-center gap-1.5 min-w-0">
              {/* Photo 7: Hover highlights & underlines, clicking returns to Discover where you were */}
              <button
                type="button"
                onClick={onBackToDiscover}
                title={`Вернуться в ${discoverTitle}`}
                className="group/crumb px-2 py-1 rounded-lg hover:bg-[#272b34] text-sm font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Compass className="w-4 h-4 text-slate-400 group-hover/crumb:text-white" />
                <span className="group-hover/crumb:underline">{discoverTitle}</span>
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              {mainView === 'project' && projectCrumb ? (
                <div className="flex items-center gap-2 min-w-0">
                  {projectCrumb.iconUrl ? (
                    <img
                      src={projectCrumb.iconUrl}
                      alt={projectCrumb.name}
                      className="w-5 h-5 rounded-md object-cover shrink-0 border border-white/10"
                    />
                  ) : (
                    <span
                      style={{ backgroundColor: projectCrumb.iconBg || '#262932' }}
                      className="w-5 h-5 rounded-md flex items-center justify-center text-[11px] shrink-0 border border-white/10"
                    >
                      {projectCrumb.iconEmoji || '🧩'}
                    </span>
                  )}
                  <span className="text-sm font-semibold text-white truncate max-w-[260px]">
                    {projectCrumb.name}
                  </span>
                </div>
              ) : authorCrumb ? (
                <div className="flex items-center gap-2 min-w-0">
                  {authorCrumb.avatarUrl && (
                    <img
                      src={authorCrumb.avatarUrl}
                      alt={authorCrumb.name}
                      className="w-5 h-5 rounded-full object-cover shrink-0 border border-white/10"
                    />
                  )}
                  <span className="text-sm font-semibold text-white truncate max-w-[260px]">
                    {authorCrumb.name}
                  </span>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              {mainView === 'home' && (
                <Home className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              {mainView === 'discover' && (
                <Compass className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              <span className="text-sm font-semibold text-slate-200 truncate max-w-[360px]">
                {breadcrumbTitle}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Right zone: Web-only Download + Mobile Connect + Downloads + Active server pill */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {showDownloadButton && onOpenDownloadApp && (
          <button
            type="button"
            onClick={onOpenDownloadApp}
            aria-label="Скачать приложение"
            title="Скачать SaturnHub (EXE / APK)"
            className="h-8 px-2.5 sm:px-3 rounded-full text-[#111417] text-xs font-bold flex items-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer shrink-0"
            style={{ backgroundColor: accentColor }}
          >
            <MonitorDown className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Скачать</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenMobileConnect}
          aria-label="Управление с телефона и QR-код"
          title="Открыть на телефоне (QR / синхронизация)"
          className="h-8 px-2.5 rounded-full border border-[#323640] bg-[#23262d] hover:bg-[#2b2f38] text-slate-200 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5" style={{ color: accentColor }} />
          <span className="hidden md:inline">С телефона</span>
          {connectedClients > 1 && (
            <span
              className="px-1.5 py-0.2 rounded-full text-[10px] font-bold text-[#111417]"
              style={{ backgroundColor: accentColor }}
            >
              {connectedClients}
            </span>
          )}
        </button>

        {/* Downloads button + popover */}
        <div className="relative" ref={downloadsRef}>
          <button
            type="button"
            onClick={() => setDownloadsOpen((v) => !v)}
            aria-label="Задачи и загрузки"
            aria-expanded={downloadsOpen}
            className={`h-8 rounded-full border transition-colors flex items-center gap-2 cursor-pointer ${
              currentDownload
                ? 'px-2.5 sm:px-3 bg-[#242830] border-[#383e4a] text-slate-100 hover:bg-[#2c313b]'
                : 'w-8 justify-center bg-[#23262d] border-[#323640] text-slate-300 hover:text-white hover:bg-[#2b2f38]'
            }`}
          >
            <div className="relative flex items-center justify-center">
              <Download
                className="w-4 h-4"
                style={currentDownload ? { color: accentColor } : undefined}
              />
            </div>
            {currentDownload && (
              <span className="hidden sm:inline text-xs font-medium text-slate-200 whitespace-nowrap tabular-nums max-w-[210px] truncate">
                {currentDownload.title} · {Math.round(currentDownload.progress)}%
              </span>
            )}
          </button>

          {/* Tasks / Downloads history popover */}
          {downloadsOpen && (
            <div
              role="dialog"
              aria-label="Задачи"
              className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-auto sm:mt-2 w-auto sm:w-[340px] max-w-[calc(100vw-24px)] bg-[#22252b] border border-[#343944] rounded-xl shadow-2xl overflow-hidden z-50"
            >
              <div className="px-4 py-3 border-b border-[#2f343e] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Задачи</h2>
                {activeDownloads.length > 0 && (
                  <span className="text-xs text-slate-400 tabular-nums">
                    Активно: {activeDownloads.length}
                  </span>
                )}
              </div>

              <div className="max-h-[380px] overflow-y-auto divide-y divide-[#2b2f38]">
                {activeDownloads.length > 0 && (
                  <div className="p-3 space-y-2.5 bg-[#1e2127]">
                    <div className="text-xs font-medium text-slate-400">
                      Скачивается сейчас
                    </div>
                    {activeDownloads.map((task) => (
                      <div key={task.id} className="flex items-center gap-3">
                        <ServerIcon iconId={task.iconId} name={task.title} size="sm" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white truncate">
                              {task.title}
                            </span>
                            <span className="text-xs font-mono text-slate-300 tabular-nums">
                              {Math.round(task.progress)}%
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 truncate mb-1">
                            {task.subtitle}
                          </div>
                          <div className="h-1.5 w-full bg-[#30343e] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-150"
                              style={{
                                width: `${task.progress}%`,
                                backgroundColor: accentColor,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="p-3">
                  <div className="flex items-center justify-between mb-2">
                    <button
                      type="button"
                      onClick={() => setCompletedExpanded((v) => !v)}
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                    >
                      {completedExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5" />
                      )}
                      <span>Выполненные ({completedDownloads.length})</span>
                    </button>

                    {completedDownloads.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearDownloads}
                        className="text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                      >
                        Очистить
                      </button>
                    )}
                  </div>

                  {completedExpanded && (
                    <div className="space-y-1.5">
                      {completedDownloads.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">
                          История загрузок пуста
                        </p>
                      ) : (
                        completedDownloads.map((task) => (
                          <div
                            key={task.id}
                            className="group flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[#2a2e36] transition-colors"
                          >
                            <ServerIcon
                              iconId={task.iconId}
                              name={task.title}
                              size="sm"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (task.serverId) {
                                  onSelectServer(task.serverId);
                                  setDownloadsOpen(false);
                                }
                              }}
                              className="flex-1 min-w-0 text-left cursor-pointer"
                            >
                              <div className="text-sm font-semibold text-white truncate">
                                {task.title}
                              </div>
                              <div className="text-xs text-slate-400 truncate tabular-nums">
                                {formatRelativeTime(task.createdAt)} · {KIND_LABELS[task.kind]}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveDownload(task.id)}
                              aria-label={`Удалить задачу ${task.title}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-[#343944] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Photo 3: Active server pill */}
        <div className="relative" ref={activeRef}>
          <button
            type="button"
            onClick={() => {
              if (activeSummary.hasActive) {
                setActivePopoverOpen((v) => !v);
              }
            }}
            data-testid="active-servers-pill"
            aria-label={activeSummary.primaryLabel}
            className={`h-8 px-2.5 sm:px-3 rounded-full border text-xs font-medium flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors ${
              activeSummary.hasActive
                ? 'bg-[#222926] border-[#2e4637] text-slate-100 hover:bg-[#27312c] cursor-pointer'
                : 'bg-[#23262d] border-[#323640] text-slate-300 cursor-default'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor: activeSummary.hasActive ? accentColor : '#94a3b8',
              }}
              aria-hidden="true"
            />
            <span className="hidden sm:inline tabular-nums">{activeSummary.primaryLabel}</span>
            <span className="sm:hidden tabular-nums">
              {activeSummary.hasActive ? `${activeSummary.activeServers.length}` : '0'}
            </span>
            {activeSummary.hasActive && (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {activePopoverOpen && activeSummary.hasActive && (
            <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-auto sm:mt-2 w-auto sm:w-[320px] max-w-[calc(100vw-24px)] bg-[#22252b] border border-[#343944] rounded-xl shadow-2xl p-2 z-50">
              <div className="px-2 py-1.5 text-xs font-medium text-slate-400">
                Работающие серверы ({activeSummary.activeServers.length})
              </div>
              <div className="space-y-1">
                {activeSummary.activeServers.map((srv) => (
                  <div
                    key={srv.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#1b1e23] hover:bg-[#282c34] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectServer(srv.id);
                        setActivePopoverOpen(false);
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <ServerIcon
                        iconId={srv.iconId}
                        customIconUrl={srv.customIconUrl}
                        name={srv.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {srv.name}
                        </div>
                        <div className="text-xs text-slate-400 truncate tabular-nums">
                          {srv.core} {srv.mcVersion} · {srv.players.length}/{srv.maxPlayers} игр.
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRestartServer(srv.id)}
                        aria-label={`Перезапустить ${srv.name}`}
                        title="Быстрый перезапуск"
                        className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-[#343944] cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStopServer(srv.id)}
                        aria-label={`Остановить ${srv.name}`}
                        title="Остановить"
                        className="p-1.5 rounded-md text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
