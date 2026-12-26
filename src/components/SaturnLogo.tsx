import React from 'react';

interface SaturnLogoProps {
  size?: number;
  color?: string;
  className?: string;
  /** When true, draws only the dark/monochrome mark inside a colored badge. */
  inverted?: boolean;
}

export const SaturnLogo: React.FC<SaturnLogoProps> = ({
  size = 24,
  color = '#38bdf8',
  className = '',
  inverted = false,
}) => {
  const fill = inverted ? '#0f1318' : color;
  const ringAccent = inverted ? 'rgba(15,19,24,0.65)' : color;
  const maskId = `saturn-cut-${inverted ? 'inv' : 'std'}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="64" height="64" fill="white" />
          {/* Clean front-ring cutout slicing diagonally across Saturn */}
          <path
            d="M4 18.5C15 26 33 34.5 60 44.5L58.4 49.4C31.5 39.4 13.5 30.9 2.4 23.4Z"
            fill="black"
          />
          {/* Inner crescent highlight carved along upper-left rim like reference */}
          <path
            d="M19.8 25.4A15.8 15.8 0 0 1 39.6 18.3A14.2 14.2 0 0 0 21.8 27.6Z"
            fill="black"
          />
        </mask>
      </defs>

      {/* Delicate secondary outer orbital ring */}
      <g transform="rotate(21 32 32)">
        <ellipse
          cx="32"
          cy="32"
          rx="29.2"
          ry="7.8"
          stroke={ringAccent}
          strokeWidth="1.2"
          strokeOpacity="0.45"
          strokeDasharray="18 7 40 12"
        />
      </g>

      {/* Back half of the primary sweeping ring */}
      <g transform="rotate(21 32 32)">
        <path
          d="M5.5 32C5.5 26.8 17.4 22.8 32 22.8C46.6 22.8 58.5 26.8 58.5 32C58.5 30.2 53.5 27.2 44.2 25.4C40.5 24.7 36.3 24.3 32 24.3C27.7 24.3 23.5 24.7 19.8 25.4C10.5 27.2 5.5 30.2 5.5 32Z"
          fill={fill}
          fillOpacity="0.72"
        />
      </g>

      {/* Main Saturn sphere with crisp diagonal gap + crescent highlight */}
      <g mask={`url(#${maskId})`}>
        <circle cx="32" cy="32" r="16.5" fill={fill} />
        {/* Subtle rim shading band for depth */}
        <path
          d="M20.2 43.2C25 46.2 31.2 47.4 37.3 45.9C42.5 44.6 46.8 40.9 48.2 35.8"
          stroke={inverted ? '#38bdf8' : '#0b1018'}
          strokeOpacity="0.22"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>

      {/* Front sweeping crescent ring wrapping around Saturn */}
      <g transform="rotate(21 32 32)">
        <path
          d="M2.8 31.4C2.8 37.4 15.8 41.6 32 41.6C48.2 41.6 61.2 37.4 61.2 31.4C61.2 29.6 58.8 27.9 55 26.6C56.8 27.8 57.6 29.1 57.6 30.3C57.6 34.4 46.2 37.6 32 37.6C17.8 37.6 6.4 34.4 6.4 30.3C6.4 29.1 7.2 27.8 9 26.6C5.2 27.9 2.8 29.6 2.8 31.4Z"
          fill={fill}
        />
      </g>

      {/* Tiny orbiting moonlet dot */}
      <circle cx="52.5" cy="19.5" r="2.7" fill={fill} />
      <circle
        cx="51.7"
        cy="18.7"
        r="0.9"
        fill={inverted ? '#38bdf8' : '#e0f2fe'}
        fillOpacity="0.85"
      />

      {/* Crisp 4-point sparkle star */}
      <path
        d="M15.5 12L16.4 14.6L19 15.5L16.4 16.4L15.5 19L14.6 16.4L12 15.5L14.6 14.6Z"
        fill={fill}
        fillOpacity="0.9"
      />
    </svg>
  );
};
