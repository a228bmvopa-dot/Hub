import type {
  CatalogAuthorProfile,
  CatalogEnvironment,
  CatalogProject,
  CatalogProjectDetails,
  CatalogProjectVersion,
  CatalogTab,
  CatalogTeamMember,
  ServerCore,
} from '../types/server';

export const MODRINTH_TO_RU_CATEGORY: Record<string, string> = {
  adventure: 'Приключения',
  combat: 'Бой',
  challenging: 'Испытания',
  cursed: 'Странные',
  decoration: 'Оформление',
  economy: 'Экономика',
  equipment: 'Снаряжение',
  fantasy: 'Фэнтези',
  food: 'Еда',
  'game-mechanics': 'Механики',
  library: 'Библиотеки',
  lightweight: 'Легковесные',
  magic: 'Магия',
  management: 'Управление',
  minigame: 'Мини-игры',
  mobs: 'Мобы',
  modded: 'Модовые',
  multiplayer: 'Сетевая игра',
  optimization: 'Оптимизация',
  quests: 'Квесты',
  realistic: 'Реализм',
  'semi-realistic': 'Полуреализм',
  simplistic: 'Простые',
  social: 'Социальные',
  storage: 'Хранение',
  technology: 'Технологии',
  themed: 'Тематические',
  transportation: 'Транспорт',
  tweaks: 'Улучшения',
  utility: 'Утилиты',
  'vanilla-like': 'Ванильный вид',
  'world-generation': 'Генерация мира',
  cartoon: 'Мультяшные',
};

export const RU_TO_MODRINTH_CATEGORY: Record<string, string> = Object.fromEntries(
  Object.entries(MODRINTH_TO_RU_CATEGORY).map(([en, ru]) => [ru, en]),
);

const TAB_TO_MODRINTH_TYPE: Record<CatalogTab, string> = {
  serverpacks: 'modpack',
  mods: 'mod',
  resourcepacks: 'resourcepack',
  datapacks: 'datapack',
  shaders: 'shader',
  plugins: 'plugin',
};

const MODRINTH_TYPE_TO_TAB: Record<string, CatalogTab> = {
  modpack: 'serverpacks',
  mod: 'mods',
  resourcepack: 'resourcepacks',
  datapack: 'datapacks',
  shader: 'shaders',
  plugin: 'plugins',
};

const KNOWN_LOADERS: ServerCore[] = [
  'Fabric',
  'Forge',
  'NeoForge',
  'Quilt',
  'Paper',
  'Vanilla',
];

const LOADER_NORMALIZE: Record<string, ServerCore> = {
  fabric: 'Fabric',
  forge: 'Forge',
  neoforge: 'NeoForge',
  quilt: 'Quilt',
  paper: 'Paper',
  purpur: 'Paper',
  spigot: 'Paper',
  bukkit: 'Paper',
  folia: 'Paper',
  minecraft: 'Vanilla',
  datapack: 'Vanilla',
};

export function tabToModrinthType(tab: CatalogTab): string {
  return TAB_TO_MODRINTH_TYPE[tab] ?? 'mod';
}

export function modrinthTypeToTab(type: string): CatalogTab {
  return MODRINTH_TYPE_TO_TAB[type] ?? 'mods';
}

export function formatCompactRu(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '0';
  if (num >= 1_000_000) {
    const val = (num / 1_000_000).toFixed(2).replace('.', ',');
    return `${val} млн`;
  }
  if (num >= 1_000) {
    const val = (num / 1_000).toFixed(1).replace('.', ',');
    return `${val} тыс.`;
  }
  return num.toLocaleString('ru-RU');
}

