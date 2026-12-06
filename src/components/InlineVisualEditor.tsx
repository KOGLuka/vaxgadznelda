import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  Layout,
  Megaphone,
  MousePointerClick,
  Navigation,
  Plus,
  PlusCircle,
  Redo2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { STRICT_ACCENT_PRESETS } from '../data/constants';
import { HudIcon } from './HudIcon';
import type {
  InlineElementOverride,
  MainView,
  SiteAnnouncementBar,
  SiteConfig,
  SiteCustomButton,
  SiteCustomButtonPlacement,
  SiteCustomPage,
} from '../types';

type EditorStudioTab = 'element' | 'buttons' | 'pages' | 'nav' | 'banner';

const NAV_VIEW_OPTIONS: { id: MainView; defaultLabel: string }[] = [
  { id: 'dashboard', defaultLabel: 'მთავარი' },
  { id: 'quiz', defaultLabel: 'ტესტები' },
  { id: 'flashcards', defaultLabel: 'ბარათები' },
  { id: 'materials', defaultLabel: 'დამატებითი მასალა' },
  { id: 'library', defaultLabel: 'ბიბლიოთეკა' },
  { id: 'personal_builder', defaultLabel: 'პირადი ატვირთვა' },
  { id: 'stats', defaultLabel: 'სტატისტიკა' },
  { id: 'calculator', defaultLabel: 'კალკულატორი' },
  { id: 'wellness', defaultLabel: 'ყოფაცხოვრება და To-Do' },
  { id: 'tools', defaultLabel: 'ფაილები და ედიტორი' },
  { id: 'universities', defaultLabel: 'უნივერსიტეტები' },
  { id: 'comments', defaultLabel: 'კომენტარები' },
  { id: 'duel', defaultLabel: '1v1 დუელი' },
  { id: 'achievements', defaultLabel: 'მიღწევები' },
  { id: 'info', defaultLabel: 'ინსტრუქცია' },
];

interface InlineVisualEditorProps {
  active: boolean;
  siteConfig: SiteConfig;
  isPublishing?: boolean;
  onPreviewLive: (draftConfig: SiteConfig) => void;
  onPublishSiteConfig: (nextConfig: SiteConfig) => Promise<{ ok: boolean; error?: string }>;
  onOpenFullStudio: () => void;
  onOpenCustomPage?: (pageId: string) => void;
  onClose: () => void;
}

