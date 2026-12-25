export interface IconBackgroundPreset {
  id: string;
  label: string;
  gradient: string;
  solid: string;
}

export interface IconGlyphPreset {
  id: string;
  label: string;
  group: 'custom' | 'minecraft';
}

export const ICON_BACKGROUNDS: IconBackgroundPreset[] = [
  { id: 'coral', label: 'Коралловый', gradient: 'linear-gradient(135deg, #f6556e 0%, #e13652 100%)', solid: '#ef445f' },
  { id: 'orange', label: 'Оранжевый', gradient: 'linear-gradient(135deg, #fca43c 0%, #ed7a24 100%)', solid: '#f58b2d' },
  { id: 'yellow', label: 'Солнечный', gradient: 'linear-gradient(135deg, #ffd43b 0%, #f0b418 100%)', solid: '#f7c427' },
  { id: 'lime', label: 'Лаймовый', gradient: 'linear-gradient(135deg, #9ce92f 0%, #6fc916 100%)', solid: '#84db21' },
  { id: 'green', label: 'Изумрудный', gradient: 'linear-gradient(135deg, #2bd44e 0%, #15a336 100%)', solid: '#1fbd42' },
  { id: 'indigo', label: 'Индиго', gradient: 'linear-gradient(135deg, #6270ff 0%, #4451eb 100%)', solid: '#5260f5' },
  { id: 'sky', label: 'Небесный', gradient: 'linear-gradient(135deg, #52b1ff 0%, #2a88f7 100%)', solid: '#3d9dfb' },
  { id: 'violet', label: 'Фиолетовый', gradient: 'linear-gradient(135deg, #b57dff 0%, #9252f5 100%)', solid: '#a366fa' },
  { id: 'pink', label: 'Розовый', gradient: 'linear-gradient(135deg, #ff63dc 0%, #eb35be 100%)', solid: '#f748cd' },
  { id: 'silver', label: 'Серебристый', gradient: 'linear-gradient(135deg, #d7d9df 0%, #b5b8c2 100%)', solid: '#c7c9d1' },
  { id: 'slate', label: 'Графитовый', gradient: 'linear-gradient(135deg, #4b5262 0%, #363c49 100%)', solid: '#404756' },
  { id: 'obsidian', label: 'Обсидиан', gradient: 'linear-gradient(135deg, #1f232d 0%, #13161d 100%)', solid: '#181c24' },
];

export const ICON_GLYPHS: IconGlyphPreset[] = [
  // Top section (26 stylized isometric icons from Photo 6)
  { id: 'scroll', label: 'Свиток', group: 'custom' },
  { id: 'anvil', label: 'Наковальня', group: 'custom' },
  { id: 'fox', label: 'Лисица', group: 'custom' },
  { id: 'crystal_cube', label: 'Кристалл', group: 'custom' },
  { id: 'pokeball', label: 'Покебол', group: 'custom' },
  { id: 'nautilus', label: 'Наутилус', group: 'custom' },
  { id: 'cauldron', label: 'Котёл', group: 'custom' },
  { id: 'pan', label: 'Сковорода', group: 'custom' },
  { id: 'globe', label: 'Глобус', group: 'custom' },
  { id: 'pancakes', label: 'Стопка мёда', group: 'custom' },
  { id: 'backpack', label: 'Рюкзак', group: 'custom' },
  { id: 'chair', label: 'Кресло', group: 'custom' },
  { id: 'pink_blob', label: 'Розовый слизень', group: 'custom' },
  { id: 'shark', label: 'Акула', group: 'custom' },
  { id: 'bear', label: 'Медведь', group: 'custom' },
  { id: 'moobloom', label: 'Корова-цветок', group: 'custom' },
  { id: 'spyglass', label: 'Подзорная труба', group: 'custom' },
  { id: 'gear', label: 'Шестерня', group: 'custom' },
  { id: 'engine', label: 'Механизм', group: 'custom' },
  { id: 'wheel', label: 'Колесо', group: 'custom' },
  { id: 'reactor', label: 'Реактор', group: 'custom' },
  { id: 'copper', label: 'Медный блок', group: 'custom' },
  { id: 'axes', label: 'Оси 3D', group: 'custom' },
  { id: 'terminal', label: 'Консоль', group: 'custom' },
  { id: 'wrench', label: 'Гаечный ключ', group: 'custom' },
  { id: 'frog', label: 'Лягушка', group: 'custom' },

  // Bottom section (23 Minecraft block/mob/item icons from Photo 7)
  { id: 'grass', label: 'Дёрн', group: 'minecraft' },
  { id: 'crafting_table', label: 'Верстак', group: 'minecraft' },
  { id: 'furnace', label: 'Печь', group: 'minecraft' },
  { id: 'chest', label: 'Сундук', group: 'minecraft' },
  { id: 'bookshelf', label: 'Книжная полка', group: 'minecraft' },
  { id: 'redstone_block', label: 'Блок редстоуна', group: 'minecraft' },
  { id: 'piston', label: 'Липкий поршень', group: 'minecraft' },
  { id: 'slime', label: 'Блок слизи', group: 'minecraft' },
  { id: 'cake', label: 'Торт', group: 'minecraft' },
  { id: 'campfire', label: 'Костёр', group: 'minecraft' },
  { id: 'pickaxe', label: 'Алмазная кирка', group: 'minecraft' },
  { id: 'sword', label: 'Алмазный меч', group: 'minecraft' },
  { id: 'zombie', label: 'Зомби', group: 'minecraft' },
  { id: 'creeper', label: 'Крипер', group: 'minecraft' },
  { id: 'skeleton', label: 'Скелет', group: 'minecraft' },
  { id: 'dragon', label: 'Дракон Края', group: 'minecraft' },
  { id: 'ender_chest', label: 'Эндер-сундук', group: 'minecraft' },
  { id: 'sculk', label: 'Скалк', group: 'minecraft' },
  { id: 'beacon', label: 'Маяк', group: 'minecraft' },
  { id: 'enchanting', label: 'Стол зачарований', group: 'minecraft' },
  { id: 'lantern', label: 'Фонарь', group: 'minecraft' },
  { id: 'tnt', label: 'Динамит', group: 'minecraft' },
  { id: 'command_block', label: 'Командный блок', group: 'minecraft' },
];

