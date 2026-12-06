import { HARDWARE_PROFILES } from '../data/hardwareSpecs';
import type { CompatibilityGate, CompatibilityReport, HardwareProfile } from '../types/telemetry';

export interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  valid: boolean;
}

export function parseIosVersion(input: string): ParsedSemver {
  const cleaned = input.trim().replace(/^ios\s*/i, '');
  const match = cleaned.match(/^(\d{1,2})(?:\.(\d{1,2}))?(?:\.(\d{1,2}))?$/);
  if (!match) {
    return { major: 0, minor: 0, patch: 0, valid: false };
  }
  return {
    major: Number(match[1]),
    minor: match[2] !== undefined ? Number(match[2]) : 0,
    patch: match[3] !== undefined ? Number(match[3]) : 0,
    valid: true,
  };
}

export function compareIosVersions(a: ParsedSemver, b: ParsedSemver): number {
  if (a.major !== b.major) return a.major > b.major ? 1 : -1;
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
  return 0;
}

export function getHardwareProfile(productType: string): HardwareProfile {
  return (
    HARDWARE_PROFILES.find((p) => p.productType.toLowerCase() === productType.toLowerCase()) ??
    HARDWARE_PROFILES[0]
  );
}

export function evaluateCompatibility(
  productType: string,
  sourceVersionRaw: string,
  targetVersionRaw: string
): CompatibilityReport {
  const device = getHardwareProfile(productType);
  const src = parseIosVersion(sourceVersionRaw);
  const tgt = parseIosVersion(targetVersionRaw);

  const sourceVersion = src.valid ? `${src.major}.${src.minor}.${src.patch}` : sourceVersionRaw.trim() || 'Invalid';
  const targetVersion = tgt.valid ? `${tgt.major}.${tgt.minor}.${tgt.patch}` : targetVersionRaw.trim() || 'Invalid';

  if (!src.valid || !tgt.valid) {
    return {
      device,
      sourceVersion,
      targetVersion,
      overallStatus: 'blocked',
      overallVerdict: 'Invalid version format',
      summary: 'Enter numeric iOS versions such as 18.7.12 and 27.0.1 to evaluate hardware and signing gates.',
      canApplyDirectly: false,
      gates: [
        {
          id: 'version-syntax',
          title: 'Version syntax check',
          status: 'blocked',
          statusLabel: 'Blocked',
          requirement: 'Major.Minor.Patch numeric format',
          observed: `${sourceVersion} → ${targetVersion}`,
          detail: 'One or both version strings could not be parsed as valid iOS release numbers.',
        },
      ],
      recommendedActions: [
        {
          title: 'Check official TSS status in Python',
          description: 'Query live public firmware signing status for your exact model identifier.',
          targetTab: 'code',
          actionLabel: 'Open Python verifier',
        },
      ],
    };
  }

  const cmp = compareIosVersions(tgt, src);
  const exceedsHardware = tgt.major > device.maxIosMajor;
  const isDowngrade = cmp < 0;
  const isSameVersion = cmp === 0;
  const isMajorJump = tgt.major > src.major;

  const socGate: CompatibilityGate = exceedsHardware
    ? {
        id: 'soc-eligibility',
        title: 'SoC & RAM hardware eligibility',
        status: 'blocked',
        statusLabel: 'Blocked',
        requirement: `Max supported lineage: ${device.latestExpectedLineage}`,
        observed: `${device.soc} · ${device.ramGb} GB RAM → iOS ${targetVersion}`,
        detail: `${device.marketingName} (${device.productType}) tops out on iOS ${device.maxIosMajor}.x. No official Apple IPSW or Secure Enclave firmware exists for iOS ${targetVersion} on ${device.boardConfig}.`,
      }
    : {
        id: 'soc-eligibility',
        title: 'SoC & RAM hardware eligibility',
        status: 'pass',
        statusLabel: 'Eligible',
        requirement: `Up to ${device.latestExpectedLineage}`,
        observed: `${device.soc} · ${device.ramGb} GB RAM → iOS ${targetVersion}`,
        detail: `Hardware generation is within the expected range for iOS ${targetVersion}, subject to live Apple TSS signing.`,
      };

  const tssGate: CompatibilityGate = exceedsHardware
    ? {
        id: 'tss-signing',
        title: 'Apple TSS / ApTicket cryptographic signing',
        status: 'blocked',
        statusLabel: 'Unsigned',
        requirement: 'ECID-bound ApTicket signed by Apple TSS',
        observed: `No manifest for ${device.productType} on ${targetVersion}`,
        detail:
          'iBoot and SecureROM validate Apple RSA/ECDSA signatures bound to your device ECID and ApNonce. USB tools, Python scripts, or Swift code cannot forge or bypass TSS signing.',
      }
    : isDowngrade
      ? {
          id: 'tss-signing',
          title: 'Apple TSS / ApTicket cryptographic signing',
          status: 'warning',
          statusLabel: 'Usually Closed',
          requirement: 'Active Apple signing window',
          observed: `Downgrade ${sourceVersion} → ${targetVersion}`,
          detail:
            'Apple typically stops signing older iOS builds shortly after newer updates ship. Run check_tss_and_update.py to verify live signing status before attempting a restore.',
        }
      : {
          id: 'tss-signing',
          title: 'Apple TSS / ApTicket cryptographic signing',
          status: 'warning',
          statusLabel: 'Verify Live',
          requirement: 'Active Apple signing window via Finder / TSS',
          observed: `${device.productType} · iOS ${targetVersion}`,
          detail:
            'Only builds actively signed by Apple Tatsu Signing Servers can be installed via Finder or Apple Devices. Run the included Python checker to query live signing status.',
        };

  const ssvGate: CompatibilityGate = isMajorJump || exceedsHardware
    ? {
        id: 'ssv-seal',
        title: 'Signed System Volume & API version spoofing',
        status: 'blocked',
        statusLabel: 'Sealed',
        requirement: 'Cryptographically sealed APFS root volume',
        observed: 'Direct SystemVersion edit rejected',
        detail:
          'Changing a version string via API or config cannot add iOS 27 kernel/framework symbols onto iOS 18, and tampering with the Signed System Volume prevents boot. Use Swift #available guards instead.',
      }
    : {
        id: 'ssv-seal',
        title: 'Signed System Volume integrity',
        status: 'pass',
        statusLabel: 'Intact',
        requirement: 'Official unmodified APFS root snapshot',
        observed: `iOS ${sourceVersion} sealed baseline`,
        detail: 'Official updates preserve cryptographic SSV integrity automatically.',
      };

  const pairingGate: CompatibilityGate = {
    id: 'authorized-unlock',
    title: 'Authorized device unlock & lockdownd pairing',
    status: 'warning',
    statusLabel: 'Owner Action',
    requirement: 'Device passcode entry + Trust This Computer',
    observed: 'Security bypasses not supported',
    detail:
      'Legitimate USB telemetry requires unlocking your own device with its passcode and tapping Trust. Activation Lock, passcode lock, and carrier SIM locks can only be cleared through Apple or your carrier.',
  };

  const gates = [socGate, tssGate, ssvGate, pairingGate];

  if (exceedsHardware) {
    return {
      device,
      sourceVersion,
      targetVersion,
      overallStatus: 'blocked',
      overallVerdict: `Cannot apply iOS ${targetVersion} to ${device.marketingName}`,
      summary: `${device.marketingName} (${device.productType}) is hardware-capped at ${device.latestExpectedLineage}. Neither WebUSB nor Python/Swift scripts can install unsigned or unsupported iOS versions or bypass device locks. Use the API Bridge to deploy compatible Swift code to iOS ${sourceVersion}.`,
      canApplyDirectly: false,
      gates,
      recommendedActions: [
        {
          title: 'Bridge Swift APIs with #available',
          description: `Keep your Xcode deployment target at iOS ${src.major}.0 and guard newer SDK symbols cleanly so apps run natively on iPhone XR.`,
          targetTab: 'api-bridge',
          actionLabel: 'Inspect API Bridge',
        },
        {
          title: 'Run Python TSS signing check',
          description: `Check which official iOS builds Apple currently signs for ${device.productType} before updating via Finder or Apple Devices.`,
          targetTab: 'code',
          actionLabel: 'Get Python & Swift code',
        },
      ],
    };
  }

  if (isSameVersion) {
    return {
      device,
      sourceVersion,
      targetVersion,
      overallStatus: 'pass',
      overallVerdict: `Baseline aligned on iOS ${sourceVersion}`,
      summary: `Source and target versions match for ${device.marketingName} (${device.productType}). Verify live Apple signing if performing an official recovery restore.`,
      canApplyDirectly: true,
      gates,
      recommendedActions: [
        {
          title: 'Export real USB telemetry',
          description: 'Run the Python lockdown script after tapping Trust to inspect live battery, storage, and build metrics.',
          targetTab: 'code',
          actionLabel: 'Open Telemetry Scripts',
        },
        {
          title: 'Import device snapshot',
          description: 'Paste real ideviceinfo or JSON output directly into the Telemetry tab.',
          targetTab: 'telemetry',
          actionLabel: 'Go to Telemetry',
        },
      ],
    };
  }

  if (isDowngrade) {
    return {
      device,
      sourceVersion,
      targetVersion,
      overallStatus: 'warning',
      overallVerdict: `Downgrade requires open Apple TSS window`,
      summary: `Moving ${device.marketingName} from iOS ${sourceVersion} to ${targetVersion} succeeds only if Apple still signs ${targetVersion} for ${device.productType}.`,
      canApplyDirectly: false,
      gates,
      recommendedActions: [
        {
          title: 'Verify live signing window',
          description: 'Run check_tss_and_update.py to check whether Apple currently signs the target IPSW.',
          targetTab: 'code',
          actionLabel: 'Open TSS Checker',
        },
        {
          title: 'Review API availability',
          description: 'Compare SDK symbols between source and target versions.',
          targetTab: 'api-bridge',
          actionLabel: 'Open API Bridge',
        },
      ],
    };
  }

  return {
    device,
    sourceVersion,
    targetVersion,
    overallStatus: 'warning',
    overallVerdict: `Verify official TSS signing for iOS ${targetVersion}`,
    summary: `${device.marketingName} (${device.productType}) meets the baseline hardware envelope for iOS ${targetVersion}. Always confirm active Apple signing and apply updates through Finder, Apple Devices, or on-device Software Update.`,
    canApplyDirectly: false,
    gates,
    recommendedActions: [
      {
        title: 'Run Python TSS verifier',
        description: `Query official signed builds for ${device.productType} and verify your USB connection.`,
        targetTab: 'code',
        actionLabel: 'Open Python Verifier',
      },
      {
        title: 'Inspect Swift availability guards',
        description: 'Review APIs requiring #available guards when compiling across SDK versions.',
        targetTab: 'api-bridge',
        actionLabel: 'Open API Bridge',
      },
    ],
  };
}
