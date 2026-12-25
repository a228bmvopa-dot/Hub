import { useEffect, useState } from 'react';
import { Cpu, HardDrive, MemoryStick, Play, RotateCw, Server, Square } from 'lucide-react';
import type { ServerInstance } from '../types/server';
import { fetchHostResources, type HostResourcesInfo } from '../utils/hubSync';
import { formatDuration } from '../utils/serverLogic';
import { ServerIcon } from './ServerIcon';

interface MonitoringAllViewProps {
  servers: ServerInstance[];
  accentColor: string;
  onSelectServer: (serverId: string) => void;
  onStart: (serverId: string) => void;
  onRestart: (serverId: string) => void;
  onStop: (serverId: string) => void;
}

export function MonitoringAllView({
  servers,
  accentColor,
  onSelectServer,
  onStart,
  onRestart,
  onStop,
}: MonitoringAllViewProps) {
  const [hostRes, setHostRes] = useState<HostResourcesInfo | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetchHostResources()
        .then((data) => {
          if (active) setHostRes(data);
        })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const runningCount = servers.filter((s) => s.status === 'running' || s.status === 'restarting').length;
  const totalPlayers = servers.reduce(
    (acc, s) => acc + (s.status === 'running' ? s.players.length : 0),
    0,
  );
  const totalRam = servers.reduce(
    (acc, s) =>
      acc +
      (s.status === 'running' || s.status === 'restarting'
        ? (s.telemetry[s.telemetry.length - 1]?.ramMb ?? 0)
        : 0),
    0,
  );

  return (
    <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-white">Общий мониторинг серверов</h1>
        <p className="text-xs text-slate-400 mt-1">
          Реальная нагрузка компьютера (хоста) и сводка по каждому серверу Minecraft.
        </p>
      </div>

      {/* Real Host OS Resources */}
      {hostRes && (
        <div
          data-testid="host-resources-strip"
          className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-3.5 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Cpu className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
            <div className="min-w-0">
              <div className="text-slate-400 text-[11px]">CPU хоста ({hostRes.cpuCores} ядер)</div>
              <div className="text-sm font-bold text-white font-mono tabular-nums">
                {hostRes.cpuPct}%
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <MemoryStick className="w-4 h-4 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <div className="text-slate-400 text-[11px]">ОЗУ компьютера</div>
              <div className="text-sm font-bold text-white font-mono tabular-nums">
                {(hostRes.ramUsedMb / 1024).toFixed(1)} / {(hostRes.ramTotalMb / 1024).toFixed(1)} ГБ ({hostRes.ramPct}%)
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <HardDrive className="w-4 h-4 shrink-0 text-sky-400" />
            <div className="min-w-0">
              <div className="text-slate-400 text-[11px]">Свободно на диске</div>
              <div className="text-sm font-bold text-white font-mono tabular-nums">
                {hostRes.diskFreeGb} / {hostRes.diskTotalGb} ГБ
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <Server className="w-4 h-4 shrink-0 text-violet-400" />
            <div className="min-w-0">
              <div className="text-slate-400 text-[11px]">Процессов Java</div>
              <div className="text-sm font-bold text-white font-mono tabular-nums">
                {hostRes.activeJavaProcesses} · {hostRes.platform}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4">
          <div className="text-xs text-slate-400">Активных серверов</div>
          <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
            {runningCount} / {servers.length}
          </div>
        </div>
        <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4">
          <div className="text-xs text-slate-400">Всего игроков онлайн</div>
          <div
            className="text-2xl font-bold font-mono tabular-nums mt-1"
            style={{ color: accentColor }}
          >
            {totalPlayers}
          </div>
        </div>
        <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4">
          <div className="text-xs text-slate-400">Суммарная память ОЗУ</div>
          <div className="text-2xl font-bold text-amber-400 font-mono tabular-nums mt-1">
            {(totalRam / 1024).toFixed(2)} ГБ
          </div>
        </div>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3">
        {servers.map((srv) => {
          const latest = srv.telemetry[srv.telemetry.length - 1];
          const isRunning = srv.status === 'running' || srv.status === 'restarting';
          return (
            <div
              key={srv.id}
              className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectServer(srv.id)}
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                >
                  <ServerIcon
                    iconId={srv.iconId}
                    customIconUrl={srv.customIconUrl}
                    name={srv.name}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {srv.name}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {srv.core} {srv.mcVersion} · :{srv.port}
                    </div>
                  </div>
                </button>
                <span
                  className={`text-xs font-semibold shrink-0 tabular-nums ${
                    isRunning ? '' : 'text-slate-400'
                  }`}
                  style={isRunning ? { color: accentColor } : undefined}
                >
                  {isRunning ? formatDuration(srv.uptimeSeconds) : 'Стоп'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#14161b] border border-[#262a33] rounded-lg p-2.5 font-mono tabular-nums">
                <div>
                  <div className="text-slate-500">CPU / GPU</div>
                  <div className="text-slate-200 mt-0.5">
                    {isRunning ? (latest?.cpu ?? 0) : 0}% / {isRunning ? (latest?.gpu ?? 0) : 0}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">ОЗУ</div>
                  <div className="text-amber-300 mt-0.5">
                    {isRunning ? (latest?.ramMb ?? 0) : 0} МБ
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Сеть</div>
                  <div className="text-violet-300 mt-0.5 truncate">
                    ↓{isRunning ? (latest?.rxKbps ?? 0) : 0} ↑{isRunning ? (latest?.txKbps ?? 0) : 0}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!isRunning ? (
                  <button
                    type="button"
                    onClick={() => onStart(srv.id)}
                    className="flex-1 min-h-[44px] px-3 rounded-xl text-xs font-bold text-[#14171a] flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Запустить</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onRestart(srv.id)}
                      aria-label={`Перезапустить ${srv.name}`}
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#272c35] hover:bg-[#323844] text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>Рестарт</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStop(srv.id)}
                      aria-label={`Остановить ${srv.name}`}
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Остановить</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-[#1b1d22] border border-[#2c3039] rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#2a2e37] text-xs font-medium text-slate-400">
              <th className="px-4 py-3">Сервер</th>
              <th className="px-3 py-3">Статус</th>
              <th className="px-3 py-3">CPU / GPU</th>
              <th className="px-3 py-3">ОЗУ</th>
              <th className="px-3 py-3">Трафик</th>
              <th className="px-4 py-3 text-right">Управление</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#252830] text-xs">
            {servers.map((srv) => {
              const latest = srv.telemetry[srv.telemetry.length - 1];
              const isRunning = srv.status === 'running' || srv.status === 'restarting';
              return (
                <tr key={srv.id} className="hover:bg-[#22252c]">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectServer(srv.id)}
                      className="flex items-center gap-3 text-left cursor-pointer"
                    >
                      <ServerIcon
                        iconId={srv.iconId}
                        customIconUrl={srv.customIconUrl}
                        name={srv.name}
                        size="sm"
                      />
                      <div>
                        <div className="text-sm font-semibold text-white hover:underline">
                          {srv.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {srv.core} {srv.mcVersion} · :{srv.port}
                        </div>
                      </div>
                    </button>
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    <span className={isRunning ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                      {isRunning ? `Работает (${formatDuration(srv.uptimeSeconds)})` : 'Остановлен'}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums text-slate-200">
                    {isRunning ? (latest?.cpu ?? 0) : 0}% / {isRunning ? (latest?.gpu ?? 0) : 0}%
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums text-amber-300">
                    {isRunning ? (latest?.ramMb ?? 0) : 0} / {srv.ramMb} МБ
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums text-violet-300">
                    ↓{isRunning ? (latest?.rxKbps ?? 0) : 0} ↑{isRunning ? (latest?.txKbps ?? 0) : 0} КБ/с
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {!isRunning ? (
                        <button
                          type="button"
                          onClick={() => onStart(srv.id)}
                          className="h-8 px-3 rounded-lg text-xs font-semibold text-[#14171a] flex items-center gap-1 cursor-pointer"
                          style={{ backgroundColor: accentColor }}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Запуск</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onRestart(srv.id)}
                            aria-label={`Перезапустить ${srv.name}`}
                            className="h-8 px-2.5 rounded-lg bg-[#272c35] hover:bg-[#323844] text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            <span>Рестарт</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onStop(srv.id)}
                            aria-label={`Остановить ${srv.name}`}
                            className="h-8 px-2.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white flex items-center gap-1 cursor-pointer"
                          >
                            <Square className="w-3 h-3 fill-current" />
                            <span>Стоп</span>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
