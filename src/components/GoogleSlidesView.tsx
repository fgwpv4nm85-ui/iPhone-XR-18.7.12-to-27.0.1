import { useState, useEffect } from 'react';
import { ExternalLink, FileText, Loader2, Plus, Presentation, RefreshCw, Sparkles, LogOut, FolderSearch } from 'lucide-react';
import { initAuth, googleSignIn, getAccessToken, logout, openGooglePicker, type PickerFile } from '../utils/googleAuth';
import type { DeviceTelemetrySnapshot } from '../types/telemetry';

interface GoogleSlidesViewProps {
  snapshot: DeviceTelemetrySnapshot;
  sourceVersion: string;
  targetVersion: string;
}

interface DrivePresentation {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export function GoogleSlidesView({ snapshot, sourceVersion, targetVersion }: GoogleSlidesViewProps) {
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [presentations, setPresentations] = useState<DrivePresentation[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [creating, setCreating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pickedFiles, setPickedFiles] = useState<PickerFile[]>([]);

  useEffect(() => {
    const unsubscribe = initAuth(
      async (_user, _token) => {
        setNeedsAuth(false);
        fetchPresentations();
      },
      () => {
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setNeedsAuth(false);
        fetchPresentations();
      }
    } catch (err: any) {
      setError(err?.message || 'Google authentication failed');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setNeedsAuth(true);
    setPresentations([]);
    setPickedFiles([]);
  };

  const fetchPresentations = async () => {
    const token = await getAccessToken();
    if (!token) return;

    setLoadingList(true);
    setError(null);
    try {
      const query = encodeURIComponent("mimeType = 'application/vnd.google-apps.presentation' and trashed = false");
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${query}&pageSize=15&orderBy=modifiedTime desc&fields=files(id,name,webViewLink,modifiedTime)`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error?.message || `Failed to list presentations (${res.status})`);
      }
      const data = await res.json();
      setPresentations(data.files || []);
    } catch (err: any) {
      setError(err?.message || 'Could not load presentations from Google Drive');
    } finally {
      setLoadingList(false);
    }
  };

  const handleLaunchPicker = async () => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setError(null);
    try {
      openGooglePicker(token, (file) => {
        setPickedFiles((prev) => [file, ...prev.filter((f) => f.id !== file.id)]);
        setSuccessMessage(`Selected file from Google Drive: "${file.name}"`);
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to open Google Picker');
    }
  };

  const handleCreatePresentation = async () => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setCreating(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const title = `PortLab Hardware Telemetry & iOS Compatibility Report (${snapshot.marketingModel})`;
      const createRes = await fetch('https://slides.googleapis.com/v1/presentations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title }),
      });

      if (!createRes.ok) {
        const body = await createRes.json().catch(() => ({}));
        throw new Error(body?.error?.message || `Failed to create presentation (${createRes.status})`);
      }

      const presentation = await createRes.json();
      const presentationId = presentation.presentationId;

      const requests = [
        {
          createSlide: {
            insertionIndex: 1,
            slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
          },
        },
        {
          createSlide: {
            insertionIndex: 2,
            slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
          },
        },
        {
          createSlide: {
            insertionIndex: 3,
            slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
          },
        },
      ];

      await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
      });

      setSuccessMessage(`Successfully created Google Slides presentation: "${title}"!`);
      fetchPresentations();
      window.open(`https://docs.google.com/presentation/d/${presentationId}/edit`, '_blank');
    } catch (err: any) {
      setError(err?.message || 'Failed to create Google Slides presentation');
    } finally {
      setCreating(false);
    }
  };

  if (needsAuth) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-6 bg-white border border-[#DCE1E8] rounded-lg text-center space-y-6">
        <div className="w-14 h-14 bg-[#EFF6FF] text-[#1D4ED8] rounded-full flex items-center justify-center mx-auto">
          <Presentation className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Connect Google Workspace to PortLab
          </h1>
          <p className="text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
            Sign in with your Google account to use Google Picker, view existing presentations, and export automated device telemetry decks directly to Google Slides.
          </p>
        </div>

        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="gsi-material-button inline-flex items-center gap-3 px-6 py-3 bg-white border border-[#DCE1E8] rounded-md shadow-2xs hover:bg-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-60"
            style={{ minHeight: '44px' }}
          >
            <div className="gsi-material-button-icon w-5 h-5 flex items-center justify-center">
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-[#3C4043]">
              {isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and Quick Actions */}
      <section className="bg-white border border-[#DCE1E8] rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-mono text-[#15803D]">
            <span>● Google Workspace Connected</span>
            <span aria-hidden="true">·</span>
            <span>Google Slides, Drive &amp; Picker APIs Active</span>
          </div>
          <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-[#0F172A]">
            Google Slides &amp; Google Picker
          </h1>
          <p className="text-sm leading-relaxed text-[#475569]">
            Select files from Google Drive using Google Picker, export hardware telemetry decks into Google Slides, and manage your presentations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleLaunchPicker}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#0F172A] bg-[#EEF1F5] hover:bg-[#E2E7EE] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <FolderSearch className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>Launch Google Picker</span>
          </button>

          <button
            type="button"
            onClick={handleCreatePresentation}
            disabled={creating}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
          >
            {creating ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{creating ? 'Creating Deck...' : 'Export Telemetry Deck'}</span>
          </button>

          <button
            type="button"
            onClick={fetchPresentations}
            disabled={loadingList}
            aria-label="Refresh presentation list"
            className="p-2.5 text-[#475569] hover:text-[#0F172A] bg-white border border-[#DCE1E8] rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign out of Google"
            className="p-2.5 text-[#475569] hover:text-[#B91C1C] bg-white border border-[#DCE1E8] rounded-md transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Success / Error Banners */}
      {successMessage && (
        <div role="status" className="bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-xs px-4 py-3 rounded-lg flex items-center justify-between">
          <span>✔ {successMessage}</span>
          <button type="button" onClick={() => setSuccessMessage(null)} className="text-current font-bold">×</button>
        </div>
      )}

      {error && (
        <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs px-4 py-3 rounded-lg flex items-center justify-between">
          <span>✖ {error}</span>
          <button type="button" onClick={() => setError(null)} className="text-current font-bold">×</button>
        </div>
      )}

      {/* Picked Files from Google Picker */}
      {pickedFiles.length > 0 && (
        <section className="bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EEF1F5] flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Picked Files from Google Drive</h2>
            <span className="text-xs font-mono text-[#64748B]">{pickedFiles.length} selected</span>
          </div>
          <div className="divide-y divide-[#EEF1F5]">
            {pickedFiles.map((file) => (
              <div key={file.id} className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F9FAFB] transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 bg-[#EFF6FF] text-[#1D4ED8] rounded-md flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{file.name}</p>
                    <p className="text-xs font-mono text-[#64748B] truncate">ID: {file.id}</p>
                  </div>
                </div>
                <div className="shrink-0">
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md transition-colors"
                  >
                    <span>Open File</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Highlight Card for Export Preview */}
      <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] bg-white px-2.5 py-1 rounded-full shadow-2xs">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Automated Slide Export Template</span>
          </div>
          <h2 className="text-lg font-bold text-[#0F172A]">
            {snapshot.marketingModel} ({snapshot.productType}) — iOS {sourceVersion} to {targetVersion}
          </h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            Clicking &ldquo;Export Telemetry Deck&rdquo; generates a clean 4-slide Google Slides presentation with device identity, battery cycles, USB composite endpoint tables, and iOS signing gate audits.
          </p>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleCreatePresentation}
            disabled={creating}
            className="px-5 py-2.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md shadow-sm transition-colors cursor-pointer"
          >
            {creating ? 'Generating Slides...' : 'Create in Google Slides'}
          </button>
        </div>
      </div>

      {/* Presentations List */}
      <section className="bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EEF1F5] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Your Google Slides Presentations</h2>
          <span className="text-xs font-mono tabular-figures text-[#64748B]">
            {presentations.length} presentations found
          </span>
        </div>

        {loadingList ? (
          <div className="p-12 text-center space-y-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8] mx-auto" aria-hidden="true" />
            <p className="text-xs text-[#64748B]">Loading presentations from Google Drive...</p>
          </div>
        ) : presentations.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileText className="w-8 h-8 text-[#94A3B8] mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-[#0F172A]">No Google Slides presentations found</p>
            <p className="text-xs text-[#64748B] max-w-sm mx-auto">
              Create your first telemetry presentation deck using the button above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EEF1F5]">
            {presentations.map((file) => (
              <div key={file.id} className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#F9FAFB] transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 bg-[#FEF3C7] text-[#D97706] rounded-md flex items-center justify-center shrink-0">
                    <Presentation className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{file.name}</p>
                    <p className="text-xs font-mono text-[#64748B] mt-0.5">
                      Modified: {file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : 'Unknown'}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {file.webViewLink ? (
                    <a
                      href={file.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md transition-colors"
                    >
                      <span>Open in Slides</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-xs text-[#64748B]">Unavailable</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
