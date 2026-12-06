import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminAnalyticsSummary,
  AdminUserSummary,
  ChatMessage,
  CommentItem,
  DeveloperAnnouncement,
  DirectMessage,
  DirectoryStudent,
  DmConversation,
  DmRecipient,
  FriendRequestEntry,
  LeaderboardEntry,
  LecturerItem,
  LibraryItem,
  LibraryPlaylistEntry,
  QuizDuelRoom,
  TrackMode,
  UserControlRecord,
  UserControlStatus,
} from '../types';

export function sanitizeUid(raw: string): string {
  return String(raw || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
}

function normalizeTrack(raw: unknown): TrackMode {
  if (raw === 'abiturient') return 'abiturient';
  if (raw === 'personal') return 'personal';
  return 'bssa';
}

function trackShortLabel(raw: unknown): string {
  const t = normalizeTrack(raw);
  if (t === 'abiturient') return 'აბიტურიენტი';
  if (t === 'personal') return 'პირადი';
  return 'ბსსა';
}

function isMissingTableOrPolicyError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42501' ||
    code === 'PGRST205' ||
    code === 'PGRST116' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache') ||
    msg.includes('row-level security') ||
    msg.includes('permission denied')
  );
}

export const ONLINE_WINDOW_MS = 360_000;

const LIGHT_PROFILE_COLS =
  'uid,student_code,name,handle,track,today_answered,xp_points,duel_wins,streak_days,accuracy_pct,university_id,university_name,faculty_id,faculty_name,account_status,updated_at';

const sbResponseCache = new Map<string, { expiresAt: number; value: unknown }>();
const sbInFlight = new Map<string, Promise<unknown>>();

async function withSbCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<SbResult<T>>
): Promise<SbResult<T>> {
  const now = Date.now();
  const cached = sbResponseCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value as SbResult<T>;
  }
  const existing = sbInFlight.get(key);
  if (existing) {
    return (await existing) as SbResult<T>;
  }
  const promise = loader()
    .then((res) => {
      if (res.ok) {
        sbResponseCache.set(key, { expiresAt: Date.now() + ttlMs, value: res });
      }
      return res;
    })
    .finally(() => {
      sbInFlight.delete(key);
    });
  sbInFlight.set(key, promise);
  return promise;
}

export function invalidateSbCache(prefix: string): void {
  for (const key of sbResponseCache.keys()) {
    if (key.startsWith(prefix)) sbResponseCache.delete(key);
  }
}

export type SbResult<T> =
  | { ok: true; data: T }
  | { ok: false; fallback: boolean; error?: string };

const globalSignedUrlCache = new Map<string, { url: string; expiresAt: number }>();

// =========================================================================
// Public Chat (Supabase messages table + Storage)
// =========================================================================
export async function resolveSbChatFileUrl(
  sb: SupabaseClient,
  filePath?: string | null,
  signedCache?: Record<string, string>
): Promise<string | null> {
  if (!filePath) return null;
  if (signedCache && signedCache[filePath]) return signedCache[filePath];
  const globalHit = globalSignedUrlCache.get(filePath);
  if (globalHit && globalHit.expiresAt > Date.now()) {
    if (signedCache) signedCache[filePath] = globalHit.url;
    return globalHit.url;
  }

  try {
    const pub = sb.storage.from('chat').getPublicUrl(filePath);
    if (pub?.data?.publicUrl) {
      const signed = await sb.storage.from('chat').createSignedUrl(filePath, 3600).catch(() => null);
      const resolved = signed?.data?.signedUrl || pub.data.publicUrl;
      if (resolved) {
        globalSignedUrlCache.set(filePath, {
          url: resolved,
          expiresAt: Date.now() + 45 * 60 * 1000,
        });
        if (signedCache) signedCache[filePath] = resolved;
      }
      return resolved;
    }
  } catch {
    return null;
  }
  return null;
}

export async function fetchSbPublicMessages(
  sb: SupabaseClient,
  signedCache?: Record<string, string>
): Promise<SbResult<ChatMessage[]>> {
  try {
    const res = await sb
      .from('messages')
      .select('id,user_id,name,body,file_path,file_name,file_type,created_at')
      .neq('user_id', DEV_BROADCAST_USER_ID)
      .neq('user_id', DEV_USER_CTRL_ID)
      .order('created_at', { ascending: false })
      .limit(55);

    if (res.error) {
      return {
        ok: false,
        fallback: isMissingTableOrPolicyError(res.error),
        error: res.error.message,
      };
    }

    const rows = ((res.data || []) as ChatMessage[])
      .filter(
        (m) =>
          m.user_id !== DEV_BROADCAST_USER_ID &&
          m.user_id !== DEV_USER_CTRL_ID &&
          m.file_type !== COMMENT_FALLBACK_MIME &&
          m.file_type !== DEV_USER_CTRL_MIME
      )
      .reverse();
    const withUrls = await Promise.all(
      rows.map(async (m) => {
        const url = m.file_path ? await resolveSbChatFileUrl(sb, m.file_path, signedCache) : null;
        return { ...m, file_url: url };
      })
    );
    return { ok: true, data: withUrls };
  } catch {
    return { ok: false, fallback: true };
  }
}

export const DEV_BROADCAST_USER_ID = 'dev_broadcast';
export const DEV_BROADCAST_MIME = 'application/x-dev-broadcast';
export const COMMENT_FALLBACK_MIME = 'application/x-ep-comment';
export const DEV_USER_CTRL_ID = 'dev_user_ctrl';
export const DEV_USER_CTRL_MIME = 'application/x-ep-user-ctrl';

