import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  CornerDownRight,
  Heart,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { CommentItem, UserControlRecord, UserProfile } from '../types';
import { apiFetch, readJsonSafe } from '../utils/api';
import { getInitials } from '../utils/platform';
import {
  deleteSbComment,
  fetchSbComments,
  postSbComment,
  toggleSbCommentLike,
} from '../utils/supabaseService';

interface CommentsSectionProps {
  sb: SupabaseClient | null;
  clientUid: string;
  profile: UserProfile;
  threadKey: string;
  title?: string;
  subtitle?: string;
  isAdmin?: boolean;
  myControlStatus?: UserControlRecord | null;
  compact?: boolean;
}

export const CommentsSection: React.FC<CommentsSectionProps> = ({
  sb,
  clientUid,
  profile,
  threadKey,
  title = 'კომენტარების სესია',
  subtitle,
  isAdmin = false,
  myControlStatus,
  compact = false,
}) => {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [body, setBody] = useState('');
  const [replyTarget, setReplyTarget] = useState<CommentItem | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const useServerFallbackRef = useRef(false);

  const isRestricted =
    myControlStatus?.status === 'muted' || myControlStatus?.status === 'suspended';

  const loadComments = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await fetchSbComments(sb, threadKey);
        if (sbRes.ok) {
          setComments(sbRes.data);
          return;
        }
        if (!sbRes.fallback) {
          setErrorMsg(sbRes.error || 'კომენტარების ჩატვირთვა ვერ მოხერხდა.');
          return;
        }
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch(
        `/api/comments?threadKey=${encodeURIComponent(threadKey)}`
      );
      const data = await readJsonSafe<{ comments?: CommentItem[]; error?: string }>(res);
      if (res.ok && Array.isArray(data?.comments)) {
        setComments(data.comments);
      } else if (data?.error) {
        setErrorMsg(data.error);
      }
    } catch {
      setErrorMsg('კომენტარების სერვერთან კავშირი ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }, [sb, threadKey]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = body.trim();
    if (!clean || posting || isRestricted) return;

    setPosting(true);
    setErrorMsg('');
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await postSbComment(sb, {
          threadKey,
          authorUid: clientUid,
          authorName: profile.name || 'სტუდენტი',
          authorAvatar: profile.avatarUrl || undefined,
          authorUniversity: profile.universityName || undefined,
          authorFaculty: profile.facultyName || undefined,
          body: clean,
          parentId: replyTarget?.id || null,
        });
        if (sbRes.ok) {
          setComments((prev) => [sbRes.data, ...prev]);
          setBody('');
          setReplyTarget(null);
          return;
        }
        if (!sbRes.fallback) {
          setErrorMsg(sbRes.error || 'კომენტარის გამოქვეყნება ვერ მოხერხდა.');
          return;
        }
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadKey,
          uid: clientUid,
          authorName: profile.name || 'სტუდენტი',
          authorAvatar: profile.avatarUrl || undefined,
          authorUniversity: profile.universityName || undefined,
          authorFaculty: profile.facultyName || undefined,
          body: clean,
          parentId: replyTarget?.id || null,
        }),
      });
      const data = await readJsonSafe<{ comment?: CommentItem; error?: string }>(res);
      if (!res.ok || !data?.comment) {
        setErrorMsg(data?.error || 'კომენტარის გამოქვეყნება ვერ მოხერხდა.');
        return;
      }
      setComments((prev) => [data.comment!, ...prev]);
      setBody('');
      setReplyTarget(null);
    } catch {
      setErrorMsg('კავშირის შეცდომა კომენტარის გაგზავნისას.');
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (comment: CommentItem) => {
    if (myControlStatus?.status === 'suspended') return;
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await toggleSbCommentLike(sb, comment, clientUid);
        if (sbRes.ok) {
          setComments((prev) =>
            prev.map((c) => (c.id === comment.id ? sbRes.data : c))
          );
          return;
        }
        if (!sbRes.fallback) return;
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch(`/api/comments/${encodeURIComponent(comment.id)}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: clientUid }),
      });
      const data = await readJsonSafe<{ comment?: CommentItem }>(res);
      if (res.ok && data?.comment) {
        setComments((prev) =>
          prev.map((c) => (c.id === comment.id ? data.comment! : c))
        );
      }
    } catch {
      // ignore like error
    }
  };

  const handleDelete = async (commentId: string) => {
    setConfirmDeleteId(null);
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await deleteSbComment(sb, commentId);
        if (sbRes.ok) {
          setComments((prev) => prev.filter((c) => c.id !== commentId));
          return;
        }
        if (!sbRes.fallback) return;
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch(
        `/api/comments/${encodeURIComponent(commentId)}?uid=${encodeURIComponent(clientUid)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
    } catch {
      // ignore delete error
    }
  };

  const commentById = useMemo(() => {
    const map = new Map<string, CommentItem>();
    comments.forEach((c) => map.set(c.id, c));
    return map;
  }, [comments]);

  const sortedComments = useMemo(
    () =>
      [...comments].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
    [comments]
  );

  return (
    <div
      className={`rounded-2xl ${compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-4'}`}
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
      }}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MessageSquare size={compact ? 15 : 17} style={{ color: 'var(--subj-accent)' }} />
            <h3 className={`m-0 font-extrabold ${compact ? 'text-sm' : 'text-base'}`}>
              {title}
            </h3>
            <span
              className="text-xs font-bold tabular-nums"
              style={{ color: 'var(--muted)' }}
            >
              ({comments.length})
            </span>
          </div>
          {subtitle && (
            <p className="m-0 mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
              {subtitle}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => loadComments()}
          disabled={loading}
          className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>განახლება</span>
        </button>
      </div>

      {isRestricted ? (
        <div
          className="rounded-xl p-3 flex items-start gap-2.5 text-xs"
          style={{
            background: 'var(--bad-bg)',
            border: '1px solid var(--bad)',
            color: 'var(--text)',
          }}
        >
          <ShieldAlert size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--bad)' }} />
          <div>
            <div className="font-bold">
              {myControlStatus?.status === 'suspended'
                ? 'ანგარიში დროებით შეჩერებულია'
                : 'კომენტარებისა და ჩატის დაწერა შეზღუდულია'}
            </div>
            {myControlStatus?.reason && (
              <div className="mt-0.5" style={{ color: 'var(--muted)' }}>
                მიზეზი: {myControlStatus.reason}
              </div>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handlePost} className="space-y-2">
          {replyTarget && (
            <div
              className="rounded-xl px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
              style={{
                background: 'var(--card-2)',
                border: '1px solid var(--subj-accent)',
              }}
            >
              <div className="min-w-0 truncate flex items-center gap-1.5">
                <CornerDownRight size={13} style={{ color: 'var(--subj-accent)' }} />
                <span className="font-bold" style={{ color: 'var(--subj-text)' }}>
                  პასუხი {replyTarget.authorName}-ს:
                </span>
                <span className="truncate" style={{ color: 'var(--muted)' }}>
                  {replyTarget.body}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="პასუხის გაუქმება"
                className="p-0.5 bg-transparent border-0 cursor-pointer shrink-0"
                style={{ color: 'var(--muted)' }}
              >
                <X size={13} />
              </button>
            </div>
          )}

          <div className="flex items-start gap-2">
            <textarea
              rows={compact ? 2 : 3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="დაწერე კომენტარი, კითხვა ან რჩევა..."
              maxLength={1500}
              className="ep-textarea flex-1 min-w-0 text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={posting || !body.trim()}
              className="ep-btn primary !px-3.5 min-h-[42px] inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <Send size={14} />
              <span className="hidden sm:inline text-xs font-bold">
                {posting ? 'იგზავნება...' : 'დამატება'}
              </span>
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--bad)' }}>
          <AlertTriangle size={13} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && comments.length === 0 ? (
        <div className="text-xs py-4 text-center" style={{ color: 'var(--muted)' }}>
          იტვირთება კომენტარები...
        </div>
      ) : sortedComments.length === 0 ? (
        <div
          className="rounded-xl p-4 text-center text-xs"
          style={{
            background: 'var(--card-2)',
            border: '1px dashed var(--border)',
            color: 'var(--muted)',
          }}
        >
          ჯერ კომენტარები არ არის — იყავი პირველი, ვინც დატოვებს კომენტარს.
        </div>
      ) : (
        <div className={`space-y-2.5 ${compact ? 'max-h-[340px] overflow-y-auto nice-scroll pr-1' : ''}`}>
          {sortedComments.map((c) => {
            const isMine = c.authorUid === clientUid;
            const likedByMe = Array.isArray(c.likedBy) && c.likedBy.includes(clientUid);
            const parentComment = c.parentId ? commentById.get(c.parentId) : undefined;
            const timeLabel = new Date(c.createdAt).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <article
                key={c.id}
                className="rounded-xl p-3 space-y-2"
                style={{
                  background: 'var(--card-2)',
                  border: '1px solid var(--border)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.authorAvatar ? (
                      <img
                        src={c.authorAvatar}
                        alt={c.authorName}
                        className="w-8 h-8 rounded-full object-cover shrink-0 border border-[var(--border)]"
                      />
                    ) : (
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                        style={{
                          background: 'var(--subj-soft)',
                          color: 'var(--subj-text)',
                          border: '1px solid var(--subj-accent)',
                        }}
                      >
                        {getInitials(c.authorName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold truncate">
                        {c.authorName}
                        {isMine && (
                          <span className="ml-1.5 text-[11px] font-semibold" style={{ color: 'var(--subj-text)' }}>
                            (შენ)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] truncate tabular-nums" style={{ color: 'var(--muted)' }}>
                        {timeLabel}
                        {c.authorUniversity ? ` · ${c.authorUniversity}` : ''}
                        {c.authorFaculty ? ` · ${c.authorFaculty}` : ''}
                      </div>
                    </div>
                  </div>

                  {(isMine || isAdmin) && (
                    <div className="shrink-0">
                      {confirmDeleteId === c.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(c.id)}
                            className="ep-btn danger-btn !py-1 !px-2 text-[11px]"
                          >
                            წაშლა
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="ep-btn !py-1 !px-2 text-[11px]"
                          >
                            არა
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(c.id)}
                          title="კომენტარის წაშლა"
                          className="ep-btn !p-1.5 min-w-[28px] min-h-[28px] flex items-center justify-center"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {parentComment && (
                  <div
                    className="rounded-lg px-2.5 py-1.5 text-[11px] truncate"
                    style={{
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                      color: 'var(--muted)',
                    }}
                  >
                    <span className="font-bold" style={{ color: 'var(--subj-text)' }}>
                      @{parentComment.authorName}:
                    </span>{' '}
                    {parentComment.body}
                  </div>
                )}

                <p className="m-0 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                  {c.body}
                </p>

                <div className="flex items-center gap-3 pt-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(c)}
                    className="inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer font-semibold tabular-nums"
                    style={{ color: likedByMe ? 'var(--subj-accent)' : 'var(--muted)' }}
                  >
                    <Heart size={13} fill={likedByMe ? 'currentColor' : 'none'} />
                    <span>{c.likesCount || 0}</span>
                  </button>

                  {!isRestricted && (
                    <button
                      type="button"
                      onClick={() => setReplyTarget(c)}
                      className="inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer font-semibold"
                      style={{ color: 'var(--muted)' }}
                    >
                      <CornerDownRight size={13} />
                      <span>პასუხი</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
