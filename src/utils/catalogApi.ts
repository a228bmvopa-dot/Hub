import { CATALOG_PROJECTS } from '../data/seedData';
import type {
  CatalogAuthorProfile,
  CatalogFilterState,
  CatalogProject,
  CatalogProjectDetails,
  CatalogSourceFilter,
  CatalogTab,
} from '../types/server';
import {
  buildFallbackAuthorProfile,
  buildFallbackProjectDetails,
} from './catalogAdapters';

export interface SearchCatalogResponse {
  projects: CatalogProject[];
  totalModrinth: number;
  totalCurseforge?: number;
  totalHits?: number;
  liveModrinth: boolean;
  liveCurseforge: boolean;
}

function normalizeProjectKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[^a-zа-яё0-9]+/gi, ' ')
    .trim();
}

export function mergeCatalogResults(
  liveModrinth: CatalogProject[],
  liveCurseforge: CatalogProject[],
  localProjects: CatalogProject[],
  sourceFilter: CatalogSourceFilter,
): CatalogProject[] {
  const byTitle = new Map<string, CatalogProject>();
  const orderedKeys: string[] = [];

  const pushMerged = (item: CatalogProject) => {
    const normTitle = normalizeProjectKey(item.name);
    const src = item.source ?? 'modrinth';
    const itemSources = Array.from(new Set(item.sources && item.sources.length > 0 ? item.sources : [src]));
    const existing = byTitle.get(normTitle);
    if (!existing) {
      byTitle.set(normTitle, {
        ...item,
        source: src,
        sources: itemSources,
      });
      orderedKeys.push(normTitle);
      return;
    }

    const mergedSources = Array.from(
      new Set([...(existing.sources ?? [existing.source ?? 'modrinth']), ...itemSources]),
    );
    const mergedIconUrl = existing.iconUrl || item.iconUrl;
    const mergedDownloads = Math.max(existing.downloadsCount, item.downloadsCount);
    const mergedLikes = Math.max(existing.likesCount, item.likesCount);
    const mergedLoaders = Array.from(new Set([...existing.loaders, ...item.loaders]));
    const mergedVersions = Array.from(new Set([...existing.gameVersions, ...item.gameVersions]));

    byTitle.set(normTitle, {
      ...existing,
      iconUrl: mergedIconUrl,
      sources: mergedSources,
      downloadsCount: mergedDownloads,
      downloadsLabel:
        existing.downloadsCount >= item.downloadsCount
          ? existing.downloadsLabel
          : item.downloadsLabel,
      likesCount: mergedLikes,
      loaders: mergedLoaders,
      gameVersions: mergedVersions,
    });
  };

  if (sourceFilter === 'all' || sourceFilter === 'modrinth') {
    for (const mr of liveModrinth) pushMerged(mr);
  }
  if (sourceFilter === 'all' || sourceFilter === 'curseforge') {
    for (const cf of liveCurseforge) pushMerged(cf);
  }
  for (const loc of localProjects) {
    const src = loc.source ?? 'modrinth';
    if (sourceFilter === 'all' || sourceFilter === src) {
      pushMerged(loc);
    }
  }

  return orderedKeys.map((k) => byTitle.get(k)!);
}

export interface CatalogOnlineSearchResult {
  modrinthHits: CatalogProject[];
  curseforgeHits: CatalogProject[];
  totalModrinth: number;
  totalCurseforge: number;
  totalHits: number;
  liveModrinth: boolean;
  liveCurseforge: boolean;
}

const CLIENT_SEARCH_CACHE = new Map<string, { expiresAt: number; data: CatalogOnlineSearchResult }>();
const IN_FLIGHT_SEARCHES = new Map<string, Promise<CatalogOnlineSearchResult>>();
const CLIENT_CACHE_TTL_MS = 180_000;

export function buildCatalogSearchKey(
  filters: Pick<
    CatalogFilterState,
    'tab' | 'source' | 'query' | 'sortBy' | 'gameVersions' | 'loaders' | 'shaderLoaders' | 'categories'
  >,
  limit: number,
  offset = 0,
): string {
  const activeLoaders =
    filters.tab === 'shaders' ? filters.shaderLoaders ?? [] : filters.loaders;
  return JSON.stringify({
    q: filters.query.trim().toLowerCase(),
    tab: filters.tab,
    source: filters.source ?? 'all',
    sort: filters.sortBy,
    limit: Math.min(50, Math.max(10, limit)),
    offset: Math.max(0, offset),
    versions: [...filters.gameVersions].sort(),
    loaders: [...activeLoaders].sort(),
    categories: [...filters.categories].sort(),
  });
}

export function getCachedCatalogSearch(
  filters: CatalogFilterState,
  limit: number,
  offset = 0,
): CatalogOnlineSearchResult | null {
  const key = buildCatalogSearchKey(filters, limit, offset);
  const cached = CLIENT_SEARCH_CACHE.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  return null;
}

export function clearCatalogSearchCache() {
  CLIENT_SEARCH_CACHE.clear();
}

