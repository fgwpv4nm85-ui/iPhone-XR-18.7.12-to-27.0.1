import {
  APPLE_USB_PRODUCT_IDS,
  HARDWARE_PROFILES,
  REFERENCE_XR_SNAPSHOT,
  XR_REFERENCE_POWER_SERIES,
  XR_USB_ENDPOINTS,
} from '../data/hardwareSpecs';
import type {
  DeviceTelemetrySnapshot,
  PowerTelemetryPoint,
  TelemetryParseOutcome,
  UsbOperatingMode,
} from '../types/telemetry';

export function formatHexId(value: number, width = 4): string {
  return `0x${value.toString(16).toUpperCase().padStart(width, '0')}`;
}

export function classifyAppleUsbProduct(
  vendorId: number,
  productId: number
): { label: string; mode: UsbOperatingMode; note: string } {
  if (vendorId !== 0x05ac) {
    return {
      label: `Non-Apple USB device (${formatHexId(vendorId)}:${formatHexId(productId)})`,
      mode: 'Unclassified USB Device',
      note: 'Vendor ID does not match Apple Inc. (0x05AC). Verify cable or hub passthrough.',
    };
  }
  const known = APPLE_USB_PRODUCT_IDS[productId];
  if (known) {
    return known;
  }
  return {
    label: `Apple USB device (${formatHexId(productId)})`,
    mode: 'Unclassified USB Device',
    note: 'Apple Vendor ID detected; Product ID is not in the standard iPhone Normal/Recovery/DFU table.',
  };
}

export function maskIdentifier(raw: string, visibleTail = 4): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('REFERENCE-') || /^0x0+$/.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.length <= visibleTail + 2) {
    return '•'.repeat(Math.max(4, trimmed.length));
  }
  const prefixLen = trimmed.startsWith('0x') ? 4 : Math.min(4, trimmed.length - visibleTail - 2);
  const head = trimmed.slice(0, prefixLen);
  const tail = trimmed.slice(-visibleTail);
  return `${head}••••${tail}`;
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/[^\d.-]/g, '');
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === 'yes' || lower === '1') return true;
    if (lower === 'false' || lower === 'no' || lower === '0') return false;
  }
  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
  }
  return null;
}

