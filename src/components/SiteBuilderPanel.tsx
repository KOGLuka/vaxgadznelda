import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Columns2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Film,
  Globe,
  Layout,
  Link2,
  Megaphone,
  Monitor,
  Palette,
  PanelLeft,
  Pencil,
  Pin,
  Plus,
  Radio,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { HudIcon } from './HudIcon';
import { ACCENT_PRESETS } from '../data/constants';
import type {
  MainView,
  MaterialChartPoint,
  MaterialChartType,
  SiteChecklistItem,
  SiteConfig,
  SiteCustomButton,
  SiteCustomButtonPlacement,
  SiteDashboardWidget,
  SiteLinkItem,
  SiteWidgetKind,
} from '../types';
import { DEFAULT_SITE_CONFIG, DEFAULT_SITE_ORDER } from '../utils/platform';
import { MaterialChartSvg } from './MaterialChartSvg';

interface SiteBuilderPanelProps {
  siteConfig: SiteConfig;
  isPublishing?: boolean;
  onPublishSiteConfig: (nextConfig: SiteConfig) => Promise<{ ok: boolean; error?: string }>;
  onPreviewLive?: (draftConfig: SiteConfig) => void;
}

const VIEW_CATALOG: { id: MainView; defaultLabel: string; group: string }[] = [
  { id: 'dashboard', defaultLabel: 'მთავარი დაფა', group: 'სწავლა' },
  { id: 'quiz', defaultLabel: 'ტესტები და გამოცდები', group: 'სწავლა' },
  { id: 'flashcards', defaultLabel: 'ფლეშ-ბარათები', group: 'სწავლა' },
  { id: 'materials', defaultLabel: 'დამატებითი მასალა', group: 'სწავლა' },
  { id: 'library', defaultLabel: 'ბიბლიოთეკა', group: 'სწავლა' },
  { id: 'stats', defaultLabel: 'შედეგები და სტატისტიკა', group: 'შედეგები' },
  { id: 'achievements', defaultLabel: 'მიღწევები', group: 'შედეგები' },
  { id: 'duel', defaultLabel: 'ქვიზ-დუელი', group: 'საზოგადოება' },
  { id: 'universities', defaultLabel: 'უნივერსიტეტები', group: 'საზოგადოება' },
  { id: 'lecturers', defaultLabel: 'ლექტორები', group: 'საზოგადოება' },
  { id: 'schedule', defaultLabel: 'სასწავლო განრიგი', group: 'საზოგადოება' },
  { id: 'comments', defaultLabel: 'კომენტარები', group: 'საზოგადოება' },
  { id: 'calculator', defaultLabel: 'GPA და ქულები', group: 'ინსტრუმენტები' },
  { id: 'tools', defaultLabel: 'ფაილების ხელსაწყოები', group: 'ინსტრუმენტები' },
  { id: 'personal_builder', defaultLabel: 'პირადი ატვირთვა', group: 'ინსტრუმენტები' },
  { id: 'builder', defaultLabel: 'ბაზის მართვა (ადმინი)', group: 'ინსტრუმენტები' },
  { id: 'info', defaultLabel: 'პლატფორმის შესახებ', group: 'ინსტრუმენტები' },
];

const CHART_TYPE_LABELS: Record<MaterialChartType, string> = {
  bar: 'სვეტოვანი გრაფიკი',
  line: 'ხაზოვანი გრაფიკი',
  area: 'ფართობითი გრაფიკი',
  pie: 'წრიული დიაგრამა (Pie)',
  donut: 'რგოლური დიაგრამა (Donut)',
};

const TEXT_OVERRIDE_SLOTS: { key: string; label: string; placeholder: string }[] = [
  {
    key: 'hero_kicker',
    label: 'მისასალმებელი გვერდის ზედა ტეგი',
    placeholder: '01 · აკადემიური და საგამოცდო პორტალი',
  },
  {
    key: 'quiz_start_cta',
    label: 'გამოცდის სიმულატორის ღილაკი',
    placeholder: 'გამოცდის რეჟიმი',
  },
  {
    key: 'welcome_cta_primary',
    label: 'მისასალმებელი გვერდის მთავარი ღილაკი',
    placeholder: 'დაწყება',
  },
];

const QUICK_ICONS = ['sparkles', 'megaphone', 'target', 'rocket', 'book', 'chart', 'file', 'headphones', 'history', 'link'];

interface StudioPreset {
  id: string;
  name: string;
  desc: string;
  accent: string;
  radius: number;
  patch: Partial<SiteConfig>;
}

const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'navy_academic',
    name: 'აკადემიური ლურჯი',
    desc: 'ოფიციალური სასწავლო სტილი მკაფიო კონტრასტით და ზომიერი კუთხეებით',
    accent: '#38bdf8',
    radius: 14,
    patch: {
      customAccentColor: '#38bdf8',
      cardRadiusPx: 14,
      welcomeHeadline: 'Welcome to another day.',
      welcomeBannerTitle: '2026 წლის საგამოცდო მზადების პორტალი',
      welcomeBannerBody: 'ყოველდღიური ტესტები, აუდიო მოსასმენები და AI ტუტორი ერთ სივრცეში.',
    },
  },
  {
    id: 'emerald_focus',
    name: 'ზურმუხტის ფოკუსი',
    desc: 'მშვიდი მწვანე აქცენტი ხანგრძლივი მეცადინეობისა და კონსპექტებისთვის',
    accent: '#34d399',
    radius: 16,
    patch: {
      customAccentColor: '#34d399',
      cardRadiusPx: 16,
      welcomeBannerTitle: 'მშვიდი და პროდუქტიული სამუშაო გარემო',
      welcomeBannerBody: 'გამოიყენე ფლეშბარათები და სმარტ გამეორება ქულების გასაუმჯობესებლად.',
    },
  },
  {
    id: 'amber_prestige',
    name: 'საგამოცდო ოქრო',
    desc: 'ოფიციალური ოქროსფერი აქცენტი და გამოკვეთილი პრემიუმ ბარათები',
    accent: '#f59e0b',
    radius: 12,
    patch: {
      customAccentColor: '#f59e0b',
      cardRadiusPx: 12,
      welcomeBannerTitle: 'ერთიანი ეროვნული და ბსსა გამოცდები',
      welcomeBannerBody: 'გაიარე რეალისტური გამოცდის სიმულაცია და შეამოწმე პროგრესი.',
    },
  },
  {
    id: 'violet_modern',
    name: 'თანამედროვე სტუდიო',
    desc: 'მომრგვალებული ბარათები და იისფერი ტექნოლოგიური აქცენტი',
    accent: '#a855f7',
    radius: 22,
    patch: {
      customAccentColor: '#a855f7',
      cardRadiusPx: 22,
      welcomeBannerTitle: 'ინტერაქტიული სწავლების ახალი სტანდარტი',
      welcomeBannerBody: 'ფოტო-კონსპექტები, PDF სტუდია და 1v1 ქვიზ-დუელი მეგობრებთან.',
    },
  },
];

type BuilderSectionTab = 'branding' | 'navigation' | 'widgets' | 'presets';
type StudioViewport = 'desktop' | 'tablet' | 'mobile';
type CanvasScreen = 'dashboard' | 'welcome';

function isSafeUrl(raw: string): boolean {
  const u = raw.trim();
  return (
    (u.startsWith('/') && !u.startsWith('//')) ||
    u.startsWith('https://') ||
    u.startsWith('http://')
  );
}

function cloneSiteConfig(cfg: SiteConfig): SiteConfig {
  return {
    ...DEFAULT_SITE_CONFIG,
    ...cfg,
    hiddenViews: [...(cfg.hiddenViews || [])],
    navLabels: { ...(cfg.navLabels || {}) },
    navOrder: cfg.navOrder?.length ? [...cfg.navOrder] : [...DEFAULT_SITE_ORDER],
    customButtons: [...(cfg.customButtons || [])],
    dashboardWidgets: [...(cfg.dashboardWidgets || [])],
    textOverrides: { ...(cfg.textOverrides || {}) },
  };
}

