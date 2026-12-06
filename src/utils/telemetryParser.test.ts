import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWebUsbSnapshot,
  classifyAppleUsbProduct,
  maskIdentifier,
  parseTelemetryInput,
} from './telemetryParser';
import { SAMPLE_IDEVICEINFO_TEXT } from '../data/hardwareSpecs';

test('parseTelemetryInput parses ideviceinfo key-value text accurately', () => {
  const result = parseTelemetryInput(SAMPLE_IDEVICEINFO_TEXT);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.format, 'ideviceinfo');
  assert.equal(result.snapshot.source, 'imported');
  assert.equal(result.snapshot.productType, 'iPhone11,8');
  assert.equal(result.snapshot.marketingModel, 'iPhone XR');
  assert.equal(result.snapshot.productVersion, '18.7.12');
  assert.equal(result.snapshot.batteryCapacityPct, 74);
  assert.equal(result.snapshot.batteryCharging, true);
  assert.equal(result.snapshot.batteryCycleCount, 528);
  assert.equal(result.snapshot.batteryTempC, 31.4);
  assert.equal(result.snapshot.storageTotalGb, 64);
  assert.equal(result.snapshot.storageAvailableGb, 14.8);
  assert.equal(result.snapshot.ecidHex, '0x00000431E85F57D2');
});

test('parseTelemetryInput parses nested pymobiledevice3 JSON output', () => {
  const json = JSON.stringify({
    DeviceName: 'Lab XR Unit 2',
    ProductType: 'iPhone11,8',
    ProductVersion: '18.7.12',
    BuildVersion: '22H124',
    ActivationState: 'Activated',
    battery: {
      BatteryCurrentCapacity: 92,
      BatteryIsCharging: false,
      Temperature: 28.6,
    },
  });
  const result = parseTelemetryInput(json);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.format, 'json');
  assert.equal(result.snapshot.deviceName, 'Lab XR Unit 2');
  assert.equal(result.snapshot.batteryCapacityPct, 92);
  assert.equal(result.snapshot.batteryCharging, false);
  assert.equal(result.snapshot.batteryTempC, 28.6);
});

test('parseTelemetryInput parses macOS ioreg USB lines', () => {
  const ioreg = `
    "USB Product Name" = "iPhone"
    "idVendor" = 0x05ac
    "idProduct" = 0x1281
    "USB Serial Number" = "00008020001A4D2C"
  `;
  const result = parseTelemetryInput(ioreg);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.format, 'ioreg');
  assert.equal(result.snapshot.vendorIdHex, '0x05AC');
  assert.equal(result.snapshot.productIdHex, '0x1281');
  assert.equal(result.snapshot.usbMode, 'Recovery (iBoot)');
});

test('parseTelemetryInput rejects empty, malformed JSON, and unrecognized inputs without silent fallback', () => {
  const empty = parseTelemetryInput('   ');
  assert.equal(empty.ok, false);

  const badJson = parseTelemetryInput('{ "ProductType": "iPhone11,8" ');
  assert.equal(badJson.ok, false);

  const unrelated = parseTelemetryInput('{"foo": "bar", "count": 42}');
  assert.equal(unrelated.ok, false);
});

test('classifyAppleUsbProduct maps Normal, Recovery, DFU, and non-Apple IDs', () => {
  assert.equal(classifyAppleUsbProduct(0x05ac, 0x12a8).mode, 'Normal (Composite / usbmuxd)');
  assert.equal(classifyAppleUsbProduct(0x05ac, 0x1281).mode, 'Recovery (iBoot)');
  assert.equal(classifyAppleUsbProduct(0x05ac, 0x1227).mode, 'DFU (BootROM)');
  assert.equal(classifyAppleUsbProduct(0x1234, 0x5678).mode, 'Unclassified USB Device');
});

test('maskIdentifier preserves reference placeholders and masks real IDs', () => {
  assert.equal(maskIdentifier('REFERENCE-N841AP'), 'REFERENCE-N841AP');
  assert.equal(maskIdentifier('00008020-001A4D2C34E8002E'), '0000••••002E');
  assert.equal(maskIdentifier('F2LXR894KXL5'), 'F2LX••••KXL5');
});

test('buildWebUsbSnapshot translates real USB endpoints honestly without fabricating battery', () => {
  const snap = buildWebUsbSnapshot({
    vendorId: 0x05ac,
    productId: 0x1227,
    productName: 'Apple Mobile Device (DFU Mode)',
    serialNumber: 'CPID:8020 CPRV:11',
    deviceVersionMajor: 1,
    deviceVersionMinor: 0,
    deviceVersionSubminor: 0,
    configurations: [
      {
        configurationValue: 1,
        interfaces: [
          {
            interfaceNumber: 0,
            alternates: [
              {
                interfaceName: 'Apple DFU',
                endpoints: [
                  { endpointNumber: 1, direction: 'in', type: 'bulk', packetSize: 512 },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  assert.equal(snap.source, 'webusb');
  assert.equal(snap.usbMode, 'DFU (BootROM)');
  assert.equal(snap.batteryCapacityPct, null);
  assert.equal(snap.endpoints[0].endpointAddress, '0x81');
});
