import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, MessageSquare, Send, Star, X } from 'lucide-react';
import { apiFetch } from '../utils/api';
import type { AppLanguage } from '../utils/i18n';
import { t } from '../utils/i18n';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientUid?: string;
  userName?: string;
  lang?: AppLanguage;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  onClose,
  clientUid = '',
  userName = 'სტუდენტი',
  lang = 'ka',
}) => {
  const [rating, setRating] = useState<number>(5);
  const [category, setCategory] = useState<'bug' | 'feature' | 'content' | 'other'>('feature');
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSending(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: clientUid,
          name: userName,
          rating,
          category,
          comment: comment.trim(),
          timestamp: new Date().toISOString(),
        }),
      });

      if (!res.ok) {
        throw new Error('სერვერთან კავშირი ვერ დამყარდა');
      }

      setSubmitted(true);
      setTimeout(() => {
        setSubmitted(false);
        setComment('');
        onClose();
      }, 1800);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'გაგზავნა ვერ მოხერხდა');
    } finally {
      setSending(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="feedback-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[970] flex items-center justify-center p-3 sm:p-5"
          style={{
            background: 'rgba(5, 8, 18, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
        >
          <motion.div
            key="feedback-dialog"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="dl-modal-panel w-full max-w-[500px] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="dl-modal-header px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                >
                  <MessageSquare size={16} />
                </span>
                <h3 className="m-0 text-sm font-extrabold truncate">
                  {t('feedback_modal_title', lang)}
                </h3>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t('close', lang)}
                className="ep-btn !p-1.5"
              >
                <X size={15} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
              {submitted ? (
                <div className="py-8 text-center space-y-2">
                  <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center bg-emerald-500/20 text-emerald-500">
                    <CheckCircle2 size={24} />
                  </div>
                  <div className="text-sm font-extrabold text-[var(--ok)]">
                    {t('feedback_sent', lang)}
                  </div>
                </div>
              ) : (
                <>
                  {/* Rating Stars */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold" style={{ color: 'var(--muted)' }}>
                      შეაფასე გამოცდილება:
                    </label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((starVal) => (
                        <button
                          key={starVal}
                          type="button"
                          onClick={() => setRating(starVal)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors bg-transparent border-0 hover:bg-[var(--card-2)]"
                        >
                          <Star
                            size={20}
                            className={starVal <= rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-500'}
                          />
                        </button>
                      ))}
                      <span className="text-xs font-bold tabular-nums ml-2" style={{ color: 'var(--muted)' }}>
                        {rating} / 5
                      </span>
                    </div>
                  </div>

                  {/* Category */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold" style={{ color: 'var(--muted)' }}>
                      კატეგორია:
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'feature', label: t('feedback_category_feature', lang) },
                          { id: 'bug', label: t('feedback_category_bug', lang) },
                          { id: 'content', label: t('feedback_category_content', lang) },
                          { id: 'other', label: t('feedback_category_other', lang) },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategory(cat.id)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-left transition-colors cursor-pointer"
                          style={{
                            background: category === cat.id ? 'var(--subj-soft)' : 'var(--card-2)',
                            color: category === cat.id ? 'var(--subj-text)' : 'var(--muted)',
                            border: `1px solid ${category === cat.id ? 'var(--subj-accent)' : 'var(--border)'}`,
                          }}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Comment */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold" style={{ color: 'var(--muted)' }}>
                      კომენტარი / დეტალები:
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={t('feedback_comment_placeholder', lang)}
                      className="ep-textarea w-full text-xs leading-relaxed"
                    />
                  </div>

                  {errorMsg && (
                    <div className="text-xs font-semibold text-rose-500 flex items-center gap-1.5">
                      <AlertTriangle size={13} className="shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="ep-btn text-xs"
                    >
                      {t('close', lang)}
                    </button>
                    <button
                      type="submit"
                      disabled={sending || !comment.trim()}
                      className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send size={13} />
                      <span>{sending ? 'იგზავნება...' : t('feedback_submit', lang)}</span>
                    </button>
                  </div>
                </>
              )}
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