export const DEFAULT_RECENT_ICONS: string[] = [
  'pink:frog',
  'lime:sword',
  'coral:dragon',
  'silver:engine',
  'silver:cake',
  'slate:globe',
  'violet:furnace',
  'orange:skeleton',
  'green:wrench',
  'orange:cauldron',
  'yellow:enchanting',
  'coral:pink_blob',
  'green:campfire',
  'violet:skeleton',
  'violet:copper',
  'indigo:wrench',
];

const LEGACY_ICON_MAP: Record<string, { bgId: string; glyphId: string }> = {
  frog: { bgId: 'pink', glyphId: 'frog' },
  sword: { bgId: 'lime', glyphId: 'sword' },
  dragon: { bgId: 'coral', glyphId: 'dragon' },
  cube: { bgId: 'sky', glyphId: 'crystal_cube' },
  anvil: { bgId: 'violet', glyphId: 'anvil' },
  flame: { bgId: 'orange', glyphId: 'campfire' },
  default: { bgId: 'slate', glyphId: 'terminal' },
};

export function encodeIconId(bgId: string, glyphId: string): string {
  const validBg = ICON_BACKGROUNDS.some((b) => b.id === bgId) ? bgId : 'pink';
  const validGlyph = ICON_GLYPHS.some((g) => g.id === glyphId) ? glyphId : 'frog';
  return `${validBg}:${validGlyph}`;
}

export function parseIconId(iconId: string): { bgId: string; glyphId: string } {
  if (iconId && iconId.includes(':')) {
    const [rawBg, rawGlyph] = iconId.split(':');
    const bg = ICON_BACKGROUNDS.find((b) => b.id === rawBg)?.id ?? 'pink';
    const glyph = ICON_GLYPHS.find((g) => g.id === rawGlyph)?.id ?? 'frog';
    return { bgId: bg, glyphId: glyph };
  }
  return LEGACY_ICON_MAP[iconId] ?? LEGACY_ICON_MAP.frog;
}

export function pushRecentIcon(recentList: string[], iconId: string, maxItems = 16): string[] {
  const { bgId, glyphId } = parseIconId(iconId);
  const normalized = encodeIconId(bgId, glyphId);
  const filtered = recentList.filter((item) => item !== normalized);
  return [normalized, ...filtered].slice(0, maxItems);
}

export function getRandomIconCombo(): { bgId: string; glyphId: string } {
  const bg = ICON_BACKGROUNDS[Math.floor(Math.random() * ICON_BACKGROUNDS.length)];
  const glyph = ICON_GLYPHS[Math.floor(Math.random() * ICON_GLYPHS.length)];
  return { bgId: bg.id, glyphId: glyph.id };
}
