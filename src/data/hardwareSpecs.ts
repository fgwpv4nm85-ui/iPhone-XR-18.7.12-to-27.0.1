import type {
  ApiBridgeEntry,
  DeviceTelemetrySnapshot,
  HardwareProfile,
  PowerTelemetryPoint,
  UsbEndpointDescriptor,
} from '../types/telemetry';

export const APPLE_VENDOR_ID = 0x05ac;

export const APPLE_USB_PRODUCT_IDS: Record<
  number,
  { label: string; mode: DeviceTelemetrySnapshot['usbMode']; note: string }
> = {
  0x12a8: {
    label: 'iPhone Composite (PTP + usbmuxd)',
    mode: 'Normal (Composite / usbmuxd)',
    note: 'Standard booted iOS composite device exposing PTP and Apple Mobile Device Service bulk endpoints.',
  },
  0x12a0: {
    label: 'iPhone Composite (Legacy)',
    mode: 'Normal (Composite / usbmuxd)',
    note: 'Earlier booted iPhone USB composite configuration.',
  },
  0x1281: {
    label: 'Apple Mobile Device (Recovery Mode)',
    mode: 'Recovery (iBoot)',
    note: 'Device halted in iBoot recovery stage awaiting signed restore or update via Finder / Apple Devices.',
  },
  0x1227: {
    label: 'Apple Mobile Device (DFU Mode)',
    mode: 'DFU (BootROM)',
    note: 'Low-level Device Firmware Upgrade mode inside SecureROM; requires Apple-signed firmware manifest.',
  },
  0x1222: {
    label: 'Apple Mobile Device (WTF Mode)',
    mode: 'WTF / Diagnostics',
    note: 'Pre-boot diagnostic transfer stage.',
  },
  0x12ab: {
    label: 'iPad Composite (usbmuxd)',
    mode: 'Normal (Composite / usbmuxd)',
    note: 'Standard booted iPad composite USB descriptor.',
  },
};

export const HARDWARE_PROFILES: HardwareProfile[] = [
  {
    productType: 'iPhone11,8',
    marketingName: 'iPhone XR',
    boardConfig: 'N841AP',
    soc: 'Apple A12 Bionic',
    chipId: '0x8020 (T8020)',
    gpuFamily: 'Apple GPU Family 5',
    ramGb: 3,
    connector: 'Lightning (USB 2.0)',
    maxIosMajor: 18,
    latestExpectedLineage: 'iOS 18.x',
    usbSpeed: 'High-Speed 480 Mbps',
    releaseYear: 2018,
    supportNotes:
      'Supported through the iOS 18 security update lineage. Newer major OS families require newer SoC/RAM baselines and signed ApTickets.',
  },
  {
    productType: 'iPhone12,1',
    marketingName: 'iPhone 11',
    boardConfig: 'N104AP',
    soc: 'Apple A13 Bionic',
    chipId: '0x8030 (T8030)',
    gpuFamily: 'Apple GPU Family 6',
    ramGb: 4,
    connector: 'Lightning (USB 2.0)',
    maxIosMajor: 26,
    latestExpectedLineage: 'iOS 26.x',
    usbSpeed: 'High-Speed 480 Mbps',
    releaseYear: 2019,
    supportNotes: 'Supports beyond iOS 18 with 4 GB LPDDR4X memory and Apple A13 Bionic.',
  },
  {
    productType: 'iPhone14,5',
    marketingName: 'iPhone 13',
    boardConfig: 'D17AP',
    soc: 'Apple A15 Bionic',
    chipId: '0x8110 (T8110)',
    gpuFamily: 'Apple GPU Family 8',
    ramGb: 4,
    connector: 'Lightning (USB 2.0)',
    maxIosMajor: 27,
    latestExpectedLineage: 'iOS 27.x (verify TSS)',
    usbSpeed: 'High-Speed 480 Mbps',
    releaseYear: 2021,
    supportNotes: 'Eligible for newer signed major releases when actively signed by Apple TSS servers.',
  },
  {
    productType: 'iPhone16,1',
    marketingName: 'iPhone 15 Pro',
    boardConfig: 'D83AP',
    soc: 'Apple A17 Pro',
    chipId: '0x8130 (T8130)',
    gpuFamily: 'Apple GPU Family 9',
    ramGb: 8,
    connector: 'USB-C (USB 3.2 Gen 2)',
    maxIosMajor: 27,
    latestExpectedLineage: 'iOS 27.x (verify TSS)',
    usbSpeed: 'SuperSpeed 10 Gbps',
    releaseYear: 2023,
    supportNotes: '8 GB RAM and USB 3 controller; eligible only for firmware manifests currently signed by Apple TSS.',
  },
];