export function formatRelativeDaysRu(isoDate?: string | null): {
  daysAgo: number;
  label: string;
} {
  if (!isoDate) return { daysAgo: 7, label: 'недавно' };
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return { daysAgo: 7, label: 'недавно' };
  const diffMs = Math.max(0, Date.now() - ts);
  const days = Math.floor(diffMs / 86_400_000);
  if (days === 0) return { daysAgo: 0, label: 'сегодня' };
  if (days === 1) return { daysAgo: 1, label: 'вчера' };
  if (days < 7) {
    const mod10 = days % 10;
    const mod100 = days % 100;
    const suffix =
      mod10 === 1 && mod100 !== 11
        ? 'день назад'
        : mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)
          ? 'дня назад'
          : 'дней назад';
    return { daysAgo: days, label: `${days} ${suffix}` };
  }
  if (days < 30) {
    const weeks = Math.max(1, Math.floor(days / 7));
    const suffix = weeks === 1 ? 'неделю назад' : weeks < 5 ? 'недели назад' : 'недель назад';
    return { daysAgo: days, label: `${weeks} ${suffix}` };
  }
  if (days < 365) {
    const months = Math.max(1, Math.floor(days / 30));
    const suffix = months === 1 ? 'месяц назад' : months < 5 ? 'месяца назад' : 'месяцев назад';
    return { daysAgo: days, label: `${months} ${suffix}` };
  }
  const years = Math.max(1, Math.floor(days / 365));
  const suffix = years === 1 ? 'год назад' : years < 5 ? 'года назад' : 'лет назад';
  return { daysAgo: days, label: `${years} ${suffix}` };
}

export function mapModrinthEnvironment(
  clientSide?: string,
  serverSide?: string,
): CatalogEnvironment {
  if (serverSide === 'unsupported' || clientSide === 'required' && serverSide === 'optional') {
    return 'Клиент';
  }
  if (clientSide === 'unsupported') {
    return 'Сервер';
  }
  return 'Клиент и сервер';
}

export function mapCategoriesToRu(rawCategories: string[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const cat of rawCategories) {
    const lower = cat.toLowerCase();
    if (LOADER_NORMALIZE[lower] || lower === 'iris' || lower === 'optifine' || lower === 'canvas') {
      continue;
    }
    const mapped = MODRINTH_TO_RU_CATEGORY[lower];
    if (mapped && !seen.has(mapped)) {
      seen.add(mapped);
      out.push(mapped);
    }
  }
  return out.slice(0, 4);
}

export function mapLoaders(rawCategories: string[] = []): ServerCore[] {
  const set = new Set<ServerCore>();
  for (const c of rawCategories) {
    const norm = LOADER_NORMALIZE[c.toLowerCase()];
    if (norm && KNOWN_LOADERS.includes(norm)) {
      set.add(norm);
    }
  }
  return Array.from(set);
}

export function mapShaderLoaders(rawCategories: string[] = []): string[] {
  const out: string[] = [];
  for (const c of rawCategories) {
    const low = c.toLowerCase();
    if (low === 'iris' && !out.includes('Iris')) out.push('Iris');
    if (low === 'optifine' && !out.includes('OptiFine')) out.push('OptiFine');
    if (low === 'canvas' && !out.includes('Canvas')) out.push('Canvas');
    if (low === 'vanilla' && !out.includes('Ванильный шейдер')) {
      out.push('Ванильный шейдер');
    }
  }
  return out;
}

export interface RawModrinthHit {
  project_id: string;
  project_type: string;
  slug: string;
  author: string;
  author_id?: string;
  organization?: string;
  organization_id?: string;
  title: string;
  description: string;
  categories?: string[];
  display_categories?: string[];
  versions?: string[];
  downloads: number;
  follows: number;
  icon_url?: string;
  date_created?: string;
  date_modified?: string;
  latest_version?: string;
  license?: string;
  client_side?: string;
  server_side?: string;
  color?: number;
  gallery?: string[];
}