export const InlineVisualEditor: React.FC<InlineVisualEditorProps> = ({
  active,
  siteConfig,
  isPublishing = false,
  onPreviewLive,
  onPublishSiteConfig,
  onOpenFullStudio,
  onOpenCustomPage,
  onClose,
}) => {
  const [draft, setDraft] = useState<SiteConfig>(siteConfig);
  const [history, setHistory] = useState<SiteConfig[]>([]);
  const [redoStack, setRedoStack] = useState<SiteConfig[]>([]);
  const [studioTab, setStudioTab] = useState<EditorStudioTab>('element');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string>('');
  const [selectedFallbackText, setSelectedFallbackText] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [inspectorPos, setInspectorPos] = useState<{ top: number; left: number }>({
    top: 108,
    left: 24,
  });
  const importInputRef = useRef<HTMLInputElement>(null);

  // Quick Custom Button Draft State
  const [btnLabel, setBtnLabel] = useState('');
  const [btnIcon, setBtnIcon] = useState('sparkles');
  const [btnColor, setBtnColor] = useState('#1b365d');
  const [btnPlacement, setBtnPlacement] = useState<SiteCustomButtonPlacement>('header');
  const [btnActionType, setBtnActionType] = useState<'view' | 'page' | 'url'>('view');
  const [btnTargetView, setBtnTargetView] = useState<MainView>('materials');
  const [btnTargetPageId, setBtnTargetPageId] = useState('');
  const [btnTargetUrl, setBtnTargetUrl] = useState('');

  // Quick Custom Page Draft State
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [pageTitle, setPageTitle] = useState('');
  const [pageIcon, setPageIcon] = useState('file');
  const [pageSubtitle, setPageSubtitle] = useState('');
  const [pagePlacement, setPagePlacement] = useState<'sidebar' | 'header' | 'hidden'>('sidebar');
  const [pageBody, setPageBody] = useState('');
  const [pageChecklistRaw, setPageChecklistRaw] = useState('');
  const [pageLinkLabel, setPageLinkLabel] = useState('');
  const [pageLinkUrl, setPageLinkUrl] = useState('');

  useEffect(() => {
    if (active) {
      setDraft(siteConfig);
    }
  }, [active, siteConfig]);

  useEffect(() => {
    document.body.classList.toggle('inline-edit-active', active);
    return () => {
      document.body.classList.remove('inline-edit-active');
      document
        .querySelectorAll('[data-inline-selected="true"]')
        .forEach((el) => el.removeAttribute('data-inline-selected'));
    };
  }, [active]);

  const commitDraft = useCallback(
    (updater: (prev: SiteConfig) => SiteConfig) => {
      setDraft((prev) => {
        const next = updater(prev);
        setHistory((h) => [...h.slice(-24), prev]);
        setRedoStack([]);
        onPreviewLive(next);
        return next;
      });
    },
    [onPreviewLive]
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [...r, draft]);
    setDraft(prev);
    onPreviewLive(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setHistory((h) => [...h, draft]);
    setDraft(next);
    onPreviewLive(next);
  };

  // Document capture click handler to pick [data-inline-id] nodes cleanly
  useEffect(() => {
    if (!active) return;

    const handleDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-inline-editor-ui="1"]')) return;

      const annotated = target.closest('[data-inline-id]') as HTMLElement | null;
      if (!annotated) return;

      e.preventDefault();
      e.stopPropagation();

      const inlineId = annotated.getAttribute('data-inline-id') || '';
      if (!inlineId) return;

      document
        .querySelectorAll('[data-inline-selected="true"]')
        .forEach((el) => el.removeAttribute('data-inline-selected'));
      annotated.setAttribute('data-inline-selected', 'true');

      const label = annotated.getAttribute('data-inline-label') || inlineId;
      const textContent = (annotated.innerText || annotated.textContent || '').trim().slice(0, 160);
      const rect = annotated.getBoundingClientRect();

      const safeLeft = Math.min(
        Math.max(12, rect.left),
        Math.max(12, window.innerWidth - 368)
      );
      const preferBelow = rect.bottom + 420 < window.innerHeight;
      const safeTop = preferBelow
        ? Math.min(rect.bottom + 10, window.innerHeight - 420)
        : Math.max(106, rect.top - 340);

      setInspectorPos({ top: safeTop, left: safeLeft });
      setSelectedId(inlineId);
      setSelectedLabel(label);
      setSelectedFallbackText(textContent);
      setStudioTab('element');
    };

    document.addEventListener('click', handleDocClick, true);
    return () => document.removeEventListener('click', handleDocClick, true);
  }, [active]);

  if (!active) return null;

  const selectedOverride: InlineElementOverride = selectedId
    ? draft.inlineElements?.[selectedId] || {}
    : {};

  const updateSelectedOverride = (patch: Partial<InlineElementOverride>) => {
    if (!selectedId) return;
    commitDraft((prev) => {
      const currMap = { ...(prev.inlineElements || {}) };
      const nextEntry: InlineElementOverride = { ...(currMap[selectedId] || {}), ...patch };
      Object.keys(nextEntry).forEach((k) => {
        const key = k as keyof InlineElementOverride;
        if (nextEntry[key] === '' || nextEntry[key] === undefined) {
          delete nextEntry[key];
        }
      });
      if (Object.keys(nextEntry).length === 0) {
        delete currMap[selectedId];
      } else {
        currMap[selectedId] = nextEntry;
      }
      return { ...prev, inlineElements: currMap };
    });
  };

  const resetSelectedElement = () => {
    if (!selectedId) return;
    commitDraft((prev) => {
      const currMap = { ...(prev.inlineElements || {}) };
      delete currMap[selectedId];
      return { ...prev, inlineElements: currMap };
    });
  };

  const handlePublish = async () => {
    setStatusMsg('');
    const res = await onPublishSiteConfig(draft);
    if (res.ok) {
      setStatusMsg('ცვლილებები შენახულია და გამოქვეყნებულია.');
      setTimeout(() => setStatusMsg(''), 3500);
    } else {
      setStatusMsg(res.error || 'შენახვა ვერ მოხერხდა.');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `site-visual-config-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed && typeof parsed === 'object') {
          commitDraft((prev) => ({ ...prev, ...parsed }));
          setStatusMsg('JSON კონფიგურაცია ჩაიტვირთა.');
        }
      } catch {
        setStatusMsg('JSON ფაილი არასწორია.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddCustomButton = (e: React.FormEvent) => {
    e.preventDefault();
    const label = btnLabel.trim();
    if (!label) return;
    if (btnActionType === 'url' && !btnTargetUrl.trim()) return;
    if (btnActionType === 'page' && !btnTargetPageId) return;

    const newBtn: SiteCustomButton = {
      id: `btn_${Date.now().toString(36)}`,
      label,
      icon: btnIcon.trim() || 'sparkles',
      color: btnColor || '#1b365d',
      placement: btnPlacement,
      actionType: btnActionType,
      targetView: btnActionType === 'view' ? btnTargetView : undefined,
      targetPageId: btnActionType === 'page' ? btnTargetPageId : undefined,
      targetUrl: btnActionType === 'url' ? btnTargetUrl.trim() : undefined,
      visible: true,
    };

    commitDraft((prev) => ({
      ...prev,
      customButtons: [...(prev.customButtons || []), newBtn],
    }));
    setBtnLabel('');
    setBtnTargetUrl('');
    setStatusMsg('ახალი ღილაკი დაემატა ლაივში.');
    setTimeout(() => setStatusMsg(''), 2500);
  };

  const handleDeleteCustomButton = (id: string) => {
    commitDraft((prev) => ({
      ...prev,
      customButtons: (prev.customButtons || []).filter((b) => b.id !== id),
    }));
  };

  const loadPageForEdit = (p: SiteCustomPage) => {
    setEditingPageId(p.id);
    setPageTitle(p.title);
    setPageIcon(p.icon || 'file');
    setPageSubtitle(p.subtitle || '');
    setPagePlacement(p.placement || 'sidebar');
    setPageBody(p.body || '');
    setPageChecklistRaw((p.checklistItems || []).map((c) => c.text).join('\n'));
    setPageLinkLabel(p.links?.[0]?.label || '');
    setPageLinkUrl(p.links?.[0]?.url || '');
  };

  const resetPageForm = () => {
    setEditingPageId(null);
    setPageTitle('');
    setPageIcon('file');
    setPageSubtitle('');
    setPagePlacement('sidebar');
    setPageBody('');
    setPageChecklistRaw('');
    setPageLinkLabel('');
    setPageLinkUrl('');
  };

  const handleSaveCustomPage = (e: React.FormEvent) => {
    e.preventDefault();
    const title = pageTitle.trim();
    if (!title) return;

    const checklistItems = pageChecklistRaw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        id: `chk_${idx}_${Date.now().toString(36)}`,
        text,
        done: false,
      }));

    const links =
      pageLinkUrl.trim()
        ? [
            {
              id: `lnk_${Date.now().toString(36)}`,
              label: pageLinkLabel.trim() || pageLinkUrl.trim(),
              url: pageLinkUrl.trim(),
            },
          ]
        : [];

    const nextPage: SiteCustomPage = {
      id: editingPageId || `page_${Date.now().toString(36)}`,
      title,
      icon: pageIcon.trim() || 'file',
      subtitle: pageSubtitle.trim() || undefined,
      placement: pagePlacement,
      body: pageBody.trim(),
      checklistItems,
      links,
      visible: true,
      updatedAt: new Date().toISOString(),
    };

    commitDraft((prev) => {
      const existing = prev.customPages || [];
      const exists = existing.some((p) => p.id === nextPage.id);
      return {
        ...prev,
        customPages: exists
          ? existing.map((p) => (p.id === nextPage.id ? nextPage : p))
          : [...existing, nextPage],
      };
    });

    resetPageForm();
    setStatusMsg(editingPageId ? 'გვერდი განახლდა.' : 'ახალი გვერდი შეიქმნა და მიება მენიუს.');
    setTimeout(() => setStatusMsg(''), 2800);
  };

  const handleDeleteCustomPage = (pageId: string) => {
    commitDraft((prev) => ({
      ...prev,
      customPages: (prev.customPages || []).filter((p) => p.id !== pageId),
      customButtons: (prev.customButtons || []).filter((b) => b.targetPageId !== pageId),
    }));
    if (editingPageId === pageId) resetPageForm();
  };

  const toggleViewHidden = (viewId: MainView) => {
    if (viewId === 'dashboard') return;
    commitDraft((prev) => {
      const curr = new Set(prev.hiddenViews || []);
      if (curr.has(viewId)) curr.delete(viewId);
      else curr.add(viewId);
      return { ...prev, hiddenViews: Array.from(curr) };
    });
  };

  const updateNavLabel = (viewId: MainView, value: string) => {
    commitDraft((prev) => {
      const nextLabels = { ...(prev.navLabels || {}) };
      if (!value.trim()) delete nextLabels[viewId];
      else nextLabels[viewId] = value;
      return { ...prev, navLabels: nextLabels };
    });
  };

  const updateAnnouncement = (patch: Partial<SiteAnnouncementBar>) => {
    commitDraft((prev) => ({
      ...prev,
      announcementBar: {
        enabled: prev.announcementBar?.enabled ?? false,
        text: prev.announcementBar?.text ?? '',
        tone: prev.announcementBar?.tone ?? 'accent',
        linkUrl: prev.announcementBar?.linkUrl,
        ...patch,
      },
    }));
  };

  const hiddenElementsCount = Object.values(draft.inlineElements || {}).filter(
    (v) => v?.hidden
  ).length;
  const customPages = draft.customPages || [];
  const customButtons = draft.customButtons || [];
  const announcement = draft.announcementBar || { enabled: false, text: '', tone: 'accent' as const };

  return (
    <div data-inline-editor-ui="1">
      {/* Top Studio HUD Bar */}
      <div
        className="fixed top-2 left-1/2 -translate-x-1/2 z-[985] w-[min(1140px,calc(100vw-20px))] rounded-xl px-3 py-2 space-y-2 shadow-2xl"
        style={{
          background: 'var(--card)',
          border: '1.5px solid var(--subj-accent)',
          color: 'var(--text)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
            >
              <MousePointerClick size={15} />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate">
                Live Visual Studio · დააკლიკე ნებისმიერ ელემენტს ან მართე სექციები
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                {selectedId
                  ? `არჩეული: ${selectedLabel}`
                  : `ელემენტი: ${Object.keys(draft.inlineElements || {}).length} · ღილაკი: ${customButtons.length} · გვერდი: ${customPages.length}`}
              </div>
            </div>
          </div>

          {/* Global Visual Controls */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <select
              value={draft.fontStyle || 'institutional'}
              onChange={(e) =>
                commitDraft((prev) => ({
                  ...prev,
                  fontStyle: e.target.value as SiteConfig['fontStyle'],
                }))
              }
              title="შრიფტის სისტემა"
              className="ep-select !py-1 !px-2 text-[11px] min-h-[30px]"
            >
              <option value="institutional">აკადემიური</option>
              <option value="serif">კლასიკური Serif</option>
              <option value="sans">მოდერნ Sans</option>
            </select>

            <label
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg cursor-pointer"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              title="მკაცრი აკადემიური ჩარჩოები"
            >
              <input
                type="checkbox"
                checked={Boolean(draft.govStrictLook)}
                onChange={(e) =>
                  commitDraft((prev) => ({ ...prev, govStrictLook: e.target.checked }))
                }
              />
              <span>მკაცრი ჩარჩო</span>
            </label>

            <div
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold tabular-nums"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              title="ბარათების კუთხის რადიუსი"
            >
              <span>რადიუსი</span>
              <input
                type="range"
                min={2}
                max={24}
                value={draft.cardRadiusPx ?? 10}
                onChange={(e) =>
                  commitDraft((prev) => ({ ...prev, cardRadiusPx: Number(e.target.value) }))
                }
                className="w-14 accent-[var(--subj-accent)]"
              />
              <span>{draft.cardRadiusPx ?? 10}px</span>
            </div>

            <div className="flex items-center gap-1">
              {STRICT_ACCENT_PRESETS.slice(0, 4).map((p) => (
                <button
                  key={p.color}
                  type="button"
                  title={p.label}
                  onClick={() => commitDraft((prev) => ({ ...prev, customAccentColor: p.color }))}
                  className="w-5 h-5 rounded border cursor-pointer"
                  style={{
                    background: p.color,
                    borderColor:
                      draft.customAccentColor === p.color ? 'var(--text)' : 'rgba(255,255,255,0.2)',
                  }}
                />
              ))}
              <input
                type="color"
                value={draft.customAccentColor || '#1b365d'}
                onChange={(e) =>
                  commitDraft((prev) => ({ ...prev, customAccentColor: e.target.value }))
                }
                title="გლობალური აქცენტის ფერი"
                className="w-6 h-6 rounded border border-[var(--border)] bg-transparent cursor-pointer p-0"
              />
            </div>

            <button
              type="button"
              disabled={history.length === 0}
              onClick={handleUndo}
              title="დაბრუნება (Undo)"
              className="ep-btn !p-1.5 min-w-[30px] min-h-[30px] disabled:opacity-40"
            >
              <Undo2 size={13} />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="გამეორება (Redo)"
              className="ep-btn !p-1.5 min-w-[30px] min-h-[30px] disabled:opacity-40"
            >
              <Redo2 size={13} />
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              title="JSON ექსპორტი"
              className="ep-btn !p-1.5 min-w-[30px] min-h-[30px]"
            >
              <Download size={13} />
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              title="JSON იმპორტი"
              className="ep-btn !p-1.5 min-w-[30px] min-h-[30px]"
            >
              <Upload size={13} />
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />

            <button
              type="button"
              onClick={onOpenFullStudio}
              className="ep-btn !py-1 !px-2 text-[11px] font-bold inline-flex items-center gap-1 min-h-[30px]"
            >
              <Layout size={12} />
              <span>CMS სტუდია</span>
            </button>

            <button
              type="button"
              disabled={isPublishing}
              onClick={handlePublish}
              className="ep-btn primary !py-1 !px-2.5 text-[11px] font-extrabold inline-flex items-center gap-1 min-h-[30px]"
            >
              <Save size={12} />
              <span>{isPublishing ? 'ინახება...' : 'გამოქვეყნება'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="ვიზუალური ედიტორის დახურვა"
              className="ep-btn danger-btn !p-1.5 min-w-[30px] min-h-[30px]"
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* Studio Mode Tabs */}
        <div
          className="flex items-center gap-1 pt-1.5 overflow-x-auto"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          {(
            [
              { id: 'element', label: 'ელემენტი', icon: <SlidersHorizontal size={12} /> },
              { id: 'buttons', label: `ღილაკები + (${customButtons.length})`, icon: <PlusCircle size={12} /> },
              { id: 'pages', label: `გვერდები + (${customPages.length})`, icon: <FilePlus2 size={12} /> },
              { id: 'nav', label: 'ნავიგაცია', icon: <Navigation size={12} /> },
              { id: 'banner', label: 'ბანერი', icon: <Megaphone size={12} /> },
            ] as { id: EditorStudioTab; label: string; icon: React.ReactNode }[]
          ).map((t) => {
            const activeTab = studioTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setStudioTab(t.id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  background: activeTab ? 'var(--subj-soft)' : 'transparent',
                  color: activeTab ? 'var(--subj-text)' : 'var(--muted)',
                  border: `1px solid ${activeTab ? 'var(--subj-accent)' : 'transparent'}`,
                }}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}

          {statusMsg && (
            <div
              className="ml-auto text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-1 shrink-0"
              style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
            >
              <Check size={12} />
              <span>{statusMsg}</span>
            </div>
          )}
        </div>
      </div>

      {/* Floating Anchored Element Inspector (when tab === 'element' and an element is selected) */}
      {studioTab === 'element' && selectedId && (
        <div
          className="fixed z-[986] w-[min(352px,calc(100vw-24px))] rounded-xl p-3.5 shadow-2xl space-y-2.5 max-h-[75vh] overflow-y-auto nice-scroll"
          style={{
            top: `${inspectorPos.top}px`,
            left: `${inspectorPos.left}px`,
            background: 'var(--card)',
            border: '1.5px solid var(--subj-accent)',
            color: 'var(--text)',
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-1.5" style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="flex items-center gap-1.5 min-w-0">
              <SlidersHorizontal size={14} style={{ color: 'var(--subj-accent)' }} />
              <span className="text-xs font-extrabold truncate">{selectedLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="ep-btn !p-1 min-w-[26px] min-h-[26px]"
              aria-label="ინსპექტორის დახურვა"
            >
              <X size={12} />
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
              ელემენტის ტექსტი
            </label>
            <input
              type="text"
              value={selectedOverride.text ?? selectedFallbackText}
              onChange={(e) => updateSelectedOverride({ text: e.target.value })}
              className="ep-input w-full !py-1.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold block" style={{ color: 'var(--muted)' }}>
                ტექსტი
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="color"
                  value={selectedOverride.color || '#ffffff'}
                  onChange={(e) => updateSelectedOverride({ color: e.target.value })}
                  className="w-7 h-7 rounded border border-[var(--border)] bg-transparent cursor-pointer p-0"
                />
                {selectedOverride.color && (
                  <button
                    type="button"
                    onClick={() => updateSelectedOverride({ color: undefined })}
                    className="ep-btn !py-0.5 !px-1 text-[10px] inline-flex items-center justify-center"
                    aria-label="განულება"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold block" style={{ color: 'var(--muted)' }}>
                ფონი
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="color"
                  value={selectedOverride.bg || '#1b365d'}
                  onChange={(e) => updateSelectedOverride({ bg: e.target.value })}
                  className="w-7 h-7 rounded border border-[var(--border)] bg-transparent cursor-pointer p-0"
                />
                {selectedOverride.bg && (
                  <button
                    type="button"
                    onClick={() => updateSelectedOverride({ bg: undefined })}
                    className="ep-btn !py-0.5 !px-1 text-[10px] inline-flex items-center justify-center"
                    aria-label="განულება"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold block" style={{ color: 'var(--muted)' }}>
                ჩარჩო
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="color"
                  value={selectedOverride.borderColor || '#64748b'}
                  onChange={(e) => updateSelectedOverride({ borderColor: e.target.value })}
                  className="w-7 h-7 rounded border border-[var(--border)] bg-transparent cursor-pointer p-0"
                />
                {selectedOverride.borderColor && (
                  <button
                    type="button"
                    onClick={() => updateSelectedOverride({ borderColor: undefined })}
                    className="ep-btn !py-0.5 !px-1 text-[10px] inline-flex items-center justify-center"
                    aria-label="განულება"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold flex justify-between tabular-nums" style={{ color: 'var(--muted)' }}>
                <span>შრიფტი</span>
                <span>{selectedOverride.fontSizePx ? `${selectedOverride.fontSizePx}px` : 'Auto'}</span>
              </label>
              <input
                type="range"
                min={11}
                max={34}
                value={selectedOverride.fontSizePx ?? 14}
                onChange={(e) => updateSelectedOverride({ fontSizePx: Number(e.target.value) })}
                className="w-full accent-[var(--subj-accent)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold flex justify-between tabular-nums" style={{ color: 'var(--muted)' }}>
                <span>რადიუსი</span>
                <span>{typeof selectedOverride.radiusPx === 'number' ? `${selectedOverride.radiusPx}px` : 'Auto'}</span>
              </label>
              <input
                type="range"
                min={0}
                max={24}
                value={selectedOverride.radiusPx ?? 8}
                onChange={(e) => updateSelectedOverride({ radiusPx: Number(e.target.value) })}
                className="w-full accent-[var(--subj-accent)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold flex justify-between tabular-nums" style={{ color: 'var(--muted)' }}>
                <span>Padding</span>
                <span>{typeof selectedOverride.paddingPx === 'number' ? `${selectedOverride.paddingPx}px` : 'Auto'}</span>
              </label>
              <input
                type="range"
                min={0}
                max={36}
                value={selectedOverride.paddingPx ?? 12}
                onChange={(e) => updateSelectedOverride({ paddingPx: Number(e.target.value) })}
                className="w-full accent-[var(--subj-accent)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold block" style={{ color: 'var(--muted)' }}>
                სისქე
              </label>
              <select
                value={selectedOverride.fontWeight ?? ''}
                onChange={(e) =>
                  updateSelectedOverride({
                    fontWeight: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="ep-select w-full !py-1 !px-1.5 text-xs"
              >
                <option value="">Auto</option>
                <option value="400">400</option>
                <option value="600">600</option>
                <option value="700">700</option>
                <option value="800">800</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => updateSelectedOverride({ hidden: !selectedOverride.hidden })}
              className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
            >
              {selectedOverride.hidden ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>{selectedOverride.hidden ? 'ჩვენება' : 'დამალვა'}</span>
            </button>

            <button
              type="button"
              onClick={resetSelectedElement}
              className="ep-btn danger-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
            >
              <RotateCcw size={12} />
              <span>განულება</span>
            </button>
          </div>
        </div>
      )}

      {/* Docked Studio Drawer for Buttons, Custom Pages, Navigation & Announcement Banner */}
      {studioTab !== 'element' && (
        <div
          className="dl-modal-panel fixed top-[106px] right-3 z-[986] w-[min(410px,calc(100vw-24px))] max-h-[calc(100vh-130px)] overflow-y-auto nice-scroll p-4 shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="text-xs font-extrabold">
              {studioTab === 'buttons' && 'ახალი ღილაკების დამატება ლაივში'}
              {studioTab === 'pages' && 'ახალი გვერდების შექმნა და მართვა'}
              {studioTab === 'nav' && 'ნავიგაციის სახელები და ხილვადობა'}
              {studioTab === 'banner' && 'გლობალური განცხადების ბანერი'}
            </div>
            <button
              type="button"
              onClick={() => setStudioTab('element')}
              className="ep-btn !p-1 min-w-[26px] min-h-[26px]"
              aria-label="პანელის ჩაკეცვა"
            >
              <X size={12} />
            </button>
          </div>

          {studioTab === 'buttons' && (
            <div className="space-y-3">
              <form onSubmit={handleAddCustomButton} className="space-y-2">
                <div className="grid grid-cols-[54px_1fr] gap-2">
                  <input
                    type="text"
                    value={btnIcon}
                    onChange={(e) => setBtnIcon(e.target.value)}
                    placeholder="icon"
                    className="ep-input !py-1.5 text-center text-xs"
                    maxLength={16}
                  />
                  <input
                    type="text"
                    value={btnLabel}
                    onChange={(e) => setBtnLabel(e.target.value)}
                    placeholder="ღილაკის ტექსტი (მაგ. ცხრილი)"
                    className="ep-input !py-1.5 text-xs"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={btnPlacement}
                    onChange={(e) => setBtnPlacement(e.target.value as SiteCustomButtonPlacement)}
                    className="ep-select !py-1.5 text-xs"
                  >
                    <option value="header">ზედა ჰედერში</option>
                    <option value="sidebar">მარცხენა მენიუში</option>
                    <option value="dashboard">მთავარ დაფაზე</option>
                  </select>

                  <select
                    value={btnActionType}
                    onChange={(e) => setBtnActionType(e.target.value as 'view' | 'page' | 'url')}
                    className="ep-select !py-1.5 text-xs"
                  >
                    <option value="view">არსებული გვერდი</option>
                    <option value="page">ჩემი შექმნილი გვერდი</option>
                    <option value="url">გარე ბმული (URL)</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  {btnActionType === 'view' && (
                    <select
                      value={btnTargetView}
                      onChange={(e) => setBtnTargetView(e.target.value as MainView)}
                      className="ep-select !py-1.5 text-xs flex-1"
                    >
                      {NAV_VIEW_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.defaultLabel}
                        </option>
                      ))}
                    </select>
                  )}

                  {btnActionType === 'page' && (
                    <select
                      value={btnTargetPageId}
                      onChange={(e) => setBtnTargetPageId(e.target.value)}
                      className="ep-select !py-1.5 text-xs flex-1"
                    >
                      <option value="">აირჩიე გვერდი...</option>
                      {customPages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  )}

                  {btnActionType === 'url' && (
                    <input
                      type="url"
                      value={btnTargetUrl}
                      onChange={(e) => setBtnTargetUrl(e.target.value)}
                      placeholder="https://..."
                      className="ep-input !py-1.5 text-xs flex-1"
                    />
                  )}

                  <input
                    type="color"
                    value={btnColor}
                    onChange={(e) => setBtnColor(e.target.value)}
                    className="w-8 h-8 rounded border border-[var(--border)] bg-transparent cursor-pointer p-0 shrink-0"
                    title="ჩარჩოს ფერი"
                  />
                </div>

                <button
                  type="submit"
                  className="ep-btn primary ep-oct-btn w-full !py-1.5 text-xs font-bold inline-flex items-center justify-center gap-1"
                >
                  <Plus size={13} />
                  <span>ღილაკის დამატება</span>
                </button>
              </form>

              {customButtons.length > 0 && (
                <div className="space-y-1.5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                    დამატებული ღილაკები
                  </div>
                  {customButtons.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <span className="truncate font-semibold inline-flex items-center gap-1.5">
                        <HudIcon icon={b.icon} size={13} />
                        <span className="truncate">{b.label}</span>
                        <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                          ({b.placement})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomButton(b.id)}
                        className="ep-btn danger-btn !p-1"
                        title="წაშლა"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {studioTab === 'pages' && (
            <div className="space-y-3">
              <form onSubmit={handleSaveCustomPage} className="space-y-2">
                <div className="grid grid-cols-[54px_1fr] gap-2">
                  <input
                    type="text"
                    value={pageIcon}
                    onChange={(e) => setPageIcon(e.target.value)}
                    placeholder="file"
                    className="ep-input !py-1.5 text-center text-xs"
                    maxLength={16}
                  />
                  <input
                    type="text"
                    value={pageTitle}
                    onChange={(e) => setPageTitle(e.target.value)}
                    placeholder="გვერდის სათაური"
                    className="ep-input !py-1.5 text-xs"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={pageSubtitle}
                    onChange={(e) => setPageSubtitle(e.target.value)}
                    placeholder="ქვესათაური (სურვ.)"
                    className="ep-input !py-1.5 text-xs"
                  />
                  <select
                    value={pagePlacement}
                    onChange={(e) =>
                      setPagePlacement(e.target.value as 'sidebar' | 'header' | 'hidden')
                    }
                    className="ep-select !py-1.5 text-xs"
                  >
                    <option value="sidebar">გვერდით მენიუში</option>
                    <option value="header">ზედა ჰედერში</option>
                    <option value="hidden">მხოლოდ ღილაკით</option>
                  </select>
                </div>

                <textarea
                  value={pageBody}
                  onChange={(e) => setPageBody(e.target.value)}
                  placeholder="გვერდის ძირითადი ტექსტი, ინსტრუქცია ან კონსპექტი..."
                  rows={3}
                  className="ep-input w-full !py-1.5 text-xs"
                />

                <textarea
                  value={pageChecklistRaw}
                  onChange={(e) => setPageChecklistRaw(e.target.value)}
                  placeholder="ჩექლისტის პუნქტები (თითო ხაზზე თითო)..."
                  rows={2}
                  className="ep-input w-full !py-1.5 text-xs"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={pageLinkLabel}
                    onChange={(e) => setPageLinkLabel(e.target.value)}
                    placeholder="რესურსის სახელი"
                    className="ep-input !py-1.5 text-xs"
                  />
                  <input
                    type="url"
                    value={pageLinkUrl}
                    onChange={(e) => setPageLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="ep-input !py-1.5 text-xs"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="ep-btn primary ep-oct-btn flex-1 !py-1.5 text-xs font-bold inline-flex items-center justify-center gap-1"
                  >
                    <Plus size={13} />
                    <span>{editingPageId ? 'გვერდის განახლება' : 'გვერდის შექმნა'}</span>
                  </button>
                  {editingPageId && (
                    <button
                      type="button"
                      onClick={resetPageForm}
                      className="ep-btn !py-1.5 !px-2.5 text-xs"
                    >
                      გაუქმება
                    </button>
                  )}
                </div>
              </form>

              {customPages.length > 0 && (
                <div className="space-y-1.5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                    შექმნილი გვერდები ({customPages.length})
                  </div>
                  {customPages.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <span className="truncate font-semibold inline-flex items-center gap-1.5">
                        <HudIcon icon={p.icon} size={13} />
                        <span className="truncate">{p.title}</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {onOpenCustomPage && (
                          <button
                            type="button"
                            onClick={() => onOpenCustomPage(p.id)}
                            className="ep-btn !py-0.5 !px-1.5 text-[10px]"
                          >
                            გახსნა
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => loadPageForEdit(p)}
                          className="ep-btn !py-0.5 !px-1.5 text-[10px]"
                        >
                          რედ.
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomPage(p.id)}
                          className="ep-btn danger-btn !p-1"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {studioTab === 'nav' && (
            <div className="space-y-2">
              {NAV_VIEW_OPTIONS.map((v) => {
                const hidden = (draft.hiddenViews || []).includes(v.id);
                return (
                  <div
                    key={v.id}
                    className="flex items-center gap-2 text-xs"
                  >
                    <input
                      type="text"
                      value={draft.navLabels?.[v.id] ?? ''}
                      placeholder={v.defaultLabel}
                      onChange={(e) => updateNavLabel(v.id, e.target.value)}
                      className="ep-input !py-1 !px-2 text-xs flex-1"
                    />
                    <button
                      type="button"
                      disabled={v.id === 'dashboard'}
                      onClick={() => toggleViewHidden(v.id)}
                      className="ep-btn !py-1 !px-2 text-[11px] shrink-0 disabled:opacity-40 inline-flex items-center gap-1"
                    >
                      {hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                      <span>{hidden ? 'დამალული' : 'ჩანს'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {studioTab === 'banner' && (
            <div className="space-y-2.5 text-xs">
              <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(announcement.enabled)}
                  onChange={(e) => updateAnnouncement({ enabled: e.target.checked })}
                />
                <span>ზედა საინფორმაციო ბანერის ჩვენება</span>
              </label>

              <div className="space-y-1">
                <label className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                  შეტყობინების ტექსტი
                </label>
                <textarea
                  value={announcement.text || ''}
                  onChange={(e) => updateAnnouncement({ text: e.target.value })}
                  rows={2}
                  placeholder="მაგ. გამოცდების რეგისტრაცია გრძელდება 15 მაისამდე..."
                  className="ep-input w-full !py-1.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={announcement.tone || 'accent'}
                  onChange={(e) =>
                    updateAnnouncement({
                      tone: e.target.value as SiteAnnouncementBar['tone'],
                    })
                  }
                  className="ep-select !py-1.5 text-xs"
                >
                  <option value="accent">აკადემიური აქცენტი</option>
                  <option value="ok">დადებითი / მწვანე</option>
                  <option value="warn">გაფრთხილება / ოქროსფერი</option>
                </select>

                <input
                  type="url"
                  value={announcement.linkUrl || ''}
                  onChange={(e) => updateAnnouncement({ linkUrl: e.target.value })}
                  placeholder="ბმული (სურვ.)"
                  className="ep-input !py-1.5 text-xs"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Hidden Elements Restore Bar when elements are hidden */}
      {hiddenElementsCount > 0 && (
        <div
          className="fixed bottom-20 md:bottom-5 right-4 z-[985] rounded-xl px-3 py-2 flex items-center gap-2 text-xs shadow-xl"
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
          }}
        >
          <Sparkles size={13} style={{ color: 'var(--subj-accent)' }} />
          <span>დამალული ელემენტი: {hiddenElementsCount}</span>
          <button
            type="button"
            onClick={() =>
              commitDraft((prev) => {
                const next = { ...(prev.inlineElements || {}) };
                Object.keys(next).forEach((k) => {
                  if (next[k]?.hidden) {
                    const copy = { ...next[k] };
                    delete copy.hidden;
                    next[k] = copy;
                  }
                });
                return { ...prev, inlineElements: next };
              })
            }
            className="ep-btn !py-1 !px-2 text-[11px] inline-flex items-center gap-1"
          >
            <Trash2 size={11} />
            <span>ყველას გამოჩენა</span>
          </button>
        </div>
      )}
    </div>
  );
};
