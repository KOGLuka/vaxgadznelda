import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  GraduationCap,
  Link2,
  MessageCircle,
  Search,
  Share2,
  Swords,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  DirectoryStudent,
  FriendItem,
  FriendRequestEntry,
  SubjectMeta,
  TrackMode,
  UserControlRecord,
  UserProfile,
} from '../types';
import { apiFetch } from '../utils/api';
import { getInitials, isUserOnline, makeStudentCode } from '../utils/platform';
import {
  cancelSbFriendRequest,
  fetchSbFriendsState,
  removeSbFriend,
  respondSbFriendRequest,
  searchSbStudents,
  sendSbFriendRequest,
} from '../utils/supabaseService';

interface FriendsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sb: SupabaseClient | null;
  me: User | null;
  clientUid: string;
  profile: UserProfile;
  track: TrackMode;
  friends: FriendItem[];
  personalSubjects?: SubjectMeta[];
  onAddFriend: (friend: Omit<FriendItem, 'addedAt'>) => void;
  onRemoveFriend: (id: string) => void;
  onSyncServerFriendsCount?: (count: number) => void;
  onMessageFriend: (friend: { uid: string; name: string }) => void;
  onStartDuelWithFriend?: () => void;
  onShareSubjectWithFriend?: (
    friendUid: string,
    friendName: string,
    subjectKey: string
  ) => Promise<boolean>;
  myControlStatus?: UserControlRecord | null;
}

