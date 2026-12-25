import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Clock,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  MoreVertical,
  Package,
  Plus,
  User,
  Users,
} from 'lucide-react';
import type {
  CatalogAuthorProfile,
  CatalogProject,
  CatalogTab,
  ProjectSourcePlatform,
  ServerInstance,
} from '../types/server';
import { fetchAuthorProfile } from '../utils/catalogApi';
import { buildFallbackAuthorProfile } from '../utils/catalogAdapters';
import { isCatalogProjectInstalled } from '../utils/serverLogic';

interface AuthorProfileViewProps {
  authorName: string;
  authorId?: string;
  sourceHint?: ProjectSourcePlatform;
  knownProjects: CatalogProject[];
  servers: ServerInstance[];
  selectedServerId: string;
  accentColor: string;
  onOpenProject: (project: CatalogProject) => void;
  onInstallMod: (serverId: string, project: CatalogProject) => void;
  onInstallServerPack: (project: CatalogProject) => void;
  onSelectServer: (serverId: string) => void;
  onSelectTag: (tag: string) => void;
  onToast: (msg: string) => void;
}

const AUTHOR_FILTER_TABS: { id: 'all' | CatalogTab; label: string }[] = [
  { id: 'all', label: 'Всё' },
  { id: 'resourcepacks', label: 'Наборы ресурсов' },
  { id: 'serverpacks', label: 'Сборки' },
  { id: 'mods', label: 'Моды' },
  { id: 'shaders', label: 'Шейдеры' },
  { id: 'plugins', label: 'Плагины' },
  { id: 'datapacks', label: 'Датапаки' },
];