export const TARGET_VERSION_PRESETS = [
  { value: '27.0.1', label: 'iOS 27.0.1 (Requested target)' },
  { value: '26.2.0', label: 'iOS 26.2.0' },
  { value: '18.7.12', label: 'iOS 18.7.12 (Current XR lineage)' },
  { value: '18.6.2', label: 'iOS 18.6.2 (Older iOS 18 build)' },
];

export const XR_USB_ENDPOINTS: UsbEndpointDescriptor[] = [
  {
    configuration: 4,
    interfaceNumber: 0,
    interfaceName: 'PTP / Still Image Capture',
    endpointAddress: '0x81',
    direction: 'IN',
    transferType: 'Bulk',
    maxPacketSizeBytes: 512,
    protocolNote: 'Media transfer (only enumerated after device unlock & Trust)',
  },
  {
    configuration: 4,
    interfaceNumber: 0,
    interfaceName: 'PTP / Still Image Capture',
    endpointAddress: '0x02',
    direction: 'OUT',
    transferType: 'Bulk',
    maxPacketSizeBytes: 512,
    protocolNote: 'Host command channel for image capture sessions',
  },
  {
    configuration: 4,
    interfaceNumber: 0,
    interfaceName: 'PTP Interrupt Events',
    endpointAddress: '0x83',
    direction: 'IN',
    transferType: 'Interrupt',
    maxPacketSizeBytes: 64,
    protocolNote: 'Asynchronous object/session state notification pipe',
  },
  {
    configuration: 4,
    interfaceNumber: 1,
    interfaceName: 'Apple Mobile Device (usbmuxd)',
    endpointAddress: '0x84',
    direction: 'IN',
    transferType: 'Bulk',
    maxPacketSizeBytes: 512,
    protocolNote: 'Multiplexed TCP-over-USB frames for lockdownd (port 62078)',
  },
  {
    configuration: 4,
    interfaceNumber: 1,
    interfaceName: 'Apple Mobile Device (usbmuxd)',
    endpointAddress: '0x05',
    direction: 'OUT',
    transferType: 'Bulk',
    maxPacketSizeBytes: 512,
    protocolNote: 'Host-to-device TLS paired session packets (plist RPC)',
  },
  {
    configuration: 4,
    interfaceNumber: 2,
    interfaceName: 'USB Ethernet / NCM Control',
    endpointAddress: '0x86',
    direction: 'IN',
    transferType: 'Interrupt',
    maxPacketSizeBytes: 16,
    protocolNote: 'Personal Hotspot / RemoteXPC link state descriptor',
  },
];

export const XR_REFERENCE_POWER_SERIES: PowerTelemetryPoint[] = [
  { minuteOffset: 0, label: 'T-20m', vbusVolts: 5.02, currentMa: 480, tempC: 27.4, batteryPct: 68 },
  { minuteOffset: 4, label: 'T-16m', vbusVolts: 5.05, currentMa: 920, tempC: 28.1, batteryPct: 70 },
  { minuteOffset: 8, label: 'T-12m', vbusVolts: 5.08, currentMa: 1380, tempC: 29.5, batteryPct: 73 },
  { minuteOffset: 12, label: 'T-08m', vbusVolts: 5.06, currentMa: 1410, tempC: 30.2, batteryPct: 76 },
  { minuteOffset: 16, label: 'T-04m', vbusVolts: 5.04, currentMa: 1120, tempC: 29.8, batteryPct: 79 },
  { minuteOffset: 20, label: 'T-00m', vbusVolts: 5.03, currentMa: 890, tempC: 29.1, batteryPct: 81 },
];

