import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Filter, Maximize2, Minimize2, Search, Send, Terminal, Trash2 } from 'lucide-react';
import type { LogEntry, ServerStatus } from '../types/server';
import { filterLogEntries } from '../utils/serverLogic';
import { downloadTextFile } from '../utils/diagnosticsLog';

interface ConsoleTabProps {
  logs: LogEntry[];
  status: ServerStatus;
  accentColor: string;
  serverName?: string;
  onSendCommand: (command: string) => void;
  onClearLogs: () => void;
}

type LogLevel = 'ERROR' | 'WARN' | 'INFO';

export function ConsoleTab({
  logs,
  status,
  accentColor,
  serverName,
  onSendCommand,
  onClearLogs,
}: ConsoleTabProps) {
  const [selectedLevels, setSelectedLevels] = useState<Set<LogLevel>>(new Set());
  const [search, setSearch] = useState('');
  const [logMode, setLogMode] = useState<'live' | 'latest' | 'crash'>('live');
  const [expanded, setExpanded] = useState(false);
  const [command, setCommand] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isAllActive = selectedLevels.size === 0;

  const toggleLevel = (lvl: LogLevel) => {
    setSelectedLevels((prev) => {
      const next = new Set(prev);
      if (next.has(lvl)) {
        next.delete(lvl);
      } else {
        next.add(lvl);
      }
      return next;
    });
  };

  const modeLogs = useMemo(() => {
    if (logMode === 'crash') {
      return logs.filter((l) => l.level === 'ERROR' || l.level === 'WARN');
    }
    return logs;
  }, [logs, logMode]);

  const filteredLogs = useMemo(
    () => filterLogEntries(modeLogs, selectedLevels, search),
    [modeLogs, selectedLevels, search],
  );

  const formatPlainLogs = () =>
    filteredLogs
      .map((entry) => `[${entry.timestamp}] [${entry.source}/${entry.level}] ${entry.message}`)
      .join('\n');

  const handleCopyLogs = () => {
    const text = formatPlainLogs() || '(журнал пуст)';
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  const handleDownloadLogs = () => {
    const safeName = (serverName || 'server').toLowerCase().replace(/[^a-zа-я0-9_-]+/gi, '-');
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadTextFile(`serverforge-${safeName}-${dateStr}.log.txt`, formatPlainLogs() || '(журнал пуст)');
  };

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [filteredLogs.length, autoScroll]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;
    onSendCommand(command);
    setCommand('');
  };

  const pillActiveStyle = {
    backgroundColor: 'var(--hub-accent-soft)',
    borderColor: accentColor,
    color: accentColor,
  };

  const pillInactiveClass =
    'bg-[#22252b] border border-[#323640] text-slate-300 hover:text-white hover:border-[#434957]';

  return (
    <div
      className={`flex flex-col gap-3 ${
        expanded ? 'min-h-[460px] h-[66dvh] md:h-[640px]' : 'min-h-[380px] h-[56dvh] md:h-[480px]'
      } transition-all`}
    >
      {/* Top row: Search + Log source selector */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по логам..."
            aria-label="Поиск по логам"
            className="w-full h-9 pl-9 pr-3 text-xs bg-[#202329] border border-[#2f333d] rounded-xl text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
          />
        </div>

        <select
          aria-label="Источник журнала"
          value={logMode}
          onChange={(e) =>
            setLogMode(e.target.value as 'live' | 'latest' | 'crash')
          }
          className="h-9 px-3 rounded-xl bg-[#202329] border border-[#2f333d] text-xs font-semibold text-white focus:outline-none cursor-pointer"
        >
          <option value="live">Live Log</option>
          <option value="latest">latest.log</option>
          <option value="crash">Crash Reports</option>
        </select>
      </div>

      {/* Filter pills row matching Photos 9 & 10 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter className="w-4 h-4 text-slate-400 mr-1" />

          <button
            type="button"
            onClick={() => setSelectedLevels(new Set())}
            aria-pressed={isAllActive}
            style={isAllActive ? pillActiveStyle : undefined}
            className={`h-7 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              isAllActive ? '' : pillInactiveClass
            }`}
          >
            All
          </button>

          {(
            [
              { id: 'ERROR', label: 'Error' },
              { id: 'WARN', label: 'Warn' },
              { id: 'INFO', label: 'Info' },
            ] as const
          ).map((btn) => {
            const active = selectedLevels.has(btn.id);
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => toggleLevel(btn.id)}
                aria-pressed={active}
                style={active ? pillActiveStyle : undefined}
                className={`h-7 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  active ? '' : pillInactiveClass
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLogs}
            className="h-7 px-2.5 rounded-lg bg-[#1b1e23] border border-[#2c3039] text-slate-300 hover:text-white flex items-center gap-1.5 text-xs cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" style={{ color: accentColor }} /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Скопировано' : 'Копировать'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadLogs}
            className="h-7 px-2.5 rounded-lg bg-[#1b1e23] border border-[#2c3039] text-slate-300 hover:text-white flex items-center gap-1.5 text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Скачать</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoScroll((v) => !v)}
            className={`h-7 px-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              autoScroll
                ? 'bg-[#222926] border-[#2e4637] text-emerald-300'
                : 'bg-[#1b1e23] border-[#2c3039] text-slate-400'
            }`}
          >
            Автоскролл
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="h-7 px-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-[#23262e] flex items-center gap-1.5 cursor-pointer"
          >
            {expanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span>{expanded ? 'Свернуть' : 'Раскрыть'}</span>
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            aria-label="Очистить журнал"
            title="Очистить журнал"
            className="h-7 px-2.5 rounded-lg bg-[#1b1e23] border border-[#2c3039] text-slate-300 hover:text-rose-400 hover:border-rose-500/40 flex items-center gap-1.5 text-xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Очистить</span>
          </button>
        </div>
      </div>

      {/* Log output window */}
      <div
        ref={scrollRef}
        data-testid="console-log-output"
        className="flex-1 bg-[#121418] border border-[#2a2d35] rounded-xl p-4 overflow-y-auto font-mono text-xs space-y-1"
      >
        {status === 'stopped' && logMode === 'live' && isAllActive && !search.trim() && (
          <div className="mb-3 select-none overflow-x-auto">
            <pre className="text-slate-300 leading-snug text-[10px] sm:text-[11px]">
{` /--------------------------------------------------\\
 |  Запустите сервер справа сверху, чтобы получать   |
 |  живые логи консоли в реальном времени!           |
 \\--------------------------------------------------/`}
            </pre>
            <pre
              className="leading-tight text-[11px] mt-1 font-bold"
              style={{ color: accentColor }}
            >
{`   _   _
  (o)--(o)
 /.______.\\
 \\________/
 ./      \\.
( .      , )
 \\ \\_\\\\ //_/ /
  ~~  ~~  ~~`}
            </pre>
          </div>
        )}

        {filteredLogs.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-2">
            <Terminal className="w-6 h-6 opacity-60" />
            <span>
              {logMode === 'crash'
                ? 'Ошибок и краш-логов не обнаружено'
                : 'Нет записей по выбранным фильтрам'}
            </span>
          </div>
        ) : (
          filteredLogs.map((entry) => {
            const levelColor =
              entry.level === 'ERROR'
                ? 'text-rose-400'
                : entry.level === 'WARN'
                  ? 'text-amber-400'
                  : 'text-emerald-400';
            return (
              <div key={entry.id} className="leading-relaxed break-words">
                <span className="text-slate-500">[{entry.timestamp}]</span>{' '}
                <span className={`${levelColor} font-medium`}>
                  [{entry.source}/{entry.level}]
                </span>{' '}
                <span className="text-slate-200">{entry.message}</span>
              </div>
            );
          })
        )}
      </div>

      {/* Quick command chips + input */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-slate-400 mr-1">Быстрые команды:</span>
          {['list', 'tps', 'save-all', 'join', 'help'].map((quick) => (
            <button
              key={quick}
              type="button"
              onClick={() => onSendCommand(quick)}
              className="px-2 py-1 text-[11px] font-mono rounded-md bg-[#21242b] hover:bg-[#2b303a] border border-[#303541] text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {quick === 'join' ? '+ игрок (join)' : quick}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-xs">
              &gt;
            </span>
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder={
                status === 'stopped'
                  ? 'Запустите сервер или введите команду...'
                  : 'Введите команду консоли (list, say, tps)...'
              }
              aria-label="Команда сервера"
              className="w-full min-h-[44px] md:min-h-0 md:h-9 pl-7 pr-3 bg-[#1b1e23] border border-[#2e333d] rounded-lg text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] md:min-h-0 md:h-9 px-3.5 sm:px-4 rounded-lg text-xs font-semibold text-[#16181c] flex items-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer shrink-0"
            style={{ backgroundColor: accentColor }}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Отправить</span>
          </button>
        </form>
      </div>
    </div>
  );
}
