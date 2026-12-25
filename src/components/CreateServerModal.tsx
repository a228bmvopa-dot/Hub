import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { SERVER_ICON_PRESETS } from '../data/seedData';
import type { CreateServerInput, ServerCore } from '../types/server';
import { fetchLoaderVersions, fetchMinecraftVersions } from '../utils/hubSync';
import {
  CORE_LOADERS,
  MINECRAFT_VERSIONS,
  isCoreSupportedForMcVersion,
  isLegacyMcVersion,
  requiredJavaMajorForMcVersion,
  validateServerForm,
} from '../utils/serverLogic';

interface CreateServerModalProps {
  open: boolean;
  defaultPort: number;
  accentColor: string;
  onClose: () => void;
  onCreate: (input: CreateServerInput) => void;
}

const CORES: ServerCore[] = ['Fabric', 'Paper', 'Forge', 'NeoForge', 'Quilt', 'Vanilla'];

export function CreateServerModal({
  open,
  defaultPort,
  accentColor,
  onClose,
  onCreate,
}: CreateServerModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [core, setCore] = useState<ServerCore>('Fabric');
  const [mcVersions, setMcVersions] = useState<string[]>([...MINECRAFT_VERSIONS]);
  const [mcVersionFilter, setMcVersionFilter] = useState<string>('');
  const [mcVersion, setMcVersion] = useState<string>('1.21.4');
  const [loaderOptions, setLoaderOptions] = useState<string[]>([...CORE_LOADERS.Fabric]);
  const [loaderLoading, setLoaderLoading] = useState<boolean>(false);
  const [loaderVersion, setLoaderVersion] = useState<string>(CORE_LOADERS.Fabric[0]);
  const [ramMb, setRamMb] = useState<number>(4096);
  const [port, setPort] = useState<number>(defaultPort);
  const [maxPlayers, setMaxPlayers] = useState<number>(20);
  const [iconId, setIconId] = useState<string>('frog');
  const [autoStart, setAutoStart] = useState<boolean>(false);
  // Key server.properties creation settings
  const [gamemode, setGamemode] = useState<'survival' | 'creative' | 'adventure' | 'spectator'>('survival');
  const [difficulty, setDifficulty] = useState<'peaceful' | 'easy' | 'normal' | 'hard'>('normal');
  const [hardcore, setHardcore] = useState<boolean>(false);
  const [pvp, setPvp] = useState<boolean>(true);
  const [onlineMode, setOnlineMode] = useState<boolean>(false);
  const [viewDistance, setViewDistance] = useState<number>(10);
  const [spawnMonsters, setSpawnMonsters] = useState<boolean>(true);
  const [enableCommandBlock, setEnableCommandBlock] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setPort(defaultPort);
    let cancelled = false;
    fetchMinecraftVersions()
      .then((res) => {
        if (!cancelled && res.versions && res.versions.length > 0) {
          setMcVersions(res.versions);
          setMcVersion((prev) => (res.versions.includes(prev) ? prev : res.versions[0]));
        }
      })
      .catch(() => {
        // fallback list already loaded
      });
    return () => {
      cancelled = true;
    };
  }, [open, defaultPort]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const fallback = CORE_LOADERS[core] ?? ['official'];
    setLoaderOptions(fallback);
    if (core === 'Vanilla') {
      setLoaderVersion('official');
      setLoaderLoading(false);
      return;
    }
    setLoaderLoading(true);
    fetchLoaderVersions(core, mcVersion)
      .then((res) => {
        if (cancelled) return;
        const next = res.versions && res.versions.length > 0 ? res.versions : fallback;
        setLoaderOptions(next);
        setLoaderVersion((prev) => (next.includes(prev) ? prev : next[0]));
      })
      .catch(() => {
        if (!cancelled) {
          setLoaderOptions(fallback);
          setLoaderVersion((prev) => (fallback.includes(prev) ? prev : fallback[0]));
        }
      })
      .finally(() => {
        if (!cancelled) setLoaderLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, core, mcVersion]);

  if (!open) return null;

  const handleCoreChange = (nextCore: ServerCore) => {
    setCore(nextCore);
    const loaders = CORE_LOADERS[nextCore] ?? ['official'];
    setLoaderOptions(loaders);
    setLoaderVersion(loaders[0]);
  };

  const versionQuery = mcVersionFilter.trim().toLowerCase();
  const visibleMcVersions = versionQuery
    ? mcVersions.filter((v) => v.toLowerCase().includes(versionQuery))
    : mcVersions;
  const recommendedJava = requiredJavaMajorForMcVersion(mcVersion);
  const coreSupport = isCoreSupportedForMcVersion(core, mcVersion);
  const isLegacyVersion = isLegacyMcVersion(mcVersion);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: CreateServerInput = {
      name,
      description,
      core,
      mcVersion,
      loaderVersion,
      ramMb,
      port,
      maxPlayers,
      iconId,
      autoStart,
      gamemode,
      difficulty,
      hardcore,
      pvp,
      onlineMode,
      viewDistance,
      spawnMonsters,
      enableCommandBlock,
    };
    const nextErrors = validateServerForm(payload);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    onCreate(payload);
    setName('');
    setDescription('');
    setAutoStart(false);
    onClose();
  };

  const availableLoaders = loaderOptions.length > 0 ? loaderOptions : (CORE_LOADERS[core] ?? ['official']);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Создание локального сервера"
      className="fixed inset-0 bg-black/75 flex items-center justify-center p-2.5 sm:p-4 z-50"
    >
      <div className="w-full max-w-2xl bg-[#1e2025] border border-[#323640] rounded-2xl shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#2c3039] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Создать локальный сервер</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Выберите версию Minecraft, ядро и параметры server.properties
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно создания"
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-[#2a2e38] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Icon + Name */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label htmlFor="new-server-name" className="block text-xs font-medium text-slate-300 mb-1">
                Название сервера
              </label>
              <input
                id="new-server-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: Survival Craft"
                className="w-full h-9 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-400"
              />
              {errors.name && <p className="text-xs text-rose-400 mt-1">{errors.name}</p>}
            </div>

            <div className="sm:col-span-5">
              <span className="block text-xs font-medium text-slate-300 mb-1">
                Иконка
              </span>
              <div className="flex items-center gap-1.5 h-9">
                {SERVER_ICON_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setIconId(preset.id)}
                    aria-label={`Выбрать иконку ${preset.label}`}
                    style={{ backgroundColor: preset.bg }}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm cursor-pointer transition-transform ${
                      iconId === preset.id ? 'ring-2 ring-white scale-105' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {preset.emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="new-server-desc" className="block text-xs font-medium text-slate-300 mb-1">
              Описание сервера
            </label>
            <input
              id="new-server-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Приватный сервер с модами для друзей..."
              className="w-full h-9 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-400"
            />
          </div>

          {/* Core selector */}
          <div>
            <span className="block text-xs font-medium text-slate-300 mb-1.5">
              Ядро сервера
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {CORES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleCoreChange(c)}
                  className={`h-8 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    core === c
                      ? 'bg-[#2a332e] text-white border-white/20'
                      : 'bg-[#16181c] text-slate-400 border-[#2c3039] hover:text-white'
                  }`}
                  style={
                    core === c
                      ? { color: accentColor, borderColor: accentColor, backgroundColor: 'var(--hub-accent-soft)' }
                      : undefined
                  }
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Minecraft Version + Loader Version */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="new-server-mc" className="block text-xs font-medium text-slate-300">
                  Версия Minecraft ({visibleMcVersions.length})
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  Нужна Java {recommendedJava}
                </span>
              </div>
              <input
                type="text"
                value={mcVersionFilter}
                onChange={(e) => setMcVersionFilter(e.target.value)}
                placeholder="Фильтр версии (напр. 1.20.1)..."
                aria-label="Фильтр версий Minecraft"
                className="w-full h-8 px-2.5 rounded-lg bg-[#16181c] border border-[#2b2f39] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-400"
              />
              <select
                id="new-server-mc"
                value={visibleMcVersions.includes(mcVersion) ? mcVersion : (visibleMcVersions[0] ?? mcVersion)}
                onChange={(e) => setMcVersion(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm text-white focus:outline-none"
              >
                {(visibleMcVersions.length > 0 ? visibleMcVersions : [mcVersion]).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="new-server-loader" className="block text-xs font-medium text-slate-300">
                  Версия {core === 'Vanilla' ? 'сборки' : core}
                </label>
                {loaderLoading && (
                  <span className="text-[11px] text-slate-400">загрузка...</span>
                )}
              </div>
              <div className="hidden sm:flex h-8 items-center px-2.5 rounded-lg bg-[#14161b] border border-[#262a33] text-[11px] text-slate-400 truncate">
                Ядро скачается автоматически в папку сервера
              </div>
              <select
                id="new-server-loader"
                value={availableLoaders.includes(loaderVersion) ? loaderVersion : availableLoaders[0]}
                onChange={(e) => setLoaderVersion(e.target.value)}
                disabled={core === 'Vanilla'}
                className="w-full h-9 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm text-white focus:outline-none disabled:opacity-60"
              >
                {availableLoaders.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!coreSupport.supported && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{coreSupport.reason}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCoreChange('Vanilla')}
                className="h-8 px-3 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-xs font-semibold text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Выбрать Vanilla
              </button>
            </div>
          )}

          {isLegacyVersion && coreSupport.supported && (
            <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-200">
              Классическая версия Minecraft ({mcVersion}): автоматически будут созданы числовые
              параметры <span className="font-mono">server.properties</span> и потребуется{' '}
              <span className="font-semibold">Java {recommendedJava}</span>.
            </div>
          )}

          {/* RAM, Port, Max Players */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="new-server-ram" className="block text-xs font-medium text-slate-300 mb-1">
                ОЗУ (МБ)
              </label>
              <input
                id="new-server-ram"
                type="number"
                step={512}
                min={1024}
                max={65536}
                value={ramMb}
                onChange={(e) => setRamMb(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm font-mono text-white tabular-nums focus:outline-none"
              />
              {errors.ramMb && <p className="text-xs text-rose-400 mt-1">{errors.ramMb}</p>}
            </div>

            <div>
              <label htmlFor="new-server-port" className="block text-xs font-medium text-slate-300 mb-1">
                Порт
              </label>
              <input
                id="new-server-port"
                type="number"
                min={1024}
                max={65535}
                value={port}
                onChange={(e) => setPort(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm font-mono text-white tabular-nums focus:outline-none"
              />
              {errors.port && <p className="text-xs text-rose-400 mt-1">{errors.port}</p>}
            </div>

            <div>
              <label htmlFor="new-server-players" className="block text-xs font-medium text-slate-300 mb-1">
                Макс. игроков
              </label>
              <input
                id="new-server-players"
                type="number"
                min={1}
                max={500}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm font-mono text-white tabular-nums focus:outline-none"
              />
              {errors.maxPlayers && <p className="text-xs text-rose-400 mt-1">{errors.maxPlayers}</p>}
            </div>
          </div>

          {/* Key server.properties settings */}
          <div className="p-3.5 rounded-xl bg-[#16181c] border border-[#2c3039] space-y-3">
            <div className="text-xs font-semibold text-slate-200">
              Параметры мира и server.properties
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Режим игры</label>
                <select
                  value={gamemode}
                  onChange={(e) => setGamemode(e.target.value as typeof gamemode)}
                  className="w-full h-8 px-2.5 rounded-lg bg-[#1e2025] border border-[#30343f] text-xs text-white focus:outline-none"
                >
                  <option value="survival">Выживание</option>
                  <option value="creative">Творческий</option>
                  <option value="adventure">Приключение</option>
                  <option value="spectator">Наблюдатель</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Сложность</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                  className="w-full h-8 px-2.5 rounded-lg bg-[#1e2025] border border-[#30343f] text-xs text-white focus:outline-none"
                >
                  <option value="peaceful">Мирная</option>
                  <option value="easy">Лёгкая</option>
                  <option value="normal">Нормальная</option>
                  <option value="hard">Сложная</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Дальность прорисовки</label>
                <input
                  type="number"
                  min={2}
                  max={32}
                  value={viewDistance}
                  onChange={(e) => setViewDistance(Math.max(2, Math.min(32, Number(e.target.value) || 10)))}
                  className="w-full h-8 px-2.5 rounded-lg bg-[#1e2025] border border-[#30343f] text-xs font-mono text-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { label: 'Хардкор', checked: hardcore, set: setHardcore },
                { label: 'PvP', checked: pvp, set: setPvp },
                { label: 'Лицензия (online-mode)', checked: onlineMode, set: setOnlineMode },
                { label: 'Спавн монстров', checked: spawnMonsters, set: setSpawnMonsters },
                { label: 'Командные блоки', checked: enableCommandBlock, set: setEnableCommandBlock },
              ].map((opt) => (
                <label key={opt.label} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    style={{ accentColor }}
                    className="rounded border-slate-600 cursor-pointer"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#16181c] border border-[#2c3039] cursor-pointer">
            <input
              type="checkbox"
              checked={autoStart}
              onChange={(e) => setAutoStart(e.target.checked)}
              style={{ accentColor }}
              className="rounded border-slate-600 cursor-pointer"
            />
            <span className="text-xs font-medium text-slate-200">
              Сразу запустить сервер после скачивания ядра (потребуется согласие с EULA)
            </span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-lg bg-[#262931] hover:bg-[#313540] text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-5 rounded-lg text-xs font-semibold text-[#14171a] hover:brightness-105 cursor-pointer"
              style={{ backgroundColor: accentColor }}
            >
              Создать сервер
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
