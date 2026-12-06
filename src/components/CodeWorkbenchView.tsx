import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { HARDWARE_PROFILES } from '../data/hardwareSpecs';
import { generateAllScripts } from '../utils/codeGenerators';
import type { CodeGeneratorConfig, ScriptId } from '../types/telemetry';

interface CodeWorkbenchViewProps {
  config: CodeGeneratorConfig;
  onUpdateConfig: (patch: Partial<CodeGeneratorConfig>) => void;
}

export function CodeWorkbenchView({ config, onUpdateConfig }: CodeWorkbenchViewProps) {
  const [selectedId, setSelectedId] = useState<ScriptId>('xr_usb_telemetry.py');
  const [copiedKey, setCopiedKey] = useState<'code' | 'cmd' | null>(null);

  const scripts = useMemo(() => generateAllScripts(config), [config]);
  const activeScript = scripts.find((s) => s.id === selectedId) ?? scripts[0];
  const codeLines = activeScript.code.trimEnd().split('\n');

  const copyText = async (text: string, key: 'code' | 'cmd') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback visual acknowledgement in restricted headless clipboards
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE1E8] rounded-lg p-6 sm:p-8 space-y-2">
        <p className="text-xs font-mono text-[#64748B]">
          Python 3 (pymobiledevice3 / stdlib) · Swift 5.9+ (IOKit / LocalAuthentication)
        </p>
        <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-[#0F172A]">
          Swift and Python device scripts
        </h1>
        <p className="text-sm leading-relaxed text-[#475569] max-w-3xl">
          Run these scripts locally on your computer or Xcode target for authorized, read-only USB telemetry, official Apple TSS signing verification, and Swift SDK compatibility bridging. None of these scripts bypass device locks or install unsigned firmware.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Rail: Script Selector & Generator Config */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EEF1F5]">
              <h2 className="text-xs font-semibold text-[#0F172A]">Select script</h2>
            </div>
            <div role="tablist" aria-label="Available scripts" className="divide-y divide-[#EEF1F5]">
              {scripts.map((script) => {
                const isSelected = script.id === activeScript.id;
                return (
                  <button
                    key={script.id}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    onClick={() => setSelectedId(script.id)}
                    className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1D4ED8] ${
                      isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <p
                      className={`font-mono text-xs font-semibold ${
                        isSelected ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                      }`}
                    >
                      {script.id}
                    </p>
                    <p className="text-xs text-[#475569] mt-0.5">
                      {script.language === 'python' ? 'Python' : 'Swift'} · {script.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#DCE1E8] rounded-lg p-5 space-y-4">
            <h2 className="text-xs font-semibold text-[#0F172A]">Generator parameters</h2>

            <div className="space-y-1.5">
              <label htmlFor="code-device-select" className="block text-xs text-[#475569]">
                Target model identifier
              </label>
              <select
                id="code-device-select"
                value={config.productType}
                onChange={(e) => onUpdateConfig({ productType: e.target.value })}
                className="w-full h-9 px-2.5 text-xs font-mono text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              >
                {HARDWARE_PROFILES.map((hw) => (
                  <option key={hw.productType} value={hw.productType}>
                    {hw.productType} — {hw.marketingName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="code-source-ios" className="block text-xs text-[#475569]">
                  Source iOS
                </label>
                <input
                  id="code-source-ios"
                  type="text"
                  value={config.sourceVersion}
                  onChange={(e) => onUpdateConfig({ sourceVersion: e.target.value })}
                  className="w-full h-9 px-2.5 font-mono tabular-figures text-xs text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="code-target-ios" className="block text-xs text-[#475569]">
                  Target SDK
                </label>
                <input
                  id="code-target-ios"
                  type="text"
                  value={config.targetVersion}
                  onChange={(e) => onUpdateConfig({ targetVersion: e.target.value })}
                  className="w-full h-9 px-2.5 font-mono tabular-figures text-xs text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs text-[#475569]">Export format</span>
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#EEF1F5] rounded-md">
                  {(['json', 'kv'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      aria-pressed={config.outputFormat === fmt}
                      onClick={() => onUpdateConfig({ outputFormat: fmt })}
                      className={`py-1.5 text-xs font-mono rounded-[5px] cursor-pointer ${
                        config.outputFormat === fmt
                          ? 'bg-white text-[#0F172A] font-medium shadow-2xs'
                          : 'text-[#475569]'
                      }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="code-poll-sec" className="block text-xs text-[#475569]">
                  Watch interval (s)
                </label>
                <input
                  id="code-poll-sec"
                  type="number"
                  min={1}
                  max={60}
                  value={config.pollIntervalSeconds}
                  onChange={(e) =>
                    onUpdateConfig({
                      pollIntervalSeconds: Math.max(1, Math.min(60, Number(e.target.value) || 5)),
                    })
                  }
                  className="w-full h-9 px-2.5 font-mono tabular-figures text-xs text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#EEF1F5] text-xs text-[#0F172A]">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.maskIdentifiers}
                  onChange={(e) => onUpdateConfig({ maskIdentifiers: e.target.checked })}
                  className="w-4 h-4 accent-[#1D4ED8] rounded"
                />
                <span>Mask UDID &amp; serial numbers</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeBatteryDomain}
                  onChange={(e) => onUpdateConfig({ includeBatteryDomain: e.target.checked })}
                  className="w-4 h-4 accent-[#1D4ED8] rounded"
                />
                <span>Include battery gas gauge domain</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeStorageDomain}
                  onChange={(e) => onUpdateConfig({ includeStorageDomain: e.target.checked })}
                  className="w-4 h-4 accent-[#1D4ED8] rounded"
                />
                <span>Include disk usage domain</span>
              </label>
            </div>
          </div>
        </aside>

        {/* Right Panel: Live Code Output */}
        <section
          role="tabpanel"
          aria-label={activeScript.id}
          className="lg:col-span-8 bg-white border border-[#DCE1E8] rounded-lg overflow-hidden"
        >
          <div className="px-5 sm:px-6 py-4 border-b border-[#EEF1F5] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-mono text-sm font-semibold text-[#0F172A]">
                {activeScript.id}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {activeScript.platform} · {activeScript.runtimeRequirement} ·{' '}
                <span className="font-mono tabular-figures">{activeScript.lineCount} lines</span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => copyText(activeScript.code, 'code')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-[#EEF1F5] hover:bg-[#E2E7EE] rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedKey === 'code' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => downloadFile(activeScript.id, activeScript.code)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-3 bg-[#F9FAFB] border-b border-[#EEF1F5] space-y-1.5 text-xs">
            <p className="text-[#475569]">{activeScript.purpose}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <code className="font-mono text-[11px] text-[#0F172A] break-all">
                {activeScript.runCommand}
              </code>
              <button
                type="button"
                onClick={() => copyText(activeScript.runCommand, 'cmd')}
                className="text-[11px] font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'cmd' ? 'Copied command' : 'Copy command'}
              </button>
            </div>
          </div>

          <div className="bg-[#0F172A] text-[#E2E8F0] overflow-x-auto max-h-[580px] overflow-y-auto">
            <pre className="p-4 sm:p-5 font-mono text-[12px] leading-[1.6]">
              <code data-testid="generated-code-block">
                {codeLines.map((line, i) => (
                  <div key={i} className="flex">
                    <span
                      aria-hidden="true"
                      className="select-none w-9 pr-4 text-right text-[#64748B] tabular-figures shrink-0"
                    >
                      {i + 1}
                    </span>
                    <span className="whitespace-pre">{line || ' '}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
