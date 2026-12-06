import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { SAMPLE_IDEVICEINFO_TEXT } from '../data/hardwareSpecs';
import { parseTelemetryInput } from '../utils/telemetryParser';
import type { DeviceTelemetrySnapshot } from '../types/telemetry';

interface ImportTelemetryModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (snapshot: DeviceTelemetrySnapshot, summary: string) => void;
}

export function ImportTelemetryModal({ open, onClose, onImported }: ImportTelemetryModalProps) {
  const [rawText, setRawText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const outcome = parseTelemetryInput(rawText);
    if (!outcome.ok) {
      setErrorMessage(outcome.error);
      return;
    }
    setErrorMessage(null);
    onImported(
      outcome.snapshot,
      `Imported ${outcome.parsedKeys} fields (${outcome.format}) from ${outcome.snapshot.deviceName}.`
    );
    setRawText('');
    onClose();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      setErrorMessage('File exceeds 2 MB limit. Export a single lockdown JSON snapshot.');
      return;
    }
    try {
      const text = await file.text();
      setRawText(text);
      setErrorMessage(null);
    } catch {
      setErrorMessage('Could not read the selected file.');
    }
    event.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCE1E8]">
          <div>
            <h2 id="import-modal-title" className="text-base font-semibold text-[#0F172A]">
              Import Real Device Telemetry
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Accepts pymobiledevice3 JSON, ideviceinfo key-value text, or macOS ioreg output. Parsed locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="p-2 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="telemetry-raw-input" className="text-xs font-medium text-[#0F172A]">
              Raw diagnostic output
            </label>
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.txt,.log"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load file</span>
              </button>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <button
                type="button"
                onClick={() => {
                  setRawText(SAMPLE_IDEVICEINFO_TEXT);
                  setErrorMessage(null);
                }}
                className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
              >
                Insert sample output
              </button>
              {rawText.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRawText('');
                      setErrorMessage(null);
                    }}
                    className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    Clear
                  </button>
                </>
              )}
            </div>
          </div>

          <textarea
            id="telemetry-raw-input"
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            rows={10}
            spellCheck={false}
            placeholder={`DeviceName: My iPhone XR\nProductType: iPhone11,8\nProductVersion: 18.7.12\nBatteryCurrentCapacity: 82\n...`}
            className="w-full font-mono text-xs leading-relaxed text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md p-3.5 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
          />

          {errorMessage && (
            <p
              role="alert"
              className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3.5 py-2.5"
            >
              ✖ {errorMessage}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#EEF1F5]">
            <p className="text-xs font-mono text-[#64748B]">
              Run: python3 xr_usb_telemetry.py --out xr.json
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#DCE1E8] rounded-md cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md cursor-pointer whitespace-nowrap"
              >
                Parse Snapshot
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
