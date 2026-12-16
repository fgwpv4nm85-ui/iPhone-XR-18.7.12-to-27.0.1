/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { TopBar, MobileSectionNav } from './components/TopBar';
import { TelemetryView } from './components/TelemetryView';
import { CompatibilityView } from './components/CompatibilityView';
import { ApiBridgeView } from './components/ApiBridgeView';
import { CodeWorkbenchView } from './components/CodeWorkbenchView';
import { GoogleSlidesView } from './components/GoogleSlidesView';
import { ImportTelemetryModal } from './components/ImportTelemetryModal';
import { APPLE_VENDOR_ID, REFERENCE_XR_SNAPSHOT } from './data/hardwareSpecs';
import { buildWebUsbSnapshot, type WebUsbDeviceLike } from './utils/telemetryParser';
import type {
  CodeGeneratorConfig,
  DeviceTelemetrySnapshot,
  WorkspaceTab,
} from './types/telemetry';

interface NavigatorWithUsb extends Navigator {
  usb?: {
    requestDevice: (options: { filters: Array<{ vendorId?: number }> }) => Promise<WebUsbDeviceLike>;
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('telemetry');
  const [snapshot, setSnapshot] = useState<DeviceTelemetrySnapshot>(REFERENCE_XR_SNAPSHOT);
  const [maskIds, setMaskIds] = useState<boolean>(true);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [probingUsb, setProbingUsb] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'info' | 'warning';
    text: string;
  } | null>(null);

  const [codeConfig, setCodeConfig] = useState<CodeGeneratorConfig>({
    productType: 'iPhone11,8',
    sourceVersion: '18.7.12',
    targetVersion: '27.0.1',
    outputFormat: 'json',
    maskIdentifiers: true,
    includeBatteryDomain: true,
    includeStorageDomain: true,
    pollIntervalSeconds: 5,
  });

  const handleUpdateConfig = (patch: Partial<CodeGeneratorConfig>) => {
    setCodeConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleProbeUsb = async () => {
    setActiveTab('telemetry');
    const nav = navigator as NavigatorWithUsb;
    if (!nav.usb || typeof nav.usb.requestDevice !== 'function') {
      setStatusBanner({
        tone: 'warning',
        text: 'WebUSB is unavailable in this browser (requires desktop Chromium over HTTPS or localhost). Run xr_usb_telemetry.py on your host machine and import the JSON file.',
      });
      return;
    }

    setProbingUsb(true);
    try {
      const device = await nav.usb.requestDevice({
        filters: [{ vendorId: APPLE_VENDOR_ID }],
      });
      const liveSnapshot = buildWebUsbSnapshot(device);
      setSnapshot(liveSnapshot);
      setStatusBanner({
        tone: 'info',
        text: `Connected to ${liveSnapshot.deviceName} (${liveSnapshot.vendorIdHex}:${liveSnapshot.productIdHex}). Read-only USB descriptors updated.`,
      });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotFoundError') {
        setStatusBanner({
          tone: 'info',
          text: 'No Apple USB device was selected. Connect your unlocked iPhone via Lightning, tap Trust, or import an ideviceinfo snapshot.',
        });
      } else if (name === 'SecurityError') {
        setStatusBanner({
          tone: 'warning',
          text: 'Browser iframe permissions block direct WebUSB prompts here. Open outside an iframe or run the desktop Python/Swift scripts and import the JSON snapshot.',
        });
      } else {
        setStatusBanner({
          tone: 'warning',
          text: 'Could not claim WebUSB descriptor (macOS/Windows composite drivers may own the iPhone interface). Use pymobiledevice3 or IOKit locally and import the output.',
        });
      }
    } finally {
      setProbingUsb(false);
    }
  };

  const handleImportedSnapshot = (next: DeviceTelemetrySnapshot, summary: string) => {
    setSnapshot(next);
    setStatusBanner({ tone: 'info', text: summary });
    if (next.productType && next.productType.startsWith('iPhone')) {
      handleUpdateConfig({
        productType: next.productType,
        sourceVersion:
          next.productVersion && next.productVersion !== 'Unknown'
            ? next.productVersion
            : codeConfig.sourceVersion,
      });
    }
  };

  const handleResetBaseline = () => {
    setSnapshot(REFERENCE_XR_SNAPSHOT);
    setStatusBanner({
      tone: 'info',
      text: 'Restored static iPhone XR (iPhone11,8 · iOS 18.7.12) reference baseline.',
    });
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onProbeUsb={handleProbeUsb}
        probingUsb={probingUsb}
      />
      <MobileSectionNav activeTab={activeTab} onSelectTab={handleSelectTab} />

      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'telemetry' && (
          <TelemetryView
            snapshot={snapshot}
            sourceVersion={codeConfig.sourceVersion}
            targetVersion={codeConfig.targetVersion}
            productType={codeConfig.productType}
            maskIds={maskIds}
            onToggleMaskIds={() => setMaskIds((prev) => !prev)}
            onOpenImport={() => setImportOpen(true)}
            onResetBaseline={handleResetBaseline}
            onNavigate={handleSelectTab}
            statusBanner={statusBanner}
            onDismissBanner={() => setStatusBanner(null)}
          />
        )}

        {activeTab === 'compatibility' && (
          <CompatibilityView
            productType={codeConfig.productType}
            sourceVersion={codeConfig.sourceVersion}
            targetVersion={codeConfig.targetVersion}
            onChangeProductType={(productType) => handleUpdateConfig({ productType })}
            onChangeSourceVersion={(sourceVersion) => handleUpdateConfig({ sourceVersion })}
            onChangeTargetVersion={(targetVersion) => handleUpdateConfig({ targetVersion })}
            onNavigate={handleSelectTab}
          />
        )}

        {activeTab === 'api-bridge' && <ApiBridgeView />}

        {activeTab === 'code' && (
          <CodeWorkbenchView config={codeConfig} onUpdateConfig={handleUpdateConfig} />
        )}

        {activeTab === 'slides' && (
          <GoogleSlidesView
            snapshot={snapshot}
            sourceVersion={codeConfig.sourceVersion}
            targetVersion={codeConfig.targetVersion}
          />
        )}
      </main>

      <footer className="border-t border-[#DCE1E8] bg-white">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#64748B]">
          <span>PortLab — Authorized read-only USB diagnostics &amp; SDK compatibility tooling.</span>
          <span>Local browser processing · No lock bypasses or unsigned firmware tools</span>
        </div>
      </footer>

      <ImportTelemetryModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={handleImportedSnapshot}
      />
    </div>
  );
}