export const FriendsDrawer: React.FC<FriendsDrawerProps> = ({
  isOpen,
  onClose,
  sb,
  me,
  clientUid,
  profile,
  friends,
  personalSubjects = [],
  onAddFriend,
  onRemoveFriend,
  onSyncServerFriendsCount,
  onMessageFriend,
  onStartDuelWithFriend,
  onShareSubjectWithFriend,
  myControlStatus,
}) => {
  const [activeTab, setActiveTab] = useState<'friends' | 'requests' | 'discover'>('friends');
  const [searchQuery, setSearchQuery] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [serverFriends, setServerFriends] = useState<DirectoryStudent[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestEntry[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequestEntry[]>([]);
  const [directoryResults, setDirectoryResults] = useState<DirectoryStudent[]>([]);
  const [chatDiscovered, setChatDiscovered] = useState<{ id: string; name: string; handle: string }[]>([]);
  const [loadingSync, setLoadingSync] = useState(false);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);
  const [notice, setNotice] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [sharePickerFriendId, setSharePickerFriendId] = useState<string | null>(null);
  const [shareSubjKey, setShareSubjKey] = useState<string>(personalSubjects[0]?.key || '');
  const [sharingBusy, setSharingBusy] = useState(false);
  const useServerFallbackRef = useRef(false);

  useEffect(() => {
    if (personalSubjects.length && !personalSubjects.some((s) => s.key === shareSubjKey)) {
      setShareSubjKey(personalSubjects[0].key);
    }
  }, [personalSubjects, shareSubjKey]);

  const myCode = useMemo(
    () => makeStudentCode(me?.id || clientUid || profile.email || profile.name),
    [me?.id, clientUid, profile.email, profile.name]
  );

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return `?friend=${myCode}`;
    const u = new URL(window.location.href);
    u.search = '';
    u.searchParams.set('friend', myCode);
    return u.toString();
  }, [myCode]);

  const loadSocialState = useCallback(async () => {
    if (!clientUid) return;
    setLoadingSync(true);
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await fetchSbFriendsState(sb, clientUid);
        if (sbRes.ok) {
          setServerFriends(sbRes.data.friends);
          setIncomingRequests(sbRes.data.incomingRequests);
          setOutgoingRequests(sbRes.data.outgoingRequests);
          onSyncServerFriendsCount?.(sbRes.data.friends.length);
          return;
        }
        if (!sbRes.fallback) return;
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch(`/api/social/friends?uid=${encodeURIComponent(clientUid)}`);
      if (res.ok) {
        const data = await res.json();
        const fList = Array.isArray(data.friends) ? data.friends : [];
        setServerFriends(fList);
        setIncomingRequests(Array.isArray(data.incomingRequests) ? data.incomingRequests : []);
        setOutgoingRequests(Array.isArray(data.outgoingRequests) ? data.outgoingRequests : []);
        onSyncServerFriendsCount?.(fList.length);
      }
    } catch {
      // keep local friends fallback
    } finally {
      setLoadingSync(false);
    }
  }, [sb, clientUid, onSyncServerFriendsCount]);

  const loadDirectorySearch = useCallback(
    async (q: string) => {
      if (!clientUid) return;
      try {
        if (sb && !useServerFallbackRef.current) {
          const sbRes = await searchSbStudents(sb, clientUid, q);
          if (sbRes.ok) {
            setDirectoryResults(sbRes.data);
            return;
          }
          if (!sbRes.fallback) return;
          useServerFallbackRef.current = true;
        }

        const res = await apiFetch(
          `/api/social/search?uid=${encodeURIComponent(clientUid)}&q=${encodeURIComponent(q)}`
        );
        if (res.ok) {
          const data = await res.json();
          setDirectoryResults(Array.isArray(data.students) ? data.students : []);
        }
      } catch {
        // ignore network errors
      }
    },
    [sb, clientUid]
  );

  useEffect(() => {
    if (!isOpen) return;
    loadSocialState();
    loadDirectorySearch(searchQuery);

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, loadSocialState, loadDirectorySearch, searchQuery, onClose]);

  useEffect(() => {
    if (!isOpen || !sb) return;
    let active = true;
    const selfUid = me?.id || clientUid;
    (async () => {
      try {
        const res = await sb
          .from('messages')
          .select('user_id, name')
          .order('created_at', { ascending: false })
          .limit(40);
        if (!active || res.error || !res.data) return;
        const map = new Map<string, { id: string; name: string; handle: string }>();
        (res.data as { user_id?: string; name?: string }[]).forEach((row) => {
          if (!row.user_id || row.user_id === selfUid || !row.name) return;
          if (!map.has(row.user_id)) {
            map.set(row.user_id, {
              id: row.user_id,
              name: row.name,
              handle: '@' + row.name.toLowerCase().replace(/\s+/g, '_').slice(0, 18),
            });
          }
        });
        setChatDiscovered(Array.from(map.values()));
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [isOpen, sb, me?.id, clientUid]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const handleCopy = async (val: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(kind);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore
    }
  };

  const sendFriendRequest = async (opts: { targetUid?: string; targetCode?: string }) => {
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await sendSbFriendRequest(sb, clientUid, opts);
        if (sbRes.ok) {
          await loadSocialState();
          await loadDirectorySearch(searchQuery);
          if (sbRes.data === 'accepted') {
            showToast('მეგობარი წარმატებით დაემატა!');
          } else if (sbRes.data === 'already_friends') {
            showToast('უკვე მეგობრები ხართ.');
          } else {
            showToast('მეგობრობის მოთხოვნა გაიგზავნა!');
          }
          return;
        }
        if (!sbRes.fallback) {
          showToast(`შეცდომა: ${sbRes.error || 'მოთხოვნა ვერ გაიგზავნა.'}`);
          return;
        }
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch('/api/social/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromUid: clientUid, ...opts }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(`შეცდომა: ${data?.error || 'მოთხოვნა ვერ გაიგზავნა.'}`);
        return;
      }
      const fList = Array.isArray(data.friends) ? data.friends : [];
      setServerFriends(fList);
      setIncomingRequests(Array.isArray(data.incomingRequests) ? data.incomingRequests : []);
      setOutgoingRequests(Array.isArray(data.outgoingRequests) ? data.outgoingRequests : []);
      onSyncServerFriendsCount?.(fList.length);
      loadDirectorySearch(searchQuery);
      if (data.status === 'accepted') {
        showToast('მეგობარი წარმატებით დაემატა!');
      } else {
        showToast('მეგობრობის მოთხოვნა გაიგზავნა!');
      }
    } catch {
      showToast('შეცდომა: კავშირი ვერ მოხერხდა.');
    }
  };

  const respondRequest = async (requestId: string, action: 'accept' | 'decline') => {
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await respondSbFriendRequest(sb, clientUid, requestId, action);
        if (sbRes.ok) {
          await loadSocialState();
          await loadDirectorySearch(searchQuery);
          showToast(action === 'accept' ? 'მეგობარი დადასტურდა!' : 'მოთხოვნა უარყოფილია.');
          return;
        }
        if (!sbRes.fallback) return;
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch('/api/social/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: clientUid, requestId, action }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const fList = Array.isArray(data.friends) ? data.friends : [];
      setServerFriends(fList);
      setIncomingRequests(Array.isArray(data.incomingRequests) ? data.incomingRequests : []);
      setOutgoingRequests(Array.isArray(data.outgoingRequests) ? data.outgoingRequests : []);
      onSyncServerFriendsCount?.(fList.length);
      loadDirectorySearch(searchQuery);
      showToast(action === 'accept' ? 'მეგობარი დადასტურდა!' : 'მოთხოვნა უარყოფილია.');
    } catch {
      // ignore
    }
  };

  const cancelOutgoing = async (requestId: string) => {
    if (!sb) return;
    const res = await cancelSbFriendRequest(sb, clientUid, requestId);
    if (res.ok) {
      setOutgoingRequests((prev) => prev.filter((r) => r.id !== requestId));
      await loadDirectorySearch(searchQuery);
      showToast('მოთხოვნა გაუქმებულია.');
    } else {
      showToast('შეცდომა: გაუქმება ვერ მოხერხდა.');
    }
  };

  const removeServerFriend = async (friendUid: string) => {
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await removeSbFriend(sb, clientUid, friendUid);
        if (sbRes.ok) {
          await loadSocialState();
          await loadDirectorySearch(searchQuery);
          showToast('მეგობარი წაიშალა.');
          return;
        }
        if (!sbRes.fallback) return;
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch(
        `/api/social/friends/${encodeURIComponent(friendUid)}?uid=${encodeURIComponent(clientUid)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        const data = await res.json();
        const fList = Array.isArray(data.friends) ? data.friends : [];
        setServerFriends(fList);
        onSyncServerFriendsCount?.(fList.length);
        loadDirectorySearch(searchQuery);
        showToast('მეგობარი წაიშალა.');
      }
    } catch {
      // ignore
    }
  };

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim();
    if (!clean) return;
    await sendFriendRequest({ targetCode: clean });
    setCodeInput('');
    setShowAddForm(false);
  };

  const mergedFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const byId = new Map<
      string,
      {
        id: string;
        name: string;
        handle: string;
        track?: TrackMode;
        avatarUrl?: string;
        studentCode?: string;
        todayAnswered?: number;
        updatedAt?: string;
        isServer: boolean;
      }
    >();

    serverFriends.forEach((sf) => {
      byId.set(sf.uid, {
        id: sf.uid,
        name: sf.name,
        handle: sf.handle,
        track: sf.track,
        avatarUrl: sf.avatarUrl,
        studentCode: sf.studentCode,
        todayAnswered: sf.todayAnswered,
        updatedAt: sf.updatedAt,
        isServer: true,
      });
    });

    friends.forEach((lf) => {
      if (!byId.has(lf.id)) {
        byId.set(lf.id, { ...lf, isServer: false });
      }
    });

    const list = Array.from(byId.values());
    if (!q) return list;
    return list.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.handle.toLowerCase().includes(q) ||
        (f.studentCode || '').toLowerCase().includes(q)
    );
  }, [serverFriends, friends, searchQuery]);

  const filteredDirectory = useMemo(() => {
    const friendIds = new Set(mergedFriends.map((f) => f.id));
    return directoryResults.filter((d) => !friendIds.has(d.uid));
  }, [directoryResults, mergedFriends]);

  const facultySuggestions = useMemo(() => {
    const myFacId = (profile.facultyId || '').trim().toLowerCase();
    const myFacName = (profile.facultyName || '').trim().toLowerCase();
    const myUniId = (profile.universityId || '').trim().toLowerCase();
    const myUniName = (profile.universityName || '').trim().toLowerCase();
    if (!myFacId && !myFacName && !myUniId && !myUniName) return [];

    const friendIds = new Set(mergedFriends.map((f) => f.id));
    return directoryResults
      .filter((d) => !friendIds.has(d.uid) && d.relation !== 'outgoing')
      .map((d) => {
        const dFacId = (d.facultyId || '').trim().toLowerCase();
        const dFacName = (d.facultyName || '').trim().toLowerCase();
        const dUniId = (d.universityId || '').trim().toLowerCase();
        const dUniName = (d.universityName || '').trim().toLowerCase();
        const exactFac =
          (myFacId && dFacId && myFacId === dFacId) ||
          (myFacName && dFacName && myFacName === dFacName);
        const sameUni =
          (myUniId && dUniId && myUniId === dUniId) ||
          (myUniName && dUniName && myUniName === dUniName);
        if (!exactFac && !sameUni) return null;
        return {
          student: d,
          matchKind: exactFac ? ('faculty' as const) : ('university' as const),
        };
      })
      .filter(
        (x): x is { student: DirectoryStudent; matchKind: 'faculty' | 'university' } =>
          x !== null
      )
      .sort((a, b) => (a.matchKind === b.matchKind ? 0 : a.matchKind === 'faculty' ? -1 : 1));
  }, [directoryResults, mergedFriends, profile.facultyId, profile.facultyName, profile.universityId, profile.universityName]);

  const filteredChatParticipants = useMemo(() => {
    const friendIds = new Set(mergedFriends.map((f) => f.id));
    const dirIds = new Set(directoryResults.map((d) => d.uid));
    const q = searchQuery.trim().toLowerCase();
    return chatDiscovered.filter((c) => {
      if (friendIds.has(c.id) || dirIds.has(c.id)) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q);
    });
  }, [chatDiscovered, mergedFriends, directoryResults, searchQuery]);

  const totalReqCount = incomingRequests.length + outgoingRequests.length;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="friends-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 z-[940]"
            style={{ background: 'rgba(5, 8, 18, 0.5)', backdropFilter: 'blur(2px)' }}
          />

          <motion.section
            key="friends-drawer"
            aria-label="მეგობრები"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="dl-drawer-panel fixed right-0 top-0 bottom-0 w-full sm:w-[445px] z-[950] flex flex-col"
            style={{ height: '100dvh' }}
          >
            {/* Header */}
            <div className="dl-modal-header px-4 pt-3.5 pb-2.5 shrink-0 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'var(--subj-soft)',
                      color: 'var(--subj-text)',
                      border: '1px solid var(--subj-accent)',
                    }}
                  >
                    <Users size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm sm:text-base truncate">
                      მეგობრები (<span className="tabular-nums">{mergedFriends.length}</span>)
                    </div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                      {loadingSync ? 'სინქრონიზაცია…' : 'კურსელები, მოთხოვნები და დუელი'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="დახურვა"
                  className="ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Drawer Navigation Tabs */}
              <div
                className="grid grid-cols-3 gap-1 p-1 rounded-xl"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('friends')}
                  className="py-1.5 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                  style={{
                    background: activeTab === 'friends' ? 'var(--subj-soft)' : 'transparent',
                    color: activeTab === 'friends' ? 'var(--subj-text)' : 'var(--muted)',
                  }}
                >
                  მეგობრები ({mergedFriends.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className="py-1.5 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1"
                  style={{
                    background: activeTab === 'requests' ? 'var(--subj-soft)' : 'transparent',
                    color: activeTab === 'requests' ? 'var(--subj-text)' : 'var(--muted)',
                  }}
                >
                  <span>მოთხოვნები</span>
                  {totalReqCount > 0 && (
                    <span
                      className="px-1.5 py-0.2 rounded text-[10px] font-extrabold tabular-nums"
                      style={{ background: 'var(--subj-accent)', color: '#fff' }}
                    >
                      {totalReqCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('discover')}
                  className="py-1.5 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                  style={{
                    background: activeTab === 'discover' ? 'var(--subj-soft)' : 'transparent',
                    color: activeTab === 'discover' ? 'var(--subj-text)' : 'var(--muted)',
                  }}
                >
                  ძებნა
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto nice-scroll p-3.5 space-y-3.5">
              {/* My Student Code + Invite Link */}
              <div
                className="rounded-xl p-3 space-y-2"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                      შენი სტუდენტური კოდი
                    </div>
                    <div className="font-extrabold text-sm tracking-wider font-mono">
                      {myCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(myCode, 'code')}
                      className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] flex items-center gap-1"
                    >
                      {copiedField === 'code' ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedField === 'code' ? 'დაკოპირდა' : 'კოდი'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(inviteUrl, 'link')}
                      className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] flex items-center gap-1"
                    >
                      {copiedField === 'link' ? <Check size={13} /> : <Link2 size={13} />}
                      <span>{copiedField === 'link' ? 'ბმული დაკოპირდა' : 'მოწვევა'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Search + Add by code trigger */}
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--muted)' }}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ძებნა სახელით, @ნიკით ან ST- კოდით..."
                    className="ep-input w-full !pl-8 !py-2 text-xs min-h-[40px]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  className={`ep-btn ep-oct-btn !px-3 text-xs min-h-[40px] flex items-center gap-1.5 shrink-0 ${
                    showAddForm ? 'active' : 'primary'
                  }`}
                >
                  <UserPlus size={15} />
                  <span>კოდით</span>
                </button>
              </div>

              {notice && (
                <div
                  className="rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5"
                  style={{
                    background: 'var(--card)',
                    border: '1px solid var(--border)',
                    color: notice.startsWith('შეცდომა') ? 'var(--bad)' : 'var(--ok)',
                  }}
                >
                  {notice.startsWith('შეცდომა') ? (
                    <AlertTriangle size={14} className="shrink-0" />
                  ) : (
                    <CheckCircle2 size={14} className="shrink-0" />
                  )}
                  <span>{notice}</span>
                </div>
              )}

              {/* Add by student code */}
              {showAddForm && (
                <form
                  onSubmit={handleCodeSubmit}
                  className="rounded-xl p-3 space-y-2"
                  style={{
                    background: 'var(--card)',
                    border: '1px solid var(--subj-accent)',
                  }}
                >
                  <div className="text-xs font-bold">დაამატე სტუდენტის კოდით ან @ნიკით</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder="მაგ: ST-A4B9C2"
                      className="ep-input flex-1 !py-2 text-xs min-h-[38px]"
                    />
                    <button type="submit" className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs min-h-[38px]">
                      გაგზავნა
                    </button>
                  </div>
                </form>
              )}

              {/* TAB: FRIENDS */}
              {activeTab === 'friends' && (
                <div className="space-y-2">
                  {incomingRequests.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('requests')}
                      className="w-full rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-between cursor-pointer"
                      style={{
                        background: 'var(--subj-soft)',
                        border: '1px solid var(--subj-accent)',
                        color: 'var(--subj-text)',
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Clock size={14} />
                        <span>გაქვს {incomingRequests.length} ახალი მეგობრობის მოთხოვნა</span>
                      </span>
                      <span>ნახვა →</span>
                    </button>
                  )}

                  {mergedFriends.length === 0 ? (
                    <div
                      className="rounded-xl p-5 text-center text-xs space-y-2"
                      style={{
                        background: 'var(--card)',
                        border: '1px dashed var(--border)',
                        color: 'var(--muted)',
                      }}
                    >
                      <div>მეგობრების სია ჯერ ცარიელია.</div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('discover')}
                        className="ep-btn primary !py-1.5 !px-3 text-xs"
                      >
                        იპოვე სტუდენტები
                      </button>
                    </div>
                  ) : (
                    mergedFriends.map((f) => {
                      const onlineNow = isUserOnline(f.updatedAt);
                      const isRecentlyActive =
                        !onlineNow &&
                        f.updatedAt &&
                        Date.now() - new Date(f.updatedAt).getTime() < 24 * 3600 * 1000;
                      const isConfirmingRemove = confirmRemoveId === f.id;
                      const isPickingShare = sharePickerFriendId === f.id;

                      return (
                        <div
                          key={f.id}
                          className="rounded-xl p-2.5 space-y-2"
                          style={{
                            background: 'var(--card)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative shrink-0">
                                {f.avatarUrl ? (
                                  <img
                                    src={f.avatarUrl}
                                    alt={f.name}
                                    className="w-10 h-10 rounded-full object-cover border border-[var(--border)]"
                                  />
                                ) : (
                                  <div
                                    className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs"
                                    style={{
                                      background: 'var(--subj-soft)',
                                      color: 'var(--subj-text)',
                                      border: '1px solid var(--subj-accent)',
                                    }}
                                  >
                                    {getInitials(f.name)}
                                  </div>
                                )}
                                {onlineNow && (
                                  <span
                                    title="ახლა ონლაინ"
                                    className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[var(--card)]"
                                    style={{ background: 'var(--ok)' }}
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-sm truncate">{f.name}</span>
                                  {onlineNow ? (
                                    <span
                                      className="inline-flex items-center gap-1 text-[10px] font-extrabold"
                                      style={{ color: 'var(--ok)' }}
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--ok)]" />
                                      <span>ონლაინ</span>
                                    </span>
                                  ) : isRecentlyActive ? (
                                    <span className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                                      · დღეს
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-[11px] truncate tabular-nums" style={{ color: 'var(--muted)' }}>
                                  {f.studentCode || f.handle} ·{' '}
                                  {f.track === 'abiturient'
                                    ? 'აბიტურიენტი'
                                    : f.track === 'personal'
                                    ? 'პირადი'
                                    : 'ბსსა'}
                                  {typeof f.todayAnswered === 'number'
                                    ? ` · დღეს: ${f.todayAnswered}`
                                    : ''}
                                </div>
                              </div>
                            </div>

                            {isConfirmingRemove ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmRemoveId(null);
                                    if (f.isServer) removeServerFriend(f.id);
                                    else onRemoveFriend(f.id);
                                  }}
                                  className="ep-btn danger-btn !py-1 !px-2 text-[11px] font-bold"
                                >
                                  წაშლა
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveId(null)}
                                  className="ep-btn !py-1 !px-2 text-[11px]"
                                >
                                  არა
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  title="პირადი მიწერა (DM)"
                                  onClick={() => onMessageFriend({ uid: f.id, name: f.name })}
                                  className="ep-btn !p-2 min-w-[34px] min-h-[34px] flex items-center justify-center"
                                >
                                  <MessageCircle size={14} />
                                </button>
                                {personalSubjects.length > 0 && onShareSubjectWithFriend && (
                                  <button
                                    type="button"
                                    title="პირადი საგნის გაზიარება"
                                    onClick={() =>
                                      setSharePickerFriendId(isPickingShare ? null : f.id)
                                    }
                                    className="ep-btn !p-2 min-w-[34px] min-h-[34px] flex items-center justify-center"
                                  >
                                    <Share2 size={14} />
                                  </button>
                                )}
                                {onStartDuelWithFriend && (
                                  <button
                                    type="button"
                                    title="1v1 დუელი"
                                    onClick={() => {
                                      onClose();
                                      onStartDuelWithFriend();
                                    }}
                                    className="ep-btn !p-2 min-w-[34px] min-h-[34px] flex items-center justify-center"
                                  >
                                    <Swords size={14} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="მეგობრიდან წაშლა"
                                  onClick={() => setConfirmRemoveId(f.id)}
                                  className="ep-btn danger-btn !p-2 min-w-[34px] min-h-[34px] flex items-center justify-center"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Inline Quick Share Picker */}
                          {isPickingShare && personalSubjects.length > 0 && onShareSubjectWithFriend && (
                            <div
                              className="rounded-lg p-2 flex items-center gap-1.5"
                              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                            >
                              <select
                                value={shareSubjKey}
                                onChange={(e) => setShareSubjKey(e.target.value)}
                                className="ep-select flex-1 min-w-0 !py-1 !px-2 text-xs"
                              >
                                {personalSubjects.map((s) => (
                                  <option key={s.key} value={s.key}>
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={sharingBusy || !shareSubjKey}
                                onClick={async () => {
                                  setSharingBusy(true);
                                  const ok = await onShareSubjectWithFriend(f.id, f.name, shareSubjKey);
                                  setSharingBusy(false);
                                  setSharePickerFriendId(null);
                                  showToast(
                                    ok
                                      ? `გაზიარდა მეგობართან (${f.name})!`
                                      : 'შეცდომა: გაზიარება ვერ მოხერხდა.'
                                  );
                                }}
                                className="ep-btn primary !py-1 !px-2.5 text-xs shrink-0"
                              >
                                {sharingBusy ? '...' : 'გაგზავნა'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB: REQUESTS */}
              {activeTab === 'requests' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--subj-text)' }}>
                      შემომავალი მოთხოვნები (<span className="tabular-nums">{incomingRequests.length}</span>)
                    </div>
                    {incomingRequests.length === 0 ? (
                      <div className="text-xs py-2" style={{ color: 'var(--muted)' }}>
                        შემომავალი მოთხოვნები არ არის.
                      </div>
                    ) : (
                      incomingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="rounded-xl p-2.5 flex items-center justify-between gap-2"
                          style={{
                            background: 'var(--card)',
                            border: '1px solid var(--subj-accent)',
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
                              style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                            >
                              {getInitials(req.student.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-xs sm:text-sm truncate">{req.student.name}</div>
                              <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                                {req.student.studentCode}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => respondRequest(req.id, 'accept')}
                              className="ep-btn primary !py-1 !px-2.5 text-xs min-h-[32px]"
                            >
                              მიღება
                            </button>
                            <button
                              type="button"
                              onClick={() => respondRequest(req.id, 'decline')}
                              className="ep-btn !py-1 !px-2 text-xs min-h-[32px]"
                            >
                              უარი
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                    <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                      გაგზავნილი მოთხოვნები (<span className="tabular-nums">{outgoingRequests.length}</span>)
                    </div>
                    {outgoingRequests.length === 0 ? (
                      <div className="text-xs py-2" style={{ color: 'var(--muted)' }}>
                        გაგზავნილი მოლოდინის მოთხოვნები არ არის.
                      </div>
                    ) : (
                      outgoingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="rounded-xl p-2.5 flex items-center justify-between gap-2"
                          style={{
                            background: 'var(--card)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-xs sm:text-sm truncate">{req.student.name}</div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                              {req.student.studentCode} · მოლოდინშია
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => cancelOutgoing(req.id)}
                            className="ep-btn danger-btn !py-1 !px-2.5 text-xs min-h-[32px] shrink-0"
                          >
                            გაუქმება
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB: DISCOVER */}
              {activeTab === 'discover' && (
                <div className="space-y-3">
                  {myControlStatus?.status === 'suspended' && (
                    <div
                      className="rounded-xl p-2.5 text-xs font-bold"
                      style={{ background: 'var(--bad-bg)', border: '1px solid var(--bad)' }}
                    >
                      ანგარიში დროებით შეზღუდულია — მეგობრობის მოთხოვნები გამორთულია.
                    </div>
                  )}

                  {/* Same-Faculty Friend Suggestions */}
                  {(profile.facultyName || profile.universityName) && (
                    <div
                      className="rounded-xl p-3 space-y-2"
                      style={{
                        background: 'var(--card)',
                        border: '1px solid var(--subj-accent)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold" style={{ color: 'var(--subj-text)' }}>
                          <GraduationCap size={14} />
                          <span>ფაკულტეტელები — შემოთავაზებული მეგობრები</span>
                        </div>
                        <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                          {facultySuggestions.length}
                        </span>
                      </div>

                      {facultySuggestions.length === 0 ? (
                        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          შენს ფაკულტეტზე ({profile.facultyName || profile.universityName}) სხვა სტუდენტი ჯერ არ გამოჩენილა.
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {facultySuggestions.slice(0, 6).map(({ student: u, matchKind }) => (
                            <div
                              key={`sug-${u.uid}`}
                              className="rounded-xl p-2 flex items-center justify-between gap-2"
                              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold truncate">
                                  {u.name}{' '}
                                  <span className="font-semibold" style={{ color: 'var(--subj-text)' }}>
                                    · {matchKind === 'faculty' ? 'შენი ფაკულტეტი' : 'შენი უნივერსიტეტი'}
                                  </span>
                                </div>
                                <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                                  {u.facultyName || u.universityName || u.studentCode}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={myControlStatus?.status === 'suspended'}
                                onClick={() => sendFriendRequest({ targetUid: u.uid })}
                                className="ep-btn primary !py-1 !px-2.5 text-xs min-h-[30px] flex items-center gap-1 shrink-0 disabled:opacity-50"
                              >
                                <UserPlus size={12} />
                                <span>დამატება</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                      პლატფორმის სტუდენტები (<span className="tabular-nums">{filteredDirectory.length}</span>)
                    </div>
                    {filteredDirectory.length === 0 ? (
                      <div className="text-xs py-3 text-center" style={{ color: 'var(--muted)' }}>
                        სტუდენტები არ მოიძებნა. სცადე ძებნა ან კოდით დამატება.
                      </div>
                    ) : (
                      filteredDirectory.map((u) => {
                        const outReq = outgoingRequests.find((r) => r.toUid === u.uid);
                        const isPending = u.relation === 'outgoing' || Boolean(outReq);
                        const onlineNow = isUserOnline(u.updatedAt);
                        return (
                          <div
                            key={u.uid}
                            className="rounded-xl p-2.5 flex items-center justify-between gap-2.5"
                            style={{
                              background: 'var(--card)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative shrink-0">
                                {u.avatarUrl ? (
                                  <img
                                    src={u.avatarUrl}
                                    alt={u.name}
                                    className="w-9 h-9 rounded-full object-cover border border-[var(--border)]"
                                  />
                                ) : (
                                  <div
                                    className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs"
                                    style={{
                                      background: 'var(--card-2)',
                                      color: 'var(--text)',
                                      border: '1px solid var(--border)',
                                    }}
                                  >
                                    {getInitials(u.name)}
                                  </div>
                                )}
                                {onlineNow && (
                                  <span
                                    title="ახლა ონლაინ"
                                    className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[var(--card)]"
                                    style={{ background: 'var(--ok)' }}
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-xs sm:text-sm truncate">{u.name}</span>
                                  {onlineNow && (
                                    <span
                                      className="inline-flex items-center gap-1 text-[10px] font-extrabold"
                                      style={{ color: 'var(--ok)' }}
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--ok)]" />
                                      <span>ონლაინ</span>
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] truncate tabular-nums" style={{ color: 'var(--muted)' }}>
                                  {u.studentCode} ·{' '}
                                  {u.track === 'abiturient'
                                    ? 'აბიტურიენტი'
                                    : u.track === 'personal'
                                    ? 'პირადი'
                                    : 'ბსსა'}{' '}
                                  · დღეს {u.todayAnswered}
                                </div>
                                {(u.universityName || u.facultyName) && (
                                  <div className="text-[11px] truncate font-semibold" style={{ color: 'var(--subj-text)' }}>
                                    {u.universityName || ''}
                                    {u.facultyName ? ` · ${u.facultyName}` : ''}
                                  </div>
                                )}
                              </div>
                            </div>

                            {isPending ? (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1"
                                style={{ color: 'var(--muted)' }}
                              >
                                <Clock size={12} /> გაგზავნილია
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={myControlStatus?.status === 'suspended'}
                                onClick={() => sendFriendRequest({ targetUid: u.uid })}
                                className="ep-btn primary !py-1.5 !px-2.5 text-xs min-h-[34px] flex items-center gap-1 shrink-0 disabled:opacity-50"
                              >
                                <UserPlus size={13} />
                                <span>დამატება</span>
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {filteredChatParticipants.length > 0 && (
                    <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                      <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        საერთო ჩატის მონაწილეები
                      </div>
                      {filteredChatParticipants.map((u) => (
                        <div
                          key={u.id}
                          className="rounded-xl p-2.5 flex items-center justify-between gap-2.5"
                          style={{
                            background: 'var(--card)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
                              style={{
                                background: 'var(--card-2)',
                                color: 'var(--text)',
                                border: '1px solid var(--border)',
                              }}
                            >
                              {getInitials(u.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-xs sm:text-sm truncate">{u.name}</div>
                              <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                                {u.handle}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onAddFriend({
                                id: u.id,
                                name: u.name,
                                handle: u.handle,
                              })
                            }
                            className="ep-btn primary !py-1.5 !px-2.5 text-xs min-h-[34px] flex items-center gap-1 shrink-0"
                          >
                            <UserPlus size={13} />
                            <span>დამატება</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
};