export async function searchCatalogOnline(
  filters: CatalogFilterState,
  limit: number,
  offset = 0,
  signal?: AbortSignal,
): Promise<CatalogOnlineSearchResult> {
  const safeLimit = Math.min(50, Math.max(10, limit));
  const safeOffset = Math.max(0, offset);
  const cacheKey = buildCatalogSearchKey(filters, safeLimit, safeOffset);
  const cached = CLIENT_SEARCH_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const existingInFlight = IN_FLIGHT_SEARCHES.get(cacheKey);
  if (existingInFlight && !signal) {
    return existingInFlight;
  }

  const params = new URLSearchParams({
    q: filters.query.trim(),
    tab: filters.tab,
    source: filters.source ?? 'all',
    sort: filters.sortBy,
    limit: String(safeLimit),
    offset: String(safeOffset),
  });
  if (filters.gameVersions.length > 0) {
    params.set('versions', filters.gameVersions.join(','));
  }
  const activeLoaders =
    filters.tab === 'shaders'
      ? filters.shaderLoaders ?? []
      : filters.loaders;
  if (activeLoaders.length > 0) {
    params.set('loaders', activeLoaders.join(','));
  }
  if (filters.categories.length > 0) {
    params.set('categories', filters.categories.join(','));
  }

  const promise = fetch(`/api/catalog/search?${params.toString()}`, { signal })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Ошибка каталога (${res.status})`);
      }
      const data = (await res.json()) as {
        modrinthHits: CatalogProject[];
        curseforgeHits: CatalogProject[];
        totalModrinth: number;
        totalCurseforge?: number;
        totalHits?: number;
        liveModrinth: boolean;
        liveCurseforge: boolean;
      };
      const totalCurseforge = data.totalCurseforge ?? data.curseforgeHits.length;
      const totalHits = data.totalHits ?? Math.max(data.totalModrinth, totalCurseforge);
      const normalized: CatalogOnlineSearchResult = {
        ...data,
        totalCurseforge,
        totalHits,
      };
      if (normalized.liveModrinth || normalized.liveCurseforge) {
        if (CLIENT_SEARCH_CACHE.size > 60) {
          const firstKey = CLIENT_SEARCH_CACHE.keys().next().value;
          if (firstKey) CLIENT_SEARCH_CACHE.delete(firstKey);
        }
        CLIENT_SEARCH_CACHE.set(cacheKey, {
          expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
          data: normalized,
        });
      }
      return normalized;
    })
    .finally(() => {
      IN_FLIGHT_SEARCHES.delete(cacheKey);
    });

  if (!signal) {
    IN_FLIGHT_SEARCHES.set(cacheKey, promise);
  }
  return promise;
}

export function prefetchCatalogSearch(
  filters: CatalogFilterState,
  limit: number,
  offset = 0,
): void {
  if (getCachedCatalogSearch(filters, limit, offset)) return;
  void searchCatalogOnline(filters, limit, offset).catch(() => {
    // ignore background prefetch failures
  });
}

export async function fetchProjectDetails(
  project: CatalogProject,
): Promise<CatalogProjectDetails> {
  const src = project.source ?? 'modrinth';
  if (project.id.startsWith('mr-') || src === 'modrinth') {
    const slugOrId = project.slug || project.id.replace(/^mr-/, '');
    try {
      const res = await fetch(
        `/api/catalog/project/modrinth/${encodeURIComponent(slugOrId)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as CatalogProjectDetails;
        return {
          ...data,
          project: {
            ...data.project,
            tab: project.tab,
            categories:
              data.project.categories.length > 0
                ? data.project.categories
                : project.categories,
          },
        };
      }
    } catch {
      // fallback below
    }
  } else if (src === 'curseforge' && /^cf-\d+$/.test(project.id)) {
    try {
      const res = await fetch(
        `/api/catalog/project/curseforge/${encodeURIComponent(project.id)}`,
      );
      if (res.ok) {
        return (await res.json()) as CatalogProjectDetails;
      }
    } catch {
      // fallback below
    }
  }

  return buildFallbackProjectDetails(project);
}

export async function fetchAuthorProfile(
  authorName: string,
  authorId: string | undefined,
  sourceHint: 'modrinth' | 'curseforge' | undefined,
  knownProjects: CatalogProject[],
): Promise<CatalogAuthorProfile> {
  const knownMap = new Map<string, CatalogProject>();
  for (const p of knownProjects) knownMap.set(p.id, p);
  for (const p of CATALOG_PROJECTS) {
    if (!knownMap.has(p.id)) knownMap.set(p.id, p);
  }
  const combinedKnown = Array.from(knownMap.values());
  const lookup = authorId || authorName;

  if (sourceHint !== 'curseforge') {
    try {
      const res = await fetch(
        `/api/catalog/author/${encodeURIComponent(lookup)}`,
      );
      if (res.ok) {
        const profile = (await res.json()) as CatalogAuthorProfile;
        if (profile.projects.length === 0) {
          const fallback = buildFallbackAuthorProfile(
            authorName,
            combinedKnown,
            sourceHint,
          );
          return {
            ...profile,
            projects: fallback.projects,
            totalDownloadsLabel:
              fallback.projects.length > 0
                ? fallback.totalDownloadsLabel
                : profile.totalDownloadsLabel,
          };
        }
        return profile;
      }
    } catch {
      // fallback below
    }
  }

  return buildFallbackAuthorProfile(authorName, combinedKnown, sourceHint);
}

export const TAB_SEARCH_LABEL: Record<CatalogTab, string> = {
  serverpacks: 'Поиск сборок',
  mods: 'Поиск модов',
  resourcepacks: 'Поиск наборов ресурсов',
  datapacks: 'Поиск датапаков',
  shaders: 'Поиск шейдеров',
  plugins: 'Поиск плагинов',
};