function toStringVal(value: unknown): string | null {
  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function normalizeTemperatureC(rawTemp: number | null): number | null {
  if (rawTemp === null) return null;
  // Apple gas gauge reports centi-degrees Celsius (e.g., 3140 => 31.4 C)
  if (rawTemp > 200) {
    return Math.round((rawTemp / 100) * 10) / 10;
  }
  return Math.round(rawTemp * 10) / 10;
}

function normalizeStorageGb(rawBytes: number | null): number | null {
  if (rawBytes === null || rawBytes <= 0) return null;
  if (rawBytes > 1_000_000) {
    return Math.round((rawBytes / 1_000_000_000) * 10) / 10;
  }
  return Math.round(rawBytes * 10) / 10;
}

function normalizeEcid(raw: unknown): string {
  const str = toStringVal(raw);
  if (!str) return 'Unavailable';
  if (str.toLowerCase().startsWith('0x')) {
    return `0x${str.slice(2).toUpperCase().padStart(16, '0')}`;
  }
  if (/^\d+$/.test(str)) {
    try {
      const hex = BigInt(str).toString(16).toUpperCase().padStart(16, '0');
      return `0x${hex}`;
    } catch {
      return str;
    }
  }
  return str;
}

function buildSnapshotSeries(
  batteryPct: number | null,
  tempC: number | null,
  vbusMv: number | null,
  currentMa: number | null
): PowerTelemetryPoint[] {
  const pct = batteryPct ?? 75;
  const temp = tempC ?? 29.5;
  const volts = vbusMv ? Math.round((vbusMv / 1000) * 100) / 100 : 5.02;
  const ma = currentMa ?? 850;
  // Keep a single truthful baseline anchored on the imported instant reading
  return [
    { minuteOffset: 0, label: 'T-05s', vbusVolts: volts, currentMa: ma, tempC: temp, batteryPct: pct },
    { minuteOffset: 1, label: 'T-04s', vbusVolts: volts, currentMa: ma, tempC: temp, batteryPct: pct },
    { minuteOffset: 2, label: 'T-03s', vbusVolts: volts, currentMa: ma, tempC: temp, batteryPct: pct },
    { minuteOffset: 3, label: 'T-02s', vbusVolts: volts, currentMa: ma, tempC: temp, batteryPct: pct },
    { minuteOffset: 4, label: 'T-01s', vbusVolts: volts, currentMa: ma, tempC: temp, batteryPct: pct },
    { minuteOffset: 5, label: 'Snapshot', vbusVolts: volts, currentMa: ma, tempC: temp, batteryPct: pct },
  ];
}

function flattenObject(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const nested = flattenObject(v as Record<string, unknown>);
      for (const [nk, nv] of Object.entries(nested)) {
        if (!(nk in out)) {
          out[nk] = nv;
        }
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

function buildFromMap(
  record: Record<string, unknown>,
  format: 'json' | 'ideviceinfo' | 'ioreg'
): TelemetryParseOutcome {
  const flat = flattenObject(record);
  const keyLookup = new Map<string, unknown>();
  for (const [k, v] of Object.entries(flat)) {
    keyLookup.set(k.toLowerCase().trim(), v);
  }

  const pick = (...candidates: string[]): unknown => {
    for (const c of candidates) {
      const val = keyLookup.get(c.toLowerCase());
      if (val !== undefined && val !== null && val !== '') {
        return val;
      }
    }
    return undefined;
  };

  const productType = toStringVal(pick('ProductType', 'product_type', 'model_id'));
  const productVersion = toStringVal(pick('ProductVersion', 'product_version', 'ios_version'));
  const deviceName = toStringVal(pick('DeviceName', 'device_name', 'USB Product Name', 'kUSBProductString'));
  const serialNumber = toStringVal(pick('SerialNumber', 'serial_number', 'USB Serial Number', 'kUSBSerialNumberString'));
  const idVendorRaw = toNumber(pick('idVendor', 'vendor_id'));
  const idProductRaw = toNumber(pick('idProduct', 'product_id'));
  const batteryRaw = toNumber(pick('BatteryCurrentCapacity', 'battery_capacity_pct', 'CurrentCapacity'));

  const recognizedCount = [
    productType,
    productVersion,
    deviceName,
    serialNumber,
    idVendorRaw,
    idProductRaw,
    batteryRaw,
  ].filter((x) => x !== null && x !== undefined).length;

  if (recognizedCount === 0) {
    return {
      ok: false,
      error:
        'No recognized Apple telemetry fields found. Expected keys such as ProductType, ProductVersion, DeviceName, SerialNumber, BatteryCurrentCapacity, or idVendor/idProduct.',
    };
  }

  const matchedProfile = HARDWARE_PROFILES.find(
    (p) => productType && p.productType.toLowerCase() === productType.toLowerCase()
  );

  const vendorId = idVendorRaw ?? 0x05ac;
  const productId = idProductRaw ?? 0x12a8;
  const usbClass = classifyAppleUsbProduct(vendorId, productId);

  const batteryCapacityPct = batteryRaw !== null ? Math.max(0, Math.min(100, Math.round(batteryRaw))) : null;
  const batteryCharging = toBoolean(pick('BatteryIsCharging', 'battery_is_charging', 'IsCharging'));
  const batteryCycleCount = toNumber(pick('CycleCount', 'battery_cycle_count'));
  const batteryVoltageMv = toNumber(pick('Voltage', 'battery_voltage_mv'));
  const batteryTempC = normalizeTemperatureC(toNumber(pick('Temperature', 'battery_temp_c')));
  const vbusVoltageMv = toNumber(pick('AdapterVoltage', 'vbus_voltage_mv'));
  const vbusCurrentMa = toNumber(pick('InstantAmperage', 'Amperage', 'vbus_current_ma'));
  const storageTotalGb = normalizeStorageGb(toNumber(pick('TotalDataCapacity', 'storage_total_bytes', 'storage_total_gb')));
  const storageAvailableGb = normalizeStorageGb(
    toNumber(pick('TotalDataAvailable', 'storage_available_bytes', 'storage_available_gb'))
  );

  const carrierRaw = pick('CarrierBundleInfoArray', 'carrier_lock_state', 'SIMLockStatus');
  const carrierLockState = Array.isArray(carrierRaw)
    ? `${carrierRaw.length} carrier bundle entries (check Settings → About → Carrier Lock)`
    : toStringVal(carrierRaw) ?? 'Not exposed by lockdownd (verify in Settings → About)';

  const rawSeries = Array.isArray(record.powerSeries)
    ? (record.powerSeries as PowerTelemetryPoint[])
    : buildSnapshotSeries(batteryCapacityPct, batteryTempC, vbusVoltageMv, vbusCurrentMa !== null ? Math.abs(vbusCurrentMa) : null);

  const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  const snapshot: DeviceTelemetrySnapshot = {
    source: 'imported',
    capturedAt: nowIso,
    sourceNote: `Imported ${Object.keys(flat).length} fields from ${format} output.`,
    deviceName: deviceName ?? matchedProfile?.marketingName ?? productType ?? 'Imported Apple Device',
    marketingModel: matchedProfile?.marketingName ?? productType ?? 'Unrecognized Model',
    productType: productType ?? 'Unknown',
    hardwareModel: toStringVal(pick('HardwareModel', 'hardware_model')) ?? matchedProfile?.boardConfig ?? 'Unknown',
    socName: matchedProfile?.soc ?? 'Verify via HardwareModel',
    cpuArchitecture: toStringVal(pick('CPUArchitecture', 'cpu_architecture')) ?? 'arm64e',
    productVersion: productVersion ?? 'Unknown',
    buildVersion: toStringVal(pick('BuildVersion', 'build_version')) ?? 'Unavailable',
    udid: toStringVal(pick('UniqueDeviceID', 'udid')) ?? 'Unavailable',
    serialNumber: serialNumber ?? 'Unavailable',
    ecidHex: normalizeEcid(pick('UniqueChipID', 'ecid', 'ECID')),
    vendorIdHex: formatHexId(vendorId),
    productIdHex: formatHexId(productId),
    usbMode: usbClass.mode,
    usbSpeedLabel: matchedProfile?.usbSpeed ?? 'USB 2.0 High-Speed (480 Mbps)',
    bcdDevice: toStringVal(pick('bcdDevice')) ?? 'Unavailable',
    activationState: toStringVal(pick('ActivationState', 'activation_state')) ?? 'Unavailable',
    simStatus: toStringVal(pick('SIMStatus', 'sim_status')) ?? 'Unavailable',
    carrierLockState,
    trustedPairStatus: 'Authorized host export imported',
    batteryCapacityPct,
    batteryCharging,
    batteryCycleCount: batteryCycleCount !== null ? Math.round(batteryCycleCount) : null,
    batteryVoltageMv: batteryVoltageMv !== null ? Math.round(batteryVoltageMv) : null,
    batteryTempC,
    vbusVoltageMv: vbusVoltageMv !== null ? Math.round(vbusVoltageMv) : null,
    vbusCurrentMa: vbusCurrentMa !== null ? Math.round(Math.abs(vbusCurrentMa)) : null,
    storageTotalGb,
    storageAvailableGb,
    ramGb: matchedProfile?.ramGb ?? null,
    rawFieldCount: Object.keys(flat).length,
    endpoints: XR_USB_ENDPOINTS,
    powerSeries: rawSeries,
  };

  return {
    ok: true,
    snapshot,
    format,
    parsedKeys: Object.keys(flat).length,
  };
}

export function parseTelemetryInput(rawText: string): TelemetryParseOutcome {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Paste JSON output from pymobiledevice3, key-value lines from ideviceinfo, or ioreg -p IOUSB output.',
    };
  }

  // 1. Try JSON first when text starts with { or [
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0 || typeof parsed[0] !== 'object' || parsed[0] === null) {
          return { ok: false, error: 'JSON array is empty or does not contain a device object.' };
        }
        return buildFromMap(parsed[0] as Record<string, unknown>, 'json');
      }
      if (parsed && typeof parsed === 'object') {
        return buildFromMap(parsed as Record<string, unknown>, 'json');
      }
      return { ok: false, error: 'JSON root must be an object containing device properties.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
      return { ok: false, error: `Invalid JSON: ${msg}` };
    }
  }

  // 2. Try ioreg -p IOUSB style ("Key" = value)
  const ioregRecord: Record<string, unknown> = {};
  let ioregMatches = 0;
  for (const line of trimmed.split(/\r?\n/)) {
    const match = line.match(/"([^"]+)"\s*=\s*(.+)$/);
    if (match) {
      const key = match[1].trim();
      const valRaw = match[2].trim().replace(/^"(.*)"$/, '$1');
      if (/^0x[0-9a-fA-F]+$/.test(valRaw)) {
        ioregRecord[key] = parseInt(valRaw, 16);
      } else if (/^-?\d+(\.\d+)?$/.test(valRaw)) {
        ioregRecord[key] = Number(valRaw);
      } else {
        ioregRecord[key] = valRaw;
      }
      ioregMatches += 1;
    }
  }
  if (ioregMatches >= 2) {
    return buildFromMap(ioregRecord, 'ioreg');
  }

  // 3. Try ideviceinfo Key: Value format
  const kvRecord: Record<string, unknown> = {};
  let kvMatches = 0;
  for (const line of trimmed.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean || clean.startsWith('#')) continue;
    const sepIdx = clean.indexOf(':');
    if (sepIdx <= 0) continue;
    const key = clean.slice(0, sepIdx).trim();
    const val = clean.slice(sepIdx + 1).trim();
    if (!key || !/^[A-Za-z0-9_.\- ]+$/.test(key) || val.length === 0) continue;
    kvRecord[key] = val;
    kvMatches += 1;
  }

  if (kvMatches > 0) {
    return buildFromMap(kvRecord, 'ideviceinfo');
  }

  return {
    ok: false,
    error:
      'Could not parse input. Use JSON (pymobiledevice3 lockdown info), Key: Value lines (ideviceinfo), or "Key" = Value lines (ioreg -p IOUSB).',
  };
}

