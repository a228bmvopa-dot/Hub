import type { TelemetryPoint } from '../types/server';

interface SparkChartProps {
  title: string;
  valueLabel: string;
  subtitle?: string;
  data: number[];
  maxVal: number;
  strokeColor: string;
  secondaryData?: number[];
  secondaryColor?: string;
  secondaryLabel?: string;
  compact?: boolean;
}

export function MetricAreaChart({
  title,
  valueLabel,
  subtitle,
  data,
  maxVal,
  strokeColor,
  secondaryData,
  secondaryColor,
  secondaryLabel,
  compact = false,
}: SparkChartProps) {
  const width = 320;
  const height = compact ? 52 : 112;
  const padX = 4;
  const padY = 5;

  const buildPaths = (values: number[]) => {
    if (values.length === 0) return { line: '', area: '' };
    const safeMax = Math.max(1, maxVal);
    const stepX = values.length > 1 ? (width - padX * 2) / (values.length - 1) : 0;
    const pts = values.map((v, idx) => {
      const x = padX + idx * stepX;
      const clamped = Math.max(0, Math.min(safeMax, v));
      const y = height - padY - (clamped / safeMax) * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const line = `M ${pts.join(' L ')}`;
    const area = `${line} L ${(padX + (values.length - 1) * stepX).toFixed(1)},${height - padY} L ${padX},${height - padY} Z`;
    return { line, area };
  };

  const primary = buildPaths(data);
  const secondary = secondaryData ? buildPaths(secondaryData) : null;
  const gradId = `grad-${title.replace(/[^a-zA-Z0-9]/g, '')}-${compact ? 'c' : 'f'}`;

  return (
    <div className={`bg-[#1b1e23] border border-[#2c3039] rounded-xl flex flex-col gap-1.5 ${compact ? 'p-3' : 'p-3.5'}`}>
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-400 truncate">{title}</div>
          {subtitle && (
            <div className="text-[11px] text-slate-500 truncate">{subtitle}</div>
          )}
        </div>
        <div className="text-right shrink-0">
          <div
            className="text-sm font-semibold font-mono tabular-nums"
            style={{ color: strokeColor }}
          >
            {valueLabel}
          </div>
          {secondaryLabel && (
            <div
              className="text-[11px] font-mono tabular-nums"
              style={{ color: secondaryColor }}
            >
              {secondaryLabel}
            </div>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        style={{ height: compact ? 46 : 108 }}
        aria-label={`График ${title}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal reference lines */}
        {[0.25, 0.5, 0.75].map((ratio) => {
          const y = padY + ratio * (height - padY * 2);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="#2a2e37"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}

        {primary.area && <path d={primary.area} fill={`url(#${gradId})`} />}
        {primary.line && (
          <path
            d={primary.line}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {secondary?.line && secondaryColor && (
          <path
            d={secondary.line}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="1.75"
            strokeDasharray="4 3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
}

interface TelemetryGridProps {
  telemetry: TelemetryPoint[];
  maxRamMb: number;
  showCpu: boolean;
  showGpu: boolean;
  showRam: boolean;
  showTraffic: boolean;
  accentColor: string;
  compact?: boolean;
}

export function TelemetryGrid({
  telemetry,
  maxRamMb,
  showCpu,
  showGpu,
  showRam,
  showTraffic,
  accentColor,
  compact = false,
}: TelemetryGridProps) {
  const latest = telemetry[telemetry.length - 1] ?? {
    time: '--:--:--',
    cpu: 0,
    gpu: 0,
    ramMb: 0,
    rxKbps: 0,
    txKbps: 0,
    tps: 0,
  };

  const trafficMax = Math.max(
    200,
    ...telemetry.map((t) => Math.max(t.rxKbps, t.txKbps) * 1.25),
  );

  return (
    <div
      className={
        compact
          ? 'grid grid-cols-1 gap-2'
          : 'grid grid-cols-1 md:grid-cols-2 gap-3.5'
      }
    >
      {showCpu && (
        <MetricAreaChart
          title="Процессор (CPU)"
          subtitle={compact ? undefined : `TPS: ${latest.tps.toFixed(1)} · Потоки ядра`}
          valueLabel={`${latest.cpu}%`}
          data={telemetry.map((t) => t.cpu)}
          maxVal={100}
          strokeColor={accentColor}
          compact={compact}
        />
      )}

      {showGpu && (
        <MetricAreaChart
          title="Видеокарта (GPU)"
          subtitle={compact ? undefined : 'Аппаратное ускорение / чанки'}
          valueLabel={`${latest.gpu}%`}
          data={telemetry.map((t) => t.gpu)}
          maxVal={100}
          strokeColor="#38bdf8"
          compact={compact}
        />
      )}

      {showRam && (
        <MetricAreaChart
          title={compact ? 'Память (RAM)' : 'Оперативная память (RAM)'}
          subtitle={compact ? undefined : `Лимит: ${(maxRamMb / 1024).toFixed(1)} ГБ`}
          valueLabel={`${(latest.ramMb / 1024).toFixed(2)} / ${(maxRamMb / 1024).toFixed(1)} ГБ`}
          data={telemetry.map((t) => t.ramMb)}
          maxVal={maxRamMb}
          strokeColor="#f59e0b"
          compact={compact}
        />
      )}

      {showTraffic && (
        <MetricAreaChart
          title={compact ? 'Трафик (RX / TX)' : 'Сетевой трафик (RX / TX)'}
          subtitle={compact ? undefined : 'Входящий / Исходящий поток'}
          valueLabel={`↓ ${latest.rxKbps} КБ/с`}
          secondaryLabel={`↑ ${latest.txKbps} КБ/с`}
          data={telemetry.map((t) => t.rxKbps)}
          secondaryData={telemetry.map((t) => t.txKbps)}
          maxVal={trafficMax}
          strokeColor="#a78bfa"
          secondaryColor="#34d399"
          compact={compact}
        />
      )}
    </div>
  );
}
