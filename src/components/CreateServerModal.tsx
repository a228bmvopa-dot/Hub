import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Compass,
  FolderInput,
  Image as ImageIcon,
  Pencil,
  RefreshCw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type { CreateServerInput, ServerCore } from '../types/server';
import { fetchLoaderVersions, fetchMinecraftVersions } from '../utils/hubSync';
import { encodeIconId, getRandomIconCombo } from '../utils/iconCatalog';
import {
  CORE_LOADERS,
  MINECRAFT_VERSIONS,
  isCoreSupportedForMcVersion,
  isLegacyMcVersion,
  requiredJavaMajorForMcVersion,
  validateServerForm,
} from '../utils/serverLogic';
import { IconEditorModal } from './IconEditorModal';
import { ServerIcon } from './ServerIcon';

interface CreateServerModalProps {
  open: boolean;
  defaultPort: number;
  accentColor: string;
  onClose: () => void;
  onCreate: (input: CreateServerInput) => void;
  onOpenDiscover?: () => void;
  onImportPack?: (file: File) => void;
}

const CORES: ServerCore[] = ['Fabric', 'Paper', 'Forge', 'NeoForge', 'Quilt', 'Vanilla'];

type ModalStep = 'choose' | 'custom';
type LoaderChannelMode = 'stable' | 'latest' | 'other';

