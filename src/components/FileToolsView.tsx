import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  ArrowRightLeft,
  Camera,
  Check,
  Download,
  ExternalLink,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Monitor,
  Pencil,
  Plus,
  Presentation,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  convertFiles,
  detectFileCategory,
  formatBytes,
  getCompatibleTargets,
  getExtension,
  type ConvertedOutputFile,
  type ConvertTargetFormat,
  type FileCategory,
  type TargetOption,
} from '../utils/fileConverter';
import {
  buildGoogleWorkspaceEmbedUrl,
  createGoogleWorkspaceFile,
  deleteDriveFile,
  exportDriveWorkspaceFile,
  extractGoogleWorkspaceId,
  getDriveAccessToken,
  listAppWorkspaceFiles,
  type DriveAuthState,
  type DriveWorkspaceFile,
  type DriveWorkspaceKind,
} from '../utils/googleDrive';
import type { CapturedScreenshot } from '../utils/screenshot';
import { ConfirmModal } from './ConfirmModal';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PhotoEditorPanel } from './PhotoEditorPanel';
import { VideoEditorPanel } from './VideoEditorPanel';
import { PdfStudioPanel } from './PdfStudioPanel';

export type ToolsSubTab = 'converter' | 'ilovepdf' | 'photo' | 'video' | 'workspace';

interface FileToolsViewProps {
  activeSubTab: ToolsSubTab;
  onChangeSubTab: (tab: ToolsSubTab) => void;
  driveAuth?: DriveAuthState;
  onConnectDrive?: () => Promise<DriveAuthState>;
  externalImageForEditor?: { file: File; nonce: number } | null;
  externalVideoForEditor?: { file: File; nonce: number } | null;
  externalFileForConverter?: { file: File; nonce: number } | null;
  onSendImageToEditor: (file: File) => void;
  onSendVideoToEditor: (file: File) => void;
  onSendFileToConverter: (file: File) => void;
  onTriggerScreenshot: (mode: 'app' | 'screen') => Promise<void>;
  screenshotBusy: boolean;
  lastScreenshot: CapturedScreenshot | null;
}

const CATEGORY_META: Record<FileCategory, { label: string; icon: React.ReactNode }> = {
  image: { label: 'სურათი', icon: <FileImage size={16} /> },
  pdf: { label: 'PDF', icon: <FileText size={16} /> },
  word: { label: 'Word (DOCX)', icon: <FileText size={16} /> },
  spreadsheet: { label: 'ცხრილი', icon: <FileSpreadsheet size={16} /> },
  data: { label: 'მონაცემი', icon: <FileCode2 size={16} /> },
  text: { label: 'ტექსტი / კოდი', icon: <FileText size={16} /> },
  audio: { label: 'აუდიო', icon: <FileAudio size={16} /> },
  video: { label: 'ვიდეო', icon: <FileVideo size={16} /> },
  archive: { label: 'არქივი', icon: <Archive size={16} /> },
  other: { label: 'ფაილი', icon: <Layers size={16} /> },
};

const QUICK_COMBOS = [
  'PDF ↔ JPG / PNG / WEBP',
  'PDF ↔ DOCX / TXT / MD',
  'PDF გაერთიანება / დაყოფა',
  'DOCX → PDF / HTML / PNG',
  'XLSX ↔ CSV ↔ JSON ↔ PDF',
  'SVG / BMP / ICO ↔ PNG / PDF',
  'ვიდეო → MP4 / WebM / WAV / კადრი',
  'ფაილები ↔ ZIP არქივი',
];