function mapMessageRowToAnnouncement(r: ChatMessage): DeveloperAnnouncement {
  const rawBadge = String(r.file_name || '').toLowerCase();
  const badge: DeveloperAnnouncement['badge'] =
    rawBadge === 'important' || rawBadge === 'update' ? rawBadge : 'info';
  return {
    id: String(r.id),
    title: String(r.name || 'დეველოპერის შეტყობინება'),
    body: String(r.body || ''),
    badge,
    authorName: 'დეველოპერი',
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

export async function fetchSbDeveloperAnnouncements(
  sb: SupabaseClient
): Promise<SbResult<DeveloperAnnouncement[]>> {
  return withSbCache('announcements:all', 60_000, async () => {
    try {
      const res = await sb
        .from('messages')
        .select('id,name,body,file_name,created_at')
        .eq('user_id', DEV_BROADCAST_USER_ID)
        .order('created_at', { ascending: false })
        .limit(30);

      if (res.error) {
        return {
          ok: false,
          fallback: isMissingTableOrPolicyError(res.error),
          error: res.error.message,
        };
      }

      const list = ((res.data || []) as ChatMessage[]).map(mapMessageRowToAnnouncement);
      return { ok: true, data: list };
    } catch {
      return { ok: false, fallback: true };
    }
  });
}

export async function sendSbDeveloperAnnouncement(
  sb: SupabaseClient,
  params: {
    title: string;
    body: string;
    badge: DeveloperAnnouncement['badge'];
  }
): Promise<SbResult<DeveloperAnnouncement>> {
  try {
    const res = await sb
      .from('messages')
      .insert({
        user_id: DEV_BROADCAST_USER_ID,
        name: params.title.trim().slice(0, 120) || 'დეველოპერის შეტყობინება',
        body: params.body.trim().slice(0, 3000),
        file_name: params.badge,
        file_type: DEV_BROADCAST_MIME,
      })
      .select('id,name,body,file_name,created_at')
      .single();

    if (res.error || !res.data) {
      return {
        ok: false,
        fallback: isMissingTableOrPolicyError(res.error),
        error: res.error?.message || 'შეტყობინება ვერ გამოქვეყნდა.',
      };
    }

    invalidateSbCache('announcements:');
    return { ok: true, data: mapMessageRowToAnnouncement(res.data as ChatMessage) };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function deleteSbDeveloperAnnouncement(
  sb: SupabaseClient,
  id: string
): Promise<SbResult<boolean>> {
  try {
    const res = await sb
      .from('messages')
      .delete()
      .eq('id', id)
      .eq('user_id', DEV_BROADCAST_USER_ID);
    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error.message };
    }
    invalidateSbCache('announcements:');
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function sendSbPublicMessage(
  sb: SupabaseClient,
  params: {
    userId: string;
    name: string;
    body: string;
    file?: File | null;
  },
  signedCache?: Record<string, string>
): Promise<SbResult<ChatMessage>> {
  try {
    const row: {
      user_id: string;
      name: string;
      body: string | null;
      file_path?: string;
      file_name?: string;
      file_type?: string;
    } = {
      user_id: params.userId,
      name: params.name,
      body: params.body.trim() || null,
    };

    if (params.file) {
      const ext = (params.file.name.match(/\.[A-Za-z0-9]{1,8}$/) || [''])[0];
      const safeOwner = sanitizeUid(params.userId) || 'anon';
      const storagePath = `${safeOwner}/${Date.now()}${ext}`;
      const up = await sb.storage.from('chat').upload(storagePath, params.file, {
        contentType: params.file.type || 'application/octet-stream',
      });
      if (up.error) {
        return { ok: false, fallback: false, error: 'ფაილი ვერ აიტვირთა Supabase-ში' };
      }
      row.file_path = storagePath;
      row.file_name = params.file.name;
      row.file_type = params.file.type || '';
    }

    const ins = await sb.from('messages').insert(row).select('*').single();
    if (ins.error || !ins.data) {
      return {
        ok: false,
        fallback: isMissingTableOrPolicyError(ins.error),
        error: ins.error?.message || 'შეტყობინება ვერ გაიგზავნა',
      };
    }

    const created = ins.data as ChatMessage;
    const url = created.file_path
      ? await resolveSbChatFileUrl(sb, created.file_path, signedCache)
      : null;
    return { ok: true, data: { ...created, file_url: url } };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function deleteSbPublicMessage(
  sb: SupabaseClient,
  msgId: string
): Promise<SbResult<boolean>> {
  try {
    const res = await sb.from('messages').delete().eq('id', msgId);
    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error.message };
    }
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

// =========================================================================
// Private Direct Messages (Supabase direct_messages table)
// =========================================================================
export async function fetchSbDmInbox(
  sb: SupabaseClient,
  myUidRaw: string
): Promise<
  SbResult<{
    conversations: DmConversation[];
    totalUnread: number;
    recipients: DmRecipient[];
  }>
> {
  const myUid = sanitizeUid(myUidRaw);
  if (!myUid) return { ok: true, data: { conversations: [], totalUnread: 0, recipients: [] } };

  try {
    const [dmRes, profilesRes, lecturersRes, publicChatRes] = await Promise.all([
      sb
        .from('direct_messages')
        .select('id,from_uid,from_name,to_uid,to_name,body,created_at,read_at')
        .or(`from_uid.eq.${myUid},to_uid.eq.${myUid}`)
        .order('created_at', { ascending: false })
        .limit(80),
      sb
        .from('student_profiles')
        .select('uid,student_code,name,track,updated_at')
        .order('updated_at', { ascending: false })
        .limit(35),
      fetchSbLecturers(sb),
      sb
        .from('messages')
        .select('user_id,name')
        .neq('user_id', DEV_BROADCAST_USER_ID)
        .neq('user_id', DEV_USER_CTRL_ID)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

    if (dmRes.error) {
      return {
        ok: false,
        fallback: isMissingTableOrPolicyError(dmRes.error),
        error: dmRes.error.message,
      };
    }

    const profileMap = new Map<string, { name: string; code: string; track: string; updatedAt: string }>();
    if (!profilesRes.error && Array.isArray(profilesRes.data)) {
      profilesRes.data.forEach((p: any) => {
        if (p?.uid) {
          profileMap.set(String(p.uid), {
            name: String(p.name || 'სტუდენტი'),
            code: String(p.student_code || ''),
            track: String(p.track || 'bssa'),
            updatedAt: String(p.updated_at || ''),
          });
        }
      });
    }

    const lecturerMap = new Map<string, { name: string; subject: string }>();
    if (lecturersRes.ok && Array.isArray(lecturersRes.data)) {
      lecturersRes.data.forEach((l) => {
        if (l?.id) {
          lecturerMap.set(String(l.id), {
            name: String(l.name || 'ლექტორი'),
            subject: String(l.subjectName || ''),
          });
        }
      });
    }

    const convMap = new Map<string, DmConversation>();
    (dmRes.data || []).forEach((row: any) => {
      const fromUid = String(row.from_uid || '');
      const toUid = String(row.to_uid || '');
      const partnerUid = fromUid === myUid ? toUid : fromUid;
      if (!partnerUid) return;

      const lect = lecturerMap.get(partnerUid);
      const stud = profileMap.get(partnerUid);
      const partnerNameRaw = fromUid === myUid ? row.to_name : row.from_name;
      const partnerName = lect?.name || stud?.name || String(partnerNameRaw || 'მომხმარებელი');
      const partnerRole: 'student' | 'lecturer' = lect ? 'lecturer' : 'student';
      const partnerSubtitle = lect ? lect.subject : stud?.code;
      const isUnread = toUid === myUid && !row.read_at;

      if (!convMap.has(partnerUid)) {
        convMap.set(partnerUid, {
          partnerUid,
          partnerName,
          partnerRole,
          partnerSubtitle,
          partnerUpdatedAt: stud?.updatedAt || undefined,
          lastMessage: String(row.body || ''),
          lastAt: String(row.created_at || new Date().toISOString()),
          unreadCount: isUnread ? 1 : 0,
        });
      } else if (isUnread) {
        convMap.get(partnerUid)!.unreadCount += 1;
      }
    });

    const conversations = Array.from(convMap.values()).sort((a, b) =>
      b.lastAt.localeCompare(a.lastAt)
    );
    const totalUnread = conversations.reduce((acc, c) => acc + c.unreadCount, 0);

    const recipients: DmRecipient[] = [];
    const seen = new Set<string>([myUid]);

    profileMap.forEach((val, uid) => {
      if (!seen.has(uid)) {
        seen.add(uid);
        recipients.push({
          uid,
          name: val.name,
          role: 'student',
          subtitle: `${trackShortLabel(val.track)}${val.code ? ` · ${val.code}` : ''}`,
          updatedAt: val.updatedAt || undefined,
        });
      }
    });

    lecturerMap.forEach((val, id) => {
      if (!seen.has(id)) {
        seen.add(id);
        recipients.push({
          uid: id,
          name: val.name,
          role: 'lecturer',
          subtitle: `ლექტორი · ${val.subject}`,
        });
      }
    });

    if (!publicChatRes.error && Array.isArray(publicChatRes.data)) {
      publicChatRes.data.forEach((m: any) => {
        const uid = String(m.user_id || '');
        const name = String(m.name || '').trim();
        if (uid && uid !== 'dev_broadcast' && name && !seen.has(uid)) {
          seen.add(uid);
          recipients.push({
            uid,
            name,
            role: 'student',
            subtitle: 'საერთო ჩატის მონაწილე',
          });
        }
      });
    }

    return { ok: true, data: { conversations, totalUnread, recipients } };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function fetchSbDmThread(
  sb: SupabaseClient,
  myUidRaw: string,
  partnerUidRaw: string
): Promise<SbResult<DirectMessage[]>> {
  const myUid = sanitizeUid(myUidRaw);
  const partnerUid = sanitizeUid(partnerUidRaw);
  if (!myUid || !partnerUid) return { ok: true, data: [] };

  try {
    const res = await sb
      .from('direct_messages')
      .select('id,from_uid,from_name,to_uid,to_name,body,created_at,read_at')
      .or(
        `and(from_uid.eq.${myUid},to_uid.eq.${partnerUid}),and(from_uid.eq.${partnerUid},to_uid.eq.${myUid})`
      )
      .order('created_at', { ascending: true })
      .limit(80);

    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error.message };
    }

    const nowIso = new Date().toISOString();
    const hasUnread = (res.data || []).some(
      (r: any) => r.from_uid === partnerUid && r.to_uid === myUid && !r.read_at
    );
    if (hasUnread) {
      await sb
        .from('direct_messages')
        .update({ read_at: nowIso })
        .eq('from_uid', partnerUid)
        .eq('to_uid', myUid)
        .is('read_at', null);
    }

    const mapped: DirectMessage[] = (res.data || []).map((r: any) => ({
      id: String(r.id),
      fromUid: String(r.from_uid),
      fromName: String(r.from_name || ''),
      toUid: String(r.to_uid),
      toName: String(r.to_name || ''),
      body: String(r.body || ''),
      createdAt: String(r.created_at),
      readAt: r.read_at || null,
    }));

    return { ok: true, data: mapped };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function sendSbDm(
  sb: SupabaseClient,
  params: {
    fromUid: string;
    fromName: string;
    toUid: string;
    toName: string;
    body: string;
  }
): Promise<SbResult<DirectMessage>> {
  const fromUid = sanitizeUid(params.fromUid);
  const toUid = sanitizeUid(params.toUid);
  if (!fromUid || !toUid) {
    return { ok: false, fallback: false, error: 'მიმღები ან გამგზავნი მითითებული არ არის.' };
  }
  if (fromUid === toUid) {
    return { ok: false, fallback: false, error: 'საკუთარ თავს პირად შეტყობინებას ვერ გაუგზავნი.' };
  }

  try {
    const res = await sb
      .from('direct_messages')
      .insert({
        from_uid: fromUid,
        from_name: params.fromName.slice(0, 80) || 'სტუდენტი',
        to_uid: toUid,
        to_name: params.toName.slice(0, 80) || 'მომხმარებელი',
        body: params.body.trim().slice(0, 2000),
      })
      .select('*')
      .single();

    if (res.error || !res.data) {
      return {
        ok: false,
        fallback: isMissingTableOrPolicyError(res.error),
        error: res.error?.message || 'შეტყობინება ვერ გაიგზავნა.',
      };
    }

    const r = res.data as any;
    return {
      ok: true,
      data: {
        id: String(r.id),
        fromUid: String(r.from_uid),
        fromName: String(r.from_name),
        toUid: String(r.to_uid),
        toName: String(r.to_name),
        body: String(r.body),
        createdAt: String(r.created_at),
        readAt: r.read_at || null,
      },
    };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function deleteSbDm(
  sb: SupabaseClient,
  msgId: string,
  myUidRaw: string
): Promise<SbResult<boolean>> {
  const myUid = sanitizeUid(myUidRaw);
  try {
    const res = await sb
      .from('direct_messages')
      .delete()
      .eq('id', msgId)
      .eq('from_uid', myUid);
    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error.message };
    }
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

// =========================================================================
// Student Profiles & Friends (Supabase student_profiles, friend_requests, friendships)
// =========================================================================
export async function upsertSbStudentProfile(
  sb: SupabaseClient,
  profile: {
    uid: string;
    studentCode: string;
    name: string;
    handle: string;
    track: TrackMode;
    avatarUrl?: string;
    todayAnswered: number;
    xpPoints?: number;
    duelWins?: number;
    streakDays?: number;
    accuracyPct?: number;
    universityId?: string;
    universityName?: string;
    facultyId?: string;
    facultyName?: string;
  }
): Promise<SbResult<boolean>> {
  const cleanUid = sanitizeUid(profile.uid);
  if (!cleanUid) return { ok: false, fallback: true };
  const safeAvatarUrl =
    profile.avatarUrl &&
    (/^https?:\/\//i.test(profile.avatarUrl) ? profile.avatarUrl.length < 500 : profile.avatarUrl.length < 12000)
      ? profile.avatarUrl
      : null;
  const basePayload = {
    uid: cleanUid,
    student_code: profile.studentCode.toUpperCase(),
    name: profile.name.trim().slice(0, 80) || 'სტუდენტი',
    handle: profile.handle.slice(0, 60),
    track: profile.track,
    avatar_url: safeAvatarUrl,
    today_answered: Math.max(0, profile.todayAnswered),
    updated_at: new Date().toISOString(),
  };

  try {
    const extPayload = {
      ...basePayload,
      ...(typeof profile.xpPoints === 'number' ? { xp_points: Math.max(0, profile.xpPoints) } : {}),
      ...(typeof profile.duelWins === 'number' ? { duel_wins: Math.max(0, profile.duelWins) } : {}),
      ...(typeof profile.streakDays === 'number' ? { streak_days: Math.max(0, profile.streakDays) } : {}),
      ...(typeof profile.accuracyPct === 'number' ? { accuracy_pct: Math.max(0, Math.min(100, profile.accuracyPct)) } : {}),
      ...(profile.universityId !== undefined ? { university_id: profile.universityId || null } : {}),
      ...(profile.universityName !== undefined ? { university_name: profile.universityName || null } : {}),
      ...(profile.facultyId !== undefined ? { faculty_id: profile.facultyId || null } : {}),
      ...(profile.facultyName !== undefined ? { faculty_name: profile.facultyName || null } : {}),
    };
    let res = await sb.from('student_profiles').upsert(extPayload, { onConflict: 'uid' });
    if (res.error && /column|schema cache/i.test(res.error.message || '')) {
      res = await sb.from('student_profiles').upsert(basePayload, { onConflict: 'uid' });
    }
    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error) };
    }
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

function mapStudentRow(r: any): DirectoryStudent {
  const rawStatus = String(r.account_status || 'active');
  const accountStatus: UserControlStatus =
    rawStatus === 'muted' || rawStatus === 'suspended' ? rawStatus : 'active';
  return {
    uid: String(r.uid),
    studentCode: String(r.student_code || ''),
    name: String(r.name || 'სტუდენტი'),
    handle: String(r.handle || ''),
    track: normalizeTrack(r.track),
    avatarUrl: r.avatar_url || undefined,
    todayAnswered: Number(r.today_answered) || 0,
    updatedAt: String(r.updated_at || new Date().toISOString()),
    universityId: r.university_id ? String(r.university_id) : undefined,
    universityName: r.university_name ? String(r.university_name) : undefined,
    facultyId: r.faculty_id ? String(r.faculty_id) : undefined,
    facultyName: r.faculty_name ? String(r.faculty_name) : undefined,
    xpPoints: Number(r.xp_points) || 0,
    accuracyPct: Number(r.accuracy_pct) || 0,
    accountStatus,
  };
}

function dedupeStudentRecords<
  T extends {
    uid: string;
    studentCode?: string;
    name?: string;
    updatedAt?: string;
    xpPoints?: number;
    todayAnswered?: number;
  }
>(rows: T[]): T[] {
  const out: T[] = [];
  const byUid = new Map<string, number>();
  const byCode = new Map<string, number>();

  const scoreOf = (x: T) =>
    (Number(x.xpPoints) || 0) +
    (Number(x.todayAnswered) || 0) * 10 +
    (x.name && x.name.trim() !== 'სტუდენტი' ? 5 : 0);

  for (const row of rows) {
    const uidKey = String(row.uid || '').trim();
    const codeKey = String(row.studentCode || '').trim().toUpperCase();
    let idx = uidKey && byUid.has(uidKey) ? byUid.get(uidKey)! : -1;
    if (idx === -1 && codeKey && codeKey.length >= 4 && byCode.has(codeKey)) {
      idx = byCode.get(codeKey)!;
    }
    if (idx >= 0) {
      const prev = out[idx];
      const prevScore = scoreOf(prev);
      const nextScore = scoreOf(row);
      const prevTs = Date.parse(prev.updatedAt || '') || 0;
      const nextTs = Date.parse(row.updatedAt || '') || 0;
      if (nextScore > prevScore || (nextScore === prevScore && nextTs > prevTs)) {
        out[idx] = { ...prev, ...row };
      }
      if (uidKey) byUid.set(uidKey, idx);
      if (codeKey && codeKey.length >= 4) byCode.set(codeKey, idx);
    } else {
      const nextIdx = out.length;
      out.push(row);
      if (uidKey) byUid.set(uidKey, nextIdx);
      if (codeKey && codeKey.length >= 4) byCode.set(codeKey, nextIdx);
    }
  }
  return out;
}

export async function fetchSbFriendsState(
  sb: SupabaseClient,
  myUidRaw: string
): Promise<
  SbResult<{
    friends: DirectoryStudent[];
    incomingRequests: FriendRequestEntry[];
    outgoingRequests: FriendRequestEntry[];
  }>
> {
  const myUid = sanitizeUid(myUidRaw);
  if (!myUid) return { ok: true, data: { friends: [], incomingRequests: [], outgoingRequests: [] } };
  return withSbCache(`friends:${myUid}`, 25_000, async () => {
    try {
      const [fsRes, reqRes] = await Promise.all([
        sb.from('friendships').select('friend_uid').eq('user_uid', myUid),
        sb
          .from('friend_requests')
          .select('id,from_uid,to_uid,created_at')
          .or(`from_uid.eq.${myUid},to_uid.eq.${myUid}`),
      ]);

      if (fsRes.error || reqRes.error) {
        const err = fsRes.error || reqRes.error;
        return { ok: false, fallback: isMissingTableOrPolicyError(err), error: err?.message };
      }

      const neededUidSet = new Set<string>();
      (fsRes.data || []).forEach((f: any) => {
        if (f?.friend_uid) neededUidSet.add(String(f.friend_uid));
      });
      (reqRes.data || []).forEach((r: any) => {
        if (r?.from_uid && r.from_uid !== myUid) neededUidSet.add(String(r.from_uid));
        if (r?.to_uid && r.to_uid !== myUid) neededUidSet.add(String(r.to_uid));
      });

      const profMap = new Map<string, DirectoryStudent>();
      const neededUids = Array.from(neededUidSet);
      if (neededUids.length > 0) {
        const profRes = await sb
          .from('student_profiles')
          .select(LIGHT_PROFILE_COLS)
          .in('uid', neededUids);
        if (profRes.error) {
          return {
            ok: false,
            fallback: isMissingTableOrPolicyError(profRes.error),
            error: profRes.error.message,
          };
        }
        (profRes.data || []).forEach((p: any) => profMap.set(String(p.uid), mapStudentRow(p)));
      }

      const friends = (fsRes.data || [])
        .map((f: any) => profMap.get(String(f.friend_uid)))
        .filter((x): x is DirectoryStudent => Boolean(x));

      const incomingRequests: FriendRequestEntry[] = [];
      const outgoingRequests: FriendRequestEntry[] = [];

      (reqRes.data || []).forEach((r: any) => {
        if (r.to_uid === myUid) {
          const stud = profMap.get(String(r.from_uid));
          if (stud) {
            incomingRequests.push({
              id: String(r.id),
              fromUid: String(r.from_uid),
              createdAt: String(r.created_at),
              student: stud,
            });
          }
        } else if (r.from_uid === myUid) {
          const stud = profMap.get(String(r.to_uid));
          if (stud) {
            outgoingRequests.push({
              id: String(r.id),
              toUid: String(r.to_uid),
              createdAt: String(r.created_at),
              student: stud,
            });
          }
        }
      });

      return { ok: true, data: { friends, incomingRequests, outgoingRequests } };
    } catch {
      return { ok: false, fallback: true };
    }
  });
}

export async function searchSbStudents(
  sb: SupabaseClient,
  myUidRaw: string,
  qRaw: string
): Promise<SbResult<DirectoryStudent[]>> {
  const myUid = sanitizeUid(myUidRaw);
  const q = qRaw.trim().toLowerCase();
  const safeFilter = q.replace(/[%_,()]/g, '').slice(0, 60);
  try {
    let profQuery = sb.from('student_profiles').select(LIGHT_PROFILE_COLS);
    if (safeFilter) {
      profQuery = profQuery.or(
        `name.ilike.%${safeFilter}%,handle.ilike.%${safeFilter}%,student_code.ilike.%${safeFilter}%,university_name.ilike.%${safeFilter}%,faculty_name.ilike.%${safeFilter}%`
      );
    }
    const [profRes, fsRes, reqRes] = await Promise.all([
      profQuery.order('updated_at', { ascending: false }).limit(45),
      sb.from('friendships').select('friend_uid').eq('user_uid', myUid),
      sb.from('friend_requests').select('from_uid, to_uid').or(`from_uid.eq.${myUid},to_uid.eq.${myUid}`),
    ]);

    if (profRes.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(profRes.error), error: profRes.error.message };
    }

    const friendSet = new Set((fsRes.data || []).map((f: any) => String(f.friend_uid)));
    const outgoingSet = new Set(
      (reqRes.data || []).filter((r: any) => r.from_uid === myUid).map((r: any) => String(r.to_uid))
    );
    const incomingSet = new Set(
      (reqRes.data || []).filter((r: any) => r.to_uid === myUid).map((r: any) => String(r.from_uid))
    );

    const mappedRows = dedupeStudentRecords((profRes.data || []).map(mapStudentRow));
    const list: DirectoryStudent[] = mappedRows
      .filter((s) => s.uid !== myUid && s.accountStatus !== 'suspended')
      .slice(0, 45)
      .map((s) => ({
        ...s,
        relation: friendSet.has(s.uid)
          ? 'friend'
          : outgoingSet.has(s.uid)
          ? 'outgoing'
          : incomingSet.has(s.uid)
          ? 'incoming'
          : 'none',
      }));

    return { ok: true, data: list };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function sendSbFriendRequest(
  sb: SupabaseClient,
  fromUidRaw: string,
  opts: { targetUid?: string; targetCode?: string }
): Promise<SbResult<'accepted' | 'requested' | 'already_friends'>> {
  const fromUid = sanitizeUid(fromUidRaw);
  try {
    let targetUid = sanitizeUid(opts.targetUid || '');
    if (!targetUid && opts.targetCode) {
      const clean = opts.targetCode.trim().replace(/[%_,()]/g, '').slice(0, 60);
      if (clean) {
        const profRes = await sb
          .from('student_profiles')
          .select('uid,student_code,handle')
          .or(`student_code.ilike.${clean},handle.ilike.${clean}`)
          .limit(5);
        if (profRes.error) {
          return { ok: false, fallback: isMissingTableOrPolicyError(profRes.error) };
        }
        const cleanLow = clean.toLowerCase();
        const match = (profRes.data || []).find(
          (p: any) =>
            String(p.student_code || '').toLowerCase() === cleanLow ||
            String(p.handle || '').toLowerCase() === cleanLow
        );
        if (match) targetUid = String(match.uid);
      }
    }

    if (!targetUid) {
      return { ok: false, fallback: false, error: 'ამ კოდით ან სახელით სტუდენტი ვერ მოიძებნა.' };
    }
    if (targetUid === fromUid) {
      return { ok: false, fallback: false, error: 'საკუთარ თავს ვერ დაამატებ.' };
    }

    const existingFs = await sb
      .from('friendships')
      .select('friend_uid')
      .eq('user_uid', fromUid)
      .eq('friend_uid', targetUid);
    if (existingFs.data && existingFs.data.length > 0) {
      return { ok: true, data: 'already_friends' };
    }

    const reverseReq = await sb
      .from('friend_requests')
      .select('id')
      .eq('from_uid', targetUid)
      .eq('to_uid', fromUid);

    if (reverseReq.data && reverseReq.data.length > 0) {
      await sb.from('friend_requests').delete().eq('id', reverseReq.data[0].id);
      await sb.from('friendships').upsert([
        { user_uid: fromUid, friend_uid: targetUid },
        { user_uid: targetUid, friend_uid: fromUid },
      ]);
      invalidateSbCache(`friends:${fromUid}`);
      return { ok: true, data: 'accepted' };
    }

    const ins = await sb
      .from('friend_requests')
      .upsert({ from_uid: fromUid, to_uid: targetUid }, { onConflict: 'from_uid,to_uid' });
    if (ins.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(ins.error), error: ins.error.message };
    }
    invalidateSbCache(`friends:${fromUid}`);
    return { ok: true, data: 'requested' };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function respondSbFriendRequest(
  sb: SupabaseClient,
  myUidRaw: string,
  requestId: string,
  action: 'accept' | 'decline'
): Promise<SbResult<boolean>> {
  const myUid = sanitizeUid(myUidRaw);
  try {
    const reqRow = await sb
      .from('friend_requests')
      .select('id,from_uid')
      .eq('id', requestId)
      .eq('to_uid', myUid)
      .single();

    if (reqRow.error || !reqRow.data) {
      return { ok: false, fallback: isMissingTableOrPolicyError(reqRow.error) };
    }
    const fromUid = String(reqRow.data.from_uid);
    await sb.from('friend_requests').delete().eq('id', requestId);

    if (action === 'accept' && fromUid) {
      await sb.from('friendships').upsert([
        { user_uid: myUid, friend_uid: fromUid },
        { user_uid: fromUid, friend_uid: myUid },
      ]);
    }
    invalidateSbCache(`friends:${myUid}`);
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function cancelSbFriendRequest(
  sb: SupabaseClient,
  myUidRaw: string,
  requestId: string
): Promise<SbResult<boolean>> {
  const myUid = sanitizeUid(myUidRaw);
  try {
    const res = await sb
      .from('friend_requests')
      .delete()
      .eq('id', requestId)
      .eq('from_uid', myUid);
    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error.message };
    }
    invalidateSbCache(`friends:${myUid}`);
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function removeSbFriend(
  sb: SupabaseClient,
  myUidRaw: string,
  friendUidRaw: string
): Promise<SbResult<boolean>> {
  const myUid = sanitizeUid(myUidRaw);
  const friendUid = sanitizeUid(friendUidRaw);
  try {
    const res = await sb
      .from('friendships')
      .delete()
      .or(
        `and(user_uid.eq.${myUid},friend_uid.eq.${friendUid}),and(user_uid.eq.${friendUid},friend_uid.eq.${myUid})`
      );
    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error) };
    }
    invalidateSbCache(`friends:${myUid}`);
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

// =========================================================================
// Lecturers Directory (Supabase lecturers table)
// =========================================================================
export async function fetchSbLecturers(sb: SupabaseClient): Promise<SbResult<LecturerItem[]>> {
  return withSbCache('lecturers:all', 120_000, async () => {
    try {
      const res = await sb.from('lecturers').select('*').order('created_at', { ascending: false }).limit(80);
      if (res.error) {
        return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error.message };
      }
      const items: LecturerItem[] = (res.data || []).map((r: any) => ({
        id: String(r.id),
        name: String(r.name),
        title: String(r.title || 'ლექტორი'),
        department: String(r.department || ''),
        subjectName: String(r.subject_name || ''),
        track: r.track === 'abiturient' || r.track === 'both' ? r.track : 'bssa',
        email: r.email || undefined,
        officeHours: String(r.office_hours || 'შეთანხმებით'),
        roomOrLink: r.room_or_link || undefined,
        bio: r.bio || undefined,
        ownerUid: r.owner_uid || undefined,
        builtin: false,
        createdAt: String(r.created_at),
      }));
      return { ok: true, data: items };
    } catch {
      return { ok: false, fallback: true };
    }
  });
}

export async function createSbLecturer(
  sb: SupabaseClient,
  input: Omit<LecturerItem, 'id' | 'createdAt' | 'builtin'>
): Promise<SbResult<LecturerItem>> {
  try {
    const res = await sb
      .from('lecturers')
      .insert({
        name: input.name,
        title: input.title,
        department: input.department,
        subject_name: input.subjectName,
        track: input.track,
        email: input.email || null,
        office_hours: input.officeHours,
        room_or_link: input.roomOrLink || null,
        bio: input.bio || null,
        owner_uid: input.ownerUid || null,
      })
      .select('*')
      .single();
    if (res.error || !res.data) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error?.message };
    }
    invalidateSbCache('lecturers:');
    const r = res.data as any;
    return {
      ok: true,
      data: {
        id: String(r.id),
        name: String(r.name),
        title: String(r.title),
        department: String(r.department),
        subjectName: String(r.subject_name),
        track: r.track,
        email: r.email || undefined,
        officeHours: String(r.office_hours),
        roomOrLink: r.room_or_link || undefined,
        bio: r.bio || undefined,
        ownerUid: r.owner_uid || undefined,
        createdAt: String(r.created_at),
      },
    };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function deleteSbLecturer(
  sb: SupabaseClient,
  id: string
): Promise<SbResult<boolean>> {
  try {
    const res = await sb.from('lecturers').delete().eq('id', id);
    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error) };
    }
    invalidateSbCache('lecturers:');
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

// =========================================================================
// Shared Library Items (Supabase library_items table)
// =========================================================================
const PLAYLIST_MARKER_RE = /\n?<!--EP_PLAYLIST:([\s\S]*?)-->$/;

function encodeLibraryNotesAndPlaylist(
  notes?: string,
  playlistItems?: LibraryPlaylistEntry[]
): string | null {
  const cleanNotes = (notes || '').replace(PLAYLIST_MARKER_RE, '').trim();
  if (!playlistItems || playlistItems.length === 0) {
    return cleanNotes || null;
  }
  const encoded = JSON.stringify(
    playlistItems.slice(0, 60).map((p) => ({
      title: String(p.title || '').slice(0, 140),
      youtubeId: String(p.youtubeId || '').slice(0, 32),
      ...(p.duration ? { duration: String(p.duration).slice(0, 20) } : {}),
    }))
  );
  return `${cleanNotes ? `${cleanNotes}\n` : ''}<!--EP_PLAYLIST:${encoded}-->`;
}

function decodeLibraryNotesAndPlaylist(rawNotes?: string | null): {
  notes?: string;
  playlistItems?: LibraryPlaylistEntry[];
} {
  const raw = String(rawNotes || '');
  const m = raw.match(PLAYLIST_MARKER_RE);
  if (!m) {
    return { notes: raw.trim() || undefined };
  }
  const cleanNotes = raw.replace(PLAYLIST_MARKER_RE, '').trim() || undefined;
  try {
    const parsed = JSON.parse(m[1]);
    if (Array.isArray(parsed)) {
      const playlistItems: LibraryPlaylistEntry[] = parsed
        .filter((x: any) => x && typeof x.youtubeId === 'string' && x.youtubeId.trim())
        .map((x: any) => ({
          title: String(x.title || 'ვიდეო ლექცია'),
          youtubeId: String(x.youtubeId).trim(),
          duration: x.duration ? String(x.duration) : undefined,
        }));
      return {
        notes: cleanNotes,
        playlistItems: playlistItems.length ? playlistItems : undefined,
      };
    }
  } catch {
    // ignore malformed marker
  }
  return { notes: cleanNotes };
}

export async function fetchSbLibraryItems(
  sb: SupabaseClient,
  myUidRaw: string
): Promise<SbResult<LibraryItem[]>> {
  const myUid = sanitizeUid(myUidRaw);
  return withSbCache(`library:${myUid || 'anon'}`, 60_000, async () => {
    try {
      const res = await sb
        .from('library_items')
        .select(
          'id,owner_uid,owner_name,visibility,kind,title,category,author_or_channel,url,youtube_id,youtube_playlist_id,pdf_id,pdf_url,notes,created_at'
        )
        .or(myUid ? `visibility.eq.public,owner_uid.eq.${myUid}` : 'visibility.eq.public')
        .order('created_at', { ascending: false })
        .limit(200);

      if (res.error) {
        return { ok: false, fallback: isMissingTableOrPolicyError(res.error) };
      }
      const items: LibraryItem[] = (res.data || []).map((r: any) => {
        const decoded = decodeLibraryNotesAndPlaylist(r.notes);
        return {
          id: String(r.id),
          ownerUid: String(r.owner_uid || ''),
          ownerName: String(r.owner_name || 'სტუდენტი'),
          visibility: r.visibility === 'personal' ? 'personal' : 'public',
          kind: r.kind === 'youtube' ? 'youtube' : 'book',
          title: String(r.title),
          category: String(r.category || 'ზოგადი'),
          authorOrChannel: r.author_or_channel || undefined,
          url: r.url || undefined,
          youtubeId: r.youtube_id || undefined,
          youtubePlaylistId: r.youtube_playlist_id || undefined,
          playlistItems: decoded.playlistItems,
          pdfId: r.pdf_id || undefined,
          pdfUrl: r.pdf_url || undefined,
          notes: decoded.notes,
          createdAt: String(r.created_at),
        };
      });
      return { ok: true, data: items };
    } catch {
      return { ok: false, fallback: true };
    }
  });
}

export async function createSbLibraryItem(
  sb: SupabaseClient,
  item: LibraryItem
): Promise<SbResult<LibraryItem>> {
  try {
    const res = await sb
      .from('library_items')
      .upsert({
        id: item.id,
        owner_uid: item.ownerUid || 'anon',
        owner_name: item.ownerName || 'სტუდენტი',
        visibility: item.visibility || 'public',
        kind: item.kind,
        title: item.title,
        category: item.category,
        author_or_channel: item.authorOrChannel || null,
        url: item.url || null,
        youtube_id: item.youtubeId || null,
        youtube_playlist_id: item.youtubePlaylistId || null,
        pdf_id: item.pdfId || null,
        pdf_url: item.pdfUrl || null,
        notes: encodeLibraryNotesAndPlaylist(item.notes, item.playlistItems),
        created_at: item.createdAt,
      })
      .select('id')
      .single();

    if (res.error || !res.data) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error) };
    }
    invalidateSbCache('library:');
    return { ok: true, data: item };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function updateSbLibraryVisibility(
  sb: SupabaseClient,
  id: string,
  visibility: 'personal' | 'public'
): Promise<SbResult<boolean>> {
  try {
    const res = await sb.from('library_items').update({ visibility }).eq('id', id);
    if (res.error) return { ok: false, fallback: isMissingTableOrPolicyError(res.error) };
    invalidateSbCache('library:');
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function updateSbLibraryItem(
  sb: SupabaseClient,
  id: string,
  patch: Partial<LibraryItem>
): Promise<SbResult<boolean>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) dbPatch.title = patch.title.trim().slice(0, 180);
    if (patch.category !== undefined) dbPatch.category = patch.category.trim().slice(0, 80);
    if (patch.authorOrChannel !== undefined) {
      dbPatch.author_or_channel = patch.authorOrChannel.trim().slice(0, 100) || null;
    }
    if (patch.url !== undefined) dbPatch.url = patch.url.trim().slice(0, 500) || null;
    if (patch.youtubeId !== undefined) dbPatch.youtube_id = patch.youtubeId || null;
    if (patch.youtubePlaylistId !== undefined) {
      dbPatch.youtube_playlist_id = patch.youtubePlaylistId || null;
    }
    if (patch.notes !== undefined || patch.playlistItems !== undefined) {
      let existingNotes: string | undefined;
      let existingPlaylist: LibraryPlaylistEntry[] | undefined;
      if (patch.notes === undefined || patch.playlistItems === undefined) {
        const cur = await sb.from('library_items').select('notes').eq('id', id).maybeSingle();
        if (cur.data) {
          const decoded = decodeLibraryNotesAndPlaylist((cur.data as any).notes);
          existingNotes = decoded.notes;
          existingPlaylist = decoded.playlistItems;
        }
      }
      dbPatch.notes = encodeLibraryNotesAndPlaylist(
        patch.notes !== undefined ? patch.notes.trim().slice(0, 1000) : existingNotes,
        patch.playlistItems !== undefined ? patch.playlistItems : existingPlaylist
      );
    }
    if (patch.visibility === 'public' || patch.visibility === 'personal') {
      dbPatch.visibility = patch.visibility;
    }
    const res = await sb.from('library_items').update(dbPatch).eq('id', id);
    if (res.error) return { ok: false, fallback: isMissingTableOrPolicyError(res.error) };
    invalidateSbCache('library:');
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function deleteSbLibraryItem(
  sb: SupabaseClient,
  id: string
): Promise<SbResult<boolean>> {
  try {
    const res = await sb.from('library_items').delete().eq('id', id);
    if (res.error) return { ok: false, fallback: isMissingTableOrPolicyError(res.error) };
    invalidateSbCache('library:');
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

// =========================================================================
// Weekly Leaderboard & Real-time 1v1 Quiz Duels
// =========================================================================
export async function fetchSbLeaderboard(
  sb: SupabaseClient,
  trackFilter: 'all' | TrackMode = 'all'
): Promise<SbResult<LeaderboardEntry[]>> {
  return withSbCache(`leaderboard:${trackFilter}`, 60_000, async () => {
    try {
      let query = sb
        .from('student_profiles')
        .select(
          'uid,student_code,name,track,today_answered,xp_points,duel_wins,streak_days,accuracy_pct,updated_at'
        )
        .order('xp_points', { ascending: false })
        .limit(60);

      if (trackFilter !== 'all') {
        query = query.eq('track', trackFilter);
      }

      const res = await query;
      if (res.error) {
        return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error.message };
      }

      const list = dedupeStudentRecords(
        (res.data || []).map((r: any): LeaderboardEntry => {
          const todayAns = Number(r.today_answered) || 0;
          const xp = Number(r.xp_points) || todayAns * 10;
          return {
            uid: String(r.uid),
            studentCode: String(r.student_code || ''),
            name: String(r.name || 'სტუდენტი'),
            track: normalizeTrack(r.track),
            todayAnswered: todayAns,
            xpPoints: xp,
            duelWins: Number(r.duel_wins) || 0,
            streakDays: Number(r.streak_days) || 0,
            accuracyPct: Number(r.accuracy_pct) || 0,
            updatedAt: String(r.updated_at || new Date().toISOString()),
          };
        })
      );

      list.sort(
        (a, b) =>
          b.xpPoints - a.xpPoints ||
          b.duelWins - a.duelWins ||
          b.todayAnswered - a.todayAnswered
      );
      return { ok: true, data: list };
    } catch {
      return { ok: false, fallback: true };
    }
  });
}

function mapDuelRow(r: any): QuizDuelRoom {
  return {
    id: String(r.id),
    roomCode: String(r.room_code),
    hostUid: String(r.host_uid),
    hostName: String(r.host_name || 'მასპინძელი'),
    guestUid: r.guest_uid ? String(r.guest_uid) : null,
    guestName: r.guest_name ? String(r.guest_name) : null,
    track: normalizeTrack(r.track),
    subjectKey: String(r.subject_key),
    subjectName: String(r.subject_name),
    questionCount: Number(r.question_count) || 10,
    questionSeed: Number(r.question_seed) || 12345,
    status: r.status === 'active' || r.status === 'finished' ? r.status : 'waiting',
    hostScore: Number(r.host_score) || 0,
    guestScore: Number(r.guest_score) || 0,
    hostProgress: Number(r.host_progress) || 0,
    guestProgress: Number(r.guest_progress) || 0,
    hostFinished: Boolean(r.host_finished),
    guestFinished: Boolean(r.guest_finished),
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

export async function createSbDuelRoom(
  sb: SupabaseClient,
  params: {
    hostUid: string;
    hostName: string;
    track: TrackMode;
    subjectKey: string;
    subjectName: string;
    questionCount: number;
  }
): Promise<SbResult<QuizDuelRoom>> {
  try {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let roomCode = '';
    for (let i = 0; i < 6; i++) {
      roomCode += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    const questionSeed = Math.floor(100000 + Math.random() * 899999);

    const res = await sb
      .from('quiz_duels')
      .insert({
        room_code: roomCode,
        host_uid: sanitizeUid(params.hostUid) || 'anon',
        host_name: params.hostName.trim().slice(0, 60) || 'სტუდენტი',
        track: params.track,
        subject_key: params.subjectKey,
        subject_name: params.subjectName,
        question_count: params.questionCount,
        question_seed: questionSeed,
        status: 'waiting',
      })
      .select('*')
      .single();

    if (res.error || !res.data) {
      return {
        ok: false,
        fallback: isMissingTableOrPolicyError(res.error),
        error: res.error?.message || 'დუელის ოთახი ვერ შეიქმნა.',
      };
    }

    return { ok: true, data: mapDuelRow(res.data) };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function joinSbDuelRoom(
  sb: SupabaseClient,
  roomCodeRaw: string,
  guestUidRaw: string,
  guestName: string
): Promise<SbResult<QuizDuelRoom>> {
  const code = roomCodeRaw.trim().toUpperCase();
  const guestUid = sanitizeUid(guestUidRaw) || 'guest';
  try {
    const find = await sb.from('quiz_duels').select('*').eq('room_code', code).maybeSingle();
    if (find.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(find.error), error: find.error.message };
    }
    if (!find.data) {
      return { ok: false, fallback: false, error: 'ამ კოდით დუელის ოთახი ვერ მოიძებნა.' };
    }

    const current = mapDuelRow(find.data);
    if (current.hostUid === guestUid) {
      return { ok: true, data: current };
    }
    if (current.guestUid && current.guestUid !== guestUid) {
      return { ok: false, fallback: false, error: 'ამ ოთახში უკვე ორი მოთამაშეა.' };
    }

    const upd = await sb
      .from('quiz_duels')
      .update({
        guest_uid: guestUid,
        guest_name: guestName.trim().slice(0, 60) || 'მოწინააღმდეგე',
        status: current.status === 'waiting' ? 'active' : current.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', current.id)
      .select('*')
      .single();

    if (upd.error || !upd.data) {
      return { ok: false, fallback: false, error: upd.error?.message || 'ოთახში შესვლა ვერ მოხერხდა.' };
    }
    return { ok: true, data: mapDuelRow(upd.data) };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function fetchOpenSbDuels(sb: SupabaseClient): Promise<SbResult<QuizDuelRoom[]>> {
  try {
    const cutoff = new Date(Date.now() - 45 * 60 * 1000).toISOString();
    const res = await sb
      .from('quiz_duels')
      .select('*')
      .eq('status', 'waiting')
      .gte('created_at', cutoff)
      .order('created_at', { ascending: false })
      .limit(15);

    if (res.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error.message };
    }
    return { ok: true, data: (res.data || []).map(mapDuelRow) };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function updateSbDuelRoom(
  sb: SupabaseClient,
  roomId: string,
  patch: Partial<{
    status: 'waiting' | 'active' | 'finished';
    hostScore: number;
    guestScore: number;
    hostProgress: number;
    guestProgress: number;
    hostFinished: boolean;
    guestFinished: boolean;
  }>
): Promise<SbResult<QuizDuelRoom>> {
  try {
    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.hostScore !== undefined) dbPatch.host_score = patch.hostScore;
    if (patch.guestScore !== undefined) dbPatch.guest_score = patch.guestScore;
    if (patch.hostProgress !== undefined) dbPatch.host_progress = patch.hostProgress;
    if (patch.guestProgress !== undefined) dbPatch.guest_progress = patch.guestProgress;
    if (patch.hostFinished !== undefined) dbPatch.host_finished = patch.hostFinished;
    if (patch.guestFinished !== undefined) dbPatch.guest_finished = patch.guestFinished;

    const res = await sb.from('quiz_duels').update(dbPatch).eq('id', roomId).select('*').single();
    if (res.error || !res.data) {
      return { ok: false, fallback: isMissingTableOrPolicyError(res.error), error: res.error?.message };
    }
    return { ok: true, data: mapDuelRow(res.data) };
  } catch {
    return { ok: false, fallback: true };
  }
}

// =========================================================================
// Comment Sessions (Supabase comments table + graceful messages fallback)
// =========================================================================
function mapCommentRow(r: any): CommentItem {
  const liked = Array.isArray(r.liked_by) ? r.liked_by.map(String) : [];
  return {
    id: String(r.id),
    threadKey: String(r.thread_key || 'general'),
    authorUid: String(r.author_uid || ''),
    authorName: String(r.author_name || 'სტუდენტი'),
    authorAvatar: r.author_avatar ? String(r.author_avatar) : undefined,
    authorUniversity: r.author_university ? String(r.author_university) : undefined,
    authorFaculty: r.author_faculty ? String(r.author_faculty) : undefined,
    body: String(r.body || ''),
    likesCount: Number(r.likes_count ?? liked.length) || 0,
    likedBy: liked,
    parentId: r.parent_id ? String(r.parent_id) : null,
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

function mapFallbackMessageToComment(m: ChatMessage): CommentItem {
  let meta: {
    uni?: string;
    fac?: string;
    likedBy?: string[];
    parentId?: string | null;
  } = {};
  if (m.file_name) {
    try {
      meta = JSON.parse(m.file_name);
    } catch {
      // ignore
    }
  }
  const likedBy = Array.isArray(meta.likedBy) ? meta.likedBy.map(String) : [];
  return {
    id: String(m.id),
    threadKey: String(m.file_path || 'general'),
    authorUid: String(m.user_id || ''),
    authorName: String(m.name || 'სტუდენტი'),
    authorUniversity: meta.uni || undefined,
    authorFaculty: meta.fac || undefined,
    body: String(m.body || ''),
    likesCount: likedBy.length,
    likedBy,
    parentId: meta.parentId || null,
    createdAt: String(m.created_at || new Date().toISOString()),
  };
}

export async function fetchSbComments(
  sb: SupabaseClient,
  threadKey?: string
): Promise<SbResult<CommentItem[]>> {
  try {
    let q = sb.from('comments').select('*').order('created_at', { ascending: false }).limit(120);
    if (threadKey) q = q.eq('thread_key', threadKey);
    const res = await q;
    if (!res.error && Array.isArray(res.data)) {
      return { ok: true, data: res.data.map(mapCommentRow) };
    }
    if (res.error && !isMissingTableOrPolicyError(res.error)) {
      return { ok: false, fallback: false, error: res.error.message };
    }
    // Seamless fallback via messages table
    let fb = sb
      .from('messages')
      .select('*')
      .eq('file_type', COMMENT_FALLBACK_MIME)
      .order('created_at', { ascending: false })
      .limit(120);
    if (threadKey) fb = fb.eq('file_path', threadKey);
    const fbRes = await fb;
    if (fbRes.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(fbRes.error), error: fbRes.error.message };
    }
    return {
      ok: true,
      data: ((fbRes.data || []) as ChatMessage[]).map(mapFallbackMessageToComment),
    };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function postSbComment(
  sb: SupabaseClient,
  input: {
    threadKey: string;
    authorUid: string;
    authorName: string;
    authorAvatar?: string;
    authorUniversity?: string;
    authorFaculty?: string;
    body: string;
    parentId?: string | null;
  }
): Promise<SbResult<CommentItem>> {
  const cleanBody = input.body.trim().slice(0, 1500);
  if (!cleanBody) return { ok: false, fallback: false, error: 'კომენტარის ტექსტი ცარიელია.' };
  try {
    const ins = await sb
      .from('comments')
      .insert({
        thread_key: input.threadKey.slice(0, 140),
        author_uid: sanitizeUid(input.authorUid) || 'anon',
        author_name: input.authorName.trim().slice(0, 80) || 'სტუდენტი',
        author_avatar:
          input.authorAvatar && input.authorAvatar.length < 400000 ? input.authorAvatar : null,
        author_university: input.authorUniversity || null,
        author_faculty: input.authorFaculty || null,
        body: cleanBody,
        likes_count: 0,
        liked_by: [],
        parent_id: input.parentId || null,
      })
      .select('*')
      .single();

    if (!ins.error && ins.data) {
      return { ok: true, data: mapCommentRow(ins.data) };
    }
    if (ins.error && !isMissingTableOrPolicyError(ins.error)) {
      return { ok: false, fallback: false, error: ins.error.message };
    }

    const metaStr = JSON.stringify({
      uni: input.authorUniversity || '',
      fac: input.authorFaculty || '',
      likedBy: [],
      parentId: input.parentId || null,
    });
    const fbIns = await sb
      .from('messages')
      .insert({
        user_id: sanitizeUid(input.authorUid) || 'anon',
        name: input.authorName.trim().slice(0, 80) || 'სტუდენტი',
        body: cleanBody,
        file_path: input.threadKey.slice(0, 140),
        file_name: metaStr,
        file_type: COMMENT_FALLBACK_MIME,
      })
      .select('*')
      .single();

    if (fbIns.error || !fbIns.data) {
      return {
        ok: false,
        fallback: isMissingTableOrPolicyError(fbIns.error),
        error: fbIns.error?.message || 'კომენტარი ვერ გაიგზავნა.',
      };
    }
    return { ok: true, data: mapFallbackMessageToComment(fbIns.data as ChatMessage) };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function toggleSbCommentLike(
  sb: SupabaseClient,
  comment: CommentItem,
  myUidRaw: string
): Promise<SbResult<CommentItem>> {
  const myUid = sanitizeUid(myUidRaw);
  if (!myUid) return { ok: false, fallback: false };
  const set = new Set(comment.likedBy || []);
  if (set.has(myUid)) set.delete(myUid);
  else set.add(myUid);
  const nextLiked = Array.from(set);
  try {
    const upd = await sb
      .from('comments')
      .update({ liked_by: nextLiked, likes_count: nextLiked.length })
      .eq('id', comment.id)
      .select('*')
      .single();
    if (!upd.error && upd.data) {
      return { ok: true, data: mapCommentRow(upd.data) };
    }
    if (upd.error && !isMissingTableOrPolicyError(upd.error)) {
      return { ok: false, fallback: false, error: upd.error.message };
    }
    const metaStr = JSON.stringify({
      uni: comment.authorUniversity || '',
      fac: comment.authorFaculty || '',
      likedBy: nextLiked,
      parentId: comment.parentId || null,
    });
    const fbUpd = await sb
      .from('messages')
      .update({ file_name: metaStr })
      .eq('id', comment.id)
      .eq('file_type', COMMENT_FALLBACK_MIME)
      .select('*')
      .single();
    if (fbUpd.error || !fbUpd.data) {
      return { ok: false, fallback: isMissingTableOrPolicyError(fbUpd.error) };
    }
    return { ok: true, data: mapFallbackMessageToComment(fbUpd.data as ChatMessage) };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function deleteSbComment(
  sb: SupabaseClient,
  commentId: string
): Promise<SbResult<boolean>> {
  try {
    const res = await sb.from('comments').delete().eq('id', commentId);
    if (!res.error) return { ok: true, data: true };
    if (!isMissingTableOrPolicyError(res.error)) {
      return { ok: false, fallback: false, error: res.error.message };
    }
    const fb = await sb
      .from('messages')
      .delete()
      .eq('id', commentId)
      .eq('file_type', COMMENT_FALLBACK_MIME);
    if (fb.error) return { ok: false, fallback: isMissingTableOrPolicyError(fb.error) };
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

// =========================================================================
// Developer Analytics & Registered User Controls (Supabase)
// =========================================================================
async function fetchUserControlsMap(sb: SupabaseClient): Promise<Map<string, UserControlRecord>> {
  const map = new Map<string, UserControlRecord>();
  try {
    const res = await sb.from('user_controls').select('*').limit(500);
    if (!res.error && Array.isArray(res.data)) {
      res.data.forEach((r: any) => {
        const st = r.status === 'muted' || r.status === 'suspended' ? r.status : 'active';
        map.set(String(r.uid), {
          uid: String(r.uid),
          status: st,
          reason: r.reason ? String(r.reason) : '',
          updatedAt: String(r.updated_at || new Date().toISOString()),
        });
      });
      return map;
    }
  } catch {
    // ignore
  }
  // Fallback via messages table markers
  try {
    const fb = await sb
      .from('messages')
      .select('*')
      .eq('user_id', DEV_USER_CTRL_ID)
      .eq('file_type', DEV_USER_CTRL_MIME)
      .order('created_at', { ascending: true })
      .limit(500);
    if (!fb.error && Array.isArray(fb.data)) {
      (fb.data as ChatMessage[]).forEach((m) => {
        const targetUid = String(m.file_path || '');
        if (!targetUid) return;
        const st = m.file_name === 'muted' || m.file_name === 'suspended' ? m.file_name : 'active';
        map.set(targetUid, {
          uid: targetUid,
          status: st,
          reason: String(m.body || ''),
          updatedAt: String(m.created_at || new Date().toISOString()),
        });
      });
    }
  } catch {
    // ignore
  }
  return map;
}

export async function fetchSbMyControlStatus(
  sb: SupabaseClient,
  uidRaw: string
): Promise<UserControlRecord> {
  const uid = sanitizeUid(uidRaw);
  const fallbackRes: UserControlRecord = { uid, status: 'active', updatedAt: '' };
  if (!uid) return fallbackRes;
  try {
    const res = await sb.from('user_controls').select('*').eq('uid', uid).maybeSingle();
    if (!res.error && res.data) {
      const r: any = res.data;
      return {
        uid,
        status: r.status === 'muted' || r.status === 'suspended' ? r.status : 'active',
        reason: r.reason ? String(r.reason) : '',
        updatedAt: String(r.updated_at || ''),
      };
    }
    const fb = await sb
      .from('messages')
      .select('*')
      .eq('user_id', DEV_USER_CTRL_ID)
      .eq('file_type', DEV_USER_CTRL_MIME)
      .eq('file_path', uid)
      .order('created_at', { ascending: false })
      .limit(1);
    if (!fb.error && Array.isArray(fb.data) && fb.data[0]) {
      const m = fb.data[0] as ChatMessage;
      return {
        uid,
        status: m.file_name === 'muted' || m.file_name === 'suspended' ? m.file_name : 'active',
        reason: String(m.body || ''),
        updatedAt: String(m.created_at || ''),
      };
    }
  } catch {
    // ignore
  }
  return fallbackRes;
}

export async function setSbUserControlStatus(
  sb: SupabaseClient,
  targetUidRaw: string,
  patch: {
    status?: UserControlStatus;
    reason?: string;
    track?: TrackMode;
    universityId?: string;
    universityName?: string;
    facultyId?: string;
    facultyName?: string;
    resetStats?: boolean;
  }
): Promise<SbResult<boolean>> {
  const targetUid = sanitizeUid(targetUidRaw);
  if (!targetUid) return { ok: false, fallback: false, error: 'არასწორი UID.' };
  try {
    if (patch.status) {
      const uc = await sb.from('user_controls').upsert({
        uid: targetUid,
        status: patch.status,
        reason: patch.reason || '',
        updated_at: new Date().toISOString(),
      });
      if (uc.error && isMissingTableOrPolicyError(uc.error)) {
        await sb.from('messages').insert({
          user_id: DEV_USER_CTRL_ID,
          name: 'User Control',
          body: (patch.reason || '').slice(0, 250),
          file_path: targetUid,
          file_name: patch.status,
          file_type: DEV_USER_CTRL_MIME,
        });
      }
    }

    const profilePatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.track) profilePatch.track = patch.track;
    if (patch.universityId !== undefined) profilePatch.university_id = patch.universityId || null;
    if (patch.universityName !== undefined) profilePatch.university_name = patch.universityName || null;
    if (patch.facultyId !== undefined) profilePatch.faculty_id = patch.facultyId || null;
    if (patch.facultyName !== undefined) profilePatch.faculty_name = patch.facultyName || null;
    if (patch.status) profilePatch.account_status = patch.status;
    if (patch.resetStats) {
      profilePatch.today_answered = 0;
      profilePatch.xp_points = 0;
      profilePatch.accuracy_pct = 0;
    }

    if (Object.keys(profilePatch).length > 1) {
      const up = await sb.from('student_profiles').update(profilePatch).eq('uid', targetUid);
      if (up.error && /column|schema cache/i.test(up.error.message || '')) {
        const safePatch: Record<string, unknown> = {};
        if (patch.track) safePatch.track = patch.track;
        if (patch.resetStats) safePatch.today_answered = 0;
        if (Object.keys(safePatch).length > 0) {
          await sb.from('student_profiles').update(safePatch).eq('uid', targetUid);
        }
      }
    }

    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function deleteSbStudentProfile(
  sb: SupabaseClient,
  targetUidRaw: string
): Promise<SbResult<boolean>> {
  const targetUid = sanitizeUid(targetUidRaw);
  try {
    await sb.from('student_profiles').delete().eq('uid', targetUid);
    await sb.from('user_controls').delete().eq('uid', targetUid);
    return { ok: true, data: true };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function fetchSbAdminDashboardData(
  sb: SupabaseClient
): Promise<SbResult<{ analytics: AdminAnalyticsSummary; users: AdminUserSummary[] }>> {
  try {
    const [
      profRes,
      totalCountRes,
      publicMsgCountRes,
      annCountRes,
      fbCmtCountRes,
      dmRes,
      cmtRes,
      libRes,
      lectRes,
      ctrlMap,
    ] = await Promise.all([
      sb
        .from('student_profiles')
        .select(LIGHT_PROFILE_COLS)
        .order('updated_at', { ascending: false })
        .limit(300),
      sb.from('student_profiles').select('uid', { count: 'exact', head: true }),
      sb
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .neq('user_id', DEV_BROADCAST_USER_ID)
        .neq('user_id', DEV_USER_CTRL_ID),
      sb
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', DEV_BROADCAST_USER_ID),
      sb
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('file_type', COMMENT_FALLBACK_MIME),
      sb.from('direct_messages').select('id', { count: 'exact', head: true }),
      sb.from('comments').select('id', { count: 'exact', head: true }),
      sb.from('library_items').select('id', { count: 'exact', head: true }),
      sb.from('lecturers').select('id', { count: 'exact', head: true }),
      fetchUserControlsMap(sb),
    ]);

    if (profRes.error) {
      return { ok: false, fallback: isMissingTableOrPolicyError(profRes.error), error: profRes.error.message };
    }

    const todayPrefix = new Date().toISOString().slice(0, 10);
    const trackBreakdown: Record<TrackMode, number> = { bssa: 0, abiturient: 0, personal: 0 };
    const uniCounts = new Map<string, number>();
    const facCounts = new Map<string, { name: string; universityName: string; count: number }>();

    let onlineUsersCount = 0;
    let activeTodayUsers = 0;
    let mutedUsers = 0;
    let suspendedUsers = 0;
    let totalQuestionsAnsweredToday = 0;
    const nowMs = Date.now();

    const rawUsers: AdminUserSummary[] = (profRes.data || []).map((r: any) => {
      const mapped = mapStudentRow(r);
      const ctrl = ctrlMap.get(mapped.uid);
      const status: UserControlStatus =
        ctrl?.status || mapped.accountStatus || 'active';
      const xpPoints = mapped.xpPoints || mapped.todayAnswered * 10;
      return {
        uid: mapped.uid,
        studentCode: mapped.studentCode,
        name: mapped.name,
        handle: mapped.handle,
        track: mapped.track,
        universityId: mapped.universityId,
        universityName: mapped.universityName,
        facultyId: mapped.facultyId,
        facultyName: mapped.facultyName,
        todayAnswered: mapped.todayAnswered,
        xpPoints,
        accuracyPct: mapped.accuracyPct || 0,
        status,
        reason: ctrl?.reason || '',
        updatedAt: mapped.updatedAt,
      };
    });

    const users = dedupeStudentRecords(rawUsers);

    users.forEach((u) => {
      trackBreakdown[u.track] += 1;
      if (u.status === 'muted') mutedUsers += 1;
      if (u.status === 'suspended') suspendedUsers += 1;
      const updatedMs = new Date(u.updatedAt || '').getTime();
      if (Number.isFinite(updatedMs) && nowMs - updatedMs <= ONLINE_WINDOW_MS) {
        onlineUsersCount += 1;
      }
      if (u.updatedAt.startsWith(todayPrefix) || u.todayAnswered > 0) {
        activeTodayUsers += 1;
      }
      totalQuestionsAnsweredToday += u.todayAnswered;

      if (u.universityName) {
        uniCounts.set(u.universityName, (uniCounts.get(u.universityName) || 0) + 1);
      }
      if (u.facultyName) {
        const key = `${u.universityName || ''}::${u.facultyName}`;
        const prev = facCounts.get(key) || {
          name: u.facultyName,
          universityName: u.universityName || 'უნივერსიტეტი',
          count: 0,
        };
        prev.count += 1;
        facCounts.set(key, prev);
      }
    });

    const announcementsCount = annCountRes.count || 0;
    const fallbackCommentCount = fbCmtCountRes.count || 0;
    const publicMessagesCount = Math.max(
      0,
      (publicMsgCountRes.count || 0) - fallbackCommentCount
    );

    const universityBreakdown = Array.from(uniCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);
    const facultyBreakdown = Array.from(facCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    return {
      ok: true,
      data: {
        users,
        analytics: {
          totalUsers: users.length || totalCountRes.count || 0,
          onlineUsersCount,
          activeTodayUsers,
          mutedUsers,
          suspendedUsers,
          totalQuestionsAnsweredToday,
          publicMessagesCount,
          directMessagesCount: dmRes.count || 0,
          commentsCount: !cmtRes.error ? cmtRes.count || 0 : fallbackCommentCount,
          libraryItemsCount: libRes.count || 0,
          lecturersCount: lectRes.count || 0,
          announcementsCount,
          trackBreakdown,
          universityBreakdown,
          facultyBreakdown,
        },
      },
    };
  } catch {
    return { ok: false, fallback: true };
  }
}