export function modrinthHitToCatalogProject(
  hit: RawModrinthHit,
  overrideTab?: CatalogTab,
): CatalogProject {
  const tab = overrideTab ?? modrinthTypeToTab(hit.project_type);
  const rawCats = hit.display_categories ?? hit.categories ?? [];
  const loaders = mapLoaders(hit.categories ?? rawCats);
  const shaderLoaders = tab === 'shaders' ? mapShaderLoaders(hit.categories ?? rawCats) : undefined;
  const updated = formatRelativeDaysRu(hit.date_modified);
  const published = formatRelativeDaysRu(hit.date_created);
  const gameVersions = (hit.versions ?? []).slice(-12).reverse();
  const safeLoaders: ServerCore[] = loaders.length > 0 ? loaders : ['Fabric'];
  const bgColor =
    typeof hit.color === 'number'
      ? `#${hit.color.toString(16).padStart(6, '0')}`
      : '#262932';

  const slug = hit.slug || hit.project_id;
  const modCategory =
    tab === 'plugins' ? 'plugin' : tab === 'datapacks' || tab === 'resourcepacks' || tab === 'shaders' ? 'datapack' : 'mod';

  return {
    id: `mr-${hit.project_id}`,
    source: 'modrinth',
    slug,
    tab,
    name: hit.title,
    author: hit.organization || hit.author || 'Modrinth Creator',
    authorId: hit.organization_id || hit.author_id || hit.author,
    organizationId: hit.organization_id,
    organizationName: hit.organization,
    description: hit.description || '',
    iconBg: bgColor,
    iconEmoji: tab === 'shaders' ? '✨' : tab === 'resourcepacks' ? '🎨' : tab === 'serverpacks' ? '📦' : '🧩',
    iconId: 'emerald:cube',
    iconUrl: hit.icon_url || undefined,
    environment: mapModrinthEnvironment(hit.client_side, hit.server_side),
    categories: mapCategoriesToRu(rawCats),
    loaders: safeLoaders,
    shaderLoaders,
    gameVersions,
    downloadsCount: hit.downloads ?? 0,
    downloadsLabel: formatCompactRu(hit.downloads ?? 0),
    likesCount: hit.follows ?? 0,
    updatedDaysAgo: updated.daysAgo,
    publishedDaysAgo: published.daysAgo,
    updatedAtLabel: updated.label,
    publishedAtLabel: published.label,
    version: hit.latest_version || 'latest',
    fileName: `${slug}-${hit.latest_version || 'latest'}.${tab === 'serverpacks' ? 'mrpack' : tab === 'resourcepacks' || tab === 'shaders' || tab === 'datapacks' ? 'zip' : 'jar'}`,
    sizeKb: tab === 'serverpacks' ? 24500 : 840,
    externalUrl: `https://modrinth.com/${tabToModrinthType(tab)}/${slug}`,
    licenseId: hit.license || 'MIT',
    openSource: Boolean(hit.license && hit.license !== 'LicenseRef-All-Rights-Reserved'),
    defaultCore: safeLoaders[0] ?? 'Fabric',
    defaultMcVersion: gameVersions[0] ?? '1.21.11',
    defaultLoaderVersion: '0.16.10',
    defaultRamMb: 4096,
    defaultMaxPlayers: 20,
    modCategory,
  };
}

