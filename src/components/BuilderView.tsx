import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileJson,
  FileText,
  FlaskConical,
  FolderCog,
  Globe,
  HardDrive,
  Headphones,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  MessageSquare,
  Pencil,
  PenLine,
  Plus,
  Search,
  Share2,
  Sparkles,
  Ticket,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { HudIcon } from './HudIcon';
import { ACCENT_PRESETS } from '../data/constants';
import type {
  DirectoryStudent,
  MaterialChartPoint,
  MaterialChartSpec,
  MaterialChartType,
  MaterialImageEntry,
  MaterialItem,
  PdfEntry,
  PublicShareIndexEntry,
  QuestionItem,
  SubjectMeta,
  SubjectType,
  ThemeId,
  TrackMode,
} from '../types';
import { apiFetch, apiUrl, readJsonSafe } from '../utils/api';
import { MATH_SNIPPETS, MathText, containsMathNotation } from './MathText';
import { geminiGenerateQuiz } from '../utils/geminiClient';
import type { DriveAuthState } from '../utils/googleDrive';
import { computeSoftAndTextFromColor, getTrackLabel } from '../utils/platform';
import {
  STUDY_JSON_SCHEMA_FIELDS,
  STUDY_JSON_SCHEMA_TEMPLATE,
  TICKET_JSON_SCHEMA_FIELDS,
  TICKET_JSON_SCHEMA_TEMPLATE,
  downloadJsonFile,
  type JsonImportKind,
} from '../utils/personalShare';
import { ConfirmModal } from './ConfirmModal';
import { GoogleSignInButton } from './GoogleSignInButton';
import { MaterialChartSvg } from './MaterialChartSvg';
import { PublicShareCatalog } from './PublicShareCatalog';

export interface CreatedShareInfo {
  shareCode: string;
  shareUrl: string;
  title: string;
  questionCount: number;
  materialCount: number;
  cloudSynced: boolean;
  warning?: string;
}

export type BuilderSubTab = 'questions' | 'notes_pdf' | 'subjects' | 'json' | 'share';
export type CreateQMode = 'standard' | 'listening' | 'text_edit';
type ActivePopupModal =
  | 'standard'
  | 'listening'
  | 'text_edit'
  | 'notes_pdf'
  | 'subjects'
  | 'json'
  | 'share'
  | null;

interface BuilderViewProps {
  studioScope?: 'personal' | 'developer';
  theme: ThemeId;
  track: TrackMode;
  semesters: string[];
  allSubjects: SubjectMeta[];
  allTrackSubjects?: Record<TrackMode, SubjectMeta[]>;
  isAdmin?: boolean;
  canManageContent?: boolean;
  driveAuth?: DriveAuthState;
  onConnectDrive?: () => Promise<DriveAuthState>;
  friends?: DirectoryStudent[];
  publishedUpdatedAt?: string;
  isPublishingGlobal?: boolean;
  onPublishGlobalCurriculum?: () => Promise<{ ok: boolean; error?: string }>;
  onSwitchToPersonal?: () => void;
  onSwitchTrack?: (t: TrackMode) => void;
  onCreateSubject: (
    name: string,
    semester: string,
    type: SubjectType,
    tag: string,
    color: string,
    icon?: string
  ) => void;
  onCreateSemesterDirect?: (semName: string) => void;
  onDeleteSemester?: (semName: string) => void;
  onUpdateSubjectStyle?: (subjKey: string, tag: string, color: string, sem: string) => void;
  onDeleteSubject?: (subjKey: string) => void;
  onSaveQuestion: (subjKey: string, semester: string, q: Omit<QuestionItem, 'num'>) => number;
  onUpdateQuestion?: (subjKey: string, qNum: number, updated: Omit<QuestionItem, 'num'>) => void;
  getQuestionsForSubject?: (subjKey: string) => QuestionItem[];
  onDeleteQuestion?: (subjKey: string, qNum: number) => void;
  onOpenAiGenerator?: (subjKey?: string, droppedFile?: File | null) => void;
  onExportSubjectJson?: (subjKey: string) => void;
  onExportAllJson?: () => void;
  onImportJson?: (
    file: File,
    targetSubjKey?: string,
    targetTrackOverride?: TrackMode,
    importKind?: JsonImportKind
  ) => Promise<{ ok: boolean; message: string }> | void;
  onCreatePersonalShare?: (
    subjectKeys: string[],
    customTitle?: string,
    options?: { publishToCatalog?: boolean; category?: string }
  ) => Promise<CreatedShareInfo | null>;
  onImportShareCode?: (code: string) => Promise<{ ok: boolean; message: string }>;
  onSendShareToPublicChat?: (share: CreatedShareInfo) => Promise<boolean>;
  onSendShareToFriend?: (friendUid: string, share: CreatedShareInfo) => Promise<boolean>;
  onOpenSchemaDocs?: () => void;
  publicCatalog?: PublicShareIndexEntry[];
  publicCatalogLoading?: boolean;
  onRefreshPublicCatalog?: () => Promise<void> | void;
  onRemoveCatalogEntry?: (shareCode: string) => Promise<void> | void;
  allTrackSemesters?: Record<TrackMode, string[]>;
  allTrackMaterials?: Record<TrackMode, MaterialItem[]>;
  allTrackPdfs?: Record<TrackMode, PdfEntry[]>;
  onAddMaterial?: (
    subj: string,
    semester: string,
    title: string,
    body: string,
    extras?: {
      targetTrack?: TrackMode;
      images?: MaterialImageEntry[];
      charts?: MaterialChartSpec[];
    }
  ) => void;
  onDeleteMaterial?: (id: string, targetTrack?: TrackMode) => void;
  onUploadPdfs?: (
    files: FileList,
    subj: string,
    sem: string,
    folder: string,
    targetTrack?: TrackMode
  ) => void;
  onRemovePdf?: (id: string, targetTrack?: TrackMode) => void;
  onOpenLibrary?: () => void;
  onOpenPdfStudio?: () => void;
  initialSubTab?: BuilderSubTab;
  initialCreateMode?: CreateQMode;
  initialSubjectKey?: string;
  initialYear?: number;
  initialVariant?: string;
  initialTargetNonce?: number;
}

interface ListeningDraftQ {
  question: string;
  opts: [string, string, string, string];
  correctIdx: number;
}

function readAudioAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Audio read error'));
    reader.readAsDataURL(file);
  });
}

const LISTENING_JSON_EXAMPLE = JSON.stringify(
  [
    {
      question: 'Where does the conversation take place?',
      options: ['At a library', 'At a train station', 'In a café', 'At a hospital'],
      correct_answer: 'At a library',
    },
  ],
  null,
  2
);

