import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  MaterialChartSpec,
  MaterialImageEntry,
  MaterialItem,
  PdfEntry,
  SubjectMeta,
  ThemeId,
  TrackMode,
} from '../types';
import { apiUrl } from '../utils/api';
import { MathText } from './MathText';
import {
  fetchDriveMediaBlobUrl,
  getDriveAccessToken,
  PERSONAL_DRIVE_FOLDER,
  uploadFileToDrive,
  type DriveAuthState,
} from '../utils/googleDrive';
import { computeSoftAndTextFromColor } from '../utils/platform';
import { ConfirmModal } from './ConfirmModal';
import { DriveImage, DrivePdfFrame } from './DriveMedia';
import { GoogleSignInButton } from './GoogleSignInButton';
import { MaterialChartSvg } from './MaterialChartSvg';

interface MaterialsViewProps {
  theme: ThemeId;
  track: TrackMode;
  allSubjects: SubjectMeta[];
  semesters: string[];
  materials: MaterialItem[];
  pdfs: PdfEntry[];
  allTrackMaterials?: Record<TrackMode, MaterialItem[]>;
  allTrackPdfs?: Record<TrackMode, PdfEntry[]>;
  allTrackSubjects?: Record<TrackMode, SubjectMeta[]>;
  allTrackSemesters?: Record<TrackMode, string[]>;
  isAdmin?: boolean;
  driveAuth?: DriveAuthState;
  onConnectDrive?: () => Promise<DriveAuthState>;
  onAddMaterial?: (
    subj: string,
    semester: string,
    title: string,
    body: string,
    extras?: {
      targetTrack?: TrackMode;
      images?: MaterialImageEntry[];
      charts?: MaterialChartSpec[];
      driveFileId?: string;
      driveWebViewLink?: string;
      storageSource?: 'drive' | 'server' | 'local';
    }
  ) => Promise<void> | void;
  onUploadPdfs?: (
    files: FileList,
    subj: string,
    sem: string,
    folder: string,
    targetTrack?: TrackMode
  ) => Promise<{ ok: boolean; error?: string; usedDrive?: boolean } | void> | void;
  onOpenUploadView?: () => void;
  onUpdateMaterial?: (
    id: string,
    patch: { title: string; body: string; subj: string; semester: string },
    targetTrack?: TrackMode
  ) => void;
  onDeleteMaterial: (id: string, targetTrack?: TrackMode) => Promise<void> | void;
  onRemovePdf: (id: string, targetTrack?: TrackMode) => Promise<void> | void;
  onOpenLecturers?: () => void;
  onOpenSchedule?: () => void;
  onOpenPersonalShare?: () => void;
  onPublishGlobalCurriculum?: () => Promise<{ ok: boolean; error?: string }>;
}

const SECTION_META: { id: 'all' | TrackMode; label: string }[] = [
  { id: 'all', label: 'ყველა განყოფილება' },
  { id: 'bssa', label: 'ბსსა სტუდენტები' },
  { id: 'abiturient', label: 'აბიტურიენტები' },
  { id: 'personal', label: 'პირადი სივრცე' },
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა'));
    reader.readAsDataURL(file);
  });
}