export function CreateServerModal({
  open,
  defaultPort,
  accentColor,
  onClose,
  onCreate,
  onOpenDiscover,
  onImportPack,
}: CreateServerModalProps) {
  const [step, setStep] = useState<ModalStep>('choose');
  const [name, setName] = useState('');
  const [core, setCore] = useState<ServerCore>('Fabric');
  const [mcVersions, setMcVersions] = useState<string[]>([...MINECRAFT_VERSIONS]);
  const [mcVersionFilter, setMcVersionFilter] = useState<string>('');
  const [mcVersion, setMcVersion] = useState<string>('1.21.4');
  const [loaderOptions, setLoaderOptions] = useState<string[]>([...CORE_LOADERS.Fabric]);
  const [loaderLoading, setLoaderLoading] = useState<boolean>(false);
  const [loaderMode, setLoaderMode] = useState<LoaderChannelMode>('stable');
  const [loaderVersion, setLoaderVersion] = useState<string>(CORE_LOADERS.Fabric[0]);
  const [iconId, setIconId] = useState<string>(() => {
    const combo = getRandomIconCombo();
    return encodeIconId(combo.bgId, combo.glyphId);
  });
  const [customIconUrl, setCustomIconUrl] = useState<string | undefined>(undefined);
  const [iconEditorOpen, setIconEditorOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const iconFileInputRef = useRef<HTMLInputElement>(null);
  const packFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setStep('choose');
    setErrors({});
    setMcVersionFilter('');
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

  const availableLoaders =
    loaderOptions.length > 0 ? loaderOptions : (CORE_LOADERS[core] ?? ['official']);

  const resolvedLoaderVersion = (() => {
    if (core === 'Vanilla') return 'official';
    if (loaderMode === 'stable') {
      return (
        availableLoaders.find((lv) => !/(beta|alpha|rc|pre|snapshot)/i.test(lv)) ??
        availableLoaders[0]
      );
    }
    if (loaderMode === 'latest') {
      return availableLoaders[0];
    }
    return availableLoaders.includes(loaderVersion) ? loaderVersion : availableLoaders[0];
  })();

  const handleCoreChange = (nextCore: ServerCore) => {
    setCore(nextCore);
    const loaders = CORE_LOADERS[nextCore] ?? ['official'];
    setLoaderOptions(loaders);
    setLoaderVersion(loaders[0]);
  };

  const handleRandomIcon = () => {
    const combo = getRandomIconCombo();
    setCustomIconUrl(undefined);
    setIconId(encodeIconId(combo.bgId, combo.glyphId));
  };

  const handleUploadIcon = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomIconUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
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
      name: name.trim(),
      description: '',
      core,
      mcVersion,
      loaderVersion: resolvedLoaderVersion,
      ramMb: 4096,
      port: defaultPort,
      maxPlayers: 20,
      iconId,
      customIconUrl,
      autoStart: false,
      gamemode: 'survival',
      difficulty: 'normal',
      hardcore: false,
      pvp: true,
      onlineMode: false,
      viewDistance: 10,
      spawnMonsters: true,
      enableCommandBlock: false,
    };
    const nextErrors = validateServerForm(payload);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    onCreate(payload);
    setName('');
    setCustomIconUrl(undefined);
    const combo = getRandomIconCombo();
    setIconId(encodeIconId(combo.bgId, combo.glyphId));
    onClose();
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Создать сборку сервера"
        className="fixed inset-0 bg-black/75 flex items-center justify-center p-2.5 sm:p-4 z-50"
      >
        <input
          ref={packFileInputRef}
          type="file"
          accept=".mrpack,.zip,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file && onImportPack) {
              onImportPack(file);
              onClose();
            }
          }}
        />
        <input
          ref={iconFileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) handleUploadIcon(file);
          }}
        />

        <div className="w-full max-w-lg bg-[#1e2025] border border-[#323640] rounded-2xl shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
          {/* Header */}
          <div className="px-5 py-4 border-b border-[#2c3039] flex items-center justify-between shrink-0">
            <div>
              <h2 className="text-base font-bold text-white">
                {step === 'choose' ? 'Выберите тип сборки' : 'Собственная настройка'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {step === 'choose'
                  ? 'Создайте новый сервер Minecraft или импортируйте готовую сборку'
                  : 'Базовые параметры — остальные свойства мира настраиваются во вкладке «Свойства»'}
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

          {/* Step 1: Modrinth-style type selector */}
          {step === 'choose' && (
            <div className="p-4 sm:p-5 space-y-2.5 overflow-y-auto">
              <button
                type="button"
                onClick={() => setStep('custom')}
                className="w-full p-4 rounded-xl bg-[#16181c] hover:bg-[#232730] border border-[#2c3039] hover:border-[#3e4452] flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--hub-accent-soft)', color: accentColor }}
                >
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Собственная настройка</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Выберите иконку, название, загрузчик и версию игры
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDiscover?.();
                }}
                className="w-full p-4 rounded-xl bg-[#16181c] hover:bg-[#232730] border border-[#2c3039] hover:border-[#3e4452] flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <Compass className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Начать с мода или сборки</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Открыть каталог Modrinth и CurseForge для установки в один клик
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => packFileInputRef.current?.click()}
                className="w-full p-4 rounded-xl bg-[#16181c] hover:bg-[#232730] border border-[#2c3039] hover:border-[#3e4452] flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Загрузить сборку</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Поддерживаются файлы .mrpack, .zip и .server.json
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => packFileInputRef.current?.click()}
                className="w-full p-4 rounded-xl bg-[#16181c] hover:bg-[#232730] border border-[#2c3039] hover:border-[#3e4452] flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                  <FolderInput className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Импортировать сборку</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Перенести ранее экспортированный сервер или модпак с диска
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Step 2: Clean minimal essentials matching Modrinth */}
          {step === 'custom' && (
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              {/* Icon row */}
              <div className="flex items-center gap-4">
                <ServerIcon
                  iconId={iconId}
                  customIconUrl={customIconUrl}
                  name={name || 'Новый сервер'}
                  size="xl"
                  className="w-[76px] h-[76px] rounded-2xl shrink-0"
                />
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="text-xs font-medium text-slate-300">Иконка сборки</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => iconFileInputRef.current?.click()}
                      className="h-8 px-3 rounded-lg bg-[#262a33] hover:bg-[#313643] border border-[#353a46] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Файл</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRandomIcon}
                      className="h-8 px-3 rounded-lg bg-[#262a33] hover:bg-[#313643] border border-[#353a46] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Случайная</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIconEditorOpen(true)}
                      className="h-8 px-3 rounded-lg bg-[#262a33] hover:bg-[#313643] border border-[#353a46] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Изменить</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Name */}
              <div>
                <label htmlFor="new-server-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Название
                </label>
                <input
                  id="new-server-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Например: Выживание с друзьями"
                  autoFocus
                  className="w-full h-10 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-400"
                />
                {errors.name && <p className="text-xs text-rose-400 mt-1">{errors.name}</p>}
              </div>

              {/* Loader */}
              <div>
                <span className="block text-xs font-medium text-slate-300 mb-1.5">
                  Загрузчик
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
                          ? {
                              color: accentColor,
                              borderColor: accentColor,
                              backgroundColor: 'var(--hub-accent-soft)',
                            }
                          : undefined
                      }
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Game Version */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="new-server-mc" className="block text-xs font-medium text-slate-300">
                    Версия игры ({visibleMcVersions.length})
                  </label>
                  <span className="text-[11px] font-mono text-slate-400">
                    Java {recommendedJava}
                  </span>
                </div>
                <input
                  type="text"
                  value={mcVersionFilter}
                  onChange={(e) => setMcVersionFilter(e.target.value)}
                  placeholder="Поиск версии (напр. 1.21.4)..."
                  aria-label="Фильтр версий Minecraft"
                  className="w-full h-8 px-2.5 rounded-lg bg-[#16181c] border border-[#2b2f39] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-400"
                />
                <select
                  id="new-server-mc"
                  value={
                    visibleMcVersions.includes(mcVersion)
                      ? mcVersion
                      : (visibleMcVersions[0] ?? mcVersion)
                  }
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

              {/* Loader Version Channel */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-medium text-slate-300">
                    Версия загрузчика
                  </span>
                  {loaderLoading ? (
                    <span className="text-[11px] text-slate-400">загрузка...</span>
                  ) : (
                    <span className="text-[11px] font-mono text-slate-400">
                      {resolvedLoaderVersion}
                    </span>
                  )}
                </div>

                {core !== 'Vanilla' && (
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#16181c] border border-[#2c3039]">
                    {(
                      [
                        ['stable', 'Стабильная'],
                        ['latest', 'Последняя'],
                        ['other', 'Другие'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setLoaderMode(id)}
                        className={`h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          loaderMode === id
                            ? 'bg-[#2a2f3a] text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {core !== 'Vanilla' && loaderMode === 'other' && (
                  <select
                    id="new-server-loader"
                    aria-label="Выбор версии загрузчика"
                    value={availableLoaders.includes(loaderVersion) ? loaderVersion : availableLoaders[0]}
                    onChange={(e) => setLoaderVersion(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#16181c] border border-[#30343f] text-sm text-white focus:outline-none"
                  >
                    {availableLoaders.map((lv) => (
                      <option key={lv} value={lv}>
                        {lv}
                      </option>
                    ))}
                  </select>
                )}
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

              {/* Footer */}
              <div className="pt-2 flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('choose')}
                  className="h-9 px-3.5 rounded-lg bg-[#262931] hover:bg-[#313540] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 px-4 rounded-lg bg-[#262931] hover:bg-[#313540] text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-5 rounded-lg text-xs font-semibold text-[#14171a] hover:brightness-105 cursor-pointer"
                    style={{ backgroundColor: accentColor }}
                  >
                    Создать сборку
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      <IconEditorModal
        open={iconEditorOpen}
        initialIconId={iconId}
        serverName={name || 'Новый сервер'}
        accentColor={accentColor}
        onClose={() => setIconEditorOpen(false)}
        onSave={(nextIconId) => {
          setCustomIconUrl(undefined);
          setIconId(nextIconId);
          setIconEditorOpen(false);
        }}
      />
    </>
  );
}