export const BuilderView: React.FC<BuilderViewProps> = ({
  studioScope,
  theme,
  track,
  semesters,
  allSubjects,
  allTrackSubjects,
  isAdmin = false,
  canManageContent = false,
  driveAuth,
  onConnectDrive,
  friends = [],
  publishedUpdatedAt,
  isPublishingGlobal = false,
  onPublishGlobalCurriculum,
  onSwitchToPersonal,
  onSwitchTrack,
  onCreateSubject,
  onCreateSemesterDirect,
  onDeleteSemester,
  onUpdateSubjectStyle,
  onDeleteSubject,
  onSaveQuestion,
  onUpdateQuestion,
  getQuestionsForSubject,
  onDeleteQuestion,
  onOpenAiGenerator,
  onExportSubjectJson,
  onExportAllJson,
  onImportJson,
  onCreatePersonalShare,
  onImportShareCode,
  onSendShareToPublicChat,
  onSendShareToFriend,
  onOpenSchemaDocs,
  publicCatalog = [],
  publicCatalogLoading = false,
  onRefreshPublicCatalog,
  onRemoveCatalogEntry,
  allTrackSemesters,
  allTrackMaterials,
  allTrackPdfs,
  onAddMaterial,
  onDeleteMaterial,
  onUploadPdfs,
  onRemovePdf,
  onOpenLibrary,
  onOpenPdfStudio,
  initialSubTab,
  initialCreateMode,
  initialSubjectKey,
  initialYear,
  initialVariant,
  initialTargetNonce = 0,
}) => {
  const effectiveScope: 'personal' | 'developer' =
    studioScope || (track === 'personal' || !isAdmin ? 'personal' : 'developer');

  // Strict scope isolation: Personal studio works strictly with 'personal'; Developer studio works strictly with 'bssa' | 'abiturient'
  const scopedTrack: TrackMode =
    effectiveScope === 'personal'
      ? 'personal'
      : track === 'abiturient'
      ? 'abiturient'
      : 'bssa';

  const scopedSubjects = allTrackSubjects?.[scopedTrack] || allSubjects;
  const scopedSemesters = allTrackSemesters?.[scopedTrack] || semesters;
  const scopedMaterials = (allTrackMaterials?.[scopedTrack] || []).filter((m) => !m.builtin);
  const scopedPdfs = allTrackPdfs?.[scopedTrack] || [];

  const editable =
    effectiveScope === 'personal' ? true : isAdmin || canManageContent;

  // Popup modal state
  const [activeModal, setActiveModal] = useState<ActivePopupModal>(null);
  const [editingQuestion, setEditingQuestion] = useState<{
    subjKey: string;
    qNum: number;
  } | null>(null);

  // Collapsible accordions on main studio canvas
  const [questionsAccordionOpen, setQuestionsAccordionOpen] = useState(false);
  const [filesAccordionOpen, setFilesAccordionOpen] = useState(false);
  const [expandedManageSubjKey, setExpandedManageSubjKey] = useState<string | null>(null);
  const [manageQSearch, setManageQSearch] = useState('');
  const [confirmDeleteQKey, setConfirmDeleteQKey] = useState<string | null>(null);
  const [filesSearch, setFilesSearch] = useState('');

  // Drive connect state
  const [driveBusy, setDriveBusy] = useState(false);

  // New Semester & Subject state
  const [newSemInput, setNewSemInput] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjSem, setNewSubjSem] = useState(scopedSemesters[0] || '');
  const [newSubjType, setNewSubjType] = useState<SubjectType>('mc');
  const [newSubjTag, setNewSubjTag] = useState('');
  const [newSubjColor, setNewSubjColor] = useState('#3b6fd8');
  const [newSubjIcon, setNewSubjIcon] = useState('book');
  const [subjDrafts, setSubjDrafts] = useState<
    Record<string, { tag: string; color: string; semester: string }>
  >({});
  const [subjMsg, setSubjMsg] = useState('');

  const [pendingUploadDelete, setPendingUploadDelete] = useState<{
    kind: 'pdf' | 'material';
    id: string;
    track: TrackMode;
    label: string;
    hasDrive: boolean;
  } | null>(null);

  // Question creation state
  const [qSubj, setQSubj] = useState(scopedSubjects[0]?.key || '');
  const [qSem, setQSem] = useState(scopedSemesters[0] || '');
  const [qTopic, setQTopic] = useState('');
  const [qYear, setQYear] = useState('');
  const [qVariant, setQVariant] = useState('');
  const [qText, setQText] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [opt4, setOpt4] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [ticketAns, setTicketAns] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Listening task state + Listening AI / JSON state
  const [listenTitle, setListenTitle] = useState('');
  const [listenAudioUrl, setListenAudioUrl] = useState('');
  const [listenAudioName, setListenAudioName] = useState('');
  const [listenTranscript, setListenTranscript] = useState('');
  const [audioUploading, setAudioUploading] = useState(false);
  const [audioUploadErr, setAudioUploadErr] = useState('');
  const [listenDraftQs, setListenDraftQs] = useState<ListeningDraftQ[]>([
    { question: '', opts: ['', '', '', ''], correctIdx: 0 },
  ]);
  const [listenAiOpen, setListenAiOpen] = useState(false);
  const [listenAiSource, setListenAiSource] = useState('');
  const [listenAiCount, setListenAiCount] = useState(5);
  const [listenAiBusy, setListenAiBusy] = useState(false);
  const [listenAiMsg, setListenAiMsg] = useState('');
  const [listenJsonOpen, setListenJsonOpen] = useState(false);
  const [listenJsonText, setListenJsonText] = useState('');
  const [listenJsonMsg, setListenJsonMsg] = useState('');

  // Text Editing (Georgian) task state
  const [editPrompt, setEditPrompt] = useState(
    'იპოვეთ და გაასწორეთ ორთოგრაფიული, სტილისტური და პუნქტუაციური შეცდომები მოცემულ ტექსტში:'
  );
  const [incorrectText, setIncorrectText] = useState('');
  const [correctText, setCorrectText] = useState('');
  const [textEditHint, setTextEditHint] = useState('');

  // JSON Import / Export state
  const [importSubjKey, setImportSubjKey] = useState('');
  const [dropDragging, setDropDragging] = useState(false);
  const [ticketDropDragging, setTicketDropDragging] = useState(false);
  const [ioNotice, setIoNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [showSchemaDrawer, setShowSchemaDrawer] = useState<'mc' | 'ticket' | null>(null);
  const [copiedSchema, setCopiedSchema] = useState<'mc' | 'ticket' | null>(null);

  // Personal Share state
  const [shareScope, setShareScope] = useState<string>('__ALL__');
  const [shareTitle, setShareTitle] = useState('');
  const [shareCreating, setShareCreating] = useState(false);
  const [createdShare, setCreatedShare] = useState<CreatedShareInfo | null>(null);
  const [copiedShareField, setCopiedShareField] = useState<'code' | 'url' | null>(null);
  const [shareImportCodeInput, setShareImportCodeInput] = useState('');
  const [shareImportBusy, setShareImportBusy] = useState(false);
  const [shareActionMsg, setShareActionMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedFriendUid, setSelectedFriendUid] = useState('');
  const [publishToCatalog, setPublishToCatalog] = useState(true);
  const [catalogCategory, setCatalogCategory] = useState('');

  // Developer publish state
  const [globalPublishMsg, setGlobalPublishMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Notes / Photos / Charts / PDF upload state
  const [upPdfSubj, setUpPdfSubj] = useState(scopedSubjects[0]?.key || '');
  const [upPdfSem, setUpPdfSem] = useState(scopedSemesters[0] || '');
  const [upPdfFolder, setUpPdfFolder] = useState('');
  const [upMatSubj, setUpMatSubj] = useState(scopedSubjects[0]?.key || '');
  const [upMatSem, setUpMatSem] = useState(scopedSemesters[0] || '');
  const [upMatTitle, setUpMatTitle] = useState('');
  const [upMatBody, setUpMatBody] = useState('');
  const [upMatImages, setUpMatImages] = useState<MaterialImageEntry[]>([]);
  const [upImgBusy, setUpImgBusy] = useState(false);
  const [upIncludeChart, setUpIncludeChart] = useState(false);
  const [upChartType, setUpChartType] = useState<MaterialChartType>('bar');
  const [upChartTitle, setUpChartTitle] = useState('');
  const [upChartUnit, setUpChartUnit] = useState('%');
  const [upChartPoints, setUpChartPoints] = useState<MaterialChartPoint[]>([
    { label: 'ნაწილი A', value: 45, color: '#3b6fd8' },
    { label: 'ნაწილი B', value: 30, color: '#5c55b8' },
    { label: 'ნაწილი C', value: 25, color: '#2a8567' },
  ]);
  const [upNotice, setUpNotice] = useState('');

  // Handle deep-link targets (e.g. from AbiturientSubjectHub or MaterialsView)
  useEffect(() => {
    if (initialTargetNonce > 0) {
      if (initialSubjectKey) setQSubj(initialSubjectKey);
      if (initialYear !== undefined) setQYear(initialYear ? String(initialYear) : '');
      if (initialVariant !== undefined) setQVariant(initialVariant || '');

      if (initialSubTab === 'notes_pdf') setActiveModal('notes_pdf');
      else if (initialSubTab === 'subjects') setActiveModal('subjects');
      else if (initialSubTab === 'json') setActiveModal('json');
      else if (initialSubTab === 'share') setActiveModal('share');
      else if (initialCreateMode === 'listening') setActiveModal('listening');
      else if (initialCreateMode === 'text_edit') setActiveModal('text_edit');
      else setActiveModal('standard');
    }
  }, [
    initialTargetNonce,
    initialSubTab,
    initialCreateMode,
    initialSubjectKey,
    initialYear,
    initialVariant,
  ]);

  useEffect(() => {
    if (!scopedSemesters.includes(newSubjSem)) setNewSubjSem(scopedSemesters[0] || '');
    if (!scopedSemesters.includes(qSem)) setQSem(scopedSemesters[0] || '');
    if (!scopedSemesters.includes(upPdfSem)) setUpPdfSem(scopedSemesters[0] || '');
    if (!scopedSemesters.includes(upMatSem)) setUpMatSem(scopedSemesters[0] || '');
  }, [scopedSemesters, newSubjSem, qSem, upPdfSem, upMatSem]);

  useEffect(() => {
    if (!scopedSubjects.some((s) => s.key === qSubj)) setQSubj(scopedSubjects[0]?.key || '');
    if (!scopedSubjects.some((s) => s.key === upPdfSubj)) setUpPdfSubj(scopedSubjects[0]?.key || '');
    if (!scopedSubjects.some((s) => s.key === upMatSubj)) setUpMatSubj(scopedSubjects[0]?.key || '');
    if (importSubjKey && !scopedSubjects.some((s) => s.key === importSubjKey)) {
      setImportSubjKey('');
    }
  }, [scopedSubjects, qSubj, upPdfSubj, upMatSubj, importSubjKey]);

  useEffect(() => {
    const next: Record<string, { tag: string; color: string; semester: string }> = {};
    scopedSubjects.forEach((s) => {
      next[s.key] = { tag: s.tag || '', color: s.color || '#3b6fd8', semester: s.semester };
    });
    setSubjDrafts(next);
  }, [scopedSubjects]);

  useEffect(() => {
    if (friends.length && !friends.some((f) => f.uid === selectedFriendUid)) {
      setSelectedFriendUid(friends[0].uid);
    }
  }, [friends, selectedFriendUid]);

  const { soft, text } = computeSoftAndTextFromColor(newSubjColor, theme);
  const selectedSubjMeta = scopedSubjects.find((s) => s.key === qSubj);
  const isTicket = selectedSubjMeta?.type === 'ticket';

  const showIoMessage = (ok: boolean, textMsg: string) => {
    setIoNotice({ ok, text: textMsg });
    setTimeout(() => setIoNotice(null), 5500);
  };

  const handleJsonImportFile = async (file: File, importKind: JsonImportKind = 'mc') => {
    if (!onImportJson) return;
    const result = await onImportJson(file, importSubjKey || undefined, scopedTrack, importKind);
    if (result && typeof result === 'object' && 'message' in result) {
      showIoMessage(result.ok, result.message);
    } else {
      showIoMessage(true, 'JSON ფაილი დამუშავდა');
    }
  };

  const handleCreateSubj = () => {
    const trimmed = newSubjName.trim();
    if (!trimmed) return;
    onCreateSubject(
      trimmed,
      newSubjSem || scopedSemesters[0],
      newSubjType,
      newSubjTag.trim(),
      newSubjColor,
      newSubjIcon || 'book'
    );
    setNewSubjName('');
    setNewSubjTag('');
    setSubjMsg(`საგანი „${trimmed}“ დაემატა`);
    setTimeout(() => setSubjMsg(''), 3000);
  };

  const handleAudioUpload = async (file: File) => {
    setAudioUploadErr('');
    if (file.size > 19 * 1024 * 1024) {
      setAudioUploadErr('აუდიო ფაილი არ უნდა აღემატებოდეს 19MB-ს.');
      return;
    }
    setAudioUploading(true);
    try {
      const dataUrl = await readAudioAsDataUrl(file);
      let finalUrl = dataUrl;
      try {
        const res = await apiFetch('/api/media/study/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'audio/mpeg',
            dataBase64: dataUrl,
          }),
        });
        const data = await readJsonSafe<{ ok?: boolean; url?: string; error?: string }>(res);
        if (res.ok && data?.url) {
          finalUrl = data.url;
        }
      } catch {
        // Fallback to DataURL
      }
      setListenAudioUrl(finalUrl);
      setListenAudioName(file.name);
    } catch {
      setAudioUploadErr('აუდიო ფაილის წაკითხვა ვერ მოხერხდა.');
    } finally {
      setAudioUploading(false);
    }
  };

  const handleGenerateListeningAi = async () => {
    const source = (listenAiSource.trim() || listenTranscript.trim()).trim();
    if (source.length < 20) {
      setListenAiMsg('შეცდომა: ჩასვი მინიმუმ 20 სიმბოლო ტრანსკრიპტში ან AI ტექსტის ველში.');
      return;
    }
    setListenAiBusy(true);
    setListenAiMsg('');
    try {
      const generated = await geminiGenerateQuiz({
        sourceText: source,
        subjectName: `${selectedSubjMeta?.name || 'English'} — Listening Comprehension`,
        format: 'mc',
        count: Math.min(30, Math.max(1, listenAiCount || 5)),
        track: scopedTrack,
      });
      if (!generated.length) {
        setListenAiMsg('შეცდომა: კითხვების გენერაცია ვერ მოხერხდა. სცადე უფრო ვრცელი ტექსტი.');
        return;
      }
      const mapped: ListeningDraftQ[] = generated.map((g) => {
        const optsList = Array.isArray(g.options) ? g.options.slice(0, 4) : [];
        const padded: [string, string, string, string] = [
          optsList[0] || '',
          optsList[1] || '',
          optsList[2] || '',
          optsList[3] || '',
        ];
        const corrIdx = Math.max(0, padded.indexOf(g.correct_answer || ''));
        return {
          question: g.question || '',
          opts: padded,
          correctIdx: corrIdx,
        };
      });
      setListenDraftQs((prev) => {
        const hasReal = prev.some((p) => p.question.trim() || p.opts.some((o) => o.trim()));
        return hasReal ? [...prev, ...mapped] : mapped;
      });
      setListenAiMsg(`შეიქმნა ${mapped.length} მოსასმენი კითხვა!`);
      setListenAiOpen(false);
    } catch (err: unknown) {
      setListenAiMsg(
        err instanceof Error ? `შეცდომა: ${err.message}` : 'შეცდომა: Gemini AI სერვისთან შეცდომა.'
      );
    } finally {
      setListenAiBusy(false);
    }
  };

  const applyListeningJson = (rawJson: string) => {
    setListenJsonMsg('');
    try {
      const parsed = JSON.parse(rawJson.trim());
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.questions)
        ? parsed.questions
        : null;
      if (!arr || arr.length === 0) {
        setListenJsonMsg('შეცდომა: JSON უნდა შეიცავდეს კითხვების მასივს ([{ question, options, correct_answer }]).');
        return;
      }
      const mapped: ListeningDraftQ[] = [];
      for (const item of arr) {
        if (!item || typeof item.question !== 'string' || !item.question.trim()) continue;
        const optsRaw = Array.isArray(item.options)
          ? item.options.map((x: unknown) => String(x || '').trim()).filter(Boolean)
          : [];
        if (optsRaw.length < 2) continue;
        const padded: [string, string, string, string] = [
          optsRaw[0] || '',
          optsRaw[1] || '',
          optsRaw[2] || '',
          optsRaw[3] || '',
        ];
        let corrIdx = 0;
        if (typeof item.correctIdx === 'number' && item.correctIdx >= 0 && item.correctIdx < 4) {
          corrIdx = item.correctIdx;
        } else if (typeof item.correct_answer === 'string') {
          const found = padded.indexOf(item.correct_answer.trim());
          if (found >= 0) corrIdx = found;
        }
        mapped.push({ question: item.question.trim(), opts: padded, correctIdx: corrIdx });
      }
      if (!mapped.length) {
        setListenJsonMsg('შეცდომა: სწორი ფორმატის მოსასმენი კითხვები ვერ მოიძებნა.');
        return;
      }
      setListenDraftQs((prev) => {
        const hasReal = prev.some((p) => p.question.trim() || p.opts.some((o) => o.trim()));
        return hasReal ? [...prev, ...mapped] : mapped;
      });
      setListenJsonMsg(`ჩაემატა ${mapped.length} კითხვა JSON-იდან!`);
      setListenJsonText('');
      setListenJsonOpen(false);
    } catch {
      setListenJsonMsg('შეცდომა: JSON სინტაქსი არასწორია.');
    }
  };

  const handleStartEditQuestion = (subjKey: string, q: QuestionItem) => {
    setEditingQuestion({ subjKey, qNum: q.num });
    setQSubj(subjKey);
    if (q.semester && scopedSemesters.includes(q.semester)) {
      setQSem(q.semester);
    }
    setQTopic(q.topic || '');
    setQYear(q.year ? String(q.year) : '');
    setQVariant(q.variant || '');
    setStatusMsg('');

    if (q.questionKind === 'listening' || q.audioUrl) {
      setListenTitle(q.listeningTitle || q.topic || '');
      setListenAudioUrl(q.audioUrl || '');
      setListenAudioName(q.audioName || '');
      setListenTranscript(q.audioTranscript || '');
      const opts = q.options || [];
      const padded: [string, string, string, string] = [
        opts[0] || '',
        opts[1] || '',
        opts[2] || '',
        opts[3] || '',
      ];
      const corrIdx = Math.max(0, opts.indexOf(q.correct_answer || ''));
      setListenDraftQs([{ question: q.question, opts: padded, correctIdx: corrIdx }]);
      setActiveModal('listening');
    } else if (q.questionKind === 'text_edit' || (q.incorrectText && q.correctText)) {
      setEditPrompt(q.question || 'იპოვეთ და გაასწორეთ შეცდომები მოცემულ ტექსტში:');
      setIncorrectText(q.incorrectText || '');
      setCorrectText(q.correctText || q.correct_answer || '');
      setTextEditHint(q.textEditHint || '');
      setActiveModal('text_edit');
    } else {
      setQText(q.question || '');
      if (q.answer) {
        setTicketAns(q.answer);
      } else {
        const opts = q.options || [];
        setOpt1(opts[0] || '');
        setOpt2(opts[1] || '');
        setOpt3(opts[2] || '');
        setOpt4(opts[3] || '');
        const corrIdx = Math.max(0, opts.indexOf(q.correct_answer || ''));
        setCorrectIdx(corrIdx);
      }
      setActiveModal('standard');
    }
  };

  const resetQuestionDrafts = () => {
    setEditingQuestion(null);
    setQText('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setOpt4('');
    setTicketAns('');
    setIncorrectText('');
    setCorrectText('');
    setTextEditHint('');
    setListenTitle('');
    setListenAudioUrl('');
    setListenAudioName('');
    setListenTranscript('');
    setListenDraftQs([{ question: '', opts: ['', '', '', ''], correctIdx: 0 }]);
    setStatusMsg('');
  };

  const handleSaveQ = (mode: 'standard' | 'listening' | 'text_edit') => {
    if (!qSubj) {
      setStatusMsg('შეცდომა: ჯერ აირჩიე ან შექმენი საგანი');
      return;
    }
    const sem = qSem || scopedSemesters[0];
    const parsedYear = parseInt(qYear.trim(), 10);
    const yearVal = Number.isFinite(parsedYear) && parsedYear >= 2000 ? parsedYear : undefined;
    const variantVal = qVariant.trim() || undefined;

    if (mode === 'listening') {
      if (!listenAudioUrl.trim()) {
        setStatusMsg('შეცდომა: ჯერ ატვირთე აუდიო ფაილი ან ჩასვი აუდიო ბმული');
        return;
      }
      const validQs = listenDraftQs
        .map((dq) => ({
          question: dq.question.trim(),
          opts: dq.opts.map((o) => o.trim()).filter(Boolean),
          correctIdx: dq.correctIdx,
        }))
        .filter((dq) => dq.question && dq.opts.length >= 2);
      if (!validQs.length) {
        setStatusMsg('შეცდომა: დაამატე მინიმუმ ერთი კითხვა მინიმუმ 2 სავარაუდო პასუხით');
        return;
      }

      if (editingQuestion && onUpdateQuestion) {
        const first = validQs[0];
        const safeIdx = Math.min(first.correctIdx, first.opts.length - 1);
        onUpdateQuestion(editingQuestion.subjKey, editingQuestion.qNum, {
          semester: sem,
          topic: qTopic.trim() || listenTitle.trim() || 'Listening',
          year: yearVal,
          variant: variantVal,
          question: first.question,
          options: first.opts,
          correct_answer: first.opts[safeIdx],
          questionKind: 'listening',
          audioUrl: listenAudioUrl.trim(),
          audioName: listenAudioName.trim() || undefined,
          listeningTitle: listenTitle.trim() || 'Listening Comprehension',
          audioTranscript: listenTranscript.trim() || undefined,
        });
        resetQuestionDrafts();
        setStatusMsg(`მოსასმენი დავალება #${editingQuestion.qNum} განახლდა`);
        return;
      }

      const groupId = 'lst_' + Date.now().toString(36);
      let lastNum = 0;
      validQs.forEach((dq) => {
        const safeIdx = Math.min(dq.correctIdx, dq.opts.length - 1);
        lastNum = onSaveQuestion(qSubj, sem, {
          semester: sem,
          topic: qTopic.trim() || listenTitle.trim() || 'Listening',
          year: yearVal,
          variant: variantVal,
          question: dq.question,
          options: dq.opts,
          correct_answer: dq.opts[safeIdx],
          questionKind: 'listening',
          audioUrl: listenAudioUrl.trim(),
          audioName: listenAudioName.trim() || undefined,
          listeningGroupId: groupId,
          listeningTitle: listenTitle.trim() || 'Listening Comprehension',
          audioTranscript: listenTranscript.trim() || undefined,
        });
      });

      resetQuestionDrafts();
      setStatusMsg(`დაემატა ${validQs.length} მოსასმენი კითხვა (#${lastNum})`);
      return;
    }

    if (mode === 'text_edit') {
      const bad = incorrectText.trim();
      const good = correctText.trim();
      if (!bad || !good) {
        setStatusMsg('შეცდომა: შეავსე როგორც არასწორი, ისე სწორი ტექსტი');
        return;
      }
      const payload: Omit<QuestionItem, 'num'> = {
        semester: sem,
        topic: qTopic.trim() || 'ტექსტის რედაქტირება',
        year: yearVal,
        variant: variantVal,
        question:
          editPrompt.trim() || 'იპოვეთ და გაასწორეთ შეცდომები მოცემულ ტექსტში:',
        correct_answer: good,
        questionKind: 'text_edit',
        incorrectText: bad,
        correctText: good,
        textEditHint: textEditHint.trim() || undefined,
      };
      if (editingQuestion && onUpdateQuestion) {
        onUpdateQuestion(editingQuestion.subjKey, editingQuestion.qNum, payload);
        resetQuestionDrafts();
        setStatusMsg(`ტექსტის რედაქტირება #${editingQuestion.qNum} განახლდა`);
        return;
      }
      const num = onSaveQuestion(qSubj, sem, payload);
      resetQuestionDrafts();
      setStatusMsg(`დაემატა ტექსტის რედაქტირების დავალება (#${num})`);
      return;
    }

    const trimmedQ = qText.trim();
    if (!trimmedQ) {
      setStatusMsg('შეცდომა: შეიყვანე კითხვის ან ბილეთის ტექსტი');
      return;
    }

    if (isTicket) {
      const ans = ticketAns.trim();
      if (!ans) {
        setStatusMsg('შეცდომა: შეიყვანე ბილეთის სწორი პასუხი');
        return;
      }
      const payload: Omit<QuestionItem, 'num'> = {
        semester: sem,
        topic: qTopic.trim() || undefined,
        year: yearVal,
        variant: variantVal,
        question: trimmedQ,
        answer: ans,
        questionKind: 'ticket',
      };
      if (editingQuestion && onUpdateQuestion) {
        onUpdateQuestion(editingQuestion.subjKey, editingQuestion.qNum, payload);
        resetQuestionDrafts();
        setStatusMsg(`ბილეთი #${editingQuestion.qNum} განახლდა`);
        return;
      }
      const num = onSaveQuestion(qSubj, sem, payload);
      resetQuestionDrafts();
      setStatusMsg(`დაემატა ბილეთი (#${num})`);
    } else {
      const opts = [opt1.trim(), opt2.trim(), opt3.trim(), opt4.trim()].filter(Boolean);
      if (opts.length < 2) {
        setStatusMsg('შეცდომა: შეიყვანე მინიმუმ 2 სავარაუდო პასუხი');
        return;
      }
      const safeIdx = Math.min(correctIdx, opts.length - 1);
      const payload: Omit<QuestionItem, 'num'> = {
        semester: sem,
        topic: qTopic.trim() || undefined,
        year: yearVal,
        variant: variantVal,
        question: trimmedQ,
        options: opts,
        correct_answer: opts[safeIdx],
        questionKind: 'mc',
      };
      if (editingQuestion && onUpdateQuestion) {
        onUpdateQuestion(editingQuestion.subjKey, editingQuestion.qNum, payload);
        resetQuestionDrafts();
        setStatusMsg(`ტესტი #${editingQuestion.qNum} განახლდა`);
        return;
      }
      const num = onSaveQuestion(qSubj, sem, payload);
      resetQuestionDrafts();
      setStatusMsg(`დაემატა ტესტი (#${num})`);
    }
  };

  const handleGenerateShare = async () => {
    if (!onCreatePersonalShare) return;
    const keys =
      shareScope === '__ALL__' ? scopedSubjects.map((s) => s.key) : shareScope ? [shareScope] : [];
    if (!keys.length) {
      setShareActionMsg({ ok: false, text: 'ჯერ შექმენი მინიმუმ ერთი საგანი გასაზიარებლად.' });
      return;
    }
    setShareCreating(true);
    setShareActionMsg(null);
    const created = await onCreatePersonalShare(keys, shareTitle.trim() || undefined, {
      publishToCatalog,
      category: catalogCategory.trim() || undefined,
    });
    setShareCreating(false);
    if (created) {
      setCreatedShare(created);
      if (created.warning) {
        setShareActionMsg({ ok: false, text: created.warning });
      } else {
        setShareActionMsg({
          ok: true,
          text: publishToCatalog
            ? `კოდი ${created.shareCode} შეიქმნა და გამოქვეყნდა კატალოგშიც!`
            : `გაზიარების კოდი ${created.shareCode} მზადაა!`,
        });
      }
    }
  };

  const handleImportByCode = async () => {
    if (!onImportShareCode || !shareImportCodeInput.trim()) return;
    setShareImportBusy(true);
    setShareActionMsg(null);
    const res = await onImportShareCode(shareImportCodeInput.trim());
    setShareImportBusy(false);
    setShareActionMsg({ ok: res.ok, text: res.message });
    if (res.ok) setShareImportCodeInput('');
  };

  const handleCopyText = async (val: string, field: 'code' | 'url') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedShareField(field);
      setTimeout(() => setCopiedShareField(null), 1800);
    } catch {
      // ignore
    }
  };

  const sampleJsonString = JSON.stringify(STUDY_JSON_SCHEMA_TEMPLATE, null, 2);
  const ticketJsonString = JSON.stringify(TICKET_JSON_SCHEMA_TEMPLATE, null, 2);

  const totalQuestionsCount = getQuestionsForSubject
    ? scopedSubjects.reduce((sum, s) => sum + getQuestionsForSubject(s.key).length, 0)
    : 0;

  const filteredFilesNotes = scopedMaterials.filter(
    (m) => !filesSearch.trim() || m.title.toLowerCase().includes(filesSearch.trim().toLowerCase())
  );
  const filteredFilesPdfs = scopedPdfs.filter(
    (p) => !filesSearch.trim() || p.name.toLowerCase().includes(filesSearch.trim().toLowerCase())
  );

  const openModalFresh = (modal: Exclude<ActivePopupModal, null>) => {
    setEditingQuestion(null);
    setStatusMsg('');
    setUpNotice('');
    setActiveModal(modal);
  };

  const renderSubjectMetaInputs = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      <div>
        <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
          საგანი
        </label>
        <select
          value={qSubj}
          onChange={(e) => setQSubj(e.target.value)}
          className="ep-select w-full text-xs"
        >
          {scopedSubjects.map((s) => (
            <option key={s.key} value={s.key}>
              {s.icon} {s.name} ({s.semester})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
          სემესტრი / ჯგუფი
        </label>
        <select
          value={qSem}
          onChange={(e) => setQSem(e.target.value)}
          className="ep-select w-full text-xs"
        >
          {scopedSemesters.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
          თემა / კვირა (არასავალდებულო)
        </label>
        <input
          type="text"
          value={qTopic}
          onChange={(e) => setQTopic(e.target.value)}
          placeholder="მაგ: ლექცია 1 / Task 1"
          className="ep-input w-full text-xs"
        />
      </div>
      <div>
        <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
          წელი / ვარიანტი (არასავალდებულო)
        </label>
        <div className="flex gap-1.5">
          <input
            type="number"
            min={2010}
            max={2040}
            value={qYear}
            onChange={(e) => setQYear(e.target.value)}
            placeholder="2026"
            className="ep-input w-20 text-xs tabular-nums"
          />
          <input
            type="text"
            value={qVariant}
            onChange={(e) => setQVariant(e.target.value)}
            placeholder="I ვარიანტი"
            className="ep-input flex-1 text-xs"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div id="view-builder" className="card space-y-5">
      {/* Studio Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-3"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="m-0 text-lg sm:text-xl font-bold font-serif-official">
              {effectiveScope === 'personal'
                ? 'პირადი მასალის ატვირთვა'
                : 'ბაზის მართვა · ბსსა და აბიტურიენტები'}
            </h2>
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}
            >
              {getTrackLabel(scopedTrack)}
            </span>
          </div>
          <p className="m-0 mt-1 text-xs" style={{ color: 'var(--muted)' }}>
            {effectiveScope === 'personal'
              ? 'შექმენი შენი საგნები, ტესტები, კონსპექტები, PDF-ები (Google Drive-ზე) და გააზიარე კოდით.'
              : 'დეველოპერის სამართავი სტუდია საერთო კურსისთვის — აირჩიე სასურველი ფორმა ქვემოთ.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Developer switches strictly between BSSA & Abiturient here (Personal has its own studio!) */}
          {effectiveScope === 'developer' && isAdmin && onSwitchTrack && (
            <div
              className="inline-flex items-center gap-0.5 p-0.5 rounded-lg"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              {(
                [
                  { id: 'bssa', label: 'ბსსა სტუდენტები' },
                  { id: 'abiturient', label: 'აბიტურიენტები' },
                ] as { id: TrackMode; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSwitchTrack(t.id)}
                  className="px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer border-0 transition-colors"
                  style={{
                    background: scopedTrack === t.id ? 'var(--card)' : 'transparent',
                    color: scopedTrack === t.id ? 'var(--text)' : 'var(--muted)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {effectiveScope === 'personal' && onConnectDrive && !driveAuth?.hasToken && (
            <GoogleSignInButton
              loading={driveBusy}
              label="Google Drive"
              onClick={async () => {
                if (driveBusy) return;
                setDriveBusy(true);
                try {
                  await onConnectDrive();
                } catch {
                  // cancelled
                } finally {
                  setDriveBusy(false);
                }
              }}
            />
          )}

          {onOpenSchemaDocs && (
            <button
              type="button"
              onClick={onOpenSchemaDocs}
              className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
            >
              <FileJson size={14} />
              <span>JSON სქემა</span>
            </button>
          )}
        </div>
      </div>

      {/* Developer Publish Bar */}
      {effectiveScope === 'developer' && isAdmin && onPublishGlobalCurriculum && (
        <div
          className="rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <Globe size={17} className="shrink-0 mt-0.5" style={{ color: 'var(--subj-accent)' }} />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold">
                საჯარო სინქრონიზაცია ყველა მომხმარებელთან ({getTrackLabel(scopedTrack)})
              </div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                ცვლილებების შენახვის შემდეგ დააჭირე სინქრონიზაციას, რომ ყველასთან განახლდეს ბაზა.
                {publishedUpdatedAt && (
                  <span className="ml-1.5 font-mono">
                    ბოლო: {new Date(publishedUpdatedAt).toLocaleString('ka-GE')}
                  </span>
                )}
              </div>
              {globalPublishMsg && (
                <div
                  className="text-xs font-semibold mt-1"
                  style={{ color: globalPublishMsg.ok ? 'var(--ok)' : 'var(--bad)' }}
                >
                  {globalPublishMsg.text}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={isPublishingGlobal}
            onClick={async () => {
              const res = await onPublishGlobalCurriculum();
              setGlobalPublishMsg({
                ok: res.ok,
                text: res.ok
                  ? 'ბაზა გამოქვეყნდა ყველასთვის!'
                  : res.error || 'სინქრონიზაცია ვერ მოხერხდა.',
              });
            }}
            className="ep-btn primary ep-oct-btn !py-2 !px-3.5 text-xs font-semibold shrink-0"
          >
            {isPublishingGlobal ? 'იტვირთება...' : 'სინქრონიზაცია ყველასთან'}
          </button>
        </div>
      )}

      {!editable ? (
        <div
          className="rounded-xl p-5 space-y-3"
          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
        >
          <div className="flex items-start gap-3">
            <Lock size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--subj-accent)' }} />
            <div className="space-y-1">
              <div className="font-bold text-sm">
                ბსსა და აბიტურიენტების საერთო ბაზას მართავს მხოლოდ ადმინისტრატორი
              </div>
              <p className="m-0 text-xs" style={{ color: 'var(--muted)' }}>
                საკუთარი ტესტების, კონსპექტებისა და PDF-ების ასატვირთად გამოიყენეთ <b>პირადი ატვირთვა</b>.
              </p>
            </div>
          </div>
          {onSwitchToPersonal && (
            <button
              type="button"
              onClick={onSwitchToPersonal}
              className="ep-btn primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
            >
              <User size={14} />
              <span>პირადი მასალის ატვირთვაზე გადასვლა</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Clean Action Grid (Opens Focused Popup Modals) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => openModalFresh('standard')}
              className="rounded-xl p-3.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                >
                  <PenLine size={16} />
                </span>
                <Plus size={14} style={{ color: 'var(--muted)' }} />
              </div>
              <div className="text-xs sm:text-sm font-bold">ტესტი / ბილეთი</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                4-ვარიანტიანი ტესტი ან ბილეთი პასუხით
              </div>
            </button>

            <button
              type="button"
              onClick={() => openModalFresh('listening')}
              className="rounded-xl p-3.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                >
                  <Headphones size={16} />
                </span>
                <Plus size={14} style={{ color: 'var(--muted)' }} />
              </div>
              <div className="text-xs sm:text-sm font-bold">მოსასმენი (Listening)</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                აუდიო + კითხვები (ხელით, AI ან JSON)
              </div>
            </button>

            <button
              type="button"
              onClick={() => openModalFresh('text_edit')}
              className="rounded-xl p-3.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                >
                  <FileText size={16} />
                </span>
                <Plus size={14} style={{ color: 'var(--muted)' }} />
              </div>
              <div className="text-xs sm:text-sm font-bold">ტექსტის რედაქტირება</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                არასწორი და ეტალონური ტექსტის შედარება
              </div>
            </button>

            {(onAddMaterial || onUploadPdfs) && (
              <button
                type="button"
                onClick={() => openModalFresh('notes_pdf')}
                className="rounded-xl p-3.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                  >
                    <Upload size={16} />
                  </span>
                  <Plus size={14} style={{ color: 'var(--muted)' }} />
                </div>
                <div className="text-xs sm:text-sm font-bold">PDF, კონსპექტი, გრაფი</div>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  {effectiveScope === 'personal'
                    ? 'Google Drive / ლოკალური ატვირთვა'
                    : 'ფოტოები, დიაგრამები და PDF მასალები'}
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => openModalFresh('subjects')}
              className="rounded-xl p-3.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                >
                  <FolderCog size={16} />
                </span>
                <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                  {scopedSubjects.length}
                </span>
              </div>
              <div className="text-xs sm:text-sm font-bold">საგნები და სემესტრები</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                საგნების და სემესტრების შექმნა/მართვა
              </div>
            </button>

            {onOpenAiGenerator && (
              <button
                type="button"
                onClick={() => onOpenAiGenerator(qSubj, null)}
                className="rounded-xl p-3.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                  >
                    <Sparkles size={16} />
                  </span>
                  <span className="text-[10px] font-bold" style={{ color: 'var(--subj-text)' }}>
                    1–60
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-bold">AI ტესტ-გენერატორი</div>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  PDF/ტექსტიდან კითხვებისა და ბილეთების შექმნა
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => openModalFresh('json')}
              className="rounded-xl p-3.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                >
                  <FileJson size={16} />
                </span>
                <Plus size={14} style={{ color: 'var(--muted)' }} />
              </div>
              <div className="text-xs sm:text-sm font-bold">JSON იმპორტ / ექსპორტი</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                ფაილით ჩატვირთვა და სარეზერვო ასლი
              </div>
            </button>

            {effectiveScope === 'personal' && (onCreatePersonalShare || onImportShareCode) && (
              <button
                type="button"
                onClick={() => openModalFresh('share')}
                className="rounded-xl p-3.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                  >
                    <Share2 size={16} />
                  </span>
                  <Link2 size={14} style={{ color: 'var(--muted)' }} />
                </div>
                <div className="text-xs sm:text-sm font-bold">გაზიარება და კატალოგი</div>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  კოდი PS-XXXXXX, მეგობრები და კატალოგი
                </div>
              </button>
            )}
          </div>

          {statusMsg && !activeModal && (
            <div
              className="rounded-lg px-3.5 py-2 text-xs font-semibold"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)', color: 'var(--ok)' }}
            >
              {statusMsg}
            </div>
          )}

          {/* Collapsible Dropdown 1: Subjects & Questions Browser */}
          {getQuestionsForSubject && onDeleteQuestion && (
            <div
              className="rounded-xl overflow-hidden"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <button
                type="button"
                onClick={() => setQuestionsAccordionOpen((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left bg-transparent border-0 cursor-pointer"
                style={{ color: 'var(--text)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Layers size={16} style={{ color: 'var(--subj-accent)' }} />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold">
                      დამატებული საგნები და კითხვები ({scopedSubjects.length} საგანი ·{' '}
                      <span className="tabular-nums">{totalQuestionsCount}</span> დავალება)
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      ჩამოშალე ჩასწორების ან სათითაო წაშლისთვის
                    </div>
                  </div>
                </div>
                {questionsAccordionOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {questionsAccordionOpen && (
                <div
                  className="p-3.5 space-y-2"
                  style={{ borderTop: '1px solid var(--border)' }}
                >
                  {scopedSubjects.length === 0 ? (
                    <div className="text-xs text-center py-4" style={{ color: 'var(--muted)' }}>
                      ამ განყოფილებაში საგნები ჯერ არ არის. დააჭირე „საგნები და სემესტრები“-ს.
                    </div>
                  ) : (
                    scopedSubjects.map((subj) => {
                      const isExpanded = expandedManageSubjKey === subj.key;
                      const subjQuestions = getQuestionsForSubject(subj.key);
                      const searchLower = manageQSearch.trim().toLowerCase();
                      const filteredQs =
                        isExpanded && searchLower
                          ? subjQuestions.filter(
                              (q) =>
                                q.question.toLowerCase().includes(searchLower) ||
                                String(q.num).includes(searchLower) ||
                                (q.topic || '').toLowerCase().includes(searchLower) ||
                                (q.variant || '').toLowerCase().includes(searchLower) ||
                                (q.incorrectText || '').toLowerCase().includes(searchLower)
                            )
                          : subjQuestions;

                      return (
                        <div
                          key={subj.key}
                          className="rounded-xl overflow-hidden"
                          style={{
                            background: 'var(--card)',
                            border: `1px solid ${isExpanded ? 'var(--subj-accent)' : 'var(--border)'}`,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedManageSubjKey(isExpanded ? null : subj.key);
                              setManageQSearch('');
                              setConfirmDeleteQKey(null);
                            }}
                            className="w-full p-3 flex items-center justify-between gap-2 text-left bg-transparent border-0 cursor-pointer"
                            style={{ color: 'var(--text)' }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base shrink-0">{subj.icon}</span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold truncate">
                                  {subj.name}
                                </div>
                                <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                                  {subj.semester} · {subjQuestions.length} დავალება
                                </div>
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold shrink-0">
                              <span>{isExpanded ? 'დახურვა' : 'გაშლა'}</span>
                              {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </span>
                          </button>

                          {isExpanded && (
                            <div
                              className="p-3 pt-2.5 space-y-2"
                              style={{ borderTop: '1px solid var(--border)' }}
                            >
                              <div className="relative">
                                <Search
                                  size={13}
                                  className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                  style={{ color: 'var(--muted)' }}
                                />
                                <input
                                  type="text"
                                  value={manageQSearch}
                                  onChange={(e) => setManageQSearch(e.target.value)}
                                  placeholder="ძებნა ნომრით ან ტექსტით..."
                                  className="ep-input w-full !pl-8 !py-1.5 text-xs min-h-[34px]"
                                />
                              </div>

                              {filteredQs.length === 0 ? (
                                <div className="text-xs py-3 text-center" style={{ color: 'var(--muted)' }}>
                                  დავალებები არ მოიძებნა.
                                </div>
                              ) : (
                                <div className="max-h-[360px] overflow-y-auto nice-scroll space-y-1.5 pr-1">
                                  {filteredQs.map((q) => {
                                    const delKey = `${subj.key}:${q.num}`;
                                    const kindText =
                                      q.questionKind === 'listening' || q.audioUrl
                                        ? 'მოსასმენი'
                                        : q.questionKind === 'text_edit' ||
                                          (q.incorrectText && q.correctText)
                                        ? 'ტექსტის რედაქტირება'
                                        : q.answer
                                        ? 'ბილეთი'
                                        : 'ტესტი';

                                    return (
                                      <div
                                        key={delKey}
                                        className="rounded-lg p-2.5 flex items-start justify-between gap-2.5"
                                        style={{
                                          background: 'var(--card-2)',
                                          border: '1px solid var(--border)',
                                        }}
                                      >
                                        <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                                          <div
                                            className="font-bold tabular-nums flex flex-wrap items-center gap-1.5"
                                            style={{ color: 'var(--subj-text)' }}
                                          >
                                            <span>#{q.num}</span>
                                            <span>· {kindText}</span>
                                            {q.year && <span>· {q.year}</span>}
                                            {q.variant && <span>· {q.variant}</span>}
                                          </div>
                                          <div className="leading-snug font-medium break-words">
                                            {q.incorrectText
                                              ? `${q.question} — ${q.incorrectText.slice(0, 90)}…`
                                              : q.question}
                                          </div>
                                          <div className="text-[11px] truncate flex items-center gap-1" style={{ color: 'var(--ok)' }}>
                                            <Check size={11} className="shrink-0" />
                                            <span className="truncate">
                                              {(q.correctText || q.correct_answer || q.answer || '').slice(0, 110)}
                                            </span>
                                          </div>
                                        </div>

                                        <div className="shrink-0 flex items-center gap-1.5">
                                          {onUpdateQuestion && confirmDeleteQKey !== delKey && (
                                            <button
                                              type="button"
                                              onClick={() => handleStartEditQuestion(subj.key, q)}
                                              className="ep-btn !py-1 !px-2 text-[11px] inline-flex items-center gap-1"
                                              style={{ color: 'var(--subj-text)' }}
                                            >
                                              <Pencil size={12} />
                                              <span>ჩასწორება</span>
                                            </button>
                                          )}
                                          {confirmDeleteQKey === delKey ? (
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  onDeleteQuestion(subj.key, q.num);
                                                  setConfirmDeleteQKey(null);
                                                }}
                                                className="ep-btn danger-btn !py-1 !px-2 text-[11px]"
                                              >
                                                დასტური
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setConfirmDeleteQKey(null)}
                                                className="ep-btn !py-1 !px-2 text-[11px]"
                                              >
                                                არა
                                              </button>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteQKey(delKey)}
                                              className="ep-btn danger-btn !py-1 !px-2 text-[11px] inline-flex items-center gap-1"
                                            >
                                              <Trash2 size={12} />
                                              <span>წაშლა</span>
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Dropdown 2: Uploaded PDFs & Notes */}
          <div
            className="rounded-xl overflow-hidden"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setFilesAccordionOpen((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left bg-transparent border-0 cursor-pointer"
              style={{ color: 'var(--text)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText size={16} style={{ color: 'var(--subj-accent)' }} />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold">
                    ატვირთული PDF-ები და კონსპექტები ({scopedPdfs.length} PDF · {scopedMaterials.length} კონსპექტი)
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    დაათვალიერე ან წაშალე ატვირთული ფაილები
                  </div>
                </div>
              </div>
              {filesAccordionOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {filesAccordionOpen && (
              <div
                className="p-3.5 space-y-3"
                style={{ borderTop: '1px solid var(--border)' }}
              >
                <div className="relative">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--muted)' }}
                  />
                  <input
                    type="text"
                    value={filesSearch}
                    onChange={(e) => setFilesSearch(e.target.value)}
                    placeholder="ძებნა ფაილებში და კონსპექტებში..."
                    className="ep-input w-full !pl-8 !py-1.5 text-xs min-h-[34px]"
                  />
                </div>

                {filteredFilesPdfs.length === 0 && filteredFilesNotes.length === 0 ? (
                  <div className="text-xs text-center py-3" style={{ color: 'var(--muted)' }}>
                    ატვირთული PDF-ები ან კონსპექტები ჯერ არ არის.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="font-bold text-[11px]" style={{ color: 'var(--muted)' }}>
                        PDF ფაილები ({filteredFilesPdfs.length})
                      </div>
                      {filteredFilesPdfs.map((pdf) => (
                        <div
                          key={pdf.id}
                          className="rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                        >
                          <span className="truncate font-semibold">{pdf.name}</span>
                          {onRemovePdf && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingUploadDelete({
                                  kind: 'pdf',
                                  id: pdf.id,
                                  track: scopedTrack,
                                  label: pdf.name,
                                  hasDrive: Boolean(pdf.driveFileId),
                                })
                              }
                              className="ep-btn danger-btn !py-1 !px-2 text-[11px] shrink-0"
                            >
                              წაშლა
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-bold text-[11px]" style={{ color: 'var(--muted)' }}>
                        კონსპექტები ({filteredFilesNotes.length})
                      </div>
                      {filteredFilesNotes.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                        >
                          <span className="truncate font-semibold">{m.title}</span>
                          {onDeleteMaterial && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingUploadDelete({
                                  kind: 'material',
                                  id: m.id,
                                  track: scopedTrack,
                                  label: m.title,
                                  hasDrive: Boolean(
                                    m.driveFileId || m.images?.some((i) => Boolean(i.driveFileId))
                                  ),
                                })
                              }
                              className="ep-btn danger-btn !py-1 !px-2 text-[11px] shrink-0"
                            >
                              წაშლა
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* FOCUSED POPUP MODAL SYSTEM */}
      {editable && activeModal && (
        <div
          className="fixed inset-0 z-[950] flex items-center justify-center p-3 sm:p-5"
          style={{ background: 'rgba(2, 6, 23, 0.72)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setActiveModal(null);
              setEditingQuestion(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="dl-modal-panel w-full max-w-[780px] max-h-[90vh] flex flex-col overflow-hidden"
            style={{
              color: 'var(--text)',
            }}
          >
            {/* Modal Header */}
            <div
              className="dl-modal-header flex items-center justify-between gap-2 px-5 py-3.5 shrink-0"
            >
              <div className="min-w-0">
                <h3 className="m-0 text-sm sm:text-base font-bold truncate">
                  {activeModal === 'standard' &&
                    (editingQuestion
                      ? `დავალება #${editingQuestion.qNum}-ის ჩასწორება`
                      : 'ახალი ტესტი / ბილეთი')}
                  {activeModal === 'listening' &&
                    (editingQuestion
                      ? `მოსასმენი დავალება #${editingQuestion.qNum}-ის ჩასწორება`
                      : 'ახალი მოსასმენი დავალება (Listening)')}
                  {activeModal === 'text_edit' &&
                    (editingQuestion
                      ? `ტექსტის რედაქტირება #${editingQuestion.qNum}`
                      : 'ტექსტის რედაქტირების დავალება')}
                  {activeModal === 'notes_pdf' && 'PDF, კონსპექტი, ფოტო და გრაფი'}
                  {activeModal === 'subjects' && 'საგნების და სემესტრების მართვა'}
                  {activeModal === 'json' && 'JSON იმპორტი და ექსპორტი'}
                  {activeModal === 'share' && 'პირადი მასალის გაზიარება და კატალოგი'}
                </h3>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  მიმართულება: {getTrackLabel(scopedTrack)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  setEditingQuestion(null);
                }}
                className="ep-btn !p-1.5 min-w-[34px] min-h-[34px]"
                aria-label="დახურვა"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto nice-scroll p-5 space-y-4">
              {/* MODAL 1: STANDARD MC / TICKET */}
              {activeModal === 'standard' && (
                <div className="space-y-3.5">
                  {renderSubjectMetaInputs()}

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                      <label className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                        კითხვის / ბილეთის ტექსტი (მხარს უჭერს LaTeX / მატრიცებს `$...$` / `$$...$$`)
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {MATH_SNIPPETS.map((sn) => (
                        <button
                          key={sn.label}
                          type="button"
                          onClick={() => setQText((prev) => (prev ? `${prev} ${sn.latex}` : sn.latex))}
                          className="ep-btn !py-1 !px-2 text-[11px] font-semibold"
                          title={sn.latex}
                        >
                          + {sn.label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      value={qText}
                      onChange={(e) => setQText(e.target.value)}
                      placeholder="ჩაწერე კითხვა ან ფორმულა, მაგ: იპოვეთ $\det \begin{pmatrix} 2 & 1 \\ 3 & 4 \end{pmatrix}$..."
                      className="ep-textarea w-full text-xs sm:text-sm"
                    />
                    {containsMathNotation(qText) && (
                      <div
                        className="mt-1.5 rounded-lg p-2.5 text-xs sm:text-sm"
                        style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                      >
                        <div className="text-[10px] font-bold mb-1" style={{ color: 'var(--subj-text)' }}>
                          მათემატიკური ჩანაწერის ნახვა:
                        </div>
                        <MathText text={qText} />
                      </div>
                    )}
                  </div>

                  {!isTicket ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={opt1}
                          onChange={(e) => setOpt1(e.target.value)}
                          placeholder="ვარიანტი 1"
                          className="ep-input text-xs"
                        />
                        <input
                          type="text"
                          value={opt2}
                          onChange={(e) => setOpt2(e.target.value)}
                          placeholder="ვარიანტი 2"
                          className="ep-input text-xs"
                        />
                        <input
                          type="text"
                          value={opt3}
                          onChange={(e) => setOpt3(e.target.value)}
                          placeholder="ვარიანტი 3"
                          className="ep-input text-xs"
                        />
                        <input
                          type="text"
                          value={opt4}
                          onChange={(e) => setOpt4(e.target.value)}
                          placeholder="ვარიანტი 4"
                          className="ep-input text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>
                          სწორი პასუხი
                        </label>
                        <select
                          value={correctIdx}
                          onChange={(e) => setCorrectIdx(Number(e.target.value))}
                          className="ep-select text-xs"
                        >
                          <option value={0}>ვარიანტი 1</option>
                          <option value={1}>ვარიანტი 2</option>
                          <option value={2}>ვარიანტი 3</option>
                          <option value={3}>ვარიანტი 4</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>
                        ბილეთის სწორი პასუხი
                      </label>
                      <textarea
                        rows={3}
                        value={ticketAns}
                        onChange={(e) => setTicketAns(e.target.value)}
                        placeholder="ჩაწერე სწორი პასუხი..."
                        className="ep-textarea w-full text-xs sm:text-sm"
                      />
                    </div>
                  )}

                  {statusMsg && (
                    <div
                      className="text-xs font-semibold flex items-center gap-1.5"
                      style={{ color: statusMsg.startsWith('შეცდომა:') ? 'var(--bad)' : 'var(--ok)' }}
                    >
                      {statusMsg.startsWith('შეცდომა:') ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                      <span>{statusMsg}</span>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        resetQuestionDrafts();
                      }}
                      className="ep-btn !py-2 !px-3.5 text-xs"
                    >
                      დახურვა
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveQ('standard')}
                      className="ep-btn primary ep-oct-btn !py-2 !px-4 text-xs font-semibold"
                    >
                      {editingQuestion ? 'ცვლილებების შენახვა' : 'დავალების შენახვა'}
                    </button>
                  </div>
                </div>
              )}

              {/* MODAL 2: LISTENING + AI GENERATION + JSON IMPORT */}
              {activeModal === 'listening' && (
                <div className="space-y-3.5">
                  {renderSubjectMetaInputs()}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                        მოსასმენი სავარჯიშოს სათაური
                      </label>
                      <input
                        type="text"
                        value={listenTitle}
                        onChange={(e) => setListenTitle(e.target.value)}
                        placeholder="მაგ: Task 1 · Dialogue at the Library"
                        className="ep-input w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                        აუდიო ფაილი ან ბმული
                      </label>
                      <div className="flex gap-1.5">
                        <label className="ep-btn primary !py-2 !px-3 text-xs cursor-pointer shrink-0 inline-flex items-center gap-1">
                          <Upload size={13} />
                          <span>{audioUploading ? 'იტვირთება...' : 'აუდიო'}</span>
                          <input
                            type="file"
                            accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleAudioUpload(f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          value={listenAudioUrl}
                          onChange={(e) => setListenAudioUrl(e.target.value)}
                          placeholder="https://... ან tts:en:..."
                          className="ep-input flex-1 min-w-0 text-xs"
                        />
                      </div>
                      {listenAudioName && (
                        <div className="text-[11px] mt-1 font-semibold flex items-center gap-1" style={{ color: 'var(--ok)' }}>
                          <Check size={12} />
                          <span>ატვირთულია: {listenAudioName}</span>
                        </div>
                      )}
                      {audioUploadErr && (
                        <div className="text-[11px] mt-1 font-semibold flex items-center gap-1" style={{ color: 'var(--bad)' }}>
                          <AlertTriangle size={12} />
                          <span>{audioUploadErr}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {listenAudioUrl && !listenAudioUrl.startsWith('tts:') && (
                    <audio controls src={listenAudioUrl} className="w-full h-9" />
                  )}

                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                      ტრანსკრიპტი (არასავალდებულო — შეგიძლია გამოიყენო AI კითხვების გენერაციისთვისაც)
                    </label>
                    <textarea
                      rows={3}
                      value={listenTranscript}
                      onChange={(e) => setListenTranscript(e.target.value)}
                      placeholder="ჩასვი მოსასმენი ტექსტის სრული ტრანსკრიპტი..."
                      className="ep-textarea w-full text-xs"
                    />
                  </div>

                  {/* Listening Questions Header + AI + JSON Tools */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-bold">
                      მიბმული ტესტის კითხვები ({listenDraftQs.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setListenAiOpen((v) => !v);
                          setListenJsonOpen(false);
                        }}
                        className={`ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1 ${
                          listenAiOpen ? 'active' : ''
                        }`}
                      >
                        <Sparkles size={12} style={{ color: 'var(--subj-accent)' }} />
                        <span>AI-ით გენერაცია</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setListenJsonOpen((v) => !v);
                          setListenAiOpen(false);
                        }}
                        className={`ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1 ${
                          listenJsonOpen ? 'active' : ''
                        }`}
                      >
                        <FileJson size={12} />
                        <span>JSON-ით ჩასმა</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setListenDraftQs((p) => [
                            ...p,
                            { question: '', opts: ['', '', '', ''], correctIdx: 0 },
                          ])
                        }
                        className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                      >
                        <Plus size={12} />
                        <span>კითხვის დამატება</span>
                      </button>
                    </div>
                  </div>

                  {/* AI Generator Drawer inside Listening */}
                  {listenAiOpen && (
                    <div
                      className="rounded-xl p-3 space-y-2.5"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--subj-accent)' }}
                    >
                      <div className="text-xs font-bold">
                        AI მოსასმენი კითხვების გენერაცია ტრანსკრიპტიდან / ტექსტიდან
                      </div>
                      <textarea
                        rows={3}
                        value={listenAiSource}
                        onChange={(e) => setListenAiSource(e.target.value)}
                        placeholder={
                          listenTranscript.trim()
                            ? 'გამოიყენება ზემოთ შეყვანილი ტრანსკრიპტი (ან ჩასვი დამატებითი ტექსტი აქ)...'
                            : 'ჩასვი მოსასმენი დიალოგის ან აუდიოს ტექსტი (მინ. 20 სიმბოლო)...'
                        }
                        className="ep-textarea w-full text-xs"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span style={{ color: 'var(--muted)' }}>რაოდენობა:</span>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={listenAiCount}
                            onChange={(e) => {
                              const n = parseInt(e.target.value, 10);
                              if (!Number.isNaN(n)) setListenAiCount(Math.min(30, Math.max(1, n)));
                            }}
                            className="ep-input w-16 !py-1 text-xs tabular-nums"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={listenAiBusy}
                          onClick={() => void handleGenerateListeningAi()}
                          className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Sparkles size={13} />
                          <span>{listenAiBusy ? 'იქმნება...' : 'კითხვების გენერაცია'}</span>
                        </button>
                      </div>
                      {listenAiMsg && (
                        <div
                          className="text-xs font-semibold flex items-center gap-1.5"
                          style={{ color: listenAiMsg.startsWith('შეცდომა:') ? 'var(--bad)' : 'var(--ok)' }}
                        >
                          {listenAiMsg.startsWith('შეცდომა:') ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                          <span>{listenAiMsg}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* JSON Paste / Upload Drawer inside Listening */}
                  {listenJsonOpen && (
                    <div
                      className="rounded-xl p-3 space-y-2.5"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--subj-accent)' }}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold">
                          მოსასმენი კითხვების JSON იმპორტი
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setListenJsonText(LISTENING_JSON_EXAMPLE)}
                            className="ep-btn !py-1 !px-2 text-[11px]"
                          >
                            ნიმუშის ჩასმა
                          </button>
                          <label className="ep-btn !py-1 !px-2 text-[11px] cursor-pointer">
                            <span>.json ფაილი</span>
                            <input
                              type="file"
                              accept="application/json,.json"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  const txt = await f.text();
                                  applyListeningJson(txt);
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      <textarea
                        rows={4}
                        value={listenJsonText}
                        onChange={(e) => setListenJsonText(e.target.value)}
                        placeholder={LISTENING_JSON_EXAMPLE}
                        className="ep-textarea w-full text-[11px] font-mono"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="text-xs font-semibold flex items-center gap-1.5"
                          style={{ color: listenJsonMsg.startsWith('შეცდომა:') ? 'var(--bad)' : 'var(--ok)' }}
                        >
                          {listenJsonMsg && (
                            <>
                              {listenJsonMsg.startsWith('შეცდომა:') ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                              <span>{listenJsonMsg}</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={!listenJsonText.trim()}
                          onClick={() => applyListeningJson(listenJsonText)}
                          className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs disabled:opacity-50"
                        >
                          JSON-ის ჩასმა სიაში
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Listening Draft Questions List */}
                  <div className="space-y-2">
                    {listenDraftQs.map((dq, qIdx) => (
                      <div
                        key={qIdx}
                        className="rounded-lg p-3 space-y-2"
                        style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold" style={{ color: 'var(--subj-text)' }}>
                            კითხვა #{qIdx + 1}
                          </span>
                          {listenDraftQs.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setListenDraftQs((p) => p.filter((_, i) => i !== qIdx))
                              }
                              className="ep-btn danger-btn !py-0.5 !px-2 text-[11px]"
                            >
                              წაშლა
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={dq.question}
                          onChange={(e) =>
                            setListenDraftQs((p) =>
                              p.map((x, i) => (i === qIdx ? { ...x, question: e.target.value } : x))
                            )
                          }
                          placeholder="ჩაწერე მოსასმენზე დაფუძნებული კითხვა..."
                          className="ep-input w-full text-xs"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {dq.opts.map((optVal, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-1.5">
                              <input
                                type="radio"
                                name={`listen-correct-${qIdx}`}
                                checked={dq.correctIdx === oIdx}
                                onChange={() =>
                                  setListenDraftQs((p) =>
                                    p.map((x, i) =>
                                      i === qIdx ? { ...x, correctIdx: oIdx } : x
                                    )
                                  )
                                }
                                title="სწორი პასუხი"
                              />
                              <input
                                type="text"
                                value={optVal}
                                onChange={(e) =>
                                  setListenDraftQs((p) =>
                                    p.map((x, i) => {
                                      if (i !== qIdx) return x;
                                      const nextOpts: [string, string, string, string] = [
                                        ...x.opts,
                                      ] as [string, string, string, string];
                                      nextOpts[oIdx] = e.target.value;
                                      return { ...x, opts: nextOpts };
                                    })
                                  )
                                }
                                placeholder={`ვარიანტი ${oIdx + 1}`}
                                className="ep-input flex-1 !py-1.5 text-xs"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {statusMsg && (
                    <div
                      className="text-xs font-semibold flex items-center gap-1.5"
                      style={{ color: statusMsg.startsWith('შეცდომა:') ? 'var(--bad)' : 'var(--ok)' }}
                    >
                      {statusMsg.startsWith('შეცდომა:') ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                      <span>{statusMsg}</span>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        resetQuestionDrafts();
                      }}
                      className="ep-btn !py-2 !px-3.5 text-xs"
                    >
                      დახურვა
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveQ('listening')}
                      className="ep-btn primary ep-oct-btn !py-2 !px-4 text-xs font-semibold"
                    >
                      {editingQuestion ? 'ცვლილებების შენახვა' : 'მოსასმენის შენახვა'}
                    </button>
                  </div>
                </div>
              )}

              {/* MODAL 3: TEXT EDITING */}
              {activeModal === 'text_edit' && (
                <div className="space-y-3.5">
                  {renderSubjectMetaInputs()}

                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                      დავალების ინსტრუქცია
                    </label>
                    <input
                      type="text"
                      value={editPrompt}
                      onChange={(e) => setEditPrompt(e.target.value)}
                      className="ep-input w-full text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1" style={{ color: 'var(--bad)' }}>
                        არასწორი ტექსტი (მოსწავლეს უჩანს)
                      </label>
                      <textarea
                        rows={5}
                        value={incorrectText}
                        onChange={(e) => setIncorrectText(e.target.value)}
                        placeholder="ჩასვი ტექსტი შეცდომებით..."
                        className="ep-textarea w-full text-xs leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1" style={{ color: 'var(--ok)' }}>
                        სწორი ტექსტი (ეტალონი)
                      </label>
                      <textarea
                        rows={5}
                        value={correctText}
                        onChange={(e) => setCorrectText(e.target.value)}
                        placeholder="ჩასვი გასწორებული ტექსტი..."
                        className="ep-textarea w-full text-xs leading-relaxed"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>
                      მინიშნება / განმარტება (არასავალდებულო)
                    </label>
                    <input
                      type="text"
                      value={textEditHint}
                      onChange={(e) => setTextEditHint(e.target.value)}
                      placeholder="მაგ: ყურადღება მიაქციეთ მძიმეებს..."
                      className="ep-input w-full text-xs"
                    />
                  </div>

                  {statusMsg && (
                    <div
                      className="text-xs font-semibold flex items-center gap-1.5"
                      style={{ color: statusMsg.startsWith('შეცდომა:') ? 'var(--bad)' : 'var(--ok)' }}
                    >
                      {statusMsg.startsWith('შეცდომა:') ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                      <span>{statusMsg}</span>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        resetQuestionDrafts();
                      }}
                      className="ep-btn !py-2 !px-3.5 text-xs"
                    >
                      დახურვა
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveQ('text_edit')}
                      className="ep-btn primary ep-oct-btn !py-2 !px-4 text-xs font-semibold"
                    >
                      {editingQuestion ? 'ცვლილებების შენახვა' : 'დავალების შენახვა'}
                    </button>
                  </div>
                </div>
              )}

              {/* MODAL 4: PDF, NOTES, PHOTOS & CHARTS */}
              {activeModal === 'notes_pdf' && (
                <div className="space-y-4">
                  {upNotice && (
                    <div
                      className="rounded-xl px-3.5 py-2 text-xs font-semibold"
                      style={{
                        background: 'var(--subj-soft)',
                        color: 'var(--subj-text)',
                        border: '1px solid var(--subj-accent)',
                      }}
                    >
                      {upNotice}
                    </div>
                  )}

                  {effectiveScope === 'personal' && (
                    <div
                      className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <HardDrive size={15} style={{ color: driveAuth?.hasToken ? 'var(--ok)' : 'var(--subj-accent)' }} />
                        <span className="truncate">
                          {driveAuth?.hasToken
                            ? `Google Drive დაკავშირებულია (${driveAuth.email || 'აქტიური'})`
                            : 'დააკავშირეთ Google Drive პირადი PDF-ების და ფოტოების შესანახად'}
                        </span>
                      </div>
                      {onConnectDrive && !driveAuth?.hasToken && (
                        <GoogleSignInButton
                          loading={driveBusy}
                          label="Google Drive"
                          onClick={async () => {
                            if (driveBusy) return;
                            setDriveBusy(true);
                            try {
                              await onConnectDrive();
                            } catch {
                              // cancelled
                            } finally {
                              setDriveBusy(false);
                            }
                          }}
                        />
                      )}
                    </div>
                  )}

                  {onUploadPdfs && (
                    <div
                      className="rounded-xl p-3.5 space-y-2.5"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="font-bold text-xs sm:text-sm">PDF ფაილის ატვირთვა</div>
                      <div className="flex flex-wrap gap-2 items-center">
                        <select
                          value={upPdfSubj}
                          onChange={(e) => setUpPdfSubj(e.target.value)}
                          className="ep-select text-xs"
                        >
                          {scopedSubjects.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.name} ({s.semester})
                            </option>
                          ))}
                        </select>
                        <select
                          value={upPdfSem}
                          onChange={(e) => setUpPdfSem(e.target.value)}
                          className="ep-select text-xs"
                        >
                          {scopedSemesters.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={upPdfFolder}
                          onChange={(e) => setUpPdfFolder(e.target.value)}
                          placeholder="საქაღალდე / თემა"
                          className="ep-input w-40 text-xs"
                        />
                        <label className="ep-btn primary inline-flex items-center gap-1.5 !py-2 !px-3.5 text-xs cursor-pointer">
                          <Upload size={14} />
                          <span>PDF-ის ატვირთვა</span>
                          <input
                            type="file"
                            accept="application/pdf,.pdf"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) {
                                onUploadPdfs(
                                  e.target.files,
                                  upPdfSubj,
                                  upPdfSem,
                                  upPdfFolder.trim(),
                                  scopedTrack
                                );
                                setUpNotice('PDF ფაილი აიტვირთა.');
                                setTimeout(() => setUpNotice(''), 3000);
                              }
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {onAddMaterial && (
                    <div
                      className="rounded-xl p-3.5 space-y-2.5"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="font-bold text-xs sm:text-sm">კონსპექტი, ფოტოები და გრაფები</div>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={upMatSubj}
                          onChange={(e) => setUpMatSubj(e.target.value)}
                          className="ep-select text-xs"
                        >
                          {scopedSubjects.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.name} ({s.semester})
                            </option>
                          ))}
                        </select>
                        <select
                          value={upMatSem}
                          onChange={(e) => setUpMatSem(e.target.value)}
                          className="ep-select text-xs"
                        >
                          {scopedSemesters.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={upMatTitle}
                          onChange={(e) => setUpMatTitle(e.target.value)}
                          placeholder="მასალის სათაური..."
                          className="ep-input flex-1 min-w-[160px] text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {MATH_SNIPPETS.map((sn) => (
                          <button
                            key={sn.label}
                            type="button"
                            onClick={() => setUpMatBody((prev) => (prev ? `${prev} ${sn.latex}` : sn.latex))}
                            className="ep-btn !py-1 !px-2 text-[11px] font-semibold"
                            title={sn.latex}
                          >
                            + {sn.label}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={3}
                        value={upMatBody}
                        onChange={(e) => setUpMatBody(e.target.value)}
                        placeholder="კონსპექტის ტექსტი, ფორმულა (`$...$`, მატრიცა) ან განმარტება..."
                        className="ep-textarea w-full text-xs"
                      />
                      {containsMathNotation(upMatBody) && (
                        <div
                          className="rounded-lg p-2.5 text-xs"
                          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                        >
                          <div className="text-[10px] font-bold mb-1" style={{ color: 'var(--subj-text)' }}>
                            ფორმულის ნახვა:
                          </div>
                          <MathText text={upMatBody} />
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer">
                          <ImageIcon size={14} />
                          <span>{upImgBusy ? 'იტვირთება...' : 'ფოტოების ატვირთვა'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            multiple
                            className="hidden"
                            onChange={async (e) => {
                              const list = e.target.files;
                              if (!list?.length) return;
                              setUpImgBusy(true);
                              const added: MaterialImageEntry[] = [];
                              for (const file of Array.from(list).slice(0, 6)) {
                                try {
                                  const dataUrl = await readAudioAsDataUrl(file);
                                  let finalUrl = dataUrl;
                                  try {
                                    const res = await apiFetch('/api/media/study/upload', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        fileName: file.name,
                                        mimeType: file.type,
                                        dataBase64: dataUrl,
                                      }),
                                    });
                                    const d = await readJsonSafe<{ url?: string }>(res);
                                    if (res.ok && d?.url) finalUrl = d.url;
                                  } catch {
                                    // fallback
                                  }
                                  added.push({
                                    id:
                                      'img_' +
                                      Date.now().toString(36) +
                                      Math.random().toString(36).slice(2, 5),
                                    url: finalUrl,
                                    caption: file.name.replace(/\.[^.]+$/, ''),
                                  });
                                } catch {
                                  // ignore
                                }
                              }
                              setUpMatImages((p) => [...p, ...added].slice(0, 10));
                              setUpImgBusy(false);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setUpIncludeChart((v) => !v)}
                          className={`ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5 ${
                            upIncludeChart ? 'active' : ''
                          }`}
                        >
                          <BarChart3 size={14} />
                          <span>{upIncludeChart ? 'გრაფის დამალვა' : 'გრაფის მიმაგრება'}</span>
                        </button>
                      </div>

                      {upMatImages.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {upMatImages.map((img) => {
                            const resolved = img.url.startsWith('/api/')
                              ? apiUrl(img.url)
                              : img.url;
                            return (
                              <div
                                key={img.id}
                                className="relative w-20 rounded-lg overflow-hidden border border-[var(--border)]"
                              >
                                <img
                                  src={resolved}
                                  alt={img.caption || ''}
                                  className="w-20 h-14 object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUpMatImages((p) => p.filter((x) => x.id !== img.id))
                                  }
                                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white border-0 text-[10px] cursor-pointer"
                                >
                                  ×
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {upIncludeChart && (
                        <div
                          className="rounded-xl p-3 space-y-2.5"
                          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <select
                              value={upChartType}
                              onChange={(e) => setUpChartType(e.target.value as MaterialChartType)}
                              className="ep-select text-xs"
                            >
                              <option value="bar">სვეტოვანი</option>
                              <option value="line">ხაზოვანი</option>
                              <option value="area">ფართობითი</option>
                              <option value="pie">წრიული</option>
                              <option value="donut">რგოლური</option>
                            </select>
                            <input
                              type="text"
                              value={upChartTitle}
                              onChange={(e) => setUpChartTitle(e.target.value)}
                              placeholder="გრაფის სათაური"
                              className="ep-input text-xs"
                            />
                            <input
                              type="text"
                              value={upChartUnit}
                              onChange={(e) => setUpChartUnit(e.target.value)}
                              placeholder="ერთეული (%)"
                              className="ep-input text-xs"
                            />
                          </div>
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              {upChartPoints.map((pt, idx) => (
                                <div key={idx} className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={pt.label}
                                    onChange={(e) =>
                                      setUpChartPoints((p) =>
                                        p.map((x, i) =>
                                          i === idx ? { ...x, label: e.target.value } : x
                                        )
                                      )
                                    }
                                    className="ep-input flex-1 !py-1 text-xs"
                                  />
                                  <input
                                    type="number"
                                    value={pt.value}
                                    onChange={(e) =>
                                      setUpChartPoints((p) =>
                                        p.map((x, i) =>
                                          i === idx
                                            ? { ...x, value: Number(e.target.value) || 0 }
                                            : x
                                        )
                                      )
                                    }
                                    className="ep-input w-20 !py-1 text-xs tabular-nums"
                                  />
                                </div>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  setUpChartPoints((p) => [
                                    ...p,
                                    {
                                      label: `პუნქტი ${p.length + 1}`,
                                      value: 25,
                                      color: ACCENT_PRESETS[p.length % ACCENT_PRESETS.length],
                                    },
                                  ])
                                }
                                className="ep-btn !py-1 !px-2 text-[11px]"
                              >
                                + მწკრივი
                              </button>
                            </div>
                            <MaterialChartSvg
                              chart={{
                                id: 'builder_chart_prev',
                                title: upChartTitle.trim() || upMatTitle.trim() || 'გრაფის ნიმუში',
                                type: upChartType,
                                unit: upChartUnit.trim() || undefined,
                                data: upChartPoints,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={!upMatSubj || !upMatTitle.trim()}
                        onClick={() => {
                          const charts: MaterialChartSpec[] | undefined = upIncludeChart
                            ? [
                                {
                                  id: 'mchart_' + Date.now().toString(36),
                                  title: upChartTitle.trim() || upMatTitle.trim(),
                                  type: upChartType,
                                  unit: upChartUnit.trim() || undefined,
                                  data: upChartPoints,
                                },
                              ]
                            : undefined;
                          onAddMaterial(upMatSubj, upMatSem, upMatTitle.trim(), upMatBody.trim(), {
                            targetTrack: scopedTrack,
                            images: upMatImages.length ? upMatImages : undefined,
                            charts,
                          });
                          setUpMatTitle('');
                          setUpMatBody('');
                          setUpMatImages([]);
                          setUpIncludeChart(false);
                          setUpNotice('მასალა წარმატებით აიტვირთა.');
                          setTimeout(() => setUpNotice(''), 3000);
                        }}
                        className="ep-btn primary ep-oct-btn inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Upload size={14} />
                        <span>კონსპექტის შენახვა</span>
                      </button>
                    </div>
                  )}

                  {(isAdmin && onOpenLibrary) || onOpenPdfStudio ? (
                    <div className="flex flex-wrap gap-2">
                      {isAdmin && effectiveScope === 'developer' && onOpenLibrary && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveModal(null);
                            onOpenLibrary();
                          }}
                          className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                        >
                          <BookOpen size={13} />
                          <span>ბიბლიოთეკაში წიგნის ატვირთვა</span>
                        </button>
                      )}
                      {onOpenPdfStudio && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveModal(null);
                            onOpenPdfStudio();
                          }}
                          className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                        >
                          <FileText size={13} />
                          <span>PDF რედაქტორი (iLovePDF)</span>
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              {/* MODAL 5: SUBJECTS & SEMESTERS */}
              {activeModal === 'subjects' && (
                <div className="space-y-4">
                  {subjMsg && (
                    <div
                      className="text-xs font-bold px-3 py-2 rounded-lg"
                      style={{
                        background: 'var(--subj-soft)',
                        border: '1px solid var(--subj-accent)',
                        color: 'var(--subj-text)',
                      }}
                    >
                      {subjMsg}
                    </div>
                  )}

                  {/* Semesters */}
                  {(onCreateSemesterDirect || onDeleteSemester) && (
                    <div
                      className="rounded-xl p-3.5 space-y-2.5"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="font-bold text-xs sm:text-sm">სემესტრები / ჯგუფები</div>
                      {onCreateSemesterDirect && (
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={newSemInput}
                            onChange={(e) => setNewSemInput(e.target.value)}
                            placeholder="ახალი სემესტრი (მაგ: VII სემესტრი)"
                            className="ep-input flex-1 min-w-[180px] text-xs"
                          />
                          <button
                            type="button"
                            disabled={!newSemInput.trim()}
                            onClick={() => {
                              if (!newSemInput.trim()) return;
                              onCreateSemesterDirect(newSemInput.trim());
                              setNewSemInput('');
                            }}
                            className="ep-btn primary !py-2 !px-3 text-xs font-semibold disabled:opacity-50"
                          >
                            დამატება
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {scopedSemesters.map((sem) => {
                          const countSubs = scopedSubjects.filter((s) => s.semester === sem).length;
                          const canDelete = Boolean(onDeleteSemester) && scopedSemesters.length > 1;
                          return (
                            <div
                              key={sem}
                              className="rounded-lg p-2.5 flex items-center justify-between gap-2"
                              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{sem}</div>
                                <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                                  {countSubs} საგანი
                                </div>
                              </div>
                              {onDeleteSemester && (
                                <button
                                  type="button"
                                  disabled={!canDelete}
                                  onClick={() => canDelete && onDeleteSemester(sem)}
                                  className="ep-btn danger-btn !py-1 !px-2 text-[11px] disabled:opacity-40"
                                >
                                  წაშლა
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Create New Subject */}
                  <div
                    className="rounded-xl p-3.5 space-y-3"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="font-bold text-xs sm:text-sm">ახალი საგნის შექმნა</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <input
                        type="text"
                        value={newSubjName}
                        onChange={(e) => setNewSubjName(e.target.value)}
                        placeholder="საგნის სახელი (მაგ: ალგორითმები)"
                        className="ep-input w-full"
                      />
                      <select
                        value={newSubjSem}
                        onChange={(e) => setNewSubjSem(e.target.value)}
                        className="ep-select w-full"
                      >
                        {scopedSemesters.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <select
                        value={newSubjType}
                        onChange={(e) => setNewSubjType(e.target.value as SubjectType)}
                        className="ep-select w-full"
                      >
                        <option value="mc">ტესტი (4 ვარიანტი / მოსასმენი / რედაქტირება)</option>
                        <option value="ticket">ბილეთი (კითხვა + პასუხი)</option>
                      </select>
                      <input
                        type="text"
                        value={newSubjTag}
                        onChange={(e) => setNewSubjTag(e.target.value)}
                        placeholder="თეგი / კატეგორია"
                        className="ep-input w-full"
                      />
                    </div>
                    {/* Subject Icon Picker */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        საგნის აიქონი:
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[
                          'book',
                          'math',
                          'microscope',
                          'zap',
                          'history',
                          'it',
                          'biology',
                          'civics',
                          'globe',
                          'chemistry',
                          'palette',
                          'chart',
                          'sparkles',
                          'rocket',
                          'bssa',
                          'shield',
                          'target',
                          'english',
                          'trophy',
                          'compass',
                        ].map((ico) => (
                          <button
                            key={ico}
                            type="button"
                            onClick={() => setNewSubjIcon(ico)}
                            className="w-7 h-7 rounded-lg text-sm flex items-center justify-center cursor-pointer transition-colors"
                            style={{
                              background: newSubjIcon === ico ? 'var(--subj-soft)' : 'var(--card)',
                              color: newSubjIcon === ico ? 'var(--subj-text)' : 'var(--muted)',
                              border: `1.5px solid ${newSubjIcon === ico ? 'var(--subj-accent)' : 'var(--border)'}`,
                            }}
                          >
                            <HudIcon icon={ico} size={14} />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2 items-center flex-wrap">
                      <div className="swatch-row">
                        {ACCENT_PRESETS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            title={hex}
                            onClick={() => setNewSubjColor(hex)}
                            className={`color-swatch ${
                              newSubjColor.toLowerCase() === hex.toLowerCase() ? 'selected' : ''
                            }`}
                            style={{ background: hex }}
                          />
                        ))}
                      </div>
                      <input
                        type="color"
                        value={newSubjColor}
                        onChange={(e) => setNewSubjColor(e.target.value)}
                        className="ep-color"
                      />
                      <span
                        className="badge"
                        style={{ background: soft, borderColor: newSubjColor, color: text }}
                      >
                        ნიმუში
                      </span>
                    </div>
                    <button type="button" onClick={handleCreateSubj} className="ep-btn primary ep-oct-btn text-xs">
                      საგნის დამატება
                    </button>
                  </div>

                  {/* Existing Subjects */}
                  {scopedSubjects.length > 0 && (
                    <div
                      className="rounded-xl p-3.5 space-y-2"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="font-bold text-xs sm:text-sm">არსებული საგნები</div>
                      {scopedSubjects.map((sub) => {
                        const d = subjDrafts[sub.key] || {
                          tag: sub.tag || '',
                          color: sub.color || '#3b6fd8',
                          semester: sub.semester,
                        };
                        return (
                          <div
                            key={sub.key}
                            className="rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2"
                            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                          >
                            <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[180px]">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ background: d.color }}
                              />
                              <strong className="text-xs inline-flex items-center gap-1.5">
                                <HudIcon icon={sub.icon} size={13} />
                                <span>{sub.name}</span>
                              </strong>
                              {onUpdateSubjectStyle && (
                                <>
                                  <select
                                    className="ep-select !py-1 !px-2 text-xs min-h-[30px]"
                                    value={d.semester}
                                    onChange={(e) =>
                                      setSubjDrafts((prev) => ({
                                        ...prev,
                                        [sub.key]: { ...d, semester: e.target.value },
                                      }))
                                    }
                                  >
                                    {scopedSemesters.map((s) => (
                                      <option key={s} value={s}>
                                        {s}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="color"
                                    className="ep-color !w-7 !h-7"
                                    value={d.color}
                                    onChange={(e) =>
                                      setSubjDrafts((prev) => ({
                                        ...prev,
                                        [sub.key]: { ...d, color: e.target.value },
                                      }))
                                    }
                                  />
                                  <button
                                    type="button"
                                    className="ep-btn !py-1 !px-2 text-[11px]"
                                    onClick={() => {
                                      onUpdateSubjectStyle(
                                        sub.key,
                                        d.tag.trim(),
                                        d.color,
                                        d.semester
                                      );
                                      setSubjMsg(`„${sub.name}“ განახლდა`);
                                      setTimeout(() => setSubjMsg(''), 2500);
                                    }}
                                  >
                                    შენახვა
                                  </button>
                                </>
                              )}
                            </div>
                            {onDeleteSubject && (
                              <button
                                type="button"
                                className="ep-btn danger-btn !py-1 !px-2.5 text-[11px]"
                                onClick={() => onDeleteSubject(sub.key)}
                              >
                                წაშლა
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* MODAL 6: JSON IMPORT / EXPORT (DUAL: TESTS MCQ + TICKETS) */}
              {activeModal === 'json' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs" style={{ color: 'var(--muted)' }}>
                      JSON ჩაიტვირთება განყოფილებაში: <b>{getTrackLabel(scopedTrack)}</b>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowSchemaDrawer((v) => (v === 'mc' ? null : 'mc'))}
                        className={`ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5 ${
                          showSchemaDrawer === 'mc' ? 'active' : ''
                        }`}
                      >
                        <Code2 size={13} />
                        <span>ტესტების სქემა</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSchemaDrawer((v) => (v === 'ticket' ? null : 'ticket'))}
                        className={`ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5 ${
                          showSchemaDrawer === 'ticket' ? 'active' : ''
                        }`}
                      >
                        <Code2 size={13} />
                        <span>ბილეთების სქემა</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                      სამიზნე საგანი (ან დატოვე „ახალი საგნის შექმნა ფაილიდან“)
                    </label>
                    <select
                      value={importSubjKey}
                      onChange={(e) => setImportSubjKey(e.target.value)}
                      className="ep-select w-full text-xs"
                    >
                      <option value="">ახალი / ფაილში მითითებული საგანი</option>
                      {scopedSubjects.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.name} [{s.type === 'ticket' ? 'ბილეთები' : '4-პასუხიანი ტესტი'}] · {s.semester}
                        </option>
                      ))}
                    </select>
                  </div>

                  {ioNotice && (
                    <div
                      className="text-xs font-bold px-3 py-2.5 rounded-lg"
                      style={{
                        background: 'var(--card-2)',
                        border: `1px solid ${ioNotice.ok ? 'var(--ok)' : 'var(--bad)'}`,
                        color: ioNotice.ok ? 'var(--ok)' : 'var(--bad)',
                      }}
                    >
                      {ioNotice.text}
                    </div>
                  )}

                  {showSchemaDrawer && (
                    <div
                      className="rounded-xl p-3 space-y-2.5"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="flex flex-wrap gap-1.5 justify-between items-center">
                        <span className="text-xs font-bold inline-flex items-center gap-1.5">
                          {showSchemaDrawer === 'ticket' ? (
                            <Ticket size={14} style={{ color: '#6366f1' }} />
                          ) : (
                            <FlaskConical size={14} style={{ color: 'var(--subj-accent)' }} />
                          )}
                          <span>
                            {showSchemaDrawer === 'ticket'
                              ? 'ბილეთების JSON სქემა (კითხვა + პასუხი)'
                              : '4-პასუხიანი ტესტების JSON სქემა'}
                          </span>
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              downloadJsonFile(
                                showSchemaDrawer === 'ticket'
                                  ? 'tickets_schema_template_v1.json'
                                  : 'study_schema_template_v1.json',
                                showSchemaDrawer === 'ticket'
                                  ? TICKET_JSON_SCHEMA_TEMPLATE
                                  : STUDY_JSON_SCHEMA_TEMPLATE
                              )
                            }
                            className="ep-btn primary !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1"
                          >
                            <Download size={12} />
                            <span>შაბლონი</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(
                                  showSchemaDrawer === 'ticket' ? ticketJsonString : sampleJsonString
                                );
                                setCopiedSchema(showSchemaDrawer);
                                setTimeout(() => setCopiedSchema(null), 1800);
                              } catch {
                                // ignore
                              }
                            }}
                            className="ep-btn !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1"
                          >
                            {copiedSchema === showSchemaDrawer ? <Check size={12} /> : <Copy size={12} />}
                            <span>{copiedSchema === showSchemaDrawer ? 'დაკოპირდა' : 'კოპირება'}</span>
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                        {(showSchemaDrawer === 'ticket'
                          ? TICKET_JSON_SCHEMA_FIELDS
                          : STUDY_JSON_SCHEMA_FIELDS.slice(0, 6)
                        ).map((f) => (
                          <div
                            key={f.field}
                            className="px-2 py-1 rounded-md"
                            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                          >
                            <code className="font-mono font-bold" style={{ color: 'var(--subj-text)' }}>
                              {f.field}
                            </code>{' '}
                            <span style={{ color: 'var(--muted)' }}>— {f.desc}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Two Dedicated JSON Uploaders: 1) 4-Option Tests JSON, 2) Tickets JSON */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Slot 1: 4-Option MCQ Tests JSON */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropDragging(true);
                      }}
                      onDragLeave={() => setDropDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDropDragging(false);
                        const f = e.dataTransfer.files?.[0];
                        if (!f) return;
                        if (f.name.toLowerCase().endsWith('.json') || f.type === 'application/json') {
                          void handleJsonImportFile(f, 'mc');
                        } else if (onOpenAiGenerator) {
                          setActiveModal(null);
                          onOpenAiGenerator(importSubjKey || qSubj, f);
                        }
                      }}
                      className="rounded-xl p-4 flex flex-col justify-between gap-3"
                      style={{
                        background: dropDragging ? 'var(--subj-soft)' : 'var(--card-2)',
                        border: `2px dashed ${dropDragging ? 'var(--subj-accent)' : 'var(--border)'}`,
                      }}
                    >
                      <div className="space-y-1">
                        <div className="text-xs sm:text-sm font-extrabold flex items-center gap-1.5">
                          <FlaskConical size={15} style={{ color: 'var(--subj-accent)' }} />
                          <span>ტესტების JSON (4-პასუხიანი)</span>
                        </div>
                        <div className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                          ამატებს ტესტურ კითხვებს (<code className="font-mono">options</code> +{' '}
                          <code className="font-mono">correct_answer</code>).
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {onImportJson && (
                          <label className="ep-btn primary ep-oct-btn !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer flex-1 justify-center">
                            <Upload size={14} />
                            <span>ტესტების JSON</span>
                            <input
                              type="file"
                              accept="application/json,.json"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleJsonImportFile(f, 'mc');
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            downloadJsonFile('study_schema_template_v1.json', STUDY_JSON_SCHEMA_TEMPLATE)
                          }
                          className="ep-btn !py-2 !px-2.5 text-[11px] inline-flex items-center gap-1"
                          title="ტესტების JSON ნიმუშის ჩამოწერა"
                        >
                          <Download size={13} />
                          <span>ნიმუში</span>
                        </button>
                      </div>
                    </div>

                    {/* Slot 2: Tickets (ბილეთები) JSON */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setTicketDropDragging(true);
                      }}
                      onDragLeave={() => setTicketDropDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setTicketDropDragging(false);
                        const f = e.dataTransfer.files?.[0];
                        if (!f) return;
                        if (f.name.toLowerCase().endsWith('.json') || f.type === 'application/json') {
                          void handleJsonImportFile(f, 'ticket');
                        } else if (onOpenAiGenerator) {
                          setActiveModal(null);
                          onOpenAiGenerator(importSubjKey || qSubj, f);
                        }
                      }}
                      className="rounded-xl p-4 flex flex-col justify-between gap-3"
                      style={{
                        background: ticketDropDragging ? 'var(--subj-soft)' : 'var(--card-2)',
                        border: `2px dashed ${ticketDropDragging ? '#6366f1' : 'var(--border)'}`,
                      }}
                    >
                      <div className="space-y-1">
                        <div className="text-xs sm:text-sm font-extrabold flex items-center gap-1.5">
                          <Ticket size={15} style={{ color: '#6366f1' }} />
                          <span>ბილეთების JSON (კითხვა + პასუხი)</span>
                        </div>
                        <div className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                          ამატებს ღია საგამოცდო ბილეთებს (<code className="font-mono">question</code> +{' '}
                          <code className="font-mono">answer</code>).
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {onImportJson && (
                          <label
                            className="ep-btn ep-oct-btn !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer flex-1 justify-center font-bold"
                            style={{
                              background: '#6366f1',
                              borderColor: '#6366f1',
                              color: '#ffffff',
                            }}
                          >
                            <Upload size={14} />
                            <span>ბილეთების JSON</span>
                            <input
                              type="file"
                              accept="application/json,.json"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleJsonImportFile(f, 'ticket');
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            downloadJsonFile('tickets_schema_template_v1.json', TICKET_JSON_SCHEMA_TEMPLATE)
                          }
                          className="ep-btn !py-2 !px-2.5 text-[11px] inline-flex items-center gap-1"
                          title="ბილეთების JSON ნიმუშის ჩამოწერა"
                        >
                          <Download size={13} />
                          <span>ნიმუში</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {onExportSubjectJson && qSubj && (
                      <button
                        type="button"
                        onClick={() => {
                          onExportSubjectJson(qSubj);
                          showIoMessage(true, `„${selectedSubjMeta?.name || 'საგანი'}“ დაექსპორტდა`);
                        }}
                        className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                      >
                        <Download size={14} />
                        <span>საგნის ექსპორტი</span>
                      </button>
                    )}
                    {onExportAllJson && (
                      <button
                        type="button"
                        onClick={() => {
                          onExportAllJson();
                          showIoMessage(true, 'სრული ბაზა დაექსპორტდა');
                        }}
                        className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                      >
                        <Download size={14} />
                        <span>სრული ბაზის ექსპორტი</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MODAL 7: PERSONAL SHARE & CATALOG */}
              {activeModal === 'share' && (onCreatePersonalShare || onImportShareCode) && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {onCreatePersonalShare && (
                      <div
                        className="rounded-xl p-3.5 space-y-2.5"
                        style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                      >
                        <div className="text-xs font-bold">ჩემი მასალების გაზიარება</div>
                        <select
                          value={shareScope}
                          onChange={(e) => setShareScope(e.target.value)}
                          className="ep-select w-full text-xs !py-2"
                        >
                          <option value="__ALL__">ყველა პირადი საგანი ({scopedSubjects.length})</option>
                          {scopedSubjects.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.name} ({s.semester})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={shareTitle}
                          onChange={(e) => setShareTitle(e.target.value)}
                          placeholder="კრებულის სათაური"
                          className="ep-input w-full text-xs !py-2"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={publishToCatalog}
                            onChange={(e) => setPublishToCatalog(e.target.checked)}
                          />
                          <span>გამოქვეყნდეს საჯარო კატალოგშიც</span>
                        </label>
                        {publishToCatalog && (
                          <input
                            type="text"
                            value={catalogCategory}
                            onChange={(e) => setCatalogCategory(e.target.value)}
                            placeholder="კატეგორია (მაგ: ანატომია)"
                            className="ep-input w-full text-xs !py-1.5"
                          />
                        )}
                        <button
                          type="button"
                          disabled={shareCreating || scopedSubjects.length === 0}
                          onClick={handleGenerateShare}
                          className="ep-btn primary ep-oct-btn !py-2 !px-3.5 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Link2 size={14} />
                          <span>{shareCreating ? 'იქმნება...' : 'კოდის შექმნა'}</span>
                        </button>
                      </div>
                    )}

                    {onImportShareCode && (
                      <div
                        className="rounded-xl p-3.5 space-y-2.5"
                        style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                      >
                        <div className="text-xs font-bold">კრებულის დამატება კოდით</div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={shareImportCodeInput}
                            onChange={(e) => setShareImportCodeInput(e.target.value.toUpperCase())}
                            placeholder="PS-XXXXXX"
                            className="ep-input flex-1 text-xs font-mono uppercase !py-2"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleImportByCode();
                            }}
                          />
                          <button
                            type="button"
                            disabled={shareImportBusy || !shareImportCodeInput.trim()}
                            onClick={handleImportByCode}
                            className="ep-btn primary ep-oct-btn !py-2 !px-3.5 text-xs font-semibold shrink-0"
                          >
                            {shareImportBusy ? '...' : 'დამატება'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {shareActionMsg && (
                    <div
                      className="text-xs font-semibold px-3 py-2 rounded-lg"
                      style={{
                        background: 'var(--card-2)',
                        border: `1px solid ${shareActionMsg.ok ? 'var(--ok)' : 'var(--bad)'}`,
                        color: shareActionMsg.ok ? 'var(--ok)' : 'var(--bad)',
                      }}
                    >
                      {shareActionMsg.text}
                    </div>
                  )}

                  {createdShare && (
                    <div
                      className="rounded-xl p-3.5 space-y-2.5"
                      style={{ background: 'var(--subj-soft)', border: '1px solid var(--subj-accent)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold">{createdShare.title}</div>
                          <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                            {createdShare.questionCount} კითხვა · კოდი:{' '}
                            <strong className="font-mono">{createdShare.shareCode}</strong>
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyText(createdShare.shareCode, 'code')}
                            className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                          >
                            {copiedShareField === 'code' ? <Check size={12} /> : <Copy size={12} />}
                            <span>{copiedShareField === 'code' ? 'დაკოპირდა' : 'კოდი'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyText(createdShare.shareUrl, 'url')}
                            className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                          >
                            {copiedShareField === 'url' ? <Check size={12} /> : <Link2 size={12} />}
                            <span>{copiedShareField === 'url' ? 'დაკოპირდა' : 'ბმული'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {onSendShareToPublicChat && (
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await onSendShareToPublicChat(createdShare);
                              setShareActionMsg({
                                ok,
                                text: ok ? 'გაიგზავნა საერთო ჩატში!' : 'ვერ გაიგზავნა.',
                              });
                            }}
                            className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1"
                          >
                            <MessageSquare size={12} />
                            <span>საერთო ჩატში</span>
                          </button>
                        )}
                        {onSendShareToFriend && friends.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={selectedFriendUid}
                              onChange={(e) => setSelectedFriendUid(e.target.value)}
                              className="ep-select !py-1 !px-2 text-xs"
                            >
                              {friends.map((f) => (
                                <option key={f.uid} value={f.uid}>
                                  {f.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!selectedFriendUid) return;
                                const ok = await onSendShareToFriend(selectedFriendUid, createdShare);
                                setShareActionMsg({
                                  ok,
                                  text: ok ? 'გაიგზავნა მეგობართან!' : 'ვერ გაიგზავნა.',
                                });
                              }}
                              className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                            >
                              <Users size={12} />
                              <span>მეგობართან</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {onImportShareCode && (
                    <div className="pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                      <PublicShareCatalog
                        entries={publicCatalog}
                        loading={publicCatalogLoading}
                        isAdmin={isAdmin}
                        onRefresh={onRefreshPublicCatalog}
                        onImportShare={onImportShareCode}
                        onRemoveEntry={onRemoveCatalogEntry}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingUploadDelete)}
        title={pendingUploadDelete?.kind === 'pdf' ? 'PDF ფაილის წაშლა' : 'მასალის წაშლა'}
        message={
          pendingUploadDelete
            ? pendingUploadDelete.hasDrive
              ? `დარწმუნებული ხართ, რომ გსურთ „${pendingUploadDelete.label}“-ის წაშლა? ეს ფაილი წაიშლება Google Drive-იდანაც.`
              : `დარწმუნებული ხართ, რომ გსურთ „${pendingUploadDelete.label}“-ის წაშლა?`
            : ''
        }
        confirmLabel="წაშლა"
        onConfirm={() => {
          if (!pendingUploadDelete) return;
          if (pendingUploadDelete.kind === 'pdf') {
            onRemovePdf?.(pendingUploadDelete.id, pendingUploadDelete.track);
          } else {
            onDeleteMaterial?.(pendingUploadDelete.id, pendingUploadDelete.track);
          }
          setPendingUploadDelete(null);
        }}
        onCancel={() => setPendingUploadDelete(null)}
      />
    </div>
  );
};