export const SiteBuilderPanel: React.FC<SiteBuilderPanelProps> = ({
  siteConfig,
  isPublishing = false,
  onPublishSiteConfig,
  onPreviewLive,
}) => {
  const [cmsTab, setCmsTab] = useState<BuilderSectionTab>('branding');
  const [splitStudio, setSplitStudio] = useState(true);
  const [liveSync, setLiveSync] = useState(true);
  const [viewport, setViewport] = useState<StudioViewport>('desktop');
  const [canvasScreen, setCanvasScreen] = useState<CanvasScreen>('dashboard');
  const [selectedSpot, setSelectedSpot] = useState<string | null>(null);

  const [draft, setDraft] = useState<SiteConfig>(() => cloneSiteConfig(siteConfig));
  const lastEmittedStampRef = useRef<string | undefined>(siteConfig.updatedAt);
  const undoStackRef = useRef<SiteConfig[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  const [publishNotice, setPublishNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [openBrandCards, setOpenBrandCards] = useState<{ brand: boolean; visual: boolean; texts: boolean }>({
    brand: false,
    visual: false,
    texts: false,
  });
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [jsonInputText, setJsonInputText] = useState('');
  const [jsonStatus, setJsonStatus] = useState('');

  // Button builder state (Add or Edit)
  const [editingBtnId, setEditingBtnId] = useState<string | null>(null);
  const [btnLabel, setBtnLabel] = useState('');
  const [btnIcon, setBtnIcon] = useState('sparkles');
  const [btnColor, setBtnColor] = useState('#38bdf8');
  const [btnPlacement, setBtnPlacement] = useState<SiteCustomButtonPlacement>('dashboard');
  const [btnActionType, setBtnActionType] = useState<'view' | 'page' | 'url'>('view');
  const [btnTargetView, setBtnTargetView] = useState<MainView>('quiz');
  const [btnTargetPageId, setBtnTargetPageId] = useState('');
  const [btnTargetUrl, setBtnTargetUrl] = useState('');
  const [btnError, setBtnError] = useState('');

  // Widget / Feature Builder state (Add or Edit)
  const [editingWidgetId, setEditingWidgetId] = useState<string | null>(null);
  const [widgetKind, setWidgetKind] = useState<SiteWidgetKind>('chart');
  const [widgetTitle, setWidgetTitle] = useState('');
  const [widgetSubtitle, setWidgetSubtitle] = useState('');
  const [widgetBody, setWidgetBody] = useState('');
  const [widgetColor, setWidgetColor] = useState('#38bdf8');
  const [widgetTargetDate, setWidgetTargetDate] = useState('2026-07-01T09:00');
  const [widgetChecklist, setWidgetChecklist] = useState<SiteChecklistItem[]>([
    { id: 'c1', text: 'ქართული ენის ტესტის ვარჯიში', done: false },
    { id: 'c2', text: 'ინგლისური მოსასმენი დავალება', done: false },
  ]);
  const [widgetLinks, setWidgetLinks] = useState<SiteLinkItem[]>([
    { id: 'l1', label: 'NAEC ოფიციალური პორტალი', url: 'https://naec.ge', icon: 'history' },
  ]);
  const [widgetEmbedUrl, setWidgetEmbedUrl] = useState('');
  const [widgetErr, setWidgetErr] = useState('');

  const [chartType, setChartType] = useState<MaterialChartType>('bar');
  const [chartUnit, setChartUnit] = useState('%');
  const [chartPoints, setChartPoints] = useState<MaterialChartPoint[]>([
    { label: 'ქართული', value: 78, color: '#38bdf8' },
    { label: 'ინგლისური', value: 84, color: '#a855f7' },
    { label: 'მათემატიკა', value: 71, color: '#34d399' },
  ]);

  useEffect(() => {
    if (siteConfig.updatedAt && siteConfig.updatedAt === lastEmittedStampRef.current) {
      return;
    }
    setDraft(cloneSiteConfig(siteConfig));
  }, [siteConfig]);

  const updateDraft = (updater: (prev: SiteConfig) => SiteConfig) => {
    setDraft((prev) => {
      undoStackRef.current = [...undoStackRef.current.slice(-24), cloneSiteConfig(prev)];
      setCanUndo(true);
      const stamp = new Date().toISOString();
      const next = { ...updater(prev), updatedAt: stamp };
      if (liveSync && onPreviewLive) {
        lastEmittedStampRef.current = stamp;
        queueMicrotask(() => onPreviewLive(next));
      }
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStackRef.current.length === 0) return;
    const prevSnapshot = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    setCanUndo(undoStackRef.current.length > 0);
    const stamp = new Date().toISOString();
    const restored = { ...cloneSiteConfig(prevSnapshot), updatedAt: stamp };
    setDraft(restored);
    if (liveSync && onPreviewLive) {
      lastEmittedStampRef.current = stamp;
      queueMicrotask(() => onPreviewLive(restored));
    }
  };

  const handleOpenJsonModal = () => {
    setJsonInputText(JSON.stringify(draft, null, 2));
    setJsonStatus('');
    setShowJsonModal(true);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `site-config-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setJsonStatus('JSON ფაილი ჩამოიტვირთა.');
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(draft, null, 2));
      setJsonStatus('კონფიგურაცია დაკოპირდა.');
    } catch {
      setJsonStatus('შეცდომა: კოპირება ვერ მოხერხდა — მონიშნე ტექსტი ხელით.');
    }
  };

  const handleApplyJsonImport = () => {
    try {
      const parsed = JSON.parse(jsonInputText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setJsonStatus('შეცდომა: არასწორი JSON ფორმატი.');
        return;
      }
      const nextCfg = cloneSiteConfig(parsed as SiteConfig);
      updateDraft(() => nextCfg);
      setPublishNotice({
        ok: true,
        text: 'JSON კონფიგურაცია ჩაიტვირთა პრევიუში — შესანახად დააჭირე „გამოქვეყნებას“.',
      });
      setShowJsonModal(false);
    } catch {
      setJsonStatus('შეცდომა: JSON სინტაქსი არასწორია.');
    }
  };

  const orderedNavIds: MainView[] = Array.from(
    new Set<MainView>([...(draft.navOrder || DEFAULT_SITE_ORDER), ...VIEW_CATALOG.map((v) => v.id)])
  ).filter((id) => VIEW_CATALOG.some((v) => v.id === id));

  const moveNavItem = (viewId: MainView, dir: -1 | 1) => {
    const idx = orderedNavIds.indexOf(viewId);
    if (idx < 0) return;
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= orderedNavIds.length) return;
    const next = [...orderedNavIds];
    const tmp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = tmp;
    updateDraft((prev) => ({ ...prev, navOrder: next }));
  };

  const toggleViewHidden = (viewId: MainView) => {
    if (viewId === 'dashboard') return;
    updateDraft((prev) => {
      const hidden = new Set<MainView>(prev.hiddenViews || []);
      if (hidden.has(viewId)) hidden.delete(viewId);
      else hidden.add(viewId);
      return { ...prev, hiddenViews: Array.from(hidden) };
    });
  };

  const resetBtnForm = () => {
    setEditingBtnId(null);
    setBtnLabel('');
    setBtnIcon('sparkles');
    setBtnColor('#38bdf8');
    setBtnPlacement('dashboard');
    setBtnActionType('view');
    setBtnTargetView('quiz');
    setBtnTargetUrl('');
    setBtnError('');
  };

  const handleSaveButton = () => {
    setBtnError('');
    const label = btnLabel.trim();
    if (!label) {
      setBtnError('შეიყვანე ღილაკის ტექსტი.');
      return;
    }
    if (btnActionType === 'url' && !isSafeUrl(btnTargetUrl)) {
      setBtnError('ბმული უნდა იწყებოდეს https://, http:// ან /-ით.');
      return;
    }
    const item: SiteCustomButton = {
      id: editingBtnId || 'cbtn_' + Date.now().toString(36),
      label,
      icon: btnIcon || 'sparkles',
      color: btnColor,
      placement: btnPlacement,
      actionType: btnActionType,
      targetView: btnActionType === 'view' ? btnTargetView : undefined,
      targetPageId: btnActionType === 'page' ? btnTargetPageId : undefined,
      targetUrl: btnActionType === 'url' ? btnTargetUrl.trim() : undefined,
    };
    updateDraft((prev) => ({
      ...prev,
      customButtons: editingBtnId
        ? (prev.customButtons || []).map((b) => (b.id === editingBtnId ? item : b))
        : [...(prev.customButtons || []), item],
    }));
    resetBtnForm();
  };

  const startEditButton = (btn: SiteCustomButton) => {
    setCmsTab('navigation');
    setEditingBtnId(btn.id);
    setBtnLabel(btn.label);
    setBtnIcon(btn.icon || 'sparkles');
    setBtnColor(btn.color || '#38bdf8');
    setBtnPlacement(btn.placement || 'dashboard');
    setBtnActionType(btn.actionType || 'view');
    setBtnTargetView(btn.targetView || 'quiz');
    setBtnTargetPageId(btn.targetPageId || '');
    setBtnTargetUrl(btn.targetUrl || '');
    setBtnError('');
  };

  const resetWidgetForm = () => {
    setEditingWidgetId(null);
    setWidgetTitle('');
    setWidgetSubtitle('');
    setWidgetBody('');
    setWidgetErr('');
    setWidgetEmbedUrl('');
  };

  const handleSaveWidget = () => {
    setWidgetErr('');
    const title = widgetTitle.trim();
    if (!title) {
      setWidgetErr('შეიყვანე ბლოკის სათაური.');
      return;
    }

    let nextWidget: SiteDashboardWidget | null = null;

    if (widgetKind === 'note') {
      nextWidget = {
        id: editingWidgetId || 'dw_' + Date.now().toString(36),
        kind: 'note',
        title,
        subtitle: widgetSubtitle.trim() || undefined,
        body: widgetBody.trim() || undefined,
        accentColor: widgetColor,
      };
    } else if (widgetKind === 'countdown') {
      if (!widgetTargetDate.trim()) {
        setWidgetErr('აირჩიე სამიზნე თარიღი და დრო.');
        return;
      }
      nextWidget = {
        id: editingWidgetId || 'dw_' + Date.now().toString(36),
        kind: 'countdown',
        title,
        subtitle: widgetSubtitle.trim() || undefined,
        body: widgetBody.trim() || undefined,
        targetDate: widgetTargetDate.trim(),
        accentColor: widgetColor,
      };
    } else if (widgetKind === 'checklist') {
      const cleanItems = widgetChecklist
        .map((c, idx) => ({
          id: c.id || `chk_${idx}_${Date.now().toString(36)}`,
          text: c.text.trim(),
          done: Boolean(c.done),
        }))
        .filter((c) => c.text);
      if (!cleanItems.length) {
        setWidgetErr('დაამატე მინიმუმ ერთი პუნქტი ჩეკლისტში.');
        return;
      }
      nextWidget = {
        id: editingWidgetId || 'dw_' + Date.now().toString(36),
        kind: 'checklist',
        title,
        subtitle: widgetSubtitle.trim() || undefined,
        checklistItems: cleanItems,
        accentColor: widgetColor,
      };
    } else if (widgetKind === 'links') {
      const cleanLinks = widgetLinks
        .map((l, idx) => ({
          id: l.id || `lnk_${idx}_${Date.now().toString(36)}`,
          label: l.label.trim(),
          url: l.url.trim(),
          icon: (l.icon || 'link').trim(),
        }))
        .filter((l) => l.label && isSafeUrl(l.url));
      if (!cleanLinks.length) {
        setWidgetErr('დაამატე მინიმუმ ერთი სწორი ბმული (https://, http:// ან /).');
        return;
      }
      nextWidget = {
        id: editingWidgetId || 'dw_' + Date.now().toString(36),
        kind: 'links',
        title,
        subtitle: widgetSubtitle.trim() || undefined,
        linkItems: cleanLinks,
        accentColor: widgetColor,
      };
    } else if (widgetKind === 'embed') {
      if (!isSafeUrl(widgetEmbedUrl)) {
        setWidgetErr('ჩაშენების ბმული უნდა იწყებოდეს https://, http:// ან /-ით.');
        return;
      }
      nextWidget = {
        id: editingWidgetId || 'dw_' + Date.now().toString(36),
        kind: 'embed',
        title,
        subtitle: widgetSubtitle.trim() || undefined,
        embedUrl: widgetEmbedUrl.trim(),
        accentColor: widgetColor,
      };
    } else {
      const validPoints = chartPoints
        .map((p, idx) => ({
          label: p.label.trim() || `პუნქტი ${idx + 1}`,
          value: Number(p.value) || 0,
          color: p.color,
        }))
        .filter((p) => p.label);
      if (!validPoints.length) {
        setWidgetErr('დაამატე მინიმუმ 1 მონაცემი გრაფიკში.');
        return;
      }
      nextWidget = {
        id: editingWidgetId || 'dw_' + Date.now().toString(36),
        kind: 'chart',
        title,
        subtitle: widgetSubtitle.trim() || undefined,
        accentColor: widgetColor,
        chart: {
          id: 'ch_' + Date.now().toString(36),
          title,
          type: chartType,
          unit: chartUnit.trim() || undefined,
          data: validPoints,
        },
      };
    }

    if (!nextWidget) return;
    updateDraft((prev) => ({
      ...prev,
      dashboardWidgets: editingWidgetId
        ? (prev.dashboardWidgets || []).map((w) => (w.id === editingWidgetId ? nextWidget! : w))
        : [...(prev.dashboardWidgets || []), nextWidget!],
    }));
    resetWidgetForm();
  };

  const startEditWidget = (w: SiteDashboardWidget) => {
    setCmsTab('widgets');
    setSelectedSpot(`widget:${w.id}`);
    setEditingWidgetId(w.id);
    setWidgetKind(w.kind || 'note');
    setWidgetTitle(w.title || '');
    setWidgetSubtitle(w.subtitle || '');
    setWidgetBody(w.body || '');
    setWidgetColor(w.accentColor || '#38bdf8');
    setWidgetTargetDate(w.targetDate || '2026-07-01T09:00');
    setWidgetChecklist(
      w.checklistItems?.length
        ? w.checklistItems
        : [{ id: 'c1', text: 'დავალება 1', done: false }]
    );
    setWidgetLinks(
      w.linkItems?.length
        ? w.linkItems
        : [{ id: 'l1', label: 'რესურსი', url: 'https://naec.ge', icon: 'link' }]
    );
    setWidgetEmbedUrl(w.embedUrl || '');
    if (w.chart) {
      setChartType(w.chart.type);
      setChartUnit(w.chart.unit || '');
      setChartPoints(w.chart.data?.length ? w.chart.data : []);
    }
    setWidgetErr('');
  };

  const moveWidget = (widgetId: string, dir: -1 | 1) => {
    updateDraft((prev) => {
      const list = [...(prev.dashboardWidgets || [])];
      const idx = list.findIndex((x) => x.id === widgetId);
      const swapIdx = idx + dir;
      if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return prev;
      const tmp = list[idx];
      list[idx] = list[swapIdx];
      list[swapIdx] = tmp;
      return { ...prev, dashboardWidgets: list };
    });
  };

  const duplicateWidget = (w: SiteDashboardWidget) => {
    const clone: SiteDashboardWidget = {
      ...w,
      id: 'dw_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
      title: `${w.title} (ასლი)`,
    };
    updateDraft((prev) => ({
      ...prev,
      dashboardWidgets: [...(prev.dashboardWidgets || []), clone],
    }));
  };

  const handlePublish = async () => {
    setPublishNotice(null);
    const stamped = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    lastEmittedStampRef.current = stamped.updatedAt;
    const res = await onPublishSiteConfig(stamped);
    setPublishNotice({
      ok: res.ok,
      text: res.ok
        ? 'ცვლილებები გამოქვეყნდა ლაივში ყველა მომხმარებლისთვის!'
        : res.error || 'გამოქვეყნება ვერ მოხერხდა.',
    });
  };

  const handleReset = () => {
    const base: SiteConfig = {
      ...DEFAULT_SITE_CONFIG,
      navOrder: [...DEFAULT_SITE_ORDER],
      hiddenViews: [],
      navLabels: {},
      customButtons: [],
      dashboardWidgets: [],
      textOverrides: {},
    };
    updateDraft(() => base);
    setPublishNotice({
      ok: true,
      text: 'სამუშაო ვერსია დაბრუნდა ნაგულისხმევზე — შესანახად დააჭირე „ლაივში გამოქვეყნებას“.',
    });
  };

  const applyPreset = (preset: StudioPreset) => {
    updateDraft((prev) => ({
      ...prev,
      ...preset.patch,
    }));
    setPublishNotice({
      ok: true,
      text: `შაბლონი „${preset.name}“ გავრცელდა ლაივ პრევიუში — შესანახად გამოაქვეყნე.`,
    });
  };

  const previewAccent = draft.customAccentColor || '#38bdf8';
  const previewRadius = draft.cardRadiusPx ?? 14;
  const visiblePreviewTabs = orderedNavIds
    .filter((id) => !(draft.hiddenViews || []).includes(id))
    .slice(0, 5);
  const headerBtns = (draft.customButtons || []).filter((b) => b.placement === 'header');
  const dashBtns = (draft.customButtons || []).filter((b) => b.placement === 'dashboard');

  return (
    <div className="space-y-4">
      {/* Base44-style Top Studio Action Bar */}
      <div
        className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5"
        style={{ background: 'var(--subj-soft)', border: '1px solid var(--subj-accent)' }}
      >
        <div className="min-w-0">
          <div className="text-sm font-extrabold flex items-center gap-2">
            <Layout size={16} style={{ color: 'var(--subj-text)' }} />
            <span>No-Code Visual Live Studio</span>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
              style={{
                background: 'var(--card)',
                color: liveSync ? 'var(--ok)' : 'var(--muted)',
                border: '1px solid var(--border)',
              }}
            >
              <Radio size={10} />
              <span>{liveSync ? 'ლაივ სინქი' : 'ხელით'}</span>
            </span>
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
            დააწკაპუნე პრევიუს ნებისმიერ ელემენტზე მისი სწრაფი რედაქტირებისთვის · ცვლილებები ეგრევე აისახება საიტზე
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSplitStudio((v) => !v)}
            className={`ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1 whitespace-nowrap ${
              splitStudio ? 'primary' : ''
            }`}
            title="Split Screen / კომპაქტური რეჟიმი"
          >
            {splitStudio ? <Columns2 size={13} /> : <PanelLeft size={13} />}
            <span>{splitStudio ? 'Split სტუდია' : 'კომპაქტური'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !liveSync;
              setLiveSync(next);
              if (next && onPreviewLive) {
                const stamp = new Date().toISOString();
                lastEmittedStampRef.current = stamp;
                onPreviewLive({ ...draft, updatedAt: stamp });
              }
            }}
            className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Eye size={13} />
            <span>{liveSync ? 'ლაივ-სინქი: ON' : 'ლაივ-სინქი: OFF'}</span>
          </button>

          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-40"
            title="ბოლო ცვლილების გაუქმება (Undo)"
          >
            <Undo2 size={13} />
            <span>უკან</span>
          </button>

          <button
            type="button"
            onClick={handleOpenJsonModal}
            className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1 whitespace-nowrap"
            title="კონფიგურაციის JSON Export / Import"
          >
            <Code2 size={13} />
            <span>JSON</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw size={13} />
            <span>ნაგულისხმევი</span>
          </button>

          <button
            type="button"
            disabled={isPublishing}
            onClick={() => {
              void handlePublish();
            }}
            className="ep-btn primary !py-1.5 !px-3.5 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Globe size={14} />
            <span>{isPublishing ? 'ქვეყნდება...' : 'გამოქვეყნება'}</span>
          </button>
        </div>
      </div>

      {showJsonModal && (
        <div
          className="rounded-xl p-3.5 space-y-2.5"
          style={{ background: 'var(--card-2)', border: '1px solid var(--subj-accent)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold flex items-center gap-1.5">
              <Code2 size={14} style={{ color: 'var(--subj-text)' }} />
              <span>საიტის კონფიგურაციის JSON Export / Import</span>
            </div>
            <button
              type="button"
              onClick={() => setShowJsonModal(false)}
              className="ep-btn !p-1"
              title="დახურვა"
            >
              <X size={13} />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyJson()}
              className="ep-btn !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1"
            >
              <Copy size={12} />
              <span>კოპირება</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="ep-btn !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1"
            >
              <Download size={12} />
              <span>JSON ფაილად</span>
            </button>
            <label className="ep-btn !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1 cursor-pointer">
              <Upload size={12} />
              <span>ფაილის ატვირთვა</span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    setJsonInputText(String(reader.result || ''));
                    setJsonStatus('ფაილი ჩაიტვირთა — დააჭირე „ჩატვირთვა პრევიუში“.');
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <textarea
            value={jsonInputText}
            onChange={(e) => setJsonInputText(e.target.value)}
            rows={7}
            spellCheck={false}
            className="ep-input w-full font-mono text-[11px] leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
              {jsonStatus || 'შეგიძლია დაარედაქტირო ან ჩასვა შენახული JSON კონფიგურაცია.'}
            </span>
            <button
              type="button"
              onClick={handleApplyJsonImport}
              className="ep-btn primary !py-1.5 !px-3 text-xs font-bold"
            >
              ჩატვირთვა პრევიუში
            </button>
          </div>
        </div>
      )}

      {publishNotice && (
        <div
          className="rounded-xl px-3.5 py-2 text-xs font-bold"
          style={{
            background: 'var(--card-2)',
            border: `1px solid ${publishNotice.ok ? 'var(--ok)' : 'var(--bad)'}`,
            color: publishNotice.ok ? 'var(--ok)' : 'var(--bad)',
          }}
        >
          {publishNotice.text}
        </div>
      )}

      {/* Main Split Grid: Left Inspector + Right Interactive Live Canvas */}
      <div className={splitStudio ? 'grid grid-cols-1 xl:grid-cols-12 gap-4 items-start' : 'space-y-4'}>
        {/* LEFT INSPECTOR */}
        <div className={splitStudio ? 'xl:col-span-6 space-y-3' : 'space-y-4'}>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCmsTab('branding')}
              className={`ep-btn !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                cmsTab === 'branding' ? 'primary' : ''
              }`}
            >
              <Palette size={13} />
              <span>სტილი და ტექსტი</span>
            </button>
            <button
              type="button"
              onClick={() => setCmsTab('navigation')}
              className={`ep-btn !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                cmsTab === 'navigation' ? 'primary' : ''
              }`}
            >
              <Layout size={13} />
              <span>მენიუ და ღილაკები ({(draft.customButtons || []).length})</span>
            </button>
            <button
              type="button"
              onClick={() => setCmsTab('widgets')}
              className={`ep-btn !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                cmsTab === 'widgets' ? 'primary' : ''
              }`}
            >
              <Sparkles size={13} />
              <span>ბლოკები ({(draft.dashboardWidgets || []).length})</span>
            </button>
            <button
              type="button"
              onClick={() => setCmsTab('presets')}
              className={`ep-btn !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                cmsTab === 'presets' ? 'primary' : ''
              }`}
            >
              <Wand2 size={13} />
              <span>შაბლონები</span>
            </button>
          </div>

          {/* TAB 1: BRANDING, LANDING COPY, DESIGN TOKENS & TEXT OVERRIDES */}
          {cmsTab === 'branding' && (
            <div className="space-y-2.5">
              <div
                className="rounded-xl overflow-hidden"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setOpenBrandCards((s) => ({ ...s, brand: !s.brand }))}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    1. ბრენდინგი, მისასალმებელი გვერდი და ფუტერი
                  </span>
                  {openBrandCards.brand ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {openBrandCards.brand && (
                  <div className="px-3.5 pb-3.5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        საიტის მთავარი სახელი (Header)
                      </label>
                      <input
                        type="text"
                        value={draft.brandTitle || ''}
                        onChange={(e) => updateDraft((p) => ({ ...p, brandTitle: e.target.value }))}
                        placeholder="ერთიანი საგამოცდო პლატფორმა"
                        className="ep-input w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        ქვესათაური
                      </label>
                      <input
                        type="text"
                        value={draft.brandSubtitle || ''}
                        onChange={(e) => updateDraft((p) => ({ ...p, brandSubtitle: e.target.value }))}
                        placeholder="ბსსა, აბიტურიენტები და პირადი სივრცე"
                        className="ep-input w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        მისასალმებელი სათაური (Welcome H1)
                      </label>
                      <input
                        type="text"
                        value={draft.welcomeHeadline || ''}
                        onChange={(e) => updateDraft((p) => ({ ...p, welcomeHeadline: e.target.value }))}
                        placeholder="Welcome to another day."
                        className="ep-input w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        მისასალმებელი გვერდის აღწერა
                      </label>
                      <input
                        type="text"
                        value={draft.welcomeSubheadline || ''}
                        onChange={(e) => updateDraft((p) => ({ ...p, welcomeSubheadline: e.target.value }))}
                        placeholder="აკადემიური მომზადების ერთიანი სისტემა..."
                        className="ep-input w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        მთავარი დაფის ბანერის სათაური
                      </label>
                      <input
                        type="text"
                        value={draft.welcomeBannerTitle || ''}
                        onChange={(e) => updateDraft((p) => ({ ...p, welcomeBannerTitle: e.target.value }))}
                        placeholder="მაგ: 2026 წლის გამოცდებისთვის მზადება დაიწყო!"
                        className="ep-input w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        ბანერის ტექსტი
                      </label>
                      <input
                        type="text"
                        value={draft.welcomeBannerBody || ''}
                        onChange={(e) => updateDraft((p) => ({ ...p, welcomeBannerBody: e.target.value }))}
                        placeholder="მოკლე შეტყობინება მთავარ დაფაზე..."
                        className="ep-input w-full text-xs"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        ფუტერის ტექსტი (Footer Description)
                      </label>
                      <input
                        type="text"
                        value={draft.footerText || ''}
                        onChange={(e) => updateDraft((p) => ({ ...p, footerText: e.target.value }))}
                        placeholder="დატოვე ცარიელი სტანდარტული ტექსტისთვის..."
                        className="ep-input w-full text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div
                className="rounded-xl overflow-hidden"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setOpenBrandCards((s) => ({ ...s, visual: !s.visual }))}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    2. გლობალური ვიზუალი (ფერი და ბარათების რადიუსი)
                  </span>
                  {openBrandCards.visual ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {openBrandCards.visual && (
                  <div className="px-3.5 pb-3.5 grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        გლობალური აქცენტის ფერი
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {ACCENT_PRESETS.slice(0, 7).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateDraft((p) => ({ ...p, customAccentColor: hex }))}
                            className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                              (draft.customAccentColor || '').toLowerCase() === hex.toLowerCase()
                                ? 'border-white scale-110'
                                : 'border-transparent'
                            }`}
                            style={{ background: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={draft.customAccentColor || '#38bdf8'}
                          onChange={(e) => updateDraft((p) => ({ ...p, customAccentColor: e.target.value }))}
                          className="ep-color"
                        />
                        {draft.customAccentColor && (
                          <button
                            type="button"
                            onClick={() => updateDraft((p) => ({ ...p, customAccentColor: '' }))}
                            className="ep-btn !py-1 !px-2 text-[11px]"
                          >
                            საგნის ფერი
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span style={{ color: 'var(--muted)' }}>ბარათების კუთხეების რადიუსი</span>
                        <span className="tabular-nums">{draft.cardRadiusPx ?? 14}px</span>
                      </div>
                      <input
                        type="range"
                        min={6}
                        max={28}
                        value={draft.cardRadiusPx ?? 14}
                        onChange={(e) => updateDraft((p) => ({ ...p, cardRadiusPx: Number(e.target.value) }))}
                        className="w-full accent-[var(--subj-accent)]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div
                className="rounded-xl overflow-hidden"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setOpenBrandCards((s) => ({ ...s, texts: !s.texts }))}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    3. ინტერფეისის ტექსტების შეცვლა (Text Overrides)
                  </span>
                  {openBrandCards.texts ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {openBrandCards.texts && (
                  <div className="px-3.5 pb-3.5 grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {TEXT_OVERRIDE_SLOTS.map((slot) => (
                      <div key={slot.key}>
                        <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                          {slot.label}
                        </label>
                        <input
                          type="text"
                          value={draft.textOverrides?.[slot.key] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateDraft((p) => {
                              const next = { ...(p.textOverrides || {}) };
                              if (val.trim()) next[slot.key] = val;
                              else delete next[slot.key];
                              return { ...p, textOverrides: next };
                            });
                          }}
                          placeholder={slot.placeholder}
                          className="ep-input w-full text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: NAVIGATION & CUSTOM BUTTONS */}
          {cmsTab === 'navigation' && (
            <div className="space-y-3">
              <div
                className="rounded-xl p-3.5 space-y-2.5"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                  1. მენიუს განყოფილებები (სახელი, რიგითობა, ჩვენება/დამალვა)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto nice-scroll pr-1">
                  {orderedNavIds.map((id, idx) => {
                    const meta = VIEW_CATALOG.find((v) => v.id === id)!;
                    const isHidden = (draft.hiddenViews || []).includes(id);
                    return (
                      <div
                        key={id}
                        className="rounded-lg p-2 flex items-center gap-1.5"
                        style={{
                          background: 'var(--card)',
                          border: `1px solid ${isHidden ? 'var(--border)' : 'var(--subj-accent)'}`,
                          opacity: isHidden ? 0.65 : 1,
                        }}
                      >
                        <span className="text-[10px] font-mono w-4 text-center tabular-nums" style={{ color: 'var(--muted)' }}>
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={draft.navLabels?.[id] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateDraft((p) => {
                              const nextLabels = { ...(p.navLabels || {}) };
                              if (val.trim()) nextLabels[id] = val;
                              else delete nextLabels[id];
                              return { ...p, navLabels: nextLabels };
                            });
                          }}
                          placeholder={meta.defaultLabel}
                          className="ep-input flex-1 min-w-0 !py-1 !px-2 text-xs"
                        />
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveNavItem(id, -1)}
                            className="ep-btn !p-1 min-h-[28px] disabled:opacity-35"
                            title="ზემოთ აწევა"
                          >
                            <ArrowUp size={11} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === orderedNavIds.length - 1}
                            onClick={() => moveNavItem(id, 1)}
                            className="ep-btn !p-1 min-h-[28px] disabled:opacity-35"
                            title="ქვემოთ ჩაწევა"
                          >
                            <ArrowDown size={11} />
                          </button>
                          <button
                            type="button"
                            disabled={id === 'dashboard'}
                            onClick={() => toggleViewHidden(id)}
                            className="ep-btn !p-1 min-h-[28px] disabled:opacity-35"
                            title={isHidden ? 'ჩვენება' : 'დამალვა'}
                            style={{ color: isHidden ? 'var(--bad)' : 'var(--ok)' }}
                          >
                            {isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div
                className="rounded-xl p-3.5 space-y-2.5"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wide flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                    <Sparkles size={13} style={{ color: 'var(--subj-text)' }} />
                    <span>
                      {editingBtnId
                        ? 'ღილაკის რედაქტირება'
                        : '2. ახალი ინტერაქტიული ღილაკების დამატება'}
                    </span>
                  </div>
                  {editingBtnId && (
                    <button type="button" onClick={resetBtnForm} className="ep-btn !py-1 !px-2 text-xs">
                      <X size={12} /> გაუქმება
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={btnLabel}
                    onChange={(e) => setBtnLabel(e.target.value)}
                    placeholder="ღილაკის ტექსტი (მაგ: საგამოცდო წესები)"
                    className="ep-input text-xs"
                  />
                  <select
                    value={btnPlacement}
                    onChange={(e) => setBtnPlacement(e.target.value as SiteCustomButtonPlacement)}
                    className="ep-select text-xs"
                  >
                    <option value="dashboard">ადგილი: მთავარი დაფა</option>
                    <option value="sidebar">ადგილი: მარცხენა მენიუ (Sidebar)</option>
                    <option value="header">ადგილი: ზედა ზოლი (Header)</option>
                  </select>
                  <select
                    value={btnActionType}
                    onChange={(e) => setBtnActionType(e.target.value as 'view' | 'page' | 'url')}
                    className="ep-select text-xs"
                  >
                    <option value="view">მოქმედება: საიტის გვერდზე გადასვლა</option>
                    <option value="page">მოქმედება: შექმნილი გვერდი</option>
                    <option value="url">მოქმედება: ბმულის გახსნა (URL)</option>
                  </select>
                  {btnActionType === 'view' ? (
                    <select
                      value={btnTargetView}
                      onChange={(e) => setBtnTargetView(e.target.value as MainView)}
                      className="ep-select text-xs"
                    >
                      {VIEW_CATALOG.map((v) => (
                        <option key={v.id} value={v.id}>
                          გვერდი: {v.defaultLabel}
                        </option>
                      ))}
                    </select>
                  ) : btnActionType === 'page' ? (
                    <select
                      value={btnTargetPageId}
                      onChange={(e) => setBtnTargetPageId(e.target.value)}
                      className="ep-select text-xs"
                    >
                      <option value="">აირჩიე გვერდი...</option>
                      {(draft.customPages || []).map((pg) => (
                        <option key={pg.id} value={pg.id}>
                          {pg.icon} {pg.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={btnTargetUrl}
                      onChange={(e) => setBtnTargetUrl(e.target.value)}
                      placeholder="https://example.com"
                      className="ep-input text-xs"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 flex-wrap">
                      {QUICK_ICONS.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setBtnIcon(ic)}
                          className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center cursor-pointer border ${
                            btnIcon === ic
                              ? 'border-[var(--subj-accent)] bg-[var(--subj-soft)]'
                              : 'border-[var(--border)] bg-[var(--card)]'
                          }`}
                        >
                          <HudIcon icon={ic} size={14} />
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      {ACCENT_PRESETS.slice(0, 6).map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setBtnColor(hex)}
                          className={`w-5 h-5 rounded-full cursor-pointer border-2 ${
                            btnColor === hex ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ background: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveButton}
                    className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus size={13} />
                    <span>{editingBtnId ? 'ცვლილების შენახვა' : 'ღილაკის დამატება'}</span>
                  </button>
                </div>

                {btnError && (
                  <div className="text-xs font-semibold" style={{ color: 'var(--bad)' }}>
                    {btnError}
                  </div>
                )}

                {(draft.customButtons || []).length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {(draft.customButtons || []).map((btn) => (
                      <div
                        key={btn.id}
                        className="rounded-lg p-2 flex items-center justify-between gap-2"
                        style={{
                          background: 'var(--card)',
                          border: `1px solid ${btn.color || 'var(--border)'}`,
                        }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate inline-flex items-center gap-1.5">
                            <HudIcon icon={btn.icon} size={13} />
                            <span className="truncate">{btn.label}</span>
                          </div>
                          <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                            {btn.placement === 'header'
                              ? 'Header'
                              : btn.placement === 'sidebar'
                              ? 'Sidebar'
                              : 'Dashboard'}{' '}
                            · {btn.actionType === 'view' ? btn.targetView : btn.targetUrl}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditButton(btn)}
                            className="ep-btn !p-1.5 min-h-[28px]"
                            title="ჩასწორება"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                customButtons: (p.customButtons || []).filter((x) => x.id !== btn.id),
                              }))
                            }
                            className="ep-btn danger-btn !p-1.5 min-h-[28px]"
                            title="წაშლა"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: FUNCTIONAL FEATURE & WIDGET BUILDER */}
          {cmsTab === 'widgets' && (
            <div
              className="rounded-xl p-3.5 space-y-3"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-extrabold uppercase tracking-wide flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                  <BarChart3 size={13} style={{ color: 'var(--subj-text)' }} />
                  <span>
                    {editingWidgetId
                      ? 'ფუნქციონალური ბლოკის რედაქტირება'
                      : 'ინტერაქტიული მოდულების დამატება მთავარ დაფაზე'}
                  </span>
                </div>
                {editingWidgetId && (
                  <button type="button" onClick={resetWidgetForm} className="ep-btn !py-1 !px-2 text-xs">
                    <X size={12} /> გაუქმება
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'chart', label: 'გრაფი / დიაგრამა', icon: <BarChart3 size={13} /> },
                    { id: 'note', label: 'საინფორმაციო ბლოკი', icon: <Pin size={13} /> },
                    { id: 'countdown', label: 'გამოცდის ტაიმერი', icon: <Clock size={13} /> },
                    { id: 'checklist', label: 'ჩეკლისტი', icon: <CheckSquare size={13} /> },
                    { id: 'links', label: 'რესურსები', icon: <Link2 size={13} /> },
                    { id: 'embed', label: 'ვიდეო / Embed', icon: <Film size={13} /> },
                  ] as { id: SiteWidgetKind; label: string; icon: React.ReactNode }[]
                ).map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setWidgetKind(k.id)}
                    className={`ep-btn !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                      widgetKind === k.id ? 'primary' : ''
                    }`}
                  >
                    {k.icon}
                    <span>{k.label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={widgetTitle}
                  onChange={(e) => setWidgetTitle(e.target.value)}
                  placeholder="ბლოკის სათაური"
                  className="ep-input text-xs"
                />
                <input
                  type="text"
                  value={widgetSubtitle}
                  onChange={(e) => setWidgetSubtitle(e.target.value)}
                  placeholder="ქვესათაური"
                  className="ep-input text-xs"
                />
                {widgetKind === 'chart' ? (
                  <div className="flex gap-1.5">
                    <select
                      value={chartType}
                      onChange={(e) => setChartType(e.target.value as MaterialChartType)}
                      className="ep-select flex-1 text-xs"
                    >
                      {(Object.keys(CHART_TYPE_LABELS) as MaterialChartType[]).map((t) => (
                        <option key={t} value={t}>
                          {CHART_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={chartUnit}
                      onChange={(e) => setChartUnit(e.target.value)}
                      placeholder="%"
                      className="ep-input w-16 text-xs"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      ფერი:
                    </span>
                    <input
                      type="color"
                      value={widgetColor}
                      onChange={(e) => setWidgetColor(e.target.value)}
                      className="ep-color"
                    />
                  </div>
                )}
              </div>

              {widgetKind === 'note' && (
                <textarea
                  rows={3}
                  value={widgetBody}
                  onChange={(e) => setWidgetBody(e.target.value)}
                  placeholder="ბლოკის ტექსტი მთავარი გვერდისთვის..."
                  className="ep-textarea w-full text-xs"
                />
              )}

              {widgetKind === 'countdown' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--muted)' }}>
                      სამიზნე თარიღი და დრო
                    </label>
                    <input
                      type="datetime-local"
                      value={widgetTargetDate}
                      onChange={(e) => setWidgetTargetDate(e.target.value)}
                      className="ep-input w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--muted)' }}>
                      დამატებითი შეტყობინება
                    </label>
                    <input
                      type="text"
                      value={widgetBody}
                      onChange={(e) => setWidgetBody(e.target.value)}
                      placeholder="მაგ: ერთიანი ეროვნული გამოცდები"
                      className="ep-input w-full text-xs"
                    />
                  </div>
                </div>
              )}

              {widgetKind === 'checklist' && (
                <div className="space-y-2 rounded-xl p-2.5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>ჩეკლისტის პუნქტები</span>
                    <button
                      type="button"
                      onClick={() =>
                        setWidgetChecklist((prev) => [
                          ...prev,
                          { id: `chk_${Date.now().toString(36)}`, text: '', done: false },
                        ])
                      }
                      className="ep-btn !py-1 !px-2 text-[11px]"
                    >
                      <Plus size={12} /> დამატება
                    </button>
                  </div>
                  {widgetChecklist.map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={item.text}
                        onChange={(e) =>
                          setWidgetChecklist((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x))
                          )
                        }
                        placeholder={`პუნქტი ${idx + 1}`}
                        className="ep-input flex-1 !py-1.5 text-xs"
                      />
                      {widgetChecklist.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setWidgetChecklist((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="ep-btn danger-btn !p-1.5 min-h-[28px]"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {widgetKind === 'links' && (
                <div className="space-y-2 rounded-xl p-2.5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>რესურსების სია</span>
                    <button
                      type="button"
                      onClick={() =>
                        setWidgetLinks((prev) => [
                          ...prev,
                          { id: `lnk_${Date.now().toString(36)}`, label: '', url: '', icon: 'link' },
                        ])
                      }
                      className="ep-btn !py-1 !px-2 text-[11px]"
                    >
                      <Plus size={12} /> ბმული
                    </button>
                  </div>
                  {widgetLinks.map((lnk, idx) => (
                    <div key={lnk.id} className="grid grid-cols-12 gap-1.5 items-center">
                      <input
                        type="text"
                        value={lnk.icon || 'link'}
                        onChange={(e) =>
                          setWidgetLinks((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, icon: e.target.value } : x))
                          )
                        }
                        className="ep-input col-span-2 !py-1.5 text-center text-xs"
                      />
                      <input
                        type="text"
                        value={lnk.label}
                        onChange={(e) =>
                          setWidgetLinks((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                          )
                        }
                        placeholder="სახელი"
                        className="ep-input col-span-4 !py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={lnk.url}
                        onChange={(e) =>
                          setWidgetLinks((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x))
                          )
                        }
                        placeholder="https://..."
                        className="ep-input col-span-5 !py-1.5 text-xs"
                      />
                      {widgetLinks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setWidgetLinks((prev) => prev.filter((_, i) => i !== idx))}
                          className="ep-btn danger-btn col-span-1 !p-1.5 min-h-[28px] justify-center"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {widgetKind === 'embed' && (
                <div className="space-y-1.5">
                  <label className="block text-[11px]" style={{ color: 'var(--muted)' }}>
                    YouTube ვიდეო ან სასწავლო გვერდის HTTPS ბმული
                  </label>
                  <input
                    type="text"
                    value={widgetEmbedUrl}
                    onChange={(e) => setWidgetEmbedUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... ან https://..."
                    className="ep-input w-full text-xs"
                  />
                </div>
              )}

              {widgetKind === 'chart' && (
                <div className="space-y-2 rounded-xl p-2.5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>მონაცემთა პუნქტები</span>
                    <button
                      type="button"
                      onClick={() =>
                        setChartPoints((prev) => [
                          ...prev,
                          {
                            label: `პუნქტი ${prev.length + 1}`,
                            value: 50,
                            color: ACCENT_PRESETS[prev.length % ACCENT_PRESETS.length],
                          },
                        ])
                      }
                      className="ep-btn !py-1 !px-2 text-[11px] inline-flex items-center gap-1"
                    >
                      <Plus size={12} />
                      <span>მწკრივი</span>
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto nice-scroll">
                    {chartPoints.map((pt, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={pt.color || '#38bdf8'}
                          onChange={(e) =>
                            setChartPoints((prev) =>
                              prev.map((x, idx) => (idx === i ? { ...x, color: e.target.value } : x))
                            )
                          }
                          className="ep-color !w-7 !h-7 shrink-0"
                        />
                        <input
                          type="text"
                          value={pt.label}
                          onChange={(e) =>
                            setChartPoints((prev) =>
                              prev.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x))
                            )
                          }
                          placeholder="სახელი"
                          className="ep-input flex-1 !py-1 text-xs"
                        />
                        <input
                          type="number"
                          value={pt.value}
                          onChange={(e) =>
                            setChartPoints((prev) =>
                              prev.map((x, idx) =>
                                idx === i ? { ...x, value: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          className="ep-input w-20 !py-1 text-xs tabular-nums"
                        />
                        {chartPoints.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setChartPoints((prev) => prev.filter((_, idx) => idx !== i))
                            }
                            className="ep-btn danger-btn !p-1.5 min-h-[28px]"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {widgetErr && (
                <div className="text-xs font-semibold" style={{ color: 'var(--bad)' }}>
                  {widgetErr}
                </div>
              )}

              <div>
                <button
                  type="button"
                  disabled={!widgetTitle.trim()}
                  onClick={handleSaveWidget}
                  className="ep-btn primary !py-1.5 !px-3.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Plus size={13} />
                  <span>
                    {editingWidgetId ? 'ბლოკის განახლება' : 'ბლოკის დამატება მთავარ დაფაზე'}
                  </span>
                </button>
              </div>

              {(draft.dashboardWidgets || []).length > 0 && (
                <div className="space-y-2 pt-2">
                  {(draft.dashboardWidgets || []).map((w, idx, arr) => (
                    <div
                      key={w.id}
                      className="rounded-xl p-2.5 flex items-center justify-between gap-2"
                      style={{
                        background: 'var(--card)',
                        border: `1px solid ${
                          selectedSpot === `widget:${w.id}` ? 'var(--subj-accent)' : 'var(--border)'
                        }`,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate flex items-center gap-1.5">
                          {w.kind === 'countdown' && <CalendarClock size={12} />}
                          {w.kind === 'checklist' && <CheckSquare size={12} />}
                          {w.kind === 'links' && <Link2 size={12} />}
                          {w.kind === 'embed' && <Code2 size={12} />}
                          <span>{w.title}</span>
                        </div>
                        {w.subtitle && (
                          <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                            {w.subtitle}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveWidget(w.id, -1)}
                          className="ep-btn !p-1 min-h-[26px] disabled:opacity-35"
                          title="ზემოთ აწევა"
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() => moveWidget(w.id, 1)}
                          className="ep-btn !p-1 min-h-[26px] disabled:opacity-35"
                          title="ქვემოთ ჩაწევა"
                        >
                          <ArrowDown size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateWidget(w)}
                          className="ep-btn !p-1 min-h-[26px]"
                          title="დუბლირება"
                        >
                          <Copy size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditWidget(w)}
                          className="ep-btn !p-1 min-h-[26px]"
                          title="ჩასწორება"
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              dashboardWidgets: (p.dashboardWidgets || []).filter((x) => x.id !== w.id),
                            }))
                          }
                          className="ep-btn danger-btn !p-1 min-h-[26px]"
                          title="წაშლა"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ONE-CLICK VISUAL PRESETS */}
          {cmsTab === 'presets' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STUDIO_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => applyPreset(pr)}
                  className="rounded-xl p-3.5 text-left space-y-1.5 cursor-pointer transition-all hover:brightness-110"
                  style={{
                    background: 'var(--card-2)',
                    border: `1.5px solid ${
                      (draft.customAccentColor || '').toLowerCase() === pr.accent.toLowerCase()
                        ? pr.accent
                        : 'var(--border)'
                    }`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold">{pr.name}</span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold">
                      <span className="w-3.5 h-3.5 rounded-full" style={{ background: pr.accent }} />
                      <span>{pr.radius}px</span>
                    </span>
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    {pr.desc}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT INTERACTIVE LIVE CANVAS (Base44-Style Click-to-Inspect Preview) */}
        {splitStudio && (
          <div
            className="xl:col-span-6 rounded-2xl p-3 space-y-2.5"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            {/* Canvas Controls Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--border)' }}>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCanvasScreen('dashboard')}
                  className={`ep-btn !py-1 !px-2 text-[11px] font-bold ${
                    canvasScreen === 'dashboard' ? 'primary' : ''
                  }`}
                >
                  მთავარი დაფა
                </button>
                <button
                  type="button"
                  onClick={() => setCanvasScreen('welcome')}
                  className={`ep-btn !py-1 !px-2 text-[11px] font-bold ${
                    canvasScreen === 'welcome' ? 'primary' : ''
                  }`}
                >
                  Welcome გვერდი
                </button>
              </div>

              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'desktop', icon: <Monitor size={13} />, label: 'Desktop' },
                    { id: 'tablet', icon: <Tablet size={13} />, label: 'Tablet' },
                    { id: 'mobile', icon: <Smartphone size={13} />, label: 'Mobile' },
                  ] as { id: StudioViewport; icon: React.ReactNode; label: string }[]
                ).map((vp) => (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    title={vp.label}
                    className={`ep-btn !p-1.5 text-[11px] ${viewport === vp.id ? 'primary' : ''}`}
                  >
                    {vp.icon}
                  </button>
                ))}
              </div>
            </div>

            {/* Viewport Frame */}
            <div className="flex justify-center overflow-x-auto">
              <div
                className="w-full transition-all duration-200 overflow-hidden"
                style={{
                  maxWidth:
                    viewport === 'mobile' ? '340px' : viewport === 'tablet' ? '560px' : '100%',
                  background: 'var(--bg)',
                  border: `1.5px solid ${previewAccent}`,
                  borderRadius: `${previewRadius}px`,
                }}
              >
                {/* Simulated Live Header */}
                <div
                  onClick={() => {
                    setSelectedSpot('header');
                    setCmsTab('branding');
                  }}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:brightness-110 transition-all"
                  style={{
                    background: 'var(--card)',
                    borderBottom: '1px solid var(--border)',
                  }}
                  title="დააწკაპუნე Header-ის რედაქტირებისთვის"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate" style={{ color: 'var(--text)' }}>
                      {draft.brandTitle || 'ერთიანი საგამოცდო პლატფორმა'}
                    </div>
                    {draft.brandSubtitle && (
                      <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                        {draft.brandSubtitle}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {visiblePreviewTabs.map((id) => {
                      const meta = VIEW_CATALOG.find((v) => v.id === id);
                      const label = draft.navLabels?.[id] || meta?.defaultLabel || id;
                      return (
                        <span
                          key={id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSpot(`nav:${id}`);
                            setCmsTab('navigation');
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                          style={{
                            background: id === 'dashboard' ? `${previewAccent}22` : 'var(--card-2)',
                            color: id === 'dashboard' ? previewAccent : 'var(--muted)',
                          }}
                        >
                          {label}
                        </span>
                      );
                    })}
                    {headerBtns.map((btn) => (
                      <span
                        key={btn.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditButton(btn);
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                        style={{
                          background: 'var(--card-2)',
                          border: `1px solid ${btn.color || previewAccent}`,
                        }}
                      >
                        {btn.icon} {btn.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Canvas Body */}
                <div className="p-3 space-y-2.5 max-h-[520px] overflow-y-auto nice-scroll">
                  {canvasScreen === 'welcome' ? (
                    <div
                      onClick={() => {
                        setSelectedSpot('welcome');
                        setCmsTab('branding');
                      }}
                      className="p-4 space-y-2.5 cursor-pointer text-center"
                      style={{
                        background: 'var(--card)',
                        borderRadius: `${previewRadius}px`,
                        border: `1px solid ${previewAccent}`,
                      }}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: previewAccent }}>
                        {draft.textOverrides?.hero_kicker || '01 · აკადემიური და საგამოცდო პორტალი'}
                      </div>
                      <h3 className="m-0 text-lg font-extrabold">
                        {draft.welcomeHeadline || 'Welcome to another day.'}
                      </h3>
                      <p className="m-0 text-xs" style={{ color: 'var(--muted)' }}>
                        {draft.welcomeSubheadline || 'აკადემიური მომზადების ერთიანი სისტემა.'}
                      </p>
                      <div className="pt-1 flex justify-center gap-2">
                        <span
                          className="px-3.5 py-1.5 text-xs font-extrabold text-white"
                          style={{
                            background: previewAccent,
                            borderRadius: `${Math.max(8, previewRadius - 4)}px`,
                          }}
                        >
                          {draft.textOverrides?.welcome_cta_primary || 'დაწყება'}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Dashboard Banner Preview */}
                      <div
                        onClick={() => {
                          setSelectedSpot('banner');
                          setCmsTab('branding');
                        }}
                        className="p-3 cursor-pointer transition-all hover:brightness-105"
                        style={{
                          background: `${previewAccent}18`,
                          border: `1px solid ${previewAccent}`,
                          borderRadius: `${previewRadius}px`,
                        }}
                        title="დააწკაპუნე ბანერის რედაქტირებისთვის"
                      >
                        <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: previewAccent }}>
                          {!draft.welcomeBannerTitle && <Megaphone size={13} />}
                          <span>{draft.welcomeBannerTitle || 'მთავარი განცხადების ბანერი (დააკლიკე)'}</span>
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--text)' }}>
                          {draft.welcomeBannerBody || 'აქ გამოჩნდება მთავარი დაფის შეტყობინება სტუდენტებისთვის.'}
                        </div>
                      </div>

                      {/* Custom Dashboard Buttons Preview */}
                      {dashBtns.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {dashBtns.map((btn) => (
                            <button
                              key={btn.id}
                              type="button"
                              onClick={() => startEditButton(btn)}
                              className="px-2.5 py-1.5 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                              style={{
                                background: 'var(--card)',
                                color: 'var(--text)',
                                border: `1px solid ${btn.color || previewAccent}`,
                                borderRadius: `${Math.max(8, previewRadius - 4)}px`,
                              }}
                            >
                              <HudIcon icon={btn.icon} size={12} />
                              <span>{btn.label}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Widgets Preview */}
                      {(draft.dashboardWidgets || []).length === 0 ? (
                        <button
                          type="button"
                          onClick={() => setCmsTab('widgets')}
                          className="w-full py-6 text-center text-xs cursor-pointer"
                          style={{
                            background: 'var(--card)',
                            color: 'var(--muted)',
                            border: '1px dashed var(--border)',
                            borderRadius: `${previewRadius}px`,
                          }}
                        >
                          + დაამატე გრაფიკი, ტაიმერი, ჩეკლისტი ან ვიდეო ბლოკი
                        </button>
                      ) : (
                        <div className="space-y-2">
                          {(draft.dashboardWidgets || []).map((w) => (
                            <div
                              key={w.id}
                              onClick={() => startEditWidget(w)}
                              className="p-2.5 space-y-1.5 cursor-pointer transition-all hover:brightness-105"
                              style={{
                                background: 'var(--card)',
                                border: `1px solid ${
                                  selectedSpot === `widget:${w.id}`
                                    ? previewAccent
                                    : w.accentColor || 'var(--border)'
                                }`,
                                borderRadius: `${previewRadius}px`,
                              }}
                              title="დააწკაპუნე ბლოკის რედაქტირებისთვის"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-extrabold truncate">{w.title}</span>
                                <span className="text-[10px] inline-flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                                  <Pencil size={11} />
                                  <span>რედაქტირება</span>
                                </span>
                              </div>
                              {w.kind === 'chart' && w.chart ? (
                                <MaterialChartSvg chart={w.chart} />
                              ) : w.kind === 'countdown' ? (
                                <div className="text-xs font-bold inline-flex items-center gap-1.5" style={{ color: previewAccent }}>
                                  <Clock size={12} />
                                  <span>სამიზნე დრო: {w.targetDate}</span>
                                </div>
                              ) : w.kind === 'checklist' ? (
                                <div className="space-y-1">
                                  {(w.checklistItems || []).slice(0, 3).map((ci) => (
                                    <div key={ci.id} className="text-[11px] flex items-center gap-1.5">
                                      <CheckSquare size={12} style={{ color: previewAccent }} />
                                      <span className="truncate">{ci.text}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : w.kind === 'links' ? (
                                <div className="flex flex-wrap gap-1">
                                  {(w.linkItems || []).map((l) => (
                                    <span
                                      key={l.id}
                                      className="px-2 py-0.5 rounded text-[10px] inline-flex items-center gap-1"
                                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                                    >
                                      <HudIcon icon={l.icon} size={11} />
                                      <span>{l.label}</span>
                                    </span>
                                  ))}
                                </div>
                              ) : w.kind === 'embed' ? (
                                <div className="text-[11px] truncate flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                                  <Film size={12} />
                                  <span className="truncate">{w.embedUrl}</span>
                                </div>
                              ) : (
                                <div className="text-[11px] whitespace-pre-wrap" style={{ color: 'var(--muted)' }}>
                                  {w.body}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Simulated Live Footer */}
                <div
                  onClick={() => {
                    setSelectedSpot('footer');
                    setCmsTab('branding');
                  }}
                  className="px-3 py-2 text-[10px] text-center cursor-pointer hover:brightness-110"
                  style={{
                    background: 'var(--card)',
                    color: 'var(--muted)',
                    borderTop: '1px solid var(--border)',
                  }}
                  title="დააწკაპუნე ფუტერის ტექსტის შესაცვლელად"
                >
                  {draft.footerText || 'ერთიანი საგამოცდო პლატფორმა · აკადემიური სტანდარტი'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
