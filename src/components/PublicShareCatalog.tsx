import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Globe,
  RefreshCw,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import type { PublicShareIndexEntry } from '../types';

interface PublicShareCatalogProps {
  entries: PublicShareIndexEntry[];
  loading?: boolean;
  compact?: boolean;
  isAdmin?: boolean;
  onRefresh?: () => Promise<void> | void;
  onImportShare: (shareCode: string) => Promise<{ ok: boolean; message: string }>;
  onRemoveEntry?: (shareCode: string) => Promise<void> | void;
  onOpenFullCatalog?: () => void;
}

export const PublicShareCatalog: React.FC<PublicShareCatalogProps> = ({
  entries,
  loading = false,
  compact = false,
  isAdmin = false,
  onRefresh,
  onImportShare,
  onRemoveEntry,
  onOpenFullCatalog,
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'mc' | 'ticket'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('__ALL__');
  const [importingCode, setImportingCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      if (e.category?.trim()) set.add(e.category.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ka'));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (typeFilter !== 'all' && !e.subjectTypes.includes(typeFilter)) return false;
      if (categoryFilter !== '__ALL__' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.authorName.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
    return compact ? list.slice(0, 4) : list;
  }, [entries, query, typeFilter, categoryFilter, compact]);

  const handleImport = async (entry: PublicShareIndexEntry) => {
    if (importingCode) return;
    setImportingCode(entry.shareCode);
    setNotice(null);
    try {
      const res = await onImportShare(entry.shareCode);
      setNotice({ ok: res.ok, text: res.message });
    } finally {
      setImportingCode(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold text-sm sm:text-base flex items-center gap-2">
            <Globe size={16} style={{ color: 'var(--subj-accent)' }} />
            <span>საჯარო კრებულების კატალოგი</span>
            <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
              ({entries.length})
            </span>
          </div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            მომხმარებლების მიერ გამოქვეყნებული ტესტები და ბილეთები — იმპორტი პირდაპირ 1 კლიკით, კოდის გარეშე
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {compact && onOpenFullCatalog && (
            <button
              type="button"
              onClick={onOpenFullCatalog}
              className="ep-btn !py-1.5 !px-3 text-xs font-semibold"
            >
              ყველას ნახვა
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={() => onRefresh()}
              disabled={loading}
              className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>განახლება</span>
            </button>
          )}
        </div>
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ძებნა საგნით, ავტორით ან თეგით..."
              className="ep-input w-full !pl-8 !py-2 text-xs"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="ep-select !py-2 !px-2.5 text-xs"
          >
            <option value="__ALL__">ყველა კატეგორია</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'ყველა' },
                { id: 'mc', label: 'ტესტები' },
                { id: 'ticket', label: 'ბილეთები' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`ep-btn !py-1.5 !px-2.5 text-xs ${
                  typeFilter === opt.id ? 'active' : ''
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {notice && (
        <div
          className="text-xs font-bold px-3 py-2 rounded-lg"
          style={{
            background: 'var(--card)',
            border: `1px solid ${notice.ok ? 'var(--ok)' : 'var(--bad)'}`,
            color: notice.ok ? 'var(--ok)' : 'var(--bad)',
          }}
        >
          {notice.text}
        </div>
      )}

      {filtered.length === 0 ? (
        <div
          className="rounded-xl p-4 text-xs leading-relaxed"
          style={{
            background: 'var(--card)',
            border: '1px dashed var(--border)',
            color: 'var(--muted)',
          }}
        >
          {entries.length === 0
            ? 'საჯარო კატალოგში ჯერ კრებულები არ არის გამოქვეყნებული. პირადი სივრციდან გაზიარებისას მონიშნე „გამოქვეყნდეს საჯარო კატალოგშიც“ და ის აქ გამოჩნდება!'
            : 'არჩეულ ძებნაში კრებულები ვერ მოიძებნა.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filtered.map((entry) => {
            const busy = importingCode === entry.shareCode;
            return (
              <div
                key={entry.shareCode}
                className="rounded-xl p-3 flex flex-col justify-between gap-2.5"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                  borderTop: `3px solid ${entry.accentColor || 'var(--subj-accent)'}`,
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-xs sm:text-sm leading-snug">
                      {entry.title}
                    </div>
                    <span
                      className="text-[11px] font-semibold shrink-0"
                      style={{ color: 'var(--subj-text)' }}
                    >
                      {entry.category}
                    </span>
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums"
                    style={{ color: 'var(--muted)' }}
                  >
                    <span className="inline-flex items-center gap-1">
                      <User size={11} />
                      <span>{entry.authorName}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen size={11} />
                      <span>{entry.subjectCount} საგანი</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.questionCount} კითხვა</span>
                    {entry.materialCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <FileText size={11} />
                          <span>{entry.materialCount} კონსპექტი</span>
                        </span>
                      </>
                    )}
                    {entry.importsCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{entry.importsCount} იმპორტი</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                  <span className="text-[11px] font-mono" style={{ color: 'var(--muted)' }}>
                    {entry.subjectTypes.includes('ticket') && entry.subjectTypes.includes('mc')
                      ? 'ტესტი + ბილეთი'
                      : entry.subjectTypes.includes('ticket')
                      ? 'ბილეთები'
                      : 'ტესტები'}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {isAdmin && onRemoveEntry && (
                      <button
                        type="button"
                        onClick={() => onRemoveEntry(entry.shareCode)}
                        title="კატალოგიდან წაშლა"
                        className="ep-btn danger !p-1.5 min-h-[32px] min-w-[32px] flex items-center justify-center"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={Boolean(importingCode)}
                      onClick={() => handleImport(entry)}
                      className="ep-btn primary !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5 min-h-[34px] disabled:opacity-50"
                    >
                      <Download size={13} />
                      <span>{busy ? 'იტვირთება...' : 'დამატება პირად სივრცეში'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
