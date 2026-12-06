import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  HardDrive,
  Layout,
  Megaphone,
  MousePointerClick,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserX,
  Users,
  VolumeX,
} from 'lucide-react';
import { GEORGIAN_UNIVERSITIES, type UniversityInfo } from '../data/universities';
import type {
  AdminAnalyticsSummary,
  AdminUserSummary,
  ChatRole,
  MainView,
  SiteConfig,
  TrackMode,
  UserControlStatus,
  UserProfile,
} from '../types';
import { apiFetch, readJsonSafe } from '../utils/api';
import { DEFAULT_SITE_CONFIG, isUserOnline } from '../utils/platform';
import {
  deleteSbStudentProfile,
  fetchSbAdminDashboardData,
  setSbUserControlStatus,
} from '../utils/supabaseService';
import { CommentsSection } from './CommentsSection';
import { SiteBuilderPanel } from './SiteBuilderPanel';

interface DeveloperConsoleViewProps {
  sb: SupabaseClient | null;
  clientUid: string;
  profile: UserProfile;
  bssaToken: string;
  isAdmin: boolean;
  universities?: UniversityInfo[];
  onNavigate?: (view: MainView) => void;
  siteConfig?: SiteConfig;
  isPublishingSiteConfig?: boolean;
  onPublishSiteConfig?: (nextConfig: SiteConfig) => Promise<{ ok: boolean; error?: string }>;
  onOpenInlineVisualEditor?: () => void;
  onOpenNoCodeStudio?: () => void;
  subjectsCount?: number;
  questionsCount?: number;
}

const EMPTY_ANALYTICS: AdminAnalyticsSummary = {
  totalUsers: 0,
  activeTodayUsers: 0,
  mutedUsers: 0,
  suspendedUsers: 0,
  totalQuestionsAnsweredToday: 0,
  publicMessagesCount: 0,
  directMessagesCount: 0,
  commentsCount: 0,
  libraryItemsCount: 0,
  lecturersCount: 0,
  announcementsCount: 0,
  trackBreakdown: { bssa: 0, abiturient: 0, personal: 0 },
  universityBreakdown: [],
  facultyBreakdown: [],
};

