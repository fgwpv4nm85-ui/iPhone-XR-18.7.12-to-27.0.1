import { ArrowRight } from 'lucide-react';
import { HARDWARE_PROFILES, TARGET_VERSION_PRESETS } from '../data/hardwareSpecs';
import { evaluateCompatibility } from '../utils/compatibility';
import type { GateStatus, WorkspaceTab } from '../types/telemetry';

interface CompatibilityViewProps {
  productType: string;
  sourceVersion: string;
  targetVersion: string;
  onChangeProductType: (value: string) => void;
  onChangeSourceVersion: (value: string) => void;
  onChangeTargetVersion: (value: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

function statusPresentation(status: GateStatus): { glyph: string; textClass: string } {
  if (status === 'pass') {
    return { glyph: '●', textClass: 'text-[#15803D]' };
  }
  if (status === 'warning') {
    return { glyph: '▲', textClass: 'text-[#B45309]' };
  }
  return { glyph: '✖', textClass: 'text-[#B91C1C]' };
}

export function CompatibilityView({
  productType,
  sourceVersion,
  targetVersion,
  onChangeProductType,
  onChangeSourceVersion,
  onChangeTargetVersion,
  onNavigate,
}: CompatibilityViewProps) {
  const report = evaluateCompatibility(productType, sourceVersion, targetVersion);
  const overallStyle = statusPresentation(report.overallStatus);

  return (
    <div className="space-y-6">
      {/* Header + Interactive Parameters */}
      <section className="bg-white border border-[#DCE1E8] rounded-lg p-6 sm:p-8 space-y-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-mono text-[#64748B]">
            Secure Boot · Apple TSS · Signed System Volume · Lockdownd Pairing
          </p>
          <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-[#0F172A]">
            Firmware signing and unlock gate audit
          </h1>
          <p className="text-sm leading-relaxed text-[#475569]">
            Evaluate whether a target iOS release can legally and cryptographically be installed on specific Apple silicon. Unsigned restores, version spoofing, and lock bypasses are blocked by hardware BootROM and Secure Enclave checks.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-5 border-t border-[#EEF1F5]">
          <div className="space-y-1.5">
            <label htmlFor="compat-device-select" className="block text-xs font-medium text-[#0F172A]">
              Hardware model
            </label>
            <select
              id="compat-device-select"
              value={productType}
              onChange={(e) => onChangeProductType(e.target.value)}
              className="w-full h-10 px-3 text-xs font-medium text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            >
              {HARDWARE_PROFILES.map((hw) => (
                <option key={hw.productType} value={hw.productType}>
                  {hw.marketingName} ({hw.productType} · {hw.soc})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="compat-source-input" className="block text-xs font-medium text-[#0F172A]">
              Installed source iOS
            </label>
            <input
              id="compat-source-input"
              type="text"
              value={sourceVersion}
              onChange={(e) => onChangeSourceVersion(e.target.value)}
              placeholder="18.7.12"
              className="w-full h-10 px-3 font-mono tabular-figures text-xs text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="compat-target-input" className="block text-xs font-medium text-[#0F172A]">
              Requested target iOS
            </label>
            <input
              id="compat-target-input"
              type="text"
              value={targetVersion}
              onChange={(e) => onChangeTargetVersion(e.target.value)}
              placeholder="27.0.1"
              className="w-full h-10 px-3 font-mono tabular-figures text-xs text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>
        </div>

        {/* Target preset buttons */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#64748B] mr-1">Compare target:</span>
          {TARGET_VERSION_PRESETS.map((preset) => {
            const active = targetVersion.trim() === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeTargetVersion(preset.value)}
                className={`px-3 py-1.5 font-mono tabular-figures text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#475569] border-[#DCE1E8] hover:text-[#0F172A] hover:border-[#C5CDD8]'
                }`}
              >
                {preset.value}
              </button>
            );
          })}
        </div>
      </section>

      {/* Single Primary Verdict Surface (no thick left border) */}
      <section
        aria-live="polite"
        data-testid="compatibility-verdict"
        className={`border rounded-lg p-6 sm:p-7 ${
          report.overallStatus === 'blocked'
            ? 'bg-[#FEF2F2] border-[#FECACA]'
            : report.overallStatus === 'warning'
              ? 'bg-[#FFFBEB] border-[#FDE68A]'
              : 'bg-[#F0FDF4] border-[#BBF7D0]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <p className={`text-xs font-semibold ${overallStyle.textClass}`}>
              <span aria-hidden="true">{overallStyle.glyph} </span>
              {report.overallStatus === 'blocked'
                ? 'Blocked'
                : report.overallStatus === 'warning'
                  ? 'Requires Live Verification'
                  : 'Baseline Aligned'}
              <span className="font-mono font-normal text-[#475569] ml-2">
                {report.device.productType} · {report.sourceVersion} → {report.targetVersion}
              </span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              {report.overallVerdict}
            </h2>
            <p className="text-sm leading-relaxed text-[#334155]">{report.summary}</p>
          </div>

          <div className="shrink-0 font-mono tabular-figures text-xs text-[#334155] space-y-1 lg:text-right">
            <div>Board {report.device.boardConfig} · {report.device.chipId}</div>
            <div>{report.device.gpuFamily} · {report.device.ramGb} GB RAM</div>
            <div>Max lineage: {report.device.latestExpectedLineage}</div>
          </div>
        </div>
      </section>

      {/* Verification Gate Ledger */}
      <section className="bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EEF1F5] flex items-center justify-between gap-4">
          <h2 className="text-[15px] font-semibold text-[#0F172A]">
            Cryptographic and policy gates
          </h2>
          <span className="text-xs font-mono tabular-figures text-[#64748B]">
            {report.gates.length} checks evaluated
          </span>
        </div>

        <ol className="divide-y divide-[#EEF1F5]">
          {report.gates.map((gate, idx) => {
            const st = statusPresentation(gate.status);
            return (
              <li
                key={gate.id}
                className="p-5 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start"
              >
                <div className="lg:col-span-4 space-y-1">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    0{idx + 1}. {gate.title}
                  </p>
                  <p className={`text-xs font-medium ${st.textClass}`}>
                    <span aria-hidden="true">{st.glyph} </span>
                    {gate.statusLabel}
                  </p>
                </div>

                <div className="lg:col-span-3 space-y-1 text-xs">
                  <p className="text-[#64748B]">Requirement: {gate.requirement}</p>
                  <p className="font-mono tabular-figures text-[#0F172A]">{gate.observed}</p>
                </div>

                <p className="lg:col-span-5 text-xs leading-relaxed text-[#475569]">
                  {gate.detail}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Safe Official Paths */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {report.recommendedActions.map((act) => (
          <div
            key={act.title}
            className="bg-white border border-[#DCE1E8] rounded-lg p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold text-[#0F172A]">{act.title}</h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#475569]">{act.description}</p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate(act.targetTab)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
              >
                <span>{act.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