export const REFERENCE_XR_SNAPSHOT: DeviceTelemetrySnapshot = {
  source: 'reference',
  capturedAt: 'Static hardware baseline',
  sourceNote:
    'Published iPhone XR (iPhone11,8) reference profile. Connect via WebUSB or import real ideviceinfo / pymobiledevice3 JSON to inspect your physical device.',
  deviceName: 'iPhone XR (Reference Baseline)',
  marketingModel: 'iPhone XR',
  productType: 'iPhone11,8',
  hardwareModel: 'N841AP',
  socName: 'Apple A12 Bionic (6-core)',
  cpuArchitecture: 'arm64e',
  productVersion: '18.7.12',
  buildVersion: '22H124',
  udid: '00008020-0000000000000000',
  serialNumber: 'REFERENCE-N841AP',
  ecidHex: '0x0000000000000000',
  vendorIdHex: '0x05AC',
  productIdHex: '0x12A8',
  usbMode: 'Normal (Composite / usbmuxd)',
  usbSpeedLabel: 'USB 2.0 High-Speed (480 Mbps)',
  bcdDevice: '0x1102',
  activationState: 'Activated (Reference)',
  simStatus: 'kCTSIMSupportSIMStatusReady',
  carrierLockState: 'Verify via Settings → General → About → Carrier Lock',
  trustedPairStatus: 'Awaiting user-authorized USB pairing',
  batteryCapacityPct: 81,
  batteryCharging: true,
  batteryCycleCount: 412,
  batteryVoltageMv: 4118,
  batteryTempC: 29.1,
  vbusVoltageMv: 5030,
  vbusCurrentMa: 890,
  storageTotalGb: 64.0,
  storageAvailableGb: 19.4,
  ramGb: 3,
  rawFieldCount: 24,
  endpoints: XR_USB_ENDPOINTS,
  powerSeries: XR_REFERENCE_POWER_SERIES,
};

export const SAMPLE_IDEVICEINFO_TEXT = `DeviceName: Alex iPhone XR
ProductType: iPhone11,8
HardwareModel: N841AP
ProductVersion: 18.7.12
BuildVersion: 22H124
CPUArchitecture: arm64e
UniqueDeviceID: 00008020-001A4D2C34E8002E
SerialNumber: F2LXR894KXL5
UniqueChipID: 4612398471122
ActivationState: Activated
SIMStatus: kCTSIMSupportSIMStatusReady
CarrierBundleInfoArray: Unlocked
BatteryCurrentCapacity: 74
BatteryIsCharging: true
CycleCount: 528
Voltage: 4042
Temperature: 3140
TotalDataCapacity: 63989489664
TotalDataAvailable: 14820413440`;

