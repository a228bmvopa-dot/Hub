import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Filter,
  Heart,
  Image as ImageIcon,
  Layers,
  Loader2,
  MoreVertical,
  Search,
  Shield,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type {
  CatalogProject,
  CatalogProjectDetails,
  CatalogProjectVersion,
  ProjectSourcePlatform,
  ServerInstance,
} from '../types/server';
import { fetchProjectDetails } from '../utils/catalogApi';
import { buildFallbackProjectDetails } from '../utils/catalogAdapters';
import { isCatalogProjectInstalled } from '../utils/serverLogic';

interface ProjectDetailViewProps {
  project: CatalogProject;
  servers: ServerInstance[];
  selectedServerId: string;
  accentColor: string;
  onSelectTargetServer: (serverId: string) => void;
  onInstallProject: (
    serverId: string,
    project: CatalogProject,
    specificVersion?: CatalogProjectVersion,
  ) => void;
  onInstallServerPack: (project: CatalogProject) => void;
  onOpenAuthor: (
    authorName: string,
    authorId?: string,
    source?: ProjectSourcePlatform,
  ) => void;
  onSelectTag: (tag: string) => void;
  onSelectServer: (serverId: string) => void;
  onToast: (msg: string) => void;
}

type DetailTab = 'description' | 'versions' | 'gallery';

function pluralizeFollowers(count: number): string {
  const abs = Math.abs(Math.floor(count)) % 100;
  const n1 = abs % 10;
  if (abs > 10 && abs < 20) return 'подписчиков';
  if (n1 > 1 && n1 < 5) return 'подписчика';
  if (n1 === 1) return 'подписчик';
  return 'подписчиков';
}

const CHANNEL_BADGE: Record<
  'release' | 'beta' | 'alpha',
  { letter: string; label: string; bg: string; text: string }
> = {
  release: {
    letter: 'Р',
    label: 'Релиз',
    bg: 'bg-[#194028]',
    text: 'text-[#2ee67a]',
  },
  beta: {
    letter: 'Б',
    label: 'Бета',
    bg: 'bg-[#463315]',
    text: 'text-[#f59e0b]',
  },
  alpha: {
    letter: 'А',
    label: 'Альфа',
    bg: 'bg-[#461c26]',
    text: 'text-[#fb7185]',
  },
};

function renderSafeMarkdown(markdown: string) {
  const clean = markdown
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  const lines = clean.split('\n');
  const blocks: { type: 'h1' | 'h2' | 'h3' | 'li' | 'p'; text: string }[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('### ')) {
      blocks.push({ type: 'h3', text: line.slice(4) });
    } else if (line.startsWith('## ')) {
      blocks.push({ type: 'h2', text: line.slice(3) });
    } else if (line.startsWith('# ')) {
      blocks.push({ type: 'h1', text: line.slice(2) });
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push({ type: 'li', text: line.slice(2) });
    } else {
      blocks.push({ type: 'p', text: line });
    }
  }

  const formatInline = (text: string) => {
    const strippedLinks = text.replace(/!\[([^\]]*)\]\([^)]+\)/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    const parts = strippedLinks.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={idx}
            className="px-1.5 py-0.5 rounded bg-[#262a33] text-xs font-mono text-emerald-300"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  return (
    <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
      {blocks.slice(0, 40).map((b, i) => {
        if (b.type === 'h1') {
          return (
            <h2 key={i} className="text-xl font-bold text-white pt-2">
              {formatInline(b.text)}
            </h2>
          );
        }
        if (b.type === 'h2') {
          return (
            <h3 key={i} className="text-base font-bold text-white pt-2 border-b border-[#272b34] pb-1">
              {formatInline(b.text)}
            </h3>
          );
        }
        if (b.type === 'h3') {
          return (
            <h4 key={i} className="text-sm font-bold text-slate-100 pt-1">
              {formatInline(b.text)}
            </h4>
          );
        }
        if (b.type === 'li') {
          return (
            <div key={i} className="flex items-start gap-2 pl-2">
              <span className="text-emerald-400 mt-1.5 w-1.5 h-1.5 rounded-full bg-current shrink-0" />
              <span>{formatInline(b.text)}</span>
            </div>
          );
        }
        return <p key={i}>{formatInline(b.text)}</p>;
      })}
    </div>
  );
}

