import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, RotateCcw, Smartphone, Upload, X } from 'lucide-react';
import { PowerWaveformChart } from './PowerWaveformChart';
import { maskIdentifier } from '../utils/telemetryParser';
import { evaluateCompatibility } from '../utils/compatibility';
import type { DeviceTelemetrySnapshot, WorkspaceTab } from '../types/telemetry';

interface TelemetryViewProps {
  snapshot: DeviceTelemetrySnapshot;
  productType: string;
  sourceVersion: string;
  targetVersion: string;
  maskIds: boolean;
  onToggleMaskIds: () => void;
  onOpenImport: () => void;
  onResetBaseline: () => void;
  onNavigate: (tab: WorkspaceTab) => void;
  statusBanner: { tone: 'info' | 'warning'; text: string } | null;
  onDismissBanner: () => void;
}

const BENCH_IMAGE_SRC = '/src/assets/images/iphone_xr_usb_bench_1796524880737.jpg';

type EndpointFilter = 'All' | 'Bulk' | 'Interrupt';

export function TelemetryView({
  snapshot,
  productType,
  sourceVersion,
  targetVersion,
  maskIds,
  onToggleMaskIds,
  onOpenImport,
  onResetBaseline,
  onNavigate,
  statusBanner,
  onDismissBanner,
}: TelemetryViewProps) {
  const [endpointFilter, setEndpointFilter] = useState<EndpointFilter>('All');
  const [imageError, setImageError] = useState(false);
  const compatReport = evaluateCompatibility(productType, sourceVersion, targetVersion);

  const displayId = (value: string) => (maskIds ? maskIdentifier(value) : value);

  const filteredEndpoints =
    endpointFilter === 'All'
      ? snapshot.endpoints
      : snapshot.endpoints.filter((ep) => ep.transferType === endpointFilter);

  const sourceLabel =
    snapshot.source === 'webusb'
      ? 'Live WebUSB descriptor'
      : snapshot.source === 'imported'
        ? 'Imported device snapshot'
        : 'Static reference baseline';

  const sourceToneClass =
    snapshot.source === 'webusb'
      ? 'text-[#15803D]'
      : snapshot.source === 'imported'
        ? 'text-[#1D4ED8]'
        : 'text-[#475569]';

  const ledgerRows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'Device name', value: snapshot.deviceName },
    { label: 'Product type', value: `${snapshot.productType} · ${snapshot.hardwareModel}`, mono: true },
    { label: 'SoC / Architecture', value: `${snapshot.socName} (${snapshot.cpuArchitecture})` },
    { label: 'iOS version / Build', value: `${snapshot.productVersion} · ${snapshot.buildVersion}`, mono: true },
    { label: 'USB VID / PID', value: `${snapshot.vendorIdHex} : ${snapshot.productIdHex}`, mono: true },
    { label: 'UDID', value: displayId(snapshot.udid), mono: true },
    { label: 'Serial number', value: displayId(snapshot.serialNumber), mono: true },
    { label: 'ECID (hex)', value: displayId(snapshot.ecidHex), mono: true },
    { label: 'Activation state', value: snapshot.activationState },
    { label: 'SIM status', value: snapshot.simStatus, mono: true },
    { label: 'Carrier lock', value: snapshot.carrierLockState },
    { label: 'Lockdown pairing', value: snapshot.trustedPairStatus },
  ];

  return (
    <div className="space-y-6">
      {/* Inline WebUSB / Import notice when triggered */}
      {statusBanner && (
        <div
          role="status"
          className={`flex items-start justify-between gap-4 px-4 py-3 rounded-lg border text-xs leading-relaxed ${
            statusBanner.tone === 'warning'
              ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
              : 'bg-white border-[#DCE1E8] text-[#0F172A]'
          }`}
        >
          <div className="space-y-1">
            <p className="font-medium">
              {statusBanner.tone === 'warning' ? '▲ ' : '● '}
              {statusBanner.text}
            </p>
            {statusBanner.tone === 'warning' && (
              <button
                type="button"
                onClick={() => onNavigate('code')}
                className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2 cursor-pointer"
              >
                <span>Open desktop Python &amp; Swift telemetry scripts</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onDismissBanner}
            aria-label="Dismiss notice"
            className="p-1 text-current/70 hover:text-current cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Asymmetric 2-Column Hardware Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#DCE1E8] rounded-lg p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] font-mono tabular-figures">
              <span className={`font-sans font-medium whitespace-nowrap ${sourceToneClass}`}>
                {snapshot.source === 'webusb' ? '● ' : snapshot.source === 'imported' ? '● ' : '○ '}
                {sourceLabel}
              </span>
              <span className="whitespace-nowrap">
                <span aria-hidden="true" className="hidden sm:inline mr-2">·</span>
                {snapshot.marketingModel} · {snapshot.productType}
              </span>
            </div>

            <h1 className="text-2xl sm:text-[32px] leading-[1.15] font-bold tracking-tight text-[#0F172A] max-w-xl">
              USB hardware telemetry and iOS compatibility bench
            </h1>

            <p className="text-sm sm:text-[15px] leading-relaxed text-[#475569] max-w-[60ch]">
              {snapshot.sourceNote}
            </p>
          </div>

          <div className="space-y-4 pt-4 border-t border-[#EEF1F5]">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenImport}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F172A] bg-[#EEF1F5] hover:bg-[#E2E7EE] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Import Snapshot</span>
              </button>

              <button
                type="button"
                aria-pressed={maskIds}
                onClick={onToggleMaskIds}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#DCE1E8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {maskIds ? (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{maskIds ? 'IDs Masked' : 'IDs Visible'}</span>
              </button>

              {snapshot.source !== 'reference' && (
                <button
                  type="button"
                  onClick={onResetBaseline}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset to baseline</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
              <span>
                Target audit:{' '}
                <strong className="font-mono font-medium text-[#0F172A]">
                  iOS {compatReport.sourceVersion} → {compatReport.targetVersion}
                </strong>{' '}
                {compatReport.overallStatus === 'blocked' ? (
                  <span className="text-[#B91C1C] font-medium whitespace-nowrap">
                    ✖ Blocked on {compatReport.device.marketingName}
                  </span>
                ) : compatReport.overallStatus === 'warning' ? (
                  <span className="text-[#B45309] font-medium whitespace-nowrap">
                    ▲ Verify live TSS
                  </span>
                ) : (
                  <span className="text-[#15803D] font-medium whitespace-nowrap">
                    ● Baseline aligned
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('compatibility')}
                className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer whitespace-nowrap"
              >
                <span>View signing audit</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <figure className="lg:col-span-5 bg-[#EEF1F5] border border-[#DCE1E8] rounded-lg overflow-hidden flex flex-col">
          <div className="relative flex-1 min-h-[240px] lg:min-h-0">
            {imageError ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-8 bg-gradient-to-br from-[#EEF1F5] to-[#DCE1E8] text-[#475569]">
                <Smartphone className="w-10 h-10" aria-hidden="true" />
                <span className="text-xs font-mono">iPhone XR · iPhone11,8 · Lightning USB 2.0</span>
              </div>
            ) : (
              <img
                src={BENCH_IMAGE_SRC}
                alt="Matte black iPhone XR resting on a cool gray metrology mat connected to a braided Lightning-to-USB-C cable"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
            )}
          </div>
          <figcaption className="px-4 py-2.5 bg-white border-t border-[#DCE1E8] flex items-center justify-between gap-2 text-[11px] font-mono tabular-figures text-[#475569]">
            <span className="truncate">
              VID {snapshot.vendorIdHex} · PID {snapshot.productIdHex}
            </span>
            <span className="whitespace-nowrap shrink-0 text-[#64748B]">{snapshot.usbSpeedLabel}</span>
          </figcaption>
        </figure>
      </section>

      {/* 4-Column Full-Width KPI Strip */}
      <section
        aria-label="Key telemetry readings"
        className="bg-white border border-[#DCE1E8] rounded-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DCE1E8]"
      >
        <div className="p-5">
          <p className="text-xs text-[#64748B]">Installed iOS build</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              data-testid="kpi-ios-version"
              className="font-mono tabular-figures text-2xl font-semibold text-[#0F172A]"
            >
              {snapshot.productVersion}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-mono tabular-figures text-[#64748B] truncate">
            Build {snapshot.buildVersion} · {snapshot.cpuArchitecture}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-[#64748B]">Battery capacity</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              data-testid="kpi-battery"
              className="font-mono tabular-figures text-2xl font-semibold text-[#0F172A]"
            >
              {snapshot.batteryCapacityPct !== null ? snapshot.batteryCapacityPct : '—'}
            </span>
            {snapshot.batteryCapacityPct !== null && (
              <span className="font-mono text-xs text-[#64748B]">%</span>
            )}
          </div>
          <p className="mt-1.5 text-xs font-mono tabular-figures text-[#64748B] truncate">
            {snapshot.batteryCycleCount !== null
              ? `${snapshot.batteryCycleCount} cycles · ${snapshot.batteryVoltageMv ?? '—'} mV`
              : 'Export lockdownd to read gas gauge'}
          </p>
        </div>

        <div className="p-5 sm:border-t lg:border-t-0 border-[#DCE1E8]">
          <p className="text-xs text-[#64748B]">USB product descriptor</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono tabular-figures text-2xl font-semibold text-[#0F172A]">
              {snapshot.productIdHex}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#475569] truncate">{snapshot.usbMode}</p>
        </div>

        <div className="p-5 sm:border-t lg:border-t-0 border-[#DCE1E8]">
          <p className="text-xs text-[#64748B]">Storage available</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              data-testid="kpi-storage"
              className="font-mono tabular-figures text-2xl font-semibold text-[#0F172A]"
            >
              {snapshot.storageAvailableGb !== null ? snapshot.storageAvailableGb.toFixed(1) : '—'}
            </span>
            {snapshot.storageAvailableGb !== null && (
              <span className="font-mono text-xs text-[#64748B]">GB</span>
            )}
          </div>
          <p className="mt-1.5 text-xs font-mono tabular-figures text-[#64748B] truncate">
            {snapshot.storageTotalGb !== null
              ? `of ${snapshot.storageTotalGb.toFixed(1)} GB · ${snapshot.ramGb ?? '—'} GB RAM`
              : 'Unavailable over raw WebUSB'}
          </p>
        </div>
      </section>

      {/* Analytical Split: Waveform Chart + Hardware Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <PowerWaveformChart series={snapshot.powerSeries} source={snapshot.source} />
        </div>

        <section className="lg:col-span-5 bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1F5] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">Identity &amp; lock ledger</h2>
              <p className="text-xs text-[#64748B] mt-0.5">{snapshot.capturedAt}</p>
            </div>
            <span className="text-xs font-mono tabular-figures text-[#64748B]">
              {snapshot.rawFieldCount} fields
            </span>
          </div>
          <dl className="divide-y divide-[#EEF1F5]">
            {ledgerRows.map((row) => (
              <div
                key={row.label}
                className="px-5 py-2.5 flex items-baseline justify-between gap-4 text-xs hover:bg-[#F9FAFB]"
              >
                <dt className="text-[#64748B] shrink-0">{row.label}</dt>
                <dd
                  className={`text-[#0F172A] text-right break-all ${
                    row.mono ? 'font-mono tabular-figures text-[11.5px]' : 'font-medium'
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* High-Density USB Composite Endpoint Table */}
      <section className="bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#EEF1F5] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              USB composite endpoint descriptors
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {snapshot.source === 'webusb'
                ? 'Enumerated live from browser WebUSB handle'
                : 'Apple Configuration 4 composite layout (PTP + usbmuxd + NCM)'}
            </p>
          </div>
          <div
            role="group"
            aria-label="Filter endpoints by transfer type"
            className="inline-flex items-center gap-0.5 p-0.5 bg-[#EEF1F5] rounded-md self-start sm:self-auto"
          >
            {(['All', 'Bulk', 'Interrupt'] as EndpointFilter[]).map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={endpointFilter === type}
                onClick={() => setEndpointFilter(type)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  endpointFilter === type
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE1E8] bg-[#F9FAFB] text-[#475569]">
                <th className="py-2.5 px-5 font-medium whitespace-nowrap">Cfg / Ifc</th>
                <th className="py-2.5 px-4 font-medium whitespace-nowrap">Interface</th>
                <th className="py-2.5 px-4 font-medium whitespace-nowrap">Endpoint</th>
                <th className="py-2.5 px-4 font-medium whitespace-nowrap">Dir</th>
                <th className="py-2.5 px-4 font-medium whitespace-nowrap">Transfer</th>
                <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">Max packet</th>
                <th className="py-2.5 px-5 font-medium">Protocol role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {filteredEndpoints.map((ep) => (
                <tr
                  key={`${ep.configuration}-${ep.interfaceNumber}-${ep.endpointAddress}`}
                  className="hover:bg-[#F9FAFB] transition-colors"
                >
                  <td className="py-2.5 px-5 font-mono tabular-figures text-[#475569] whitespace-nowrap">
                    {ep.configuration} / {ep.interfaceNumber}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                    {ep.interfaceName}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-figures text-[#1D4ED8] whitespace-nowrap">
                    {ep.endpointAddress}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[#0F172A] whitespace-nowrap">
                    {ep.direction}
                  </td>
                  <td className="py-2.5 px-4 text-[#475569] whitespace-nowrap">
                    {ep.transferType}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-figures text-right text-[#0F172A] whitespace-nowrap">
                    {ep.maxPacketSizeBytes} B
                  </td>
                  <td className="py-2.5 px-5 text-[#475569] min-w-[240px]">{ep.protocolNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
