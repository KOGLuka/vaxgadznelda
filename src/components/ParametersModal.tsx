import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  Box,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  Film,
  Focus,
  FolderCog,
  FolderOpen,
  Globe,
  GraduationCap,
  KeyRound,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Music,
  Palette,
  RefreshCw,
  Save,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Sun,
  SunMoon,
  Target,
  Trash2,
  Upload,
  User,
  UserCog,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { SITE_THEMES, STRICT_ACCENT_PRESETS } from '../data/constants';
import { GEORGIAN_UNIVERSITIES, type UniversityInfo } from '../data/universities';
import type { AutoThemeConfig, ThemeId, TrackMode, UserProfile } from '../types';
import { apiFetch, getApiBaseUrl, setApiBaseUrl } from '../utils/api';
import {
  clearGeminiClientCache,
  getGeminiClientCacheCount,
  getStoredGeminiEconomyMode,
  setStoredGeminiEconomyMode,
} from '../utils/geminiClient';
import type { MemeCategory, MemeEntry } from '../utils/memeStorage';
import type { DriveAuthState } from '../utils/googleDrive';
import { DEFAULT_AUTO_THEME_CONFIG, getInitials, getTrackLabel, isDaytimeNow } from '../utils/platform';
import { GoogleSignInButton } from './GoogleSignInButton';

export type ParamSection = 'account' | 'main' | 'ai' | 'media';