export function AuthorProfileView({
  authorName,
  authorId,
  sourceHint,
  knownProjects,
  servers,
  selectedServerId,
  accentColor,
  onOpenProject,
  onInstallMod,
  onInstallServerPack,
  onSelectServer,
  onSelectTag,
  onToast,
}: AuthorProfileViewProps) {
  const [profile, setProfile] = useState<CatalogAuthorProfile>(() =>
    buildFallbackAuthorProfile(authorName, knownProjects, sourceHint),
  );
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<'all' | CatalogTab>('all');
  const [menuOpen, setMenuOpen] = useState(false);

  const selectedServer = useMemo(
    () => servers.find((s) => s.id === selectedServerId) ?? servers[0] ?? null,
    [servers, selectedServerId],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFilterTab('all');
    setProfile(buildFallbackAuthorProfile(authorName, knownProjects, sourceHint));

    fetchAuthorProfile(authorName, authorId, sourceHint, knownProjects)
      .then((res) => {
        if (!cancelled) {
          setProfile(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authorName, authorId, sourceHint, knownProjects]);

  const availableTabs = useMemo(() => {
    const present = new Set(profile.projects.map((p) => p.tab));
    return AUTHOR_FILTER_TABS.filter(
      (t) => t.id === 'all' || present.has(t.id),
    );
  }, [profile.projects]);

  const visibleProjects = useMemo(() => {
    if (filterTab === 'all') return profile.projects;
    return profile.projects.filter((p) => p.tab === filterTab);
  }, [profile.projects, filterTab]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#16181c] p-3.5 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Photo 4: Organization / Author Header */}
        <section className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                className="w-[76px] h-[76px] rounded-2xl border border-white/10 object-cover shrink-0 bg-[#22252b]"
              />
            ) : (
              <div className="w-[76px] h-[76px] rounded-2xl bg-[#272b34] border border-white/10 flex items-center justify-center text-2xl font-bold text-white shrink-0">
                {profile.name.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  {profile.name}
                </h1>
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#242730] border border-[#323744] text-slate-300">
                  {profile.isOrganization ? (
                    <>
                      <Building2 className="w-3.5 h-3.5" />
                      <span>Организация</span>
                    </>
                  ) : (
                    <>
                      <User className="w-3.5 h-3.5" />
                      <span>Автор</span>
                    </>
                  )}
                </span>
              </div>

              <p className="text-sm text-slate-300 max-w-2xl">{profile.bio}</p>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 pt-0.5 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  {profile.members.length} участника
                </span>
                <span className="text-slate-600">•</span>
                <span className="inline-flex items-center gap-1">
                  <Package className="w-3.5 h-3.5 text-slate-400" />
                  {profile.projects.length} проекты
                </span>
                <span className="text-slate-600">•</span>
                <span className="inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  {profile.totalDownloadsLabel} скачивания
                </span>
              </div>
            </div>
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Действия автора"
              className="w-9 h-9 rounded-full bg-[#24272f] hover:bg-[#2f333e] border border-[#343945] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-[#24272f] border border-[#363b47] rounded-xl shadow-2xl py-1.5 z-50">
                {profile.externalUrl && (
                  <a
                    href={profile.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#313642] flex items-center gap-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                    <span>Открыть профиль</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (profile.externalUrl) {
                      navigator.clipboard?.writeText(profile.externalUrl).catch(() => {});
                    }
                    onToast('Ссылка на автора скопирована');
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#313642] flex items-center gap-2 cursor-pointer"
                >
                  <span>Копировать ссылку</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Filter pills */}
        <div className="flex items-center gap-1.5 p-1 bg-[#22252b] border border-[#2f343f] rounded-2xl sm:rounded-full w-fit max-w-full overflow-x-auto">
          {availableTabs.map((t) => {
            const active = filterTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterTab(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2c313b] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-[#2a2e37]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Photo 4: Projects list (left) + Members panel (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 items-start">
          <div className="space-y-3">
            {loading && visibleProjects.length === 0 && (
              <div className="bg-[#1b1d22] border border-[#2a2e37] rounded-xl p-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Загружаем проекты автора...</span>
              </div>
            )}

            {visibleProjects.map((project) => {
              const installed = isCatalogProjectInstalled(
                project,
                servers,
                selectedServer,
              );
              const matchedServer =
                project.tab === 'serverpacks'
                  ? servers.find(
                      (s) =>
                        s.name.trim().toLowerCase() ===
                        project.name.trim().toLowerCase(),
                    )
                  : null;

              return (
                <article
                  key={project.id}
                  onClick={() => onOpenProject(project)}
                  className="group bg-[#1b1d22] hover:bg-[#20232a] border border-[#2a2e37] rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {project.iconUrl ? (
                      <img
                        src={project.iconUrl}
                        alt={project.name}
                        className="w-16 h-16 rounded-xl border border-white/10 object-cover shrink-0 bg-[#22252b]"
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: project.iconBg }}
                        className="w-16 h-16 rounded-xl border border-white/10 flex items-center justify-center text-2xl shrink-0"
                      >
                        {project.iconEmoji}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h2 className="text-[15px] font-bold text-white group-hover:underline leading-snug">
                        {project.name}
                      </h2>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed line-clamp-2">
                        {project.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                        {project.categories.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTag(tag);
                            }}
                            className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#242730] hover:bg-[#313644] border border-[#313643] text-slate-300 hover:text-white cursor-pointer"
                          >
                            {tag}
                          </button>
                        ))}
                        {project.loaders.slice(0, 2).map((loader) => (
                          <span
                            key={loader}
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#2b261d] border border-amber-500/25 text-amber-200/90"
                          >
                            {loader}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between self-stretch shrink-0 gap-3 w-full sm:w-auto sm:min-w-[155px] pt-2 sm:pt-0 border-t sm:border-t-0 border-[#262a33]">
                    {installed ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (matchedServer) onSelectServer(matchedServer.id);
                        }}
                        className="h-8 px-3 rounded-xl border bg-[#1e2f26] border-[#2d573e] text-[#6ce89d] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {matchedServer ? 'Открыть сервер' : 'Установлен'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          project.tab !== 'serverpacks' && !selectedServer
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          if (project.tab === 'serverpacks') {
                            onInstallServerPack(project);
                          } else if (selectedServer) {
                            onInstallMod(selectedServer.id, project);
                          }
                        }}
                        style={{ borderColor: accentColor, color: accentColor }}
                        className="h-8 px-3 rounded-xl border bg-transparent hover:bg-emerald-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {project.tab === 'serverpacks'
                            ? 'Установить'
                            : 'Добавить в сервер'}
                        </span>
                      </button>
                    )}

                    <div className="text-right space-y-1 text-xs text-slate-300 tabular-nums">
                      <div className="flex items-center justify-end gap-3">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Download className="w-3.5 h-3.5 text-slate-400" />
                          {project.downloadsLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Heart className="w-3.5 h-3.5 text-slate-400" />
                          {project.likesCount.toLocaleString('ru-RU')}
                        </span>
                      </div>
                      <div className="flex items-center justify-end gap-1 text-[11px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>{project.updatedAtLabel}</span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Photo 4: Members panel */}
          <aside className="bg-[#1b1d22] border border-[#2a2e37] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">Members</h3>
            <div className="space-y-2.5">
              {profile.members.map((m) => (
                <div key={m.id} className="flex items-center gap-2.5">
                  {m.avatarUrl ? (
                    <img
                      src={m.avatarUrl}
                      alt={m.username}
                      className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#2a2e38] flex items-center justify-center text-xs font-bold text-white shrink-0">
                      {m.username.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {m.username}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {m.role}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