function triggerDownloadUrl(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export const FileToolsView: React.FC<FileToolsViewProps> = ({
  activeSubTab,
  onChangeSubTab,
  driveAuth,
  onConnectDrive,
  externalImageForEditor,
  externalVideoForEditor,
  externalFileForConverter,
  onSendImageToEditor,
  onSendVideoToEditor,
  onSendFileToConverter,
  onTriggerScreenshot,
  screenshotBusy,
  lastScreenshot,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastConverterNonceRef = useRef<number>(0);

  const [inputFiles, setInputFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<ConvertTargetFormat | null>(null);
  const [quality, setQuality] = useState(0.92);
  const [pdfScale, setPdfScale] = useState<number>(2);
  const [pdfPageRange, setPdfPageRange] = useState('1-3');
  const [converting, setConverting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [outputs, setOutputs] = useState<ConvertedOutputFile[]>([]);
  const [zippingAll, setZippingAll] = useState(false);

  // Google Workspace (Docs / Sheets / Slides) state
  const [wsKind, setWsKind] = useState<DriveWorkspaceKind>('document');
  const [wsTitle, setWsTitle] = useState('');
  const [wsDocContent, setWsDocContent] = useState('');
  const [wsSheetRows, setWsSheetRows] = useState<string[][]>([
    ['საგანი', 'ქულა', 'შენიშვნა'],
    ['ქართული ენა', '65', 'ტექსტის რედაქტირება'],
    ['ინგლისური ენა', '72', 'Listening + Reading'],
  ]);
  const [wsUrlInput, setWsUrlInput] = useState('');
  const [wsFiles, setWsFiles] = useState<DriveWorkspaceFile[]>([]);
  const [wsActiveFile, setWsActiveFile] = useState<DriveWorkspaceFile | null>(null);
  const [wsLoading, setWsLoading] = useState(false);
  const [wsCreating, setWsCreating] = useState(false);
  const [wsNotice, setWsNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [wsConfirmDelete, setWsConfirmDelete] = useState<DriveWorkspaceFile | null>(null);
  const [wsDeleteBusy, setWsDeleteBusy] = useState(false);
  const [wsConnectBusy, setWsConnectBusy] = useState(false);

  const revokeOutputs = useCallback((list: ConvertedOutputFile[]) => {
    list.forEach((o) => {
      try {
        URL.revokeObjectURL(o.url);
      } catch {
        // ignore
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      revokeOutputs(outputs);
    };
  }, [outputs, revokeOutputs]);

  // Accept incoming file from Screenshot toast or Photo Editor
  useEffect(() => {
    if (!externalFileForConverter) return;
    if (externalFileForConverter.nonce === lastConverterNonceRef.current) return;
    lastConverterNonceRef.current = externalFileForConverter.nonce;
    setInputFiles((prev) => [...prev, externalFileForConverter.file]);
    setErrorMsg('');
  }, [externalFileForConverter]);

  const compatibleTargets = useMemo(() => getCompatibleTargets(inputFiles), [inputFiles]);

  // Group compatible targets for neat selection
  const groupedTargets = useMemo(() => {
    const map = new Map<TargetOption['group'], TargetOption[]>();
    compatibleTargets.forEach((opt) => {
      const list = map.get(opt.group) || [];
      list.push(opt);
      map.set(opt.group, list);
    });
    return Array.from(map.entries());
  }, [compatibleTargets]);

  // Keep selectedTarget valid whenever inputFiles changes
  useEffect(() => {
    if (!compatibleTargets.length) {
      setSelectedTarget(null);
      return;
    }
    if (!selectedTarget || !compatibleTargets.some((t) => t.id === selectedTarget)) {
      const firstExt = inputFiles[0] ? getExtension(inputFiles[0].name) : '';
      const nonSame = compatibleTargets.find((t) => t.ext && t.ext !== firstExt);
      setSelectedTarget((nonSame || compatibleTargets[0]).id);
    }
  }, [compatibleTargets, selectedTarget, inputFiles]);

  const addIncomingFiles = useCallback((fileList: FileList | File[]) => {
    const arr = Array.from(fileList).filter((f) => f && f.size >= 0);
    if (!arr.length) return;
    setInputFiles((prev) => [...prev, ...arr]);
    setErrorMsg('');
  }, []);

  const handleRemoveInput = (idx: number) => {
    setInputFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleClearInputs = () => {
    setInputFiles([]);
    revokeOutputs(outputs);
    setOutputs([]);
    setErrorMsg('');
    setProgressPct(0);
    setProgressMsg('');
  };

  const hasPdfInput = useMemo(
    () => inputFiles.some((f) => detectFileCategory(f) === 'pdf'),
    [inputFiles]
  );

  const handleConvert = async () => {
    if (!inputFiles.length || !selectedTarget || converting) return;
    setConverting(true);
    setErrorMsg('');
    setProgressPct(5);
    setProgressMsg('მზადდება კონვერტაცია...');
    revokeOutputs(outputs);
    setOutputs([]);

    try {
      const res = await convertFiles(inputFiles, selectedTarget, {
        quality,
        pdfScale,
        pdfPageRange,
        onProgress: (pct, msg) => {
          setProgressPct(pct);
          setProgressMsg(msg);
        },
      });
      setOutputs(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ფაილის კონვერტაცია ვერ მოხერხდა.');
    } finally {
      setConverting(false);
    }
  };

  const handleDownloadAllAsZip = async () => {
    if (!outputs.length || zippingAll) return;
    setZippingAll(true);
    try {
      const zip = new JSZip();
      outputs.forEach((out) => zip.file(out.name, out.blob));
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      triggerDownloadUrl(url, `converted_files_${Date.now()}.zip`);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setZippingAll(false);
    }
  };

  const openOutputInPhotoEditor = (out: ConvertedOutputFile) => {
    const f = new File([out.blob], out.name, { type: out.mime || 'image/png' });
    onSendImageToEditor(f);
  };

  const openOutputInVideoEditor = (out: ConvertedOutputFile) => {
    const f = new File([out.blob], out.name, { type: out.mime || 'video/webm' });
    onSendVideoToEditor(f);
  };

  const openInputInPhotoEditor = (f: File) => {
    onSendImageToEditor(f);
  };

  const openInputInVideoEditor = (f: File) => {
    onSendVideoToEditor(f);
  };

  const loadWorkspaceFiles = useCallback(async () => {
    const token = getDriveAccessToken();
    if (!token) return;
    setWsLoading(true);
    setWsNotice(null);
    try {
      const list = await listAppWorkspaceFiles(token);
      setWsFiles(list);
    } catch (err) {
      setWsNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Google Workspace ფაილების ჩატვირთვა ვერ მოხერხდა.',
      });
    } finally {
      setWsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSubTab === 'workspace' && (driveAuth?.hasToken || getDriveAccessToken())) {
      void loadWorkspaceFiles();
    }
  }, [activeSubTab, driveAuth?.hasToken, loadWorkspaceFiles]);

  const handleWsConnectDrive = async () => {
    if (!onConnectDrive || wsConnectBusy) return;
    setWsConnectBusy(true);
    setWsNotice(null);
    try {
      await onConnectDrive();
      await loadWorkspaceFiles();
      setWsNotice({ ok: true, text: 'Google Drive დაკავშირდა — შეგიძლია Docs / Sheets შექმნა.' });
    } catch (err) {
      setWsNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Google Drive ავტორიზაცია ვერ მოხერხდა.',
      });
    } finally {
      setWsConnectBusy(false);
    }
  };

  const handleCreateWorkspaceDocOrSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getDriveAccessToken();
    if (!token) {
      setWsNotice({ ok: false, text: 'ჯერ დააკავშირე Google Drive ანგარიში.' });
      return;
    }
    const cleanTitle = wsTitle.trim() || (
      wsKind === 'spreadsheet'
        ? `სასწავლო ცხრილი ${new Date().toLocaleDateString('ka-GE')}`
        : wsKind === 'presentation'
        ? `პრეზენტაცია ${new Date().toLocaleDateString('ka-GE')}`
        : `კონსპექტი ${new Date().toLocaleDateString('ka-GE')}`
    );
    const csvBody = wsSheetRows
      .map((row) =>
        row
          .map((cell) => {
            const v = String(cell ?? '');
            return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
          })
          .join(',')
      )
      .join('\n');

    setWsCreating(true);
    setWsNotice(null);
    try {
      const created = await createGoogleWorkspaceFile(token, {
        kind: wsKind,
        title: cleanTitle,
        content: wsKind === 'document' ? wsDocContent : wsKind === 'spreadsheet' ? csvBody : undefined,
      });
      setWsFiles((prev) => [created, ...prev.filter((f) => f.fileId !== created.fileId)]);
      setWsActiveFile(created);
      setWsTitle('');
      setWsNotice({
        ok: true,
        text: `შეიქმნა „${created.name}“ — შეგიძლია რედაქტირება აქვე ან Google-ში.`,
      });
    } catch (err) {
      setWsNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'ფაილი ვერ შეიქმნა.',
      });
    } finally {
      setWsCreating(false);
    }
  };

  const handleOpenWorkspaceUrl = () => {
    const parsed = extractGoogleWorkspaceId(wsUrlInput);
    if (!parsed) {
      setWsNotice({
        ok: false,
        text: 'ჩასვი docs.google.com/document/d/... ან spreadsheets/d/... ან presentation/d/... ბმული.',
      });
      return;
    }
    const label =
      parsed.kind === 'spreadsheet'
        ? 'Google Sheet (ბმულიდან)'
        : parsed.kind === 'presentation'
        ? 'Google Slides (ბმულიდან)'
        : 'Google Doc (ბმულიდან)';
    setWsActiveFile({
      fileId: parsed.fileId,
      name: label,
      kind: parsed.kind,
      mimeType: '',
      webViewLink: wsUrlInput.trim(),
      embedUrl: buildGoogleWorkspaceEmbedUrl(parsed.fileId, parsed.kind),
    });
    setWsNotice(null);
  };

  const handleExportWorkspaceFile = async (
    file: DriveWorkspaceFile,
    exportMime: string,
    ext: string,
    sendToConverter = false
  ) => {
    const token = getDriveAccessToken();
    if (!token) {
      setWsNotice({ ok: false, text: 'ექსპორტისთვის დააკავშირე Google Drive.' });
      return;
    }
    setWsNotice(null);
    try {
      const blob = await exportDriveWorkspaceFile(token, file.fileId, exportMime);
      const safeName = `${file.name.replace(/[\\/:*?"<>|]+/g, '_')}.${ext}`;
      if (sendToConverter) {
        onSendFileToConverter(new File([blob], safeName, { type: exportMime }));
        return;
      }
      const url = URL.createObjectURL(blob);
      triggerDownloadUrl(url, safeName);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      setWsNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'ფაილის ექსპორტი ვერ მოხერხდა.',
      });
    }
  };

  const handleConfirmDeleteWsFile = async () => {
    if (!wsConfirmDelete || wsDeleteBusy) return;
    const token = getDriveAccessToken();
    if (!token) {
      setWsConfirmDelete(null);
      return;
    }
    setWsDeleteBusy(true);
    try {
      const ok = await deleteDriveFile(token, wsConfirmDelete.fileId);
      if (ok) {
        setWsFiles((prev) => prev.filter((f) => f.fileId !== wsConfirmDelete.fileId));
        if (wsActiveFile?.fileId === wsConfirmDelete.fileId) setWsActiveFile(null);
        setWsNotice({ ok: true, text: `წაიშალა: ${wsConfirmDelete.name}` });
      }
    } finally {
      setWsDeleteBusy(false);
      setWsConfirmDelete(null);
    }
  };

  const sendConvertedOutputToWorkspace = async (out: ConvertedOutputFile) => {
    const lower = out.name.toLowerCase();
    const isSheet = lower.endsWith('.csv');
    const text = await out.blob.text().catch(() => '');
    setWsTitle(out.name.replace(/\.[^.]+$/, ''));
    if (isSheet) {
      setWsKind('spreadsheet');
      const parsedRows = text
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .slice(0, 25)
        .map((line) => line.split(','));
      if (parsedRows.length > 0) setWsSheetRows(parsedRows);
    } else {
      setWsKind('document');
      setWsDocContent(text);
    }
    onChangeSubTab('workspace');
  };

  const showQualityControl =
    selectedTarget === 'jpg' || selectedTarget === 'webp';
  const showPdfScaleControl =
    hasPdfInput &&
    (selectedTarget === 'jpg' || selectedTarget === 'png' || selectedTarget === 'webp');
  const showPageRangeControl = selectedTarget === 'pdf-split';

  return (
    <section className="space-y-4">
      {/* Header + Screenshot Shortcut Strip */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-3"
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="m-0 text-lg sm:text-xl font-extrabold flex items-center gap-2">
              <ArrowRightLeft size={20} style={{ color: 'var(--subj-accent)' }} />
              <span>ფაილების უნივერსალური კონვერტერი და ედიტორი</span>
            </h1>
            <p className="m-0 mt-1 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
              ყველა ფორმატის გადაყვანა პირდაპირ ბრაუზერში (სერვერზე გაგზავნის გარეშე), სწრაფი სქრინშოთი და ფოტო/ვიდეო ედიტორი.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={screenshotBusy}
              onClick={() => onTriggerScreenshot('app')}
              className="ep-btn primary !py-2 !px-3 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
              title="მალსახმობი: Alt + S ან Ctrl + Shift + S"
            >
              {screenshotBusy ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
              <span>აპის სქრინშოთი</span>
              <kbd
                className="ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold"
                style={{
                  background: 'rgba(255,255,255,0.18)',
                  border: '1px solid rgba(255,255,255,0.28)',
                }}
              >
                Alt+S
              </kbd>
            </button>

            <button
              type="button"
              disabled={screenshotBusy}
              onClick={() => onTriggerScreenshot('screen')}
              className="ep-btn !py-2 !px-3 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
              title="გადაიღე მთელი ეკრანი, ფანჯარა ან ბრაუზერის ჩანართი"
            >
              <Monitor size={14} />
              <span>ეკრანის გადაღება</span>
            </button>
          </div>
        </div>

        {/* Last captured screenshot quick bar */}
        {lastScreenshot && (
          <div
            data-screenshot-ignore="1"
            className="rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2"
            style={{
              background: 'var(--card-2)',
              border: '1px solid var(--border)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={lastScreenshot.url}
                alt="ბოლო სქრინშოთი"
                className="w-12 h-9 object-cover rounded-lg shrink-0"
                style={{ border: '1px solid var(--border)' }}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{lastScreenshot.file.name}</div>
                <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                  {lastScreenshot.width}×{lastScreenshot.height} px · {formatBytes(lastScreenshot.file.size)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => triggerDownloadUrl(lastScreenshot.url, lastScreenshot.file.name)}
                className="ep-btn !py-1.5 !px-2.5 text-xs flex items-center gap-1 whitespace-nowrap"
              >
                <Download size={13} />
                <span>PNG</span>
              </button>
              <button
                type="button"
                onClick={() => onSendImageToEditor(lastScreenshot.file)}
                className="ep-btn !py-1.5 !px-2.5 text-xs flex items-center gap-1 whitespace-nowrap"
              >
                <Pencil size={13} />
                <span>ფოტო ედიტორში</span>
              </button>
              <button
                type="button"
                onClick={() => onSendFileToConverter(lastScreenshot.file)}
                className="ep-btn !py-1.5 !px-2.5 text-xs flex items-center gap-1 whitespace-nowrap"
              >
                <ArrowRightLeft size={13} />
                <span>კონვერტერში</span>
              </button>
            </div>
          </div>
        )}

        {/* Segmented Sub-tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 p-1 rounded-xl"
          style={{
            background: 'var(--card-2)',
            border: '1px solid var(--border)',
          }}
        >
          <button
            type="button"
            onClick={() => onChangeSubTab('converter')}
            className={`ep-btn !py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'converter' ? 'active' : ''
            }`}
            style={{
              background: activeSubTab === 'converter' ? 'var(--subj-soft)' : 'transparent',
              color: activeSubTab === 'converter' ? 'var(--subj-text)' : 'var(--muted)',
              borderColor: activeSubTab === 'converter' ? 'var(--subj-accent)' : 'transparent',
            }}
          >
            <ArrowRightLeft size={15} className="shrink-0" />
            <span>კონვერტერი</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeSubTab('ilovepdf')}
            className={`ep-btn !py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'ilovepdf' ? 'active' : ''
            }`}
            style={{
              background: activeSubTab === 'ilovepdf' ? 'var(--subj-soft)' : 'transparent',
              color: activeSubTab === 'ilovepdf' ? 'var(--subj-text)' : 'var(--muted)',
              borderColor: activeSubTab === 'ilovepdf' ? 'var(--subj-accent)' : 'transparent',
            }}
          >
            <FileText size={15} className="shrink-0" />
            <span>iLovePDF სტუდია</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeSubTab('workspace')}
            className={`ep-btn !py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'workspace' ? 'active' : ''
            }`}
            style={{
              background: activeSubTab === 'workspace' ? 'var(--subj-soft)' : 'transparent',
              color: activeSubTab === 'workspace' ? 'var(--subj-text)' : 'var(--muted)',
              borderColor: activeSubTab === 'workspace' ? 'var(--subj-accent)' : 'transparent',
            }}
          >
            <FileSpreadsheet size={15} className="shrink-0" />
            <span>Google Docs &amp; Sheets</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeSubTab('photo')}
            className={`ep-btn !py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'photo' ? 'active' : ''
            }`}
            style={{
              background: activeSubTab === 'photo' ? 'var(--subj-soft)' : 'transparent',
              color: activeSubTab === 'photo' ? 'var(--subj-text)' : 'var(--muted)',
              borderColor: activeSubTab === 'photo' ? 'var(--subj-accent)' : 'transparent',
            }}
          >
            <ImageIcon size={15} className="shrink-0" />
            <span>ფოტო ედიტორი</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeSubTab('video')}
            className={`ep-btn !py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'video' ? 'active' : ''
            }`}
            style={{
              background: activeSubTab === 'video' ? 'var(--subj-soft)' : 'transparent',
              color: activeSubTab === 'video' ? 'var(--subj-text)' : 'var(--muted)',
              borderColor: activeSubTab === 'video' ? 'var(--subj-accent)' : 'transparent',
            }}
          >
            <Film size={15} className="shrink-0" />
            <span>ვიდეო ედიტორი</span>
          </button>
        </div>
      </div>

      {/* TAB 1: UNIVERSAL FILE CONVERTER */}
      {activeSubTab === 'converter' && (
        <div className="space-y-4">
          {/* Quick Combination Capabilities Strip */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_COMBOS.map((combo) => (
              <span
                key={combo}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg"
                style={{
                  background: 'var(--card)',
                  color: 'var(--muted)',
                  border: '1px solid var(--border)',
                }}
              >
                {combo}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left: Dropzone & Input File Queue */}
            <div
              className="xl:col-span-6 rounded-2xl p-4 space-y-3"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-sm font-extrabold flex items-center gap-1.5">
                  <Upload size={16} style={{ color: 'var(--subj-accent)' }} />
                  <span>1. აირჩიე ან ჩააგდე ფაილები</span>
                </h2>
                {inputFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearInputs}
                    className="ep-btn !py-1 !px-2 text-xs flex items-center gap-1 whitespace-nowrap"
                  >
                    <Trash2 size={13} />
                    <span>გასუფთავება</span>
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) addIncomingFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files) addIncomingFiles(e.dataTransfer.files);
                }}
                className="rounded-xl p-6 text-center cursor-pointer transition-all"
                style={{
                  background: dragActive ? 'var(--subj-soft)' : 'var(--card-2)',
                  border: dragActive
                    ? '2px dashed var(--subj-accent)'
                    : '2px dashed var(--border)',
                }}
              >
                <div
                  className="w-11 h-11 rounded-xl mx-auto mb-2.5 flex items-center justify-center"
                  style={{
                    background: 'var(--card)',
                    border: '1px solid var(--border)',
                    color: 'var(--subj-accent)',
                  }}
                >
                  <Upload size={20} />
                </div>
                <div className="text-sm font-extrabold">
                  დააკლიკე ან ჩააგდე ნებისმიერი ფაილი
                </div>
                <div className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  PDF, DOCX, JPG, PNG, WEBP, SVG, BMP, ICO, XLSX, CSV, JSON, TXT, MD, HTML, MP4, WebM, MP3, WAV, ZIP
                </div>
              </div>

              {/* Input queue list */}
              {inputFiles.length > 0 && (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {inputFiles.map((file, idx) => {
                    const cat = detectFileCategory(file);
                    const meta = CATEGORY_META[cat];
                    const ext = getExtension(file.name).toUpperCase() || 'FILE';
                    return (
                      <div
                        key={`${file.name}_${file.size}_${idx}`}
                        className="rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                        style={{
                          background: 'var(--card-2)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                            style={{
                              background: 'var(--subj-soft)',
                              color: 'var(--subj-text)',
                            }}
                          >
                            {meta.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{file.name}</div>
                            <div
                              className="text-[11px] flex items-center gap-2 tabular-nums"
                              style={{ color: 'var(--muted)' }}
                            >
                              <span>{ext}</span>
                              <span>·</span>
                              <span>{meta.label}</span>
                              <span>·</span>
                              <span>{formatBytes(file.size)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {cat === 'image' && (
                            <button
                              type="button"
                              onClick={() => openInputInPhotoEditor(file)}
                              className="ep-btn !p-1.5 text-xs"
                              title="ფოტო ედიტორში გახსნა"
                            >
                              <Pencil size={13} />
                            </button>
                          )}
                          {cat === 'pdf' && (
                            <button
                              type="button"
                              onClick={() => onChangeSubTab('ilovepdf')}
                              className="ep-btn !p-1.5 text-xs"
                              title="iLovePDF სტუდიაში გახსნა"
                            >
                              <FileText size={13} />
                            </button>
                          )}
                          {cat === 'video' && (
                            <button
                              type="button"
                              onClick={() => openInputInVideoEditor(file)}
                              className="ep-btn !p-1.5 text-xs"
                              title="ვიდეო ედიტორში გახსნა"
                            >
                              <Scissors size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveInput(idx)}
                            className="ep-btn !p-1.5 text-xs"
                            title="სიიდან ამოღება"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Target Format Picker & Settings */}
            <div
              className="xl:col-span-6 rounded-2xl p-4 space-y-4"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-sm font-extrabold flex items-center gap-1.5">
                  <Sparkles size={16} style={{ color: 'var(--subj-accent)' }} />
                  <span>2. აირჩიე სასურველი ფორმატი</span>
                </h2>
                {inputFiles.length > 0 && (
                  <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                    {inputFiles.length} ფაილი
                  </span>
                )}
              </div>

              {!inputFiles.length ? (
                <div
                  className="rounded-xl p-6 text-center text-xs"
                  style={{
                    background: 'var(--card-2)',
                    border: '1px solid var(--border)',
                    color: 'var(--muted)',
                  }}
                >
                  ატვირთე ერთი ან რამდენიმე ფაილი მარცხნივ და აქ ავტომატურად გამოჩნდება ყველა ხელმისაწვდომი კონვერტაციის კომბინაცია.
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {groupedTargets.map(([groupName, options]) => (
                      <div key={groupName} className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                          {groupName}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {options.map((opt) => {
                            const active = selectedTarget === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setSelectedTarget(opt.id)}
                                className="ep-btn !py-1.5 !px-3 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                                style={{
                                  background: active ? 'var(--subj-soft)' : 'var(--card-2)',
                                  color: active ? 'var(--subj-text)' : 'var(--text)',
                                  borderColor: active ? 'var(--subj-accent)' : 'var(--border)',
                                }}
                              >
                                {active && <Check size={13} />}
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Contextual Conversion Parameters */}
                  {(showQualityControl || showPdfScaleControl || showPageRangeControl) && (
                    <div
                      className="rounded-xl p-3 space-y-3"
                      style={{
                        background: 'var(--card-2)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {showQualityControl && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span>სურათის ხარისხი</span>
                            <span className="tabular-nums">{Math.round(quality * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={30}
                            max={100}
                            value={Math.round(quality * 100)}
                            onChange={(e) => setQuality(Number(e.target.value) / 100)}
                            className="w-full accent-[var(--subj-accent)]"
                          />
                        </div>
                      )}

                      {showPdfScaleControl && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold">PDF რენდერის გარჩევადობა:</span>
                          <div className="flex items-center gap-1.5">
                            {[
                              { v: 1.5, label: '1.5x (სწრაფი)' },
                              { v: 2, label: '2x (სტანდარტული)' },
                              { v: 3, label: '3x (HD)' },
                            ].map((s) => (
                              <button
                                key={s.v}
                                type="button"
                                onClick={() => setPdfScale(s.v)}
                                className="ep-btn !py-1 !px-2.5 text-xs whitespace-nowrap"
                                style={{
                                  background: pdfScale === s.v ? 'var(--subj-soft)' : 'var(--card)',
                                  color: pdfScale === s.v ? 'var(--subj-text)' : 'var(--muted)',
                                  borderColor: pdfScale === s.v ? 'var(--subj-accent)' : 'var(--border)',
                                }}
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {showPageRangeControl && (
                        <div className="space-y-1">
                          <label className="block text-xs font-bold">
                            ამოსაჭრელი გვერდები (მაგ: 1-3, 5, 7-9)
                          </label>
                          <input
                            type="text"
                            value={pdfPageRange}
                            onChange={(e) => setPdfPageRange(e.target.value)}
                            placeholder="მაგ: 1-3, 5"
                            className="ep-input w-full text-xs"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {errorMsg && (
                    <div
                      className="rounded-xl p-3 text-xs font-semibold"
                      style={{
                        background: 'rgba(239,68,68,0.12)',
                        color: 'var(--bad)',
                        border: '1px solid rgba(239,68,68,0.35)',
                      }}
                    >
                      {errorMsg}
                    </div>
                  )}

                  {converting && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{progressMsg || 'მიმდინარეობს კონვერტაცია...'}</span>
                        <span className="tabular-nums">{progressPct}%</span>
                      </div>
                      <div
                        className="h-2 rounded-full overflow-hidden"
                        style={{ background: 'var(--card-2)' }}
                      >
                        <div
                          className="h-full transition-all duration-200"
                          style={{
                            width: `${progressPct}%`,
                            background: 'var(--subj-accent)',
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={converting || !selectedTarget}
                    onClick={handleConvert}
                    className="ep-btn primary w-full !py-2.5 text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {converting ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>კონვერტაცია მიმდინარეობს...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw size={16} />
                        <span>კონვერტაციის დაწყება</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Output Converted Results */}
          {outputs.length > 0 && (
            <div
              className="rounded-2xl p-4 space-y-3"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="m-0 text-sm font-extrabold flex items-center gap-2">
                  <Check size={16} style={{ color: 'var(--ok)' }} />
                  <span className="tabular-nums">მზა ფაილები ({outputs.length})</span>
                </h2>

                {outputs.length > 1 && (
                  <button
                    type="button"
                    disabled={zippingAll}
                    onClick={handleDownloadAllAsZip}
                    className="ep-btn primary !py-1.5 !px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {zippingAll ? <Loader2 size={13} className="animate-spin" /> : <Archive size={13} />}
                    <span>ყველას ZIP-ად ჩამოტვირთვა</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {outputs.map((out) => (
                  <div
                    key={out.id}
                    className="rounded-xl p-3 flex flex-col justify-between gap-3"
                    style={{
                      background: 'var(--card-2)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="space-y-2">
                      {out.kind === 'image' && (
                        <div
                          className="rounded-lg overflow-hidden h-36 flex items-center justify-center"
                          style={{ background: 'var(--card)' }}
                        >
                          <img
                            src={out.url}
                            alt={out.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      )}
                      {out.kind === 'audio' && (
                        <audio controls src={out.url} className="w-full h-9" />
                      )}
                      {out.kind === 'video' && (
                        <video
                          controls
                          src={out.url}
                          className="w-full h-36 rounded-lg object-contain bg-black"
                        />
                      )}

                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate" title={out.name}>
                          {out.name}
                        </div>
                        <div className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--muted)' }}>
                          {formatBytes(out.size)} · წყარო: {out.sourceName}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => triggerDownloadUrl(out.url, out.name)}
                        className="ep-btn primary flex-1 !py-1.5 !px-2.5 text-xs flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <Download size={13} />
                        <span>ჩამოტვირთვა</span>
                      </button>

                      {out.kind === 'image' && (
                        <button
                          type="button"
                          onClick={() => openOutputInPhotoEditor(out)}
                          className="ep-btn !py-1.5 !px-2.5 text-xs flex items-center gap-1 whitespace-nowrap"
                          title="ფოტო ედიტორში გახსნა"
                        >
                          <Pencil size={13} />
                          <span>ედიტორი</span>
                        </button>
                      )}

                      {out.kind === 'video' && (
                        <button
                          type="button"
                          onClick={() => openOutputInVideoEditor(out)}
                          className="ep-btn !py-1.5 !px-2.5 text-xs flex items-center gap-1 whitespace-nowrap"
                          title="ვიდეო ედიტორში გახსნა"
                        >
                          <Scissors size={13} />
                          <span>ედიტორი</span>
                        </button>
                      )}

                      {/\.(txt|html|md|csv)$/i.test(out.name) && (
                        <button
                          type="button"
                          onClick={() => {
                            void sendConvertedOutputToWorkspace(out);
                          }}
                          className="ep-btn !py-1.5 !px-2.5 text-xs flex items-center gap-1 whitespace-nowrap"
                          title="Google Docs / Sheets-ში გადატანა"
                        >
                          <FileSpreadsheet size={13} />
                          <span>Docs/Sheets</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ILOVEPDF STUDIO */}
      {activeSubTab === 'ilovepdf' && (
        <PdfStudioPanel
          incomingFiles={inputFiles.filter((f) => detectFileCategory(f) === 'pdf')}
          onSendImageToPhotoEditor={onSendImageToEditor}
        />
      )}

      {/* TAB 3: GOOGLE DOCS, SHEETS & SLIDES WORKSPACE */}
      {activeSubTab === 'workspace' && (
        <div className="space-y-4">
          {/* Drive Connection Card */}
          <div
            className="rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
          >
            <div className="min-w-0">
              <div className="text-sm font-bold flex items-center gap-2">
                <FileSpreadsheet size={16} style={{ color: 'var(--subj-accent)' }} />
                <span>
                  {driveAuth?.hasToken || getDriveAccessToken()
                    ? `Google Docs & Sheets დაკავშირებულია${
                        driveAuth?.email ? ` · ${driveAuth.email}` : ''
                      }`
                    : 'Google Docs, Sheets & Slides სტუდია'}
                </span>
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                შექმენი, დაარედაქტირე და გადააკონვერტირე Google დოკუმენტები, ცხრილები და პრეზენტაციები შენს Drive-ზე.
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!(driveAuth?.hasToken || getDriveAccessToken()) && onConnectDrive ? (
                <GoogleSignInButton
                  loading={wsConnectBusy}
                  label="Google Drive-ით შესვლა"
                  onClick={handleWsConnectDrive}
                />
              ) : (
                <button
                  type="button"
                  disabled={wsLoading}
                  onClick={() => void loadWorkspaceFiles()}
                  className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                >
                  <RefreshCw size={13} className={wsLoading ? 'animate-spin' : ''} />
                  <span>სიის განახლება</span>
                </button>
              )}
            </div>
          </div>

          {wsNotice && (
            <div
              className="rounded-xl px-3.5 py-2 text-xs font-semibold"
              style={{
                background: 'var(--card)',
                border: `1px solid ${wsNotice.ok ? 'var(--ok)' : 'var(--bad)'}`,
                color: wsNotice.ok ? 'var(--ok)' : 'var(--bad)',
              }}
            >
              {wsNotice.text}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left: Creator + Link Opener */}
            <div
              className="xl:col-span-5 rounded-2xl p-4 space-y-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <form onSubmit={handleCreateWorkspaceDocOrSheet} className="space-y-3">
                <div className="text-sm font-bold">ახალი ფაილის შექმნა Google Drive-ში</div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'document', label: 'Google Doc', icon: <FileText size={14} /> },
                      { id: 'spreadsheet', label: 'Google Sheet', icon: <FileSpreadsheet size={14} /> },
                      { id: 'presentation', label: 'Slides', icon: <Presentation size={14} /> },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setWsKind(item.id)}
                      className={`ep-btn !py-2 !px-2 text-xs font-bold flex items-center justify-center gap-1.5 ${
                        wsKind === item.id ? 'primary' : ''
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                    ფაილის სათაური
                  </label>
                  <input
                    type="text"
                    value={wsTitle}
                    onChange={(e) => setWsTitle(e.target.value)}
                    placeholder={
                      wsKind === 'spreadsheet'
                        ? 'მაგ: საგამოცდო ქულების ცხრილი'
                        : wsKind === 'presentation'
                        ? 'მაგ: პრეზენტაცია ისტორიაში'
                        : 'მაგ: ქართული ენის კონსპექტი'
                    }
                    className="ep-input w-full text-xs"
                  />
                </div>

                {wsKind === 'document' && (
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                      საწყისი ტექსტი / კონსპექტი (სურვილისამებრ)
                    </label>
                    <textarea
                      rows={5}
                      value={wsDocContent}
                      onChange={(e) => setWsDocContent(e.target.value)}
                      placeholder="ჩაწერე ტექსტი — შეიქმნება Google Doc ფაილი ამ ტექსტით..."
                      className="ep-input w-full text-xs resize-y"
                    />
                  </div>
                )}

                {wsKind === 'spreadsheet' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                        ცხრილის სტრიქონები ({wsSheetRows.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setWsSheetRows((prev) => [
                            ...prev,
                            new Array(Math.max(3, prev[0]?.length || 3)).fill(''),
                          ])
                        }
                        className="ep-btn !py-1 !px-2 text-[11px] inline-flex items-center gap-1"
                      >
                        <Plus size={12} />
                        <span>სტრიქონი</span>
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto nice-scroll pr-1">
                      {wsSheetRows.map((row, rIdx) => (
                        <div key={rIdx} className="flex items-center gap-1">
                          {row.map((cell, cIdx) => (
                            <input
                              key={cIdx}
                              type="text"
                              value={cell}
                              onChange={(e) =>
                                setWsSheetRows((prev) =>
                                  prev.map((r, ri) =>
                                    ri === rIdx
                                      ? r.map((c, ci) => (ci === cIdx ? e.target.value : c))
                                      : r
                                  )
                                )
                              }
                              className={`ep-input flex-1 min-w-0 !py-1 !px-2 text-[11px] min-h-[30px] ${
                                rIdx === 0 ? 'font-bold' : ''
                              }`}
                            />
                          ))}
                          {wsSheetRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setWsSheetRows((prev) => prev.filter((_, ri) => ri !== rIdx))
                              }
                              className="ep-btn danger-btn !p-1 min-h-[30px] min-w-[28px] flex items-center justify-center"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={wsCreating || !(driveAuth?.hasToken || getDriveAccessToken())}
                  className="ep-btn primary w-full !py-2 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {wsCreating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  <span>
                    {wsKind === 'spreadsheet'
                      ? 'Google Sheet-ის შექმნა'
                      : wsKind === 'presentation'
                      ? 'Google Slides-ის შექმნა'
                      : 'Google Doc-ის შექმნა'}
                  </span>
                </button>
              </form>

              {/* Paste existing Google Docs/Sheets URL */}
              <div className="pt-3 space-y-2" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="text-xs font-bold">არსებული Google Docs / Sheets ბმულის გახსნა</div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={wsUrlInput}
                    onChange={(e) => setWsUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/document/d/... ან spreadsheets/d/..."
                    className="ep-input flex-1 !py-1.5 text-xs min-h-[34px]"
                  />
                  <button
                    type="button"
                    onClick={handleOpenWorkspaceUrl}
                    className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px]"
                  >
                    გახსნა
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Files List & Inline Viewer/Editor */}
            <div
              className="xl:col-span-7 rounded-2xl p-4 space-y-3"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="m-0 text-sm font-bold">
                  ჩემი Google Docs, Sheets &amp; Slides ({wsFiles.length})
                </h3>
                {wsActiveFile && (
                  <button
                    type="button"
                    onClick={() => setWsActiveFile(null)}
                    className="ep-btn !py-1 !px-2.5 text-xs"
                  >
                    ედიტორის დახურვა
                  </button>
                )}
              </div>

              {wsActiveFile && (
                <div
                  className="rounded-xl overflow-hidden space-y-2 p-2.5"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--subj-accent)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{wsActiveFile.name}</span>
                    <a
                      href={wsActiveFile.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ep-btn !py-1 !px-2.5 text-[11px] no-underline inline-flex items-center gap-1"
                    >
                      <ExternalLink size={12} />
                      <span>სრულ ფანჯარაში გახსნა</span>
                    </a>
                  </div>
                  <iframe
                    src={wsActiveFile.embedUrl}
                    title={wsActiveFile.name}
                    className="w-full h-[460px] rounded-lg border-0 bg-white"
                  />
                </div>
              )}

              {wsFiles.length === 0 ? (
                <div
                  className="rounded-xl p-6 text-center text-xs"
                  style={{ background: 'var(--card-2)', color: 'var(--muted)' }}
                >
                  {driveAuth?.hasToken || getDriveAccessToken()
                    ? 'ამ აპით შექმნილი Google Docs / Sheets ფაილები აქ გამოჩნდება.'
                    : 'ფაილების სანახავად და შესაქმნელად დააკავშირე Google Drive ზემოთ.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto nice-scroll pr-1">
                  {wsFiles.map((f) => (
                    <div
                      key={f.fileId}
                      className="rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      style={{
                        background: 'var(--card-2)',
                        border: `1px solid ${
                          wsActiveFile?.fileId === f.fileId ? 'var(--subj-accent)' : 'var(--border)'
                        }`,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate flex items-center gap-1.5">
                          {f.kind === 'spreadsheet' ? (
                            <FileSpreadsheet size={14} style={{ color: 'var(--ok)' }} />
                          ) : f.kind === 'presentation' ? (
                            <Presentation size={14} style={{ color: 'var(--warn)' }} />
                          ) : (
                            <FileText size={14} style={{ color: 'var(--subj-accent)' }} />
                          )}
                          <span className="truncate">{f.name}</span>
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                          {f.kind === 'spreadsheet'
                            ? 'Google Sheets'
                            : f.kind === 'presentation'
                            ? 'Google Slides'
                            : 'Google Docs'}
                          {f.modifiedTime
                            ? ` · ${new Date(f.modifiedTime).toLocaleDateString('ka-GE')}`
                            : ''}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setWsActiveFile(f)}
                          className="ep-btn primary !py-1 !px-2.5 text-[11px] min-h-[30px]"
                        >
                          გახსნა
                        </button>
                        <a
                          href={f.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ep-btn !py-1 !px-2 text-[11px] min-h-[30px] no-underline inline-flex items-center gap-1"
                        >
                          <ExternalLink size={11} />
                          <span>Google</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            void handleExportWorkspaceFile(
                              f,
                              'application/pdf',
                              'pdf',
                              false
                            )
                          }
                          className="ep-btn !py-1 !px-2 text-[11px] min-h-[30px]"
                          title="PDF-ად ჩამოტვირთვა"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleExportWorkspaceFile(
                              f,
                              f.kind === 'spreadsheet'
                                ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                                : f.kind === 'presentation'
                                ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                                : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                              f.kind === 'spreadsheet'
                                ? 'xlsx'
                                : f.kind === 'presentation'
                                ? 'pptx'
                                : 'docx',
                              false
                            )
                          }
                          className="ep-btn !py-1 !px-2 text-[11px] min-h-[30px]"
                          title="Office ფორმატში ჩამოტვირთვა"
                        >
                          {f.kind === 'spreadsheet'
                            ? 'XLSX'
                            : f.kind === 'presentation'
                            ? 'PPTX'
                            : 'DOCX'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleExportWorkspaceFile(f, 'application/pdf', 'pdf', true)
                          }
                          className="ep-btn !py-1 !px-2 text-[11px] min-h-[30px]"
                          title="კონვერტერში გაგზავნა"
                        >
                          კონვერტერი
                        </button>
                        <button
                          type="button"
                          onClick={() => setWsConfirmDelete(f)}
                          className="ep-btn danger-btn !p-1.5 min-h-[30px] min-w-[30px] flex items-center justify-center"
                          title="წაშლა Drive-დან"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PHOTO EDITOR */}
      {activeSubTab === 'photo' && (
        <PhotoEditorPanel
          externalFile={externalImageForEditor}
          onSendToConverter={onSendFileToConverter}
          onOpenPdfStudio={() => onChangeSubTab('ilovepdf')}
        />
      )}

      {/* TAB 5: VIDEO EDITOR */}
      {activeSubTab === 'video' && (
        <VideoEditorPanel
          externalFile={externalVideoForEditor}
          onSendFrameToPhotoEditor={onSendImageToEditor}
        />
      )}

      <ConfirmModal
        open={Boolean(wsConfirmDelete)}
        title="Google Drive ფაილის წაშლა"
        message={
          wsConfirmDelete
            ? `ნამდვილად გსურს „${wsConfirmDelete.name}“-ის წაშლა Google Drive-დან?`
            : ''
        }
        confirmLabel="წაშლა"
        cancelLabel="გაუქმება"
        danger
        busy={wsDeleteBusy}
        onCancel={() => {
          if (!wsDeleteBusy) setWsConfirmDelete(null);
        }}
        onConfirm={handleConfirmDeleteWsFile}
      />
    </section>
  );
};
