import { useState } from 'react';
import type { PowerTelemetryPoint, TelemetrySourceKind } from '../types/telemetry';

type MetricKey = 'currentMa' | 'vbusVolts' | 'tempC' | 'batteryPct';

interface MetricSpec {
  key: MetricKey;
  label: string;
  shortLabel: string;
  unit: string;
  min: number;
  max: number;
  nominal: number;
  nominalLabel: string;
  decimals: number;
}

const METRICS: MetricSpec[] = [
  {
    key: 'currentMa',
    label: 'USB Bus Current',
    shortLabel: 'Current',
    unit: 'mA',
    min: 0,
    max: 1800,
    nominal: 1000,
    nominalLabel: '1000 mA nominal',
    decimals: 0,
  },
  {
    key: 'vbusVolts',
    label: 'VBUS Voltage',
    shortLabel: 'VBUS',
    unit: 'V',
    min: 4.5,
    max: 5.5,
    nominal: 5.0,
    nominalLabel: '5.00 V USB-2 spec',
    decimals: 2,
  },
  {
    key: 'tempC',
    label: 'Battery Pack Temp',
    shortLabel: 'Temp',
    unit: '°C',
    min: 20,
    max: 42,
    nominal: 35,
    nominalLabel: '35.0 °C soft limit',
    decimals: 1,
  },
  {
    key: 'batteryPct',
    label: 'State of Charge',
    shortLabel: 'Charge',
    unit: '%',
    min: 0,
    max: 100,
    nominal: 80,
    nominalLabel: '80 % optimized cap',
    decimals: 0,
  },
];

interface PowerWaveformChartProps {
  series: PowerTelemetryPoint[];
  source: TelemetrySourceKind;
}

export function PowerWaveformChart({ series, source }: PowerWaveformChartProps) {
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('currentMa');
  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, series.length - 1));

  const spec = METRICS.find((m) => m.key === selectedMetric) ?? METRICS[0];
  const safeIndex = Math.min(activeIndex, Math.max(0, series.length - 1));
  const activePoint = series[safeIndex] ?? series[0];

  const width = 640;
  const height = 224;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yForValue = (val: number) => {
    const clamped = Math.max(spec.min, Math.min(spec.max, val));
    const ratio = (clamped - spec.min) / (spec.max - spec.min || 1);
    return padTop + plotH - ratio * plotH;
  };

  const xForIndex = (idx: number) => {
    if (series.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (series.length - 1)) * plotW;
  };

  const coords = series.map((pt, i) => ({
    x: xForIndex(i),
    y: yForValue(pt[spec.key]),
    value: pt[spec.key],
    label: pt.label,
  }));

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const nominalY = yForValue(spec.nominal);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    value: spec.min + (spec.max - spec.min) * t,
    y: padTop + plotH - plotH * t,
  }));

  const firstVal = series[0]?.[spec.key] ?? 0;
  const activeVal = activePoint?.[spec.key] ?? 0;
  const delta = activeVal - firstVal;
  const deltaFormatted = `${delta >= 0 ? '+' : ''}${delta.toFixed(spec.decimals)} ${spec.unit}`;

  return (
    <section className="bg-white border border-[#DCE1E8] rounded-lg p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#EEF1F5]">
        <div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">{spec.label}</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            {source === 'reference'
              ? 'Reference 20-minute USB 2.0 charge profile (iPhone11,8 baseline)'
              : source === 'imported'
                ? 'Flatline anchored to single imported device snapshot reading'
                : 'Reference curve shown — raw WebUSB does not expose gas gauge sensors'}
          </p>
        </div>

        {/* Interactive segmented filter control */}
        <div
          role="group"
          aria-label="Telemetry chart channel"
          className="inline-flex items-center gap-0.5 p-0.5 bg-[#EEF1F5] rounded-md self-start sm:self-auto"
        >
          {METRICS.map((m) => {
            const active = m.key === selectedMetric;
            return (
              <button
                key={m.key}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedMetric(m.key)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active probe readout */}
      <div className="flex flex-wrap items-baseline justify-between gap-3 py-3.5">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono tabular-figures text-2xl font-semibold text-[#0F172A]">
            {activeVal.toFixed(spec.decimals)}
          </span>
          <span className="font-mono text-xs text-[#64748B]">{spec.unit}</span>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-figures text-[#475569]">
          <span>Sample {activePoint?.label}</span>
          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
          <span>Delta {deltaFormatted}</span>
          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
          <span>{spec.nominalLabel}</span>
        </div>
      </div>

      {/* SVG Plot */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${spec.label} chart from ${series[0]?.label ?? ''} to ${series[series.length - 1]?.label ?? ''}`}
          className="w-full h-auto min-w-[460px] select-none cursor-crosshair"
        >
          <defs>
            <linearGradient id="portlabAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal hairline grid */}
          {yTicks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="#E8ECF2"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                fill="#64748B"
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {tick.value.toFixed(spec.decimals === 2 ? 2 : spec.decimals === 1 ? 0 : 0)}
              </text>
            </g>
          ))}

          {/* Nominal dashed baseline */}
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={nominalY}
            y2={nominalY}
            stroke="#94A3B8"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* Subtle gradient fill */}
          {areaPath && <path d={areaPath} fill="url(#portlabAreaFill)" />}

          {/* Primary curve */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Active vertical crosshair */}
          {coords[safeIndex] && (
            <line
              x1={coords[safeIndex].x}
              x2={coords[safeIndex].x}
              y1={padTop}
              y2={padTop + plotH}
              stroke="#1D4ED8"
              strokeOpacity="0.35"
              strokeWidth="1"
            />
          )}

          {/* Data points & X-axis labels */}
          {coords.map((pt, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <g
                key={pt.label}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
              >
                {/* Invisible hit column */}
                <rect
                  x={pt.x - plotW / Math.max(series.length * 2, 2)}
                  y={padTop}
                  width={plotW / Math.max(series.length, 1)}
                  height={plotH + padBottom}
                  fill="transparent"
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 4.5 : 2.5}
                  fill={isSelected ? '#1D4ED8' : '#FFFFFF'}
                  stroke="#1D4ED8"
                  strokeWidth={isSelected ? 2 : 1.5}
                />
                <text
                  x={pt.x}
                  y={height - 10}
                  textAnchor="middle"
                  fill={isSelected ? '#0F172A' : '#64748B'}
                  fontWeight={isSelected ? '600' : '400'}
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
