import test from 'node:test';
import assert from 'node:assert/strict';
import { compareIosVersions, evaluateCompatibility, parseIosVersion } from './compatibility';
import { generateAllScripts } from './codeGenerators';

test('parseIosVersion and compareIosVersions handle valid and invalid inputs', () => {
  const a = parseIosVersion('18.7.12');
  const b = parseIosVersion('iOS 27.0.1');
  assert.equal(a.valid, true);
  assert.deepEqual({ m: a.major, n: a.minor, p: a.patch }, { m: 18, n: 7, p: 12 });
  assert.equal(b.valid, true);
  assert.equal(compareIosVersions(a, b), -1);
  assert.equal(compareIosVersions(b, a), 1);
  assert.equal(compareIosVersions(a, parseIosVersion('18.7.12')), 0);
  assert.equal(parseIosVersion('not-a-version').valid, false);
});

test('evaluateCompatibility blocks iPhone XR 18.7.12 -> 27.0.1 across hardware, TSS, and SSV gates', () => {
  const report = evaluateCompatibility('iPhone11,8', '18.7.12', '27.0.1');
  assert.equal(report.overallStatus, 'blocked');
  assert.equal(report.canApplyDirectly, false);
  assert.equal(report.gates.find((g) => g.id === 'soc-eligibility')?.status, 'blocked');
  assert.equal(report.gates.find((g) => g.id === 'tss-signing')?.status, 'blocked');
  assert.equal(report.gates.find((g) => g.id === 'ssv-seal')?.status, 'blocked');
});

test('evaluateCompatibility marks aligned iPhone XR 18.7.12 -> 18.7.12 as pass', () => {
  const report = evaluateCompatibility('iPhone11,8', '18.7.12', '18.7.12');
  assert.equal(report.overallStatus, 'pass');
  assert.equal(report.canApplyDirectly, true);
  assert.equal(report.gates.find((g) => g.id === 'soc-eligibility')?.status, 'pass');
});

test('evaluateCompatibility asks for live TSS verification on eligible iPhone 15 Pro -> 27.0.1', () => {
  const report = evaluateCompatibility('iPhone16,1', '18.7.12', '27.0.1');
  assert.equal(report.overallStatus, 'warning');
  assert.equal(report.gates.find((g) => g.id === 'soc-eligibility')?.status, 'pass');
  assert.equal(report.gates.find((g) => g.id === 'tss-signing')?.status, 'warning');
});

test('evaluateCompatibility returns blocked status on invalid version strings', () => {
  const report = evaluateCompatibility('iPhone11,8', 'abc', '27.0.1');
  assert.equal(report.overallStatus, 'blocked');
  assert.equal(report.overallVerdict, 'Invalid version format');
});

test('generateAllScripts reflects config parameters accurately in Python and Swift outputs', () => {
  const scripts = generateAllScripts({
    productType: 'iPhone11,8',
    sourceVersion: '18.7.12',
    targetVersion: '27.0.1',
    outputFormat: 'kv',
    maskIdentifiers: false,
    includeBatteryDomain: false,
    includeStorageDomain: true,
    pollIntervalSeconds: 10,
  });

  assert.equal(scripts.length, 4);

  const pyTel = scripts.find((s) => s.id === 'xr_usb_telemetry.py');
  assert.ok(pyTel);
  assert.match(pyTel.code, /MASK_IDENTIFIERS = False/);
  assert.match(pyTel.code, /INCLUDE_BATTERY = False/);
  assert.match(pyTel.code, /INCLUDE_STORAGE = True/);
  assert.match(pyTel.code, /OUTPUT_FORMAT = "kv"/);
  assert.match(pyTel.code, /DEFAULT_INTERVAL_SEC = 10/);

  const swiftMon = scripts.find((s) => s.id === 'USBTelemetryMonitor.swift');
  assert.ok(swiftMon);
  assert.match(swiftMon.code, /let shouldMaskIdentifiers: Bool = false/);

  const swiftBridge = scripts.find((s) => s.id === 'iOSVersionBridge.swift');
  assert.ok(swiftBridge);
  assert.match(swiftBridge.code, /majorVersion: 27/);
  assert.match(swiftBridge.code, /patchVersion: 1/);
});
