import { useMemo, useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';
import { API_BRIDGE_ENTRIES } from '../data/hardwareSpecs';
import type { ApiAvailabilityStatus, ApiCategory } from '../types/telemetry';

const CATEGORIES: ApiCategory[] = [
  'All',
  'USB & Accessories',
  'Security & Auth',
  'SwiftUI & UIKit',
  'Concurrency',
  'Metal & GPU',
];

function statusStyle(status: ApiAvailabilityStatus): {
  glyph: string;
  shortLabel: string;
  className: string;
} {
  if (status === 'native') return { glyph: '●', shortLabel: 'Native', className: 'text-[#15803D]' };
  if (status === 'guard') return { glyph: '▲', shortLabel: 'Guard', className: 'text-[#B45309]' };
  return { glyph: '✖', shortLabel: 'Limited', className: 'text-[#B91C1C]' };
}

export function ApiBridgeView() {
  const [category, setCategory] = useState<ApiCategory>('All');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(API_BRIDGE_ENTRIES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return API_BRIDGE_ENTRIES.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.symbol.toLowerCase().includes(q) ||
        entry.framework.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const activeEntry =
    filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? API_BRIDGE_ENTRIES[0];

  const handleCopySnippet = async (id: string, snippet: string) => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE1E8] rounded-lg p-6 sm:p-8 space-y-5">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-mono text-[#64748B]">
            iPhone XR (iOS 18.7.12) ↔ Target SDK 27.0.1 · Apple GPU Family 5 · 3 GB RAM
          </p>
          <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-[#0F172A]">
            Swift API availability bridge
          </h1>
          <p className="text-sm leading-relaxed text-[#475569]">
            The supported way to apply modern Xcode API code onto an iPhone XR is setting your deployment target to iOS 18.0 and wrapping newer symbols in compile-time <code className="text-xs font-mono text-[#0F172A]">#available</code> checks with clean fallbacks.
          </p>
        </div>

        {/* Search + Interactive Category Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-4 border-t border-[#EEF1F5]">
          <div className="relative w-full lg:w-72">
            <Search
              className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="api-search-input" className="sr-only">
              Search framework or symbol
            </label>
            <input
              id="api-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search symbol or framework..."
              className="w-full h-9 pl-9 pr-3 text-xs text-[#0F172A] bg-[#F6F7F9] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div
            role="group"
            aria-label="Filter APIs by category"
            className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#EEF1F5] text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Table */}
        <section className="lg:col-span-7 bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EEF1F5] flex items-center justify-between text-xs text-[#64748B]">
            <span className="font-medium text-[#0F172A]">API compatibility matrix</span>
            <span className="font-mono tabular-figures">
              {filtered.length} of {API_BRIDGE_ENTRIES.length} entries
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#0F172A]">No matching API symbols</p>
              <p className="text-xs text-[#64748B]">
                No entries matched &ldquo;{query}&rdquo; in {category}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                }}
                className="px-4 py-2 text-xs font-medium text-[#0F172A] bg-[#EEF1F5] hover:bg-[#E2E7EE] rounded-md cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCE1E8] bg-[#F9FAFB] text-[#475569]">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Symbol</th>
                    <th className="py-2.5 px-3 font-medium whitespace-nowrap">Framework</th>
                    <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Min iOS</th>
                    <th className="py-2.5 pl-3 pr-5 font-medium text-right whitespace-nowrap">XR 18.7.12</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {filtered.map((entry) => {
                    const isSelected = activeEntry.id === entry.id;
                    const st = statusStyle(entry.statusOnXr18);
                    return (
                      <tr
                        key={entry.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <td className="py-2.5 pl-5 pr-3 max-w-[320px]">
                          <button
                            type="button"
                            onClick={() => setSelectedId(entry.id)}
                            className="text-left font-mono text-[11.5px] font-medium text-[#0F172A] hover:text-[#1D4ED8] break-words cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
                          >
                            {entry.symbol}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap">
                          {entry.framework}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-figures text-right text-[#475569] whitespace-nowrap">
                          {entry.minIos.replace(' (iPadOS only)', '*')}
                        </td>
                        <td className={`py-2.5 pl-3 pr-5 font-medium text-right whitespace-nowrap ${st.className}`}>
                          <span aria-hidden="true">{st.glyph} </span>
                          {st.shortLabel}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Detail & Swift Adapter Panel */}
        <aside className="lg:col-span-5 bg-white border border-[#DCE1E8] rounded-lg overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#EEF1F5] space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span>{activeEntry.framework}</span>
              <span aria-hidden="true">·</span>
              <span>Min iOS {activeEntry.minIos}</span>
            </div>
            <h2 className="font-mono text-sm font-semibold text-[#0F172A] break-all">
              {activeEntry.symbol}
            </h2>
            <p className={`text-xs font-medium ${statusStyle(activeEntry.statusOnXr18).className}`}>
              <span aria-hidden="true">{statusStyle(activeEntry.statusOnXr18).glyph} </span>
              {activeEntry.statusLabel}
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-4 text-xs leading-relaxed">
            <div>
              <h3 className="font-sans font-semibold text-[#0F172A] mb-1">Runtime behavior</h3>
              <p className="text-[#475569]">{activeEntry.summary}</p>
            </div>
            <div>
              <h3 className="font-sans font-semibold text-[#0F172A] mb-1">Hardware requirement</h3>
              <p className="font-mono text-[#0F172A]">{activeEntry.hardwareRequirement}</p>
            </div>
            <div>
              <h3 className="font-sans font-semibold text-[#0F172A] mb-1">Recommended fallback</h3>
              <p className="text-[#475569]">{activeEntry.fallbackStrategy}</p>
            </div>

            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-[#0F172A]">Swift availability guard</span>
                <button
                  type="button"
                  onClick={() => handleCopySnippet(activeEntry.id, activeEntry.swiftSnippet)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#0F172A] bg-[#EEF1F5] hover:bg-[#E2E7EE] rounded-md cursor-pointer"
                >
                  {copiedId === activeEntry.id ? (
                    <>
                      <Check className="w-3 h-3 text-[#15803D]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>Copy snippet</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="bg-[#0F172A] text-[#E2E8F0] font-mono text-[11.5px] leading-relaxed p-4 rounded-md overflow-x-auto">
                <code>{activeEntry.swiftSnippet}</code>
              </pre>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
