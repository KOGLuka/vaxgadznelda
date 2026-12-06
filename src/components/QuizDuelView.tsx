import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  Check,
  Copy,
  Crown,
  RefreshCw,
  Send,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  FriendItem,
  LeaderboardEntry,
  QuestionItem,
  QuizDuelRoom,
  SubjectMeta,
  TrackMode,
  UserProfile,
} from '../types';
import { seededShuffle } from '../utils/platform';
import {
  createSbDuelRoom,
  fetchOpenSbDuels,
  fetchSbLeaderboard,
  joinSbDuelRoom,
  updateSbDuelRoom,
} from '../utils/supabaseService';

interface QuizDuelViewProps {
  sb: SupabaseClient | null;
  track: TrackMode;
  allSubjects: SubjectMeta[];
  clientUid: string;
  profile: UserProfile;
  friends: FriendItem[];
  xpPoints: number;
  duelWins: number;
  duelPlayed: number;
  todayAnswered: number;
  accuracyPct: number;
  streakDays: number;
  getSubjectQuestions: (subjKey: string) => QuestionItem[];
  onRecordDuelOutcome: (won: boolean, xpEarned: number) => void;
  onInviteFriendDm: (friend: FriendItem, roomCode: string, subjectName: string) => void;
}

export const QuizDuelView: React.FC<QuizDuelViewProps> = ({
  sb,
  track,
  allSubjects,
  clientUid,
  profile,
  friends,
  xpPoints,
  duelWins,
  duelPlayed,
  todayAnswered,
  accuracyPct,
  streakDays,
  getSubjectQuestions,
  onRecordDuelOutcome,
  onInviteFriendDm,
}) => {
  const [subTab, setSubTab] = useState<'duel' | 'leaderboard'>('duel');

  // Subjects that actually have MC options suitable for timed duel
  const duelSubjects = useMemo(() => {
    return allSubjects.filter((s) => {
      if (s.type !== 'mc') return false;
      const qs = getSubjectQuestions(s.key);
      return qs.some((q) => Array.isArray(q.options) && q.options.length >= 2 && q.correct_answer);
    });
  }, [allSubjects, getSubjectQuestions]);

  const [selectedSubjKey, setSelectedSubjKey] = useState<string>(duelSubjects[0]?.key || '');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [openRooms, setOpenRooms] = useState<QuizDuelRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [duelError, setDuelError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [invitedFriendUid, setInvitedFriendUid] = useState<string | null>(null);

  // Active Online Room State
  const [activeRoom, setActiveRoom] = useState<QuizDuelRoom | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [myScore, setMyScore] = useState(0);
  const [myCorrect, setMyCorrect] = useState(0);
  const [questionTimerSec, setQuestionTimerSec] = useState(15);
  const answeredIndicesRef = useRef<Set<number>>(new Set());
  const outcomeRecordedRef = useRef<boolean>(false);
  const questionStartMsRef = useRef<number>(Date.now());

  // Local 2-Player Hotseat Duel State
  const [localMode, setLocalMode] = useState<null | {
    p1Name: string;
    p2Name: string;
    questions: QuestionItem[];
    turnPlayer: 1 | 2;
    qIdx: number;
    p1Score: number;
    p2Score: number;
    selected: string | null;
    finished: boolean;
  }>(null);
  const [p1NameInput, setP1NameInput] = useState(profile.name || 'მოთამაშე 1');
  const [p2NameInput, setP2NameInput] = useState('მოთამაშე 2');

  // Leaderboard State
  const [lbTrack, setLbTrack] = useState<'all' | TrackMode>('all');
  const [lbFriendsOnly, setLbFriendsOnly] = useState(false);
  const [lbRows, setLbRows] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  useEffect(() => {
    if (duelSubjects.length && !duelSubjects.some((s) => s.key === selectedSubjKey)) {
      setSelectedSubjKey(duelSubjects[0].key);
    }
  }, [duelSubjects, selectedSubjKey]);

  const loadOpenRooms = useCallback(async () => {
    if (!sb) return;
    setLoadingRooms(true);
    const res = await fetchOpenSbDuels(sb);
    setLoadingRooms(false);
    if (res.ok) setOpenRooms(res.data);
  }, [sb]);

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    let rows: LeaderboardEntry[] = [];
    if (sb) {
      const res = await fetchSbLeaderboard(sb, lbTrack);
      if (res.ok) rows = res.data;
    }

    // Ensure current user always appears with fresh local totals
    const meIdx = rows.findIndex((r) => r.uid === clientUid);
    const myEntry: LeaderboardEntry = {
      uid: clientUid,
      studentCode: '',
      name: profile.name || 'სტუდენტი',
      track,
      avatarUrl: profile.avatarUrl || undefined,
      todayAnswered,
      xpPoints: Math.max(xpPoints, meIdx >= 0 ? rows[meIdx].xpPoints : 0),
      duelWins: Math.max(duelWins, meIdx >= 0 ? rows[meIdx].duelWins : 0),
      streakDays: Math.max(streakDays, meIdx >= 0 ? rows[meIdx].streakDays : 0),
      accuracyPct: accuracyPct || (meIdx >= 0 ? rows[meIdx].accuracyPct : 0),
      updatedAt: new Date().toISOString(),
    };

    if (meIdx >= 0) rows[meIdx] = { ...rows[meIdx], ...myEntry };
    else if (lbTrack === 'all' || lbTrack === track) rows.push(myEntry);

    rows.sort(
      (a, b) =>
        b.xpPoints - a.xpPoints ||
        b.duelWins - a.duelWins ||
        b.todayAnswered - a.todayAnswered
    );
    setLbRows(rows);
    setLbLoading(false);
  }, [sb, lbTrack, clientUid, profile.name, profile.avatarUrl, track, todayAnswered, xpPoints, duelWins, streakDays, accuracyPct]);

  useEffect(() => {
    if (subTab === 'duel') loadOpenRooms();
    else loadLeaderboard();
  }, [subTab, loadOpenRooms, loadLeaderboard]);

  const duelQuestions = useMemo(() => {
    if (!activeRoom) return [];
    const pool = getSubjectQuestions(activeRoom.subjectKey).filter(
      (q) => Array.isArray(q.options) && q.options.length >= 2 && q.correct_answer
    );
    const picked = seededShuffle(pool, activeRoom.questionSeed).slice(0, activeRoom.questionCount);
    return picked.map((q, i) => ({
      ...q,
      options: q.options ? seededShuffle(q.options, activeRoom.questionSeed + i + 1) : [],
    }));
  }, [activeRoom, getSubjectQuestions]);

  // Realtime subscription + resilient poll for activeRoom
  useEffect(() => {
    if (!sb || !activeRoom) return;

    const channel = sb
      .channel(`duel_room_${activeRoom.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'quiz_duels',
          filter: `id=eq.${activeRoom.id}`,
        },
        (payload) => {
          const r: any = payload.new;
          if (!r) return;
          setActiveRoom((prev) =>
            prev
              ? {
                  ...prev,
                  guestUid: r.guest_uid || prev.guestUid,
                  guestName: r.guest_name || prev.guestName,
                  status: r.status || prev.status,
                  hostScore: Number(r.host_score ?? prev.hostScore),
                  guestScore: Number(r.guest_score ?? prev.guestScore),
                  hostProgress: Number(r.host_progress ?? prev.hostProgress),
                  guestProgress: Number(r.guest_progress ?? prev.guestProgress),
                  hostFinished: Boolean(r.host_finished ?? prev.hostFinished),
                  guestFinished: Boolean(r.guest_finished ?? prev.guestFinished),
                }
              : prev
          );
        }
      )
      .subscribe();

    const pollId = setInterval(async () => {
      const res = await sb.from('quiz_duels').select('*').eq('id', activeRoom.id).maybeSingle();
      if (!res.error && res.data) {
        const r: any = res.data;
        setActiveRoom((prev) =>
          prev
            ? {
                ...prev,
                guestUid: r.guest_uid || prev.guestUid,
                guestName: r.guest_name || prev.guestName,
                status: r.status || prev.status,
                hostScore: Number(r.host_score ?? prev.hostScore),
                guestScore: Number(r.guest_score ?? prev.guestScore),
                hostProgress: Number(r.host_progress ?? prev.hostProgress),
                guestProgress: Number(r.guest_progress ?? prev.guestProgress),
                hostFinished: Boolean(r.host_finished ?? prev.hostFinished),
                guestFinished: Boolean(r.guest_finished ?? prev.guestFinished),
              }
            : prev
        );
      }
    }, 3500);

    return () => {
      clearInterval(pollId);
      sb.removeChannel(channel);
    };
  }, [sb, activeRoom?.id]);

  // Question countdown timer in online duel
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'active') return;
    if (qIndex >= duelQuestions.length || selectedOpt !== null) return;

    const id = setInterval(() => {
      setQuestionTimerSec((s) => {
        if (s <= 1) {
          clearInterval(id);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeRoom, qIndex, duelQuestions.length, selectedOpt]);

  // Auto-advance if countdown hits 0
  useEffect(() => {
    if (
      activeRoom?.status === 'active' &&
      questionTimerSec === 0 &&
      selectedOpt === null &&
      qIndex < duelQuestions.length
    ) {
      handleOnlineAnswer('__TIMEOUT__');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionTimerSec]);

  // Record duel outcome once both sides finish or user completes
  useEffect(() => {
    if (!activeRoom || outcomeRecordedRef.current) return;
    const isHost = activeRoom.hostUid === clientUid;
    const bothFinished = activeRoom.hostFinished && activeRoom.guestFinished;
    if (!bothFinished) return;

    outcomeRecordedRef.current = true;
    const myFinal = isHost ? activeRoom.hostScore : activeRoom.guestScore;
    const oppFinal = isHost ? activeRoom.guestScore : activeRoom.hostScore;
    const won = myFinal > oppFinal;
    onRecordDuelOutcome(won, won ? 40 : 15);
  }, [activeRoom, clientUid, onRecordDuelOutcome]);

  const resetOnlineDuelSession = () => {
    setActiveRoom(null);
    setQIndex(0);
    setSelectedOpt(null);
    setMyScore(0);
    setMyCorrect(0);
    setQuestionTimerSec(15);
    answeredIndicesRef.current = new Set();
    outcomeRecordedRef.current = false;
  };

  const handleCreateOnlineRoom = async () => {
    if (!sb) {
      setDuelError('ონლაინ 1v1 დუელისთვის საჭიროა Supabase კავშირი.');
      return;
    }
    const subj = duelSubjects.find((s) => s.key === selectedSubjKey);
    if (!subj) {
      setDuelError('აირჩიე ტესტური საგანი.');
      return;
    }
    setDuelError('');
    const res = await createSbDuelRoom(sb, {
      hostUid: clientUid,
      hostName: profile.name || 'სტუდენტი',
      track,
      subjectKey: subj.key,
      subjectName: subj.name,
      questionCount,
    });
    if (!res.ok) {
      setDuelError(
        res.fallback
          ? 'Supabase-ში quiz_duels ცხრილი ჯერ არ არის შექმნილი (გაუშვი განახლებული supabase/schema.sql).'
          : res.error || 'ოთახი ვერ შეიქმნა.'
      );
      return;
    }
    resetOnlineDuelSession();
    setActiveRoom(res.data);
    questionStartMsRef.current = Date.now();
  };

  const handleJoinOnlineRoom = async (codeOverride?: string) => {
    if (!sb) {
      setDuelError('ონლაინ დუელისთვის საჭიროა Supabase კავშირი.');
      return;
    }
    const code = (codeOverride ?? joinCodeInput).trim().toUpperCase();
    if (!code) {
      setDuelError('შეიყვანე 6-სიმბოლოიანი ოთახის კოდი.');
      return;
    }
    setDuelError('');
    const res = await joinSbDuelRoom(sb, code, clientUid, profile.name || 'მოთამაშე');
    if (!res.ok) {
      setDuelError(
        res.fallback
          ? 'Supabase-ში quiz_duels ცხრილი ჯერ არ არის შექმნილი.'
          : res.error || 'ოთახში შესვლა ვერ მოხერხდა.'
      );
      return;
    }
    resetOnlineDuelSession();
    setActiveRoom(res.data);
    questionStartMsRef.current = Date.now();
  };

  const handleOnlineAnswer = async (opt: string) => {
    if (!activeRoom || !sb) return;
    if (answeredIndicesRef.current.has(qIndex)) return;
    answeredIndicesRef.current.add(qIndex);

    const q = duelQuestions[qIndex];
    if (!q) return;

    setSelectedOpt(opt);
    const isCorrect = opt === q.correct_answer;
    const elapsedSec = (Date.now() - questionStartMsRef.current) / 1000;
    const earned = isCorrect ? 100 + Math.max(0, Math.round((15 - elapsedSec) * 3)) : 0;

    const nextScore = myScore + earned;
    const nextProgress = qIndex + 1;
    const isLast = nextProgress >= duelQuestions.length;

    setMyScore(nextScore);
    if (isCorrect) setMyCorrect((c) => c + 1);

    const isHost = activeRoom.hostUid === clientUid;
    const patch = isHost
      ? {
          hostScore: nextScore,
          hostProgress: nextProgress,
          hostFinished: isLast,
          ...(isLast && activeRoom.guestFinished ? { status: 'finished' as const } : {}),
        }
      : {
          guestScore: nextScore,
          guestProgress: nextProgress,
          guestFinished: isLast,
          ...(isLast && activeRoom.hostFinished ? { status: 'finished' as const } : {}),
        };

    const upd = await updateSbDuelRoom(sb, activeRoom.id, patch);
    if (upd.ok) setActiveRoom(upd.data);

    setTimeout(() => {
      if (!isLast) {
        setQIndex(nextProgress);
        setSelectedOpt(null);
        setQuestionTimerSec(15);
        questionStartMsRef.current = Date.now();
      }
    }, 900);
  };

  const startLocalHotseatDuel = () => {
    const subj = duelSubjects.find((s) => s.key === selectedSubjKey) || duelSubjects[0];
    if (!subj) return;
    const pool = getSubjectQuestions(subj.key).filter(
      (q) => Array.isArray(q.options) && q.options.length >= 2 && q.correct_answer
    );
    const seed = Date.now();
    const qs = seededShuffle(pool, seed)
      .slice(0, Math.min(questionCount, pool.length))
      .map((q, i) => ({
        ...q,
        options: q.options ? seededShuffle(q.options, seed + i + 1) : [],
      }));

    if (!qs.length) return;
    setLocalMode({
      p1Name: p1NameInput.trim() || 'მოთამაშე 1',
      p2Name: p2NameInput.trim() || 'მოთამაშე 2',
      questions: qs,
      turnPlayer: 1,
      qIdx: 0,
      p1Score: 0,
      p2Score: 0,
      selected: null,
      finished: false,
    });
  };

  const handleLocalHotseatAnswer = (opt: string) => {
    if (!localMode || localMode.selected !== null || localMode.finished) return;
    const q = localMode.questions[localMode.qIdx];
    const ok = opt === q.correct_answer;

    setLocalMode((prev) =>
      prev
        ? {
            ...prev,
            selected: opt,
            p1Score: prev.turnPlayer === 1 && ok ? prev.p1Score + 100 : prev.p1Score,
            p2Score: prev.turnPlayer === 2 && ok ? prev.p2Score + 100 : prev.p2Score,
          }
        : null
    );

    setTimeout(() => {
      setLocalMode((prev) => {
        if (!prev) return null;
        if (prev.turnPlayer === 1) {
          return { ...prev, turnPlayer: 2, selected: null };
        }
        const nextIdx = prev.qIdx + 1;
        if (nextIdx >= prev.questions.length) {
          const won = prev.p1Score >= prev.p2Score;
          onRecordDuelOutcome(won, 15);
          return { ...prev, finished: true, selected: null };
        }
        return { ...prev, turnPlayer: 1, qIdx: nextIdx, selected: null };
      });
    }, 850);
  };

  const displayedLb = useMemo(() => {
    if (!lbFriendsOnly) return lbRows;
    const friendSet = new Set(friends.map((f) => f.id));
    friendSet.add(clientUid);
    return lbRows.filter((r) => friendSet.has(r.uid));
  }, [lbRows, lbFriendsOnly, friends, clientUid]);

  return (
    <section className="space-y-4">
      {/* Header + Tabs */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="m-0 text-lg sm:text-xl font-extrabold flex items-center gap-2">
              <Swords size={20} style={{ color: 'var(--subj-accent)' }} />
              <span>1v1 მეგობრული ქვიზ-დუელი და ლიდერბორდი</span>
            </h1>
            <p className="m-0 mt-1 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
              შეეჯიბრე მეგობარს ერთსა და იმავე კითხვებზე რეალურ დროში ან ნახე შენი ადგილი კვირის რეიტინგში.
            </p>
          </div>

          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl shrink-0"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setSubTab('duel')}
              className="ep-btn !py-1.5 !px-3 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              style={{
                background: subTab === 'duel' ? 'var(--subj-soft)' : 'transparent',
                color: subTab === 'duel' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: subTab === 'duel' ? 'var(--subj-accent)' : 'transparent',
              }}
            >
              <Swords size={14} />
              <span>1v1 დუელი</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('leaderboard')}
              className="ep-btn !py-1.5 !px-3 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              style={{
                background: subTab === 'leaderboard' ? 'var(--subj-soft)' : 'transparent',
                color: subTab === 'leaderboard' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: subTab === 'leaderboard' ? 'var(--subj-accent)' : 'transparent',
              }}
            >
              <Trophy size={14} />
              <span>ლიდერბორდი</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--muted)' }}>
          <span className="tabular-nums">
            შენი XP: <strong style={{ color: 'var(--subj-text)' }}>{xpPoints}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            მოგებული დუელები: <strong style={{ color: 'var(--ok)' }}>{duelWins}</strong> / {duelPlayed}
          </span>
        </div>
      </div>

      {/* TAB 1: 1v1 DUEL ARENA OR LOBBY */}
      {subTab === 'duel' && (
        <>
          {/* Active Online Duel */}
          {activeRoom ? (
            <div
              className="rounded-2xl p-5 space-y-4"
              style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    {activeRoom.subjectName} · ოთახი {activeRoom.roomCode}
                  </div>
                  <h2 className="m-0 text-base font-extrabold">
                    {activeRoom.hostName} vs {activeRoom.guestName || 'მოწინააღმდეგეს ელოდება...'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={resetOnlineDuelSession}
                  className="ep-btn !py-1.5 !px-3 text-xs flex items-center gap-1"
                >
                  <X size={14} />
                  <span>ოთახიდან გასვლა</span>
                </button>
              </div>

              {/* Waiting Room */}
              {activeRoom.status === 'waiting' && (
                <div
                  className="rounded-xl p-5 space-y-4 text-center"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                    გაუზიარე ეს კოდი მეგობარს, რომ შემოვიდეს დუელში:
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <span
                      className="text-2xl sm:text-3xl font-extrabold tracking-widest px-5 py-2 rounded-xl tabular-nums"
                      style={{
                        background: 'var(--card)',
                        border: '1px solid var(--subj-accent)',
                        color: 'var(--subj-text)',
                      }}
                    >
                      {activeRoom.roomCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeRoom.roomCode);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 2000);
                      }}
                      className="ep-btn primary !py-2.5 !px-3 text-xs flex items-center gap-1"
                    >
                      {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedCode ? 'დაკოპირდა' : 'კოპირება'}</span>
                    </button>
                  </div>

                  {friends.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                        ან გაუგზავნე მოწვევა პირდაპირ DM-ით:
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {friends.slice(0, 8).map((fr) => (
                          <button
                            key={fr.id}
                            type="button"
                            onClick={() => {
                              onInviteFriendDm(fr, activeRoom.roomCode, activeRoom.subjectName);
                              setInvitedFriendUid(fr.id);
                            }}
                            className="ep-btn !py-1.5 !px-3 text-xs flex items-center gap-1.5"
                          >
                            <Send size={12} />
                            <span>
                              {invitedFriendUid === fr.id ? `მოწვეულია: ${fr.name}` : fr.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Active Question or Finished Scoreboard */}
              {activeRoom.status !== 'waiting' && (
                <>
                  {/* Dual Player Progress Bars */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        label: activeRoom.hostName,
                        score: activeRoom.hostScore,
                        prog: activeRoom.hostProgress,
                        isMe: activeRoom.hostUid === clientUid,
                      },
                      {
                        label: activeRoom.guestName || 'სტუმარი',
                        score: activeRoom.guestScore,
                        prog: activeRoom.guestProgress,
                        isMe: activeRoom.guestUid === clientUid,
                      },
                    ].map((pl, idx) => {
                      const pct =
                        duelQuestions.length > 0
                          ? Math.round((pl.prog / duelQuestions.length) * 100)
                          : 0;
                      return (
                        <div
                          key={idx}
                          className="rounded-xl p-3 space-y-1.5"
                          style={{
                            background: 'var(--card-2)',
                            border: `1px solid ${pl.isMe ? 'var(--subj-accent)' : 'var(--border)'}`,
                          }}
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span>
                              {pl.label} {pl.isMe ? '(შენ)' : ''}
                            </span>
                            <span className="tabular-nums" style={{ color: 'var(--subj-text)' }}>
                              {pl.score} ქულა · {pl.prog}/{duelQuestions.length}
                            </span>
                          </div>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--card)' }}>
                            <div
                              className="h-full transition-all duration-200"
                              style={{
                                width: `${pct}%`,
                                background: pl.isMe ? 'var(--subj-accent)' : 'var(--accent)',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Active Question Card OR Finished Podium */}
                  {(() => {
                    const isHost = activeRoom.hostUid === clientUid;
                    const myDone = isHost ? activeRoom.hostFinished : activeRoom.guestFinished;
                    const oppDone = isHost ? activeRoom.guestFinished : activeRoom.hostFinished;
                    const myFinal = isHost ? activeRoom.hostScore : activeRoom.guestScore;
                    const oppFinal = isHost ? activeRoom.guestScore : activeRoom.hostScore;

                    if (myDone) {
                      return (
                        <div
                          className="rounded-2xl p-6 text-center space-y-3"
                          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                        >
                          <Crown
                            size={36}
                            className="mx-auto"
                            style={{
                              color:
                                !oppDone
                                  ? 'var(--accent)'
                                  : myFinal >= oppFinal
                                  ? 'var(--ok)'
                                  : 'var(--warn)',
                            }}
                          />
                          <h3 className="m-0 text-lg font-extrabold">
                            {!oppDone
                              ? 'შენ დაასრულე! ელოდები მოწინააღმდეგის ბოლო პასუხს...'
                              : myFinal > oppFinal
                              ? 'გამარჯვება! (+40 XP)'
                              : myFinal === oppFinal
                              ? 'ფრე! (+15 XP)'
                              : 'მატჩი დასრულდა (+15 XP)'}
                          </h3>
                          <div className="text-sm font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                            სწორი პასუხები: {myCorrect}/{duelQuestions.length} · შენი ქულა: {myFinal} vs {oppFinal}
                          </div>
                          <button
                            type="button"
                            onClick={resetOnlineDuelSession}
                            className="ep-btn primary text-xs"
                          >
                            ლობიში დაბრუნება
                          </button>
                        </div>
                      );
                    }

                    const curQ = duelQuestions[qIndex];
                    if (!curQ) return null;

                    return (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="tabular-nums">
                            კითხვა {qIndex + 1} / {duelQuestions.length}
                          </span>
                          <span
                            className="flex items-center gap-1 tabular-nums"
                            style={{ color: questionTimerSec <= 5 ? 'var(--bad)' : 'var(--subj-text)' }}
                          >
                            <Timer size={14} />
                            <span>{questionTimerSec} წმ</span>
                          </span>
                        </div>

                        <div
                          className="rounded-xl p-4 text-sm sm:text-base font-bold leading-relaxed"
                          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                        >
                          {curQ.question}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(curQ.options || []).map((opt, oi) => {
                            const picked = selectedOpt !== null;
                            const isCorrect = opt === curQ.correct_answer;
                            const isSelected = opt === selectedOpt;
                            let borderCol = 'var(--border)';
                            let bg = 'var(--card-2)';
                            if (picked && isCorrect) {
                              borderCol = 'var(--ok)';
                              bg = 'var(--ok-bg)';
                            } else if (picked && isSelected && !isCorrect) {
                              borderCol = 'var(--bad)';
                              bg = 'var(--bad-bg)';
                            }
                            return (
                              <button
                                key={oi}
                                type="button"
                                disabled={picked}
                                onClick={() => handleOnlineAnswer(opt)}
                                className="ep-btn !py-3 !px-3.5 text-left text-xs sm:text-sm font-semibold justify-start disabled:cursor-default"
                                style={{ background: bg, borderColor: borderCol }}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          ) : localMode ? (
            /* Local 2-Player Hotseat Duel */
            <div
              className="rounded-2xl p-5 space-y-4"
              style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-base font-extrabold">
                  ლოკალური დუელი: {localMode.p1Name} vs {localMode.p2Name}
                </h2>
                <button
                  type="button"
                  onClick={() => setLocalMode(null)}
                  className="ep-btn !py-1.5 !px-3 text-xs"
                >
                  გასვლა
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div
                  className="rounded-xl p-3 flex items-center justify-between text-xs font-bold"
                  style={{
                    background: localMode.turnPlayer === 1 ? 'var(--subj-soft)' : 'var(--card-2)',
                    border: `1px solid ${localMode.turnPlayer === 1 ? 'var(--subj-accent)' : 'var(--border)'}`,
                  }}
                >
                  <span>{localMode.p1Name}</span>
                  <span className="tabular-nums">{localMode.p1Score} ქულა</span>
                </div>
                <div
                  className="rounded-xl p-3 flex items-center justify-between text-xs font-bold"
                  style={{
                    background: localMode.turnPlayer === 2 ? 'var(--subj-soft)' : 'var(--card-2)',
                    border: `1px solid ${localMode.turnPlayer === 2 ? 'var(--subj-accent)' : 'var(--border)'}`,
                  }}
                >
                  <span>{localMode.p2Name}</span>
                  <span className="tabular-nums">{localMode.p2Score} ქულა</span>
                </div>
              </div>

              {localMode.finished ? (
                <div
                  className="rounded-xl p-6 text-center space-y-3"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                >
                  <Crown size={36} className="mx-auto" style={{ color: 'var(--ok)' }} />
                  <h3 className="m-0 text-lg font-extrabold">
                    {localMode.p1Score > localMode.p2Score
                      ? `გამარჯვებული: ${localMode.p1Name}`
                      : localMode.p2Score > localMode.p1Score
                      ? `გამარჯვებული: ${localMode.p2Name}`
                      : 'ფრე!'}
                  </h3>
                  <div className="text-sm tabular-nums" style={{ color: 'var(--muted)' }}>
                    {localMode.p1Name}: {localMode.p1Score} · {localMode.p2Name}: {localMode.p2Score}
                  </div>
                  <button
                    type="button"
                    onClick={() => setLocalMode(null)}
                    className="ep-btn primary text-xs"
                  >
                    დასრულება
                  </button>
                </div>
              ) : (
                (() => {
                  const q = localMode.questions[localMode.qIdx];
                  return (
                    <div className="space-y-3">
                      <div className="text-xs font-bold" style={{ color: 'var(--subj-text)' }}>
                        სვლა: {localMode.turnPlayer === 1 ? localMode.p1Name : localMode.p2Name} · კითხვა{' '}
                        {localMode.qIdx + 1}/{localMode.questions.length}
                      </div>
                      <div
                        className="rounded-xl p-4 text-sm font-bold"
                        style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                      >
                        {q.question}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(q.options || []).map((opt, idx) => {
                          const picked = localMode.selected !== null;
                          const ok = opt === q.correct_answer;
                          const sel = opt === localMode.selected;
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={picked}
                              onClick={() => handleLocalHotseatAnswer(opt)}
                              className="ep-btn !py-3 !px-3.5 text-left text-xs sm:text-sm font-semibold justify-start"
                              style={{
                                background:
                                  picked && ok
                                    ? 'var(--ok-bg)'
                                    : picked && sel && !ok
                                    ? 'var(--bad-bg)'
                                    : 'var(--card-2)',
                                borderColor:
                                  picked && ok
                                    ? 'var(--ok)'
                                    : picked && sel && !ok
                                    ? 'var(--bad)'
                                    : 'var(--border)',
                              }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          ) : (
            /* Duel Lobby: Create Online, Join by Code, Open Rooms, and Local 2-Player */
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* Create Online Room */}
              <div
                className="xl:col-span-6 rounded-2xl p-4 space-y-3"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
              >
                <h2 className="m-0 text-sm font-extrabold flex items-center gap-2">
                  <Swords size={16} style={{ color: 'var(--subj-accent)' }} />
                  <span>ახალი ონლაინ 1v1 დუელი</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">საგანი</label>
                    <select
                      value={selectedSubjKey}
                      onChange={(e) => setSelectedSubjKey(e.target.value)}
                      className="ep-select w-full text-xs"
                    >
                      {duelSubjects.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.icon} {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">კითხვების რაოდენობა</label>
                    <select
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Number(e.target.value))}
                      className="ep-select w-full text-xs tabular-nums"
                    >
                      <option value={5}>5 კითხვა (სწრაფი)</option>
                      <option value={10}>10 კითხვა (სტანდარტული)</option>
                      <option value={15}>15 კითხვა (მარათონი)</option>
                    </select>
                  </div>
                </div>

                {duelError && (
                  <div
                    className="rounded-xl p-2.5 text-xs font-semibold"
                    style={{ background: 'var(--bad-bg)', color: 'var(--bad)' }}
                  >
                    {duelError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!duelSubjects.length}
                  onClick={handleCreateOnlineRoom}
                  className="ep-btn primary w-full !py-2.5 text-xs sm:text-sm font-extrabold"
                >
                  ოთახის შექმნა და კოდის მიღება
                </button>

                <div className="pt-3" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="text-xs font-extrabold mb-2 flex items-center gap-1.5">
                    <Users size={14} />
                    <span>ლოკალური 2-მოთამაშიანი დუელი (ერთ ეკრანზე)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <input
                      type="text"
                      value={p1NameInput}
                      onChange={(e) => setP1NameInput(e.target.value)}
                      placeholder="მოთამაშე 1"
                      className="ep-input !py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={p2NameInput}
                      onChange={(e) => setP2NameInput(e.target.value)}
                      placeholder="მოთამაშე 2"
                      className="ep-input !py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!duelSubjects.length}
                    onClick={startLocalHotseatDuel}
                    className="ep-btn w-full !py-2 text-xs font-bold"
                  >
                    ლოკალური მატჩის დაწყება
                  </button>
                </div>
              </div>

              {/* Join by Code + Open Rooms */}
              <div
                className="xl:col-span-6 rounded-2xl p-4 space-y-3"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="m-0 text-sm font-extrabold flex items-center gap-2">
                    <UserPlus size={16} style={{ color: 'var(--subj-accent)' }} />
                    <span>დუელში შესვლა კოდით</span>
                  </h2>
                  <button
                    type="button"
                    onClick={loadOpenRooms}
                    className="ep-btn !py-1 !px-2 text-xs flex items-center gap-1"
                  >
                    <RefreshCw size={12} className={loadingRooms ? 'animate-spin' : ''} />
                    <span>განახლება</span>
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="შეიყვანე 6-სიმბოლოიანი კოდი"
                    maxLength={8}
                    className="ep-input flex-1 text-xs uppercase tracking-widest font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => handleJoinOnlineRoom()}
                    className="ep-btn primary !px-4 text-xs font-bold whitespace-nowrap"
                  >
                    შესვლა
                  </button>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                    ღია ოთახები ({openRooms.length})
                  </div>
                  {openRooms.length === 0 ? (
                    <div
                      className="rounded-xl p-4 text-center text-xs"
                      style={{ background: 'var(--card-2)', color: 'var(--muted)' }}
                    >
                      ამჟამად ღია ოთახი არ არის. შექმენი ახალი ოთახი მარცხნივ და მოიწვიე მეგობარი.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                      {openRooms.map((r) => (
                        <div
                          key={r.id}
                          className="rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate">
                              {r.hostName} · {r.subjectName}
                            </div>
                            <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                              კოდი: {r.roomCode} · {r.questionCount} კითხვა
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleJoinOnlineRoom(r.roomCode)}
                            className="ep-btn primary !py-1 !px-3 text-xs whitespace-nowrap shrink-0"
                          >
                            შეერთება
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: WEEKLY & ALL-TIME LEADERBOARD */}
      {subTab === 'leaderboard' && (
        <div
          className="rounded-2xl p-4 space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'ყველა სტუდენტი' },
                  { id: 'bssa', label: 'ბსსა სტუდენტები' },
                  { id: 'abiturient', label: 'აბიტურიენტები' },
                  { id: 'personal', label: 'პირადი სივრცე' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLbTrack(f.id)}
                  className="ep-btn !py-1.5 !px-3 text-xs whitespace-nowrap"
                  style={{
                    background: lbTrack === f.id ? 'var(--subj-soft)' : 'var(--card-2)',
                    color: lbTrack === f.id ? 'var(--subj-text)' : 'var(--muted)',
                    borderColor: lbTrack === f.id ? 'var(--subj-accent)' : 'var(--border)',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={lbFriendsOnly}
                  onChange={(e) => setLbFriendsOnly(e.target.checked)}
                  className="accent-[var(--subj-accent)]"
                />
                <span>მხოლოდ მეგობრები</span>
              </label>
              <button
                type="button"
                onClick={loadLeaderboard}
                className="ep-btn !py-1.5 !px-2.5 text-xs flex items-center gap-1"
              >
                <RefreshCw size={13} className={lbLoading ? 'animate-spin' : ''} />
                <span>განახლება</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--muted)' }}>
                  <th className="py-2 pr-2 font-bold w-12">#</th>
                  <th className="py-2 px-2 font-bold">სტუდენტი</th>
                  <th className="py-2 px-2 font-bold">მიმართულება</th>
                  <th className="py-2 px-2 font-bold text-right">XP</th>
                  <th className="py-2 px-2 font-bold text-right">დუელი</th>
                  <th className="py-2 px-2 font-bold text-right">დღეს</th>
                  <th className="py-2 pl-2 font-bold text-right">სიზუსტე</th>
                </tr>
              </thead>
              <tbody>
                {displayedLb.map((row, idx) => {
                  const isMe = row.uid === clientUid;
                  return (
                    <tr
                      key={row.uid}
                      style={{
                        borderBottom: '1px solid var(--border)',
                        background: isMe ? 'var(--subj-soft)' : 'transparent',
                      }}
                    >
                      <td className="py-2.5 pr-2 font-extrabold tabular-nums">
                        {idx < 3 ? `#${idx + 1}` : idx + 1}
                      </td>
                      <td className="py-2.5 px-2 font-bold">
                        {row.name} {isMe ? '(შენ)' : ''}
                      </td>
                      <td className="py-2.5 px-2 text-xs" style={{ color: 'var(--muted)' }}>
                        {row.track === 'abiturient'
                          ? 'აბიტურიენტი'
                          : row.track === 'personal'
                          ? 'პირადი'
                          : 'ბსსა'}
                      </td>
                      <td
                        className="py-2.5 px-2 text-right font-extrabold tabular-nums"
                        style={{ color: 'var(--subj-text)' }}
                      >
                        {row.xpPoints}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{row.duelWins}</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{row.todayAnswered}</td>
                      <td className="py-2.5 pl-2 text-right tabular-nums">
                        {row.accuracyPct > 0 ? `${row.accuracyPct}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