interface ParametersModalProps {
  sb?: SupabaseClient | null;
  isOpen: boolean;
  initialSection?: ParamSection;
  onClose: () => void;
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  strictStaticAccent?: boolean;
  staticAccentColor?: string;
  onUpdateStrictStaticAccent?: (enabled: boolean, color?: string) => void;
  focusMode?: boolean;
  onToggleFocusMode?: (enabled: boolean) => void;
  disable3d?: boolean;
  onToggleDisable3d?: (disabled: boolean) => void;
  autoThemeConfig?: AutoThemeConfig;
  onUpdateAutoThemeConfig?: (config: AutoThemeConfig) => void;
  muted: boolean;
  onToggleMute: () => void;
  // Moved top-bar controls
  onPickMemesFolder: (files: FileList, category?: MemeCategory) => void;
  onPickMusicFolder: (files: FileList) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  memesCount: number;
  cloudMemesCount?: number;
  localMemesCount?: number;
  r2Configured?: boolean;
  supabaseConfigured?: boolean;
  memeEntries?: MemeEntry[];
  onRefreshCloudMemes?: () => Promise<void> | void;
  onUploadMemeToCloudflare?: (
    file: File,
    category: 'right' | 'wrong' | 'any',
    uploadSecret?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onUploadMemeToSupabase?: (
    file: File,
    category: MemeCategory
  ) => Promise<{ ok: boolean; error?: string }>;
  onAddMemeLink?: (
    url: string,
    title: string,
    category: MemeCategory
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteMemeEntry?: (entry: MemeEntry) => Promise<void> | void;
  onServerConfigChanged?: () => void;
  musicCount: number;
  // Account management
  profile: UserProfile;
  track: TrackMode;
  cloudStatus: string;
  isAuthenticated: boolean;
  isAdmin?: boolean;
  canManageContent?: boolean;
  onSwitchToPersonal?: () => void;
  onAdminLogin?: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onAdminLogout?: () => Promise<void> | void;
  onSaveName: (name: string) => Promise<void> | void;
  onUpdateAvatar: (dataUrl: string) => void;
  onUpdateUniversityFaculty?: (meta: {
    universityId: string;
    universityName: string;
    facultyId: string;
    facultyName: string;
  }) => Promise<void> | void;
  onOpenAdminConsole?: () => void;
  onOpenGemini?: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  driveAuth?: DriveAuthState;
  onConnectDrive?: () => Promise<DriveAuthState>;
  onDisconnectDrive?: () => Promise<void>;
  onPublishGlobalCurriculum?: () => Promise<{ ok: boolean; error?: string }>;
  publishedCurriculumUpdatedAt?: string;
  universities?: UniversityInfo[];
}

const SECTIONS: { id: ParamSection; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
  { id: 'account', label: 'ანგარიშის მართვა', icon: <UserCog size={16} /> },
  { id: 'main', label: 'თემები და ხმა', icon: <Sliders size={16} /> },
  { id: 'ai', label: 'Gemini AI პარამეტრები', icon: <Sparkles size={16} /> },
  { id: 'media', label: 'მედია და ბაზა', icon: <FolderCog size={16} /> },
];

export const ParametersModal: React.FC<ParametersModalProps> = ({
  sb,
  isOpen,
  initialSection = 'main',
  onClose,
  theme,
  onSelectTheme,
  strictStaticAccent = false,
  staticAccentColor = '#1b365d',
  onUpdateStrictStaticAccent,
  focusMode = false,
  onToggleFocusMode,
  disable3d = false,
  onToggleDisable3d,
  autoThemeConfig,
  onUpdateAutoThemeConfig,
  muted,
  onToggleMute,
  onPickMemesFolder,
  onPickMusicFolder,
  onExportJson,
  onImportJson,
  memesCount,
  cloudMemesCount = 0,
  localMemesCount = 0,
  r2Configured = false,
  supabaseConfigured = false,
  memeEntries = [],
  onRefreshCloudMemes,
  onUploadMemeToCloudflare,
  onUploadMemeToSupabase,
  onAddMemeLink,
  onDeleteMemeEntry,
  onServerConfigChanged,
  musicCount,
  profile,
  track,
  cloudStatus,
  isAuthenticated,
  isAdmin = false,
  canManageContent = false,
  onSwitchToPersonal,
  onAdminLogin,
  onAdminLogout,
  onSaveName,
  onUpdateAvatar,
  onUpdateUniversityFaculty,
  onOpenAdminConsole,
  onOpenGemini,
  onOpenAuth,
  onLogout,
  driveAuth,
  onConnectDrive,
  onDisconnectDrive,
  onPublishGlobalCurriculum,
  publishedCurriculumUpdatedAt,
  universities = GEORGIAN_UNIVERSITIES,
}) => {
  const [activeSection, setActiveSection] = useState<ParamSection>(initialSection);
  const [driveBusy, setDriveBusy] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [globalSyncMsg, setGlobalSyncMsg] = useState('');
  const [globalSyncBusy, setGlobalSyncBusy] = useState(false);
  const [cloudUploadCat, setCloudUploadCat] = useState<'right' | 'wrong' | 'any'>('right');
  const [cloudUploadMsg, setCloudUploadMsg] = useState('');
  const [cloudUploadBusy, setCloudUploadBusy] = useState(false);
  const [memeLinkUrl, setMemeLinkUrl] = useState('');
  const [memeLinkTitle, setMemeLinkTitle] = useState('');
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [nameSaved, setNameSaved] = useState(false);
  const [uniDraftId, setUniDraftId] = useState(profile.universityId || '');
  const [facDraftId, setFacDraftId] = useState(profile.facultyId || '');
  const [uniSavedMsg, setUniSavedMsg] = useState('');
  const [adminPassDraft, setAdminPassDraft] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminMsg, setAdminMsg] = useState('');
  const [aiEconomyMode, setAiEconomyMode] = useState<boolean>(() => getStoredGeminiEconomyMode());
  const [aiCacheCount, setAiCacheCount] = useState<number>(() => getGeminiClientCacheCount());
  const [aiCacheCleared, setAiCacheCleared] = useState(false);
  const [geminiServerStatus, setGeminiServerStatus] = useState<{
    loading: boolean;
    configured: boolean;
    keyPoolCount: number;
    defaultModel: string;
    fallbackModel: string;
  }>({
    loading: false,
    configured: true,
    keyPoolCount: 1,
    defaultModel: 'gemini-3.1-flash-lite',
    fallbackModel: 'gemini-4-hydrogen',
  });
  const [serverUrlDraft, setServerUrlDraft] = useState(() => getApiBaseUrl());
  const [serverCheckStatus, setServerCheckStatus] = useState<{
    kind: 'idle' | 'checking' | 'ok' | 'err';
    text: string;
  }>({ kind: 'idle', text: '' });
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveSection(initialSection);
      setNameDraft(profile.name);
      setUniDraftId(profile.universityId || '');
      setFacDraftId(profile.facultyId || '');
      setUniSavedMsg('');
      setServerUrlDraft(getApiBaseUrl());
      setServerCheckStatus({ kind: 'idle', text: '' });
      setAdminMsg('');
      setAiEconomyMode(getStoredGeminiEconomyMode());
      setAiCacheCount(getGeminiClientCacheCount());
      setAiCacheCleared(false);
      setGeminiServerStatus((prev) => ({ ...prev, loading: true }));
      apiFetch('/api/gemini/status')
        .then(async (res) => {
          if (!res.ok) return null;
          return res.json();
        })
        .then((data) => {
          if (data && typeof data.configured === 'boolean') {
            setGeminiServerStatus({
              loading: false,
              configured: Boolean(data.configured),
              keyPoolCount: Number(data.keyPoolCount || 0),
              defaultModel: String(data.defaultModel || 'gemini-3.1-flash-lite'),
              fallbackModel: String(data.fallbackModel || 'gemini-4-hydrogen'),
            });
          } else {
            setGeminiServerStatus((prev) => ({ ...prev, loading: false }));
          }
        })
        .catch(() => {
          setGeminiServerStatus((prev) => ({ ...prev, loading: false }));
        });
    }
  }, [isOpen, initialSection, profile.name, profile.universityId, profile.facultyId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onUpdateAvatar(canvas.toDataURL('image/jpeg', 0.85));
        } else if (typeof reader.result === 'string') {
          onUpdateAvatar(reader.result);
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveNameClick = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    await onSaveName(trimmed);
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 1800);
  };

  const handleCheckServer = async (overrideUrl?: string) => {
    const targetRaw = overrideUrl !== undefined ? overrideUrl : serverUrlDraft;
    const saved = setApiBaseUrl(targetRaw);
    setServerUrlDraft(saved);
    setServerCheckStatus({ kind: 'checking', text: 'მოწმდება Cloudflare და Supabase კავშირი...' });

    const parts: string[] = [];
    let hasOk = false;

    // 1. Check Cloudflare Pages Function / Worker / Express Admin API Status & BSSA Auth
    try {
      const [statusRes, bssaRes] = await Promise.all([
        apiFetch('/api/admin/status'),
        apiFetch('/api/auth/bssa/me'),
      ]);
      const ct = statusRes.headers.get('content-type') || '';
      if (statusRes.ok && ct.includes('application/json')) {
        const data = await statusRes.json();
        hasOk = true;
        parts.push(
          `Cloudflare API (${data.runtime || 'worker'}): მზადაა · Gemini AI: ${
            data.geminiConfigured ? 'აქტიურია' : 'Key არ არის'
          } · BSSA: ${
            data.bssaConfigured ? (bssaRes.ok ? 'მზადაა' : 'შეცდომა') : 'BSSA_ACCESS_CODE არ არის'
          } · მიმები: ${Number(data.memesCount ?? 0)} (${data.r2Configured ? 'R2' : data.manifestConfigured ? 'CDN' : 'Server'})`
        );
      } else {
        parts.push(`Cloudflare API: ${statusRes.status} (საჭიროა ადმინის სესია)`);
      }
    } catch {
      parts.push('Cloudflare Worker/Pages: მიუწვდომელია');
    }

    // 2. Check Supabase tables (Chat, DM, Duels, Profiles)
    if (sb) {
      try {
        const [msgRes, dmRes, duelRes, profRes] = await Promise.all([
          sb.from('messages').select('id', { head: true, count: 'exact' }),
          sb.from('direct_messages').select('id', { head: true, count: 'exact' }),
          sb.from('quiz_duels').select('id', { head: true, count: 'exact' }),
          sb.from('student_profiles').select('uid', { head: true, count: 'exact' }),
        ]);
        if (!msgRes.error && !dmRes.error && !duelRes.error && !profRes.error) {
          hasOk = true;
          parts.push('Supabase (ჩატი/DM/დუელი/პროფილები): მზადაა');
        } else {
          parts.push('Supabase: ცხრილების ნაწილი საჭიროებს schema.sql-ის გაშვებას');
        }
      } catch {
        parts.push('Supabase: ვერ დაუკავშირდა');
      }
    }

    onServerConfigChanged?.();

    setServerCheckStatus({
      kind: hasOk ? 'ok' : 'err',
      text: parts.join(' · '),
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="parameters-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[980] flex items-center justify-center p-2 sm:p-5"
          style={{
            background: 'rgba(5, 8, 18, 0.72)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
          }}
        >
          <motion.div
            key="parameters-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="parameters-modal-title"
            initial={{ opacity: 0, scale: 0.91, y: 22 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: 16 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28, mass: 0.75 }}
            onClick={(e) => e.stopPropagation()}
            className="dl-modal-panel w-full max-w-[940px] max-h-[90dvh] flex flex-col overflow-hidden"
            style={{
              color: 'var(--text)',
            }}
          >
            {/* Modal Header */}
            <div
              className="dl-modal-header flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 shrink-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--subj-soft)',
                    color: 'var(--subj-text)',
                    border: '1px solid var(--subj-accent)',
                  }}
                >
                  <Settings size={18} />
                </span>
                <div className="min-w-0">
                  <h2 id="parameters-modal-title" className="m-0 text-base sm:text-lg font-extrabold truncate font-serif-official">
                    სისტემის პარამეტრები
                  </h2>
                  <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                    ანგარიშის მართვა, Gemini AI, თემები, მედია და სასწავლო ბაზა
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="დახურვა"
                className="ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body with Narrow Sidebar + Section Content */}
            <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
              {/* Narrow Sidebar */}
              <nav
                aria-label="პარამეტრების სექციები"
                className="md:w-[215px] shrink-0 p-2.5 md:p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto nice-scroll"
                style={{
                  background: 'var(--sb-bg)',
                  borderBottom: '1px solid var(--border)',
                  borderRight: '1px solid var(--border)',
                }}
              >
                {SECTIONS.filter((sec) => !sec.adminOnly || isAdmin).map((sec) => {
                  const active = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveSection(sec.id)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-left whitespace-nowrap md:whitespace-normal shrink-0 cursor-pointer transition-all min-h-[42px]"
                      style={{
                        background: active ? 'var(--subj-soft)' : 'transparent',
                        color: active ? 'var(--subj-text)' : 'var(--text)',
                        border: active
                          ? '1px solid var(--subj-accent)'
                          : '1px solid transparent',
                      }}
                    >
                      <span className="shrink-0">{sec.icon}</span>
                      <span className="leading-tight">{sec.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Main Content Area */}
              <div className="flex-1 min-h-0 overflow-y-auto nice-scroll p-4 sm:p-5 space-y-4">
                {/* 1. ანგარიშის მართვა */}
                {activeSection === 'account' && (
                  <div className="space-y-4">
                    <div className="settings-section !mb-0">
                      <div className="font-bold text-base mb-1 flex items-center gap-2">
                        <User size={16} style={{ color: 'var(--subj-accent)' }} />
                        <span>სტუდენტის ანგარიშის მართვა</span>
                      </div>
                      <div className="sub mb-4">
                        შეცვალე პროფილის ფოტო, სახელი და მართე ღრუბლოვანი სინქრონიზაცია
                      </div>

                      <div
                        className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 rounded-xl mb-4"
                        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                      >
                        <div className="relative shrink-0">
                          {profile.avatarUrl ? (
                            <img
                              src={profile.avatarUrl}
                              alt={profile.name}
                              className="w-16 h-16 rounded-full object-cover border-2"
                              style={{ borderColor: 'var(--subj-accent)' }}
                            />
                          ) : (
                            <div
                              className="w-16 h-16 rounded-full flex items-center justify-center font-extrabold text-lg border-2"
                              style={{
                                background: 'var(--subj-soft)',
                                color: 'var(--subj-text)',
                                borderColor: 'var(--subj-accent)',
                              }}
                            >
                              {getInitials(profile.name)}
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="font-bold text-sm truncate">{profile.name}</div>
                          <div className="text-xs truncate flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                            <span>{profile.email || 'ლოკალური პროფილი'} ·</span>
                            <span className="inline-flex items-center gap-1">
                              {track === 'bssa' ? (
                                <GraduationCap size={13} />
                              ) : track === 'personal' ? (
                                <User size={13} />
                              ) : (
                                <UserCog size={13} />
                              )}
                              <span>{getTrackLabel(track)}</span>
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => avatarInputRef.current?.click()}
                              className="ep-btn !py-1.5 !px-3 text-xs min-h-[36px] flex items-center gap-1.5"
                            >
                              <Camera size={14} />
                              <span>ფოტოს შეცვლა</span>
                            </button>
                            {profile.avatarUrl && (
                              <button
                                type="button"
                                onClick={() => onUpdateAvatar('')}
                                className="ep-btn danger-btn !py-1.5 !px-3 text-xs min-h-[36px] flex items-center gap-1.5"
                              >
                                <Trash2 size={14} />
                                <span>ფოტოს წაშლა</span>
                              </button>
                            )}
                          </div>
                          <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handlePhotoUpload}
                          />
                        </div>
                      </div>

                      <div className="space-y-2 mb-4">
                        <label className="block text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                          სტუდენტის სახელი
                        </label>
                        <div className="flex gap-2 flex-wrap">
                          <input
                            type="text"
                            value={nameDraft}
                            onChange={(e) => setNameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveNameClick();
                            }}
                            placeholder="შეიყვანე სახელი…"
                            className="ep-input flex-1 min-w-[180px]"
                          />
                          <button
                            type="button"
                            onClick={handleSaveNameClick}
                            className="ep-btn primary ep-oct-btn inline-flex items-center gap-1.5"
                          >
                            {nameSaved ? <CheckCircle2 size={14} /> : <Save size={14} />}
                            <span>{nameSaved ? 'შენახულია' : 'სახელის შენახვა'}</span>
                          </button>
                        </div>
                      </div>

                      {onUpdateUniversityFaculty && (
                        <div
                          className="space-y-2 mb-4 p-3 rounded-xl"
                          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                        >
                          <div className="text-xs font-bold flex items-center gap-1.5">
                            <Building2 size={14} style={{ color: 'var(--subj-accent)' }} />
                            <span>უნივერსიტეტი და ფაკულტეტი</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={uniDraftId}
                              onChange={(e) => {
                                setUniDraftId(e.target.value);
                                setFacDraftId('');
                              }}
                              className="ep-select text-xs"
                            >
                              <option value="">აირჩიე უნივერსიტეტი…</option>
                              {universities.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.shortName} — {u.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={facDraftId}
                              onChange={(e) => setFacDraftId(e.target.value)}
                              disabled={!uniDraftId}
                              className="ep-select text-xs"
                            >
                              <option value="">აირჩიე ფაკულტეტი…</option>
                              {(
                                universities.find((u) => u.id === uniDraftId)?.faculties ||
                                []
                              ).map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.name} ({f.places} ადგილი)
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                              გამოიყენება ფაკულტეტელების შემოთავაზებისა და კომენტარებისთვის.
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                const uni = universities.find((u) => u.id === uniDraftId);
                                const fac = uni?.faculties.find((f) => f.id === facDraftId);
                                await onUpdateUniversityFaculty({
                                  universityId: uni?.id || '',
                                  universityName: uni?.name || '',
                                  facultyId: fac?.id || '',
                                  facultyName: fac?.name || '',
                                });
                                  setUniSavedMsg('შენახულია!');
                                  setTimeout(() => setUniSavedMsg(''), 3000);
                                }}
                                className="ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5"
                              >
                                {uniSavedMsg && <CheckCircle2 size={13} style={{ color: 'var(--ok)' }} />}
                                <span>{uniSavedMsg || 'ფაკულტეტის შენახვა'}</span>
                              </button>
                          </div>
                        </div>
                      )}

                      <div className="settings-row-item">
                        <div>
                          <div className="text-sm font-bold">სინქრონიზაციის სტატუსი</div>
                          <div className="text-xs" style={{ color: 'var(--muted)' }}>
                            {cloudStatus}
                          </div>
                        </div>
                        {isAuthenticated ? (
                          <button
                            type="button"
                            onClick={onLogout}
                            className="ep-btn danger-btn !py-2 !px-3.5 text-xs flex items-center gap-1.5"
                          >
                            <LogOut size={15} />
                            <span>გასვლა</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenAuth();
                            }}
                            className="ep-btn primary ep-oct-btn !py-2 !px-3.5 text-xs flex items-center gap-1.5"
                          >
                            <LogIn size={15} />
                            <span>შესვლა / რეგისტრაცია</span>
                          </button>
                        )}
                      </div>

                      {/* Google Drive Storage Connection */}
                      {(onConnectDrive || onDisconnectDrive) && (
                        <div className="settings-row-item mt-3">
                          <div className="min-w-0">
                            <div className="text-sm font-bold">Google Drive საცავი</div>
                            <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                              {driveAuth?.hasToken
                                ? `დაკავშირებულია: ${driveAuth.email || driveAuth.displayName || 'Google ანგარიში'}`
                                : 'დააკავშირე Google Drive პირადი მასალების, ფოტოებისა და PDF ფაილების შესანახად'}
                            </div>
                          </div>
                          {driveAuth?.hasToken ? (
                            onDisconnectDrive && (
                              <button
                                type="button"
                                disabled={driveBusy}
                                onClick={async () => {
                                  setDriveBusy(true);
                                  try {
                                    await onDisconnectDrive();
                                  } finally {
                                    setDriveBusy(false);
                                  }
                                }}
                                className="ep-btn danger-btn !py-2 !px-3.5 text-xs"
                              >
                                გამორთვა
                              </button>
                            )
                          ) : (
                            onConnectDrive && (
                              <GoogleSignInButton
                                loading={driveBusy}
                                label="Google Drive-ით შესვლა"
                                onClick={async () => {
                                  setDriveBusy(true);
                                  try {
                                    await onConnectDrive();
                                  } catch {
                                    // cancelled
                                  } finally {
                                    setDriveBusy(false);
                                  }
                                }}
                              />
                            )
                          )}
                        </div>
                      )}

                      {/* Admin Role Unlock / Lock */}
                      {(onAdminLogin || onAdminLogout) && (
                        <div
                          className="mt-4 pt-4 space-y-2.5"
                          style={{ borderTop: '1px solid var(--border)' }}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div>
                              <div className="text-sm font-bold flex items-center gap-1.5">
                                <Shield size={15} style={{ color: 'var(--subj-accent)' }} />
                                <span>ადმინისტრატორის / დეველოპერის წვდომა</span>
                              </div>
                              <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                                {isAdmin
                                  ? 'ადმინისტრაციული რეჟიმი აქტიურია — ბსსა/აბიტურიენტების საჯარო ბაზა, ბიბლიოთეკა და ანალიტიკა გახსნილია.'
                                  : 'მხოლოდ საერთო სასწავლო ბაზისა და სტუდენტთა კონტროლისთვის. ჩვეულებრივ მომხმარებლებსა და Gemini AI-ზე კოდი არ არის საჭირო.'}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {isAdmin && onOpenAdminConsole && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onOpenAdminConsole();
                                  }}
                                  className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs min-h-[36px] inline-flex items-center gap-1.5"
                                >
                                  <Shield size={14} />
                                  <span>ადმინ-კონსოლი და ანალიტიკა</span>
                                </button>
                              )}
                              {isAdmin && onAdminLogout && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onAdminLogout();
                                    setAdminMsg('');
                                  }}
                                  className="ep-btn danger-btn !py-1.5 !px-3 text-xs min-h-[36px]"
                                >
                                  ადმინ-რეჟიმიდან გასვლა
                                </button>
                              )}
                            </div>
                          </div>

                          {!isAdmin && onAdminLogin && (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const code = adminPassDraft.trim();
                                if (!code || adminBusy) return;
                                setAdminBusy(true);
                                setAdminMsg('');
                                const res = await onAdminLogin(code);
                                setAdminBusy(false);
                                if (res.ok) {
                                  setAdminPassDraft('');
                                  setAdminMsg('ადმინისტრატორის სტატუსი გააქტიურდა.');
                                } else {
                                  setAdminMsg(`შეცდომა: ${res.error || 'ადმინისტრაციული კოდი არასწორია.'}`);
                                }
                              }}
                              className="flex flex-wrap gap-2"
                            >
                              <input
                                type="password"
                                value={adminPassDraft}
                                onChange={(e) => setAdminPassDraft(e.target.value)}
                                placeholder="ადმინისტრატორის წვდომის კოდი…"
                                className="ep-input flex-1 min-w-[180px] text-xs"
                              />
                              <button
                                type="submit"
                                disabled={adminBusy || !adminPassDraft.trim()}
                                className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs min-h-[38px] disabled:opacity-50"
                              >
                                {adminBusy ? 'მოწმდება…' : 'დადასტურება'}
                              </button>
                            </form>
                          )}
                          {adminMsg && (
                            <div
                              className="text-xs font-semibold"
                              style={{
                                color: adminMsg.startsWith('შეცდომა') ? 'var(--bad)' : 'var(--ok)',
                              }}
                            >
                              {adminMsg}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 2. მთავარი პარამეტრები */}
                {activeSection === 'main' && (
                  <div className="space-y-4">
                    <div className="settings-section !mb-0">
                      <div className="font-bold text-base flex items-center gap-2">
                        <Palette size={16} style={{ color: 'var(--subj-accent)' }} />
                        <span>საიტის თემის არჩევა</span>
                      </div>
                      <div className="sub">აირჩიე სასურველი ფერთა პალიტრა მთელი პლატფორმისთვის</div>
                      <div className="theme-grid">
                        {SITE_THEMES.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            className={`theme-card ${theme === t.id ? 'active' : ''}`}
                            onClick={() => onSelectTheme(t.id)}
                          >
                            <div className="flex justify-between items-center w-full gap-1">
                              <strong className="text-sm">{t.name}</strong>
                              {theme === t.id && (
                                <span
                                  className="text-xs font-bold inline-flex items-center gap-1"
                                  style={{ color: 'var(--subj-text)' }}
                                >
                                  <Check size={12} />
                                  <span>აქტიური</span>
                                </span>
                              )}
                            </div>
                            <div className="text-xs" style={{ color: 'var(--muted)' }}>
                              {t.desc}
                            </div>
                            <div className="theme-preview-dots">
                              {t.dots.map((c) => (
                                <span key={c} className="theme-dot" style={{ background: c }} />
                              ))}
                            </div>
                          </button>
                        ))}
                      </div>

                      {onUpdateAutoThemeConfig && (() => {
                        const cfg = autoThemeConfig || DEFAULT_AUTO_THEME_CONFIG;
                        const isDay = isDaytimeNow(cfg);
                        const dayChoices = SITE_THEMES.filter(
                          (t) => t.id === 'daylight' || t.id === 'warm-paper' || t.id === 'gov-strict'
                        );
                        const nightChoices = SITE_THEMES.filter(
                          (t) =>
                            t.id === 'midnight' ||
                            t.id === 'nord' ||
                            t.id === 'oled' ||
                            t.id === 'gov-dark'
                        );

                        return (
                          <div
                            className="mt-4 pt-3.5 space-y-3"
                            style={{ borderTop: '1px solid var(--border)' }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="text-sm font-bold flex items-center gap-1.5">
                                  <SunMoon size={15} style={{ color: 'var(--subj-accent)' }} />
                                  <span>დღე/ღამის ავტომატური თემა</span>
                                </div>
                                <div className="text-xs" style={{ color: 'var(--muted)' }}>
                                  {cfg.enabled
                                    ? `ჩართულია (${String(cfg.dayStartHour).padStart(2, '0')}:00–${String(cfg.nightStartHour).padStart(2, '0')}:00 დღის თემა · ახლა ${isDay ? 'დღის' : 'ღამის'} რეჟიმია)`
                                    : 'გათიშულია — გამოიყენება ხელით არჩეული თემა'}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateAutoThemeConfig({
                                    ...cfg,
                                    enabled: !cfg.enabled,
                                  })
                                }
                                className={`ep-btn !py-2 !px-3.5 text-xs font-bold min-h-[36px] inline-flex items-center gap-1.5 ${
                                  cfg.enabled ? 'active' : ''
                                }`}
                              >
                                {cfg.enabled && <Check size={13} />}
                                <span>{cfg.enabled ? 'ავტო-თემა: ჩართული' : 'ავტო-თემა: გათიშული'}</span>
                              </button>
                            </div>

                            {cfg.enabled && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div
                                  className="rounded-xl p-2.5 space-y-1.5"
                                  style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                                >
                                  <div className="text-xs font-bold flex items-center gap-1.5">
                                    <Sun size={13} style={{ color: 'var(--subj-accent)' }} />
                                    <span>დღის თემა ({String(cfg.dayStartHour).padStart(2, '0')}:00-დან)</span>
                                  </div>
                                  <div className="flex gap-2">
                                    <select
                                      value={cfg.dayTheme}
                                      onChange={(e) =>
                                        onUpdateAutoThemeConfig({
                                          ...cfg,
                                          dayTheme: e.target.value as ThemeId,
                                        })
                                      }
                                      className="ep-select flex-1 !py-1.5 text-xs"
                                    >
                                      {dayChoices.map((d) => (
                                        <option key={d.id} value={d.id}>
                                          {d.name}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={cfg.dayStartHour}
                                      onChange={(e) =>
                                        onUpdateAutoThemeConfig({
                                          ...cfg,
                                          dayStartHour: Number(e.target.value),
                                        })
                                      }
                                      className="ep-select !py-1.5 text-xs tabular-nums"
                                    >
                                      {[5, 6, 7, 8, 9, 10].map((h) => (
                                        <option key={h} value={h}>
                                          {String(h).padStart(2, '0')}:00
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                <div
                                  className="rounded-xl p-2.5 space-y-1.5"
                                  style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                                >
                                  <div className="text-xs font-bold flex items-center gap-1.5">
                                    <Moon size={13} style={{ color: 'var(--subj-accent)' }} />
                                    <span>ღამის თემა ({String(cfg.nightStartHour).padStart(2, '0')}:00-დან)</span>
                                  </div>
                                  <div className="flex gap-2">
                                    <select
                                      value={cfg.nightTheme}
                                      onChange={(e) =>
                                        onUpdateAutoThemeConfig({
                                          ...cfg,
                                          nightTheme: e.target.value as ThemeId,
                                        })
                                      }
                                      className="ep-select flex-1 !py-1.5 text-xs"
                                    >
                                      {nightChoices.map((n) => (
                                        <option key={n.id} value={n.id}>
                                          {n.name}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={cfg.nightStartHour}
                                      onChange={(e) =>
                                        onUpdateAutoThemeConfig({
                                          ...cfg,
                                          nightStartHour: Number(e.target.value),
                                        })
                                      }
                                      className="ep-select !py-1.5 text-xs tabular-nums"
                                    >
                                      {[17, 18, 19, 20, 21, 22].map((h) => (
                                        <option key={h} value={h}>
                                          {String(h).padStart(2, '0')}:00
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      {onUpdateStrictStaticAccent && (
                        <div
                          className="mt-4 pt-3.5 space-y-2.5"
                          style={{ borderTop: '1px solid var(--border)' }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold flex items-center gap-1.5">
                                <Target size={15} style={{ color: 'var(--subj-accent)' }} />
                                <span>აქცენტის ფერის არჩევა</span>
                              </div>
                              <div className="text-xs" style={{ color: 'var(--muted)' }}>
                                {strictStaticAccent
                                  ? 'არჩეული ფერი ფიქსირებულია მთელ საიტზე — საგნების შეცვლისას არ იცვლება'
                                  : 'ამჟამად ავტომატურია (იცვლება არჩეული საგნის მიხედვით) — აირჩიე ფერი ფიქსაციისთვის'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateStrictStaticAccent(!strictStaticAccent, staticAccentColor)
                              }
                              className={`ep-btn !py-2 !px-3.5 text-xs font-bold min-h-[36px] inline-flex items-center gap-1.5 ${
                                strictStaticAccent ? 'active' : ''
                              }`}
                            >
                              {strictStaticAccent && <Check size={13} />}
                              <span>{strictStaticAccent ? 'ფიქსირებული ფერი' : 'ავტო: საგნის ფერით'}</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {STRICT_ACCENT_PRESETS.map((p) => {
                              const isPicked = strictStaticAccent && staticAccentColor === p.color;
                              return (
                                <button
                                  key={p.color}
                                  type="button"
                                  onClick={() => onUpdateStrictStaticAccent(true, p.color)}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border"
                                  style={{
                                    background: isPicked ? 'var(--subj-soft)' : 'var(--card)',
                                    borderColor: isPicked ? p.color : 'var(--border)',
                                    color: 'var(--text)',
                                  }}
                                >
                                  <span
                                    className="w-3 h-3 rounded-sm shrink-0"
                                    style={{ background: p.color }}
                                  />
                                  <span>{p.label}</span>
                                </button>
                              );
                            })}
                            <input
                              type="color"
                              value={staticAccentColor}
                              onChange={(e) => onUpdateStrictStaticAccent(true, e.target.value)}
                              title="სხვა ფერის არჩევა"
                              className="w-8 h-8 rounded border border-[var(--border)] bg-transparent cursor-pointer p-0"
                            />
                          </div>
                        </div>
                      )}

                      {onToggleFocusMode && (
                        <div
                          className="mt-4 pt-3.5 flex flex-wrap items-center justify-between gap-2"
                          style={{ borderTop: '1px solid var(--border)' }}
                        >
                          <div>
                            <div className="text-sm font-bold flex items-center gap-1.5">
                              <Focus size={15} style={{ color: 'var(--subj-accent)' }} />
                              <span>ფოკუსის რეჟიმი (Focus Mode)</span>
                            </div>
                            <div className="text-xs" style={{ color: 'var(--muted)' }}>
                              {focusMode
                                ? 'აქტიურია — მეტი თავისუფალი სივრცე, მკაცრი მარტივი ფერები და ნაკლები ღილაკები'
                                : 'სტანდარტული რეჟიმი — სრული პანელები და დამატებითი ინსტრუმენტები'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleFocusMode(!focusMode)}
                            className={`ep-btn !py-2 !px-3.5 text-xs font-bold min-h-[36px] inline-flex items-center gap-1.5 ${
                              focusMode ? 'active' : ''
                            }`}
                          >
                            {focusMode && <Check size={13} />}
                            <span>{focusMode ? 'Focus Mode: ჩართული' : 'Focus Mode: გათიშული'}</span>
                          </button>
                        </div>
                      )}

                      {onToggleDisable3d && (
                        <div
                          className="mt-4 pt-3.5 flex flex-wrap items-center justify-between gap-2"
                          style={{ borderTop: '1px solid var(--border)' }}
                        >
                          <div>
                            <div className="text-sm font-bold flex items-center gap-1.5">
                              <Box size={15} style={{ color: 'var(--subj-accent)' }} />
                              <span>3D ინტერფეისის გათიშვა (გაბრტყელება)</span>
                            </div>
                            <div className="text-xs" style={{ color: 'var(--muted)' }}>
                              {disable3d
                                ? 'გაბრტყელებულია (2D) — გამორთულია დახრა და ბუნდოვანება, უფრო სწრაფი წარმადობა'
                                : 'ჩართულია 3D ეფექტი — მაუსზე მოძრავი სივრცული ფანჯარა'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleDisable3d(!disable3d)}
                            className={`ep-btn !py-2 !px-3.5 text-xs font-bold min-h-[36px] inline-flex items-center gap-1.5 ${
                              disable3d ? 'active' : ''
                            }`}
                          >
                            {disable3d && <Check size={13} />}
                            <span>{disable3d ? 'გაბრტყელებულია (3D გათიშულია)' : '3D გათიშვა / გაბრტყელება'}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="settings-section !mb-0">
                      <div className="font-bold text-base flex items-center gap-2">
                        <Volume2 size={16} style={{ color: 'var(--subj-accent)' }} />
                        <span>ხმა და ზოგადი ქცევა</span>
                      </div>
                      <div className="settings-row-item">
                        <div>
                          <div className="text-sm font-semibold">მიმების და ვიდეოების ხმა</div>
                          <div className="text-xs" style={{ color: 'var(--muted)' }}>
                            {muted ? 'ამჟამად გათიშულია' : 'ამჟამად ჩართულია'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onToggleMute}
                          className={`ep-btn !py-2 !px-3.5 text-xs flex items-center gap-1.5 ${
                            !muted ? 'active' : ''
                          }`}
                        >
                          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                          <span>{muted ? 'ხმა: გათიშული' : 'ხმა: ჩართული'}</span>
                        </button>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="settings-section !mb-0">
                        <div className="font-bold text-base flex items-center gap-2">
                          <Globe size={16} style={{ color: 'var(--subj-accent)' }} />
                          <span>Cloudflare სერვერის პარამეტრები</span>
                        </div>
                        <div className="sub mb-3">
                          ჩატი, DM ინბოქსი, მეგობრები და ბიბლიოთეკა პირდაპირ Supabase-ზე მუშაობს, ხოლო Gemini AI და BSSA/Admin ავტორიზაცია — სერვერულ /api/* მარშრუტებზე. ცალკე Worker-ის გამოყენებისას მიუთითე Worker-ის URL.
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="url"
                            value={serverUrlDraft}
                            onChange={(e) => setServerUrlDraft(e.target.value)}
                            placeholder="https://your-worker.your-subdomain.workers.dev (ცარიელი = მიმდინარე სერვერი)"
                            className="ep-input flex-1 min-w-[220px] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleCheckServer()}
                            className="ep-btn primary ep-oct-btn !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
                          >
                            <RefreshCw size={14} />
                            <span>შენახვა და შემოწმება</span>
                          </button>
                          {serverUrlDraft && (
                            <button
                              type="button"
                              onClick={() => handleCheckServer('')}
                              className="ep-btn !py-2 !px-3 text-xs"
                            >
                              გასუფთავება
                            </button>
                          )}
                        </div>
                        {serverCheckStatus.kind !== 'idle' && (
                          <div
                            className="mt-2.5 text-xs font-semibold flex items-center gap-1.5"
                            style={{
                              color:
                                serverCheckStatus.kind === 'ok'
                                  ? 'var(--ok)'
                                  : serverCheckStatus.kind === 'err'
                                  ? 'var(--bad)'
                                  : 'var(--muted)',
                            }}
                          >
                            {serverCheckStatus.kind === 'ok' && <CheckCircle2 size={14} />}
                            <span>{serverCheckStatus.text}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Gemini AI პარამეტრები (ყველა ჩვეულებრივი მომხმარებლისთვის) */}
                {activeSection === 'ai' && (
                  <div className="space-y-4">
                    <div className="settings-section !mb-0 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-base flex items-center gap-2">
                            <Sparkles size={16} style={{ color: 'var(--subj-accent)' }} />
                            <span>Gemini AI ასისტენტი (ყველა მომხმარებლისთვის)</span>
                          </div>
                          <div className="sub">
                            მართე შენი AI რეპეტიტორის რეჟიმი და ადგილობრივი ახსნების ქეში.
                          </div>
                        </div>
                        {onOpenGemini && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenGemini();
                            }}
                            className="ep-btn primary ep-oct-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Sparkles size={14} />
                            <span>ასისტენტის გახსნა (Alt+G)</span>
                          </button>
                        )}
                      </div>

                      <div className="settings-row-item">
                        <div>
                          <div className="text-sm font-bold flex items-center gap-1.5">
                            <KeyRound size={14} style={{ color: 'var(--subj-accent)' }} />
                            <span>სერვერული AI სტატუსი და წვდომა</span>
                          </div>
                          <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--muted)' }}>
                            {geminiServerStatus.loading
                              ? 'მოწმდება სერვერული კავშირი...'
                              : geminiServerStatus.configured
                              ? `აქტიურია ყველა მომხმარებლისთვის (უფასო კასკადი: ${geminiServerStatus.defaultModel} → ${geminiServerStatus.fallbackModel})`
                              : 'სერვერის გასაღები (GEMINI_API_KEY) დასამატებელია Settings > Secrets პანელში.'}
                          </div>
                        </div>
                        <span
                          className="text-xs font-extrabold whitespace-nowrap"
                          style={{
                            color: geminiServerStatus.configured ? 'var(--ok)' : 'var(--warn)',
                          }}
                        >
                          {geminiServerStatus.configured ? 'მზადაა' : 'საჭიროებს Secrets'}
                        </span>
                      </div>

                      <div className="settings-row-item">
                        <div>
                          <div className="text-sm font-bold">ეკონომიური უფასო რეჟიმი (Flash Lite)</div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                            {aiEconomyMode
                              ? 'ჩართულია — იყენებს სწრაფ Flash Lite მოდელს მეტი დღიური ლიმიტისთვის.'
                              : 'გამორთულია — იყენებს სტანდარტულ Gemini 4 Hydrogen-ს დეტალური ახსნებისთვის.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !aiEconomyMode;
                            setAiEconomyMode(next);
                            setStoredGeminiEconomyMode(next);
                          }}
                          className={`ep-btn !py-2 !px-3.5 text-xs font-bold ${
                            aiEconomyMode ? 'active' : ''
                          }`}
                        >
                          {aiEconomyMode ? 'Lite: ჩართული' : 'სტანდარტული რეჟიმი'}
                        </button>
                      </div>

                      <div className="settings-row-item">
                        <div>
                          <div className="text-sm font-bold flex items-center gap-1.5">
                            <Database size={14} style={{ color: 'var(--subj-accent)' }} />
                            <span>ადგილობრივი AI განმარტებების ქეში</span>
                          </div>
                          <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--muted)' }}>
                            ბრაუზერში შენახულია {aiCacheCount} განმარტება (იზოგავს AI ლიმიტს განმეორებით კითხვებზე).
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={aiCacheCount === 0}
                          onClick={() => {
                            clearGeminiClientCache();
                            setAiCacheCount(0);
                            setAiCacheCleared(true);
                            setTimeout(() => setAiCacheCleared(false), 2200);
                          }}
                          className="ep-btn !py-2 !px-3.5 text-xs font-bold disabled:opacity-45"
                        >
                          {aiCacheCleared ? 'გასუფთავდა' : 'ქეშის გასუფთავება'}
                        </button>
                      </div>

                      <div
                        className="rounded-xl p-3 text-xs leading-relaxed"
                        style={{
                          background: 'var(--card)',
                          border: '1px solid var(--border)',
                          color: 'var(--muted)',
                        }}
                      >
                        <strong style={{ color: 'var(--text)' }}>API გასაღების შესახებ:</strong>{' '}
                        ჩვეულებრივ მომხმარებლებს პერსონალური API გასაღების შეყვანა არ სჭირდებათ — Gemini AI მუშაობს უშუალოდ სერვერული პროქსით (<code className="font-mono">/api/gemini/*</code>), ხოლო გასაღები (<code className="font-mono">GEMINI_API_KEY</code>) იმართება ცენტრალურად <strong>Settings &gt; Secrets</strong> პანელიდან.
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. მედია და ბაზა */}
                {activeSection === 'media' && (
                  <div className="space-y-4">
                    {isAdmin ? (
                      <div className="settings-section !mb-0 space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div>
                            <div className="font-bold text-base flex items-center gap-2">
                              <Cloud size={16} style={{ color: 'var(--subj-accent)' }} />
                              <span>უფასო Cloud მიმების საცავი (ბარათის გარეშე)</span>
                            </div>
                            <div className="sub">
                              ვიდეოები იტვირთება უფასოდ Supabase Storage-ში ან HTTPS ბმულით და ჩანს ყველა მომხმარებელთან ({cloudMemesCount} Cloud · {localMemesCount} IndexedDB)
                            </div>
                          </div>
                          {onRefreshCloudMemes && (
                            <button
                              type="button"
                              onClick={() => onRefreshCloudMemes()}
                              className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                            >
                              <RefreshCw size={13} />
                              <span>განახლება</span>
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 items-center">
                          <select
                            value={cloudUploadCat}
                            onChange={(e) =>
                              setCloudUploadCat(e.target.value as 'right' | 'wrong' | 'any')
                            }
                            className="ep-select !py-1.5 !px-2.5 text-xs min-h-[36px]"
                          >
                            <option value="right">სწორი პასუხი (right)</option>
                            <option value="wrong">არასწორი პასუხი (wrong)</option>
                            <option value="any">ზოგადი (any)</option>
                          </select>

                          {onUploadMemeToSupabase && (
                            <label className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs min-h-[36px] cursor-pointer inline-flex items-center gap-1.5">
                              {cloudUploadBusy ? <Loader2 size={13} className="animate-spin" /> : <Cloud size={13} />}
                              <span>
                                {cloudUploadBusy
                                  ? 'იტვირთება...'
                                  : supabaseConfigured
                                  ? 'Supabase-ზე უფასო ატვირთვა'
                                  : 'Supabase არ არის'}
                              </span>
                              <input
                                type="file"
                                className="hidden"
                                disabled={cloudUploadBusy || !supabaseConfigured}
                                accept="video/*,.mp4,.webm,.mov,.m4v,.mkv,.gif"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  setCloudUploadBusy(true);
                                  setCloudUploadMsg('იტვირთება Supabase Storage-ში...');
                                  const res = await onUploadMemeToSupabase(file, cloudUploadCat);
                                  setCloudUploadBusy(false);
                                  setCloudUploadMsg(
                                    res.ok
                                      ? 'ვიდეო აიტვირთა უფასოდ Supabase-ზე!'
                                      : `შეცდომა: ${res.error || 'ატვირთვა ვერ მოხერხდა.'}`
                                  );
                                }}
                              />
                            </label>
                          )}

                          {onUploadMemeToCloudflare && r2Configured && (
                            <label className="ep-btn !py-1.5 !px-3 text-xs min-h-[36px] cursor-pointer inline-flex items-center gap-1.5">
                              <Cloud size={13} />
                              <span>R2-ზე ატვირთვა</span>
                              <input
                                type="file"
                                className="hidden"
                                disabled={cloudUploadBusy}
                                accept="video/*,.mp4,.webm,.mov,.m4v,.mkv,.gif"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  setCloudUploadBusy(true);
                                  setCloudUploadMsg('იტვირთება Cloudflare R2-ზე...');
                                  const res = await onUploadMemeToCloudflare(file, cloudUploadCat);
                                  setCloudUploadBusy(false);
                                  setCloudUploadMsg(
                                    res.ok
                                      ? 'ვიდეო აიტვირთა R2-ზე!'
                                      : `შეცდომა: ${res.error || 'ატვირთვა ვერ მოხერხდა.'}`
                                  );
                                }}
                              />
                            </label>
                          )}
                        </div>

                        {onAddMemeLink && (
                          <div
                            className="p-2.5 rounded-xl space-y-2"
                            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                          >
                            <div className="text-xs font-bold flex items-center gap-1.5">
                              <Link2 size={13} style={{ color: 'var(--subj-accent)' }} />
                              <span>ან დაამატე უფასო პირდაპირი HTTPS ვიდეო ბმული (Catbox.moe, GitHub Raw, Dropbox ?raw=1, .mp4)</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <input
                                type="url"
                                value={memeLinkUrl}
                                onChange={(e) => setMemeLinkUrl(e.target.value)}
                                placeholder="https://files.catbox.moe/example.mp4"
                                className="ep-input flex-1 min-w-[180px] text-xs"
                              />
                              <input
                                type="text"
                                value={memeLinkTitle}
                                onChange={(e) => setMemeLinkTitle(e.target.value)}
                                placeholder="სათაური (არასავალდებულო)"
                                className="ep-input w-[160px] text-xs"
                              />
                              <button
                                type="button"
                                disabled={cloudUploadBusy || !memeLinkUrl.trim()}
                                onClick={async () => {
                                  setCloudUploadBusy(true);
                                  setCloudUploadMsg('ემატება ვიდეო ბმული...');
                                  const res = await onAddMemeLink(
                                    memeLinkUrl,
                                    memeLinkTitle,
                                    cloudUploadCat
                                  );
                                  setCloudUploadBusy(false);
                                  if (res.ok) {
                                    setMemeLinkUrl('');
                                    setMemeLinkTitle('');
                                    setCloudUploadMsg('ვიდეო ბმული დაემატა!');
                                  } else {
                                    setCloudUploadMsg(`შეცდომა: ${res.error || 'დამატება ვერ მოხერხდა.'}`);
                                  }
                                }}
                                className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs disabled:opacity-50"
                              >
                                დამატება
                              </button>
                            </div>
                          </div>
                        )}

                        {cloudUploadMsg && (
                          <div
                            className="text-xs font-semibold flex items-center gap-1.5"
                            style={{
                              color: cloudUploadMsg.startsWith('შეცდომა:')
                                ? 'var(--bad)'
                                : 'var(--subj-text)',
                            }}
                          >
                            {cloudUploadMsg.startsWith('შეცდომა:') && <AlertTriangle size={13} />}
                            <span>{cloudUploadMsg}</span>
                          </div>
                        )}

                        {memeEntries.length > 0 && (
                          <div
                            className="p-2.5 rounded-xl space-y-1.5 max-h-[160px] overflow-y-auto nice-scroll"
                            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                          >
                            <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                              დამატებული მიმ-ვიდეოები ({memeEntries.length})
                            </div>
                            {memeEntries.map((m) => (
                              <div
                                key={m.id}
                                className="flex items-center justify-between gap-2 text-xs py-1"
                                style={{ borderBottom: '1px solid var(--border)' }}
                              >
                                <span className="truncate inline-flex items-center gap-1.5">
                                  {m.category === 'right' ? (
                                    <CheckCircle2 size={13} style={{ color: 'var(--ok)' }} />
                                  ) : m.category === 'wrong' ? (
                                    <XCircle size={13} style={{ color: 'var(--bad)' }} />
                                  ) : (
                                    <Film size={13} style={{ color: 'var(--subj-accent)' }} />
                                  )}
                                  <span>{m.name}</span>
                                  <span style={{ color: 'var(--muted)' }}>
                                    ({m.source === 'supabase' ? 'Supabase' : m.source === 'link' ? 'ბმული' : 'IndexedDB'})
                                  </span>
                                </span>
                                {onDeleteMemeEntry && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteMemeEntry(m)}
                                    className="ep-btn danger-btn !py-0.5 !px-2 text-[11px]"
                                  >
                                    წაშლა
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="settings-section !mb-0">
                        <div className="font-bold text-sm flex items-center gap-1.5">
                          <Film size={15} style={{ color: 'var(--subj-accent)' }} />
                          <span>მიმ-ვიდეოების ატვირთვა (მხოლოდ დეველოპერი)</span>
                        </div>
                        <div className="sub">
                          Cloud-ისა და ლოკალური მიმ-ვიდეოების ატვირთვა შეუძლია მხოლოდ დეველოპერის სტატუსით შესულ იუზერს. ქვემოთ შეგიძლია მართო მუსიკა და შენი ბაზის JSON ექსპორტი/იმპორტი.
                        </div>
                      </div>
                    )}

                    <div className="settings-section !mb-0">
                      <div className="font-bold text-base flex items-center gap-2">
                        <FolderOpen size={16} style={{ color: 'var(--subj-accent)' }} />
                        <span>მუდმივი ლოკალური ვიდეოები, მუსიკა და ბაზა</span>
                      </div>
                      <div className="sub">
                        {isAdmin
                          ? 'ლოკალურად არჩეული ვიდეოები ინახება ბრაუზერის IndexedDB-ში (უფასოდ, განახლების შემდეგაც რჩება)'
                          : 'აირჩიე ფონური მუსიკა ან გააკეთე შენი საგნებისა და ტესტების სარეზერვო ასლი (JSON)'}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                        {isAdmin && (
                          <div className="flex flex-col gap-2">
                            <label
                              className="ep-btn flex items-center justify-between gap-2 !py-3 !px-3.5 cursor-pointer"
                              style={{ background: 'var(--card)' }}
                            >
                              <span className="flex items-center gap-2.5 font-semibold text-sm">
                                <Film size={17} style={{ color: 'var(--subj-text)' }} />
                                <span>მიმების საქაღალდე</span>
                              </span>
                              <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                                {memesCount} ({localMemesCount} ლოკ.)
                              </span>
                              <input
                                type="file"
                                className="hidden"
                                multiple
                                accept="video/*,.mp4,.webm,.mov,.mkv"
                                {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                                onChange={(e) => {
                                  if (e.target.files?.length) onPickMemesFolder(e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <label
                              className="ep-btn flex items-center justify-between gap-2 !py-2 !px-3.5 cursor-pointer text-xs"
                              style={{ background: 'var(--card)' }}
                            >
                              <span className="font-semibold flex items-center gap-2">
                                <Film size={14} style={{ color: 'var(--subj-text)' }} />
                                <span>ან აირჩიე კონკრეტული ვიდეო ფაილები</span>
                              </span>
                              <input
                                type="file"
                                className="hidden"
                                multiple
                                accept="video/*,.mp4,.webm,.mov,.mkv"
                                onChange={(e) => {
                                  if (e.target.files?.length) onPickMemesFolder(e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        )}

                      <label
                        className="ep-btn flex items-center justify-between gap-2 !py-3 !px-3.5 cursor-pointer"
                        style={{ background: 'var(--card)' }}
                      >
                        <span className="flex items-center gap-2.5 font-semibold text-sm">
                          <Music size={17} style={{ color: 'var(--subj-text)' }} />
                          <span>მუსიკის ფაილები / ფოლდერი</span>
                        </span>
                        <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                          {musicCount} ტრეკი
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          multiple
                          accept="audio/*,.mp3,.wav,.ogg,.m4a"
                          {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                          onChange={(e) => {
                            if (e.target.files?.length) onPickMusicFolder(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={onExportJson}
                        className="ep-btn flex items-center justify-between gap-2 !py-3 !px-3.5"
                        style={{ background: 'var(--card)' }}
                      >
                        <span className="flex items-center gap-2.5 font-semibold text-sm">
                          <Download size={17} style={{ color: 'var(--subj-text)' }} />
                          <span>ბაზის ექსპორტი (JSON)</span>
                        </span>
                      </button>

                      <label
                        className="ep-btn flex items-center justify-between gap-2 !py-3 !px-3.5 cursor-pointer"
                        style={{ background: 'var(--card)' }}
                      >
                        <span className="flex items-center gap-2.5 font-semibold text-sm">
                          <Upload size={17} style={{ color: 'var(--subj-text)' }} />
                          <span>ბაზის იმპორტი</span>
                        </span>
                        {importStatus && (
                          <span className="text-xs font-bold inline-flex items-center gap-1" style={{ color: 'var(--ok)' }}>
                            <CheckCircle2 size={13} />
                            <span>{importStatus}</span>
                          </span>
                        )}
                        <input
                          type="file"
                          className="hidden"
                          accept="application/json,.json"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              onImportJson(file);
                              setImportStatus('იმპორტირებულია');
                              setTimeout(() => setImportStatus(''), 2500);
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {isAdmin && onPublishGlobalCurriculum && (
                    <div className="settings-section !mb-0 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-sm flex items-center gap-1.5">
                          <Globe size={15} style={{ color: 'var(--subj-text)' }} />
                          <span>ბსსა და აბიტურიენტების ბაზის გამოქვეყნება ყველასთვის</span>
                        </div>
                        <div className="text-xs" style={{ color: 'var(--muted)' }}>
                          სინქრონიზაცია ინახავს შენს საგნებს, ტესტებს და PDF მასალებს ყველა მომხმარებლისთვის.
                          {publishedCurriculumUpdatedAt && (
                            <span className="ml-1.5 font-mono">
                              ({new Date(publishedCurriculumUpdatedAt).toLocaleString('ka-GE')})
                            </span>
                          )}
                        </div>
                        {globalSyncMsg && (
                          <div
                            className="text-xs font-bold flex items-center gap-1"
                            style={{ color: globalSyncMsg.startsWith('შეცდომა:') ? 'var(--bad)' : 'var(--ok)' }}
                          >
                            {globalSyncMsg.startsWith('შეცდომა:') ? (
                              <AlertTriangle size={13} />
                            ) : (
                              <CheckCircle2 size={13} />
                            )}
                            <span>{globalSyncMsg}</span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={globalSyncBusy}
                        onClick={async () => {
                          setGlobalSyncBusy(true);
                          const res = await onPublishGlobalCurriculum();
                          setGlobalSyncBusy(false);
                          setGlobalSyncMsg(
                            res.ok
                              ? 'საჯარო ბაზა განახლდა ყველასთვის!'
                              : `შეცდომა: ${res.error || 'შეცდომა'}`
                          );
                        }}
                        className="ep-btn primary ep-oct-btn !py-2 !px-3.5 text-xs font-bold shrink-0 inline-flex items-center gap-1.5"
                      >
                        <Globe size={14} />
                        <span>{globalSyncBusy ? 'იტვირთება...' : 'გამოქვეყნება'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
