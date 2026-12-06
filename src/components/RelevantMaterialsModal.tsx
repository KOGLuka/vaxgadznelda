import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, ExternalLink, FileText, X } from 'lucide-react';
import { MathText } from './MathText';
import type { MatchedMaterialItem } from '../utils/materialMatcher';
import type { AppLanguage } from '../utils/i18n';
import { t } from '../utils/i18n';

interface RelevantMaterialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  materials: MatchedMaterialItem[];
  subjectName?: string;
  topic?: string;
  lang?: AppLanguage;
}

export const RelevantMaterialsModal: React.FC<RelevantMaterialsModalProps> = ({
  isOpen,
  onClose,
  materials,
  subjectName = '',
  topic = '',
  lang = 'ka',
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="relevant-materials-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[960] flex items-center justify-center p-4"
          style={{
            background: 'rgba(5, 8, 18, 0.65)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
          }}
        >
          <motion.div
            key="relevant-materials-dialog"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="dl-modal-panel w-full max-w-[620px] max-h-[85vh] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="dl-modal-header px-4 py-3 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                >
                  <BookOpen size={16} />
                </span>
                <div className="min-w-0">
                  <h3 className="m-0 text-sm font-extrabold truncate font-serif-official">
                    {t('relevant_materials', lang)} · {subjectName || 'საგანი'}
                  </h3>
                  {topic && (
                    <div className="text-[11px] font-semibold truncate" style={{ color: 'var(--muted)' }}>
                      თემა: {topic}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t('close', lang)}
                className="ep-btn !p-1.5 shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            {/* List of matched notes and PDFs */}
            <div className="flex-1 overflow-y-auto nice-scroll p-4 space-y-3">
              {materials.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <div className="flex justify-center" style={{ color: 'var(--subj-accent)' }}>
                    <BookOpen size={28} strokeWidth={1.8} />
                  </div>
                  <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    {t('no_relevant_materials', lang)}
                  </div>
                </div>
              ) : (
                materials.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl p-3.5 space-y-2 transition-colors"
                    style={{
                      background: 'var(--card-2)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {item.source === 'pdf' ? (
                          <FileText size={15} style={{ color: 'var(--warn)' }} />
                        ) : (
                          <BookOpen size={15} style={{ color: 'var(--subj-accent)' }} />
                        )}
                        <h4 className="m-0 text-xs sm:text-sm font-bold truncate">
                          <MathText text={item.title} />
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.driveWebViewLink && (
                          <a
                            href={item.driveWebViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ep-btn !py-1 !px-2 text-[11px] inline-flex items-center gap-1 no-underline"
                            style={{ color: 'var(--subj-text)' }}
                          >
                            <ExternalLink size={11} />
                            <span>Google Drive</span>
                          </a>
                        )}
                        {item.pdfUrl && (
                          <a
                            href={item.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ep-btn primary !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1 no-underline"
                          >
                            <FileText size={11} />
                            <span>PDF ნახვა</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="text-xs leading-relaxed text-[var(--muted)]">
                      <MathText text={item.bodySnippet} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
