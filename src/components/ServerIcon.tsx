import { ICON_BACKGROUNDS, parseIconId } from '../utils/iconCatalog';
import { IconArtwork } from './IconArtwork';

interface ServerIconProps {
  iconId: string;
  customIconUrl?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ServerIconProps['size']>, string> = {
  xs: 'w-5 h-5 p-0.5 rounded-md',
  sm: 'w-8 h-8 p-1 rounded-lg',
  md: 'w-10 h-10 p-1.5 rounded-xl',
  lg: 'w-14 h-14 p-2 rounded-2xl',
  xl: 'w-32 h-32 p-4 rounded-3xl',
};

export function ServerIcon({
  iconId,
  customIconUrl,
  name,
  size = 'md',
  className = '',
}: ServerIconProps) {
  if (customIconUrl) {
    return (
      <img
        src={customIconUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${SIZE_CLASSES[size]} p-0! object-cover shrink-0 border border-white/10 ${className}`}
      />
    );
  }

  const { bgId, glyphId } = parseIconId(iconId);
  const bg = ICON_BACKGROUNDS.find((b) => b.id === bgId) ?? ICON_BACKGROUNDS[8];

  return (
    <div
      style={{ background: bg.gradient }}
      className={`${SIZE_CLASSES[size]} flex items-center justify-center shrink-0 select-none shadow-inner border border-white/10 ${className}`}
      aria-hidden="true"
    >
      <IconArtwork glyphId={glyphId} className="w-full h-full drop-shadow-sm" />
    </div>
  );
}