export function ProjectDetailView({
  project,
  servers,
  selectedServerId,
  accentColor,
  onSelectTargetServer,
  onInstallProject,
  onInstallServerPack,
  onOpenAuthor,
  onSelectTag,
  onSelectServer,
  onToast,
}: ProjectDetailViewProps) {
  const [details, setDetails] = useState<CatalogProjectDetails>(() =>
    buildFallbackProjectDetails(project),
  );
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DetailTab>('description');
  const [menuOpen, setMenuOpen] = useState(false);

  // Photos 9 & 10: Versions filters (Канал + Версия игры)
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);
  const [versionMenuOpen, setVersionMenuOpen] = useState(false);
  const [selectedChannels, setSelectedChannels] = useState<
    ('release' | 'beta' | 'alpha')[]
  >([]);
  const [selectedGameVersions, setSelectedGameVersions] = useState<string[]>([]);
  const [versionFilterSearch, setVersionFilterSearch] = useState('');
  const [versionsPage, setVersionsPage] = useState(1);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<HTMLDivElement>(null);
  const versionRef = useRef<HTMLDivElement>(null);

  const targetServer = useMemo(
    () => servers.find((s) => s.id === selectedServerId) ?? servers[0] ?? null,
    [servers, selectedServerId],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setActiveTab('description');
    setSelectedChannels([]);
    setSelectedGameVersions([]);
    setVersionsPage(1);
    setDetails(buildFallbackProjectDetails(project));

    fetchProjectDetails(project)
      .then((res) => {
        if (!cancelled) {
          setDetails(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [project]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (channelRef.current && !channelRef.current.contains(e.target as Node)) {
        setChannelMenuOpen(false);
      }
      if (versionRef.current && !versionRef.current.contains(e.target as Node)) {
        setVersionMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Keyboard shortcut: pressing "i" installs the current project into the selected server
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'i' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (details.project.tab === 'serverpacks') {
          onInstallServerPack(details.project);
        } else if (targetServer) {
          onInstallProject(targetServer.id, details.project);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [details.project, targetServer, onInstallProject, onInstallServerPack]);

  const installed = isCatalogProjectInstalled(
    details.project,
    servers,
    targetServer,
  );
  const matchedServer =
    details.project.tab === 'serverpacks'
      ? servers.find(
          (s) =>
            s.name.trim().toLowerCase() ===
            details.project.name.trim().toLowerCase(),
        )
      : null;

  const allAvailableVersions = useMemo(() => {
    const set = new Set<string>();
    for (const v of details.versions) {
      for (const gv of v.gameVersions) set.add(gv);
    }
    return Array.from(set);
  }, [details.versions]);

  const filteredVersionOptions = useMemo(() => {
    const q = versionFilterSearch.trim().toLowerCase();
    return allAvailableVersions.filter(
      (gv) => !q || gv.toLowerCase().includes(q),
    );
  }, [allAvailableVersions, versionFilterSearch]);

  const filteredVersions = useMemo(() => {
    return details.versions.filter((v) => {
      if (
        selectedChannels.length > 0 &&
        !selectedChannels.includes(v.versionType)
      ) {
        return false;
      }
      if (
        selectedGameVersions.length > 0 &&
        !selectedGameVersions.some((gv) => v.gameVersions.includes(gv))
      ) {
        return false;
      }
      return true;
    });
  }, [details.versions, selectedChannels, selectedGameVersions]);

  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredVersions.length / perPage));
  const safePage = Math.min(versionsPage, totalPages);
  const paginatedVersions = filteredVersions.slice(
    (safePage - 1) * perPage,
    safePage * perPage,
  );

  const sourcePlatform = details.project.source ?? 'modrinth';

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 overflow-y-auto lg:overflow-hidden bg-[#16181c]">
      {/* Main left content */}
      <div className="flex-1 flex flex-col min-w-0 lg:overflow-y-auto p-3.5 sm:p-6 gap-5">
        {/* Photo 6: Project Header */}
        <section className="shrink-0 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            {details.project.iconUrl ? (
              <img
                src={details.project.iconUrl}
                alt={details.project.name}
                className="w-[76px] h-[76px] rounded-2xl border border-white/10 object-cover shrink-0 bg-[#22252b]"
              />
            ) : (
              <div
                style={{ backgroundColor: details.project.iconBg }}
                className="w-[76px] h-[76px] rounded-2xl border border-white/10 flex items-center justify-center text-3xl shrink-0 shadow-inner select-none"
              >
                {details.project.iconEmoji}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  {details.project.name}
                </h1>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                    sourcePlatform === 'curseforge'
                      ? 'bg-[#3b2519] border-[#f16436]/40 text-[#ff8b5e]'
                      : 'bg-[#193826] border-[#1bd96a]/35 text-[#2ee67a]'
                  }`}
                >
                  {sourcePlatform === 'curseforge' ? 'CurseForge' : 'Modrinth'}
                </span>
              </div>

              <p className="text-sm text-slate-300 leading-snug max-w-3xl">
                {details.project.description}
              </p>

              {/* Stats + Clickable Tags (Photo 6 & 8) */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 pt-0.5">
                <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  {details.project.downloadsLabel} скачиваний
                </span>
                <span className="text-slate-600">•</span>
                <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                  <Heart className="w-3.5 h-3.5 text-slate-400" />
                  {details.project.likesCount.toLocaleString('ru-RU')}{' '}
                  {pluralizeFollowers(details.project.likesCount)}
                </span>
                <span className="text-slate-600">•</span>
                {details.project.categories.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSelectTag(tag)}
                    title={`Фильтровать по тегу "${tag}"`}
                    className="px-2.5 py-0.5 rounded-full bg-[#242730] hover:bg-[#313644] border border-[#323744] text-[11px] font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Install CTA + Menu (Photo 6) */}
          <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
            <div className="flex items-center gap-2">
              {installed ? (
                <button
                  type="button"
                  onClick={() => {
                    if (matchedServer) onSelectServer(matchedServer.id);
                  }}
                  className="h-10 px-5 rounded-xl bg-[#22342a] hover:bg-[#294034] border border-[#2f5d42] text-sm font-bold text-[#6ce89d] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{matchedServer ? 'Открыть сервер' : 'Установлен'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={details.project.tab !== 'serverpacks' && !targetServer}
                  onClick={() => {
                    if (details.project.tab === 'serverpacks') {
                      onInstallServerPack(details.project);
                    } else if (targetServer) {
                      onInstallProject(targetServer.id, details.project);
                    }
                  }}
                  style={{ backgroundColor: accentColor }}
                  title="Установить сразу в выбранный сервер (клавиша I)"
                  className="h-10 px-5 rounded-xl text-sm font-bold text-[#14171a] inline-flex items-center gap-2 hover:brightness-105 transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Установить</span>
                  <kbd className="ml-1 px-1.5 py-0.5 text-[10px] font-mono rounded bg-black/20 text-[#14171a]">
                    I
                  </kbd>
                </button>
              )}

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="Действия проекта"
                  className="w-10 h-10 rounded-full bg-[#24272f] hover:bg-[#2e323d] border border-[#343945] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <MoreVertical className="w-4.5 h-4.5" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-[#24272f] border border-[#363b47] rounded-xl shadow-2xl py-1.5 z-50">
                    <button
                      type="button"
                      onClick={() => {
                        const url =
                          details.project.externalUrl ||
                          `https://modrinth.com/mod/${details.project.slug || details.project.name}`;
                        navigator.clipboard?.writeText(url).catch(() => {});
                        onToast('Ссылка на проект скопирована');
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#313642] flex items-center gap-2 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Копировать ссылку</span>
                    </button>
                    {details.project.externalUrl && (
                      <a
                        href={details.project.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setMenuOpen(false)}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#313642] flex items-center gap-2"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Открыть на{' '}
                          {sourcePlatform === 'curseforge'
                            ? 'CurseForge'
                            : 'Modrinth'}
                        </span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {details.project.tab !== 'serverpacks' && servers.length > 0 && (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <span>Сервер:</span>
                <select
                  value={targetServer?.id ?? ''}
                  onChange={(e) => onSelectTargetServer(e.target.value)}
                  aria-label="Целевой сервер для установки"
                  className="h-7 px-2 rounded-lg bg-[#22252b] border border-[#323642] text-[11px] font-medium text-slate-200 focus:outline-none cursor-pointer"
                >
                  {servers.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name} ({srv.core} {srv.mcVersion})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </section>

        {/* Photo 6 & 9: Sub-tabs pill bar (Описание | Версии | Галерея) */}
        <nav
          aria-label="Разделы проекта"
          className="shrink-0 flex items-center gap-1 p-1 bg-[#22252b] border border-[#2f343f] rounded-full w-fit max-w-full overflow-x-auto"
        >
          {(
            [
              ['description', 'Описание'],
              ['versions', 'Версии'],
              ['gallery', 'Галерея'],
            ] as const
          ).map(([id, label]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1d4c32] text-[#2ee67a]'
                    : 'text-slate-300 hover:text-white hover:bg-[#2a2e37]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        {/* Tab 1: Описание */}
        {activeTab === 'description' && (
          <div className="bg-[#1b1d22] border border-[#2a2e37] rounded-xl p-5 space-y-4 min-h-[320px]">
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Загрузка описания и версий...</span>
              </div>
            )}

            {details.gallery.length > 0 && (
              <img
                src={details.gallery[0].url}
                alt={details.gallery[0].title || details.project.name}
                className="w-full max-h-[320px] object-cover rounded-xl border border-[#2d313b]"
              />
            )}

            {renderSafeMarkdown(details.body)}
          </div>
        )}

        {/* Tab 2: Версии (Photos 9 & 10) */}
        {activeTab === 'versions' && (
          <div className="space-y-3 min-h-[320px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-slate-400 mr-1" />

                {/* Канал popover (Photo 10) */}
                <div className="relative" ref={channelRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setChannelMenuOpen((v) => !v);
                      setVersionMenuOpen(false);
                    }}
                    aria-expanded={channelMenuOpen}
                    className={`h-8 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      channelMenuOpen || selectedChannels.length > 0
                        ? 'bg-[#282c34] border-[#4b5262] text-white'
                        : 'bg-[#22252b] border-[#303540] text-slate-200 hover:border-[#434957]'
                    }`}
                  >
                    <span>
                      Канал
                      {selectedChannels.length > 0
                        ? ` (${selectedChannels.length})`
                        : ''}
                    </span>
                    {channelMenuOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>

                  {channelMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Фильтр каналов версий"
                      className="absolute left-0 mt-1.5 w-44 bg-[#2c3037] border border-[#3e434e] rounded-2xl shadow-2xl overflow-hidden z-40"
                    >
                      <div className="px-3.5 py-2 border-b border-[#3a3f4a] flex items-center justify-between text-[11px] text-slate-400">
                        <span>Выбрано: {selectedChannels.length}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setVersionsPage(1);
                            setSelectedChannels([]);
                          }}
                          className="hover:text-white cursor-pointer"
                        >
                          Сбросить
                        </button>
                      </div>
                      <div className="py-1">
                        {(['release', 'beta', 'alpha'] as const).map((ch) => {
                          const active = selectedChannels.includes(ch);
                          return (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => {
                                setVersionsPage(1);
                                setSelectedChannels((prev) =>
                                  prev.includes(ch)
                                    ? prev.filter((x) => x !== ch)
                                    : [...prev, ch],
                                );
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between cursor-pointer ${
                                active
                                  ? 'bg-[#1d4c32] text-[#2ee67a]'
                                  : 'text-slate-200 hover:bg-[#353a43]'
                              }`}
                            >
                              <span>{CHANNEL_BADGE[ch].label}</span>
                              {active && <Check className="w-3.5 h-3.5" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Версия игры popover (Photo 9) */}
                <div className="relative" ref={versionRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setVersionMenuOpen((v) => !v);
                      setChannelMenuOpen(false);
                    }}
                    aria-expanded={versionMenuOpen}
                    className={`h-8 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      versionMenuOpen || selectedGameVersions.length > 0
                        ? 'bg-[#282c34] border-[#4b5262] text-white'
                        : 'bg-[#22252b] border-[#303540] text-slate-200 hover:border-[#434957]'
                    }`}
                  >
                    <span>
                      Версия игры
                      {selectedGameVersions.length > 0
                        ? ` (${selectedGameVersions.length})`
                        : ''}
                    </span>
                    {versionMenuOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>

                  {versionMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Фильтр версий игры"
                      className="absolute left-0 mt-1.5 w-56 bg-[#2c3037] border border-[#3e434e] rounded-2xl shadow-2xl overflow-hidden z-40"
                    >
                      <div className="p-2 border-b border-[#3a3f4a]">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={versionFilterSearch}
                            onChange={(e) => setVersionFilterSearch(e.target.value)}
                            placeholder="Поиск версии..."
                            className="w-full h-8 pl-8 pr-2.5 rounded-xl bg-[#22252b] border border-[#1bd96a] text-xs text-white placeholder:text-slate-400 focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="px-3.5 py-1.5 border-b border-[#3a3f4a] flex items-center justify-between text-[11px] text-slate-400">
                        <span>Выбрано: {selectedGameVersions.length}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setVersionsPage(1);
                            setSelectedGameVersions([]);
                          }}
                          className="hover:text-white cursor-pointer"
                        >
                          Сбросить
                        </button>
                      </div>
                      <div className="max-h-56 overflow-y-auto py-1">
                        {filteredVersionOptions.map((gv) => {
                          const active = selectedGameVersions.includes(gv);
                          return (
                            <button
                              key={gv}
                              type="button"
                              onClick={() => {
                                setVersionsPage(1);
                                setSelectedGameVersions((prev) =>
                                  prev.includes(gv)
                                    ? prev.filter((x) => x !== gv)
                                    : [...prev, gv],
                                );
                              }}
                              className={`w-full px-3.5 py-1.5 text-left text-xs font-mono flex items-center justify-between cursor-pointer ${
                                active
                                  ? 'bg-[#1d4c32] text-[#2ee67a]'
                                  : 'text-slate-200 hover:bg-[#353a43]'
                              }`}
                            >
                              <span>{gv}</span>
                              {active && <Check className="w-3.5 h-3.5" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Pagination */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setVersionsPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setVersionsPage(pNum)}
                    className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center cursor-pointer tabular-nums ${
                      pNum === safePage
                        ? 'text-[#14171a]'
                        : 'text-slate-300 hover:bg-[#262a33]'
                    }`}
                    style={
                      pNum === safePage ? { backgroundColor: accentColor } : undefined
                    }
                  >
                    {pNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setVersionsPage((p) => Math.min(totalPages, p + 1))
                  }
                  className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Versions Table (Photos 9 & 10) */}
            <div className="bg-[#1b1d22] border border-[#2a2e37] rounded-xl overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#2a2e37] text-xs font-medium text-slate-400">
                    <th className="px-4 py-2.5">Версия</th>
                    <th className="px-3 py-2.5">Версия игры</th>
                    <th className="px-3 py-2.5">Платформа</th>
                    <th className="px-3 py-2.5">Опубликовано</th>
                    <th className="px-3 py-2.5">Скачивания</th>
                    <th className="px-4 py-2.5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252830]">
                  {paginatedVersions.map((ver) => {
                    const badge = CHANNEL_BADGE[ver.versionType];
                    return (
                      <tr
                        key={ver.id}
                        className="hover:bg-[#22252c] transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              title={badge.label}
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${badge.bg} ${badge.text}`}
                            >
                              {badge.letter}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-white truncate max-w-[200px]">
                                {ver.versionNumber}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                                {ver.fileName}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1">
                            {ver.gameVersions.slice(0, 3).map((gv) => (
                              <span
                                key={gv}
                                className="px-2 py-0.5 rounded-md bg-[#262a33] text-xs font-mono text-slate-200"
                              >
                                {gv}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1">
                            {ver.loaders.slice(0, 2).map((ld) => (
                              <span
                                key={ld}
                                className="px-2 py-0.5 rounded-full bg-[#2b261d] border border-amber-500/25 text-amber-200/90 text-[11px] font-semibold"
                              >
                                {ld}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                          {ver.publishedLabel}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300 tabular-nums whitespace-nowrap">
                          {ver.downloadsLabel}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (details.project.tab === 'serverpacks') {
                                  onInstallServerPack({
                                    ...details.project,
                                    version: ver.versionNumber,
                                    fileName: ver.fileName,
                                  });
                                } else if (targetServer) {
                                  onInstallProject(
                                    targetServer.id,
                                    details.project,
                                    ver,
                                  );
                                }
                              }}
                              title={`Установить версию ${ver.versionNumber} на сервер`}
                              aria-label={`Установить версию ${ver.versionNumber}`}
                              className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/15 transition-colors cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            {ver.externalUrl && (
                              <a
                                href={ver.externalUrl}
                                target="_blank"
                                rel="noreferrer"
                                title="Открыть страницу версии"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#2c303a] transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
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
        )}

        {/* Tab 3: Галерея */}
        {activeTab === 'gallery' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-h-[320px] content-start">
            {details.gallery.length === 0 ? (
              <div className="col-span-full bg-[#1b1d22] border border-[#2a2e37] rounded-xl p-10 text-center text-sm text-slate-400">
                <ImageIcon className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                Для этого проекта пока нет скриншотов в галерее.
              </div>
            ) : (
              details.gallery.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setLightboxImage(img.url)}
                  className="bg-[#1b1d22] border border-[#2a2e37] hover:border-[#434957] rounded-xl overflow-hidden text-left transition-colors cursor-pointer"
                >
                  <img
                    src={img.url}
                    alt={img.title || `Скриншот ${i + 1}`}
                    className="w-full h-48 object-cover"
                  />
                  {(img.title || img.description) && (
                    <div className="p-3">
                      {img.title && (
                        <div className="text-sm font-semibold text-white">
                          {img.title}
                        </div>
                      )}
                      {img.description && (
                        <div className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                          {img.description}
                        </div>
                      )}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Photo 6: Right Project Details Sidebar (Ad-free) */}
      <aside
        aria-label="Сведения о проекте"
        className="w-full lg:w-[260px] xl:w-[285px] bg-[#1a1c21] border-t lg:border-t-0 lg:border-l border-[#2a2d35] p-4 flex flex-col gap-5 lg:overflow-y-auto shrink-0"
      >
        {(details.discordUrl || details.donateUrl || details.sourceUrl) && (
          <div className="space-y-2 pb-4 border-b border-[#272a33]">
            {details.discordUrl && (
              <a
                href={details.discordUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white"
              >
                <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                <span>Вступить в Discord</span>
                <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
              </a>
            )}
            {details.donateUrl && (
              <a
                href={details.donateUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white"
              >
                <Heart className="w-3.5 h-3.5 text-slate-400" />
                <span>Поддержать</span>
                <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
              </a>
            )}
            {details.sourceUrl && (
              <a
                href={details.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                <span>Страница проекта</span>
                <ExternalLink className="w-3 h-3 text-slate-500 ml-auto" />
              </a>
            )}
          </div>
        )}

        {/* Теги */}
        <div className="space-y-2.5 pb-4 border-b border-[#272a33]">
          <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-slate-400" />
            <span>Теги</span>
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {details.project.categories.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectTag(tag)}
                className="px-2.5 py-1 rounded-full bg-[#242730] hover:bg-[#313644] border border-[#323744] text-[11px] font-medium text-slate-200 hover:text-white cursor-pointer"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Авторы (clickable -> Author page!) */}
        <div className="space-y-2.5 pb-4 border-b border-[#272a33]">
          <h3 className="text-xs font-bold text-white">Авторы</h3>
          <div className="space-y-2">
            {details.members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  onOpenAuthor(
                    m.username,
                    details.project.organizationId || m.username,
                    sourcePlatform,
                  )
                }
                className="w-full flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[#242832] text-left transition-colors cursor-pointer group"
              >
                {m.avatarUrl ? (
                  <img
                    src={m.avatarUrl}
                    alt={m.username}
                    className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#2b303a] flex items-center justify-center text-xs font-bold text-white shrink-0">
                    {m.username.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white group-hover:underline truncate">
                    {m.username}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {m.role}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Сведения */}
        <div className="space-y-2 text-xs text-slate-300">
          <h3 className="text-xs font-bold text-white mb-2">Сведения</h3>
          <div className="flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-400">Лицензия</span>
            <span className="text-sky-400 font-medium truncate ml-auto">
              {details.license}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-400">Размещён</span>
            <span className="text-slate-200 ml-auto">{details.publishedLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-400">Обновлён</span>
            <span className="text-slate-200 ml-auto">{details.updatedLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-400">Источник</span>
            <span className="text-slate-200 ml-auto">
              {sourcePlatform === 'curseforge' ? 'CurseForge' : 'Modrinth'}
            </span>
          </div>
        </div>
      </aside>

      {/* Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-6"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#24272f] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Увеличенный скриншот"
            className="max-w-full max-h-full rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
