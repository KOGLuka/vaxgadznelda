import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart2,
  BookOpen,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  Cloud,
  Download,
  FileText,
  GraduationCap,
  Inbox,
  Info,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Maximize2,
  Megaphone,
  MessageCircle,
  Minimize2,
  Paperclip,
  Pin,
  Plus,
  RefreshCw,
  Reply,
  Rocket,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Star,
  Trash2,
  Unlock,
  User as UserIcon,
  X,
} from 'lucide-react';
import { VoiceInputButton } from './VoiceInputButton';
import { FeedbackModal } from './FeedbackModal';
import type {
  ChatMessage,
  ChatPollData,
  ChatRole,
  ChatRoomSettings,
  DeveloperAnnouncement,
  DirectMessage,
  DmConversation,
  DmRecipient,
  SubjectMeta,
  UserControlRecord,
  UserProfile,
} from '../types';
import { apiFetch, apiUrl, readJsonSafe } from '../utils/api';
import { getInitials, isUserOnline } from '../utils/platform';
import { parseShareChatMarkers } from '../utils/personalShare';
import { MathText } from './MathText';
import {
  DEV_BROADCAST_USER_ID,
  deleteSbDeveloperAnnouncement,
  deleteSbDm,
  deleteSbPublicMessage,
  fetchSbDeveloperAnnouncements,
  fetchSbDmInbox,
  fetchSbDmThread,
  fetchSbPublicMessages,
  resolveSbChatFileUrl,
  sendSbDeveloperAnnouncement,
  sendSbDm,
  sendSbPublicMessage,
} from '../utils/supabaseService';

export interface DmPartnerTarget {
  uid: string;
  name: string;
  role?: 'student' | 'lecturer';
  nonce: number;
}

interface ChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sb: SupabaseClient | null;
  me: User | null;
  clientUid: string;
  profile: UserProfile;
  isDeveloper?: boolean;
  personalSubjects?: SubjectMeta[];
  onImportSharedCode?: (code: string) => Promise<{ ok: boolean; message: string }>;
  onBuildShareMarkerForSubject?: (subjectKey: string) => Promise<string | null>;
  onOpenAuth: () => void;
  onUnreadIncrement: () => void;
  onClearUnread: () => void;
  onDmUnreadChange?: (count: number) => void;
  onDmSent?: () => void;
  draftMention?: { text: string; nonce: number } | null;
  initialDmPartner?: DmPartnerTarget | null;
  myControlStatus?: UserControlRecord | null;
}

const QUICK_EMOJIS = [
  '👍', '❤️', '🔥', '💡', '✅', '🎉', '😂', '😅',
  '👏', '🙏', '📚', '✍️', '🎧', '🎓', '🚀', '⚡',
  '🌟', '💯', '🤔', '❓', '😎', '🥳', '🤝', '💪',
];

const REACTION_EMOJIS = ['👍', '❤️', '🔥', '💡', '✅', '😂', '🎉', '❓'];

const LS_CHAT_MODE = 'study_chat_layout_mode';
const LS_ANN_SEEN = 'study_dev_ann_last_seen';

const ROLE_META: Record<ChatRole, { label: string; color: string }> = {
  admin: { label: 'ადმინი', color: 'var(--bad)' },
  moderator: { label: 'მოდერატორი', color: 'var(--warn)' },
  lecturer: { label: 'ლექტორი', color: 'var(--subj-text)' },
  vip: { label: 'VIP', color: 'var(--ok)' },
  student: { label: '', color: '' },
};

const DEFAULT_ROOM_SETTINGS: ChatRoomSettings = {
  locked: false,
  slowModeSec: 0,
  allowPollsAll: true,
  allowMediaAll: true,
  pinnedMessageId: null,
};

type RichSegment =
  | { type: 'text'; text: string }
  | { type: 'image'; url: string; name?: string }
  | {
      type: 'share';
      shareCode: string;
      title?: string;
      questionCount?: number;
      materialCount?: number;
    }
  | { type: 'poll'; poll: ChatPollData };

function parseTextWithImagesAndShares(chunk: string): RichSegment[] {
  const imgRegex = /\[EP_IMG:([^\]|]+)(?:\|([^\]]*))?\]/g;
  const out: RichSegment[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = imgRegex.exec(chunk)) !== null) {
    if (m.index > lastIdx) {
      parseShareChatMarkers(chunk.slice(lastIdx, m.index)).forEach((s) => {
        if (s.type === 'text') out.push({ type: 'text', text: s.text || '' });
        else if (s.shareCode) {
          out.push({
            type: 'share',
            shareCode: s.shareCode,
            title: s.title,
            questionCount: s.questionCount,
            materialCount: s.materialCount,
          });
        }
      });
    }
    const rawUrl = (m[1] || '').trim();
    if (/^(https?:\/\/|\/api\/|data:image\/)/i.test(rawUrl)) {
      out.push({ type: 'image', url: rawUrl, name: (m[2] || '').trim() || undefined });
    }
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < chunk.length) {
    parseShareChatMarkers(chunk.slice(lastIdx)).forEach((s) => {
      if (s.type === 'text') out.push({ type: 'text', text: s.text || '' });
      else if (s.shareCode) {
        out.push({
          type: 'share',
          shareCode: s.shareCode,
          title: s.title,
          questionCount: s.questionCount,
          materialCount: s.materialCount,
        });
      }
    });
  }
  return out;
}

