import React from 'react';

interface IconArtworkProps {
  glyphId: string;
  className?: string;
}

/**
 * Helper to render an isometric 3D cube with top/left/right faces on a 64x64 viewBox.
 */
function IsoCube({
  top,
  left,
  right,
  children,
}: {
  top: string;
  left: string;
  right: string;
  children?: React.ReactNode;
}) {
  return (
    <g>
      <polygon points="32,8 54,20 32,32 10,20" fill={top} />
      <polygon points="10,20 32,32 32,56 10,44" fill={left} />
      <polygon points="32,32 54,20 54,44 32,56" fill={right} />
      {children}
    </g>
  );
}

export function IconArtwork({ glyphId, className = 'w-full h-full' }: IconArtworkProps) {
  switch (glyphId) {
    case 'frog':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          {/* Isometric frog head matching Photo 4 & 6 */}
          <polygon points="32,12 52,22 32,33 12,22" fill="#9ae66e" />
          <polygon points="12,22 32,33 32,52 12,42" fill="#7acc50" />
          <polygon points="32,33 52,22 52,42 32,52" fill="#63b33b" />
          {/* Mouth / smile */}
          <polygon points="15,37 30,45 30,48 15,40" fill="#f7eed3" />
          <polygon points="14,32 18,34 18,37 14,35" fill="#f27d52" />
          <polygon points="27,39 31,41 31,44 27,42" fill="#f27d52" />
          {/* Sunglasses */}
          <polygon points="13,18 22,22 22,28 13,24" fill="#1b1e26" />
          <polygon points="24,23 33,27 33,33 24,29" fill="#1b1e26" />
          <polygon points="22,24 24,25 24,27 22,26" fill="#1b1e26" />
          <polygon points="33,27 42,22 42,25 33,30" fill="#1b1e26" />
          <polygon points="15,19 18,20 16,24 14,23" fill="#ffffff" opacity="0.45" />
          <polygon points="26,24 29,25 27,29 25,28" fill="#ffffff" opacity="0.45" />
        </svg>
      );

    case 'scroll':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <path d="M22 14 L46 24 L38 50 L14 40 Z" fill="#b7956c" />
          <path d="M24 18 L42 25 L36 46 L18 39 Z" fill="#dcc099" />
          <ellipse cx="22" cy="16" rx="7" ry="4" fill="#8e6d48" transform="rotate(-15 22 16)" />
          <ellipse cx="38" cy="48" rx="7" ry="4" fill="#8e6d48" transform="rotate(-15 38 48)" />
          <line x1="25" y1="25" x2="36" y2="30" stroke="#6f5232" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="23" y1="31" x2="34" y2="36" stroke="#6f5232" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'anvil':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <polygon points="16,18 48,18 44,28 20,28" fill="#525866" />
          <polygon points="10,20 20,18 20,26 12,26" fill="#6b7280" />
          <polygon points="25,28 39,28 37,40 27,40" fill="#3b404c" />
          <polygon points="16,40 48,40 52,50 12,50" fill="#2b2f38" />
          <polygon points="16,18 48,18 46,21 18,21" fill="#848d9e" />
        </svg>
      );

    case 'fox':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <polygon points="16,12 24,20 14,24" fill="#f97316" />
          <polygon points="48,12 40,20 50,24" fill="#ea580c" />
          <IsoCube top="#fb923c" left="#f97316" right="#ea580c" />
          <polygon points="12,34 32,46 32,54 12,42" fill="#f8fafc" />
          <polygon points="32,46 52,34 52,42 32,54" fill="#e2e8f0" />
          <polygon points="28,44 36,44 32,50" fill="#1e293b" />
          <rect x="17" y="29" width="4" height="4" fill="#1e293b" />
          <rect x="43" y="29" width="4" height="4" fill="#1e293b" />
        </svg>
      );

    case 'crystal_cube':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#a855f7" left="#6366f1" right="#ec4899">
            <polygon points="20,17 32,23 28,28 16,22" fill="#38bdf8" />
            <polygon points="14,28 24,33 24,44 14,39" fill="#f472b6" />
            <polygon points="36,34 48,28 48,38 36,44" fill="#38bdf8" />
          </IsoCube>
        </svg>
      );

    case 'pokeball':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#ef4444" left="#dc2626" right="#b91c1c" />
          <polygon points="10,32 32,44 32,56 10,44" fill="#f8fafc" />
          <polygon points="32,44 54,32 54,44 32,56" fill="#cbd5e1" />
          <polygon points="10,29 32,41 54,29 54,34 32,46 10,34" fill="#111827" />
          <circle cx="23" cy="37" r="5" fill="#111827" />
          <circle cx="23" cy="37" r="2.8" fill="#ffffff" />
        </svg>
      );

    case 'nautilus':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <circle cx="32" cy="32" r="20" fill="#64748b" />
          <circle cx="32" cy="32" r="16" fill="#94a3b8" />
          <circle cx="32" cy="32" r="11" fill="#bae6fd" />
          <circle cx="32" cy="32" r="6" fill="#38bdf8" />
          <circle cx="30" cy="30" r="2.5" fill="#e0f2fe" />
        </svg>
      );

    case 'cauldron':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#334155" left="#475569" right="#1e293b" />
          <polygon points="16,18 32,10 48,18 32,26" fill="#64748b" />
          <polygon points="19,18 32,12 45,18 32,24" fill="#1f2937" />
          <line x1="36" y1="18" x2="46" y2="8" stroke="#d97706" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'pan':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <ellipse cx="36" cy="30" rx="18" ry="11" fill="#1f2937" stroke="#4b5563" strokeWidth="3" />
          <ellipse cx="36" cy="29" rx="13" ry="7.5" fill="#374151" />
          <line x1="22" y1="37" x2="10" y2="49" stroke="#92400e" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );

    case 'globe':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#38bdf8" left="#0284c7" right="#0369a1">
            <polygon points="22,15 34,13 38,20 26,22" fill="#4ade80" />
            <polygon points="14,25 24,29 22,38 12,33" fill="#22c55e" />
            <polygon points="36,29 48,24 46,35 38,39" fill="#16a34a" />
          </IsoCube>
          <rect x="29" y="51" width="6" height="7" fill="#78350f" />
          <rect x="22" y="56" width="20" height="4" rx="2" fill="#92400e" />
        </svg>
      );

    case 'pancakes':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#f59e0b" left="#d97706" right="#b45309">
            <polygon points="10,27 32,39 54,27 54,30 32,42 10,30" fill="#78350f" opacity="0.4" />
            <polygon points="10,35 32,47 54,35 54,38 32,50 10,38" fill="#78350f" opacity="0.4" />
            <polygon points="24,13 36,15 32,22 22,19" fill="#fef08a" />
          </IsoCube>
        </svg>
      );

    case 'backpack':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#c2410c" left="#9a3412" right="#7c2d12">
            <polygon points="14,32 28,39 28,49 14,42" fill="#d97706" />
            <rect x="19" y="34" width="4" height="5" fill="#fef08a" />
            <path d="M24 14 Q32 6 40 14" stroke="#7c2d12" strokeWidth="4" fill="none" />
          </IsoCube>
        </svg>
      );

    case 'chair':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <polygon points="26,12 46,20 46,42 26,34" fill="#dc2626" />
          <polygon points="14,30 34,38 46,30 26,22" fill="#ef4444" />
          <polygon points="14,30 34,38 34,50 14,42" fill="#b91c1c" />
          <polygon points="34,38 46,30 46,46 34,50" fill="#991b1b" />
        </svg>
      );

    case 'pink_blob':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <polygon points="32,14 48,22 32,30 16,22" fill="#fbcfe8" />
          <polygon points="16,22 32,30 32,52 16,44" fill="#f9a8d4" />
          <polygon points="32,30 48,22 48,44 32,52" fill="#f472b6" />
          <rect x="20" y="31" width="3" height="4" fill="#1f2937" />
          <rect x="27" y="34" width="3" height="4" fill="#1f2937" />
          <rect x="23" y="38" width="4" height="2" fill="#be185d" />
        </svg>
      );

    case 'shark':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <polygon points="26,10 34,20 22,22" fill="#38bdf8" />
          <polygon points="12,34 32,20 52,28 36,46 14,44" fill="#60a5fa" />
          <polygon points="14,38 36,46 48,34 32,40" fill="#e0f2fe" />
          <circle cx="24" cy="31" r="2.2" fill="#0f172a" />
        </svg>
      );

    case 'bear':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <circle cx="20" cy="18" r="5" fill="#7c2d12" />
          <circle cx="40" cy="16" r="5" fill="#7c2d12" />
          <IsoCube top="#9a3412" left="#7c2d12" right="#5c210e">
            <polygon points="16,32 28,38 28,46 16,40" fill="#b45309" />
            <circle cx="21" cy="35" r="2" fill="#111827" />
            <circle cx="19" cy="28" r="2" fill="#111827" />
            <circle cx="27" cy="32" r="2" fill="#111827" />
          </IsoCube>
        </svg>
      );

    case 'moobloom':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#facc15" left="#eab308" right="#ca8a04">
            <polygon points="12,32 28,40 28,48 12,40" fill="#fef08a" />
            <rect x="16" y="26" width="3.5" height="4" fill="#1e293b" />
            <rect x="25" y="30" width="3.5" height="4" fill="#1e293b" />
          </IsoCube>
          <circle cx="32" cy="13" r="4" fill="#ffffff" />
          <circle cx="32" cy="13" r="2" fill="#facc15" />
        </svg>
      );

    case 'spyglass':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <line x1="14" y1="50" x2="48" y2="16" stroke="#b45309" strokeWidth="10" strokeLinecap="round" />
          <line x1="22" y1="42" x2="48" y2="16" stroke="#fbbf24" strokeWidth="12" strokeLinecap="round" />
          <circle cx="48" cy="16" r="6" fill="#38bdf8" stroke="#fbbf24" strokeWidth="2.5" />
        </svg>
      );

    case 'gear':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <g fill="#b45309" stroke="#78350f" strokeWidth="1.5">
            <circle cx="32" cy="32" r="17" />
            <rect x="28" y="8" width="8" height="48" rx="2" />
            <rect x="8" y="28" width="48" height="8" rx="2" />
            <rect x="28" y="8" width="8" height="48" rx="2" transform="rotate(45 32 32)" />
            <rect x="28" y="8" width="8" height="48" rx="2" transform="rotate(-45 32 32)" />
          </g>
          <circle cx="32" cy="32" r="14" fill="#d97706" />
          <circle cx="32" cy="32" r="6" fill="#451a03" />
        </svg>
      );

    case 'engine':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#dc2626" left="#991b1b" right="#7f1d1d">
            <polygon points="14,26 28,33 28,47 14,40" fill="#cbd5e1" />
            <polygon points="36,33 50,26 50,40 36,47" fill="#94a3b8" />
            <circle cx="21" cy="36" r="4" fill="#334155" />
          </IsoCube>
        </svg>
      );

    case 'wheel':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <circle cx="32" cy="32" r="20" fill="#57534e" stroke="#292524" strokeWidth="3" />
          <circle cx="32" cy="32" r="13" fill="#292524" />
          <line x1="14" y1="32" x2="50" y2="32" stroke="#78716c" strokeWidth="4" />
          <line x1="32" y1="14" x2="32" y2="50" stroke="#78716c" strokeWidth="4" />
          <circle cx="32" cy="32" r="5" fill="#a8a29e" />
        </svg>
      );

    case 'reactor':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#fb923c" left="#ea580c" right="#9a3412">
            <polygon points="15,26 27,32 27,46 15,40" fill="#38bdf8" />
            <polygon points="37,32 49,26 49,40 37,46" fill="#0284c7" />
          </IsoCube>
        </svg>
      );

    case 'copper':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#fb923c" left="#ea580c" right="#c2410c">
            <polygon points="16,28 28,34 28,44 16,38" fill="#fdba74" opacity="0.45" />
          </IsoCube>
        </svg>
      );

    case 'axes':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <line x1="32" y1="36" x2="32" y2="12" stroke="#22c55e" strokeWidth="4" strokeLinecap="round" />
          <line x1="32" y1="36" x2="52" y2="48" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
          <line x1="32" y1="36" x2="12" y2="48" stroke="#3b82f6" strokeWidth="4" strokeLinecap="round" />
          <circle cx="32" cy="36" r="4" fill="#ffffff" />
        </svg>
      );

    case 'terminal':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#e2e8f0" left="#94a3b8" right="#64748b">
            <polygon points="13,25 29,33 29,48 13,40" fill="#0f172a" />
            <polyline points="17,31 21,34 17,36" fill="none" stroke="#22c55e" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="22" y1="38" x2="26" y2="40" stroke="#22c55e" strokeWidth="2.2" strokeLinecap="round" />
          </IsoCube>
        </svg>
      );

    case 'wrench':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <path
            d="M44 12a12 12 0 0 0-14 14L14 42a5 5 0 0 0 7 7l16-16a12 12 0 0 0 14-14l-7 7-5-5 5-9z"
            fill="#1bd96a"
            stroke="#0f8f44"
            strokeWidth="2"
          />
        </svg>
      );

    /* ---- Bottom Minecraft section (Photo 7) ---- */
    case 'grass':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#65d319" left="#855836" right="#6b4428">
            <polygon points="10,20 32,32 32,39 24,35 18,37 10,30" fill="#4ea812" />
            <polygon points="32,32 54,20 54,29 45,35 39,34 32,39" fill="#3e8c0d" />
          </IsoCube>
        </svg>
      );

    case 'crafting_table':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#c28e54" left="#a4713c" right="#87592d">
            <line x1="22" y1="14" x2="43" y2="26" stroke="#5c3b1e" strokeWidth="1.5" />
            <line x1="21" y1="26" x2="42" y2="14" stroke="#5c3b1e" strokeWidth="1.5" />
            <rect x="15" y="34" width="10" height="12" fill="#475569" opacity="0.6" />
          </IsoCube>
        </svg>
      );

    case 'furnace':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#9ca3af" left="#6b7280" right="#4b5563">
            <polygon points="15,28 27,34 27,40 15,34" fill="#1f2937" />
            <polygon points="15,41 27,47 27,53 15,47" fill="#f97316" />
            <polygon points="17,44 25,48 25,52 17,48" fill="#fde047" />
          </IsoCube>
        </svg>
      );

    case 'chest':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#c98a3b" left="#a86e28" right="#87551c">
            <polygon points="10,29 32,41 54,29 54,32 32,44 10,32" fill="#3f270b" />
            <polygon points="19,32 23,34 23,41 19,39" fill="#e5e7eb" />
          </IsoCube>
        </svg>
      );

    case 'bookshelf':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#c28e54" left="#6b4428" right="#54341e">
            <polygon points="13,25 29,33 29,40 13,32" fill="#ef4444" />
            <polygon points="13,38 29,46 29,52 13,44" fill="#38bdf8" />
            <polygon points="35,33 51,25 51,32 35,40" fill="#22c55e" />
            <polygon points="35,46 51,38 51,44 35,52" fill="#facc15" />
          </IsoCube>
        </svg>
      );

    case 'redstone_block':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#f87171" left="#dc2626" right="#991b1b">
            <polygon points="22,16 36,16 42,21 28,26" fill="#fecaca" opacity="0.45" />
          </IsoCube>
        </svg>
      );

    case 'piston':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#65d319" left="#9ca3af" right="#6b7280">
            <polygon points="10,24 32,36 54,24 54,28 32,40 10,28" fill="#a4713c" />
          </IsoCube>
        </svg>
      );

    case 'slime':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#86efac" left="#4ade80" right="#22c55e">
            <polygon points="20,16 40,20 32,27 18,22" fill="#16a34a" opacity="0.6" />
            <polygon points="15,28 27,34 27,46 15,40" fill="#15803d" opacity="0.55" />
          </IsoCube>
        </svg>
      );

    case 'cake':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#f8fafc" left="#d97706" right="#b45309">
            <polygon points="10,20 32,32 32,39 10,27" fill="#f8fafc" />
            <polygon points="32,32 54,20 54,27 32,39" fill="#e2e8f0" />
            <rect x="27" y="15" width="4" height="4" fill="#ef4444" />
            <rect x="35" y="19" width="4" height="4" fill="#ef4444" />
          </IsoCube>
        </svg>
      );

    case 'campfire':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <polygon points="14,42 50,32 52,38 16,48" fill="#78350f" />
          <polygon points="14,34 50,44 48,50 12,40" fill="#92400e" />
          <polygon points="32,10 44,34 20,34" fill="#f97316" />
          <polygon points="32,18 39,34 25,34" fill="#facc15" />
        </svg>
      );

    case 'pickaxe':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <line x1="14" y1="50" x2="46" y2="18" stroke="#92400e" strokeWidth="6" strokeLinecap="round" />
          <path d="M22 14 Q42 12 50 42 L44 42 Q38 22 22 20 Z" fill="#22d3ee" stroke="#0891b2" strokeWidth="2" />
        </svg>
      );

    case 'sword':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <line x1="14" y1="50" x2="25" y2="39" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
          <line x1="18" y1="32" x2="32" y2="46" stroke="#0e7490" strokeWidth="6" strokeLinecap="round" />
          <polygon points="24,40 48,12 52,16 28,44" fill="#38bdf8" />
          <polygon points="24,40 48,12 50,14 26,42" fill="#a5f3fc" />
        </svg>
      );

    case 'zombie':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#65a30d" left="#4d7c0f" right="#3f6212">
            <rect x="14" y="30" width="5" height="5" fill="#14532d" />
            <rect x="24" y="35" width="5" height="5" fill="#14532d" />
            <rect x="18" y="42" width="7" height="3" fill="#365314" />
          </IsoCube>
        </svg>
      );

    case 'creeper':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#4ade80" left="#22c55e" right="#16a34a">
            <rect x="14" y="29" width="4" height="5" fill="#111827" />
            <rect x="24" y="34" width="4" height="5" fill="#111827" />
            <rect x="19" y="38" width="4" height="8" fill="#111827" />
            <rect x="16" y="42" width="3" height="6" fill="#111827" />
            <rect x="23" y="44" width="3" height="6" fill="#111827" />
          </IsoCube>
        </svg>
      );

    case 'skeleton':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#f1f5f9" left="#e2e8f0" right="#cbd5e1">
            <rect x="14" y="31" width="5" height="5" fill="#334155" />
            <rect x="24" y="36" width="5" height="5" fill="#334155" />
            <rect x="17" y="44" width="9" height="3" fill="#475569" />
          </IsoCube>
        </svg>
      );

    case 'dragon':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#3f3f46" left="#27272a" right="#18181b">
            <polygon points="10,33 24,41 24,48 10,40" fill="#52525b" />
            <rect x="14" y="29" width="5" height="3" fill="#e879f9" />
            <rect x="24" y="34" width="5" height="3" fill="#e879f9" />
            <polygon points="24,10 29,12 29,18 24,16" fill="#71717a" />
            <polygon points="36,10 41,12 41,18 36,16" fill="#52525b" />
          </IsoCube>
        </svg>
      );

    case 'ender_chest':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#1e293b" left="#0f172a" right="#020617">
            <polygon points="10,29 32,41 54,29 54,32 32,44 10,32" fill="#064e3b" />
            <polygon points="19,32 23,34 23,41 19,39" fill="#34d399" />
          </IsoCube>
        </svg>
      );

    case 'sculk':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#0f172a" left="#0c192c" right="#061121">
            <circle cx="28" cy="18" r="2.5" fill="#2dd4bf" />
            <circle cx="36" cy="22" r="2" fill="#38bdf8" />
            <circle cx="19" cy="36" r="2.5" fill="#2dd4bf" />
            <circle cx="43" cy="35" r="2" fill="#22d3ee" />
          </IsoCube>
        </svg>
      );

    case 'beacon':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#bae6fd" left="#7dd3fc" right="#38bdf8">
            <polygon points="22,22 42,22 32,38" fill="#e0f2fe" />
            <polygon points="14,42 32,52 50,42 32,36" fill="#1e293b" />
          </IsoCube>
        </svg>
      );

    case 'enchanting':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#dc2626" left="#1e293b" right="#0f172a">
            <polygon points="20,16 32,10 44,16 32,22" fill="#ef4444" />
            <polygon points="25,11 35,7 41,12 31,16" fill="#fde68a" />
          </IsoCube>
        </svg>
      );

    case 'lantern':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <path d="M26 14 Q32 8 38 14" stroke="#64748b" strokeWidth="3" fill="none" />
          <rect x="20" y="16" width="24" height="7" rx="2" fill="#334155" />
          <rect x="22" y="23" width="20" height="24" fill="#fbbf24" stroke="#334155" strokeWidth="3" />
          <rect x="27" y="29" width="10" height="12" fill="#fef08a" />
          <rect x="20" y="47" width="24" height="6" rx="2" fill="#1e293b" />
        </svg>
      );

    case 'tnt':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#ef4444" left="#dc2626" right="#b91c1c">
            <polygon points="10,27 32,39 54,27 54,37 32,49 10,37" fill="#f8fafc" />
            <text x="15" y="39" fontSize="8" fontWeight="900" fill="#111827" transform="skewY(26)">
              TNT
            </text>
          </IsoCube>
        </svg>
      );

    case 'command_block':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#eab308" left="#d97706" right="#b45309">
            <rect x="17" y="31" width="9" height="9" fill="#fef3c7" opacity="0.65" />
            <rect x="38" y="31" width="9" height="9" fill="#38bdf8" opacity="0.7" />
          </IsoCube>
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <IsoCube top="#94a3b8" left="#64748b" right="#475569" />
        </svg>
      );
  }
}