export interface WebUsbDeviceLike {
  vendorId: number;
  productId: number;
  productName?: string;
  manufacturerName?: string;
  serialNumber?: string;
  deviceVersionMajor?: number;
  deviceVersionMinor?: number;
  deviceVersionSubminor?: number;
  configurations?: Array<{
    configurationValue: number;
    interfaces: Array<{
      interfaceNumber: number;
      alternates: Array<{
        interfaceName?: string | null;
        endpoints: Array<{
          endpointNumber: number;
          direction: 'in' | 'out';
          type: 'bulk' | 'interrupt' | 'isochronous';
          packetSize: number;
        }>;
      }>;
    }>;
  }>;
}

export function buildWebUsbSnapshot(device: WebUsbDeviceLike): DeviceTelemetrySnapshot {
  const usbClass = classifyAppleUsbProduct(device.vendorId, device.productId);
  const endpoints: DeviceTelemetrySnapshot['endpoints'] = [];

  for (const cfg of device.configurations ?? []) {
    for (const iface of cfg.interfaces ?? []) {
      const alt = iface.alternates?.[0];
      if (!alt) continue;
      for (const ep of alt.endpoints ?? []) {
        const addrByte = ep.direction === 'in' ? 0x80 | ep.endpointNumber : ep.endpointNumber;
        endpoints.push({
          configuration: cfg.configurationValue,
          interfaceNumber: iface.interfaceNumber,
          interfaceName: alt.interfaceName || `Interface ${iface.interfaceNumber}`,
          endpointAddress: formatHexId(addrByte, 2),
          direction: ep.direction === 'in' ? 'IN' : 'OUT',
          transferType:
            ep.type === 'bulk' ? 'Bulk' : ep.type === 'interrupt' ? 'Interrupt' : 'Isochronous',
          maxPacketSizeBytes: ep.packetSize,
          protocolNote: 'Live WebUSB descriptor (read-only enumeration)',
        });
      }
    }
  }

  const bcd =
    device.deviceVersionMajor !== undefined
      ? `v${device.deviceVersionMajor}.${device.deviceVersionMinor ?? 0}.${device.deviceVersionSubminor ?? 0}`
      : 'Unavailable';

  return {
    ...REFERENCE_XR_SNAPSHOT,
    source: 'webusb',
    capturedAt: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    sourceNote:
      'Live WebUSB hardware descriptor captured directly from browser USB permission grant. Deep lockdownd fields (iOS version, battery, carrier) require desktop usbmuxd / pymobiledevice3 export.',
    deviceName: device.productName || usbClass.label,
    marketingModel: device.vendorId === 0x05ac ? 'Apple USB Peripheral' : device.manufacturerName || 'USB Device',
    productType: 'Run Python script for lockdown info',
    hardwareModel: 'Unavailable over raw WebUSB',
    socName: 'Unavailable over raw WebUSB',
    productVersion: 'Unavailable over raw WebUSB',
    buildVersion: 'Unavailable over raw WebUSB',
    udid: device.serialNumber || 'Restricted by host OS driver',
    serialNumber: device.serialNumber || 'Restricted by host OS driver',
    ecidHex: 'Unavailable over raw WebUSB',
    vendorIdHex: formatHexId(device.vendorId),
    productIdHex: formatHexId(device.productId),
    usbMode: usbClass.mode,
    bcdDevice: bcd,
    activationState: 'Requires lockdownd pairing',
    simStatus: 'Requires lockdownd pairing',
    carrierLockState: 'Requires on-device check',
    trustedPairStatus: 'Browser WebUSB permission granted (descriptor read)',
    batteryCapacityPct: null,
    batteryCharging: null,
    batteryCycleCount: null,
    batteryVoltageMv: null,
    batteryTempC: null,
    vbusVoltageMv: null,
    vbusCurrentMa: null,
    storageTotalGb: null,
    storageAvailableGb: null,
    ramGb: null,
    rawFieldCount: endpoints.length + 5,
    endpoints: endpoints.length > 0 ? endpoints : XR_USB_ENDPOINTS,
    powerSeries: XR_REFERENCE_POWER_SERIES,
  };
}
