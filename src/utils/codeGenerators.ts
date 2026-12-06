import type { CodeGeneratorConfig, GeneratedScript, ScriptId } from '../types/telemetry';
import { getHardwareProfile, parseIosVersion } from './compatibility';

function sanitizeIdentifier(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9.,_-]/g, '');
  return cleaned || fallback;
}

export function generateAllScripts(config: CodeGeneratorConfig): GeneratedScript[] {
  const productType = sanitizeIdentifier(config.productType, 'iPhone11,8');
  const profile = getHardwareProfile(productType);
  const srcParsed = parseIosVersion(config.sourceVersion);
  const tgtParsed = parseIosVersion(config.targetVersion);
  const srcVer = srcParsed.valid
    ? `${srcParsed.major}.${srcParsed.minor}.${srcParsed.patch}`
    : '18.7.12';
  const tgtVer = tgtParsed.valid
    ? `${tgtParsed.major}.${tgtParsed.minor}.${tgtParsed.patch}`
    : '27.0.1';
  const pollSeconds = Math.max(1, Math.min(60, Math.round(config.pollIntervalSeconds || 5)));

  const pythonTelemetry = `#!/usr/bin/env python3
"""
xr_usb_telemetry.py — Read-only USB telemetry exporter for ${profile.marketingName} (${productType})

Collects legitimate diagnostics over usbmuxd AFTER the device owner unlocks
their iPhone with its passcode and taps "Trust This Computer".
Does NOT bypass passcodes, Activation Lock, or carrier locks.

Install dependency:
    pip install pymobiledevice3
"""

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from typing import Any, Dict

try:
    from pymobiledevice3.lockdown import create_using_usbmux
    from pymobiledevice3.usbmux import list_devices
except ImportError:
    sys.stderr.write("Missing pymobiledevice3. Install with: pip install pymobiledevice3\\n")
    sys.exit(1)

MASK_IDENTIFIERS = ${config.maskIdentifiers ? 'True' : 'False'}
INCLUDE_BATTERY = ${config.includeBatteryDomain ? 'True' : 'False'}
INCLUDE_STORAGE = ${config.includeStorageDomain ? 'True' : 'False'}
OUTPUT_FORMAT = "${config.outputFormat}"
DEFAULT_INTERVAL_SEC = ${pollSeconds}


def mask_value(value: Any, tail: int = 4) -> Any:
    if not MASK_IDENTIFIERS or not isinstance(value, str):
        return value
    if len(value) <= tail + 4:
        return "*" * len(value)
    return f"{value[:4]}****{value[-tail:]}"


def collect_snapshot(serial: str | None = None) -> Dict[str, Any]:
    lockdown = create_using_usbmux(serial=serial, autopair=True)
    info = lockdown.all_values

    payload: Dict[str, Any] = {
        "captured_at": datetime.now(timezone.utc).isoformat(),
        "idVendor": 0x05AC,
        "idProduct": 0x12A8,
        "DeviceName": info.get("DeviceName"),
        "ProductType": info.get("ProductType"),
        "HardwareModel": info.get("HardwareModel"),
        "CPUArchitecture": info.get("CPUArchitecture"),
        "ProductVersion": info.get("ProductVersion"),
        "BuildVersion": info.get("BuildVersion"),
        "UniqueDeviceID": mask_value(info.get("UniqueDeviceID")),
        "SerialNumber": mask_value(info.get("SerialNumber")),
        "UniqueChipID": mask_value(str(info.get("UniqueChipID", ""))),
        "ActivationState": info.get("ActivationState"),
        "SIMStatus": info.get("SIMStatus"),
    }

    if INCLUDE_BATTERY:
        battery = lockdown.get_value(domain="com.apple.mobile.battery") or {}
        payload["BatteryCurrentCapacity"] = battery.get("BatteryCurrentCapacity")
        payload["BatteryIsCharging"] = battery.get("BatteryIsCharging")
        payload["ExternalConnected"] = battery.get("ExternalConnected")

    if INCLUDE_STORAGE:
        disk = lockdown.get_value(domain="com.apple.disk_usage") or {}
        payload["TotalDataCapacity"] = disk.get("TotalDataCapacity")
        payload["TotalDataAvailable"] = disk.get("TotalDataAvailable")

    return payload


def emit(snapshot: Dict[str, Any]) -> None:
    if OUTPUT_FORMAT == "kv":
        for key, value in snapshot.items():
            if value is not None:
                print(f"{key}: {value}")
        print("---")
    else:
        print(json.dumps(snapshot, indent=2))


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only iPhone USB telemetry over usbmuxd")
    parser.add_argument("--watch", action="store_true", help="Stream snapshots continuously")
    parser.add_argument("--interval", type=int, default=DEFAULT_INTERVAL_SEC, help="Poll interval (seconds)")
    parser.add_argument("--out", type=str, default="", help="Optional output file path (JSON)")
    args = parser.parse_args()

    usb_devices = [d for d in list_devices() if d.is_usb]
    if not usb_devices:
        sys.stderr.write("No USB-connected Apple devices found. Connect cable, unlock device, and tap Trust.\\n")
        return 2

    serial = usb_devices[0].serial
    while True:
        snapshot = collect_snapshot(serial=serial)
        if args.out:
            with open(args.out, "w", encoding="utf-8") as fh:
                json.dump(snapshot, fh, indent=2)
            print(f"Saved snapshot to {args.out}")
        else:
            emit(snapshot)
        if not args.watch:
            break
        time.sleep(max(1, args.interval))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`;

  const pythonTss = `#!/usr/bin/env python3
"""
check_tss_and_update.py — Official firmware signing & compatibility check

Queries Apple firmware signing status (via public IPSW.me metadata endpoint)
for ${profile.marketingName} (${productType}) comparing iOS ${srcVer} -> ${tgtVer}.

Security note:
- Apple Secure Boot enforces ECID-bound TSS signatures on every restore.
- Unsupported or unsigned iOS versions (such as forcing ${tgtVer} on ${productType})
  cannot be installed or spoofed over USB.
- Install only officially signed updates via Finder, Apple Devices, or Settings.
"""

import json
import sys
import urllib.error
import urllib.request
from typing import List, Tuple

PRODUCT_TYPE = "${productType}"
SOURCE_VERSION = "${srcVer}"
TARGET_VERSION = "${tgtVer}"
MAX_SUPPORTED_MAJOR = ${profile.maxIosMajor}
API_URL = f"https://api.ipsw.me/v4/device/{PRODUCT_TYPE}?type=ipsw"


def parse_version(raw: str) -> Tuple[int, int, int]:
    parts = [int(p) for p in raw.strip().split(".")[:3]]
    while len(parts) < 3:
        parts.append(0)
    return (parts[0], parts[1], parts[2])


def fetch_firmwares(url: str) -> List[dict]:
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "PortLab/1.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return data.get("firmwares", [])


def main() -> int:
    print(f"Device:         ${profile.marketingName} ({PRODUCT_TYPE} / ${profile.boardConfig})")
    print(f"SoC / RAM:      ${profile.soc} / ${profile.ramGb} GB")
    print(f"Transition:     iOS {SOURCE_VERSION} -> iOS {TARGET_VERSION}")
    print("-" * 60)

    tgt_tuple = parse_version(TARGET_VERSION)
    if tgt_tuple[0] > MAX_SUPPORTED_MAJOR:
        print(f"HARDWARE GATE:  BLOCKED — {PRODUCT_TYPE} max supported lineage is iOS {MAX_SUPPORTED_MAJOR}.x.")
        print("                Use Swift #available guards (iOSVersionBridge.swift) for SDK compatibility.")

    try:
        firmwares = fetch_firmwares(API_URL)
    except (urllib.error.URLError, TimeoutError) as exc:
        sys.stderr.write(f"Could not query live IPSW signing metadata: {exc}\\n")
        return 1

    signed = [fw for fw in firmwares if fw.get("signed") is True]
    print(f"Signed builds currently active for {PRODUCT_TYPE}: {len(signed)}")
    for fw in signed:
        print(f"  - iOS {fw.get('version')} (Build {fw.get('buildid')}) — SHA1 {fw.get('sha1sum', 'n/a')[:12]}...")

    target_match = next((fw for fw in firmwares if fw.get("version") == TARGET_VERSION), None)
    if not target_match:
        print(f"\\nTSS VERDICT:    NOT FOUND — No official IPSW exists for {PRODUCT_TYPE} on iOS {TARGET_VERSION}.")
        return 3
    if not target_match.get("signed"):
        print(f"\\nTSS VERDICT:    UNSIGNED — Apple TSS is no longer signing iOS {TARGET_VERSION} ({target_match.get('buildid')}).")
        return 4

    print(f"\\nTSS VERDICT:    SIGNED — iOS {TARGET_VERSION} ({target_match.get('buildid')}) is currently signed.")
    print("Official update path: Open Finder (macOS) or Apple Devices (Windows) and click 'Check for Update'.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`;

  const swiftUsbMonitor = `// USBTelemetryMonitor.swift — macOS host USB listener using IOKit
// Build & run on macOS:
//   swiftc -framework IOKit -framework Foundation USBTelemetryMonitor.swift -o usb_monitor
//   ./usb_monitor

import Foundation
import IOKit
import IOKit.usb

struct USBDeviceTelemetry: Codable {
    let timestamp: String
    let event: String
    let vendorID: String
    let productID: String
    let operatingMode: String
    let productName: String
    let serialNumber: String
    let locationID: String
    let bcdDevice: String
}

let appleVendorID: Int32 = 0x05AC
let shouldMaskIdentifiers: Bool = ${config.maskIdentifiers ? 'true' : 'false'}

func classifyAppleMode(productID: Int) -> String {
    switch productID {
    case 0x12A8, 0x12A0: return "Normal (Composite / usbmuxd)"
    case 0x1281:         return "Recovery (iBoot)"
    case 0x1227:         return "DFU (BootROM)"
    case 0x1222:         return "WTF / Diagnostics"
    case 0x12AB:         return "iPad Composite (usbmuxd)"
    default:             return "Other Apple USB Peripheral"
    }
}

func maskIfNeeded(_ value: String) -> String {
    guard shouldMaskIdentifiers, value.count > 8 else { return value }
    return "\\(value.prefix(4))****\\(value.suffix(4))"
}

func readRegistryString(_ service: io_service_t, key: String) -> String {
    guard let prop = IORegistryEntryCreateCFProperty(service, key as CFString, kCFAllocatorDefault, 0)?.takeRetainedValue(),
          let str = prop as? String else {
        return "Unavailable"
    }
    return str
}

func readRegistryInt(_ service: io_service_t, key: String) -> Int {
    guard let prop = IORegistryEntryCreateCFProperty(service, key as CFString, kCFAllocatorDefault, 0)?.takeRetainedValue(),
          let num = prop as? NSNumber else {
        return 0
    }
    return num.intValue
}

func emitEvent(_ eventName: String, iterator: io_iterator_t) {
    let iso = ISO8601DateFormatter()
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.prettyPrinted, .sortedKeys]

    while case let device = IOIteratorNext(iterator), device != 0 {
        defer { IOObjectRelease(device) }
        let vid = readRegistryInt(device, key: "idVendor")
        let pid = readRegistryInt(device, key: "idProduct")
        let loc = readRegistryInt(device, key: "locationID")
        let bcd = readRegistryInt(device, key: "bcdDevice")
        let name = readRegistryString(device, key: "USB Product Name")
        let serial = maskIfNeeded(readRegistryString(device, key: "USB Serial Number"))

        let record = USBDeviceTelemetry(
            timestamp: iso.string(from: Date()),
            event: eventName,
            vendorID: String(format: "0x%04X", vid),
            productID: String(format: "0x%04X", pid),
            operatingMode: classifyAppleMode(productID: pid),
            productName: name,
            serialNumber: serial,
            locationID: String(format: "0x%08X", loc),
            bcdDevice: String(format: "0x%04X", bcd)
        )

        if let data = try? encoder.encode(record), let json = String(data: data, encoding: .utf8) {
            print(json)
            fflush(stdout)
        }
    }
}

let matching = IOServiceMatching(kIOUSBDeviceClassName) as NSMutableDictionary
matching["idVendor"] = NSNumber(value: appleVendorID)

guard let notifyPort = IONotificationPortCreate(kIOMainPortDefault) else {
    fputs("Failed to create IOKit notification port.\\n", stderr)
    exit(1)
}

let runLoopSource = IONotificationPortGetRunLoopSource(notifyPort).takeUnretainedValue()
CFRunLoopAddSource(CFRunLoopGetCurrent(), runLoopSource, .defaultMode)

var addedIter: io_iterator_t = 0
let status = IOServiceAddMatchingNotification(
    notifyPort,
    kIOFirstMatchNotification,
    matching,
    { _, iter in emitEvent("ATTACHED", iterator: iter) },
    nil,
    &addedIter
)

guard status == KERN_SUCCESS else {
    fputs("Failed to register USB attach notification: \\(status)\\n", stderr)
    exit(1)
}

fputs("Monitoring Apple USB devices (VID 0x05AC) for ${profile.marketingName} (${productType})...\\n", stderr)
emitEvent("CONNECTED", iterator: addedIter)
CFRunLoopRun()
`;

  const swiftBridge = `// iOSVersionBridge.swift — Authentic iOS SDK compatibility & authorized owner unlock
// Target baseline: ${profile.marketingName} (${productType}) running iOS ${srcVer}
// Bridges compile-time checks for newer SDKs (e.g. target iOS ${tgtVer}) without spoofing SystemVersion.

import Foundation
import LocalAuthentication
#if canImport(UIKit)
import UIKit
#endif

public struct DeviceRuntimeReport: Codable, Sendable {
    public let machineIdentifier: String
    public let osVersion: String
    public let physicalMemoryGiB: Double
    public let supportsTargetAPI: Bool
    public let batteryPercent: Int?
    public let ownerVerified: Bool
}

public enum RuntimeCompatibilityBridge {
    /// Target SDK version threshold used for graceful feature routing.
    public static let targetVersion = OperatingSystemVersion(
        majorVersion: ${tgtParsed.valid ? tgtParsed.major : 27},
        minorVersion: ${tgtParsed.valid ? tgtParsed.minor : 0},
        patchVersion: ${tgtParsed.valid ? tgtParsed.patch : 1}
    )

    /// Reads the authentic hardware identifier (e.g. "iPhone11,8" for iPhone XR).
    public static func hardwareMachineIdentifier() -> String {
        var size = 0
        sysctlbyname("hw.machine", nil, &size, nil, 0)
        var buffer = [CChar](repeating: 0, count: max(size, 1))
        sysctlbyname("hw.machine", &buffer, &size, nil, 0)
        return String(cString: buffer)
    }

    /// True only when running on an authentic signed OS >= ${tgtVer}.
    public static func supportsTargetSDKAtRuntime() -> Bool {
        ProcessInfo.processInfo.isOperatingSystemAtLeast(targetVersion)
    }

    /// Prompts the device owner via Face ID / Touch ID / passcode (Secure Enclave).
    /// Standard Apple authorization — never bypasses device locks.
    public static func requestOwnerAuthorization(
        reason: String = "Authorize diagnostic telemetry export"
    ) async throws -> Bool {
        let context = LAContext()
        var evalError: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &evalError) else {
            throw evalError ?? LAError(.passcodeNotSet)
        }
        return try await context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason)
    }

    /// Executes the appropriate code path for ${srcVer} vs ${tgtVer} gracefully.
    public static func executeCompatibleFeature<T>(
        modernPath: () throws -> T,
        ios${srcParsed.valid ? srcParsed.major : 18}Fallback: () throws -> T
    ) rethrows -> T {
        if supportsTargetSDKAtRuntime() {
            return try modernPath()
        } else {
            return try ios${srcParsed.valid ? srcParsed.major : 18}Fallback()
        }
    }

    @MainActor
    public static func collectReport(verifyOwner: Bool = false) async -> DeviceRuntimeReport {
        let ver = ProcessInfo.processInfo.operatingSystemVersion
        let versionString = "\\(ver.majorVersion).\\(ver.minorVersion).\\(ver.patchVersion)"
        let memGiB = (Double(ProcessInfo.processInfo.physicalMemory) / 1_073_741_824.0 * 100).rounded() / 100

        var batteryPct: Int? = nil
        #if canImport(UIKit)
        UIDevice.current.isBatteryMonitoringEnabled = true
        let level = UIDevice.current.batteryLevel
        if level >= 0 {
            batteryPct = Int((level * 100).rounded())
        }
        #endif

        var verified = false
        if verifyOwner {
            verified = (try? await requestOwnerAuthorization()) ?? false
        }

        return DeviceRuntimeReport(
            machineIdentifier: hardwareMachineIdentifier(),
            osVersion: versionString,
            physicalMemoryGiB: memGiB,
            supportsTargetAPI: supportsTargetSDKAtRuntime(),
            batteryPercent: batteryPct,
            ownerVerified: verified
        )
    }
}
`;

  const scripts: Array<Omit<GeneratedScript, 'lineCount'>> = [
    {
      id: 'xr_usb_telemetry.py',
      title: 'USB Lockdown Telemetry',
      language: 'python',
      platform: 'macOS / Linux / Windows',
      runtimeRequirement: 'Python 3.10+ · pymobiledevice3',
      purpose: 'Reads real device info, battery, storage, and activation state over usbmuxd after owner Trust pairing.',
      runCommand: `python3 xr_usb_telemetry.py --out xr_snapshot.json`,
      code: pythonTelemetry,
    },
    {
      id: 'check_tss_and_update.py',
      title: 'Official TSS Signing Checker',
      language: 'python',
      platform: 'macOS / Linux / Windows',
      runtimeRequirement: 'Python 3.10+ (stdlib only)',
      purpose: `Queries live Apple firmware signing status for ${productType} and validates ${srcVer} → ${tgtVer} eligibility.`,
      runCommand: `python3 check_tss_and_update.py`,
      code: pythonTss,
    },
    {
      id: 'USBTelemetryMonitor.swift',
      title: 'IOKit USB Host Monitor',
      language: 'swift',
      platform: 'macOS 13+',
      runtimeRequirement: 'Swift 5.9+ · IOKit.usb',
      purpose: 'Watches Apple VID 0x05AC attach events and classifies Normal, Recovery, and DFU modes as JSON.',
      runCommand: `swiftc -framework IOKit USBTelemetryMonitor.swift -o usb_monitor && ./usb_monitor`,
      code: swiftUsbMonitor,
    },
    {
      id: 'iOSVersionBridge.swift',
      title: 'iOS SDK Availability Bridge',
      language: 'swift',
      platform: 'iOS 18.0+ (Xcode)',
      runtimeRequirement: 'Swift 5.9+ · LocalAuthentication',
      purpose: `Guards iOS ${tgtVer} APIs cleanly on iPhone XR (${srcVer}) with standard Face ID / passcode authorization.`,
      runCommand: `Add iOSVersionBridge.swift to your Xcode target (Deployment Target: iOS ${srcParsed.valid ? srcParsed.major : 18}.0)`,
      code: swiftBridge,
    },
  ];

  return scripts.map((s) => ({
    ...s,
    lineCount: s.code.trimEnd().split('\n').length,
  }));
}

export function findGeneratedScript(config: CodeGeneratorConfig, id: ScriptId): GeneratedScript {
  const all = generateAllScripts(config);
  return all.find((s) => s.id === id) ?? all[0];
}