function parseRichChatSegments(rawBody: string): RichSegment[] {
  const regex = /\[EP_POLL:(\{[\s\S]*?\})\]/g;
  const out: RichSegment[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawBody)) !== null) {
    if (match.index > lastIdx) {
      const before = rawBody.slice(lastIdx, match.index);
      out.push(...parseTextWithImagesAndShares(before));
    }
    try {
      const parsed = JSON.parse(match[1]) as ChatPollData;
      if (parsed && parsed.id && parsed.question && Array.isArray(parsed.options)) {
        out.push({ type: 'poll', poll: parsed });
      }
    } catch {
      out.push({ type: 'text', text: match[0] });
    }
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < rawBody.length) {
    out.push(...parseTextWithImagesAndShares(rawBody.slice(lastIdx)));
  }
  return out;
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  isOpen,
  onClose,
  sb,
  me,
  clientUid,
  profile,
  isDeveloper = false,
  personalSubjects = [],
  onImportSharedCode,
  onBuildShareMarkerForSubject,
  onOpenAuth,
  onUnreadIncrement,
  onClearUnread,
  onDmUnreadChange,
  onDmSent,
  draftMention,
  initialDmPartner,
  myControlStatus,
}) => {
  const isChatRestricted =
    myControlStatus?.status === 'muted' || myControlStatus?.status === 'suspended';
  const [activeTab, setActiveTab] = useState<'public' | 'inbox' | 'announcements'>('public');
  const [chatMode, setChatMode] = useState<'compact' | 'expanded'>(() => {
    try {
      const saved = localStorage.getItem(LS_CHAT_MODE);
      if (saved === 'expanded' || saved === 'compact') return saved;
    } catch {
      // ignore
    }
    return 'compact';
  });
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);

  // Developer broadcasts state
  const [announcements, setAnnouncements] = useState<DeveloperAnnouncement[]>([]);
  const [annLastSeenAt, setAnnLastSeenAt] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_ANN_SEEN) || '';
    } catch {
      return '';
    }
  });
  const [dismissedBannerId, setDismissedBannerId] = useState<string>('');
  const [annTitle, setAnnTitle] = useState('');
  const [annBadge, setAnnBadge] = useState<'info' | 'update' | 'important'>('update');
  const [annBody, setAnnBody] = useState('');
  const [annSending, setAnnSending] = useState(false);
  const [annError, setAnnError] = useState('');

  // Public room state
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-local',
      user_id: 'system-guide',
      name: 'სასწავლო ჯგუფი',
      body: 'გამარჯობა! აქ შეგიძლიათ გაუზიაროთ ერთმანეთს კონსპექტები, ფოტოები და საგამოცდო კითხვები.',
      created_at: new Date().toISOString(),
    },
  ]);
  const [text, setText] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string>('');
  const [statusNote, setStatusNote] = useState('');
  const [sending, setSending] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Private DM & Inbox state
  const [conversations, setConversations] = useState<DmConversation[]>([]);
  const [recipients, setRecipients] = useState<DmRecipient[]>([]);
  const [dmUnreadTotal, setDmUnreadTotal] = useState(0);
  const [activePartner, setActivePartner] = useState<{
    uid: string;
    name: string;
    role: 'student' | 'lecturer';
  } | null>(null);
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([]);
  const [dmText, setDmText] = useState('');
  const [pendingDmFile, setPendingDmFile] = useState<File | null>(null);
  const [pendingDmPreviewUrl, setPendingDmPreviewUrl] = useState('');
  const [dmSending, setDmSending] = useState(false);
  const [dmError, setDmError] = useState('');
  const [showDmEmojis, setShowDmEmojis] = useState(false);
  const [openReactPickerId, setOpenReactPickerId] = useState<string | null>(null);
  const [showNewDmPicker, setShowNewDmPicker] = useState(false);
  const [recipientFilter, setRecipientFilter] = useState('');
  const [serverPublicOk, setServerPublicOk] = useState(true);
  const [publicMode, setPublicMode] = useState<'supabase' | 'server'>('supabase');
  const [dmFallbackToServer, setDmFallbackToServer] = useState(false);
  const [replyToPublic, setReplyToPublic] = useState<{ name: string; snippet: string } | null>(null);
  const [replyToDm, setReplyToDm] = useState<{ name: string; snippet: string } | null>(null);
  const [showShareSubjPicker, setShowShareSubjPicker] = useState<'public' | 'dm' | null>(null);
  const [shareBusyKey, setShareBusyKey] = useState<string | null>(null);
  const [importedCodes, setImportedCodes] = useState<Record<string, 'loading' | 'done' | 'err'>>({});
  const [importCodeToast, setImportCodeToast] = useState('');

  // Chat roles, room settings, interactive polls & live camera
  const [chatSettings, setChatSettings] = useState<ChatRoomSettings>(DEFAULT_ROOM_SETTINGS);
  const [chatRoles, setChatRoles] = useState<Record<string, ChatRole>>({});
  const [pollVotes, setPollVotes] = useState<Record<string, Record<string, string[]>>>({});
  const [showModerationPanel, setShowModerationPanel] = useState(false);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollAllowMultiple, setPollAllowMultiple] = useState(false);

  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraTargetTab, setCameraTargetTab] = useState<'public' | 'dm'>('public');
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraPermissionState, setCameraPermissionState] = useState<
    'checking' | 'prompt' | 'granted' | 'denied'
  >('prompt');
  const [cameraStreamActive, setCameraStreamActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);
  const dmFileInputRef = useRef<HTMLInputElement>(null);

  const effectiveUid = me?.id || clientUid;

  const myChatRole: ChatRole = isDeveloper
    ? 'admin'
    : chatRoles[effectiveUid] || 'student';
  const isModerator = isDeveloper || myChatRole === 'admin' || myChatRole === 'moderator';

  const loadChatMeta = useCallback(async () => {
    try {
      const res = await apiFetch('/api/chat/meta');
      if (!res.ok) return;
      const d = (await res.json()) as {
        settings?: ChatRoomSettings;
        roles?: Record<string, ChatRole>;
        pollVotes?: Record<string, Record<string, string[]>>;
      };
      if (d?.settings) setChatSettings({ ...DEFAULT_ROOM_SETTINGS, ...d.settings });
      if (d?.roles) setChatRoles(d.roles);
      if (d?.pollVotes) setPollVotes(d.pollVotes);
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void loadChatMeta();
    const id = window.setInterval(() => {
      void loadChatMeta();
    }, 8000);
    return () => window.clearInterval(id);
  }, [isOpen, loadChatMeta]);

  const stopCameraStream = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((tr) => tr.stop());
      cameraStreamRef.current = null;
    }
    setCameraStreamActive(false);
  }, []);

  const startCameraStream = useCallback(
    async (facing: 'environment' | 'user') => {
      stopCameraStream();
      setCameraError('');
      setCameraBusy(true);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraBusy(false);
        setCameraPermissionState('denied');
        setCameraError('ბრაუზერს პირდაპირი კამერა არ აქვს — გამოიყენეთ სისტემური კამერა ან ფაილის არჩევა.');
        return;
      }
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: facing },
            audio: false,
          });
        } catch (innerErr: any) {
          if (innerErr?.name === 'OverconstrainedError' || innerErr?.name === 'NotFoundError') {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw innerErr;
          }
        }
        cameraStreamRef.current = stream;
        setCameraPermissionState('granted');
        setCameraStreamActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err: any) {
        const name = String(err?.name || '');
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          setCameraPermissionState('denied');
          setCameraError(
            'ბრაუზერში კამერის ნებართვა უარყოფილია — დაუშვით კამერა საიტის პარამეტრებიდან და დააჭირეთ „ხელახლა ცდა“-ს, ან აირჩიეთ ფოტო მოწყობილობიდან.'
          );
        } else {
          setCameraPermissionState('prompt');
          setCameraError('კამერაზე წვდომა ვერ მიიღო — შეგიძლიათ აირჩიოთ ფოტო სისტემური კამერიდან.');
        }
      } finally {
        setCameraBusy(false);
      }
    },
    [stopCameraStream]
  );

  const openCameraModal = useCallback(
    async (target: 'public' | 'dm') => {
      setCameraTargetTab(target);
      setCameraError('');
      setCameraModalOpen(true);
      try {
        if (navigator.permissions?.query) {
          setCameraPermissionState('checking');
          const status = await navigator.permissions.query({ name: 'camera' as PermissionName });
          if (status.state === 'granted') {
            setCameraPermissionState('granted');
            void startCameraStream(cameraFacing);
            return;
          }
          if (status.state === 'denied') {
            setCameraPermissionState('denied');
            setCameraError(
              'კამერაზე წვდომა დაბლოკილია ბრაუზერში — ჩართეთ ნებართვა და დააჭირეთ „ხელახლა ცდა“-ს.'
            );
            return;
          }
        }
      } catch {
        // Permissions API unsupported (Safari / Firefox) — fall back to explicit prompt button
      }
      setCameraPermissionState('prompt');
    },
    [cameraFacing, startCameraStream]
  );

  useEffect(() => {
    if (!cameraModalOpen) {
      stopCameraStream();
    }
    return () => stopCameraStream();
  }, [cameraModalOpen, stopCameraStream]);

  const listRef = useRef<HTMLDivElement>(null);
  const dmListRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const signedCacheRef = useRef<Record<string, string>>({});
  const seenPublicIdsRef = useRef<Set<string>>(new Set());
  const initialPublicLoadDoneRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  const useServerPublicFallbackRef = useRef(false);
  const useServerDmFallbackRef = useRef(false);

  const activePartnerRef = useRef(activePartner);
  const activeTabRef = useRef(activeTab);
  const conversationsRef = useRef(conversations);
  const onUnreadIncrementRef = useRef(onUnreadIncrement);
  const onClearUnreadRef = useRef(onClearUnread);
  const onDmUnreadChangeRef = useRef(onDmUnreadChange);

  useEffect(() => {
    activePartnerRef.current = activePartner;
  }, [activePartner]);
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  useEffect(() => {
    onUnreadIncrementRef.current = onUnreadIncrement;
  }, [onUnreadIncrement]);
  useEffect(() => {
    onClearUnreadRef.current = onClearUnread;
  }, [onClearUnread]);
  useEffect(() => {
    onDmUnreadChangeRef.current = onDmUnreadChange;
  }, [onDmUnreadChange]);

  const toggleChatMode = () => {
    setChatMode((prev) => {
      const next = prev === 'compact' ? 'expanded' : 'compact';
      try {
        localStorage.setItem(LS_CHAT_MODE, next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen && activeTab === 'public') {
      onClearUnreadRef.current();
    }
    if (isOpen && activeTab === 'announcements' && announcements.length > 0) {
      const newestIso = announcements[0]?.createdAt || new Date().toISOString();
      setAnnLastSeenAt(newestIso);
      try {
        localStorage.setItem(LS_ANN_SEEN, newestIso);
      } catch {
        // ignore
      }
    }
  }, [isOpen, activeTab, announcements]);

  useEffect(() => {
    if (draftMention?.text) {
      setActiveTab('public');
      setText((prev) => (prev.trim() ? `${prev} ${draftMention.text}` : draftMention.text));
    }
  }, [draftMention]);

  useEffect(() => {
    if (initialDmPartner?.uid) {
      setActiveTab('inbox');
      setActivePartner({
        uid: initialDmPartner.uid,
        name: initialDmPartner.name,
        role: initialDmPartner.role || 'student',
      });
      setShowNewDmPicker(false);
    }
  }, [initialDmPartner]);

  useEffect(() => {
    if (listRef.current && activeTab === 'public') {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isOpen, activeTab]);

  useEffect(() => {
    if (dmListRef.current && activeTab === 'inbox' && activePartner) {
      dmListRef.current.scrollTop = dmListRef.current.scrollHeight;
    }
  }, [dmMessages, activeTab, activePartner]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxUrl) setLightboxUrl(null);
        else onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, lightboxUrl, onClose]);

  const loadInbox = useCallback(async () => {
    if (!effectiveUid) return;
    if (sb && !useServerDmFallbackRef.current) {
      const sbRes = await fetchSbDmInbox(sb, effectiveUid);
      if (sbRes.ok) {
        setDmFallbackToServer(false);
        setConversations(sbRes.data.conversations);
        setRecipients(sbRes.data.recipients);
        setDmUnreadTotal(sbRes.data.totalUnread);
        onDmUnreadChangeRef.current?.(sbRes.data.totalUnread);
        return;
      }
      if (!sbRes.fallback && me) return;
      useServerDmFallbackRef.current = true;
      setDmFallbackToServer(true);
    }
    try {
      const res = await apiFetch(`/api/chat/dm/inbox?uid=${encodeURIComponent(effectiveUid)}`);
      if (!res.ok) return;
      const data = await res.json();
      setConversations(Array.isArray(data.conversations) ? data.conversations : []);
      setRecipients(Array.isArray(data.recipients) ? data.recipients : []);
      const total = Number(data.totalUnread) || 0;
      setDmUnreadTotal(total);
      onDmUnreadChangeRef.current?.(total);
    } catch {
      // ignore offline
    }
  }, [sb, effectiveUid, me]);

  const loadThread = useCallback(
    async (partnerUid: string) => {
      if (!effectiveUid || !partnerUid) return;
      const markPartnerReadLocally = () => {
        setConversations((prev) => {
          const hasPartner = prev.some((c) => c.partnerUid === partnerUid);
          if (!hasPartner) return prev;
          let changed = false;
          const next = prev.map((c) => {
            if (c.partnerUid === partnerUid && c.unreadCount > 0) {
              changed = true;
              return { ...c, unreadCount: 0 };
            }
            return c;
          });
          if (changed) {
            const total = next.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
            setDmUnreadTotal(total);
            onDmUnreadChangeRef.current?.(total);
          }
          return changed ? next : prev;
        });
      };

      if (sb && !useServerDmFallbackRef.current) {
        const sbRes = await fetchSbDmThread(sb, effectiveUid, partnerUid);
        if (sbRes.ok) {
          setDmMessages(sbRes.data);
          markPartnerReadLocally();
          if (!conversationsRef.current.some((c) => c.partnerUid === partnerUid)) {
            void loadInbox();
          }
          return;
        }
        if (!sbRes.fallback && me) return;
        useServerDmFallbackRef.current = true;
        setDmFallbackToServer(true);
      }
      try {
        const res = await apiFetch(
          `/api/chat/dm/thread?uid=${encodeURIComponent(effectiveUid)}&partnerUid=${encodeURIComponent(
            partnerUid
          )}`
        );
        if (!res.ok) return;
        const data = await res.json();
        setDmMessages(Array.isArray(data.messages) ? data.messages : []);
        markPartnerReadLocally();
        if (!conversationsRef.current.some((c) => c.partnerUid === partnerUid)) {
          void loadInbox();
        }
      } catch {
        // ignore offline
      }
    },
    [sb, effectiveUid, me, loadInbox]
  );

  // Initial lightweight inbox fetch (when uid changes or drawer opens) — no background sockets when closed
  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  useEffect(() => {
    if (isOpen) {
      void loadInbox();
    }
  }, [isOpen, loadInbox]);

  // Supabase Realtime for Direct Messages (active ONLY while drawer is open)
  useEffect(() => {
    if (!isOpen || !sb || !effectiveUid || dmFallbackToServer) return;
    const channel = sb
      .channel(`dm-room-${effectiveUid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'direct_messages' },
        (payload) => {
          type RawDmRow = {
            id?: string;
            from_uid?: string;
            from_name?: string;
            to_uid?: string;
            to_name?: string;
            body?: string;
            created_at?: string;
            read_at?: string | null;
          };
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as RawDmRow | null;
            if (oldRow?.id) {
              setDmMessages((prev) => prev.filter((m) => m.id !== String(oldRow.id)));
            }
            return;
          }

          const row = payload.new as RawDmRow | null;
          if (!row?.id) return;
          if (row.from_uid !== effectiveUid && row.to_uid !== effectiveUid) return;

          const incoming: DirectMessage = {
            id: String(row.id),
            fromUid: String(row.from_uid || ''),
            fromName: String(row.from_name || ''),
            toUid: String(row.to_uid || ''),
            toName: String(row.to_name || ''),
            body: String(row.body || ''),
            createdAt: String(row.created_at || new Date().toISOString()),
            readAt: row.read_at || null,
          };

          const partnerUid =
            incoming.fromUid === effectiveUid ? incoming.toUid : incoming.fromUid;
          const partnerName =
            incoming.fromUid === effectiveUid ? incoming.toName : incoming.fromName;
          const isViewingPartner =
            activeTabRef.current === 'inbox' && activePartnerRef.current?.uid === partnerUid;

          if (activePartnerRef.current?.uid === partnerUid) {
            setDmMessages((prev) => {
              const exists = prev.some((m) => m.id === incoming.id);
              if (payload.eventType === 'INSERT') {
                return exists ? prev : [...prev, incoming];
              }
              return exists
                ? prev.map((m) => (m.id === incoming.id ? { ...m, ...incoming } : m))
                : prev;
            });
            if (isViewingPartner && incoming.toUid === effectiveUid && !incoming.readAt) {
              void sb
                .from('direct_messages')
                .update({ read_at: new Date().toISOString() })
                .eq('id', incoming.id);
            }
          }

          if (payload.eventType === 'INSERT') {
            const shouldIncrementUnread =
              incoming.toUid === effectiveUid && !incoming.readAt && !isViewingPartner;
            setConversations((prev) => {
              const existingIdx = prev.findIndex((c) => c.partnerUid === partnerUid);
              let next: DmConversation[];
              if (existingIdx >= 0) {
                const existing = prev[existingIdx];
                const updated: DmConversation = {
                  ...existing,
                  lastMessage: incoming.body,
                  lastAt: incoming.createdAt,
                  unreadCount: shouldIncrementUnread
                    ? (existing.unreadCount || 0) + 1
                    : existing.unreadCount,
                };
                next = [updated, ...prev.filter((_, i) => i !== existingIdx)];
              } else {
                const createdConv: DmConversation = {
                  partnerUid,
                  partnerName: partnerName || 'მომხმარებელი',
                  partnerRole: 'student',
                  lastMessage: incoming.body,
                  lastAt: incoming.createdAt,
                  unreadCount: shouldIncrementUnread ? 1 : 0,
                };
                next = [createdConv, ...prev];
              }
              const total = next.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
              setDmUnreadTotal(total);
              onDmUnreadChangeRef.current?.(total);
              return next;
            });
          } else if (payload.eventType === 'UPDATE' && incoming.readAt && incoming.toUid === effectiveUid) {
            setConversations((prev) => {
              const idx = prev.findIndex((c) => c.partnerUid === partnerUid);
              if (idx < 0 || prev[idx].unreadCount <= 0) return prev;
              const next = prev.map((c, i) =>
                i === idx ? { ...c, unreadCount: Math.max(0, c.unreadCount - 1) } : c
              );
              const total = next.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
              setDmUnreadTotal(total);
              onDmUnreadChangeRef.current?.(total);
              return next;
            });
          }
        }
      )
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, [isOpen, sb, effectiveUid, dmFallbackToServer]);

  // Fallback polling ONLY when drawer is open on inbox and Supabase Realtime is not active
  useEffect(() => {
    if (!isOpen || (sb && !dmFallbackToServer)) return;
    const interval = setInterval(() => {
      if (activeTabRef.current === 'inbox') {
        const partner = activePartnerRef.current;
        if (partner?.uid) {
          void loadThread(partner.uid);
        } else {
          void loadInbox();
        }
      }
    }, 4500);
    return () => clearInterval(interval);
  }, [sb, dmFallbackToServer, isOpen, loadInbox, loadThread]);

  useEffect(() => {
    if (isOpen && activeTab === 'inbox' && activePartner?.uid) {
      void loadThread(activePartner.uid);
    }
  }, [isOpen, activeTab, activePartner?.uid, loadThread]);

  const clearPendingDmFile = () => {
    if (pendingDmPreviewUrl) {
      try {
        URL.revokeObjectURL(pendingDmPreviewUrl);
      } catch {
        // ignore
      }
    }
    setPendingDmFile(null);
    setPendingDmPreviewUrl('');
  };

  const handleDmFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      setDmError('ფაილი 8MB-ზე დიდია.');
      e.target.value = '';
      return;
    }
    setDmError('');
    setPendingDmFile(f);
    if (f.type.startsWith('image/')) {
      setPendingDmPreviewUrl(URL.createObjectURL(f));
    } else {
      setPendingDmPreviewUrl('');
    }
    e.target.value = '';
  };

  const sendDirectMessage = async (overrideBody?: string) => {
    if (isChatRestricted) {
      setDmError(
        myControlStatus?.reason
          ? `შეტყობინებების გაგზავნა შეზღუდულია (${myControlStatus.reason})`
          : 'შეტყობინებების გაგზავნა შეზღუდულია ადმინისტრატორის მიერ.'
      );
      return;
    }
    const rawClean = (overrideBody ?? dmText).trim();
    const attachedFile = overrideBody ? null : pendingDmFile;
    if ((!rawClean && !attachedFile) || !activePartner || dmSending) return;
    setDmSending(true);
    setDmError('');
    try {
      let mediaTag = '';
      if (attachedFile) {
        let uploadedUrl = '';
        if (sb) {
          try {
            const ext = (attachedFile.name.match(/\.[A-Za-z0-9]{1,8}$/) || ['.jpg'])[0];
            const safeOwner = (effectiveUid || 'anon').replace(/[^A-Za-z0-9_-]/g, '_');
            const storagePath = `dm_${safeOwner}/${Date.now()}${ext}`;
            const up = await sb.storage.from('chat').upload(storagePath, attachedFile, {
              contentType: attachedFile.type || 'image/jpeg',
            });
            if (!up.error) {
              const resolved = await resolveSbChatFileUrl(sb, storagePath, signedCacheRef.current);
              if (resolved) uploadedUrl = resolved;
            }
          } catch {
            // fallback below
          }
        }
        if (!uploadedUrl) {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('read failed'));
            reader.readAsDataURL(attachedFile);
          });
          const upRes = await apiFetch('/api/media/study/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: attachedFile.name,
              mimeType: attachedFile.type || 'image/jpeg',
              dataBase64: dataUrl,
            }),
          });
          const upJson = await readJsonSafe<{ url?: string }>(upRes);
          if (upRes.ok && upJson?.url) {
            uploadedUrl = upJson.url;
          }
        }
        if (!uploadedUrl) {
          setDmError('ფოტოს ატვირთვა ვერ მოხერხდა.');
          setDmSending(false);
          return;
        }
        mediaTag = `[EP_IMG:${uploadedUrl}|${attachedFile.name.slice(0, 60)}]`;
      }

      const combinedRaw = [rawClean, mediaTag].filter(Boolean).join('\n');
      const clean =
        !overrideBody && replyToDm
          ? `> ${replyToDm.name}: ${replyToDm.snippet}\n${combinedRaw}`
          : combinedRaw;

      if (sb && !useServerDmFallbackRef.current) {
        const sbRes = await sendSbDm(sb, {
          fromUid: effectiveUid,
          fromName: profile.name,
          toUid: activePartner.uid,
          toName: activePartner.name,
          body: clean,
        });
        if (sbRes.ok) {
          const sentMsg = sbRes.data;
          setDmMessages((prev) =>
            prev.some((m) => m.id === sentMsg.id) ? prev : [...prev, sentMsg]
          );
          if (!overrideBody) {
            setDmText('');
            setReplyToDm(null);
            clearPendingDmFile();
          }
          onDmSent?.();
          return;
        }
        if (!sbRes.fallback && me) {
          setDmError(sbRes.error || 'შეტყობინება ვერ გაიგზავნა.');
          return;
        }
        useServerDmFallbackRef.current = true;
        setDmFallbackToServer(true);
      }

      const res = await apiFetch('/api/chat/dm/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromUid: effectiveUid,
          fromName: profile.name,
          toUid: activePartner.uid,
          toName: activePartner.name,
          body: clean,
        }),
      });
      const data = await readJsonSafe<{ error?: string; message?: DirectMessage }>(res);
      if (!res.ok || !data) {
        setDmError(data?.error || 'შეტყობინება ვერ გაიგზავნა (სერვერის მარშრუტი მიუწვდომელია).');
        return;
      }
      const savedDm = data.message;
      if (savedDm) {
        setDmMessages((prev) => [...prev, savedDm]);
      }
      if (!overrideBody) {
        setDmText('');
        setReplyToDm(null);
        clearPendingDmFile();
      }
      onDmSent?.();
      loadInbox();
    } catch {
      setDmError('კავშირი ვერ მოხერხდა.');
    } finally {
      setDmSending(false);
    }
  };

  const deleteDirectMessage = async (msgId: string) => {
    if (sb && !useServerDmFallbackRef.current) {
      const sbRes = await deleteSbDm(sb, msgId, effectiveUid);
      if (sbRes.ok) {
        setDmMessages((prev) => prev.filter((m) => m.id !== msgId));
        return;
      }
      if (!sbRes.fallback && me) return;
      useServerDmFallbackRef.current = true;
      setDmFallbackToServer(true);
    }
    try {
      const res = await apiFetch(
        `/api/chat/dm/${encodeURIComponent(msgId)}?uid=${encodeURIComponent(effectiveUid)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setDmMessages((prev) => prev.filter((m) => m.id !== msgId));
      }
    } catch {
      // ignore
    }
  };

  const toggleDmReaction = async (msgId: string, emoji: string) => {
    const reactUid = clientUid || (me ? me.id : '');
    if (!reactUid) return;
    setOpenReactPickerId(null);
    setDmMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const curr = { ...(m.reactions || {}) };
        const arr = [...(curr[emoji] || [])];
        const idx = arr.indexOf(reactUid);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(reactUid);
        if (arr.length) curr[emoji] = arr;
        else delete curr[emoji];
        return { ...m, reactions: curr };
      })
    );
    try {
      await apiFetch(`/api/chat/dm/${encodeURIComponent(msgId)}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: reactUid, emoji }),
      });
    } catch {
      // ignore offline
    }
  };

  const loadAnnouncements = useCallback(async () => {
    const merged = new Map<string, DeveloperAnnouncement>();
    if (sb) {
      const sbRes = await fetchSbDeveloperAnnouncements(sb);
      if (sbRes.ok) {
        sbRes.data.forEach((a) => merged.set(a.id, a));
      }
    }
    try {
      const res = await apiFetch('/api/announcements');
      const data = await readJsonSafe<{ announcements?: DeveloperAnnouncement[] }>(res);
      if (res.ok && Array.isArray(data?.announcements)) {
        data.announcements.forEach((a) => {
          if (!merged.has(a.id)) merged.set(a.id, a);
        });
      }
    } catch {
      // ignore offline
    }
    const list = Array.from(merged.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    setAnnouncements(list);
  }, [sb]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements, isOpen]);

  const publishDeveloperAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDeveloper || annSending) return;
    const cleanBody = annBody.trim();
    if (!cleanBody) {
      setAnnError('შეიყვანე განცხადების ტექსტი.');
      return;
    }
    setAnnSending(true);
    setAnnError('');
    const titleVal = annTitle.trim() || 'დეველოპერის შეტყობინება';

    try {
      let created: DeveloperAnnouncement | null = null;

      if (sb) {
        const sbRes = await sendSbDeveloperAnnouncement(sb, {
          title: titleVal,
          body: cleanBody,
          badge: annBadge,
        });
        if (sbRes.ok) {
          created = sbRes.data;
        }
      }

      try {
        const res = await apiFetch('/api/announcements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: titleVal,
            body: cleanBody,
            badge: annBadge,
            authorName: profile.name || 'დეველოპერი',
          }),
        });
        const data = await readJsonSafe<{ announcement?: DeveloperAnnouncement; error?: string }>(res);
        if (res.ok && data?.announcement && !created) {
          created = data.announcement;
        } else if (!created && !res.ok) {
          setAnnError(data?.error || 'შეტყობინების გაგზავნა ვერ მოხერხდა.');
        }
      } catch {
        if (!created) {
          setAnnError('სერვერთან კავშირი ვერ მოხერხდა.');
        }
      }

      if (created) {
        setAnnouncements((prev) => [created!, ...prev.filter((a) => a.id !== created!.id)]);
        setAnnTitle('');
        setAnnBody('');
        setAnnLastSeenAt(created.createdAt);
        try {
          localStorage.setItem(LS_ANN_SEEN, created.createdAt);
        } catch {
          // ignore
        }
      }
    } finally {
      setAnnSending(false);
    }
  };

  const removeDeveloperAnnouncement = async (id: string) => {
    if (!isDeveloper) return;
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    if (sb) {
      await deleteSbDeveloperAnnouncement(sb, id).catch(() => {});
    }
    await apiFetch(`/api/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }).catch(() => {});
  };

  const loadServerPublicMessages = useCallback(async () => {
    try {
      const res = await apiFetch('/api/chat/public');
      if (!res.ok) {
        setServerPublicOk(false);
        return;
      }
      const data = await res.json();
      const rows = Array.isArray(data.messages) ? (data.messages as ChatMessage[]) : [];
      setServerPublicOk(true);

      if (initialPublicLoadDoneRef.current && !isOpenRef.current) {
        let newCount = 0;
        for (const m of rows) {
          if (!seenPublicIdsRef.current.has(m.id) && m.user_id !== effectiveUid) {
            newCount += 1;
          }
        }
        for (let i = 0; i < newCount; i++) {
          onUnreadIncrementRef.current();
        }
      }
      rows.forEach((m) => seenPublicIdsRef.current.add(m.id));
      initialPublicLoadDoneRef.current = true;

      if (rows.length > 0) {
        setMessages((prev) => {
          if (
            prev.length === rows.length &&
            prev[prev.length - 1]?.id === rows[rows.length - 1]?.id
          ) {
            return prev;
          }
          return rows;
        });
      }
    } catch {
      setServerPublicOk(false);
    }
  }, [effectiveUid]);

  // One-time initial public message fetch on boot (no open background WebSocket while closed)
  useEffect(() => {
    let active = true;
    (async () => {
      if (!sb || useServerPublicFallbackRef.current) {
        await loadServerPublicMessages();
        return;
      }
      const sbRes = await fetchSbPublicMessages(sb, signedCacheRef.current);
      if (!active) return;
      if (sbRes.ok) {
        setPublicMode('supabase');
        setServerPublicOk(true);
        if (sbRes.data.length > 0) {
          sbRes.data.forEach((m) => seenPublicIdsRef.current.add(m.id));
          setMessages(sbRes.data);
        }
        initialPublicLoadDoneRef.current = true;
      } else if (sbRes.fallback || !me) {
        useServerPublicFallbackRef.current = true;
        setPublicMode('server');
        await loadServerPublicMessages();
      }
    })();
    return () => {
      active = false;
    };
  }, [sb, me, loadServerPublicMessages]);

  // Public Chat Realtime: subscribed ONLY when drawer is open (avoids WebSocket churn & 200-conn exhaustion)
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    let channel: ReturnType<SupabaseClient['channel']> | null = null;
    let pollId: ReturnType<typeof setInterval> | null = null;

    const startServerFallbackPolling = () => {
      if (!active) return;
      useServerPublicFallbackRef.current = true;
      setPublicMode('server');
      void loadServerPublicMessages();
      pollId = setInterval(() => {
        void loadServerPublicMessages();
      }, 4500);
    };

    if (!sb || useServerPublicFallbackRef.current) {
      startServerFallbackPolling();
      return () => {
        active = false;
        if (pollId) clearInterval(pollId);
      };
    }

    (async () => {
      const sbRes = await fetchSbPublicMessages(sb, signedCacheRef.current);
      if (!active) return;
      if (!sbRes.ok) {
        if (sbRes.fallback || !me) {
          startServerFallbackPolling();
        } else {
          setServerPublicOk(false);
          setStatusNote(`შეცდომა: Supabase ჩატი — ${sbRes.error || 'შეცდომა'}`);
        }
        return;
      }

      setPublicMode('supabase');
      setServerPublicOk(true);
      setStatusNote('');
      if (sbRes.data.length > 0) {
        sbRes.data.forEach((m) => seenPublicIdsRef.current.add(m.id));
        setMessages(sbRes.data);
      }
      initialPublicLoadDoneRef.current = true;

      channel = sb
        .channel('chat-room-public')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          async (payload) => {
            const incoming = payload.new as ChatMessage;
            if (incoming.user_id === DEV_BROADCAST_USER_ID) {
              const rawBadge = String(incoming.file_name || '').toLowerCase();
              const badge: DeveloperAnnouncement['badge'] =
                rawBadge === 'important' || rawBadge === 'update' ? rawBadge : 'info';
              const ann: DeveloperAnnouncement = {
                id: String(incoming.id),
                title: String(incoming.name || 'დეველოპერის შეტყობინება'),
                body: String(incoming.body || ''),
                badge,
                authorName: 'დეველოპერი',
                createdAt: String(incoming.created_at || new Date().toISOString()),
              };
              setAnnouncements((prev) => [ann, ...prev.filter((a) => a.id !== ann.id)]);
              if (!isOpenRef.current) onUnreadIncrementRef.current();
              return;
            }
            const url = incoming.file_path
              ? await resolveSbChatFileUrl(sb, incoming.file_path, signedCacheRef.current)
              : null;
            setMessages((prev) => {
              const cleaned = prev.filter((x) => x.id !== 'welcome-local');
              if (cleaned.some((x) => x.id === incoming.id)) return cleaned;
              return [...cleaned, { ...incoming, file_url: url }];
            });
            if (!isOpenRef.current && incoming.user_id !== effectiveUid) {
              onUnreadIncrementRef.current();
            }
          }
        )
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'messages' },
          (payload) => {
            const oldId = (payload.old as { id?: string })?.id;
            if (oldId) {
              setMessages((prev) => prev.filter((m) => m.id !== oldId));
              setAnnouncements((prev) => prev.filter((a) => a.id !== oldId));
            }
          }
        )
        .subscribe();
    })();

    return () => {
      active = false;
      if (pollId) clearInterval(pollId);
      if (channel && sb) {
        sb.removeChannel(channel);
      }
    };
  }, [isOpen, sb, me, effectiveUid, loadServerPublicMessages]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      setStatusNote('შეცდომა: ფაილი 10MB-ზე დიდია');
      e.target.value = '';
      return;
    }
    setStatusNote('');
    setPendingFile(f);
    if (f.type.startsWith('image/')) {
      setPendingPreviewUrl(URL.createObjectURL(f));
    } else {
      setPendingPreviewUrl('');
    }
    e.target.value = '';
  };

  const clearPendingFile = () => {
    if (pendingPreviewUrl) {
      try {
        URL.revokeObjectURL(pendingPreviewUrl);
      } catch {
        // ignore
      }
    }
    setPendingFile(null);
    setPendingPreviewUrl('');
  };

  const sendMessage = async (overrideText?: string) => {
    if (isChatRestricted) {
      setStatusNote(
        myControlStatus?.reason
          ? `შეცდომა: ჩატი შეზღუდულია: ${myControlStatus.reason}`
          : 'შეცდომა: ჩატში წერა შეზღუდულია დეველოპერის მიერ.'
      );
      return;
    }
    const rawTrimmed = (overrideText ?? text).trim();
    if (!rawTrimmed && !pendingFile) return;
    if (sending) return;

    const trimmed =
      !overrideText && replyToPublic && rawTrimmed
        ? `> ${replyToPublic.name}: ${replyToPublic.snippet}\n${rawTrimmed}`
        : rawTrimmed;

    setStatusNote('');
    setShowEmojis(false);
    setSending(true);

    try {
      if (sb && !useServerPublicFallbackRef.current) {
        if (pendingFile) {
          setStatusNote('ფაილი იტვირთება Supabase-ში…');
        }
        const sbRes = await sendSbPublicMessage(
          sb,
          {
            userId: effectiveUid,
            name: profile.name,
            body: trimmed,
            file: overrideText ? null : pendingFile,
          },
          signedCacheRef.current
        );
        if (sbRes.ok) {
          const saved = sbRes.data;
          seenPublicIdsRef.current.add(saved.id);
          setMessages((prev) => [
            ...prev.filter((m) => m.id !== 'welcome-local' && m.id !== saved.id),
            saved,
          ]);
          setPublicMode('supabase');
          setServerPublicOk(true);
          if (!overrideText) {
            setText('');
            setReplyToPublic(null);
            clearPendingFile();
          }
          setStatusNote('');
          return;
        }
        if (!sbRes.fallback && me) {
          const errMsg = (sbRes.error || '').toLowerCase();
          if (errMsg.includes('row-level') || errMsg.includes('permission') || errMsg.includes('jwt')) {
            setStatusNote('შეცდომა: გასაგზავნად გაიარე ავტორიზაცია ან გაუშვი supabase/schema.sql Supabase-ში.');
          } else {
            setStatusNote(`შეცდომა: ${sbRes.error || 'შეტყობინება ვერ გაიგზავნა Supabase-ში'}`);
          }
          return;
        }
        useServerPublicFallbackRef.current = true;
        setPublicMode('server');
      }

      let fileBase64: string | undefined;
      if (pendingFile && !overrideText) {
        setStatusNote('ფაილი იგზავნება…');
        fileBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('file read failed'));
          reader.readAsDataURL(pendingFile);
        });
      }

      const res = await apiFetch('/api/chat/public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: effectiveUid,
          name: profile.name,
          avatarUrl: profile.avatarUrl || null,
          body: trimmed,
          fileName: !overrideText ? pendingFile?.name : undefined,
          fileType: !overrideText ? pendingFile?.type : undefined,
          fileBase64,
        }),
      });
      const data = await readJsonSafe<{ error?: string; message?: ChatMessage }>(res);
      if (!res.ok || !data?.message) {
        setStatusNote(`შეცდომა: ${data?.error || 'შეტყობინება ვერ გაიგზავნა (შეამოწმე Supabase ან API სერვერი)'}`);
        return;
      }
      const saved = data.message;
      seenPublicIdsRef.current.add(saved.id);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== 'welcome-local' && m.id !== saved.id),
        saved,
      ]);
      setServerPublicOk(true);
      if (!overrideText) {
        setText('');
        setReplyToPublic(null);
        clearPendingFile();
      }
      setStatusNote('');
    } catch {
      setStatusNote('შეცდომა: ჩატის სერვერთან დაკავშირება ვერ მოხერხდა');
    } finally {
      setSending(false);
    }
  };

  const deleteMessage = async (msg: ChatMessage) => {
    if (sb && !useServerPublicFallbackRef.current) {
      const sbRes = await deleteSbPublicMessage(sb, msg.id);
      if (sbRes.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
        return;
      }
      if (!sbRes.fallback) return;
      useServerPublicFallbackRef.current = true;
    }
    try {
      const res = await apiFetch(
        `/api/chat/public/${encodeURIComponent(msg.id)}?uid=${encodeURIComponent(clientUid)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      }
    } catch {
      // ignore
    }
  };

  const togglePublicReaction = async (msgId: string, emoji: string) => {
    const reactUid = (me ? me.id : '') || clientUid;
    if (!reactUid) return;
    setOpenReactPickerId(null);
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const curr = { ...(m.reactions || {}) };
        const arr = [...(curr[emoji] || [])];
        const idx = arr.indexOf(reactUid);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(reactUid);
        if (arr.length) curr[emoji] = arr;
        else delete curr[emoji];
        return { ...m, reactions: curr };
      })
    );
    try {
      await apiFetch(`/api/chat/public/${encodeURIComponent(msgId)}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: reactUid, emoji }),
      });
    } catch {
      // ignore offline
    }
  };

  const myUserId = me ? me.id : clientUid;
  const filteredRecipients = recipients.filter((r) => {
    const q = recipientFilter.trim().toLowerCase();
    if (!q) return true;
    return r.name.toLowerCase().includes(q) || r.subtitle.toLowerCase().includes(q);
  });

  const unreadAnnCount = announcements.filter(
    (a) => !annLastSeenAt || a.createdAt > annLastSeenAt
  ).length;
  const latestAnn = announcements[0] || null;
  const isCompact = chatMode === 'compact';

  const handleImportPackFromCard = async (code: string) => {
    if (!onImportSharedCode) return;
    setImportedCodes((prev) => ({ ...prev, [code]: 'loading' }));
    const res = await onImportSharedCode(code);
    setImportedCodes((prev) => ({ ...prev, [code]: res.ok ? 'done' : 'err' }));
    setImportCodeToast(res.message);
    setTimeout(() => setImportCodeToast(''), 4000);
  };

  const handleVotePoll = async (pollId: string, optionId: string, allowMultiple?: boolean) => {
    const voterUid = (me ? me.id : '') || clientUid;
    if (!voterUid) return;
    setPollVotes((prev) => {
      const currPoll = { ...(prev[pollId] || {}) };
      if (!allowMultiple) {
        Object.keys(currPoll).forEach((k) => {
          currPoll[k] = (currPoll[k] || []).filter((u) => u !== voterUid);
        });
      }
      const list = [...(currPoll[optionId] || [])];
      const idx = list.indexOf(voterUid);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(voterUid);
      currPoll[optionId] = list;
      return { ...prev, [pollId]: currPoll };
    });

    try {
      const res = await apiFetch('/api/chat/polls/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pollId, optionId, uid: voterUid, allowMultiple }),
      });
      if (res.ok) {
        const d = (await res.json()) as { votes?: Record<string, string[]> };
        if (d?.votes) {
          setPollVotes((prev) => ({ ...prev, [pollId]: d.votes! }));
        }
      }
    } catch {
      // keep optimistic
    }
  };

  const handleUpdateRoomSettings = async (patch: Partial<ChatRoomSettings>) => {
    if (!isModerator) return;
    const optimistic = { ...chatSettings, ...patch };
    setChatSettings(optimistic);
    try {
      const res = await apiFetch('/api/chat/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: effectiveUid, ...patch }),
      });
      if (res.ok) {
        const d = (await res.json()) as { settings?: ChatRoomSettings };
        if (d?.settings) setChatSettings({ ...DEFAULT_ROOM_SETTINGS, ...d.settings });
      }
    } catch {
      // ignore
    }
  };

  const handleSendPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = pollQuestion.trim();
    const validOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!q || validOpts.length < 2) return;
    const poll: ChatPollData = {
      id: `poll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      question: q,
      allowMultiple: pollAllowMultiple,
      options: validOpts.map((textOpt, i) => ({ id: `opt_${i + 1}`, text: textOpt, votes: [] })),
    };
    setShowPollBuilder(false);
    setPollQuestion('');
    setPollOptions(['', '']);
    setPollAllowMultiple(false);
    await sendMessage(`[EP_POLL:${JSON.stringify(poll)}]`);
  };

  const handleCaptureCameraFrame = () => {
    const vid = videoRef.current;
    if (!vid || !vid.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const preview = URL.createObjectURL(file);
        if (cameraTargetTab === 'dm') {
          setPendingDmFile(file);
          setPendingDmPreviewUrl(preview);
        } else {
          setPendingFile(file);
          setPendingPreviewUrl(preview);
        }
        setCameraModalOpen(false);
      },
      'image/jpeg',
      0.88
    );
  };

  const renderRichBody = (rawBody: string) => {
    const segments = parseRichChatSegments(rawBody);
    return (
      <div className="space-y-2">
        {segments.map((seg, idx) => {
          if (seg.type === 'text') {
            return (
              <div key={idx} className="whitespace-pre-wrap">
                <MathText text={seg.text} />
              </div>
            );
          }
          if (seg.type === 'image') {
            const resolvedUrl = seg.url.startsWith('/api/') ? apiUrl(seg.url) : seg.url;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setLightboxUrl(resolvedUrl)}
                className="block rounded-xl overflow-hidden border border-[var(--border)] bg-transparent p-0 cursor-zoom-in"
              >
                <img
                  src={resolvedUrl}
                  alt={seg.name || 'ფოტო'}
                  className="max-w-[230px] max-h-[220px] object-cover block"
                />
              </button>
            );
          }
          if (seg.type === 'poll') {
            const p = seg.poll;
            const votesMap = pollVotes[p.id] || {};
            const totalVotes = p.options.reduce(
              (acc, opt) => acc + (votesMap[opt.id]?.length || 0),
              0
            );
            return (
              <div
                key={p.id}
                className="rounded-xl p-3 space-y-2 min-w-[220px]"
                style={{
                  background: 'var(--card-2)',
                  border: '1px solid var(--subj-accent)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs sm:text-sm font-extrabold">{p.question}</div>
                  <BarChart2 size={14} style={{ color: 'var(--subj-accent)' }} className="shrink-0 mt-0.5" />
                </div>
                <div className="space-y-1.5">
                  {p.options.map((opt) => {
                    const voters = votesMap[opt.id] || [];
                    const pct = totalVotes > 0 ? Math.round((voters.length / totalVotes) * 100) : 0;
                    const votedByMe = voters.includes(myUserId);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void handleVotePoll(p.id, opt.id, p.allowMultiple)}
                        className="relative w-full text-left rounded-lg px-2.5 py-2 overflow-hidden cursor-pointer border transition-colors"
                        style={{
                          background: 'var(--card)',
                          borderColor: votedByMe ? 'var(--subj-accent)' : 'var(--border)',
                        }}
                      >
                        <div
                          className="absolute inset-y-0 left-0 transition-all pointer-events-none"
                          style={{
                            width: `${pct}%`,
                            background: 'var(--subj-soft)',
                          }}
                        />
                        <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold inline-flex items-center gap-1">
                            {votedByMe && <Check size={12} style={{ color: 'var(--subj-accent)' }} />}
                            <span>{opt.text}</span>
                          </span>
                          <span className="font-extrabold tabular-nums shrink-0" style={{ color: 'var(--subj-text)' }}>
                            {pct}% ({voters.length})
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[10px] tabular-nums flex justify-between" style={{ color: 'var(--muted)' }}>
                  <span>{p.allowMultiple ? 'მრავალჯერადი არჩევანი' : 'ერთჯერადი ხმა'}</span>
                  <span>სულ ხმა: {totalVotes}</span>
                </div>
              </div>
            );
          }
          const code = seg.shareCode || '';
          const status = importedCodes[code];
          return (
            <div
              key={`${code}-${idx}`}
              className="rounded-xl p-2.5 space-y-2"
              style={{
                background: 'var(--card-2)',
                border: '1px solid var(--subj-accent)',
              }}
            >
              <div className="flex items-start gap-2">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                >
                  <BookOpen size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold truncate" style={{ color: 'var(--text)' }}>
                    {seg.title || 'გაზიარებული კრებული'}
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                    {seg.questionCount} კითხვა · {seg.materialCount} კონსპექტი ·{' '}
                    <span className="font-mono">{code}</span>
                  </div>
                </div>
              </div>
              {onImportSharedCode && (
                <button
                  type="button"
                  disabled={status === 'loading'}
                  onClick={() => handleImportPackFromCard(code)}
                  className="ep-btn primary ep-oct-btn w-full !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  {status === 'done' ? <CheckCircle2 size={13} /> : <Download size={13} />}
                  <span>
                    {status === 'loading'
                      ? 'იტვირთება...'
                      : status === 'done'
                      ? 'დამატებულია პირად სივრცეში'
                      : 'დამატება პირად სივრცეში'}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {!isCompact && (
            <motion.div
              key="chat-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
              className="fixed inset-0 z-[940]"
              style={{ background: 'rgba(5, 8, 18, 0.55)', backdropFilter: 'blur(3px)' }}
            />
          )}

          <motion.section
            key={`chat-panel-${chatMode}`}
            id="chatPanel"
            aria-label="სასაუბრო ჩატი, ინბოქსი და დეველოპერის შეტყობინებები"
            initial={{ opacity: 0, y: 18, scale: isCompact ? 0.96 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className={
              isCompact
                ? 'dl-modal-panel fixed bottom-20 md:bottom-4 right-3 sm:right-4 w-[calc(100vw-24px)] sm:w-[390px] h-[530px] max-h-[78dvh] z-[950] flex flex-col overflow-hidden'
                : 'dl-modal-panel fixed inset-2 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[min(900px,94vw)] sm:h-[86dvh] z-[950] flex flex-col overflow-hidden'
            }
            style={{
              color: 'var(--text)',
            }}
          >
            {/* Header + Tab Switcher */}
            <div
              className="dl-modal-header px-3.5 sm:px-4 pt-3 pb-2.5 shrink-0 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'var(--subj-soft)',
                      color: 'var(--subj-text)',
                      border: '1px solid var(--subj-accent)',
                    }}
                  >
                    {activeTab === 'inbox' ? (
                      <Inbox size={17} />
                    ) : activeTab === 'announcements' ? (
                      <Megaphone size={17} />
                    ) : (
                      <MessageCircle size={17} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm sm:text-base truncate">
                      {activeTab === 'inbox'
                        ? activePartner
                          ? activePartner.name
                          : 'პირადი ინბოქსი (DM)'
                        : activeTab === 'announcements'
                        ? 'დეველოპერის შეტყობინებები'
                        : 'საერთო ჩატი'}
                    </div>
                    <div className="text-[11px] truncate flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                      {activeTab === 'inbox' ? (
                        activePartner ? (
                          activePartner.role === 'lecturer' ? (
                            'პირადი მიმოწერა ლექტორთან'
                          ) : (
                            'პირადი მიმოწერა სტუდენტთან'
                          )
                        ) : (
                          `${conversations.length} დიალოგი · ${dmUnreadTotal} წაუკითხავი`
                        )
                      ) : activeTab === 'announcements' ? (
                        `ოფიციალური განახლებები და შეტყობინებები · ${announcements.length}`
                      ) : (
                        <>
                          {publicMode === 'supabase' && serverPublicOk ? (
                            <>
                              <span className="w-2 h-2 rounded-full bg-[var(--ok)] shrink-0" />
                              <span>Supabase Realtime</span>
                            </>
                          ) : serverPublicOk ? (
                            <>
                              <Cloud size={12} className="shrink-0" />
                              <span>სერვერული ჩატი</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle size={12} className="shrink-0" style={{ color: 'var(--bad)' }} />
                              <span>კავშირი ვერ მოხერხდა</span>
                            </>
                          )}
                          <span>· {messages.length} შეტყობინება</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activeTab === 'public' && isModerator && (
                    <button
                      type="button"
                      onClick={() => setShowModerationPanel((v) => !v)}
                      title="ჩატის წესები და მოდერაცია"
                      className={`ep-btn !p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center ${
                        showModerationPanel ? 'active' : ''
                      }`}
                    >
                      <SlidersHorizontal size={15} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setFeedbackModalOpen(true)}
                    title="გამოხმაურება და შეფასება (Feedback)"
                    aria-label="Feedback"
                    className="ep-btn !py-1.5 !px-2 min-h-[36px] text-[11px] flex items-center gap-1 text-amber-500 hover:text-amber-400"
                  >
                    <Star size={13} className="fill-amber-400 text-amber-500" />
                    <span className="hidden sm:inline">Feedback</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleChatMode}
                    title={isCompact ? 'გაფართოებული ვერსია' : 'კომპაქტური ვერსია'}
                    aria-label={isCompact ? 'გაფართოებული ვერსია' : 'კომპაქტური ვერსია'}
                    className="ep-btn !py-1.5 !px-2.5 min-h-[36px] text-[11px] flex items-center gap-1"
                  >
                    {isCompact ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
                    <span className="hidden sm:inline">
                      {isCompact ? 'გაფართოება' : 'კომპაქტური'}
                    </span>
                  </button>

                  <button
                    id="chatClose"
                    type="button"
                    onClick={onClose}
                    aria-label="ჩატის დახურვა"
                    className="ep-btn !p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>

              {/* Triple Tabs: Public Room | Private Inbox | Developer Announcements */}
              <div
                className="grid grid-cols-3 gap-1 p-1 rounded-xl"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('public')}
                  className="py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    background: activeTab === 'public' ? 'var(--subj-soft)' : 'transparent',
                    color: activeTab === 'public' ? 'var(--subj-text)' : 'var(--muted)',
                  }}
                >
                  <MessageCircle size={13} className="shrink-0" />
                  <span>ჩატი</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('inbox')}
                  className="py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    background: activeTab === 'inbox' ? 'var(--subj-soft)' : 'transparent',
                    color: activeTab === 'inbox' ? 'var(--subj-text)' : 'var(--muted)',
                  }}
                >
                  <Mail size={13} className="shrink-0" />
                  <span>ინბოქსი</span>
                  {dmUnreadTotal > 0 && (
                    <span
                      className="px-1.5 rounded text-[10px] font-extrabold tabular-nums"
                      style={{ background: 'var(--subj-accent)', color: '#fff' }}
                    >
                      {dmUnreadTotal}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('announcements')}
                  className="py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    background: activeTab === 'announcements' ? 'var(--subj-soft)' : 'transparent',
                    color: activeTab === 'announcements' ? 'var(--subj-text)' : 'var(--muted)',
                  }}
                >
                  <Megaphone size={13} className="shrink-0" />
                  <span>დეველოპერი</span>
                  {unreadAnnCount > 0 && (
                    <span
                      className="px-1.5 rounded text-[10px] font-extrabold tabular-nums"
                      style={{ background: 'var(--subj-accent)', color: '#fff' }}
                    >
                      {unreadAnnCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {activeTab === 'announcements' ? (
              <div className="flex-1 min-h-0 overflow-y-auto nice-scroll p-3.5 space-y-3">
                {isDeveloper && (
                  <form
                    onSubmit={publishDeveloperAnnouncement}
                    className="rounded-2xl p-3.5 space-y-2.5"
                    style={{
                      background: 'var(--card)',
                      border: '1px solid var(--subj-accent)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-xs sm:text-sm font-extrabold flex items-center gap-1.5">
                        <ShieldCheck size={15} style={{ color: 'var(--subj-accent)' }} />
                        <span>ახალი შეტყობინების გავრცელება ყველასთვის</span>
                      </div>
                      <select
                        value={annBadge}
                        onChange={(e) =>
                          setAnnBadge(e.target.value as 'info' | 'update' | 'important')
                        }
                        className="ep-select !py-1 !px-2 text-xs min-h-[32px]"
                      >
                        <option value="update">განახლება</option>
                        <option value="important">მნიშვნელოვანი</option>
                        <option value="info">ინფორმაცია</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="სათაური (მაგ: ახალი ფუნქციები დაემატა)..."
                      className="ep-input w-full !py-2 text-xs sm:text-sm"
                    />
                    <textarea
                      rows={isCompact ? 2 : 3}
                      value={annBody}
                      onChange={(e) => setAnnBody(e.target.value)}
                      placeholder="დაწერე შეტყობინება, რომელიც გამოჩნდება ყველა იუზერის ჩატში..."
                      className="ep-textarea w-full text-xs sm:text-sm"
                    />
                    {annError && (
                      <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--bad)' }}>
                        <AlertTriangle size={13} />
                        <span>{annError}</span>
                      </div>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={annSending || !annBody.trim()}
                        className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs min-h-[36px] inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Megaphone size={14} />
                        <span>{annSending ? 'იგზავნება...' : 'გამოქვეყნება'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {announcements.length === 0 ? (
                  <div
                    className="rounded-2xl p-6 text-center text-xs space-y-1.5"
                    style={{
                      background: 'var(--card)',
                      border: '1px dashed var(--border)',
                      color: 'var(--muted)',
                    }}
                  >
                    <div className="font-bold text-sm flex items-center justify-center gap-1.5" style={{ color: 'var(--text)' }}>
                      <Megaphone size={15} style={{ color: 'var(--subj-accent)' }} />
                      <span>დეველოპერის შეტყობინებები</span>
                    </div>
                    <div>
                      {isDeveloper
                        ? 'ჯერ შეტყობინება არ გამოქვეყნებულა. დაწერე ზემოთ მოცემული ფორმით, რომ ყველა სტუდენტმა ნახოს.'
                        : 'ამჟამად დეველოპერის ახალი შეტყობინებები არ არის.'}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {announcements.map((ann) => {
                      const badgeMeta =
                        ann.badge === 'important'
                          ? { label: 'მნიშვნელოვანი', color: 'var(--bad)', icon: <AlertTriangle size={12} /> }
                          : ann.badge === 'update'
                          ? { label: 'განახლება', color: 'var(--subj-accent)', icon: <Rocket size={12} /> }
                          : { label: 'ინფორმაცია', color: 'var(--ok)', icon: <Info size={12} /> };
                      return (
                        <article
                          key={ann.id}
                          className="rounded-2xl p-3.5 space-y-1.5"
                          style={{
                            background: 'var(--card)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap text-[11px] font-bold">
                                <span
                                  className="inline-flex items-center gap-1"
                                  style={{ color: badgeMeta.color }}
                                >
                                  {badgeMeta.icon}
                                  <span>{badgeMeta.label}</span>
                                </span>
                                <span aria-hidden="true" style={{ color: 'var(--muted)' }}>
                                  ·
                                </span>
                                <span style={{ color: 'var(--muted)' }}>{ann.authorName}</span>
                                <span aria-hidden="true" style={{ color: 'var(--muted)' }}>
                                  ·
                                </span>
                                <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
                                  {new Date(ann.createdAt).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <h3 className="m-0 mt-1 text-sm font-extrabold">{ann.title}</h3>
                            </div>
                            {isDeveloper && (
                              <button
                                type="button"
                                onClick={() => removeDeveloperAnnouncement(ann.id)}
                                title="შეტყობინების წაშლა"
                                className="ep-btn danger-btn !p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center shrink-0"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                          <p
                            className="m-0 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap"
                            style={{ color: 'var(--text)' }}
                          >
                            {ann.body}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : activeTab === 'public' ? (
              <>
                {latestAnn && dismissedBannerId !== latestAnn.id && (
                  <div
                    className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs shrink-0"
                    style={{
                      background: 'var(--subj-soft)',
                      borderBottom: '1px solid var(--subj-accent)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTab('announcements')}
                      className="flex items-center gap-2 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer flex-1"
                      style={{ color: 'var(--text)' }}
                    >
                      <Megaphone size={14} style={{ color: 'var(--subj-accent)' }} className="shrink-0" />
                      <span className="truncate font-bold">
                        {latestAnn.title}:{' '}
                        <span className="font-normal opacity-85">{latestAnn.body}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedBannerId(latestAnn.id)}
                      aria-label="ბანერის დამალვა"
                      className="p-1 bg-transparent border-0 cursor-pointer shrink-0"
                      style={{ color: 'var(--muted)' }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                {/* Room Moderation Panel for Admins/Moderators */}
                {showModerationPanel && isModerator && (
                  <div
                    className="px-3.5 py-2.5 space-y-2 text-xs shrink-0"
                    style={{ background: 'var(--card-2)', borderBottom: '1px solid var(--subj-accent)' }}
                  >
                    <div className="font-extrabold flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck size={14} style={{ color: 'var(--subj-accent)' }} />
                        <span>ოთახის მოდერაცია და წესები</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowModerationPanel(false)}
                        className="bg-transparent border-0 cursor-pointer"
                        style={{ color: 'var(--muted)' }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      <button
                        type="button"
                        onClick={() => void handleUpdateRoomSettings({ locked: !chatSettings.locked })}
                        className={`ep-btn !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1 ${
                          chatSettings.locked ? 'danger-btn' : ''
                        }`}
                      >
                        {chatSettings.locked ? <Lock size={12} /> : <Unlock size={12} />}
                        <span>{chatSettings.locked ? 'ოთახი დაბლოკილია' : 'ოთახი ღიაა'}</span>
                      </button>

                      <select
                        value={chatSettings.slowModeSec}
                        onChange={(e) =>
                          void handleUpdateRoomSettings({ slowModeSec: Number(e.target.value) })
                        }
                        className="ep-select !py-1 !px-2 text-[11px] min-h-[28px]"
                      >
                        <option value={0}>Slow-Mode: გამორთული</option>
                        <option value={5}>Slow-Mode: 5 წმ</option>
                        <option value={15}>Slow-Mode: 15 წმ</option>
                        <option value={30}>Slow-Mode: 30 წმ</option>
                        <option value={60}>Slow-Mode: 60 წმ</option>
                      </select>

                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chatSettings.allowPollsAll}
                          onChange={(e) =>
                            void handleUpdateRoomSettings({ allowPollsAll: e.target.checked })
                          }
                        />
                        <span>გამოკითხვა ყველასთვის</span>
                      </label>

                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chatSettings.allowMediaAll}
                          onChange={(e) =>
                            void handleUpdateRoomSettings({ allowMediaAll: e.target.checked })
                          }
                        />
                        <span>ფოტო/ფაილი ყველასთვის</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* Pinned Message Banner */}
                {(() => {
                  const pinnedMsg = chatSettings.pinnedMessageId
                    ? messages.find((m) => m.id === chatSettings.pinnedMessageId)
                    : null;
                  if (!pinnedMsg) return null;
                  return (
                    <div
                      className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs shrink-0"
                      style={{
                        background: 'var(--card-2)',
                        borderBottom: '1px solid var(--subj-accent)',
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Pin size={13} style={{ color: 'var(--subj-accent)' }} className="shrink-0" />
                        <div className="truncate">
                          <span className="font-bold" style={{ color: 'var(--subj-text)' }}>
                            მიმაგრებული ({pinnedMsg.name}):
                          </span>{' '}
                          <span style={{ color: 'var(--muted)' }}>
                            {(pinnedMsg.body || pinnedMsg.file_name || '').slice(0, 75)}
                          </span>
                        </div>
                      </div>
                      {isModerator && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateRoomSettings({ pinnedMessageId: null })}
                          className="p-0.5 bg-transparent border-0 cursor-pointer shrink-0"
                          style={{ color: 'var(--muted)' }}
                          title="მიმაგრების მოხსნა"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Lock / Slow-Mode Notice Strip */}
                {(chatSettings.locked || chatSettings.slowModeSec > 0) && (
                  <div
                    className="px-3.5 py-1.5 text-[11px] font-bold flex items-center justify-between gap-2 shrink-0"
                    style={{
                      background: chatSettings.locked ? 'var(--bad-bg)' : 'var(--card-2)',
                      color: chatSettings.locked ? 'var(--bad)' : 'var(--muted)',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {chatSettings.locked ? <Lock size={12} /> : <SlidersHorizontal size={12} />}
                      <span>
                        {chatSettings.locked
                          ? 'ჩატი დროებით დახურულია სტუდენტებისთვის (მხოლოდ მოდერაცია).'
                          : `Slow-Mode აქტიურია: პაუზა ${chatSettings.slowModeSec} წამი გაგზავნებს შორის`}
                      </span>
                    </span>
                  </div>
                )}

                {sb && !me && (
                  <div
                    className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs shrink-0"
                    style={{
                      background: 'var(--card-2)',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <span style={{ color: 'var(--muted)' }}>
                      საერთო ოთახის სინქრონიზაციისთვის შედი ანგარიშში
                    </span>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="ep-btn primary !py-1 !px-2.5 text-xs min-h-[32px] shrink-0 flex items-center gap-1"
                    >
                      <LogIn size={13} />
                      <span>შესვლა</span>
                    </button>
                  </div>
                )}

                <div
                  id="chatList"
                  ref={listRef}
                  className="flex-1 min-h-0 overflow-y-auto nice-scroll p-3.5 flex flex-col gap-3"
                >
                  {messages.map((m) => {
                    const isMine = m.user_id === myUserId;
                    const timeStr = new Date(m.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const isImage = (m.file_type || '').startsWith('image/');
                    const avatarSrc = isMine ? profile.avatarUrl : m.avatar_url;

                    const role: ChatRole = chatRoles[m.user_id] || 'student';
                    const roleBadge = ROLE_META[role];
                    const isPinned = chatSettings.pinnedMessageId === m.id;
                    const canDeleteMsg = isMine || isModerator;

                    return (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16 }}
                        className={`flex gap-2 items-end max-w-[92%] ${
                          isMine ? 'self-end flex-row-reverse' : 'self-start'
                        }`}
                      >
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt={m.name}
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-[var(--border)]"
                          />
                        ) : (
                          <div
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                            style={{
                              background: isMine ? 'var(--subj-accent)' : 'var(--card-2)',
                              color: isMine ? '#fff' : 'var(--muted)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            {getInitials(m.name)}
                          </div>
                        )}

                        <div
                          className="group relative rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words"
                          style={{
                            background: isMine ? 'var(--subj-soft)' : 'var(--card)',
                            border: isPinned
                              ? '1.5px solid var(--subj-accent)'
                              : isMine
                              ? '1px solid var(--subj-accent)'
                              : '1px solid var(--border)',
                            borderBottomRightRadius: isMine ? '6px' : '16px',
                            borderBottomLeftRadius: isMine ? '16px' : '6px',
                          }}
                        >
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <span
                              className="text-[11px] font-bold inline-flex items-center gap-1.5 flex-wrap"
                              style={{ color: isMine ? 'var(--subj-text)' : 'var(--muted)' }}
                            >
                              <span>{m.name}</span>
                              {roleBadge?.label && (
                                <span
                                  className="text-[10px] font-extrabold uppercase tracking-wide"
                                  style={{ color: roleBadge.color }}
                                >
                                  · {roleBadge.label}
                                </span>
                              )}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                                {timeStr}
                              </span>
                                {m.body && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReplyToPublic({
                                      name: m.name,
                                      snippet: m.body!.replace(/\n/g, ' ').slice(0, 60),
                                    })
                                  }
                                  title="პასუხი"
                                  className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer hover:text-[var(--subj-text)]"
                                  style={{ color: 'var(--muted)' }}
                                >
                                  <Reply size={12} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenReactPickerId((prev) =>
                                    prev === `pub:${m.id}` ? null : `pub:${m.id}`
                                  )
                                }
                                title="რეაქცია"
                                className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer hover:text-[var(--subj-text)]"
                                style={{ color: 'var(--muted)' }}
                              >
                                <Smile size={12} />
                              </button>
                              {isModerator && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleUpdateRoomSettings({
                                      pinnedMessageId: isPinned ? null : m.id,
                                    })
                                  }
                                  title={isPinned ? 'მოხსნა' : 'მიმაგრება (Pin)'}
                                  className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer hover:text-[var(--subj-text)]"
                                  style={{ color: isPinned ? 'var(--subj-accent)' : 'var(--muted)' }}
                                >
                                  <Pin size={12} />
                                </button>
                              )}
                              {canDeleteMsg && (
                                <button
                                  type="button"
                                  onClick={() => deleteMessage(m)}
                                  title="წაშლა"
                                  className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer hover:text-[var(--bad)]"
                                  style={{ color: 'var(--muted)' }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>

                          {m.body && renderRichBody(m.body)}

                          {m.file_url && isImage && (
                            <img
                              src={apiUrl(m.file_url)}
                              alt={m.file_name || 'სურათი'}
                              onClick={() => setLightboxUrl(apiUrl(m.file_url || ''))}
                              className="mt-2 max-h-56 w-auto rounded-xl object-cover cursor-zoom-in border border-[var(--border)]"
                            />
                          )}

                          {m.file_url && !isImage && (
                            <a
                              href={apiUrl(m.file_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={m.file_name || undefined}
                              className="mt-2 flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold no-underline transition-colors"
                              style={{
                                background: 'var(--card-2)',
                                border: '1px solid var(--border)',
                                color: 'var(--subj-text)',
                              }}
                            >
                              <FileText size={15} className="shrink-0" />
                              <span className="truncate">{m.file_name || 'ფაილი'}</span>
                            </a>
                          )}

                          {openReactPickerId === `pub:${m.id}` && (
                            <div
                              className="mt-1.5 px-1.5 py-1 rounded-xl flex flex-wrap gap-1"
                              style={{
                                background: 'var(--card-2)',
                                border: '1px solid var(--subj-accent)',
                              }}
                            >
                              {REACTION_EMOJIS.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => void togglePublicReaction(m.id, em)}
                                  className="w-7 h-7 rounded-lg flex items-center justify-center text-sm hover:bg-[var(--card-hover)] cursor-pointer border-0 bg-transparent"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          )}

                          {m.reactions && Object.keys(m.reactions).length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {Object.entries(m.reactions).map(([em, users]) => {
                                if (!users?.length) return null;
                                const reactedByMe = users.includes(myUserId);
                                return (
                                  <button
                                    key={em}
                                    type="button"
                                    onClick={() => void togglePublicReaction(m.id, em)}
                                    className="px-1.5 py-0.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer tabular-nums"
                                    style={{
                                      background: reactedByMe ? 'var(--subj-soft)' : 'var(--card-2)',
                                      border: `1px solid ${
                                        reactedByMe ? 'var(--subj-accent)' : 'var(--border)'
                                      }`,
                                      color: 'var(--text)',
                                    }}
                                  >
                                    <span>{em}</span>
                                    <span>{users.length}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {statusNote && (
                  <div className="px-3.5 pb-1.5 text-xs font-medium flex items-center gap-1.5" style={{ color: 'var(--warn)' }}>
                    {statusNote.startsWith('შეცდომა:') && <AlertTriangle size={13} />}
                    <span>{statusNote}</span>
                  </div>
                )}

                {pendingFile && (
                  <div
                    className="mx-3 mb-2 p-2 rounded-xl flex items-center justify-between gap-2 text-xs"
                    style={{
                      background: 'var(--card-2)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {pendingPreviewUrl ? (
                        <img
                          src={pendingPreviewUrl}
                          alt={pendingFile.name}
                          className="w-9 h-9 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <FileText size={18} style={{ color: 'var(--subj-text)' }} className="shrink-0" />
                      )}
                      <span className="truncate font-medium">{pendingFile.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={clearPendingFile}
                      aria-label="ფაილის მოხსნა"
                      className="p-1 rounded-lg hover:bg-[var(--card-hover)] cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}

                {showEmojis && (
                  <div
                    className="mx-3 mb-2 p-2 rounded-xl grid grid-cols-8 gap-1"
                    style={{
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setText((prev) => prev + em)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-base hover:bg-[var(--card-hover)] cursor-pointer border-0 bg-transparent"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                {importCodeToast && (
                  <div className="px-3.5 pb-1.5 text-xs font-bold" style={{ color: 'var(--ok)' }}>
                    {importCodeToast}
                  </div>
                )}

                {replyToPublic && (
                  <div
                    className="mx-3 mb-2 px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-xs"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--subj-accent)' }}
                  >
                    <div className="truncate">
                      <span className="font-bold" style={{ color: 'var(--subj-text)' }}>
                        პასუხი ({replyToPublic.name}):
                      </span>{' '}
                      <span style={{ color: 'var(--muted)' }}>{replyToPublic.snippet}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyToPublic(null)}
                      className="p-0.5 bg-transparent border-0 cursor-pointer"
                      style={{ color: 'var(--muted)' }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                {showShareSubjPicker === 'public' && personalSubjects.length > 0 && onBuildShareMarkerForSubject && (
                  <div
                    className="mx-3 mb-2 p-2 rounded-xl space-y-1.5"
                    style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        <Share2 size={12} style={{ color: 'var(--subj-accent)' }} />
                        <span>აირჩიე პირადი საგანი გასაზიარებლად</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowShareSubjPicker(null)}
                        className="bg-transparent border-0 cursor-pointer"
                        style={{ color: 'var(--muted)' }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                      {personalSubjects.map((sub) => (
                        <button
                          key={sub.key}
                          type="button"
                          disabled={shareBusyKey === sub.key}
                          onClick={async () => {
                            setShareBusyKey(sub.key);
                            const marker = await onBuildShareMarkerForSubject(sub.key);
                            setShareBusyKey(null);
                            setShowShareSubjPicker(null);
                            if (marker) {
                              await sendMessage(`გაზიარებული სასწავლო მასალა:\n${marker}`);
                            }
                          }}
                          className="ep-btn !py-1 !px-2 text-[11px]"
                        >
                          {shareBusyKey === sub.key ? 'იტვირთება...' : sub.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {showPollBuilder && (
                  <form
                    onSubmit={handleSendPoll}
                    className="mx-3 mb-2 p-3 rounded-xl space-y-2"
                    style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
                  >
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="inline-flex items-center gap-1.5">
                        <BarChart2 size={14} style={{ color: 'var(--subj-accent)' }} />
                        <span>ახალი გამოკითხვა (Poll)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPollBuilder(false)}
                        className="bg-transparent border-0 cursor-pointer"
                        style={{ color: 'var(--muted)' }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder="შეკითხვა (მაგ: რომელ საათზე დავიწყოთ განხილვა?)..."
                      className="ep-input w-full !py-1.5 text-xs"
                      required
                    />
                    <div className="space-y-1.5 max-h-32 overflow-y-auto nice-scroll">
                      {pollOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              setPollOptions((prev) =>
                                prev.map((v, i) => (i === idx ? e.target.value : v))
                              )
                            }
                            placeholder={`ვარიანტი ${idx + 1}`}
                            className="ep-input flex-1 !py-1 text-xs"
                          />
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="ep-btn danger-btn !p-1"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        {pollOptions.length < 6 && (
                          <button
                            type="button"
                            onClick={() => setPollOptions((p) => [...p, ''])}
                            className="ep-btn !py-1 !px-2 text-[11px]"
                          >
                            + ვარიანტი
                          </button>
                        )}
                        <label className="text-[11px] inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pollAllowMultiple}
                            onChange={(e) => setPollAllowMultiple(e.target.checked)}
                          />
                          <span>რამდენიმე პასუხი</span>
                        </label>
                      </div>
                      <button
                        type="submit"
                        disabled={
                          !pollQuestion.trim() ||
                          pollOptions.filter((o) => o.trim()).length < 2
                        }
                        className="ep-btn primary ep-oct-btn !py-1 !px-3 text-xs font-bold disabled:opacity-50"
                      >
                        გამოქვეყნება
                      </button>
                    </div>
                  </form>
                )}

                <div
                  id="chatBar"
                  className="flex items-center gap-1.5 p-2.5 sm:p-3 shrink-0"
                  style={{
                    background: 'var(--card)',
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  {(chatSettings.allowMediaAll || isModerator) && (
                    <>
                      <button
                        type="button"
                        title="ფაილი (მაქს. 10MB)"
                        onClick={() => fileInputRef.current?.click()}
                        className="ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0"
                      >
                        <Paperclip size={16} />
                      </button>
                      <button
                        type="button"
                        title="ფოტოს გადაღება კამერით"
                        onClick={() => {
                          void openCameraModal('public');
                        }}
                        className="ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0"
                      >
                        <Camera size={16} />
                      </button>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    id="chatFile"
                    type="file"
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                  <input
                    ref={cameraFallbackInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      if (cameraTargetTab === 'dm') {
                        handleDmFileSelect(e);
                      } else {
                        handleFileSelect(e);
                      }
                      setCameraModalOpen(false);
                    }}
                  />

                  {(chatSettings.allowPollsAll || isModerator) && (
                    <button
                      type="button"
                      title="გამოკითხვა (Poll)"
                      onClick={() => setShowPollBuilder((v) => !v)}
                      className={`ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0 ${
                        showPollBuilder ? 'active' : ''
                      }`}
                    >
                      <BarChart2 size={16} />
                    </button>
                  )}

                  {personalSubjects.length > 0 && onBuildShareMarkerForSubject && (
                    <button
                      type="button"
                      title="პირადი საგნის / ტესტების გაზიარება"
                      onClick={() =>
                        setShowShareSubjPicker(showShareSubjPicker === 'public' ? null : 'public')
                      }
                      className={`ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0 ${
                        showShareSubjPicker === 'public' ? 'active' : ''
                      }`}
                    >
                      <Share2 size={16} />
                    </button>
                  )}

                  <button
                    type="button"
                    title="ემოჯი"
                    onClick={() => setShowEmojis((v) => !v)}
                    className={`ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0 ${
                      showEmojis ? 'active' : ''
                    }`}
                  >
                    <Smile size={16} />
                  </button>

                  <input
                    id="chatText"
                    type="text"
                    disabled={isChatRestricted || (chatSettings.locked && !isModerator)}
                    className="ep-input flex-1 min-w-0 !py-2.5 !px-3 min-h-[42px] text-sm disabled:opacity-50"
                    placeholder={
                      isChatRestricted
                        ? 'ჩატში წერა შეზღუდულია…'
                        : chatSettings.locked && !isModerator
                        ? 'ოთახი დაბლოკილია…'
                        : 'დაწერე შეტყობინება…'
                    }
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                      }
                    }}
                  />

                  <VoiceInputButton
                    onTranscribed={(txt) => setText((prev) => (prev ? prev + ' ' : '') + txt)}
                    className="min-h-[42px] min-w-[38px] !p-2 shrink-0"
                  />

                  <button
                    id="chatSend"
                    type="button"
                    disabled={
                      isChatRestricted ||
                      (chatSettings.locked && !isModerator) ||
                      sending ||
                      (!text.trim() && !pendingFile)
                    }
                    onClick={() => {
                      void sendMessage();
                    }}
                    aria-label="გაგზავნა"
                    className="ep-btn primary ep-oct-btn !px-3.5 min-h-[42px] flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Send size={16} />
                    <span className="hidden sm:inline text-sm">გაგზავნა</span>
                  </button>
                </div>
              </>
            ) : !activePartner ? (
              /* INBOX CONVERSATION LIST & NEW MESSAGE PICKER */
              <div className="flex-1 min-h-0 overflow-y-auto nice-scroll p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                    პირადი მიმოწერები ({conversations.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewDmPicker((v) => !v)}
                    className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5"
                  >
                    <Plus size={14} />
                    <span>{showNewDmPicker ? 'დახურვა' : 'ახალი წერილი'}</span>
                  </button>
                </div>

                {showNewDmPicker && (
                  <div
                    className="rounded-xl p-3 space-y-2"
                    style={{
                      background: 'var(--card)',
                      border: '1px solid var(--subj-accent)',
                    }}
                  >
                    <input
                      type="text"
                      value={recipientFilter}
                      onChange={(e) => setRecipientFilter(e.target.value)}
                      placeholder="აირჩიე სტუდენტი ან ლექტორი..."
                      className="ep-input w-full !py-1.5 text-xs"
                    />
                    <div className="max-h-52 overflow-y-auto nice-scroll space-y-1.5">
                      {filteredRecipients.length === 0 ? (
                        <div className="text-xs py-2 text-center" style={{ color: 'var(--muted)' }}>
                          მიმღები ვერ მოიძებნა
                        </div>
                      ) : (
                        filteredRecipients.map((r) => {
                          const onlineNow = isUserOnline(r.updatedAt);
                          return (
                            <button
                              key={r.uid}
                              type="button"
                              onClick={() => {
                                setActivePartner({ uid: r.uid, name: r.name, role: r.role });
                                setShowNewDmPicker(false);
                              }}
                              className="w-full text-left rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors hover:bg-[var(--card-2)]"
                              style={{ border: '1px solid var(--border)', background: 'var(--card-2)' }}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="relative w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                                  style={{
                                    background: 'var(--subj-soft)',
                                    color: 'var(--subj-text)',
                                  }}
                                >
                                  {r.role === 'lecturer' ? (
                                    <GraduationCap size={14} />
                                  ) : (
                                    <UserIcon size={14} />
                                  )}
                                  {onlineNow && (
                                    <span
                                      className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[var(--card)]"
                                      style={{ background: 'var(--ok)' }}
                                    />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold truncate">{r.name}</span>
                                    {onlineNow && (
                                      <span className="text-[10px] font-extrabold shrink-0" style={{ color: 'var(--ok)' }}>
                                        ● ონლაინ
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                                    {r.subtitle}
                                  </div>
                                </div>
                              </div>
                              <span className="text-[11px] font-bold shrink-0" style={{ color: 'var(--subj-text)' }}>
                                მიწერა →
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {conversations.length === 0 ? (
                  <div
                    className="rounded-xl p-6 text-center text-xs space-y-2"
                    style={{
                      background: 'var(--card)',
                      border: '1px dashed var(--border)',
                      color: 'var(--muted)',
                    }}
                  >
                    <div>ინბოქსი ცარიელია.</div>
                    <div>
                      დააჭირე „ახალი წერილი“-ს ზემოთ, ან მიწერე კურსელს „მეგობრებიდან“ / ლექტორს „ლექტორებიდან“.
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {conversations.map((conv) => {
                      const onlineNow = isUserOnline(conv.partnerUpdatedAt);
                      return (
                        <button
                          key={conv.partnerUid}
                          type="button"
                          onClick={() =>
                            setActivePartner({
                              uid: conv.partnerUid,
                              name: conv.partnerName,
                              role: conv.partnerRole,
                            })
                          }
                          className="w-full text-left rounded-xl p-3 flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                          style={{
                            background: 'var(--card)',
                            border: `1px solid ${
                              conv.unreadCount > 0 ? 'var(--subj-accent)' : 'var(--border)'
                            }`,
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div
                              className="relative w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
                              style={{
                                background: 'var(--subj-soft)',
                                color: 'var(--subj-text)',
                                border: '1px solid var(--subj-accent)',
                              }}
                            >
                              {conv.partnerRole === 'lecturer' ? (
                                <GraduationCap size={16} />
                              ) : (
                                getInitials(conv.partnerName)
                              )}
                              {onlineNow && (
                                <span
                                  className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[var(--card)]"
                                  style={{ background: 'var(--ok)' }}
                                />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-sm truncate flex items-center gap-1.5">
                                  <span className="truncate">{conv.partnerName}</span>
                                  {onlineNow && (
                                    <span className="text-[10px] font-extrabold shrink-0" style={{ color: 'var(--ok)' }}>
                                      ● ონლაინ
                                    </span>
                                  )}
                                </span>
                                <span className="text-[10px] tabular-nums shrink-0" style={{ color: 'var(--muted)' }}>
                                  {new Date(conv.lastAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <div className="text-xs truncate mt-0.5" style={{ color: 'var(--muted)' }}>
                                {conv.lastMessage}
                              </div>
                            </div>
                          </div>

                          {conv.unreadCount > 0 && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums shrink-0"
                              style={{ background: 'var(--subj-accent)', color: '#fff' }}
                            >
                              {conv.unreadCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* ACTIVE DM THREAD */
              <>
                <div
                  className="px-3.5 py-2 flex items-center justify-between gap-2 shrink-0"
                  style={{
                    background: 'var(--card-2)',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActivePartner(null);
                      setDmMessages([]);
                      loadInbox();
                    }}
                    className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1"
                  >
                    <ArrowLeft size={13} />
                    <span>ინბოქსი</span>
                  </button>
                  {(() => {
                    const matchedConv = conversations.find((c) => c.partnerUid === activePartner.uid);
                    const matchedRec = recipients.find((r) => r.uid === activePartner.uid);
                    const partnerOnline = isUserOnline(matchedConv?.partnerUpdatedAt || matchedRec?.updatedAt);
                    return (
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold truncate inline-flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
                          {activePartner.role === 'lecturer' ? (
                            <GraduationCap size={13} className="shrink-0" />
                          ) : (
                            <UserIcon size={13} className="shrink-0" />
                          )}
                          <span className="truncate">
                            {activePartner.role === 'lecturer' ? 'ლექტორი' : 'სტუდენტი'} · {activePartner.name}
                          </span>
                        </span>
                        {partnerOnline && (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold shrink-0"
                            style={{ color: 'var(--ok)' }}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--ok)]" />
                            <span>ონლაინ</span>
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div
                  ref={dmListRef}
                  className="flex-1 min-h-0 overflow-y-auto nice-scroll p-3.5 flex flex-col gap-2.5"
                >
                  {dmMessages.length === 0 ? (
                    <div className="my-auto text-center text-xs px-4" style={{ color: 'var(--muted)' }}>
                      დაიწყე პირადი მიმოწერა მომხმარებელთან <strong>{activePartner.name}</strong>.
                    </div>
                  ) : (
                    dmMessages.map((m) => {
                      const isMine = m.fromUid === clientUid;
                      const timeStr = new Date(m.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={m.id}
                          className={`group flex flex-col max-w-[86%] ${
                            isMine ? 'self-end items-end' : 'self-start items-start'
                          }`}
                        >
                          <div
                            className="rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words"
                            style={{
                              background: isMine ? 'var(--subj-soft)' : 'var(--card)',
                              border: isMine
                                ? '1px solid var(--subj-accent)'
                                : '1px solid var(--border)',
                            }}
                          >
                            {renderRichBody(m.body)}
                            <div className="flex items-center justify-end gap-2 mt-1">
                              <span className="text-[10px] tabular-nums inline-flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                                <span>{timeStr}</span>
                                {isMine && m.readAt && <CheckCheck size={11} style={{ color: 'var(--subj-accent)' }} />}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setReplyToDm({
                                    name: isMine ? profile.name : activePartner.name,
                                    snippet: m.body.replace(/\n/g, ' ').slice(0, 60),
                                  })
                                }
                                title="პასუხი"
                                className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer hover:text-[var(--subj-text)]"
                                style={{ color: 'var(--muted)' }}
                              >
                                <Reply size={11} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenReactPickerId((prev) =>
                                    prev === `dm:${m.id}` ? null : `dm:${m.id}`
                                  )
                                }
                                title="რეაქცია"
                                className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer hover:text-[var(--subj-text)]"
                                style={{ color: 'var(--muted)' }}
                              >
                                <Smile size={11} />
                              </button>
                              {isMine && (
                                <button
                                  type="button"
                                  onClick={() => deleteDirectMessage(m.id)}
                                  title="წაშლა"
                                  className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer hover:text-[var(--bad)]"
                                  style={{ color: 'var(--muted)' }}
                                >
                                  <Trash2 size={11} />
                                </button>
                              )}
                            </div>

                            {openReactPickerId === `dm:${m.id}` && (
                              <div
                                className="mt-1.5 px-1.5 py-1 rounded-xl flex flex-wrap gap-1"
                                style={{
                                  background: 'var(--card-2)',
                                  border: '1px solid var(--subj-accent)',
                                }}
                              >
                                {REACTION_EMOJIS.map((em) => (
                                  <button
                                    key={em}
                                    type="button"
                                    onClick={() => void toggleDmReaction(m.id, em)}
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-sm hover:bg-[var(--card-hover)] cursor-pointer border-0 bg-transparent"
                                  >
                                    {em}
                                  </button>
                                ))}
                              </div>
                            )}

                            {m.reactions && Object.keys(m.reactions).length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {Object.entries(m.reactions).map(([em, users]) => {
                                  if (!users?.length) return null;
                                  const reactedByMe = users.includes(clientUid);
                                  return (
                                    <button
                                      key={em}
                                      type="button"
                                      onClick={() => void toggleDmReaction(m.id, em)}
                                      className="px-1.5 py-0.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer tabular-nums"
                                      style={{
                                        background: reactedByMe ? 'var(--subj-soft)' : 'var(--card-2)',
                                        border: `1px solid ${
                                          reactedByMe ? 'var(--subj-accent)' : 'var(--border)'
                                        }`,
                                        color: 'var(--text)',
                                      }}
                                    >
                                      <span>{em}</span>
                                      <span>{users.length}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {dmError && (
                  <div className="px-3.5 pb-1.5 text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--bad)' }}>
                    <AlertTriangle size={13} />
                    <span>{dmError}</span>
                  </div>
                )}

                {importCodeToast && (
                  <div className="px-3.5 pb-1.5 text-xs font-bold" style={{ color: 'var(--ok)' }}>
                    {importCodeToast}
                  </div>
                )}

                {replyToDm && (
                  <div
                    className="mx-3 mb-2 px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-xs"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--subj-accent)' }}
                  >
                    <div className="truncate">
                      <span className="font-bold" style={{ color: 'var(--subj-text)' }}>
                        პასუხი ({replyToDm.name}):
                      </span>{' '}
                      <span style={{ color: 'var(--muted)' }}>{replyToDm.snippet}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyToDm(null)}
                      className="p-0.5 bg-transparent border-0 cursor-pointer"
                      style={{ color: 'var(--muted)' }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                {showShareSubjPicker === 'dm' && personalSubjects.length > 0 && onBuildShareMarkerForSubject && (
                  <div
                    className="mx-3 mb-2 p-2 rounded-xl space-y-1.5"
                    style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        <Share2 size={12} style={{ color: 'var(--subj-accent)' }} />
                        <span>აირჩიე საგანი {activePartner.name}-სთვის</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowShareSubjPicker(null)}
                        className="bg-transparent border-0 cursor-pointer"
                        style={{ color: 'var(--muted)' }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                      {personalSubjects.map((sub) => (
                        <button
                          key={sub.key}
                          type="button"
                          disabled={shareBusyKey === sub.key}
                          onClick={async () => {
                            setShareBusyKey(sub.key);
                            const marker = await onBuildShareMarkerForSubject(sub.key);
                            setShareBusyKey(null);
                            setShowShareSubjPicker(null);
                            if (marker) {
                              await sendDirectMessage(`გიგზავნი ჩემს სასწავლო მასალას:\n${marker}`);
                            }
                          }}
                          className="ep-btn !py-1 !px-2 text-[11px]"
                        >
                          {shareBusyKey === sub.key ? 'იტვირთება...' : sub.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {showDmEmojis && (
                  <div
                    className="mx-3 mb-2 p-2 rounded-xl grid grid-cols-8 gap-1"
                    style={{
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setDmText((prev) => prev + em)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-base hover:bg-[var(--card-hover)] cursor-pointer border-0 bg-transparent"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                {pendingDmFile && (
                  <div
                    className="mx-3 mb-2 p-2 rounded-xl flex items-center gap-2.5"
                    style={{
                      background: 'var(--card-2)',
                      border: '1px solid var(--subj-accent)',
                    }}
                  >
                    {pendingDmPreviewUrl ? (
                      <img
                        src={pendingDmPreviewUrl}
                        alt={pendingDmFile.name}
                        className="w-11 h-11 rounded-lg object-cover shrink-0"
                      />
                    ) : (
                      <FileText size={20} style={{ color: 'var(--subj-text)' }} className="shrink-0" />
                    )}
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="font-bold truncate">{pendingDmFile.name}</div>
                      <div style={{ color: 'var(--muted)' }}>
                        {Math.max(1, Math.round(pendingDmFile.size / 1024))} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearPendingDmFile}
                      className="p-1 bg-transparent border-0 cursor-pointer"
                      style={{ color: 'var(--muted)' }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                <div
                  className="flex items-center gap-1.5 p-2.5 sm:p-3 shrink-0"
                  style={{
                    background: 'var(--card)',
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <button
                    type="button"
                    title="ფოტოს / ფაილის მიმაგრება"
                    onClick={() => dmFileInputRef.current?.click()}
                    className="ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0"
                  >
                    <Paperclip size={16} />
                  </button>
                  <button
                    type="button"
                    title="ფოტოს გადაღება კამერით"
                    onClick={() => {
                      void openCameraModal('dm');
                    }}
                    className="ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0"
                  >
                    <Camera size={16} />
                  </button>
                  <input
                    ref={dmFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleDmFileSelect}
                  />

                  {personalSubjects.length > 0 && onBuildShareMarkerForSubject && (
                    <button
                      type="button"
                      title="პირადი საგნის გაზიარება"
                      onClick={() =>
                        setShowShareSubjPicker(showShareSubjPicker === 'dm' ? null : 'dm')
                      }
                      className={`ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0 ${
                        showShareSubjPicker === 'dm' ? 'active' : ''
                      }`}
                    >
                      <Share2 size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    title="ემოჯი"
                    onClick={() => setShowDmEmojis((v) => !v)}
                    className={`ep-btn !p-2.5 min-w-[38px] min-h-[42px] flex items-center justify-center shrink-0 ${
                      showDmEmojis ? 'active' : ''
                    }`}
                  >
                    <Smile size={16} />
                  </button>
                  <input
                    type="text"
                    disabled={isChatRestricted}
                    value={dmText}
                    onChange={(e) => setDmText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendDirectMessage();
                      }
                    }}
                    placeholder={
                      isChatRestricted
                        ? 'მიმოწერა შეზღუდულია…'
                        : `პირადი წერილი (${activePartner.name})…`
                    }
                    className="ep-input flex-1 min-w-0 !py-2.5 !px-3 min-h-[42px] text-sm disabled:opacity-50"
                  />
                  <VoiceInputButton
                    onTranscribed={(txt) => setDmText((prev) => (prev ? prev + ' ' : '') + txt)}
                    className="min-h-[42px] min-w-[38px] !p-2 shrink-0"
                  />
                  <button
                    type="button"
                    disabled={isChatRestricted || dmSending || (!dmText.trim() && !pendingDmFile)}
                    onClick={() => {
                      void sendDirectMessage();
                    }}
                    className="ep-btn primary ep-oct-btn !px-3.5 min-h-[42px] flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Send size={16} />
                    <span className="hidden sm:inline text-sm">გაგზავნა</span>
                  </button>
                </div>
              </>
            )}
          </motion.section>

          {cameraModalOpen && (
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) setCameraModalOpen(false);
              }}
              className="fixed inset-0 z-[1005] flex items-center justify-center p-4"
              style={{ background: 'rgba(2, 6, 23, 0.8)', backdropFilter: 'blur(4px)' }}
            >
              <div
                className="dl-modal-panel w-full max-w-md p-4 space-y-3"
                style={{
                  color: 'var(--text)',
                }}
              >
                <div className="dl-modal-header -mx-4 -mt-4 px-4 py-3 mb-1 flex items-center justify-between">
                  <div className="font-extrabold text-sm flex items-center gap-2">
                    <Camera size={16} style={{ color: 'var(--subj-accent)' }} />
                    <span>კამერით ფოტოს გადაღება</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCameraModalOpen(false)}
                    className="ep-btn !p-1"
                  >
                    <X size={15} />
                  </button>
                </div>

                {cameraStreamActive && !cameraError ? (
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full rounded-xl bg-black max-h-[340px] object-cover"
                  />
                ) : (
                  <div
                    className="rounded-xl p-5 text-xs space-y-3 text-center"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                  >
                    <Camera size={28} className="mx-auto" style={{ color: 'var(--subj-accent)' }} />
                    <div className="font-bold text-sm">
                      {cameraPermissionState === 'denied'
                        ? 'კამერის ნებართვა დაბლოკილია'
                        : cameraPermissionState === 'checking'
                        ? 'მოწმდება კამერის ნებართვა…'
                        : 'კამერის გასაშვებად საჭიროა ნებართვა'}
                    </div>
                    <div className="leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {cameraError ||
                        'ჩატში ფოტოს გადასაღებად ბრაუზერი მოგთხოვთ კამერაზე წვდომის ნებართვას.'}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={cameraBusy}
                        onClick={() => void startCameraStream(cameraFacing)}
                        className="ep-btn primary ep-oct-btn text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Camera size={13} />
                        <span>
                          {cameraBusy
                            ? 'იხსნება...'
                            : cameraPermissionState === 'denied' || cameraError
                            ? 'ხელახლა ცდა'
                            : 'კამერაზე წვდომის ნებართვის მიცემა'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => cameraFallbackInputRef.current?.click()}
                        className="ep-btn text-xs"
                      >
                        ფოტოს არჩევა ფაილიდან
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = cameraFacing === 'environment' ? 'user' : 'environment';
                      setCameraFacing(next);
                      if (cameraStreamActive || cameraPermissionState === 'granted') {
                        void startCameraStream(next);
                      }
                    }}
                    className="ep-btn text-xs inline-flex items-center gap-1"
                  >
                    <RefreshCw size={13} />
                    <span>კამერის შეცვლა</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => cameraFallbackInputRef.current?.click()}
                      className="ep-btn text-xs"
                    >
                      ფაილიდან
                    </button>
                    {cameraStreamActive && !cameraError && (
                      <button
                        type="button"
                        onClick={handleCaptureCameraFrame}
                        className="ep-btn primary ep-oct-btn text-xs font-extrabold inline-flex items-center gap-1"
                      >
                        <Camera size={13} />
                        <span>გადაღება</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {lightboxUrl && (
            <div
              onClick={() => setLightboxUrl(null)}
              className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
              style={{ background: 'rgba(0,0,0,0.85)' }}
            >
              <img
                src={lightboxUrl}
                alt="სურათი"
                className="max-w-full max-h-[90dvh] rounded-xl object-contain"
              />
            </div>
          )}

          <FeedbackModal
            isOpen={feedbackModalOpen}
            onClose={() => setFeedbackModalOpen(false)}
            clientUid={clientUid}
            userName={profile.name}
          />
        </>
      )}
    </AnimatePresence>
  );
};
