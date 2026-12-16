export type WorkspaceTab = 'telemetry' | 'compatibility' | 'api-bridge' | 'code' | 'slides';

export type TelemetrySourceKind = 'reference' | 'imported' | 'webusb';

export type UsbOperatingMode =
  | 'Normal (Composite / usbmuxd)'
  | 'Recovery (iBoot)'
  | 'DFU (BootROM)'
  | 'WTF / Diagnostics'
  | 'Unclassified USB Device';

export interface UsbEndpointDescriptor {
  configuration: number;
  interfaceNumber: number;
  interfaceName: string;
  endpointAddress: string;
  direction: 'IN' | 'OUT';
  transferType: 'Bulk' | 'Interrupt' | 'Isochronous' | 'Control';
  maxPacketSizeBytes: number;
  protocolNote: string;
}

export interface PowerTelemetryPoint {
  minuteOffset: number;
  label: string;
  vbusVolts: number;
  currentMa: number;
  tempC: number;
  batteryPct: number;
}

export interface DeviceTelemetrySnapshot {
  source: TelemetrySourceKind;
  capturedAt: string;
  sourceNote: string;
  deviceName: string;
  marketingModel: string;
  productType: string;
  hardwareModel: string;
  socName: string;
  cpuArchitecture: string;
  productVersion: string;
  buildVersion: string;
  udid: string;
  serialNumber: string;
  ecidHex: string;
  vendorIdHex: string;
  productIdHex: string;
  usbMode: UsbOperatingMode;
  usbSpeedLabel: string;
  bcdDevice: string;
  activationState: string;
  simStatus: string;
  carrierLockState: string;
  trustedPairStatus: string;
  batteryCapacityPct: number | null;
  batteryCharging: boolean | null;
  batteryCycleCount: number | null;
  batteryVoltageMv: number | null;
  batteryTempC: number | null;
  vbusVoltageMv: number | null;
  vbusCurrentMa: number | null;
  storageTotalGb: number | null;
  storageAvailableGb: number | null;
  ramGb: number | null;
  rawFieldCount: number;
  endpoints: UsbEndpointDescriptor[];
  powerSeries: PowerTelemetryPoint[];
}

export interface ParseResult {
  ok: true;
  snapshot: DeviceTelemetrySnapshot;
  format: 'json' | 'ideviceinfo' | 'ioreg';
  parsedKeys: number;
}

export interface ParseFailure {
  ok: false;
  error: string;
}

export type TelemetryParseOutcome = ParseResult | ParseFailure;

export interface HardwareProfile {
  productType: string;
  marketingName: string;
  boardConfig: string;
  soc: string;
  chipId: string;
  gpuFamily: string;
  ramGb: number;
  connector: string;
  maxIosMajor: number;
  latestExpectedLineage: string;
  usbSpeed: string;
  releaseYear: number;
  supportNotes: string;
}

export type GateStatus = 'pass' | 'warning' | 'blocked';

export interface CompatibilityGate {
  id: string;
  title: string;
  status: GateStatus;
  statusLabel: string;
  requirement: string;
  observed: string;
  detail: string;
}

export interface CompatibilityReport {
  device: HardwareProfile;
  sourceVersion: string;
  targetVersion: string;
  overallStatus: GateStatus;
  overallVerdict: string;
  summary: string;
  canApplyDirectly: boolean;
  gates: CompatibilityGate[];
  recommendedActions: Array<{
    title: string;
    description: string;
    targetTab: WorkspaceTab;
    actionLabel: string;
  }>;
}

export type ApiCategory =
  | 'All'
  | 'USB & Accessories'
  | 'Security & Auth'
  | 'SwiftUI & UIKit'
  | 'Concurrency'
  | 'Metal & GPU';

export type ApiAvailabilityStatus = 'native' | 'guard' | 'hardware-limited';

export interface ApiBridgeEntry {
  id: string;
  symbol: string;
  framework: string;
  category: Exclude<ApiCategory, 'All'>;
  minIos: string;
  statusOnXr18: ApiAvailabilityStatus;
  statusLabel: string;
  hardwareRequirement: string;
  summary: string;
  fallbackStrategy: string;
  swiftSnippet: string;
}

export type ScriptId =
  | 'xr_usb_telemetry.py'
  | 'check_tss_and_update.py'
  | 'USBTelemetryMonitor.swift'
  | 'iOSVersionBridge.swift';

export interface CodeGeneratorConfig {
  productType: string;
  sourceVersion: string;
  targetVersion: string;
  outputFormat: 'json' | 'kv';
  maskIdentifiers: boolean;
  includeBatteryDomain: boolean;
  includeStorageDomain: boolean;
  pollIntervalSeconds: number;
}

export interface GeneratedScript {
  id: ScriptId;
  title: string;
  language: 'python' | 'swift';
  platform: string;
  runtimeRequirement: string;
  purpose: string;
  runCommand: string;
  code: string;
  lineCount: number;
}
