import { RotateCw, SlidersHorizontal, UserCheck, Users } from 'lucide-react';
import type { HubWidgetsConfig, ServerInstance } from '../types/server';
import { TelemetryGrid } from './TelemetryCharts';

interface RightTelemetryPanelProps {
  server: ServerInstance | null;
  hostUsername: string;
  widgets: HubWidgetsConfig;
  accentColor: string;
  onRestartServer: (serverId: string) => void;
  onAddSimulatedPlayer: (serverId: string) => void;
  onOpenCustomization: () => void;
  onOpenLogsTab: () => void;
}

export function RightTelemetryPanel({
  server,
  hostUsername,
  widgets,
  accentColor,
  onRestartServer,
  onAddSimulatedPlayer,
  onOpenCustomization,
  onOpenLogsTab,
}: RightTelemetryPanelProps) {
  if (!widgets.showRightPanel) return null;

  const anyChartEnabled =
    widgets.showCpuChart ||
    widgets.showGpuChart ||
    widgets.showRamChart ||
    widgets.showTrafficChart;

  const isRunning =
    server?.status === 'running' || server?.status === 'restarting';

  return (
    <aside
      aria-label="Панель мониторинга и игроков"
      className="w-[300px] xl:w-[320px] bg-[#1a1c21] border-l border-[#2a2d35] p-3 flex flex-col gap-3 overflow-y-auto shrink-0"
    >
      {/* Host account / local controller header (NO AD below!) */}
      <div className="bg-[#21242b] border border-[#2f333d] rounded-xl p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-amber-500 flex items-center justify-center text-white font-bold text-xs shrink-0">
            {hostUsername.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {hostUsername}
            </div>
            <div className="text-xs text-slate-400 truncate">
              Локальный хост · 127.0.0.1
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenCustomization}
          aria-label="Настроить виджеты панели"
          title="Кастомизация виджетов"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#2d323d] transition-colors cursor-pointer shrink-0"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Real-time Telemetry Charts (CPU / GPU / RAM / Traffic) */}
      {server && anyChartEnabled && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-xs font-semibold text-slate-300">
              Ресурсы и трафик
            </h3>
            {isRunning && (
              <button
                type="button"
                onClick={() => onRestartServer(server.id)}
                className="text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>Рестарт</span>
              </button>
            )}
          </div>

          <TelemetryGrid
            telemetry={server.telemetry}
            maxRamMb={server.ramMb}
            showCpu={widgets.showCpuChart}
            showGpu={widgets.showGpuChart}
            showRam={widgets.showRamChart}
            showTraffic={widgets.showTrafficChart}
            accentColor={accentColor}
            compact
          />
        </div>
      )}

      {/* Active Players */}
      {server && widgets.showPlayersList && (
        <div className="bg-[#1b1e23] border border-[#2c3039] rounded-xl p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span className="tabular-nums">
                Игроки ({server.players.length}/{server.maxPlayers})
              </span>
            </div>
            {isRunning && (
              <button
                type="button"
                onClick={() => onAddSimulatedPlayer(server.id)}
                className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#272b34] hover:bg-[#313642] text-slate-200 cursor-pointer"
              >
                + Тест-игрок
              </button>
            )}
          </div>

          {server.players.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              {isRunning
                ? 'Игроков пока нет на сервере'
                : 'Запустите сервер, чтобы отслеживать подключения'}
            </p>
          ) : (
            <div className="space-y-1.5">
              {server.players.map((p) => (
                <div
                  key={p.name}
                  className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-[#22252c]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-slate-100 font-medium truncate">
                      {p.name}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                    {p.pingMs} мс
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Live Console Preview */}
      {server && widgets.showQuickConsole && (
        <div className="bg-[#1b1e23] border border-[#2c3039] rounded-xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              Последние логи
            </span>
            <button
              type="button"
              onClick={onOpenLogsTab}
              className="text-[11px] font-medium hover:underline cursor-pointer"
              style={{ color: accentColor }}
            >
              Открыть журнал
            </button>
          </div>
          <div className="bg-[#121418] border border-[#272b33] rounded-lg p-2 font-mono text-[11px] space-y-1 max-h-36 overflow-y-auto">
            {server.logs.slice(-5).map((l) => (
              <div key={l.id} className="text-slate-300 leading-snug break-words">
                <span className="text-slate-500">[{l.timestamp}]</span>{' '}
                <span>{l.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