export function buildFallbackProjectDetails(project: CatalogProject): CatalogProjectDetails {
  const source: 'modrinth' | 'curseforge' = project.source ?? 'modrinth';
  const versions: CatalogProjectVersion[] = [];
  const mcVers = project.gameVersions.length > 0 ? project.gameVersions : ['1.21.11', '1.21.4', '1.20.4'];
  const loaders =
    project.tab === 'shaders' && project.shaderLoaders?.length
      ? project.shaderLoaders
      : project.loaders.length > 0
        ? project.loaders
        : ['Fabric'];

  mcVers.slice(0, 6).forEach((mc, idx) => {
    const channel: 'release' | 'beta' | 'alpha' =
      idx === 0 ? 'release' : idx === 2 ? 'beta' : idx === 4 ? 'alpha' : 'release';
    const vNum =
      idx === 0
        ? project.version
        : `${project.version.replace(/[^0-9.]/g, '') || '1.0'}.${mc}`;
    versions.push({
      id: `${project.id}-v-${idx}`,
      versionNumber: vNum,
      name: `${project.name} ${vNum}`,
      versionType: channel,
      gameVersions: [mc],
      loaders: [loaders[0] ?? 'Fabric'],
      publishedAt: new Date(Date.now() - (idx + 1) * 86_400_000 * 4).toISOString(),
      publishedLabel: idx === 0 ? project.updatedAtLabel : `${(idx + 1) * 4} дн. назад`,
      downloads: Math.max(1200, Math.round(project.downloadsCount / ((idx + 1) * 4))),
      downloadsLabel: formatCompactRu(Math.max(1200, Math.round(project.downloadsCount / ((idx + 1) * 4)))),
      changelog: `Обновление совместимости с Minecraft ${mc} (${loaders[0] ?? 'Fabric'}) и оптимизация стабильности.`,
      fileName: project.fileName,
      downloadUrl: project.downloadUrl,
      sizeKb: project.sizeKb,
      externalUrl: project.externalUrl,
    });
  });

  const members: CatalogTeamMember[] = [
    {
      id: project.authorId || project.author,
      username: project.author,
      role: project.organizationName ? 'Организация / Owner' : 'Автор',
      avatarUrl: project.iconUrl,
    },
  ];

  const body =
    project.bodyMarkdown ||
    `# ${project.name}\n\n${project.description}\n\n## Особенности\n\n- Полная совместимость с серверами **${loaders.join(', ')}**\n- Поддерживаемые версии Minecraft: ${mcVers.slice(0, 5).join(', ')}\n- Источник каталога: **${source === 'curseforge' ? 'CurseForge' : 'Modrinth'}**\n- Установка в один клик напрямую на ваш локальный сервер без ручного копирования архивов.`;

  return {
    project,
    body,
    license: project.licenseId || (source === 'curseforge' ? 'All Rights Reserved / MIT' : 'MIT'),
    publishedLabel: project.publishedAtLabel || '1 год назад',
    updatedLabel: project.updatedAtLabel,
    discordUrl: project.discordUrl,
    donateUrl: project.donateUrl,
    sourceUrl: project.externalUrl,
    members,
    versions,
    gallery: project.gallery ?? [],
  };
}

export function buildFallbackAuthorProfile(
  authorName: string,
  allProjects: CatalogProject[],
  sourceHint?: 'modrinth' | 'curseforge',
): CatalogAuthorProfile {
  const lower = authorName.trim().toLowerCase();
  const seenIds = new Set<string>();
  const matched: CatalogProject[] = [];
  for (const p of allProjects) {
    if (
      p.author.toLowerCase() === lower ||
      (p.organizationName ?? '').toLowerCase() === lower
    ) {
      if (!seenIds.has(p.id)) {
        seenIds.add(p.id);
        matched.push(p);
      }
    }
  }
  const first = matched[0];
  const totalDownloads = matched.reduce((sum, p) => sum + p.downloadsCount, 0);
  const src = sourceHint ?? first?.source ?? 'modrinth';

  return {
    id: first?.authorId || authorName,
    slug: authorName.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
    name: authorName,
    isOrganization: Boolean(first?.organizationName || matched.length > 1),
    bio: `Проекты и сборки от ${authorName} (${src === 'curseforge' ? 'CurseForge' : 'Modrinth'}).`,
    avatarUrl: first?.iconUrl,
    totalDownloadsLabel: formatCompactRu(totalDownloads),
    externalUrl:
      src === 'curseforge'
        ? `https://www.curseforge.com/members/${encodeURIComponent(authorName)}/projects`
        : `https://modrinth.com/user/${encodeURIComponent(authorName)}`,
    source: src,
    members: [
      {
        id: authorName,
        username: authorName,
        role: 'Owner',
        avatarUrl: first?.iconUrl,
      },
    ],
    projects: matched,
  };
}
