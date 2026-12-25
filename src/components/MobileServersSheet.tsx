import React from 'react';
import {
  Play,
  Plus,
  Settings,
  Smartphone,
  Square,
  User,
  X,
} from 'lucide-react';
import type { HubSettingsTab, ServerInstance } from '../types/server';
import { ServerIcon } from './ServerIcon';
import { PWAInstallButton } from './PWAInstallBanner';

interface MobileServersSheetProps {
  open: boolean;
  servers: ServerInstance[];
  activeServerId: string;
  accentColor: string;
  hostUsername: string;
  hostAvatarUrl?: string;
  onClose: () => void;
  onSelectServer: (id: string) => void;
  onStartServer: (id: string) => void;
  onStopServer: (id: string) => void;
  onOpenCreateModal: () => void;
  onOpenMobileConnect: () => void;
  onOpenSettings: (tab?: HubSettingsTab) => void;
}

export const MobileServersSheet: React.FC<MobileServersSheetProps> = ({
  open,
  servers,
  activeServerId,
  accentColor,
  hostUsername,
  hostAvatarUrl,
  onClose,
  onSelectServer,
  onStartServer,
  onStopServer,
  onOpenCreateModal,
  onOpenMobileConnect,
  onOpenSettings,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 md:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Список серверов и меню"
        className="w-full max-h-[85dvh] flex flex-col rounded-t-2xl border-t border-[#2f333d] bg-[#1b1d22] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2b2e37] shrink-0">
          <div>
            <h2 className="text-base font-bold text-white">Мои серверы</h2>
            <p className="text-xs text-slate-400">
              Переключение и запуск в одно касание
            </p>
          </div>
          <button
            type="button"
            aria-label="Закрыть список серверов"
            onClick={onClose}
            className="h-10 w-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#262932] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {servers.map((srv) => {
            const isActive = srv.id === activeServerId;
            const isRunning = srv.status === 'running';
            const isBusy = srv.status === 'starting' || srv.status === 'restarting';
            return (
              <div
                key={srv.id}
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition ${
                  isActive
                    ? 'border-emerald-500/50 bg-[#232730]'
                    : 'border-[#2c303a] bg-[#15171c]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectServer(srv.id);
                    onClose();
                  }}
                  className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer min-h-[44px]"
                >
                  <div className="relative shrink-0">
                    <ServerIcon
                      iconId={srv.iconId}
                      customIconUrl={srv.customIconUrl}
                      name={srv.name}
                      size="sm"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#1b1d22] ${
                        isRunning
                          ? 'bg-emerald-400'
                          : isBusy
                            ? 'bg-amber-400 animate-pulse'
                            : 'bg-slate-500'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {srv.name}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {srv.core} {srv.mcVersion} ·{' '}
                      {isRunning
                        ? `Онлайн ${srv.players.length}/${srv.maxPlayers}`
                        : isBusy
                          ? 'Перезапуск...'
                          : 'Остановлен'}
                    </div>
                  </div>
                </button>

                {isRunning ? (
                  <button
                    type="button"
                    aria-label={`Остановить сервер ${srv.name}`}
                    onClick={() => onStopServer(srv.id)}
                    className="h-11 px-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Стоп</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label={`Запустить сервер ${srv.name}`}
                    onClick={() => onStartServer(srv.id)}
                    className="h-11 px-3 rounded-xl text-[#111417] text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Пуск</span>
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCreateModal();
            }}
            className="w-full min-h-[48px] rounded-xl border border-dashed border-[#383d4a] bg-[#16181e] hover:bg-[#20232b] text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" style={{ color: accentColor }} />
            <span>Создать новый сервер</span>
          </button>
        </div>

        <div className="border-t border-[#2b2e37] bg-[#16181c] p-3 pb-[max(12px,env(safe-area-inset-bottom))] space-y-2 shrink-0">
          <PWAInstallButton accentColor={accentColor} />

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMobileConnect();
              }}
              className="min-h-[44px] rounded-xl bg-[#222630] hover:bg-[#2a2f3c] text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 px-2 cursor-pointer"
            >
              <Smartphone className="w-4 h-4" style={{ color: accentColor }} />
              <span className="truncate">Синхр. / QR</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings('appearance');
              }}
              className="min-h-[44px] rounded-xl bg-[#222630] hover:bg-[#2a2f3c] text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 px-2 cursor-pointer"
            >
              <Settings className="w-4 h-4 text-slate-300" />
              <span className="truncate">Настройки</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings('profile');
              }}
              className="min-h-[44px] rounded-xl bg-[#222630] hover:bg-[#2a2f3c] text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 px-2 cursor-pointer"
            >
              {hostAvatarUrl ? (
                <img
                  src={hostAvatarUrl}
                  alt={hostUsername}
                  className="w-4 h-4 rounded-full object-cover shrink-0"
                />
              ) : (
                <User className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              <span className="truncate">{hostUsername}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