export const MaterialsView: React.FC<MaterialsViewProps> = React.memo(({
  theme,
  track,
  allSubjects,
  semesters,
  materials,
  pdfs,
  allTrackMaterials,
  allTrackPdfs,
  allTrackSubjects,
  allTrackSemesters,
  isAdmin = false,
  driveAuth,
  onConnectDrive,
  onAddMaterial,
  onUploadPdfs,
  onOpenUploadView,
  onUpdateMaterial,
  onDeleteMaterial,
  onRemovePdf,
  onOpenLecturers,
  onOpenSchedule,
  onOpenPersonalShare,
  onPublishGlobalCurriculum,
}) => {
  const [sectionFilter, setSectionFilter] = useState<'all' | TrackMode>('all');
  const [searchQ, setSearchQ] = useState('');
  const [filterSubj, setFilterSubj] = useState('__ALL__');
  const [filterSem, setFilterSem] = useState('__ALL__');
  const [groupBy, setGroupBy] = useState<'subject' | 'semester' | 'flat'>('subject');

  const [pdfSectionOpen, setPdfSectionOpen] = useState(false);
  const [notesSectionOpen, setNotesSectionOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activePdf, setActivePdf] = useState<PdfEntry | null>(null);
  const [editingMatKey, setEditingMatKey] = useState<string | null>(null);
  const [editMatTitle, setEditMatTitle] = useState('');
  const [editMatBody, setEditMatBody] = useState('');
  const [editMatSubj, setEditMatSubj] = useState('');
  const [editMatSem, setEditMatSem] = useState('');
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    caption?: string;
    driveFileId?: string;
  } | null>(null);

  // Popup Upload Modal State
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadTab, setUploadTab] = useState<'pdf' | 'note'>('pdf');
  const [upTrack, setUpTrack] = useState<TrackMode>(() => (isAdmin ? track : 'personal'));
  const [upSubj, setUpSubj] = useState('');
  const [upSem, setUpSem] = useState('');
  const [upFolder, setUpFolder] = useState('');
  const [upTitle, setUpTitle] = useState('');
  const [upBody, setUpBody] = useState('');
  const [upImages, setUpImages] = useState<MaterialImageEntry[]>([]);
  const [upBusy, setUpBusy] = useState(false);
  const [driveConnectBusy, setDriveConnectBusy] = useState(false);
  const [upFeedback, setUpFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Confirm Deletion Modal State
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'material' | 'pdf';
    id: string;
    targetTrack: TrackMode;
    label: string;
    hasDrive: boolean;
  } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const canEditTrack = (t: TrackMode) => isAdmin || t === 'personal';

  const resolveTrackMaterials = (t: TrackMode): MaterialItem[] =>
    allTrackMaterials?.[t] ?? (t === track ? materials : []);
  const resolveTrackPdfs = (t: TrackMode): PdfEntry[] =>
    allTrackPdfs?.[t] ?? (t === track ? pdfs : []);
  const resolveTrackSubjects = (t: TrackMode): SubjectMeta[] =>
    allTrackSubjects?.[t] ?? (t === track ? allSubjects : []);
  const resolveTrackSemesters = (t: TrackMode): string[] =>
    allTrackSemesters?.[t] ?? (t === track ? semesters : []);

  const effectiveUpTrack: TrackMode = isAdmin ? upTrack : 'personal';
  const upSubjects = resolveTrackSubjects(effectiveUpTrack);
  const upSemesters = resolveTrackSemesters(effectiveUpTrack);

  useEffect(() => {
    if (!uploadModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !upBusy) setUploadModalOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [uploadModalOpen, upBusy]);

  useEffect(() => {
    if (!upSubjects.some((s) => s.key === upSubj)) {
      setUpSubj(upSubjects[0]?.key || '');
    }
    if (!upSemesters.includes(upSem)) {
      setUpSem(upSemesters[0] || 'პირადი');
    }
  }, [effectiveUpTrack, upSubjects, upSemesters, upSubj, upSem]);

  const openUploadPopup = (initialTab: 'pdf' | 'note' = 'pdf') => {
    const startTrack: TrackMode = isAdmin ? (sectionFilter === 'all' ? track : sectionFilter) : 'personal';
    const subs = resolveTrackSubjects(startTrack);
    const sems = resolveTrackSemesters(startTrack);
    setUpTrack(startTrack);
    setUploadTab(initialTab);
    setUpSubj(subs[0]?.key || '');
    setUpSem(sems[0] || 'პირადი');
    setUpFolder('');
    setUpTitle('');
    setUpBody('');
    setUpImages([]);
    setUpFeedback(null);
    setUploadModalOpen(true);
  };

  const handleConnectDriveClick = async () => {
    if (!onConnectDrive || driveConnectBusy) return;
    setDriveConnectBusy(true);
    setUpFeedback(null);
    try {
      await onConnectDrive();
      setUpFeedback({ kind: 'ok', text: 'Google Drive წარმატებით დაკავშირდა.' });
    } catch (err) {
      setUpFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Google Drive-თან დაკავშირება ვერ მოხერხდა.',
      });
    } finally {
      setDriveConnectBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleteBusy) return;
    setDeleteBusy(true);
    try {
      if (pendingDelete.kind === 'material') {
        await onDeleteMaterial(pendingDelete.id, pendingDelete.targetTrack);
      } else {
        if (activePdf?.id === pendingDelete.id) setActivePdf(null);
        await onRemovePdf(pendingDelete.id, pendingDelete.targetTrack);
      }
      setPendingDelete(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const visibleTracks: TrackMode[] =
    sectionFilter === 'all' ? ['bssa', 'abiturient', 'personal'] : [sectionFilter];

  const getSubjMeta = (key: string, t?: TrackMode): SubjectMeta => {
    const pool = t
      ? resolveTrackSubjects(t)
      : [
          ...resolveTrackSubjects('bssa'),
          ...resolveTrackSubjects('abiturient'),
          ...resolveTrackSubjects('personal'),
        ];
    return (
      pool.find((s) => s.key === key) || {
        key,
        name: key,
        icon: 'book',
        type: 'mc',
        builtin: false,
        semester: semesters[0] || '',
        tag: '',
        color: '#3b6fd8',
      }
    );
  };

  const allCombinedSubjects = Array.from(
    new Map(
      visibleTracks.flatMap((t) => resolveTrackSubjects(t)).map((s) => [s.key, s])
    ).values()
  );

  const allCombinedSemesters = Array.from(
    new Set(visibleTracks.flatMap((t) => resolveTrackSemesters(t)))
  );

  const qLower = searchQ.trim().toLowerCase();

  const renderMaterialCard = (m: MaterialItem, itemTrack: TrackMode) => {
    const meta = getSubjMeta(m.subj, itemTrack);
    const { soft, text } = computeSoftAndTextFromColor(meta.color || '#3b6fd8', theme);
    const semTag = m.semester ? ` · ${m.semester}` : '';
    const allowEditOrDelete = !m.builtin && canEditTrack(itemTrack);
    const cardKey = `${itemTrack}:${m.id}`;
    const isEditingCard = editingMatKey === cardKey;
    const cardSubjects = resolveTrackSubjects(itemTrack);
    const cardSemesters = resolveTrackSemesters(itemTrack);
    const hasDriveBacked = Boolean(
      m.driveFileId || m.images?.some((img) => Boolean(img.driveFileId))
    );

    return (
      <article
        key={cardKey}
        className="rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-colors hover:bg-[var(--card-hover)]"
        style={{
          background: 'var(--card-2)',
          border: `1px solid ${isEditingCard ? 'var(--subj-accent)' : 'var(--border)'}`,
        }}
      >
        {isEditingCard ? (
          <div className="space-y-2.5">
            <div className="text-xs font-bold" style={{ color: 'var(--subj-text)' }}>
              მასალის ჩასწორება
            </div>
            <div className="flex flex-wrap gap-1.5">
              <select
                value={editMatSubj}
                onChange={(e) => setEditMatSubj(e.target.value)}
                className="ep-select !py-1.5 !px-2 text-xs flex-1 min-w-[130px]"
              >
                {cardSubjects.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={editMatSem}
                onChange={(e) => setEditMatSem(e.target.value)}
                className="ep-select !py-1.5 !px-2 text-xs"
              >
                {cardSemesters.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={editMatTitle}
              onChange={(e) => setEditMatTitle(e.target.value)}
              placeholder="სათაური"
              className="ep-input w-full !py-1.5 text-xs font-bold"
            />
            <textarea
              rows={3}
              value={editMatBody}
              onChange={(e) => setEditMatBody(e.target.value)}
              placeholder="მასალის ტექსტი..."
              className="ep-textarea w-full text-xs"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!editMatTitle.trim()}
                onClick={() => {
                  onUpdateMaterial?.(
                    m.id,
                    {
                      title: editMatTitle.trim(),
                      body: editMatBody.trim(),
                      subj: editMatSubj || m.subj,
                      semester: editMatSem || m.semester || '',
                    },
                    itemTrack
                  );
                  setEditingMatKey(null);
                }}
                className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[32px] inline-flex items-center gap-1 disabled:opacity-50"
              >
                <Check size={12} />
                <span>შენახვა</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingMatKey(null)}
                className="ep-btn !py-1.5 !px-3 text-xs min-h-[32px]"
              >
                გაუქმება
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              <span className="truncate">
                <span style={{ color: text }}>{meta.name}</span>
                {semTag}
                {m.builtin ? ' · ძირითადი' : ' · ჩანაწერი'}
              </span>
              {m.driveWebViewLink && (
                <a
                  href={m.driveWebViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs shrink-0 no-underline hover:underline"
                  style={{ color: 'var(--subj-text)' }}
                >
                  <span>Drive</span>
                  <ExternalLink size={11} />
                </a>
              )}
            </div>
            <h3 className="m-0 text-base sm:text-[17px] font-bold leading-snug font-serif-official" style={{ color: 'var(--text)' }}>
              <MathText text={m.title} />
            </h3>
            {m.body && (
              <div className="m-0 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                <MathText text={m.body} />
              </div>
            )}
          </div>
        )}

        {/* Uploaded Photos Gallery (supports both Drive & server URLs) */}
        {Array.isArray(m.images) && m.images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {m.images.map((img) => {
              const resolvedUrl = img.url.startsWith('/api/') ? apiUrl(img.url) : img.url;
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={async () => {
                    if (img.storageSource === 'drive' && img.driveFileId) {
                      const tok = getDriveAccessToken();
                      const blobUrl = tok ? await fetchDriveMediaBlobUrl(tok, img.driveFileId) : null;
                      if (blobUrl) {
                        setLightboxImage({ url: blobUrl, caption: img.caption, driveFileId: img.driveFileId });
                        return;
                      }
                      if (img.driveWebViewLink) {
                        setLightboxImage({ url: resolvedUrl, caption: img.caption, driveFileId: img.driveFileId });
                        return;
                      }
                    }
                    setLightboxImage({ url: resolvedUrl, caption: img.caption });
                  }}
                  className="group relative rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--card-2)] cursor-zoom-in p-0 text-left"
                >
                  <DriveImage
                    src={resolvedUrl}
                    alt={img.caption || m.title}
                    driveFileId={img.driveFileId}
                    driveWebViewLink={img.driveWebViewLink}
                    storageSource={img.storageSource}
                    className="w-full h-28 object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                  {img.caption && (
                    <div
                      className="px-2 py-1 text-xs truncate font-medium"
                      style={{ color: 'var(--muted)' }}
                    >
                      {img.caption}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Interactive Charts & Graphs */}
        {Array.isArray(m.charts) && m.charts.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {m.charts.map((ch) => (
              <MaterialChartSvg key={ch.id} chart={ch} />
            ))}
          </div>
        )}

        {allowEditOrDelete && !isEditingCard && (
          <div className="pt-2 flex items-center gap-2 flex-wrap" style={{ borderTop: '1px solid var(--border)' }}>
            {onUpdateMaterial && (
              <button
                type="button"
                onClick={() => {
                  setEditingMatKey(cardKey);
                  setEditMatTitle(m.title);
                  setEditMatBody(m.body);
                  setEditMatSubj(m.subj);
                  setEditMatSem(m.semester || cardSemesters[0] || '');
                }}
                className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px] inline-flex items-center gap-1"
                style={{ color: soft ? 'var(--subj-text)' : 'var(--text)' }}
              >
                <Pencil size={12} />
                <span>ჩასწორება</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setPendingDelete({
                  kind: 'material',
                  id: m.id,
                  targetTrack: itemTrack,
                  label: m.title,
                  hasDrive: hasDriveBacked,
                })
              }
              className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px] inline-flex items-center gap-1"
              style={{ color: 'var(--bad)' }}
            >
              <Trash2 size={12} />
              <span>წაშლა</span>
            </button>
          </div>
        )}
      </article>
    );
  };

  return (
    <div id="view-materials" className="card p-4 sm:p-6 space-y-6">
      {/* Refined Editorial Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 pb-4"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="min-w-0 space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--subj-text)' }}>
            სასწავლო მასალების არქივი
          </div>
          <h2 className="m-0 text-xl sm:text-2xl font-extrabold font-serif-official flex items-center gap-2.5">
            <FolderOpen size={20} style={{ color: 'var(--subj-accent)' }} />
            <span>დამატებითი მასალა</span>
          </h2>
          <p className="m-0 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            კონსპექტები, ფოტოები, სქემები და PDF ფაილები · პირადი ფაილები ინახება Google Drive-ში
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {(onAddMaterial || onUploadPdfs) ? (
            <button
              type="button"
              onClick={() => openUploadPopup('pdf')}
              className="ep-btn primary !py-2 !px-4 text-xs font-bold min-h-[38px] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus size={14} />
              <span>{isAdmin ? 'მასალის ატვირთვა' : 'პირადი მასალის ატვირთვა'}</span>
            </button>
          ) : (
            onOpenUploadView && (
              <button
                type="button"
                onClick={onOpenUploadView}
                className="ep-btn primary !py-2 !px-4 text-xs font-bold min-h-[38px] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus size={14} />
                <span>{isAdmin ? 'მასალის ატვირთვა' : 'პირადი მასალის ატვირთვა'}</span>
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className={`ep-btn !py-2 !px-3.5 text-xs min-h-[38px] inline-flex items-center gap-1.5 whitespace-nowrap ${
              filtersOpen || searchQ || filterSubj !== '__ALL__' || filterSem !== '__ALL__' ? 'active' : ''
            }`}
          >
            <span>ფილტრი და ძებნა</span>
            <ChevronDown
              size={14}
              className={`transition-transform duration-150 ${filtersOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Clean Segmented Track Bar (Zero nested card-inside-card clutter) */}
      <div
        className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto nice-scroll"
        style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
      >
        {SECTION_META.map((sec) => {
          const active = sectionFilter === sec.id;
          const matCount =
            sec.id === 'all'
              ? (['bssa', 'abiturient', 'personal'] as TrackMode[]).reduce(
                  (sum, tr) => sum + resolveTrackMaterials(tr).length + resolveTrackPdfs(tr).length,
                  0
                )
              : resolveTrackMaterials(sec.id).length + resolveTrackPdfs(sec.id).length;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setSectionFilter(sec.id);
                setFilterSubj('__ALL__');
              }}
              className="flex-1 min-w-[130px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border-0"
              style={{
                background: active ? 'var(--card)' : 'transparent',
                color: active ? 'var(--subj-text)' : 'var(--muted)',
                boxShadow: active ? '0 1px 3px rgba(0,0,0,0.12)' : 'none',
              }}
            >
              <span>{sec.label}</span>
              <span className="tabular-nums opacity-75">({matCount})</span>
            </button>
          );
        })}
      </div>

      {/* Secondary Quick Links (calm horizontal strip) */}
      {(track === 'personal' && onOpenPersonalShare) ||
      (isAdmin && onPublishGlobalCurriculum) ||
      onOpenLecturers ||
      onOpenSchedule ? (
        <div className="flex flex-wrap items-center gap-2">
          {track === 'personal' && onOpenPersonalShare && (
            <button
              type="button"
              onClick={onOpenPersonalShare}
              className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5"
            >
              <Share2 size={13} />
              <span>გაზიარება</span>
            </button>
          )}
          {isAdmin && onPublishGlobalCurriculum && (
            <button
              type="button"
              onClick={() => {
                void onPublishGlobalCurriculum();
              }}
              className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5"
            >
              <Globe size={13} />
              <span>გამოქვეყნება ყველასთვის</span>
            </button>
          )}
          {onOpenLecturers && (
            <button
              type="button"
              onClick={onOpenLecturers}
              className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5"
            >
              <GraduationCap size={13} />
              <span>ლექტორები</span>
            </button>
          )}
          {onOpenSchedule && (
            <button
              type="button"
              onClick={onOpenSchedule}
              className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5"
            >
              <CalendarDays size={13} />
              <span>განრიგი</span>
            </button>
          )}
        </div>
      ) : null}

      {/* Collapsible Filter & Search Panel */}
      {filtersOpen && (
        <div
          className="rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"
          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
        >
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="ძებნა სათაურში ან ტექსტში..."
            className="ep-input !py-2 !px-3 text-xs min-h-[36px]"
          />
          <select
            value={filterSubj}
            onChange={(e) => setFilterSubj(e.target.value)}
            className="ep-select !py-2 !px-3 text-xs min-h-[36px]"
          >
            <option value="__ALL__">ყველა საგანი</option>
            {allCombinedSubjects.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={filterSem}
            onChange={(e) => setFilterSem(e.target.value)}
            className="ep-select !py-2 !px-3 text-xs min-h-[36px]"
          >
            <option value="__ALL__">ყველა სემესტრი</option>
            {allCombinedSemesters.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as 'subject' | 'semester' | 'flat')}
            className="ep-select !py-2 !px-3 text-xs min-h-[36px]"
          >
            <option value="subject">დაჯგუფება: საგნის მიხედვით</option>
            <option value="semester">დაჯგუფება: სემესტრის მიხედვით</option>
            <option value="flat">დაჯგუფება: ერთიანი სია</option>
          </select>
        </div>
      )}

      {/* Collapsible PDF Reader */}
      <div className="pdf-upload-panel">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPdfSectionOpen((v) => !v)}
            aria-expanded={pdfSectionOpen}
            className="flex-1 flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer text-left"
            style={{ color: 'var(--text)' }}
          >
            <div>
              <div className="font-bold text-sm sm:text-base flex items-center gap-2">
                <FileText size={16} style={{ color: 'var(--subj-accent)' }} />
                <span>მიბმული PDF მასალები</span>
                <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                  ({visibleTracks.reduce((acc, t) => acc + resolveTrackPdfs(t).length, 0)})
                </span>
              </div>
              <div className="sub">გახსენი და წაიკითხე ატვირთული სასწავლო ფაილები</div>
            </div>
            <ChevronDown
              size={16}
              className={`shrink-0 transition-transform duration-150 ${
                pdfSectionOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--muted)' }}
            />
          </button>
          {onUploadPdfs && (
            <button
              type="button"
              onClick={() => openUploadPopup('pdf')}
              className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1 shrink-0"
            >
              <Upload size={12} />
              <span>PDF დამატება</span>
            </button>
          )}
        </div>

        {pdfSectionOpen && (
          <div className="mt-3 space-y-3">
            {visibleTracks.map((t) => {
              const tLabel = SECTION_META.find((s) => s.id === t)!;
              const list = resolveTrackPdfs(t).filter((pdf) => {
                if (filterSem !== '__ALL__' && pdf.semester !== filterSem) return false;
                if (filterSubj !== '__ALL__' && pdf.subj !== filterSubj) return false;
                if (qLower) {
                  const hay = `${pdf.name} ${pdf.folder || ''} ${getSubjMeta(pdf.subj, t).name} ${
                    pdf.semester || ''
                  }`.toLowerCase();
                  if (!hay.includes(qLower)) return false;
                }
                return true;
              });
              if (!list.length) return null;

              const pdfGroups = new Map<string, { title: string; color: string; items: PdfEntry[] }>();
              list.forEach((pdf) => {
                const meta = getSubjMeta(pdf.subj, t);
                const grpKey =
                  groupBy === 'semester'
                    ? pdf.semester || 'ზოგადი'
                    : groupBy === 'flat'
                    ? '__FLAT__'
                    : pdf.subj || 'general';
                const grpTitle =
                  groupBy === 'semester'
                    ? pdf.semester || 'ზოგადი'
                    : groupBy === 'flat'
                    ? 'ყველა PDF'
                    : `${meta.name} (${pdf.semester || meta.semester})`;
                if (!pdfGroups.has(grpKey)) {
                  pdfGroups.set(grpKey, { title: grpTitle, color: meta.color || '#3b6fd8', items: [] });
                }
                pdfGroups.get(grpKey)!.items.push(pdf);
              });

              return (
                <div key={t} className="space-y-2">
                  {sectionFilter === 'all' && (
                    <div className="text-xs font-semibold" style={{ color: 'var(--subj-text)' }}>
                      {tLabel.label} · {list.length} PDF
                    </div>
                  )}
                  {Array.from(pdfGroups.entries()).map(([grpKey, grp]) => (
                    <div
                      key={grpKey}
                      className="rounded-xl overflow-hidden"
                      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                    >
                      <div
                        className="px-3.5 py-2.5 flex justify-between items-center text-xs font-bold"
                        style={{ background: 'var(--card-2)', borderBottom: '1px solid var(--border)' }}
                      >
                        <span className="truncate">{grp.title}</span>
                        <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
                          {grp.items.length} ფაილი
                        </span>
                      </div>
                      <div className="divide-y divide-[var(--border)]">
                        {grp.items.map((pdf) => {
                          const meta = getSubjMeta(pdf.subj, t);
                          const folderLabel = pdf.folder ? ` · ${pdf.folder}` : '';
                          const extraMeta =
                            groupBy === 'subject'
                              ? folderLabel
                              : ` · ${meta.name}${folderLabel}`;
                          const isSelected = pdf.id === activePdf?.id;
                          return (
                            <div
                              key={pdf.id}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors hover:bg-[var(--card-2)]"
                              style={{
                                background: isSelected ? 'var(--subj-soft)' : 'transparent',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => setActivePdf(pdf)}
                                className="flex-1 min-w-0 bg-transparent border-0 p-0 cursor-pointer text-left flex items-center gap-2.5"
                                style={{ color: isSelected ? 'var(--subj-text)' : 'var(--text)' }}
                              >
                                <FileText size={15} className="shrink-0" style={{ color: 'var(--subj-accent)' }} />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-xs sm:text-[13px] font-bold truncate">
                                    {pdf.name}
                                  </span>
                                  {(extraMeta || pdf.storageSource === 'drive') && (
                                    <span className="block text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                                      {extraMeta.replace(/^ · /, '')}
                                      {pdf.storageSource === 'drive' ? (extraMeta ? ' · Google Drive' : 'Google Drive') : ''}
                                    </span>
                                  )}
                                </span>
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setActivePdf(pdf)}
                                  className="ep-btn !py-1 !px-2.5 text-[11px] min-h-[28px]"
                                >
                                  {isSelected ? 'გახსნილია' : 'წაკითხვა'}
                                </button>
                                {canEditTrack(t) && (
                                  <button
                                    type="button"
                                    title="PDF-ის წაშლა"
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'pdf',
                                        id: pdf.id,
                                        targetTrack: t,
                                        label: pdf.name,
                                        hasDrive: Boolean(pdf.driveFileId),
                                      })
                                    }
                                    className="p-1.5 rounded border cursor-pointer bg-transparent hover:bg-[var(--bad-bg)]"
                                    style={{ borderColor: 'var(--border)', color: 'var(--bad)' }}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}

            {visibleTracks.every((t) => resolveTrackPdfs(t).length === 0) && (
              <span className="text-xs block" style={{ color: 'var(--muted)' }}>
                ჯერ PDF ფაილი არ არის დამატებული.
              </span>
            )}

            {activePdf && (
              <div className="pdf-viewer-box">
                <div className="pdf-viewer-header">
                  <div className="min-w-0">
                    <strong className="text-sm block truncate">
                      {activePdf.name} ({getSubjMeta(activePdf.subj).name} · {activePdf.semester}
                      {activePdf.folder ? ` · ${activePdf.folder}` : ''})
                    </strong>
                    {activePdf.storageSource === 'drive' && (
                      <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        ინახება Google Drive-ში
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {(activePdf.driveWebViewLink || activePdf.url) && (
                      <a
                        href={activePdf.driveWebViewLink || activePdf.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs no-underline px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1"
                        style={{ color: 'var(--subj-text)', border: '1px solid var(--border)' }}
                      >
                        <ExternalLink size={12} />
                        <span>{activePdf.driveWebViewLink ? 'Drive-ში გახსნა' : 'ახალ ჩანართში'}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setActivePdf(null)}
                      className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1"
                    >
                      <X size={12} />
                      <span>დახურვა</span>
                    </button>
                  </div>
                </div>
                <DrivePdfFrame
                  url={activePdf.url}
                  title={activePdf.name}
                  driveFileId={activePdf.driveFileId}
                  drivePreviewUrl={activePdf.drivePreviewUrl}
                  driveWebViewLink={activePdf.driveWebViewLink}
                  storageSource={activePdf.storageSource}
                  className="pdf-frame"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Organized Notes & Materials Accordion */}
      <div className="pdf-upload-panel">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setNotesSectionOpen((v) => !v)}
            aria-expanded={notesSectionOpen}
            className="flex-1 flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer text-left"
            style={{ color: 'var(--text)' }}
          >
            <div>
              <div className="font-bold text-sm sm:text-base flex items-center gap-2">
                <FolderOpen size={16} style={{ color: 'var(--subj-accent)' }} />
                <span>კონსპექტები და მასალები</span>
                <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                  ({visibleTracks.reduce((acc, t) => acc + resolveTrackMaterials(t).length, 0)})
                </span>
              </div>
              <div className="sub">დაჯგუფებული თემები, ფოტოები და განმარტებები</div>
            </div>
            <ChevronDown
              size={16}
              className={`shrink-0 transition-transform duration-150 ${
                notesSectionOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--muted)' }}
            />
          </button>
          {onAddMaterial && (
            <button
              type="button"
              onClick={() => openUploadPopup('note')}
              className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1 shrink-0"
            >
              <Plus size={12} />
              <span>კონსპექტის დამატება</span>
            </button>
          )}
        </div>

        {notesSectionOpen && (
          <div className="mt-3 space-y-6">
        {visibleTracks.map((t) => {
          const sec = SECTION_META.find((s) => s.id === t)!;
          const tSubjects = resolveTrackSubjects(t);
          const tSemesters = resolveTrackSemesters(t);
          const filtered = resolveTrackMaterials(t).filter((m) => {
            if (filterSem !== '__ALL__' && m.semester !== filterSem) return false;
            if (filterSubj !== '__ALL__' && m.subj !== filterSubj) return false;
            if (qLower) {
              const hay = `${m.title} ${m.body} ${getSubjMeta(m.subj, t).name} ${
                m.semester || ''
              }`.toLowerCase();
              if (!hay.includes(qLower)) return false;
            }
            return true;
          });

          if (!filtered.length) return null;

          return (
            <section key={t} className="space-y-3">
              {sectionFilter === 'all' && (
                <div
                  className="px-3.5 py-2 rounded-lg flex items-center justify-between gap-2"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                >
                  <span className="text-sm font-bold">{sec.label}</span>
                  <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                    {filtered.length} მასალა
                  </span>
                </div>
              )}

              {groupBy === 'flat' ? (
                <div className="materials-grid">
                  {filtered.map((m) => renderMaterialCard(m, t))}
                </div>
              ) : groupBy === 'semester' ? (
                (filterSem !== '__ALL__' ? [filterSem] : tSemesters).map((sem) => {
                  const grp = filtered.filter((m) => (m.semester || tSemesters[0]) === sem);
                  if (!grp.length) return null;
                  return (
                    <div key={`${t}:${sem}`}>
                      <div className="mat-group-header">
                        <span className="mat-group-title">{sem}</span>
                        <span className="mat-group-count tabular-nums">{grp.length} მასალა</span>
                      </div>
                      <div className="materials-grid">
                        {grp.map((m) => renderMaterialCard(m, t))}
                      </div>
                    </div>
                  );
                })
              ) : (
                (filterSubj !== '__ALL__'
                  ? tSubjects.filter((s) => s.key === filterSubj)
                  : tSubjects
                ).map((sub) => {
                  const grp = filtered.filter((m) => m.subj === sub.key);
                  if (!grp.length) return null;
                  return (
                    <div key={`${t}:${sub.key}`}>
                      <div className="mat-group-header">
                        <span className="mat-group-title">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 align-middle"
                            style={{ background: sub.color || 'var(--subj-accent)' }}
                          />
                          {sub.name}{' '}
                          <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                            · {sub.semester}
                          </span>
                        </span>
                        <span className="mat-group-count tabular-nums">{grp.length} მასალა</span>
                      </div>
                      <div className="materials-grid">
                        {grp.map((m) => renderMaterialCard(m, t))}
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          );
        })}

        {visibleTracks.every((t) => {
          const list = resolveTrackMaterials(t).filter((m) => {
            if (filterSem !== '__ALL__' && m.semester !== filterSem) return false;
            if (filterSubj !== '__ALL__' && m.subj !== filterSubj) return false;
            if (qLower) {
              const hay = `${m.title} ${m.body} ${getSubjMeta(m.subj, t).name} ${
                m.semester || ''
              }`.toLowerCase();
              if (!hay.includes(qLower)) return false;
            }
            return true;
          });
          return list.length === 0;
        }) && <div className="meme-empty">მონიშნული ფილტრებით მასალები ვერ მოიძებნა.</div>}
          </div>
        )}
      </div>

      {/* Lightbox Preview */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[1000] flex flex-col items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.88)' }}
        >
          <img
            src={lightboxImage.url}
            alt={lightboxImage.caption || 'მასალის ფოტო'}
            className="max-w-full max-h-[85dvh] rounded-lg object-contain"
          />
          {lightboxImage.caption && (
            <div className="mt-2 text-xs text-white/90 font-semibold">{lightboxImage.caption}</div>
          )}
        </div>
      )}

      {/* Popup Upload Modal (stays right inside MaterialsView) */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-[990] flex items-center justify-center p-3 sm:p-4"
          style={{ background: 'rgba(10, 12, 16, 0.72)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !upBusy) setUploadModalOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="materials-upload-modal-title"
        >
          <div className="dl-modal-panel w-full max-w-xl max-h-[90dvh] overflow-y-auto nice-scroll overflow-hidden">
            <div className="dl-modal-header flex items-start justify-between gap-2 px-4 sm:px-5 py-3.5">
              <div>
                <h3 id="materials-upload-modal-title" className="m-0 text-base font-bold">
                  {isAdmin ? 'მასალის ატვირთვა' : 'პირადი მასალის ატვირთვა'}
                </h3>
                <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  {effectiveUpTrack === 'personal'
                    ? 'თქვენი PDF ფაილები, ფოტოები და კონსპექტები ინახება პირადად თქვენს Google Drive-ში'
                    : 'საჯარო მასალა აიტვირთება არჩეულ სასწავლო განყოფილებაში'}
                </div>
              </div>
              <button
                type="button"
                disabled={upBusy}
                onClick={() => setUploadModalOpen(false)}
                className="ep-btn !p-1.5 min-w-[34px] min-h-[34px]"
                aria-label="დახურვა"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4">

            {/* Google Drive Connection Status Bar */}
            {effectiveUpTrack === 'personal' && (
              <div
                className="rounded-lg p-3 flex flex-wrap items-center justify-between gap-2.5"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {driveAuth?.hasToken
                      ? `Google Drive დაკავშირებულია${driveAuth.email ? ` (${driveAuth.email})` : ''}`
                      : 'Google Drive კავშირი'}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                    {driveAuth?.hasToken
                      ? `საქაღალდე: „${PERSONAL_DRIVE_FOLDER}“ · სერვერი არ იტვირთება`
                      : 'ფაილები შეინახება მხოლოდ თქვენს Google Drive-ში — შედით ანგარიშით ატვირთვისთვის'}
                  </div>
                </div>
                {onConnectDrive && !driveAuth?.hasToken && (
                  <GoogleSignInButton
                    loading={driveConnectBusy}
                    label="Google Drive-ით შესვლა"
                    onClick={handleConnectDriveClick}
                  />
                )}
              </div>
            )}

            {/* Track & Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {onUploadPdfs && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadTab('pdf');
                      setUpFeedback(null);
                    }}
                    className={`ep-btn !py-1.5 !px-3 text-xs ${uploadTab === 'pdf' ? 'primary' : ''}`}
                  >
                    PDF ფაილი
                  </button>
                )}
                {onAddMaterial && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadTab('note');
                      setUpFeedback(null);
                    }}
                    className={`ep-btn !py-1.5 !px-3 text-xs ${uploadTab === 'note' ? 'primary' : ''}`}
                  >
                    კონსპექტი / ფოტო
                  </button>
                )}
              </div>

              {isAdmin ? (
                <select
                  value={upTrack}
                  onChange={(e) => setUpTrack(e.target.value as TrackMode)}
                  className="ep-select !py-1.5 !px-2.5 text-xs font-semibold"
                >
                  <option value="personal">პირადი სივრცე</option>
                  <option value="bssa">ბსსა სტუდენტები</option>
                  <option value="abiturient">აბიტურიენტები</option>
                </select>
              ) : (
                <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  განყოფილება: პირადი სივრცე
                </span>
              )}
            </div>

            {/* Common Subject / Semester Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                  საგანი
                </label>
                <select
                  value={upSubj}
                  onChange={(e) => setUpSubj(e.target.value)}
                  className="ep-select w-full !py-2 text-xs"
                >
                  {upSubjects.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.name} ({s.semester})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                  სემესტრი / ჯგუფი
                </label>
                <select
                  value={upSem}
                  onChange={(e) => setUpSem(e.target.value)}
                  className="ep-select w-full !py-2 text-xs"
                >
                  {upSemesters.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {uploadTab === 'pdf' && onUploadPdfs && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                    თემა / საქაღალდე (სურვილისამებრ)
                  </label>
                  <input
                    type="text"
                    value={upFolder}
                    onChange={(e) => setUpFolder(e.target.value)}
                    placeholder="მაგ: ლექცია 1 ან ფორმულები"
                    className="ep-input w-full !py-2 text-xs"
                  />
                </div>

                <label
                  className={`ep-btn primary ep-oct-btn w-full justify-center inline-flex items-center gap-2 !py-2.5 text-xs font-bold cursor-pointer ${
                    upBusy ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <Upload size={14} />
                  <span>
                    {upBusy
                      ? 'იტვირთება...'
                      : effectiveUpTrack === 'personal' && driveAuth?.hasToken
                      ? 'აირჩიე PDF (აიტვირთება Google Drive-ზე)'
                      : 'აირჩიე PDF ფაილები'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    multiple
                    disabled={upBusy}
                    className="hidden"
                    onChange={async (e) => {
                      const files = e.target.files;
                      if (!files?.length) return;
                      if (effectiveUpTrack === 'personal' && !getDriveAccessToken() && onConnectDrive) {
                        try {
                          await onConnectDrive();
                        } catch {
                          setUpFeedback({
                            kind: 'err',
                            text: 'პირადი PDF-ის ასატვირთად გაიარეთ ავტორიზაცია Google Drive-ით.',
                          });
                          e.target.value = '';
                          return;
                        }
                      }
                      setUpBusy(true);
                      setUpFeedback(null);
                      try {
                        const res = await onUploadPdfs(
                          files,
                          upSubj || upSubjects[0]?.key || 'general',
                          upSem || upSemesters[0] || 'პირადი',
                          upFolder.trim(),
                          effectiveUpTrack
                        );
                        if (res && res.ok === false) {
                          setUpFeedback({
                            kind: 'err',
                            text: res.error || 'PDF-ის ატვირთვა ვერ მოხერხდა.',
                          });
                        } else {
                          setUpFeedback({
                            kind: 'ok',
                            text: res && 'usedDrive' in res && res.usedDrive
                              ? 'PDF წარმატებით აიტვირთა თქვენს Google Drive-ში.'
                              : 'PDF მასალა წარმატებით აიტვირთა.',
                          });
                          setTimeout(() => setUploadModalOpen(false), 750);
                        }
                      } catch (err) {
                        setUpFeedback({
                          kind: 'err',
                          text: err instanceof Error ? err.message : 'PDF-ის ატვირთვა ვერ მოხერხდა.',
                        });
                      } finally {
                        setUpBusy(false);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              </div>
            )}

            {uploadTab === 'note' && onAddMaterial && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                    სათაური *
                  </label>
                  <input
                    type="text"
                    value={upTitle}
                    onChange={(e) => setUpTitle(e.target.value)}
                    placeholder="კონსპექტის ან მასალის სათაური..."
                    className="ep-input w-full !py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                    ტექსტი / განმარტება
                  </label>
                  <textarea
                    rows={4}
                    value={upBody}
                    onChange={(e) => setUpBody(e.target.value)}
                    placeholder="ჩაწერე ფორმულები, კონსპექტი ან შენიშვნა..."
                    className="ep-textarea w-full text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer">
                    <ImageIcon size={14} />
                    <span>{upBusy ? 'იტვირთება...' : 'ფოტოების მიმაგრება'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      multiple
                      disabled={upBusy}
                      className="hidden"
                      onChange={async (e) => {
                        const files = e.target.files;
                        if (!files?.length) return;
                        setUpBusy(true);
                        setUpFeedback(null);
                        try {
                          let token = getDriveAccessToken();
                          if (effectiveUpTrack === 'personal' && !token && onConnectDrive) {
                            try {
                              await onConnectDrive();
                              token = getDriveAccessToken();
                            } catch {
                              // allow fallback if user cancels
                            }
                          }
                          const added: MaterialImageEntry[] = [];
                          for (const file of Array.from(files).slice(0, 6)) {
                            if (token && effectiveUpTrack === 'personal') {
                              const uploaded = await uploadFileToDrive(token, file, {
                                fileName: file.name,
                                mimeType: file.type,
                                folderName: PERSONAL_DRIVE_FOLDER,
                                makePublicReader: false,
                              });
                              added.push({
                                id: 'img_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
                                url: '',
                                name: file.name,
                                caption: file.name.replace(/\.[^.]+$/, ''),
                                driveFileId: uploaded.fileId,
                                driveWebViewLink: uploaded.webViewLink,
                                storageSource: 'drive',
                              });
                            } else {
                              const dataUrl = await readFileAsDataUrl(file);
                              added.push({
                                id: 'img_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
                                url: dataUrl,
                                name: file.name,
                                caption: file.name.replace(/\.[^.]+$/, ''),
                                storageSource: 'local',
                              });
                            }
                          }
                          setUpImages((prev) => [...prev, ...added].slice(0, 10));
                        } catch (err) {
                          setUpFeedback({
                            kind: 'err',
                            text: err instanceof Error ? err.message : 'ფოტოს ატვირთვა ვერ მოხერხდა.',
                          });
                        } finally {
                          setUpBusy(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>

                {upImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {upImages.map((img) => (
                      <div
                        key={img.id}
                        className="relative w-20 rounded-lg overflow-hidden border border-[var(--border)]"
                      >
                        <DriveImage
                          src={img.url}
                          alt={img.caption || ''}
                          driveFileId={img.driveFileId}
                          driveWebViewLink={img.driveWebViewLink}
                          storageSource={img.storageSource}
                          className="w-20 h-14 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setUpImages((p) => p.filter((x) => x.id !== img.id))}
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white border-0 text-[10px] cursor-pointer"
                          aria-label="წაშლა"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={upBusy}
                    onClick={() => setUploadModalOpen(false)}
                    className="ep-btn !py-2 !px-3.5 text-xs"
                  >
                    გაუქმება
                  </button>
                  <button
                    type="button"
                    disabled={upBusy || !upTitle.trim()}
                    onClick={async () => {
                      if (!upTitle.trim()) return;
                      setUpBusy(true);
                      setUpFeedback(null);
                      try {
                        await onAddMaterial(
                          upSubj || upSubjects[0]?.key || 'general',
                          upSem || upSemesters[0] || 'პირადი',
                          upTitle.trim(),
                          upBody.trim(),
                          {
                            targetTrack: effectiveUpTrack,
                            images: upImages.length ? upImages : undefined,
                          }
                        );
                        setUpFeedback({ kind: 'ok', text: 'მასალა შენახულია.' });
                        setTimeout(() => setUploadModalOpen(false), 550);
                      } catch (err) {
                        setUpFeedback({
                          kind: 'err',
                          text: err instanceof Error ? err.message : 'მასალის შენახვა ვერ მოხერხდა.',
                        });
                      } finally {
                        setUpBusy(false);
                      }
                    }}
                    className="ep-btn primary ep-oct-btn !py-2 !px-4 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Upload size={14} />
                    <span>{upBusy ? 'ინახება...' : 'შენახვა'}</span>
                  </button>
                </div>
              </div>
            )}

            {upFeedback && (
              <div
                className="text-xs font-semibold px-3 py-2 rounded-lg"
                style={{
                  background: upFeedback.kind === 'err' ? 'var(--bad-bg)' : 'var(--ok-bg)',
                  color: upFeedback.kind === 'err' ? 'var(--bad)' : 'var(--ok)',
                }}
              >
                {upFeedback.text}
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog before deleting Drive or local materials */}
      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={pendingDelete?.kind === 'pdf' ? 'PDF ფაილის წაშლა' : 'მასალის წაშლა'}
        message={
          pendingDelete
            ? pendingDelete.hasDrive
              ? `დარწმუნებული ხართ, რომ გსურთ „${pendingDelete.label}“-ის წაშლა? ეს ფაილი ასევე წაიშლება თქვენი Google Drive-იდან.`
              : `დარწმუნებული ხართ, რომ გსურთ „${pendingDelete.label}“-ის წაშლა?`
            : ''
        }
        confirmLabel="წაშლა"
        busy={deleteBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleteBusy) setPendingDelete(null);
        }}
      />
    </div>
  );
});

