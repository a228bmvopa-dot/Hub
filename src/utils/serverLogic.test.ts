import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJvmLaunchArgs,
  buildStandardServerProperties,
  checkModCompatibility,
  createServerFromCatalogProject,
  createServerInstance,
  duplicateServerInstance,
  executeConsoleCommand,
  filterAndSortCatalogProjects,
  filterLogEntries,
  filterMods,
  formatActiveServerSummary,
  formatExactRuDate,
  generateTelemetryTick,
  getWorldDimensions,
  isCoreSupportedForMcVersion,
  isJavaMajorCompatible,
  pluralizeRuBuilds,
  requiredJavaMajorForMcVersion,
  validateServerForm,
} from './serverLogic';
import type { CatalogProject } from '../types/server';

test('validateServerForm catches empty name and invalid port/ram', () => {
  const errors = validateServerForm({ name: '   ', port: 80, ramMb: 256, maxPlayers: 0 });
  assert.ok(errors.name);
  assert.ok(errors.port);
  assert.ok(errors.ramMb);
  assert.ok(errors.maxPlayers);

  const ok = validateServerForm({ name: 'Survival', port: 25565, ramMb: 4096, maxPlayers: 20 });
  assert.deepEqual(ok, {});
});

test('createServerInstance builds Fabric server and supports immediate autoStart', () => {
  const existing = new Set(['sa']);
  const srv = createServerInstance(
    {
      name: 'sa',
      description: 'My Fabric hub',
      core: 'Fabric',
      mcVersion: '1.21.4',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25566,
      maxPlayers: 20,
      iconId: 'sword',
      autoStart: true,
    },
    existing,
    1700000000000,
  );

  assert.equal(srv.id, 'sa-2');
  assert.equal(srv.status, 'stopped');
  assert.equal(srv.core, 'Fabric');
  assert.equal(srv.loaderVersion, '0.16.10');
  assert.equal(srv.mods.length, 1);
  assert.equal(srv.mods[0].name, 'Fabric API');
  assert.ok(srv.logs.length >= 1);
});