export const API_BRIDGE_ENTRIES: ApiBridgeEntry[] = [
  {
    id: 'processinfo-version',
    symbol: 'ProcessInfo.isOperatingSystemAtLeast(_:)',
    framework: 'Foundation',
    category: 'Concurrency',
    minIos: '8.0',
    statusOnXr18: 'native',
    statusLabel: 'Native on iOS 18.7.12',
    hardwareRequirement: 'Any ARM64 / ARM64e',
    summary: 'Runtime check against the authentic signed kernel OS version without mutating SystemVersion.',
    fallbackStrategy: 'Use directly for runtime feature gating alongside compile-time #available checks.',
    swiftSnippet: `let target = OperatingSystemVersion(
    majorVersion: 27,
    minorVersion: 0,
    patchVersion: 1
)
if ProcessInfo.processInfo.isOperatingSystemAtLeast(target) {
    // Run newer SDK path on authentic OS >= 27.0.1
} else {
    // Graceful iOS 18.7.12 path for iPhone XR
}`,
  },
  {
    id: 'lacontext-auth',
    symbol: 'LAContext.evaluatePolicy(_:localizedReason:)',
    framework: 'LocalAuthentication',
    category: 'Security & Auth',
    minIos: '8.0',
    statusOnXr18: 'native',
    statusLabel: 'Native on iOS 18.7.12',
    hardwareRequirement: 'TrueDepth Face ID / Passcode (SEP)',
    summary: 'Performs user-authorized biometric or device passcode unlock inside the Secure Enclave.',
    fallbackStrategy: 'Always use .deviceOwnerAuthentication so passcode remains an accessible fallback.',
    swiftSnippet: `import LocalAuthentication

func verifyAuthorizedOwner() async throws -> Bool {
    let context = LAContext()
    var error: NSError?
    guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
        throw error ?? LAError(.passcodeNotSet)
    }
    return try await context.evaluatePolicy(
        .deviceOwnerAuthentication,
        localizedReason: "Authorize diagnostic session export"
    )
}`,
  },
  {
    id: 'external-accessory',
    symbol: 'EAAccessoryManager.shared().connectedAccessories',
    framework: 'ExternalAccessory',
    category: 'USB & Accessories',
    minIos: '3.0',
    statusOnXr18: 'native',
    statusLabel: 'Native on iOS 18.7.12',
    hardwareRequirement: 'Lightning (MFi accessory protocol)',
    summary: 'Enumerates authorized MFi Lightning accessories attached to an iPhone XR with declared Info.plist protocols.',
    fallbackStrategy: 'For host-to-iPhone diagnostics from macOS/Linux/Windows, use IOKit or usbmuxd/pymobiledevice3.',
    swiftSnippet: `import ExternalAccessory

let accessories = EAAccessoryManager.shared().connectedAccessories.map { item in
    "\\(item.name) (FW \\(item.firmwareRevision), Proto: \\(item.protocolStrings.joined(separator: ",")))"
}`,
  },
  {
    id: 'accessory-setup-kit',
    symbol: 'ASAccessorySession',
    framework: 'AccessorySetupKit',
    category: 'USB & Accessories',
    minIos: '18.0',
    statusOnXr18: 'native',
    statusLabel: 'Native on iOS 18.7.12',
    hardwareRequirement: 'iOS 18.0+, Bluetooth / Wi-Fi discovery',
    summary: 'Privacy-preserving accessory discovery introduced in iOS 18 for companion hardware setup.',
    fallbackStrategy: 'Guard with #available(iOS 18.0, *) when also supporting older iOS releases.',
    swiftSnippet: `if #available(iOS 18.0, *) {
    // Activate ASAccessorySession for user-approved peripheral pairing
}`,
  },
  {
    id: 'driverkit-usb',
    symbol: 'IOUserUSBHostDevice (USBDriverKit)',
    framework: 'DriverKit',
    category: 'USB & Accessories',
    minIos: '16.0 (iPadOS only)',
    statusOnXr18: 'hardware-limited',
    statusLabel: 'Unavailable on iPhone XR',
    hardwareRequirement: 'M-series iPadOS / macOS USB host stack',
    summary: 'User-space USB host drivers are restricted to macOS and supported iPadOS hardware, not iPhone Lightning.',
    fallbackStrategy: 'Run IOKit USB host telemetry from macOS Swift or pymobiledevice3 on desktop.',
    swiftSnippet: `#if os(macOS)
import IOKit.usb
// Run USBTelemetryMonitor.swift on the macOS host
#else
// iPhone acts as USB peripheral; query host via authorized lockdownd session
#endif`,
  },
  {
    id: 'swiftui-glass-surface',
    symbol: 'Modern Window & Surface Modifiers (SDK 26+/27+)',
    framework: 'SwiftUI',
    category: 'SwiftUI & UIKit',
    minIos: '26.0',
    statusOnXr18: 'guard',
    statusLabel: 'Guard with #available',
    hardwareRequirement: 'Xcode newer SDK with iOS 18.0 deployment target',
    summary: 'Post-iOS-18 visual surface modifiers require compile-time availability guards so binaries still launch on iPhone XR.',
    fallbackStrategy: 'Fallback to .ultraThinMaterial or crisp 1pt hairline borders on iOS 18.7.12.',
    swiftSnippet: `extension View {
    @ViewBuilder
    func compatibleTelemetrySurface() -> some View {
        if #available(iOS 26.0, *) {
            // Replace with target SDK modifier when building in newer Xcode
            self.background(.regularMaterial, in: RoundedRectangle(cornerRadius: 10))
        } else {
            self.background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 10))
        }
    }
}`,
  },
  {
    id: 'devicecheck-attest',
    symbol: 'DCAppAttestService.shared',
    framework: 'DeviceCheck',
    category: 'Security & Auth',
    minIos: '14.0',
    statusOnXr18: 'native',
    statusLabel: 'Native on iOS 18.7.12',
    hardwareRequirement: 'Secure Enclave (A12 Bionic supported)',
    summary: 'Generates hardware-backed cryptographic attestations verifying authentic device integrity without spoofing OS identity.',
    fallbackStrategy: 'Verify isSupported before invoking generateKey(); Simulator returns false.',
    swiftSnippet: `import DeviceCheck

let attest = DCAppAttestService.shared
if attest.isSupported {
    let keyId = try await attest.generateKey()
    print("Hardware attestation key:", keyId)
}`,
  },
  {
    id: 'swift-concurrency-task',
    symbol: 'TaskGroup / AsyncStream Telemetry Pipeline',
    framework: 'Swift Concurrency',
    category: 'Concurrency',
    minIos: '13.0',
    statusOnXr18: 'native',
    statusLabel: 'Native on iOS 18.7.12',
    hardwareRequirement: 'Swift 5.5+ / Swift 6 strict concurrency',
    summary: 'Structured concurrency and back-deployable async streams run cleanly on iOS 18.7.12 and future SDKs identically.',
    fallbackStrategy: 'No version fork required; adopt Sendable models across deployment targets.',
    swiftSnippet: `struct PowerSample: Sendable, Codable {
    let timestamp: Date
    let batteryLevel: Float
    let thermalState: Int
}`,
  },
  {
    id: 'metal-raytracing',
    symbol: 'MTLDevice.supportsFamily(.apple9) / Hardware Ray Tracing',
    framework: 'Metal',
    category: 'Metal & GPU',
    minIos: '17.0',
    statusOnXr18: 'hardware-limited',
    statusLabel: 'Hardware-limited (A12)',
    hardwareRequirement: 'Apple A17 Pro+ (Apple GPU Family 9)',
    summary: 'iPhone XR houses an Apple A12 GPU (Family 5, 3 GB RAM); newer shader/ML hardware features cannot be enabled by changing OS version numbers.',
    fallbackStrategy: 'Query device.supportsFamily(.apple5) at runtime and select lightweight raster shaders.',
    swiftSnippet: `import Metal

if let device = MTLCreateSystemDefaultDevice() {
    let isModernGpu = device.supportsFamily(.apple9)
    let supportsXrBaseline = device.supportsFamily(.apple5)
    print("XR GPU Family 5:", supportsXrBaseline, "Family 9:", isModernGpu)
}`,
  },
  {
    id: 'foundation-models-ram',
    symbol: 'On-Device High-RAM Neural / SDK 26–27 Frameworks',
    framework: 'System ML Runtime',
    category: 'Metal & GPU',
    minIos: '26.0',
    statusOnXr18: 'hardware-limited',
    statusLabel: 'Hardware-limited (3 GB RAM)',
    hardwareRequirement: '8 GB+ RAM & A17 Pro / M-series Neural Engine',
    summary: 'High-memory on-device runtime APIs check physical SoC and RAM entitlements at boot; spoofing ProductVersion does not unlock them.',
    fallbackStrategy: 'Detect ProcessInfo.processInfo.physicalMemory and route heavy workloads off-device.',
    swiftSnippet: `let ramBytes = ProcessInfo.processInfo.physicalMemory
let ramGiB = Double(ramBytes) / 1_073_741_824.0
let canRunHeavyLocalModel = ramGiB >= 7.5 // iPhone XR reports ~2.8 GiB usable`,
  },
];
