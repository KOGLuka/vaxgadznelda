import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Check, Download, FileText, Sparkles, Upload, X } from 'lucide-react';
import type { LibraryItem, QuestionItem, SubjectMeta, TrackMode } from '../types';
import { apiUrl } from '../utils/api';
import { geminiGenerateQuiz } from '../utils/geminiClient';

interface GeneratedDraft extends Omit<QuestionItem, 'num'> {
  selected: boolean;
}

interface AiQuizGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  sb?: SupabaseClient | null;
  track: TrackMode;
  semesters: string[];
  allSubjects: SubjectMeta[];
  defaultSubjKey?: string;
  libraryPdfs: LibraryItem[];
  preselectedLibraryItem?: LibraryItem | null;
  preloadedFile?: File | null;
  onImportQuestions: (
    subjKey: string,
    semester: string,
    questions: Omit<QuestionItem, 'num'>[]
  ) => void;
}

const ACCEPTED_FILE_HINT =
  '.pdf,.docx,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,image/*';

export const AiQuizGeneratorModal: React.FC<AiQuizGeneratorModalProps> = ({
  isOpen,
  onClose,
  sb,
  track,
  semesters,
  allSubjects,
  defaultSubjKey,
  libraryPdfs,
  preselectedLibraryItem,
  preloadedFile,
  onImportQuestions,
}) => {
  const [sourceTab, setSourceTab] = useState<'file' | 'text'>('file');
  const [selectedLibraryPdfId, setSelectedLibraryPdfId] = useState<string>('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [sourceText, setSourceText] = useState('');
  const [targetSubj, setTargetSubj] = useState(defaultSubjKey || allSubjects[0]?.key || '');
  const [targetSem, setTargetSem] = useState(semesters[0] || '');
  const [quizFormat, setQuizFormat] = useState<'mc' | 'ticket'>('mc');
  const [count, setCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [drafts, setDrafts] = useState<GeneratedDraft[]>([]);
  const [importedNotice, setImportedNotice] = useState('');
  const [directJsonQuestions, setDirectJsonQuestions] = useState<Omit<QuestionItem, 'num'>[] | null>(
    null
  );

  const targetMeta = allSubjects.find((s) => s.key === targetSubj);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setImportedNotice('');
    setDirectJsonQuestions(null);
    if (preloadedFile) {
      setSourceTab('file');
      setUploadedFile(preloadedFile);
      setSelectedLibraryPdfId('');
    } else if (preselectedLibraryItem?.pdfId) {
      setSourceTab('file');
      setSelectedLibraryPdfId(preselectedLibraryItem.pdfId);
      setUploadedFile(null);
    }
    const nextSubjKey =
      defaultSubjKey && allSubjects.some((s) => s.key === defaultSubjKey)
        ? defaultSubjKey
        : allSubjects[0]?.key || '';
    setTargetSubj(nextSubjKey);
    const meta = allSubjects.find((s) => s.key === nextSubjKey);
    setQuizFormat(meta?.type === 'ticket' ? 'ticket' : 'mc');
    if (semesters[0]) setTargetSem(semesters[0]);
  }, [isOpen, preselectedLibraryItem, preloadedFile, defaultSubjKey, allSubjects, semesters]);

  // Detect if uploaded JSON contains importable questions directly
  useEffect(() => {
    if (!uploadedFile || !/\.json$/i.test(uploadedFile.name)) {
      setDirectJsonQuestions(null);
      return;
    }
    uploadedFile
      .text()
      .then((txt) => {
        try {
          const parsed = JSON.parse(txt);
          const arr = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed?.questions)
            ? parsed.questions
            : null;
          if (arr && arr.length > 0 && arr[0]?.question) {
            setDirectJsonQuestions(arr);
          } else {
            setDirectJsonQuestions(null);
          }
        } catch {
          setDirectJsonQuestions(null);
        }
      })
      .catch(() => setDirectJsonQuestions(null));
  }, [uploadedFile]);

  const handleSubjectChange = (nextKey: string) => {
    setTargetSubj(nextKey);
    const meta = allSubjects.find((s) => s.key === nextKey);
    if (meta) {
      setQuizFormat(meta.type === 'ticket' ? 'ticket' : 'mc');
    }
  };

  const readFileBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა.'));
      reader.readAsDataURL(file);
    });

  const acceptDroppedFile = (file: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setImportedNotice('');
    setSourceTab('file');
    setUploadedFile(file);
    setSelectedLibraryPdfId('');
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0] || null;
    acceptDroppedFile(f);
  };

  const handleGenerate = async () => {
    if (generating) return;
    setErrorMsg('');
    setImportedNotice('');
    setDrafts([]);

    let fileBase64 = '';
    let fileMimeType = '';
    let fileName = '';

    if (sourceTab === 'file') {
      if (uploadedFile) {
        if (uploadedFile.size > 14 * 1024 * 1024) {
          setErrorMsg('ფაილი 14MB-ზე ნაკლები უნდა იყოს AI დამუშავებისთვის.');
          return;
        }
        fileBase64 = await readFileBase64(uploadedFile);
        fileMimeType = uploadedFile.type || '';
        fileName = uploadedFile.name;
      } else if (!selectedLibraryPdfId) {
        setErrorMsg('ჩააგდე ფაილი ან აირჩიე PDF ბიბლიოთეკიდან.');
        return;
      }
    } else if (sourceText.trim().length < 20) {
      setErrorMsg('ჩასვი მინიმუმ 20 სიმბოლო სასწავლო ტექსტი ან კონსპექტი.');
      return;
    }

    setGenerating(true);
    try {
      let pdfBase64: string | undefined;
      let fallbackPdfUrl: string | undefined;
      if (sourceTab === 'file' && !uploadedFile && selectedLibraryPdfId) {
        const libItem = libraryPdfs.find((it) => it.pdfId === selectedLibraryPdfId);
        if (libItem?.pdfUrl) {
          const resolvedUrl = apiUrl(libItem.pdfUrl);
          if (/^https:/i.test(resolvedUrl)) {
            fallbackPdfUrl = resolvedUrl;
          }
          if (/^https?:/i.test(resolvedUrl) || resolvedUrl.startsWith('/')) {
            try {
              const pdfRes = await fetch(resolvedUrl);
              if (pdfRes.ok) {
                const blob = await pdfRes.blob();
                pdfBase64 = await readFileBase64(new File([blob], 'library.pdf', { type: 'application/pdf' }));
              }
            } catch {
              // fallback to server-side pdfUrl or pdfId
            }
          }
        }
      }

      const list = await geminiGenerateQuiz(
        {
          sourceText: sourceTab === 'text' ? sourceText.trim() : '',
          pdfBase64,
          pdfUrl: !pdfBase64 ? fallbackPdfUrl : undefined,
          fileBase64: fileBase64 || undefined,
          fileMimeType: fileMimeType || undefined,
          fileName: fileName || undefined,
          pdfId: sourceTab === 'file' && !uploadedFile && !pdfBase64 ? selectedLibraryPdfId : undefined,
          subjectName: targetMeta?.name || 'ზოგადი',
          format: quizFormat,
          count,
          track,
        },
        sb
      );

      if (!list.length) {
        setErrorMsg('მოცემული მასალიდან კითხვები ვერ შეიქმნა. სცადე სხვა ფაილი ან ტექსტი.');
        return;
      }
      setDrafts(list.map((q: Omit<QuestionItem, 'num'>) => ({ ...q, selected: true })));
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'სერვერთან დაკავშირების შეცდომა.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleImport = () => {
    const chosen = drafts
      .filter((d) => d.selected)
      .map(({ selected: _s, ...rest }) => rest);
    if (!chosen.length || !targetSubj) return;
    onImportQuestions(targetSubj, targetSem || semesters[0] || '', chosen);
    setImportedNotice(`${chosen.length} კითხვა/ბილეთი დაემატა საგანში „${targetMeta?.name || ''}“!`);
    setDrafts([]);
  };

  const handleDirectJsonImport = () => {
    if (!directJsonQuestions?.length || !targetSubj) return;
    onImportQuestions(targetSubj, targetSem || semesters[0] || '', directJsonQuestions);
    setImportedNotice(
      `${directJsonQuestions.length} კითხვა/ბილეთი პირდაპირ დაიმპორტდა საგანში „${targetMeta?.name || ''}“!`
    );
    setDirectJsonQuestions(null);
  };

  const handleExportDraftsJson = () => {
    const chosen = drafts
      .filter((d) => d.selected)
      .map(({ selected: _s, ...rest }, idx) => ({ num: idx + 1, ...rest }));
    if (!chosen.length) return;
    const payload = {
      subjectKey: targetSubj,
      subjectName: targetMeta?.name || 'ზოგადი',
      format: quizFormat,
      semester: targetSem || semesters[0] || '',
      exportedAt: new Date().toISOString(),
      questions: chosen,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ai-${quizFormat}-${targetSubj || 'questions'}.json`;
    a.click();
  };

  const selectedCount = drafts.filter((d) => d.selected).length;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="ai-gen-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[985] flex items-center justify-center p-3 sm:p-5"
          style={{
            background: 'rgba(5, 8, 18, 0.72)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <motion.div
            key="ai-gen-dialog"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="dl-modal-panel w-full max-w-[820px] max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="dl-modal-header flex items-center justify-between gap-2 px-4 py-3.5 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles size={18} style={{ color: 'var(--subj-accent)' }} />
                <div className="min-w-0">
                  <h2 className="m-0 text-sm sm:text-base font-extrabold truncate">
                    ფაილიდან სავარაუდო კითხვების და ბილეთების გენერაცია
                  </h2>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    ჩააგდე PDF, DOCX, TXT, სურათი ან JSON და Gemini AI შექმნის სავარაუდო კითხვებს/ბილეთებს
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="დახურვა"
                className="ep-btn !p-2 min-w-[38px] min-h-[38px] flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto nice-scroll p-4 space-y-4">
              {/* Target Subject / Semester / Format / Count */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                    მიზნობრივი საგანი
                  </label>
                  <select
                    value={targetSubj}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    className="ep-select w-full text-xs"
                  >
                    {allSubjects.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.icon} {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                    სემესტრი / ჯგუფი
                  </label>
                  <select
                    value={targetSem}
                    onChange={(e) => setTargetSem(e.target.value)}
                    className="ep-select w-full text-xs"
                  >
                    {semesters.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                    გენერაციის ფორმატი
                  </label>
                  <select
                    value={quizFormat}
                    onChange={(e) => setQuizFormat(e.target.value as 'mc' | 'ticket')}
                    className="ep-select w-full text-xs"
                  >
                    <option value="mc">სავარაუდო კითხვები (4 ვარიანტი)</option>
                    <option value="ticket">სავარაუდო ბილეთები (კითხვა + პასუხი)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                    რაოდენობა (1–60)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={count}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!Number.isNaN(val)) {
                          setCount(Math.min(60, Math.max(1, val)));
                        }
                      }}
                      className="ep-input w-20 text-xs tabular-nums"
                      aria-label="კითხვების ან ბილეთების რაოდენობა"
                    />
                    <div className="flex gap-1 flex-wrap">
                      {[5, 10, 20, 30].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setCount(n)}
                          className={`ep-btn !py-1 !px-2 text-[11px] min-h-[30px] tabular-nums ${
                            count === n ? 'active' : ''
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Source Mode Switch */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSourceTab('file')}
                  className={`ep-btn !py-1.5 !px-3 text-xs min-h-[38px] inline-flex items-center gap-1.5 ${
                    sourceTab === 'file' ? 'active' : ''
                  }`}
                >
                  <FileText size={14} />
                  <span>ფაილის ჩაგდება / ატვირთვა</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSourceTab('text')}
                  className={`ep-btn !py-1.5 !px-3 text-xs min-h-[38px] ${
                    sourceTab === 'text' ? 'active' : ''
                  }`}
                >
                  კონსპექტი / ტექსტი
                </button>
              </div>

              {sourceTab === 'file' ? (
                <div className="space-y-3">
                  {/* Drag-and-drop dropzone */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className="rounded-xl p-5 text-center transition-colors"
                    style={{
                      background: isDragging ? 'var(--subj-soft)' : 'var(--card-2)',
                      border: `2px dashed ${isDragging || uploadedFile ? 'var(--subj-accent)' : 'var(--border)'}`,
                    }}
                  >
                    <Upload
                      size={24}
                      className="mx-auto mb-2"
                      style={{ color: isDragging || uploadedFile ? 'var(--subj-accent)' : 'var(--muted)' }}
                    />
                    {uploadedFile ? (
                      <div className="space-y-2">
                        <div className="text-xs sm:text-sm font-bold break-all">
                          {uploadedFile.name}
                        </div>
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                          {(uploadedFile.size / 1024).toFixed(1)} KB
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <label className="ep-btn !py-1.5 !px-3 text-xs cursor-pointer">
                            სხვა ფაილის არჩევა
                            <input
                              type="file"
                              accept={ACCEPTED_FILE_HINT}
                              className="hidden"
                              onChange={(e) => {
                                acceptDroppedFile(e.target.files?.[0] || null);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setUploadedFile(null)}
                            className="ep-btn !py-1.5 !px-3 text-xs"
                          >
                            გასუფთავება
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="text-xs sm:text-sm font-bold">
                          ჩააგდე სასწავლო ფაილი აქ (Drag & Drop)
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          მხარდაჭერილი ფორმატები: PDF, DOCX, TXT, MD, CSV, JSON, PNG/JPG (მაქს 14MB)
                        </div>
                        <div className="pt-1">
                          <label
                            className="ep-btn inline-flex items-center gap-2 text-xs cursor-pointer"
                            style={{ background: 'var(--card)' }}
                          >
                            <Upload size={14} />
                            <span>ფაილის არჩევა კომპიუტერიდან</span>
                            <input
                              type="file"
                              accept={ACCEPTED_FILE_HINT}
                              className="hidden"
                              onChange={(e) => {
                                acceptDroppedFile(e.target.files?.[0] || null);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  {directJsonQuestions && (
                    <div
                      className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"
                      style={{
                        background: 'var(--card-2)',
                        border: '1px solid var(--ok)',
                      }}
                    >
                      <div className="text-xs">
                        <strong>JSON კითხვები ამოცნობილია:</strong>{' '}
                        <span className="tabular-nums">{directJsonQuestions.length}</span> ჩანაწერი. შეგიძლია
                        პირდაპირ დააიმპორტო ან გამოიყენო AI-სთვის ახალი ვარიანტების შესაქმნელად.
                      </div>
                      <button
                        type="button"
                        onClick={handleDirectJsonImport}
                        className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs min-h-[34px]"
                      >
                        პირდაპირი იმპორტი ({directJsonQuestions.length})
                      </button>
                    </div>
                  )}

                  {libraryPdfs.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                        ან აირჩიე ბიბლიოთეკაში არსებული PDF-დან
                      </label>
                      <select
                        value={uploadedFile ? '' : selectedLibraryPdfId}
                        onChange={(e) => {
                          setUploadedFile(null);
                          setSelectedLibraryPdfId(e.target.value);
                        }}
                        className="ep-select w-full text-xs"
                      >
                        <option value="">-- აირჩიე ბიბლიოთეკის წიგნი --</option>
                        {libraryPdfs.map((it) => (
                          <option key={it.id} value={it.pdfId}>
                            {it.title} ({it.category})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <textarea
                  rows={5}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="ჩასვი ლექციის კონსპექტი, განმარტებები ან წიგნის ამონარიდი..."
                  className="ep-textarea w-full text-xs sm:text-sm"
                />
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-semibold" style={{ color: errorMsg ? 'var(--bad)' : 'var(--ok)' }}>
                  {errorMsg || importedNotice}
                </div>
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerate}
                  className="ep-btn primary ep-oct-btn !px-4 min-h-[40px] inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Sparkles size={15} />
                  <span>
                    {generating
                      ? 'Gemini AI აგენერირებს...'
                      : quizFormat === 'ticket'
                      ? 'სავარაუდო ბილეთების შექმნა'
                      : 'სავარაუდო კითხვების შექმნა'}
                  </span>
                </button>
              </div>

              {/* Generated Draft Questions Preview */}
              {drafts.length > 0 && (
                <div className="space-y-2.5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold">
                      შექმნილი {quizFormat === 'ticket' ? 'ბილეთები' : 'კითხვები'} (
                      <span className="tabular-nums">
                        {selectedCount}/{drafts.length}
                      </span>
                      )
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={selectedCount === 0}
                        onClick={handleExportDraftsJson}
                        className="ep-btn !py-1.5 !px-3 text-xs min-h-[36px] inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Download size={14} />
                        <span>ექსპორტი (JSON)</span>
                      </button>
                      <button
                        type="button"
                        disabled={selectedCount === 0}
                        onClick={handleImport}
                        className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs min-h-[36px] inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Check size={14} />
                        <span>საგანში დამატება ({selectedCount})</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {drafts.map((d, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl p-3 space-y-1.5"
                        style={{
                          background: 'var(--card-2)',
                          border: `1px solid ${d.selected ? 'var(--subj-accent)' : 'var(--border)'}`,
                        }}
                      >
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={d.selected}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, selected: e.target.checked } : x
                                )
                              )
                            }
                            className="mt-1 accent-[var(--subj-accent)]"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-xs sm:text-sm font-bold leading-snug">
                              {d.question}
                            </div>
                            {d.options && d.options.length > 0 ? (
                              <div className="text-[11px] space-y-0.5" style={{ color: 'var(--muted)' }}>
                                {d.options.map((o, oi) => (
                                  <div
                                    key={oi}
                                    className="flex items-center gap-1.5"
                                    style={{
                                      color: o === d.correct_answer ? 'var(--ok)' : 'var(--muted)',
                                      fontWeight: o === d.correct_answer ? 700 : 400,
                                    }}
                                  >
                                    {o === d.correct_answer ? (
                                      <Check size={12} className="shrink-0" />
                                    ) : (
                                      <span className="w-3 text-center shrink-0">•</span>
                                    )}
                                    <span>{o}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-[11px]" style={{ color: 'var(--ok)' }}>
                                პასუხი: {d.answer}
                              </div>
                            )}
                          </div>
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