test('duplicateServerInstance clones server as stopped with next port', () => {
  const srv = createServerInstance(
    {
      name: 'Alpha',
      description: 'Test',
      core: 'Fabric',
      mcVersion: '1.21.11',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 10,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );

  const clone = duplicateServerInstance(
    srv,
    new Set([srv.id]),
    Date.now(),
    new Set([srv.name.toLowerCase()]),
  );
  assert.equal(clone.name, 'Alpha (1)');
  assert.equal(clone.status, 'stopped');
  assert.equal(clone.port, 25566);
  assert.equal(clone.players.length, 0);

  const clone2 = duplicateServerInstance(
    srv,
    new Set([srv.id, clone.id]),
    Date.now(),
    new Set([srv.name.toLowerCase(), clone.name.toLowerCase()]),
  );
  assert.equal(clone2.name, 'Alpha (2)');
});

test('formatActiveServerSummary shows empty label or active server details', () => {
  const stopped = createServerInstance(
    {
      name: 'Hub1',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.11',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: false,
    },
    new Set(),
  );
  assert.equal(formatActiveServerSummary([stopped]).hasActive, false);
  assert.equal(formatActiveServerSummary([stopped]).primaryLabel, 'Нет активных серверов');

  const running = { ...stopped, status: 'running' as const };
  const summary = formatActiveServerSummary([running]);
  assert.equal(summary.hasActive, true);
  assert.match(summary.primaryLabel, /Hub1/);
  assert.match(summary.primaryLabel, /Fabric 1\.21\.11/);
  assert.match(summary.primaryLabel, /0\/20 игр\./);
});

test('executeConsoleCommand handles list, say, join, and stop', () => {
  const srv = createServerInstance(
    {
      name: 'ConsoleTest',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.4',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );
  srv.status = 'running';

  const joinRes = executeConsoleCommand(srv, 'join Alex');
  assert.equal(joinRes.nextPlayers?.length, 1);
  const srvWithAlex = { ...srv, players: joinRes.nextPlayers! };

  const listRes = executeConsoleCommand(srvWithAlex, 'list');
  assert.match(listRes.logsToAdd[1].message, /1\/20 игроков/);
  assert.match(listRes.logsToAdd[1].message, /Alex/);

  const stopRes = executeConsoleCommand(srvWithAlex, 'stop');
  assert.equal(stopRes.nextStatus, 'stopped');
  assert.equal(stopRes.nextPlayers?.length, 0);
});

test('filterMods filters by category and search query', () => {
  const srv = createServerInstance(
    {
      name: 'ModsTest',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.4',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: false,
    },
    new Set(),
  );

  assert.equal(filterMods(srv.mods, 'fabric', 'all').length, 1);
  assert.equal(filterMods(srv.mods, '', 'plugin').length, 0);
});

test('generateTelemetryTick stays within realistic bounds', () => {
  const srv = createServerInstance(
    {
      name: 'Tel',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.4',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );
  srv.status = 'running';
  const point = generateTelemetryTick(srv, 5);
  assert.ok(point.cpu >= 0 && point.cpu <= 100);
  assert.ok(point.gpu >= 0 && point.gpu <= 100);
  assert.ok(point.ramMb > 0 && point.ramMb <= srv.ramMb);
  assert.ok(point.rxKbps > 0 && point.txKbps > 0);
});

test('filterAndSortCatalogProjects filters by tab, loader, category, exclusions and hideInstalled', () => {
  const sampleProjects: CatalogProject[] = [
    {
      id: 'p1',
      tab: 'serverpacks',
      name: 'Fabulously Optimized',
      author: 'FO',
      description: 'Fast server pack',
      iconBg: '#111',
      iconEmoji: '⚡',
      iconId: 'flame',
      environment: 'Клиент и сервер',
      categories: ['Легковесные', 'Оптимизация'],
      loaders: ['Fabric'],
      gameVersions: ['1.21.11', '1.21.4'],
      downloadsCount: 20000000,
      downloadsLabel: '20 млн',
      likesCount: 5177,
      updatedDaysAgo: 4,
      updatedAtLabel: '4 дня назад',
      version: '6.4.0',
      fileName: 'fo.mrpack',
      sizeKb: 1400,
      includedContent: ['Lithium', 'FerriteCore'],
    },
    {
      id: 'p2',
      tab: 'serverpacks',
      name: 'AI Telemetry Pack',
      author: 'Bot',
      description: 'Has telemetry',
      iconBg: '#222',
      iconEmoji: '🤖',
      iconId: 'cube',
      environment: 'Сервер',
      categories: ['Технологии'],
      loaders: ['Forge'],
      gameVersions: ['1.20.4'],
      downloadsCount: 1000,
      downloadsLabel: '1 тыс.',
      likesCount: 99,
      updatedDaysAgo: 1,
      updatedAtLabel: '1 день назад',
      version: '1.0.0',
      fileName: 'ai.mrpack',
      sizeKb: 500,
      flags: ['telemetry'],
    },
  ];

  const existingServer = createServerInstance(
    {
      name: 'Fabulously Optimized',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.11',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'flame',
      autoStart: false,
    },
    new Set(),
  );

  const onlyFabric = filterAndSortCatalogProjects(
    sampleProjects,
    {
      tab: 'serverpacks',
      query: '',
      sortBy: 'relevance',
      hideInstalled: false,
      gameVersions: [],
      loaders: ['Fabric'],
      categories: ['Оптимизация'],
      environments: [],
      includedQuery: '',
      exclusions: ['telemetry'],
    },
    [],
    null,
  );
  assert.equal(onlyFabric.length, 1);
  assert.equal(onlyFabric[0].id, 'p1');

  const hidden = filterAndSortCatalogProjects(
    sampleProjects,
    {
      tab: 'serverpacks',
      query: '',
      sortBy: 'relevance',
      hideInstalled: true,
      gameVersions: [],
      loaders: [],
      categories: [],
      environments: [],
      includedQuery: '',
      exclusions: ['telemetry'],
    },
    [existingServer],
    existingServer,
  );
  assert.equal(hidden.length, 0);

  const created = createServerFromCatalogProject(sampleProjects[0], new Set(), 25568);
  assert.equal(created.name, 'Fabulously Optimized');
  assert.equal(created.core, 'Fabric');
  assert.equal(created.port, 25568);
  assert.ok(created.mods.some((m) => m.name === 'FerriteCore'));
});

test('filterMods supports environment, openSourceOnly, and thirdPartyOnly filters', () => {
  const mods = [
    {
      id: 'm1',
      name: 'Voice',
      author: 'a',
      version: '1',
      fileName: 'voice.jar',
      category: 'mod' as const,
      enabled: true,
      sizeKb: 10,
      iconBg: '#111',
      iconSymbol: 'mic',
      environment: 'client_and_server' as const,
      openSource: true,
      thirdParty: false,
    },
    {
      id: 'm2',
      name: 'Spark',
      author: 'b',
      version: '1',
      fileName: 'spark.jar',
      category: 'mod' as const,
      enabled: true,
      sizeKb: 10,
      iconBg: '#111',
      iconSymbol: 'zap',
      environment: 'server_only' as const,
      openSource: false,
      thirdParty: true,
    },
  ];

  assert.equal(
    filterMods(mods, '', 'all', { environments: ['server_only'] }).length,
    1,
  );
  assert.equal(
    filterMods(mods, '', 'all', { openSourceOnly: true }).length,
    1,
  );
  assert.equal(
    filterMods(mods, '', 'all', { thirdPartyOnly: true }).length,
    1,
  );
});

test('filterLogEntries supports All (empty set) and multi-select level filtering', () => {
  const logs = [
    { id: '1', timestamp: '10:00:00', level: 'INFO' as const, source: 'Core', message: 'Started' },
    { id: '2', timestamp: '10:00:01', level: 'WARN' as const, source: 'Core', message: 'Slow tick' },
    { id: '3', timestamp: '10:00:02', level: 'ERROR' as const, source: 'Core', message: 'Crash' },
  ];

  assert.equal(filterLogEntries(logs, new Set(), '').length, 3);
  assert.equal(filterLogEntries(logs, new Set(['ERROR']), '').length, 1);
  assert.equal(filterLogEntries(logs, new Set(['ERROR', 'WARN']), '').length, 2);
});

test('getWorldDimensions returns standard dimensions plus mod-discovered dimensions', () => {
  const srv = createServerInstance(
    {
      name: 'DimTest',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.11',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );
  srv.mods.push({
    id: 'm-aether',
    name: 'The Aether',
    author: 'Gilded',
    version: '1.0',
    fileName: 'aether.jar',
    category: 'mod',
    enabled: true,
    sizeKb: 1200,
    iconBg: '#223',
    iconSymbol: 'box',
  });

  const dims = getWorldDimensions(srv.worlds, srv.mods);
  assert.ok(dims.some((d) => d.dimensionType === 'Overworld'));
  assert.ok(dims.some((d) => d.dimensionType === 'Nether'));
  assert.ok(dims.some((d) => d.dimensionType === 'End'));
  assert.ok(dims.some((d) => d.dimensionType === 'Mod' && d.sourceMod === 'The Aether'));
});

test('executeConsoleCommand blocks non-whitelisted players when whitelistEnabled is true', () => {
  const srv = createServerInstance(
    {
      name: 'WL',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.11',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );
  srv.status = 'running';
  srv.whitelistEnabled = true;
  srv.whitelist = ['Winalery'];

  const denied = executeConsoleCommand(srv, 'join Stranger');
  assert.equal(denied.nextPlayers, undefined);
  assert.match(denied.logsToAdd[1].message, /отказано/i);

  const allowed = executeConsoleCommand(
    { ...srv, whitelist: ['Winalery', 'Friend'] },
    'join Friend',
  );
  assert.equal(allowed.nextPlayers?.length, 1);
});

test('iconCatalog encodes, parses, and maintains recent icon history', async () => {
  const { encodeIconId, parseIconId, pushRecentIcon } = await import('./iconCatalog');
  assert.deepEqual(parseIconId('frog'), { bgId: 'pink', glyphId: 'frog' });
  assert.deepEqual(parseIconId('violet:furnace'), { bgId: 'violet', glyphId: 'furnace' });
  assert.equal(encodeIconId('sky', 'dragon'), 'sky:dragon');

  const recent = pushRecentIcon(['pink:frog', 'lime:sword'], 'lime:sword', 16);
  assert.deepEqual(recent, ['lime:sword', 'pink:frog']);
});

test('filterAndSortCatalogProjects filters resource packs and shaders by features, resolutions, shaderLoaders, requirements, and openSource', () => {
  const items: CatalogProject[] = [
    {
      id: 'rp1',
      tab: 'resourcepacks',
      name: 'Better Leaves',
      author: 'Motschen',
      description: 'Leaves',
      iconBg: '#123',
      iconEmoji: '🌿',
      iconId: 'green:grass',
      environment: 'Клиент',
      categories: ['Реализм'],
      features: ['Модели', 'Блоки'],
      resolutions: ['16x', '32x'],
      openSource: true,
      dependencies: ['Cull Leaves'],
      loaders: ['Fabric'],
      gameVersions: ['1.21.11'],
      downloadsCount: 1000,
      downloadsLabel: '1k',
      likesCount: 50,
      updatedDaysAgo: 10,
      updatedAtLabel: '10d',
      version: '1.0',
      fileName: 'leaves.zip',
      sizeKb: 100,
    },
    {
      id: 'sh1',
      tab: 'shaders',
      name: 'Photon',
      author: 'sixthsurge',
      description: 'Shader',
      iconBg: '#234',
      iconEmoji: '🌤️',
      iconId: 'orange:campfire',
      environment: 'Клиент',
      categories: ['Полуреализм'],
      features: ['Трассировка пути'],
      shaderLoaders: ['Iris', 'Canvas'],
      requirements: ['Высокие'],
      openSource: true,
      loaders: ['Fabric'],
      gameVersions: ['1.21.11'],
      downloadsCount: 2000,
      downloadsLabel: '2k',
      likesCount: 90,
      updatedDaysAgo: 5,
      updatedAtLabel: '5d',
      version: '1.0',
      fileName: 'photon.zip',
      sizeKb: 500,
    },
  ];

  const rpRes = filterAndSortCatalogProjects(
    items,
    {
      tab: 'resourcepacks',
      query: '',
      sortBy: 'relevance',
      hideInstalled: false,
      gameVersions: [],
      loaders: [],
      categories: [],
      environments: [],
      includedQuery: '',
      features: ['Модели'],
      resolutions: ['32x'],
      openSourceOnly: true,
      dependencyQuery: 'Cull',
      exclusions: [],
    },
    [],
    null,
  );
  assert.equal(rpRes.length, 1);
  assert.equal(rpRes[0].id, 'rp1');

  const shRes = filterAndSortCatalogProjects(
    items,
    {
      tab: 'shaders',
      query: '',
      sortBy: 'updated',
      hideInstalled: false,
      gameVersions: [],
      loaders: [],
      shaderLoaders: ['Canvas'],
      requirements: ['Высокие'],
      categories: [],
      environments: [],
      includedQuery: '',
      exclusions: [],
    },
    [],
    null,
  );
  assert.equal(shRes.length, 1);
  assert.equal(shRes[0].id, 'sh1');
});

test('modrinthHitToCatalogProject maps Modrinth hit and mergeCatalogResults deduplicates and filters by source', async () => {
  const { modrinthHitToCatalogProject } = await import('./catalogAdapters');
  const { mergeCatalogResults } = await import('./catalogApi');

  const mr = modrinthHitToCatalogProject({
    project_id: 'AANobbMI',
    project_type: 'mod',
    slug: 'sodium',
    author: 'jellysquid3',
    organization: 'CaffeineMC',
    title: 'Sodium',
    description: 'Modern rendering engine',
    categories: ['fabric', 'optimization'],
    versions: ['1.21.4', '1.21.11'],
    downloads: 95_000_000,
    follows: 42_000,
  });

  assert.equal(mr.id, 'mr-AANobbMI');
  assert.equal(mr.source, 'modrinth');
  assert.equal(mr.author, 'CaffeineMC');
  assert.ok(mr.categories.includes('Оптимизация'));
  assert.ok(mr.loaders.includes('Fabric'));

  const cfSample: CatalogProject = {
    ...mr,
    id: 'cf-jei',
    source: 'curseforge',
    name: 'Just Enough Items (JEI)',
    author: 'mezz',
  };

  const mergedAll = mergeCatalogResults([mr], [cfSample], [mr], 'all');
  assert.equal(mergedAll.length, 2);
  assert.ok(mergedAll.some((p) => p.source === 'curseforge'));
  assert.ok(mergedAll.some((p) => p.source === 'modrinth'));

  const onlyCf = mergeCatalogResults([mr], [cfSample], [], 'curseforge');
  assert.equal(onlyCf.length, 1);
  assert.equal(onlyCf[0].id, 'cf-jei');

  const filteredCf = filterAndSortCatalogProjects(
    mergedAll,
    {
      tab: 'mods',
      source: 'curseforge',
      query: '',
      sortBy: 'relevance',
      hideInstalled: false,
      gameVersions: [],
      loaders: [],
      categories: [],
      environments: [],
      includedQuery: '',
      exclusions: [],
    },
    [],
    null,
  );
  assert.equal(filteredCf.length, 1);
  assert.equal(filteredCf[0].name, 'Just Enough Items (JEI)');
});

test('applyServerPowerAction starts, stops, restarts, and blocks conflicting ports', async () => {
  const {
    applyServerPowerAction,
    completeServerRestart,
    shouldAcceptIncomingState,
  } = await import('./hubSync');

  const srv1 = createServerInstance(
    {
      name: 'Main',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.11',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );
  srv1.status = 'running';

  const srv2 = createServerInstance(
    {
      name: 'Second',
      description: '',
      core: 'Paper',
      mcVersion: '1.21.11',
      loaderVersion: 'build-196',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'sword',
      autoStart: false,
    },
    new Set([srv1.id]),
  );

  // Port conflict check
  const conflictRes = applyServerPowerAction([srv1, srv2], srv2.id, 'start', 1700000001000);
  assert.equal(conflictRes.ok, false);
  assert.ok(conflictRes.error?.message.includes('25565'));

  // Stop srv1 clears players and sets stopped
  const stopRes = applyServerPowerAction([srv1, srv2], srv1.id, 'stop', 1700000002000);
  assert.equal(stopRes.ok, true);
  assert.equal(stopRes.servers[0].status, 'stopped');
  assert.equal(stopRes.servers[0].players.length, 0);

  // Start srv2 now succeeds
  const startRes = applyServerPowerAction(stopRes.servers, srv2.id, 'start', 1700000003000);
  assert.equal(startRes.ok, true);
  assert.equal(startRes.servers[1].status, 'running');

  // Restart sets restarting, then completeServerRestart returns to running
  const restartRes = applyServerPowerAction(startRes.servers, srv2.id, 'restart', 1700000004000);
  assert.equal(restartRes.ok, true);
  assert.equal(restartRes.servers[1].status, 'restarting');

  const doneServers = completeServerRestart(restartRes.servers, srv2.id, 1700000005000);
  assert.equal(doneServers[1].status, 'running');

  // Echo prevention & timestamp ordering
  assert.equal(shouldAcceptIncomingState(100, 120, 'phone-1', 'pc-1'), true);
  assert.equal(shouldAcceptIncomingState(100, 120, 'pc-1', 'pc-1'), false);
  assert.equal(shouldAcceptIncomingState(150, 120, 'phone-1', 'pc-1'), false);
});

test('compareMinecraftVersionsDesc sorts releases newest to oldest', async () => {
  const { compareMinecraftVersionsDesc } = await import('./serverLogic');
  const sorted = ['1.12.2', '1.21.4', '1.20.1', '1.21.11', '1.2.5', '1.8.9'].sort(
    compareMinecraftVersionsDesc,
  );
  assert.deepEqual(sorted, ['1.21.11', '1.21.4', '1.20.1', '1.12.2', '1.8.9', '1.2.5']);
});

test('createServerInstance initializes eula=false, 0 MB world, full server.properties, and zero stopped telemetry', async () => {
  const { syncServerPropertiesFile } = await import('./serverLogic');
  const srv = createServerInstance(
    {
      name: 'VanillaTest',
      description: '',
      core: 'Vanilla',
      mcVersion: '1.21.4',
      loaderVersion: 'release',
      ramMb: 2048,
      port: 25570,
      maxPlayers: 12,
      iconId: 'cube',
      autoStart: false,
      gamemode: 'creative',
      difficulty: 'hard',
      hardcore: true,
      pvp: false,
      onlineMode: false,
      viewDistance: 14,
      spawnMonsters: false,
      enableCommandBlock: true,
    },
    new Set(),
  );

  assert.equal(srv.eulaAccepted, false);
  assert.equal(srv.status, 'stopped');
  const eulaFile = srv.files.find((f) => f.name === 'eula.txt');
  assert.ok(eulaFile?.content?.includes('eula=false'));

  const propsFile = srv.files.find((f) => f.name === 'server.properties');
  assert.ok(propsFile?.content?.includes('server-port=25570'));
  assert.ok(propsFile?.content?.includes('gamemode=creative'));
  assert.ok(propsFile?.content?.includes('difficulty=hard'));
  assert.ok(propsFile?.content?.includes('hardcore=true'));
  assert.ok(propsFile?.content?.includes('pvp=false'));
  assert.ok(propsFile?.content?.includes('online-mode=false'));
  assert.ok(propsFile?.content?.includes('view-distance=14'));
  assert.ok(propsFile?.content?.includes('spawn-monsters=false'));
  assert.ok(propsFile?.content?.includes('enable-command-block=true'));
  assert.ok(propsFile?.content?.includes('max-players=12'));

  assert.equal(srv.files.some((f) => f.path === '/mods'), false);
  assert.equal(srv.worlds[0].sizeMb, 0);

  const idleTick = generateTelemetryTick(srv, 10);
  assert.equal(idleTick.cpu, 0);
  assert.equal(idleTick.gpu, 0);
  assert.equal(idleTick.ramMb, 0);
  assert.equal(idleTick.rxKbps, 0);
  assert.equal(idleTick.txKbps, 0);

  const updated = syncServerPropertiesFile({ ...srv, port: 25575, pvp: true });
  const updatedProps = updated.files.find((f) => f.name === 'server.properties')?.content ?? '';
  assert.ok(updatedProps.includes('server-port=25575'));
  assert.ok(updatedProps.includes('pvp=true'));
});

test('executeConsoleCommand supports kill, resurrect, tpdeath, give, clear, and deop', () => {
  const srv = createServerInstance(
    {
      name: 'ManageTest',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.4',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );
  srv.status = 'running';

  const joined = executeConsoleCommand(srv, 'join Steve');
  const s1 = { ...srv, players: joined.nextPlayers! };

  const gave = executeConsoleCommand(s1, 'give Steve diamond 5');
  const s2 = { ...s1, players: gave.nextPlayers! };
  const steveAfterGive = s2.players.find((p) => p.name === 'Steve');
  assert.ok(steveAfterGive?.inventory?.some((i) => i.item === 'diamond' && i.count === 5));

  const killed = executeConsoleCommand(s2, 'kill Steve');
  const s3 = { ...s2, players: killed.nextPlayers! };
  const steveDead = s3.players.find((p) => p.name === 'Steve');
  assert.equal(steveDead?.dead, true);
  assert.ok(steveDead?.lastDeathPos);

  const tpRes = executeConsoleCommand(s3, 'tpdeath Steve');
  assert.ok(tpRes.logsToAdd.some((l) => /телепортац/i.test(l.message)));

  const revived = executeConsoleCommand(s3, 'resurrect Steve');
  const s4 = { ...s3, players: revived.nextPlayers! };
  const steveAlive = s4.players.find((p) => p.name === 'Steve');
  assert.equal(steveAlive?.dead, false);
  assert.equal(steveAlive?.health, 20);

  const cleared = executeConsoleCommand(s4, 'clear Steve');
  const steveCleared = cleared.nextPlayers?.find((p) => p.name === 'Steve');
  assert.equal(steveCleared?.inventory?.length ?? 0, 0);
});

test('mergeCatalogResults merges matching Modrinth and CurseForge projects with dual badges', async () => {
  const { mergeCatalogResults } = await import('./catalogApi');
  const mrItem: CatalogProject = {
    id: 'mr-1',
    source: 'modrinth',
    tab: 'mods',
    name: 'Sodium',
    author: 'CaffeineMC',
    description: 'Fast renderer',
    iconBg: '#111',
    iconEmoji: '',
    iconId: 'cube',
    iconUrl: 'https://cdn.modrinth.com/sodium.png',
    environment: 'Клиент',
    categories: ['Оптимизация'],
    loaders: ['Fabric'],
    gameVersions: ['1.21.4'],
    downloadsCount: 1000,
    downloadsLabel: '1 тыс.',
    likesCount: 10,
    updatedDaysAgo: 1,
    updatedAtLabel: '1 день назад',
    version: '0.6.0',
    fileName: 'sodium.jar',
    sizeKb: 900,
  };
  const cfItem: CatalogProject = {
    ...mrItem,
    id: 'cf-1',
    source: 'curseforge',
    iconUrl: undefined,
  };

  const merged = mergeCatalogResults([mrItem], [cfItem], [], 'all');
  assert.equal(merged.length, 1);
  assert.ok(merged[0].sources?.includes('modrinth'));
  assert.ok(merged[0].sources?.includes('curseforge'));
  assert.equal(merged[0].iconUrl, 'https://cdn.modrinth.com/sodium.png');
});

test('requiredJavaMajorForMcVersion returns exact Java major for MC versions', () => {
  assert.equal(requiredJavaMajorForMcVersion('26.1'), 21);
  assert.equal(requiredJavaMajorForMcVersion('1.21.4'), 21);
  assert.equal(requiredJavaMajorForMcVersion('1.20.5'), 21);
  assert.equal(requiredJavaMajorForMcVersion('1.20.1'), 17);
  assert.equal(requiredJavaMajorForMcVersion('1.16.5'), 8);
});

test('executeConsoleCommand handles ban, pardon, heal, feed, spawn, time, weather, and whitelist', () => {
  const srv = createServerInstance(
    {
      name: 'AccessTest',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.4',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );
  srv.status = 'running';

  const joined = executeConsoleCommand(srv, 'join Alex');
  const s1 = { ...srv, players: joined.nextPlayers! };

  const healed = executeConsoleCommand(s1, 'heal Alex');
  assert.equal(healed.nextPlayers?.find((p) => p.name === 'Alex')?.health, 20);
  const fed = executeConsoleCommand(s1, 'feed Alex');
  assert.match(fed.logsToAdd[1].message, /накормлен/i);
  const spawned = executeConsoleCommand(s1, 'spawn Alex');
  assert.match(spawned.logsToAdd[1].message, /спавн/i);

  const timeRes = executeConsoleCommand(s1, 'time set day');
  assert.match(timeRes.logsToAdd[1].message, /day/);
  const weatherRes = executeConsoleCommand(s1, 'weather clear');
  assert.match(weatherRes.logsToAdd[1].message, /clear/);

  const wlOn = executeConsoleCommand(s1, 'whitelist on');
  assert.equal(wlOn.nextWhitelistEnabled, true);
  const wlAdd = executeConsoleCommand(s1, 'whitelist add Friend');
  assert.ok(wlAdd.nextWhitelist?.includes('Friend'));
  const wlRem = executeConsoleCommand({ ...s1, whitelist: wlAdd.nextWhitelist }, 'whitelist remove Friend');
  assert.ok(!wlRem.nextWhitelist?.includes('Friend'));

  const banned = executeConsoleCommand(s1, 'ban Alex');
  assert.ok(banned.nextBannedPlayers?.includes('Alex'));
  assert.ok(!banned.nextPlayers?.some((p) => p.name === 'Alex'));

  const sBanned = { ...s1, players: banned.nextPlayers!, bannedPlayers: banned.nextBannedPlayers };
  const blockedJoin = executeConsoleCommand(sBanned, 'join Alex');
  assert.equal(blockedJoin.nextPlayers, undefined);
  assert.match(blockedJoin.logsToAdd[1].message, /заблокирован/i);

  const pardoned = executeConsoleCommand(sBanned, 'pardon Alex');
  assert.ok(!pardoned.nextBannedPlayers?.includes('Alex'));
  const allowedJoin = executeConsoleCommand(
    { ...sBanned, bannedPlayers: pardoned.nextBannedPlayers },
    'join Alex',
  );
  assert.ok(allowedJoin.nextPlayers?.some((p) => p.name === 'Alex'));
});

test('filterAndSortCatalogProjects respects isRemoteSearch, dual sources, and API relevance order', () => {
  const first: CatalogProject = {
    id: 'mr-dual',
    source: 'modrinth',
    sources: ['modrinth', 'curseforge'],
    tab: 'mods',
    name: 'Dual Mod Alpha',
    author: 'AuthorA',
    description: 'Matched server-side by slug',
    iconBg: '#111',
    iconEmoji: '',
    iconId: 'cube',
    environment: 'Сервер',
    categories: ['API and Library'],
    loaders: ['Fabric'],
    gameVersions: ['1.21.4'],
    downloadsCount: 100,
    downloadsLabel: '100',
    likesCount: 5,
    updatedDaysAgo: 2,
    updatedAtLabel: '2 дня назад',
    version: '1.0.0',
    fileName: 'alpha.jar',
    sizeKb: 200,
  };
  const second: CatalogProject = {
    ...first,
    id: 'cf-only',
    source: 'curseforge',
    sources: ['curseforge'],
    name: 'CF Only Beta',
    downloadsCount: 99999,
  };

  const remoteFiltered = filterAndSortCatalogProjects(
    [first, second],
    {
      tab: 'mods',
      source: 'modrinth',
      query: 'some-slug-query',
      sortBy: 'relevance',
      hideInstalled: false,
      gameVersions: ['1.20.1'],
      loaders: ['NeoForge'],
      categories: ['Оптимизация'],
      environments: [],
      includedQuery: '',
      exclusions: [],
    },
    [],
    null,
    { isRemoteSearch: true },
  );
  assert.equal(remoteFiltered.length, 1);
  assert.equal(remoteFiltered[0].id, 'mr-dual');

  const remoteOrder = filterAndSortCatalogProjects(
    [first, second],
    {
      tab: 'mods',
      source: 'all',
      query: 'xyz',
      sortBy: 'relevance',
      hideInstalled: false,
      gameVersions: [],
      loaders: [],
      categories: [],
      environments: [],
      includedQuery: '',
      exclusions: [],
    },
    [],
    null,
    { isRemoteSearch: true },
  );
  assert.deepEqual(
    remoteOrder.map((p) => p.id),
    ['mr-dual', 'cf-only'],
  );
});

test('checkModCompatibility flags loader/core/version mismatches and recommends reload vs restart', async () => {
  const { applyServerPowerAction, completeServerRestart } = await import('./hubSync');

  const fabricRunning = { core: 'Fabric' as const, mcVersion: '1.21.4', status: 'running' as const };
  const okMod = checkModCompatibility(fabricRunning, 'mod', ['Fabric'], ['1.21.4']);
  assert.equal(okMod.ok, true);
  assert.equal(okMod.recommendedAction, 'restart');

  const okDp = checkModCompatibility(fabricRunning, 'datapack', ['datapack'], ['1.21.4']);
  assert.equal(okDp.ok, true);
  assert.equal(okDp.recommendedAction, 'reload');

  const badPlugin = checkModCompatibility(fabricRunning, 'plugin', ['Paper'], ['1.21.4']);
  assert.equal(badPlugin.ok, false);
  assert.match(badPlugin.warning ?? '', /Paper/i);

  const vanillaMod = checkModCompatibility(
    { core: 'Vanilla', mcVersion: '1.21.4', status: 'stopped' },
    'mod',
    ['Fabric'],
    ['1.21.4'],
  );
  assert.equal(vanillaMod.ok, false);
  assert.equal(vanillaMod.recommendedAction, 'none');

  const mismatchLoader = checkModCompatibility(fabricRunning, 'mod', ['Forge'], ['1.21.4']);
  assert.equal(mismatchLoader.ok, false);

  const mismatchMc = checkModCompatibility(fabricRunning, 'mod', ['Fabric'], ['1.20.1']);
  assert.equal(mismatchMc.ok, false);

  const srv = createServerInstance(
    {
      name: 'RestartClear',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.4',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 20,
      iconId: 'frog',
      autoStart: true,
    },
    new Set(),
  );
  srv.pendingRestartReasons = ['Sodium'];

  const restarted = applyServerPowerAction([srv], srv.id, 'restart', 1700000010000);
  const done = completeServerRestart(restarted.servers, srv.id, 1700000012000);
  assert.deepEqual(done[0].pendingRestartReasons, []);

  const stopped = applyServerPowerAction(
    [{ ...srv, pendingRestartReasons: ['Lithium'] }],
    srv.id,
    'stop',
    1700000015000,
  );
  assert.deepEqual(stopped.servers[0].pendingRestartReasons, []);
});

test('buildStandardServerProperties formats legacy 1.2.5 vs modern 1.21.4 accurately', () => {
  const legacyProps = buildStandardServerProperties({
    mcVersion: '1.2.5',
    port: 25565,
    motd: 'Retro 1.2.5',
    maxPlayers: 10,
    gamemode: 'survival',
    difficulty: 'normal',
  });
  assert.match(legacyProps, /^gamemode=0$/m);
  assert.match(legacyProps, /^difficulty=2$/m);
  assert.match(legacyProps, /^level-type=DEFAULT$/m);
  assert.doesNotMatch(legacyProps, /minecraft\\?:normal/);
  assert.doesNotMatch(legacyProps, /accepts-transfers/);
  assert.doesNotMatch(legacyProps, /bug-report-link/);
  assert.doesNotMatch(legacyProps, /enable-command-block/);

  const modernProps = buildStandardServerProperties({
    mcVersion: '1.21.4',
    port: 25565,
    motd: 'Modern 1.21.4',
    maxPlayers: 20,
    gamemode: 'survival',
    difficulty: 'normal',
  });
  assert.match(modernProps, /^gamemode=survival$/m);
  assert.match(modernProps, /^difficulty=normal$/m);
  assert.match(modernProps, /^level-type=minecraft\\:normal$/m);
  assert.match(modernProps, /^accepts-transfers=false$/m);
  assert.match(modernProps, /^bug-report-link=$/m);
});

test('isJavaMajorCompatible enforces Java 8 strictly for legacy MC versions', () => {
  assert.equal(isJavaMajorCompatible(21, 8), false);
  assert.equal(isJavaMajorCompatible(17, 8), false);
  assert.equal(isJavaMajorCompatible(8, 8), true);
  assert.equal(isJavaMajorCompatible(17, 17), true);
  assert.equal(isJavaMajorCompatible(21, 17), true);
  assert.equal(isJavaMajorCompatible(17, 21), false);
  assert.equal(isJavaMajorCompatible(21, 21), true);
  assert.equal(isJavaMajorCompatible(null, 8), false);
});

test('isCoreSupportedForMcVersion flags unsupported cores for legacy 1.2.5', () => {
  assert.equal(isCoreSupportedForMcVersion('Fabric', '1.2.5').supported, false);
  assert.equal(isCoreSupportedForMcVersion('Quilt', '1.2.5').supported, false);
  assert.equal(isCoreSupportedForMcVersion('Paper', '1.2.5').supported, false);
  assert.equal(isCoreSupportedForMcVersion('NeoForge', '1.2.5').supported, false);
  assert.equal(isCoreSupportedForMcVersion('Vanilla', '1.2.5').supported, true);
  assert.equal(isCoreSupportedForMcVersion('Fabric', '1.21.4').supported, true);
});

test('buildJvmLaunchArgs enforces headless nogui without -- dashes and adds safe GC flags', () => {
  const legacyArgs = buildJvmLaunchArgs({ ramMb: 2048, mcVersion: '1.2.5', nogui: true });
  assert.ok(legacyArgs.includes('-Djava.awt.headless=true'));
  assert.ok(legacyArgs.includes('nogui'));
  assert.ok(!legacyArgs.includes('--nogui'));
  assert.ok(legacyArgs.includes('-Xms1024M'));
  assert.ok(legacyArgs.includes('-Xmx2048M'));
  assert.ok(legacyArgs.includes('-XX:+UseG1GC'));
  assert.ok(!legacyArgs.includes('-XX:G1NewSizePercent=30'));

  const modernArgs = buildJvmLaunchArgs({
    ramMb: 4096,
    mcVersion: '1.21.4',
    nogui: true,
    jvmFlags: '-Xmx1G -Dcustom.flag=1',
  });
  assert.ok(modernArgs.includes('-Xms2048M'));
  assert.ok(modernArgs.includes('-Xmx4096M'));
  assert.ok(!modernArgs.includes('-Xmx1G'));
  assert.ok(modernArgs.includes('-Dcustom.flag=1'));
  assert.ok(modernArgs.includes('-XX:G1NewSizePercent=30'));
  assert.equal(modernArgs[modernArgs.length - 1], 'nogui');

  const guiArgs = buildJvmLaunchArgs({ ramMb: 2048, mcVersion: '1.21.4', nogui: false });
  assert.ok(!guiArgs.includes('-Djava.awt.headless=true'));
  assert.ok(!guiArgs.includes('nogui'));
});

test('isCachedDownloadFresh invalidates stale installer caches on version, size, name, or sha256 mismatch', async () => {
  const { isCachedDownloadFresh } = await import('./chunkedDownloadCache');
  const meta = {
    target: 'win' as const,
    filename: 'ServerForge-Setup-1.1.3.exe',
    sizeBytes: 161234267,
    sha256: 'abc123',
    version: '1.1.3',
    cachedAt: Date.now(),
    saveCount: 1,
  };
  assert.equal(
    isCachedDownloadFresh(meta, {
      filename: 'ServerForge-Setup-1.1.3.exe',
      sizeBytes: 161234267,
      sha256: 'abc123',
      version: '1.1.3',
    }),
    true,
  );
  assert.equal(
    isCachedDownloadFresh(meta, {
      filename: 'ServerForge-Setup-1.1.3.exe',
      sizeBytes: 161234267,
      sha256: 'different',
      version: '1.1.3',
    }),
    false,
  );
  assert.equal(
    isCachedDownloadFresh(meta, {
      filename: 'ServerForge-Setup-1.1.4.exe',
      sizeBytes: 161234267,
      sha256: 'abc123',
      version: '1.1.4',
    }),
    false,
  );
  assert.equal(isCachedDownloadFresh(null, { filename: 'a', sizeBytes: 1, version: '1.1.3' }), false);
});

test('createInitialServers returns empty list for clean first launch', async () => {
  const { createInitialServers } = await import('../data/seedData');
  assert.deepEqual(createInitialServers(), []);
});

test('createServerInstance starts stopped with empty players and minimal essential mods only', () => {
  const srv = createServerInstance(
    {
      name: 'CleanFabric',
      description: '',
      core: 'Fabric',
      mcVersion: '1.21.4',
      loaderVersion: '0.16.10',
      ramMb: 4096,
      port: 25565,
      maxPlayers: 10,
      iconId: 'cube',
      autoStart: true,
    },
    new Set(),
  );
  assert.equal(srv.status, 'stopped');
  assert.deepEqual(srv.players, []);
  assert.deepEqual(srv.whitelist, []);
  assert.equal(srv.mods.length, 1);
  assert.equal(srv.mods[0].name, 'Fabric API');

  const vanilla = createServerInstance(
    {
      name: 'Retro125',
      description: '',
      core: 'Vanilla',
      mcVersion: '1.2.5',
      loaderVersion: 'official',
      ramMb: 1024,
      port: 25566,
      maxPlayers: 8,
      iconId: 'cube',
      autoStart: false,
    },
    new Set(),
  );
  assert.equal(vanilla.mods.length, 0);
  assert.equal(vanilla.levelType, 'DEFAULT');
});

test('buildStandardServerProperties matches exact Minecraft era requirements', () => {
  const p125 = buildStandardServerProperties({
    mcVersion: '1.2.5',
    port: 25565,
    motd: 'Retro',
    maxPlayers: 10,
    gamemode: 'adventure',
    difficulty: 'hard',
  });
  assert.match(p125, /^gamemode=1$/m);
  assert.match(p125, /^difficulty=3$/m);
  assert.match(p125, /^level-type=DEFAULT$/m);
  assert.ok(!p125.includes('enable-command-block='));
  assert.ok(!p125.includes('accepts-transfers='));

  const p1204 = buildStandardServerProperties({
    mcVersion: '1.20.4',
    port: 25565,
    motd: 'Modern',
    maxPlayers: 20,
  });
  assert.ok(!p1204.includes('accepts-transfers='));
  assert.ok(!p1204.includes('region-file-compression='));

  const p1205 = buildStandardServerProperties({
    mcVersion: '1.20.5',
    port: 25565,
    motd: 'Modern',
    maxPlayers: 20,
  });
  assert.match(p1205, /^accepts-transfers=false$/m);
  assert.match(p1205, /^region-file-compression=deflate$/m);
  assert.ok(!p1205.includes('bug-report-link='));

  const p1214 = buildStandardServerProperties({
    mcVersion: '1.21.4',
    port: 25565,
    motd: 'Latest',
    maxPlayers: 20,
  });
  assert.match(p1214, /^bug-report-link=$/m);
  assert.match(p1214, /^pause-when-empty-seconds=60$/m);
  assert.match(p1214, /^region-file-compression=deflate$/m);
});

test('pluralizeRuBuilds and formatExactRuDate format Russian strings cleanly', () => {
  assert.equal(pluralizeRuBuilds(1), '1 сборке');
  assert.equal(pluralizeRuBuilds(2), '2 сборкам');
  assert.equal(pluralizeRuBuilds(5), '5 сборкам');
  assert.equal(pluralizeRuBuilds(11), '11 сборкам');
  assert.equal(pluralizeRuBuilds(21), '21 сборке');

  const exact = formatExactRuDate(Date.UTC(2026, 11, 26, 1, 36));
  assert.match(exact, /2026/);
  assert.match(exact, / в /);
});
