import React, { useState } from 'react';
import { CheckSquare, ExternalLink, FileText, Link2, Square } from 'lucide-react';
import type { SiteCustomPage } from '../types';
import { HudIcon } from './HudIcon';

interface CustomPageViewProps {
  page: SiteCustomPage | null;
  onBackDashboard: () => void;
}

function isSafeLink(url: string): boolean {
  const clean = url.trim();
  return (clean.startsWith('/') && !clean.startsWith('//')) || clean.startsWith('https://') || clean.startsWith('http://');
}

export const CustomPageView: React.FC<CustomPageViewProps> = ({ page, onBackDashboard }) => {
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  if (!page) {
    return (
      <div className="card p-6 text-center space-y-3">
        <FileText size={28} className="mx-auto opacity-60" />
        <div className="text-sm font-bold">გვერდი ვერ მოიძებნა</div>
        <button type="button" onClick={onBackDashboard} className="ep-btn primary text-xs">
          მთავარზე დაბრუნება
        </button>
      </div>
    );
  }

  return (
    <article className="card p-5 sm:p-7 space-y-5">
      <header className="pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2.5">
          <span
            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)', border: '1px solid var(--subj-accent)' }}
          >
            <HudIcon icon={page.icon || 'file'} size={18} />
          </span>
          <div className="min-w-0">
            <h1 className="m-0 text-xl sm:text-2xl font-extrabold font-serif-official">
              {page.title}
            </h1>
            {page.subtitle && (
              <p className="m-0 mt-1 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
                {page.subtitle}
              </p>
            )}
          </div>
        </div>
      </header>

      {page.body && (
        <div className="text-sm leading-relaxed whitespace-pre-wrap max-w-3xl" style={{ color: 'var(--text)' }}>
          {page.body}
        </div>
      )}

      {Array.isArray(page.checklistItems) && page.checklistItems.length > 0 && (
        <section className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
          <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            დავალებების ჩამონათვალი
          </div>
          <div className="space-y-1.5">
            {page.checklistItems.map((item) => {
              const isChecked = checkedIds[item.id] ?? Boolean(item.done);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setCheckedIds((prev) => ({ ...prev, [item.id]: !isChecked }))
                  }
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg text-left text-xs font-semibold cursor-pointer border"
                  style={{
                    background: 'var(--card-2)',
                    borderColor: 'var(--border)',
                    color: isChecked ? 'var(--muted)' : 'var(--text)',
                    textDecoration: isChecked ? 'line-through' : 'none',
                  }}
                >
                  {isChecked ? (
                    <CheckSquare size={15} style={{ color: 'var(--ok)' }} />
                  ) : (
                    <Square size={15} style={{ color: 'var(--muted)' }} />
                  )}
                  <span>{item.text}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {Array.isArray(page.links) && page.links.length > 0 && (
        <section className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
          <div className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Link2 size={13} />
            <span>მიბმული რესურსები</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {page.links
              .filter((lnk) => isSafeLink(lnk.url))
              .map((lnk) => (
                <a
                  key={lnk.id}
                  href={lnk.url}
                  target={lnk.url.startsWith('http') ? '_blank' : undefined}
                  rel={lnk.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg text-xs font-bold no-underline hover:bg-[var(--card-hover)]"
                  style={{
                    background: 'var(--card-2)',
                    border: '1px solid var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <span className="truncate">{lnk.label}</span>
                  <ExternalLink size={13} style={{ color: 'var(--subj-accent)' }} />
                </a>
              ))}
          </div>
        </section>
      )}
    </article>
  );
};