export const DeveloperConsoleView: React.FC<DeveloperConsoleViewProps> = ({
  sb,
  clientUid,
  profile,
  bssaToken,
  isAdmin,
  universities = GEORGIAN_UNIVERSITIES,
  onNavigate,
  siteConfig = DEFAULT_SITE_CONFIG,
  isPublishingSiteConfig = false,
  onPublishSiteConfig,
  onOpenInlineVisualEditor,
  onOpenNoCodeStudio,
  subjectsCount,
  questionsCount,
}) => {
  const [consoleTab, setConsoleTab] = useState<'analytics' | 'siteBuilder'>('analytics');
  const [analytics, setAnalytics] = useState<AdminAnalyticsSummary>(EMPTY_ANALYTICS);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | UserControlStatus>('all');
  const [actionBusyUid, setActionBusyUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editTrack, setEditTrack] = useState<TrackMode>('bssa');
  const [editUniId, setEditUniId] = useState('');
  const [editFacId, setEditFacId] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [modThreadKey, setModThreadKey] = useState('general');
  const [onlineDropdownOpen, setOnlineDropdownOpen] = useState(false);
  const [usersDropdownOpen, setUsersDropdownOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const loadDashboard = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg('');
    try {
      let sbData: { analytics: AdminAnalyticsSummary; users: AdminUserSummary[] } | null = null;
      let srvAnalytics: AdminAnalyticsSummary | null = null;
      let srvUsers: AdminUserSummary[] = [];

      if (sb) {
        const sbRes = await fetchSbAdminDashboardData(sb);
        if (sbRes.ok) sbData = sbRes.data;
      }

      if (bssaToken) {
        try {
          const [aRes, uRes] = await Promise.all([
            apiFetch('/api/admin/analytics', {
              headers: { Authorization: `Bearer ${bssaToken}` },
            }),
            apiFetch('/api/admin/users', {
              headers: { Authorization: `Bearer ${bssaToken}` },
            }),
          ]);
          const aJson = await readJsonSafe<AdminAnalyticsSummary & { analytics?: AdminAnalyticsSummary }>(aRes);
          const uJson = await readJsonSafe<{ users?: AdminUserSummary[] }>(uRes);
          if (aRes.ok && aJson) {
            srvAnalytics = aJson.analytics || (typeof aJson.totalUsers === 'number' ? aJson : null);
          }
          if (uRes.ok && Array.isArray(uJson?.users)) srvUsers = uJson.users;
        } catch {
          // express backend optional
        }
      }

      const dedupeAdminList = (list: AdminUserSummary[]): AdminUserSummary[] => {
        const result: AdminUserSummary[] = [];
        const byUid = new Map<string, number>();
        const byEmail = new Map<string, number>();
        const byCode = new Map<string, number>();

        const mergeInto = (idx: number, incoming: AdminUserSummary) => {
          const cur = result[idx];
          const curScore = (cur.xpPoints || 0) + (cur.todayAnswered || 0) * 10 + (cur.email ? 5 : 0);
          const incScore = (incoming.xpPoints || 0) + (incoming.todayAnswered || 0) * 10 + (incoming.email ? 5 : 0);
          const curTs = Date.parse(cur.updatedAt || '') || 0;
          const incTs = Date.parse(incoming.updatedAt || '') || 0;
          const primary = incScore > curScore || (incScore === curScore && incTs > curTs) ? incoming : cur;
          const secondary = primary === incoming ? cur : incoming;
          result[idx] = {
            ...secondary,
            ...primary,
            email: primary.email || secondary.email || '',
            studentCode: primary.studentCode || secondary.studentCode || '',
            universityId: primary.universityId || secondary.universityId || '',
            universityName: primary.universityName || secondary.universityName || '',
            facultyId: primary.facultyId || secondary.facultyId || '',
            facultyName: primary.facultyName || secondary.facultyName || '',
            xpPoints: Math.max(primary.xpPoints || 0, secondary.xpPoints || 0),
            todayAnswered: Math.max(primary.todayAnswered || 0, secondary.todayAnswered || 0),
            accuracyPct: Math.max(primary.accuracyPct || 0, secondary.accuracyPct || 0),
            updatedAt: incTs >= curTs ? incoming.updatedAt : cur.updatedAt,
          };
        };

        for (const u of list) {
          const uidKey = u.uid.trim();
          const emailKey = (u.email || '').trim().toLowerCase();
          const codeKey = (u.studentCode || '').trim().toUpperCase();
          let matchIdx = uidKey && byUid.has(uidKey) ? byUid.get(uidKey)! : -1;
          if (matchIdx === -1 && emailKey && byEmail.has(emailKey)) {
            matchIdx = byEmail.get(emailKey)!;
          }
          if (matchIdx === -1 && codeKey && codeKey.length >= 4 && byCode.has(codeKey)) {
            matchIdx = byCode.get(codeKey)!;
          }
          if (matchIdx >= 0) {
            mergeInto(matchIdx, u);
            if (uidKey) byUid.set(uidKey, matchIdx);
            if (emailKey) byEmail.set(emailKey, matchIdx);
            if (codeKey && codeKey.length >= 4) byCode.set(codeKey, matchIdx);
          } else {
            const idx = result.length;
            result.push(u);
            if (uidKey) byUid.set(uidKey, idx);
            if (emailKey) byEmail.set(emailKey, idx);
            if (codeKey && codeKey.length >= 4) byCode.set(codeKey, idx);
          }
        }
        return result.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      };

      if (sbData && srvAnalytics) {
        const mergedUsers = dedupeAdminList([...srvUsers, ...sbData.users]);
        setUsers(mergedUsers);
        setAnalytics({
          ...sbData.analytics,
          totalUsers: mergedUsers.length,
          onlineUsersCount: mergedUsers.filter((u) => isUserOnline(u.updatedAt)).length,
          geminiStats: srvAnalytics.geminiStats || sbData.analytics.geminiStats,
        });
      } else if (sbData) {
        const cleanUsers = dedupeAdminList(sbData.users);
        setAnalytics({
          ...sbData.analytics,
          totalUsers: cleanUsers.length,
          onlineUsersCount: cleanUsers.filter((u) => isUserOnline(u.updatedAt)).length,
        });
        setUsers(cleanUsers);
      } else if (srvAnalytics) {
        const cleanUsers = dedupeAdminList(srvUsers);
        setAnalytics({
          ...srvAnalytics,
          totalUsers: cleanUsers.length,
          onlineUsersCount: cleanUsers.filter((u) => isUserOnline(u.updatedAt)).length,
        });
        setUsers(cleanUsers);
      } else {
        setErrorMsg('ანალიტიკის მონაცემების წაკითხვა ვერ მოხერხდა.');
      }
    } catch {
      setErrorMsg('კავშირის შეცდომა დეველოპერის პანელის ჩატვირთვისას.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, sb, bssaToken]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleControlAction = async (
    uid: string,
    patch: {
      status?: UserControlStatus;
      reason?: string;
      track?: TrackMode;
      universityId?: string;
      universityName?: string;
      facultyId?: string;
      facultyName?: string;
      resetStats?: boolean;
      chatRole?: ChatRole;
    }
  ) => {
    setActionBusyUid(uid);
    try {
      if (sb) {
        await setSbUserControlStatus(sb, uid, patch);
      }
      if (bssaToken) {
        await apiFetch(`/api/admin/users/${encodeURIComponent(uid)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bssaToken}`,
          },
          body: JSON.stringify(patch),
        });
      }
      await loadDashboard();
      showToast('ცვლილება შენახულია.');
    } catch {
      showToast('მოქმედება ვერ შესრულდა.');
    } finally {
      setActionBusyUid(null);
    }
  };

  const handleDeleteUser = async (uid: string) => {
    setConfirmDeleteUid(null);
    setActionBusyUid(uid);
    try {
      if (sb) {
        await deleteSbStudentProfile(sb, uid);
      }
      if (bssaToken) {
        await apiFetch(`/api/admin/users/${encodeURIComponent(uid)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${bssaToken}` },
        });
      }
      setUsers((prev) => prev.filter((u) => u.uid !== uid));
      showToast('მომხმარებლის პროფილი წაიშალა.');
      await loadDashboard();
    } catch {
      showToast('წაშლა ვერ მოხერხდა.');
    } finally {
      setActionBusyUid(null);
    }
  };

  const openInlineEdit = (u: AdminUserSummary) => {
    setEditingUid(u.uid);
    setEditTrack(u.track);
    setEditUniId(u.universityId || '');
    setEditFacId(u.facultyId || '');
  };

  const saveInlineEdit = async (uid: string) => {
    const uni = universities.find((x) => x.id === editUniId);
    const fac = uni?.faculties.find((f) => f.id === editFacId);
    await handleControlAction(uid, {
      track: editTrack,
      universityId: uni?.id || '',
      universityName: uni?.name || '',
      facultyId: fac?.id || '',
      facultyName: fac?.name || '',
    });
    setEditingUid(null);
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.studentCode.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        (u.universityName || '').toLowerCase().includes(q) ||
        (u.facultyName || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter]);

  const onlineUsers = useMemo(
    () => users.filter((u) => isUserOnline(u.updatedAt)),
    [users]
  );

  const storageKb = useMemo(() => {
    try {
      let bytes = 0;
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i) || '';
        const v = window.localStorage.getItem(k) || '';
        bytes += (k.length + v.length) * 2;
      }
      return Math.round(bytes / 1024);
    } catch {
      return 0;
    }
  }, [analytics, siteConfig]);

  if (!isAdmin) {
    return (
      <section
        className="rounded-2xl p-8 text-center space-y-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <Shield size={32} className="mx-auto" style={{ color: 'var(--subj-accent)' }} />
        <h2 className="m-0 text-lg font-extrabold">დეველოპერის კონსოლი დაცულია</h2>
        <p className="m-0 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
          სტატისტიკისა და რეგისტრირებული მომხმარებლების სამართავად გააქტიურე დეველოპერის რეჟიმი პარამეტრებიდან.
        </p>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="ep-btn primary !py-2 !px-4 text-xs"
          >
            მთავარ გვერდზე დაბრუნება
          </button>
        )}
      </section>
    );
  }

  const selectedEditUni = universities.find((u) => u.id === editUniId);
  const trackTotal =
    analytics.trackBreakdown.bssa +
      analytics.trackBreakdown.abiturient +
      analytics.trackBreakdown.personal || 1;

  return (
    <section className="space-y-4">
      {/* Header */}
      <div
        className="rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div>
          <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
            <Shield size={14} />
            <span>ადმინისტრირება და ტელემეტრია</span>
          </div>
          <h1 className="m-0 mt-1 text-xl sm:text-2xl font-extrabold">
            დეველოპერის კონსოლი
          </h1>
          <p className="m-0 mt-1 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
            რეგისტრირებული იუზერების ანალიტიკა, უნივერსიტეტების განაწილება, Gemini კვოტის მონიტორინგი და მომხმარებლების კონტროლი.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadDashboard()}
          disabled={loading}
          className="ep-btn primary !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>მონაცემების განახლება</span>
        </button>
      </div>

      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setConsoleTab('analytics')}
          className={`ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5 ${
            consoleTab === 'analytics' ? 'primary' : ''
          }`}
        >
          <Activity size={14} />
          <span>ანალიტიკა და იუზერები</span>
        </button>
        {onPublishSiteConfig && (
          <button
            type="button"
            onClick={() => setConsoleTab('siteBuilder')}
            className={`ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5 ${
              consoleTab === 'siteBuilder' ? 'primary' : ''
            }`}
          >
            <Layout size={14} />
            <span>საიტის ლაივ ედიტორი (CMS &amp; გრაფები)</span>
          </button>
        )}
        {onOpenInlineVisualEditor && (
          <button
            type="button"
            onClick={onOpenInlineVisualEditor}
            className="ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
            style={{ borderColor: 'var(--subj-accent)', color: 'var(--subj-text)' }}
          >
            <MousePointerClick size={14} />
            <span>ლაივ ვიზუალური ედიტორი</span>
          </button>
        )}
        {onOpenNoCodeStudio && (
          <button
            type="button"
            onClick={onOpenNoCodeStudio}
            className="ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Layout size={14} />
            <span>No-Code სტუდია (Drawer)</span>
          </button>
        )}
      </div>

      {consoleTab === 'siteBuilder' && onPublishSiteConfig ? (
        <SiteBuilderPanel
          siteConfig={siteConfig}
          isPublishing={isPublishingSiteConfig}
          onPublishSiteConfig={onPublishSiteConfig}
        />
      ) : (
        <>
      {toastMsg && (
        <div
          className="rounded-xl px-4 py-2.5 text-xs font-bold"
          style={{
            background: 'var(--subj-soft)',
            border: '1px solid var(--subj-accent)',
            color: 'var(--subj-text)',
          }}
        >
          {toastMsg}
        </div>
      )}

      {errorMsg && (
        <div
          className="rounded-xl px-4 py-2.5 text-xs font-bold flex items-center gap-2"
          style={{ background: 'var(--bad-bg)', border: '1px solid var(--bad)' }}
        >
          <AlertTriangle size={14} className="shrink-0" style={{ color: 'var(--bad)' }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Users size={14} />
            <span>რეგისტრირებული იუზერი</span>
          </div>
          <div className="text-2xl font-extrabold tabular-nums mt-1">
            {analytics.totalUsers}
          </div>
        </div>

        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Activity size={14} style={{ color: 'var(--ok)' }} />
            <span>დღეს აქტიური · ონლაინ</span>
          </div>
          <div className="text-2xl font-extrabold tabular-nums mt-1 flex items-baseline gap-2" style={{ color: 'var(--ok)' }}>
            <span>{analytics.activeTodayUsers}</span>
            <span className="text-xs font-bold inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--ok)]" />
              <span>{analytics.onlineUsersCount ?? users.filter((u) => isUserOnline(u.updatedAt)).length} ონლაინ</span>
            </span>
          </div>
        </div>

        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            ამოხსნილი კითხვა დღეს
          </div>
          <div className="text-2xl font-extrabold tabular-nums mt-1" style={{ color: 'var(--subj-text)' }}>
            {analytics.totalQuestionsAnsweredToday}
          </div>
        </div>

        <div
          className="rounded-2xl p-4"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Ban size={14} style={{ color: 'var(--bad)' }} />
            <span>შეზღუდული / დაბლოკილი</span>
          </div>
          <div className="text-2xl font-extrabold tabular-nums mt-1">
            {analytics.mutedUsers}{' '}
            <span className="text-sm font-semibold" style={{ color: 'var(--bad)' }}>
              / {analytics.suspendedUsers}
            </span>
          </div>
        </div>
      </div>

      {/* Platform Counters & Gemini Quota Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          className="rounded-2xl p-4 space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <h2 className="m-0 text-sm font-extrabold">პლატფორმის აქტივობა და კონტენტი</h2>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
              <div style={{ color: 'var(--muted)' }}>ჩატი</div>
              <div className="font-extrabold text-base tabular-nums">{analytics.publicMessagesCount}</div>
            </div>
            <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
              <div style={{ color: 'var(--muted)' }}>პირადი წერილები</div>
              <div className="font-extrabold text-base tabular-nums">{analytics.directMessagesCount}</div>
            </div>
            <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
              <div style={{ color: 'var(--muted)' }}>კომენტარები</div>
              <div className="font-extrabold text-base tabular-nums">{analytics.commentsCount}</div>
            </div>
            <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
              <div style={{ color: 'var(--muted)' }}>ბიბლიოთეკა</div>
              <div className="font-extrabold text-base tabular-nums">{analytics.libraryItemsCount}</div>
            </div>
            <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
              <div style={{ color: 'var(--muted)' }}>ლექტორები</div>
              <div className="font-extrabold text-base tabular-nums">{analytics.lecturersCount}</div>
            </div>
            <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
              <div style={{ color: 'var(--muted)' }}>განცხადებები</div>
              <div className="font-extrabold text-base tabular-nums">{analytics.announcementsCount}</div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              მიმართულებების განაწილება
            </div>
            {(
              [
                { id: 'bssa', label: 'ბსსა სტუდენტები', count: analytics.trackBreakdown.bssa },
                { id: 'abiturient', label: 'აბიტურიენტები', count: analytics.trackBreakdown.abiturient },
                { id: 'personal', label: 'პირადი სივრცე', count: analytics.trackBreakdown.personal },
              ] as const
            ).map((row) => {
              const pct = Math.round((row.count / trackTotal) * 100);
              return (
                <div key={row.id} className="space-y-1 text-xs">
                  <div className="flex justify-between tabular-nums">
                    <span className="font-semibold">{row.label}</span>
                    <span style={{ color: 'var(--muted)' }}>
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded overflow-hidden" style={{ background: 'var(--card-2)' }}>
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        background: 'var(--subj-accent)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="rounded-2xl p-4 space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <Sparkles size={15} style={{ color: 'var(--subj-accent)' }} />
            <h2 className="m-0 text-sm font-extrabold">Gemini AI კვოტისა და ქეშის ტელემეტრია</h2>
          </div>

          {analytics.geminiStats ? (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
                <div style={{ color: 'var(--muted)' }}>სულ მოთხოვნა</div>
                <div className="font-extrabold text-base tabular-nums">{analytics.geminiStats.totalRequests}</div>
              </div>
              <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
                <div style={{ color: 'var(--muted)' }}>ქეშით დაზოგილი</div>
                <div className="font-extrabold text-base tabular-nums" style={{ color: 'var(--ok)' }}>
                  {analytics.geminiStats.cacheHits}
                </div>
              </div>
              <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
                <div style={{ color: 'var(--muted)' }}>აქტიური API გასაღები</div>
                <div className="font-extrabold text-base tabular-nums">{analytics.geminiStats.keyCount}</div>
              </div>
              <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
                <div style={{ color: 'var(--muted)' }}>Lite ფოლბექი</div>
                <div className="font-extrabold text-base tabular-nums">{analytics.geminiStats.fallbackCalls}</div>
              </div>
            </div>
          ) : (
            <div
              className="rounded-xl p-3 text-xs"
              style={{ background: 'var(--card-2)', color: 'var(--muted)' }}
            >
              Gemini-ს სერვერული ტელემეტრია ხელმისაწვდომია Node/Express სერვერთან დაკავშირებისას; ბრაუზერის ლოკალური ქეში და Flash Lite კასკადი ავტომატურად მუშაობს.
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              ტოპ უნივერსიტეტები და ფაკულტეტები
            </div>
            {analytics.universityBreakdown.length === 0 ? (
              <div className="text-xs" style={{ color: 'var(--muted)' }}>
                ჯერ სტუდენტებს უნივერსიტეტი არ აურჩევიათ.
              </div>
            ) : (
              <div className="space-y-1 max-h-36 overflow-y-auto nice-scroll pr-1">
                {analytics.universityBreakdown.slice(0, 6).map((u) => (
                  <div
                    key={u.name}
                    className="flex items-center justify-between gap-2 text-xs py-1"
                    style={{ borderBottom: '1px solid var(--border)' }}
                  >
                    <span className="truncate font-semibold">{u.name}</span>
                    <span className="font-extrabold tabular-nums shrink-0">{u.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* System Diagnostics & Live Site Quick Controls */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive size={15} style={{ color: 'var(--subj-accent)' }} />
            <h2 className="m-0 text-sm font-extrabold">სისტემური დიაგნოსტიკა და ლაივ სტატუსი</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onPublishSiteConfig && (
              <button
                type="button"
                disabled={isPublishingSiteConfig}
                onClick={() =>
                  onPublishSiteConfig({
                    ...siteConfig,
                    announcementBar: {
                      enabled: !(siteConfig.announcementBar?.enabled ?? false),
                      text:
                        siteConfig.announcementBar?.text ||
                        'პლატფორმა განახლებულია — გამოიყენეთ Alt+C სწრაფი კალკულატორისთვის.',
                      tone: siteConfig.announcementBar?.tone || 'accent',
                      linkUrl: siteConfig.announcementBar?.linkUrl,
                    },
                  })
                }
                className="ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Megaphone size={13} />
                <span>
                  {siteConfig.announcementBar?.enabled ? 'ბანერის გამორთვა' : 'ბანერის ჩართვა'}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--muted)' }}>საგნები / კითხვები</div>
            <div className="font-extrabold text-sm tabular-nums mt-0.5">
              {subjectsCount ?? '—'} / {questionsCount ?? '—'}
            </div>
          </div>
          <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--muted)' }}>დამატებითი გვერდები / ღილაკები</div>
            <div className="font-extrabold text-sm tabular-nums mt-0.5">
              {(siteConfig.customPages || []).length} / {(siteConfig.customButtons || []).length}
            </div>
          </div>
          <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--muted)' }}>Inline სტილის ჩანაწერი</div>
            <div className="font-extrabold text-sm tabular-nums mt-0.5">
              {Object.keys(siteConfig.inlineElements || {}).length}
            </div>
          </div>
          <div className="rounded-xl p-2.5" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--muted)' }}>ლოკალური ქეში</div>
            <div className="font-extrabold text-sm tabular-nums mt-0.5">
              {storageKb} KB
            </div>
          </div>
        </div>
      </div>

      {/* Live Online Users Dropdown ("ვინები არიან შემოსული") */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <button
          type="button"
          onClick={() => setOnlineDropdownOpen((v) => !v)}
          aria-expanded={onlineDropdownOpen}
          className="w-full flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer text-left"
          style={{ color: 'var(--text)' }}
        >
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--ok)] shrink-0" />
            <div>
              <h2 className="m-0 text-base font-extrabold">
                ვინები არიან შემოსული ({onlineUsers.length})
              </h2>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                ბოლო 6 წუთში აქტიური მომხმარებლები რეალურ დროში
              </div>
            </div>
          </div>
          <ChevronDown
            size={18}
            className={`shrink-0 transition-transform duration-150 ${
              onlineDropdownOpen ? 'rotate-180' : ''
            }`}
            style={{ color: 'var(--muted)' }}
          />
        </button>

        {onlineDropdownOpen && (
          <div className="pt-1">
            {onlineUsers.length === 0 ? (
              <div className="text-xs py-3" style={{ color: 'var(--muted)' }}>
                ამ წუთას ონლაინ მომხმარებლები არ ფიქსირდება.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {onlineUsers.map((u) => (
                  <div
                    key={`on-${u.uid}`}
                    className="rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--ok)] shrink-0" />
                        <span className="truncate">{u.name}</span>
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                        {u.track === 'bssa' ? 'ბსსა' : u.track === 'abiturient' ? 'აბიტურიენტი' : 'პირადი'}
                        {u.studentCode ? ` · ${u.studentCode}` : ''}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold tabular-nums shrink-0" style={{ color: 'var(--ok)' }}>
                      ონლაინ
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Registered Users Management Collapsible Dropdown */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <button
          type="button"
          onClick={() => setUsersDropdownOpen((v) => !v)}
          aria-expanded={usersDropdownOpen}
          className="w-full flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer text-left"
          style={{ color: 'var(--text)' }}
        >
          <div>
            <h2 className="m-0 text-base font-extrabold flex items-center gap-2">
              <Users size={16} style={{ color: 'var(--subj-accent)' }} />
              <span>რეგისტრირებული მომხმარებლების მართვა ({filteredUsers.length})</span>
            </h2>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
              დააწკაპუნე სიის გასაშლელად — ძებნა, Mute/დაბლოკვა, ფაკულტეტი და წაშლა
            </div>
          </div>
          <ChevronDown
            size={18}
            className={`shrink-0 transition-transform duration-150 ${
              usersDropdownOpen ? 'rotate-180' : ''
            }`}
            style={{ color: 'var(--muted)' }}
          />
        </button>

        {usersDropdownOpen && (
          <>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            ნაჩვენებია {filteredUsers.length} მომხმარებელი
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--muted)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ძებნა სახელით, კოდით, უნივერსიტეტით..."
                className="ep-input !pl-8 !py-1.5 text-xs min-h-[36px]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | UserControlStatus)}
              className="ep-select !py-1.5 text-xs min-h-[36px]"
            >
              <option value="all">ყველა სტატუსი</option>
              <option value="active">აქტიური</option>
              <option value="muted">ჩატი შეზღუდული (Muted)</option>
              <option value="suspended">დაბლოკილი (Suspended)</option>
            </select>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="text-xs py-6 text-center" style={{ color: 'var(--muted)' }}>
            მომხმარებელი ვერ მოიძებნა.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredUsers.map((u) => {
              const isBusy = actionBusyUid === u.uid;
              const isEditing = editingUid === u.uid;
              const statusLabel =
                u.status === 'suspended'
                  ? 'დაბლოკილი'
                  : u.status === 'muted'
                  ? 'შეზღუდული'
                  : 'აქტიური';
              const statusColor =
                u.status === 'suspended'
                  ? 'var(--bad)'
                  : u.status === 'muted'
                  ? 'var(--warn)'
                  : 'var(--ok)';

              return (
                <div
                  key={u.uid}
                  className="rounded-xl p-3 space-y-2.5"
                  style={{
                    background: 'var(--card-2)',
                    border: `1px solid ${u.status === 'suspended' ? 'var(--bad)' : 'var(--border)'}`,
                  }}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-sm">{u.name}</span>
                        {isUserOnline(u.updatedAt) && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-extrabold"
                            style={{ color: 'var(--ok)' }}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--ok)]" />
                            <span>ონლაინ</span>
                          </span>
                        )}
                        <span className="text-xs font-mono" style={{ color: 'var(--muted)' }}>
                          {u.studentCode}
                        </span>
                        <span className="text-xs font-bold" style={{ color: statusColor }}>
                          · {statusLabel}
                        </span>
                      </div>
                      <div className="text-xs tabular-nums flex flex-wrap gap-2" style={{ color: 'var(--muted)' }}>
                        <span>{u.handle}</span>
                        <span>·</span>
                        <span>
                          {u.track === 'bssa'
                            ? 'ბსსა'
                            : u.track === 'abiturient'
                            ? 'აბიტურიენტი'
                            : 'პირადი'}
                        </span>
                        <span>·</span>
                        <span>დღეს: {u.todayAnswered}</span>
                        <span>·</span>
                        <span>XP: {u.xpPoints}</span>
                        <span>·</span>
                        <span>სიზუსტე: {u.accuracyPct}%</span>
                      </div>
                      {(u.universityName || u.facultyName) && (
                        <div className="text-xs font-semibold" style={{ color: 'var(--subj-text)' }}>
                          {u.universityName || ''}
                          {u.facultyName ? ` · ${u.facultyName}` : ''}
                        </div>
                      )}
                      {u.reason && (
                        <div className="text-[11px]" style={{ color: 'var(--bad)' }}>
                          შენიშვნა: {u.reason}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <select
                        value={u.chatRole || 'student'}
                        disabled={isBusy}
                        title="ჩატის როლი"
                        onChange={async (e) => {
                          const nextRole = e.target.value as ChatRole;
                          await handleControlAction(u.uid, { chatRole: nextRole });
                          try {
                            await apiFetch(`/api/chat/roles/${encodeURIComponent(u.uid)}`, {
                              method: 'PUT',
                              headers: {
                                'Content-Type': 'application/json',
                                ...(bssaToken ? { Authorization: `Bearer ${bssaToken}` } : {}),
                              },
                              body: JSON.stringify({ role: nextRole }),
                            });
                          } catch {
                            // handled
                          }
                        }}
                        className="ep-select !py-1 !px-2 text-xs min-h-[32px]"
                      >
                        <option value="student">სტუდენტი</option>
                        <option value="vip">VIP</option>
                        <option value="lecturer">ლექტორი</option>
                        <option value="moderator">მოდერატორი</option>
                        <option value="admin">ადმინი</option>
                      </select>

                      <input
                        type="text"
                        value={reasonDrafts[u.uid] ?? u.reason ?? ''}
                        onChange={(e) =>
                          setReasonDrafts((prev) => ({ ...prev, [u.uid]: e.target.value }))
                        }
                        placeholder="მიზეზი (სურვილისამებრ)..."
                        className="ep-input !py-1 !px-2 text-xs min-h-[32px] w-40"
                      />

                      {u.status !== 'active' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleControlAction(u.uid, { status: 'active', reason: '' })
                          }
                          className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1"
                        >
                          <CheckCircle2 size={12} style={{ color: 'var(--ok)' }} />
                          <span>გააქტიურება</span>
                        </button>
                      )}

                      {u.status !== 'muted' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleControlAction(u.uid, {
                              status: 'muted',
                              reason: reasonDrafts[u.uid] ?? u.reason ?? 'ჩატი შეზღუდულია',
                            })
                          }
                          className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1"
                        >
                          <VolumeX size={12} style={{ color: 'var(--warn)' }} />
                          <span>Mute</span>
                        </button>
                      )}

                      {u.status !== 'suspended' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleControlAction(u.uid, {
                              status: 'suspended',
                              reason: reasonDrafts[u.uid] ?? u.reason ?? 'წესების დარღვევა',
                            })
                          }
                          className="ep-btn danger-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1"
                        >
                          <UserX size={12} />
                          <span>დაბლოკვა</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => (isEditing ? setEditingUid(null) : openInlineEdit(u))}
                        className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px]"
                      >
                        {isEditing ? 'დახურვა' : 'რედაქტირება'}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        title="სტატისტიკის განულება"
                        onClick={() => handleControlAction(u.uid, { resetStats: true })}
                        className="ep-btn !p-1.5 min-h-[32px] min-w-[32px] flex items-center justify-center"
                      >
                        <RotateCcw size={12} />
                      </button>

                      {confirmDeleteUid === u.uid ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u.uid)}
                            className="ep-btn danger-btn !py-1 !px-2 text-xs"
                          >
                            დასტური
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUid(null)}
                            className="ep-btn !py-1 !px-2 text-xs"
                          >
                            არა
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          title="პროფილის წაშლა"
                          onClick={() => setConfirmDeleteUid(u.uid)}
                          className="ep-btn danger-btn !p-1.5 min-h-[32px] min-w-[32px] flex items-center justify-center"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div
                      className="rounded-xl p-3 grid grid-cols-1 sm:grid-cols-4 gap-2 items-center"
                      style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
                    >
                      <select
                        value={editTrack}
                        onChange={(e) => setEditTrack(e.target.value as TrackMode)}
                        className="ep-select text-xs !py-1.5"
                      >
                        <option value="bssa">ბსსა</option>
                        <option value="abiturient">აბიტურიენტი</option>
                        <option value="personal">პირადი</option>
                      </select>

                      <select
                        value={editUniId}
                        onChange={(e) => {
                          setEditUniId(e.target.value);
                          setEditFacId('');
                        }}
                        className="ep-select text-xs !py-1.5"
                      >
                        <option value="">უნივერსიტეტი (არჩეული არაა)</option>
                        {universities.map((uni) => (
                          <option key={uni.id} value={uni.id}>
                            {uni.shortName} — {uni.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={editFacId}
                        onChange={(e) => setEditFacId(e.target.value)}
                        disabled={!selectedEditUni}
                        className="ep-select text-xs !py-1.5"
                      >
                        <option value="">ფაკულტეტი</option>
                        {(selectedEditUni?.faculties || []).map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} ({f.places} ადგილი)
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => saveInlineEdit(u.uid)}
                        className="ep-btn primary !py-1.5 !px-3 text-xs font-bold"
                      >
                        შენახვა
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
          </>
        )}
      </div>

      {/* Comments Moderation */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
            კომენტარების მოდერაცია:
          </span>
          <select
            value={modThreadKey}
            onChange={(e) => setModThreadKey(e.target.value)}
            className="ep-select !py-1.5 text-xs"
          >
            <option value="general">ზოგადი დისკუსია</option>
            <option value="bssa">ბსსა სტუდენტები</option>
            <option value="abiturient">აბიტურიენტები</option>
            <option value="universities">უნივერსიტეტები</option>
            <option value="suggestions">იდეები და უკუკავშირი</option>
            <option value="uni:general">უნივერსიტეტების ჩანართი</option>
          </select>
        </div>

        <CommentsSection
          sb={sb}
          clientUid={clientUid}
          profile={profile}
          threadKey={modThreadKey}
          title="კომენტარების მოდერაცია"
          isAdmin
          compact
        />
      </div>
        </>
      )}
    </section>
  );
};
