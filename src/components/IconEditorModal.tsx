import { useEffect, useRef, useState } from 'react';
import { Check, Info, RefreshCw, Save, X } from 'lucide-react';
import {
  DEFAULT_RECENT_ICONS,
  encodeIconId,
  getRandomIconCombo,
  ICON_BACKGROUNDS,
  ICON_GLYPHS,
  parseIconId,
  pushRecentIcon,
} from '../utils/iconCatalog';
import { IconArtwork } from './IconArtwork';
import { ServerIcon } from './ServerIcon';

const LS_RECENT_ICONS = 'serverforge_recent_icons_v1';

interface IconEditorModalProps {
  open: boolean;
  initialIconId: string;
  serverName: string;
  accentColor: string;
  onClose: () => void;
  onSave: (iconId: string) => void;
}

export function IconEditorModal({
  open,
  initialIconId,
  serverName,
  accentColor,
  onClose,
  onSave,
}: IconEditorModalProps) {
  const initialParsed = parseIconId(initialIconId);
  const [selectedBg, setSelectedBg] = useState<string>(initialParsed.bgId);
  const [selectedGlyph, setSelectedGlyph] = useState<string>(initialParsed.glyphId);
  const [recentIcons, setRecentIcons] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LS_RECENT_ICONS);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_RECENT_ICONS;
  });

  const bgScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      const parsed = parseIconId(initialIconId);
      setSelectedBg(parsed.bgId);
      setSelectedGlyph(parsed.glyphId);
    }
  }, [open, initialIconId]);

  if (!open) return null;

  const combinedIconId = encodeIconId(selectedBg, selectedGlyph);
  const customGlyphs = ICON_GLYPHS.filter((g) => g.group === 'custom');
  const minecraftGlyphs = ICON_GLYPHS.filter((g) => g.group === 'minecraft');

  const handleSave = () => {
    const nextRecent = pushRecentIcon(recentIcons, combinedIconId);
    setRecentIcons(nextRecent);
    try {
      localStorage.setItem(LS_RECENT_ICONS, JSON.stringify(nextRecent));
    } catch {
      // ignore
    }
    onSave(combinedIconId);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Редактор иконок"
      className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-50"
    >
      <div className="w-full max-w-[840px] h-[610px] max-h-[90vh] bg-[#202329] border border-[#323642] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header matching Photos 4-7 */}
        <div className="h-14 px-5 bg-[#1b1e23] border-b border-[#2c303a] flex items-center justify-between shrink-0">
          <h2 className="text-base font-bold text-white">Редактор иконок</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть редактор иконок"
            className="w-8 h-8 rounded-full bg-[#272b33] hover:bg-[#323742] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-column Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Preview + Random + Recent Column */}
          <aside className="w-[215px] bg-[#1b1e23] border-r border-[#2c303a] p-4 flex flex-col gap-3.5 overflow-y-auto shrink-0">
            <div className="bg-[#23262e] border border-[#2f343f] rounded-2xl p-4 flex flex-col items-center gap-3">
              <ServerIcon
                iconId={combinedIconId}
                name={serverName}
                size="xl"
                className="w-[126px] h-[126px] p-3.5 rounded-3xl"
              />

              {/* 3 preview sizes */}
              <div className="flex items-end justify-center gap-2 pt-0.5">
                <div className="p-0.5 rounded-xl ring-1 ring-white/25">
                  <ServerIcon iconId={combinedIconId} name={serverName} size="md" className="w-8 h-8 p-1 rounded-lg" />
                </div>
                <ServerIcon iconId={combinedIconId} name={serverName} size="sm" className="w-6 h-6 p-0.5 rounded-md" />
                <ServerIcon iconId={combinedIconId} name={serverName} size="xs" className="w-4.5 h-4.5 p-0.5 rounded" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const combo = getRandomIconCombo();
                setSelectedBg(combo.bgId);
                setSelectedGlyph(combo.glyphId);
              }}
              className="w-full h-9 rounded-xl bg-[#272b33] hover:bg-[#323742] border border-[#343946] text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-300" />
              <span>Случайная</span>
            </button>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-white">Недавние</h3>
              <div className="grid grid-cols-4 gap-1.5">
                {recentIcons.map((presetId, idx) => {
                  const active = presetId === combinedIconId;
                  return (
                    <button
                      key={`${presetId}-${idx}`}
                      type="button"
                      aria-label={`Недавняя иконка ${idx + 1}`}
                      onClick={() => {
                        const parsed = parseIconId(presetId);
                        setSelectedBg(parsed.bgId);
                        setSelectedGlyph(parsed.glyphId);
                      }}
                      className={`rounded-xl p-0.5 transition-transform hover:scale-105 cursor-pointer ${
                        active ? 'ring-2 ring-white' : 'ring-1 ring-transparent hover:ring-white/30'
                      }`}
                    >
                      <ServerIcon
                        iconId={presetId}
                        name="Недавняя иконка"
                        size="sm"
                        className="w-9 h-9 p-1 rounded-xl"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Backgrounds + Glyphs Column */}
          <div className="flex-1 bg-[#1e2127] p-5 overflow-y-auto space-y-5">
            {/* Фон (Backgrounds) */}
            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-white">Фон</h3>
              <div
                ref={bgScrollRef}
                className="flex items-center gap-2.5 overflow-x-auto pb-2.5"
              >
                {ICON_BACKGROUNDS.map((bg) => {
                  const active = selectedBg === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setSelectedBg(bg.id)}
                      aria-label={`Фон ${bg.label}`}
                      title={bg.label}
                      style={{ background: bg.gradient }}
                      className={`relative w-[84px] h-[84px] rounded-2xl shrink-0 transition-transform cursor-pointer ${
                        active
                          ? 'ring-2 ring-white'
                          : 'border border-white/10 hover:brightness-110'
                      }`}
                    >
                      {active && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white text-[#14171a] flex items-center justify-center shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Значок (Glyphs) */}
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-white">Значок</h3>

              {/* Top group: 26 custom icons */}
              <div className="grid grid-cols-6 gap-2.5">
                {customGlyphs.map((glyph) => {
                  const active = selectedGlyph === glyph.id;
                  return (
                    <button
                      key={glyph.id}
                      type="button"
                      onClick={() => setSelectedGlyph(glyph.id)}
                      aria-label={`Значок ${glyph.label}`}
                      title={glyph.label}
                      className={`relative aspect-square rounded-2xl bg-[#24272f] hover:bg-[#2b2f39] p-3 flex items-center justify-center transition-colors cursor-pointer ${
                        active
                          ? 'ring-2 ring-white bg-[#2c313b]'
                          : 'border border-[#313642]'
                      }`}
                    >
                      <IconArtwork glyphId={glyph.id} className="w-full h-full" />
                      {active && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white text-[#14171a] flex items-center justify-center shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-[#2e333e] my-2" />

              {/* Bottom group: 23 Minecraft blocks & mobs */}
              <div className="grid grid-cols-6 gap-2.5 pb-2">
                {minecraftGlyphs.map((glyph) => {
                  const active = selectedGlyph === glyph.id;
                  return (
                    <button
                      key={glyph.id}
                      type="button"
                      onClick={() => setSelectedGlyph(glyph.id)}
                      aria-label={`Значок ${glyph.label}`}
                      title={glyph.label}
                      className={`relative aspect-square rounded-2xl bg-[#24272f] hover:bg-[#2b2f39] p-3 flex items-center justify-center transition-colors cursor-pointer ${
                        active
                          ? 'ring-2 ring-white bg-[#2c313b]'
                          : 'border border-[#313642]'
                      }`}
                    >
                      <IconArtwork glyphId={glyph.id} className="w-full h-full" />
                      {active && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white text-[#14171a] flex items-center justify-center shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        {/* Footer matching Photos 4-7 */}
        <div className="h-14 px-5 bg-[#1b1e23] border-t border-[#2c303a] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Сочетайте элементы, чтобы создать иконку.</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl bg-[#272b33] hover:bg-[#313641] border border-[#353a46] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Отмена</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              style={{ backgroundColor: accentColor }}
              className="h-9 px-4 rounded-xl text-xs font-semibold text-[#14171a] flex items-center gap-1.5 hover:brightness-105 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Сохранить иконку</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
