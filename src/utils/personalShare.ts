import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  CustomSubjectDef,
  MaterialChartSpec,
  MaterialImageEntry,
  MaterialItem,
  PlatformStore,
  PublicShareIndexEntry,
  QuestionItem,
  QuestionKind,
  SubjectType,
  TrackMode,
} from '../types';
import { ABITURIENT_SUBJ_STYLES, DEFAULT_SUBJ_STYLES } from '../data/constants';

export interface PersonalShareMaterial {
  title: string;
  body: string;
  semester?: string;
  images?: MaterialImageEntry[];
  charts?: MaterialChartSpec[];
}

export interface PersonalShareSubject {
  key: string;
  name: string;
  type: SubjectType;
  semester: string;
  tag: string;
  color: string;
  questions: QuestionItem[];
  materials: PersonalShareMaterial[];
}

export interface PersonalShareBundle {
  schemaVersion: 1;
  shareCode?: string;
  title: string;
  authorName: string;
  createdAt: string;
  subjects: PersonalShareSubject[];
}

export type JsonImportKind = 'auto' | 'mc' | 'ticket';

export type ParsedImportResult =
  | { kind: 'share_bundle'; bundle: PersonalShareBundle }
  | {
      kind: 'questions_only';
      subjectMeta?: Partial<CustomSubjectDef>;
      inferredSubjectType?: SubjectType;
      questions: Omit<QuestionItem, 'num'>[];
      materials?: PersonalShareMaterial[];
    }
  | { kind: 'platform_backup'; data: Record<string, unknown> }
  | { kind: 'error'; error: string };

export interface ShareChatSegment {
  type: 'text' | 'share';
  text?: string;
  shareCode?: string;
  title?: string;
  questionCount?: number;
  materialCount?: number;
}

const SHARE_CODE_REGEX = /^PS-[A-Z0-9]{4,10}$/;
const SHARE_MARKER_REGEX = /\[SHARE:(PS-[A-Z0-9]{4,10})\|([^|\]]{1,80})\|(\d+)\|(\d+)\]/g;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_JSON_BYTES = 5 * 1024 * 1024;
const LOCAL_SHARE_PREFIX = 'personal_share_cache_';
const PUBLIC_CATALOG_PATH = '_system/public_shares_index_v1.json';
const PUBLIC_CATALOG_LOCAL_KEY = 'public_shares_catalog_cache_v1';

export const STUDY_JSON_SCHEMA_TEMPLATE: PersonalShareBundle = {
  schemaVersion: 1,
  title: 'ჩემი ტესტების კრებული — ნიმუში',
  authorName: 'სტუდენტი',
  createdAt: '2026-01-01T12:00:00.000Z',
  subjects: [
    {
      key: 'anatomy_intro',
      name: 'ანატომია — ტესტები',
      type: 'mc',
      semester: 'ჩემი საგნები',
      tag: '4-პასუხიანი ტესტები',
      color: '#10b981',
      questions: [
        {
          num: 1,
          topic: 'ძვლოვანი სისტემა',
          semester: 'ჩემი საგნები',
          question: 'რამდენი ძვალია ზრდასრული ადამიანის ჩონჩხში საშუალოდ?',
          options: ['186', '206', '226', '254'],
          correct_answer: '206',
        },
        {
          num: 2,
          topic: 'სისხლის მიმოქცევა',
          semester: 'ჩემი საგნები',
          question: 'რომელი სარქველი მდებარეობს მარცხენა წინაგულსა და მარცხენა პარკუჭს შორის?',
          options: ['სამკარიანი სარქველი', 'მიტრალური სარქველი', 'აორტის სარქველი', 'ფილტვის სარქველი'],
          correct_answer: 'მიტრალური სარქველი',
        },
      ],
      materials: [
        {
          title: 'სწრაფი კონსპექტი — ძვლოვანი სისტემა',
          body: '• ზრდასრულის ჩონჩხი შედგება 206 ძვლისგან.\n• გული ოთხკამერიანია: ორი წინაგული და ორი პარკუჭი.',
          semester: 'ჩემი საგნები',
        },
      ],
    },
  ],
};

export const STUDY_JSON_SCHEMA_FIELDS: { field: string; type: string; desc: string }[] = [
  { field: 'schemaVersion', type: '1', desc: 'სავალდებულო ფორმატის ვერსია (მიუთითე 1)' },
  { field: 'title', type: 'string', desc: 'კრებულის სათაური (მაგ. „ანატომია — კოლოქვიუმი“)' },
  { field: 'subjects[]', type: 'array', desc: 'საგნების მასივი (თითოეული საგანი იქმნება ავტომატურად)' },
  { field: 'subjects[].name', type: 'string', desc: 'საგნის სახელწოდება (სავალდებულო)' },
  { field: 'subjects[].type', type: '"mc"', desc: 'ტესტური კითხვების ტიპი (4 სავარაუდო პასუხი)' },
  { field: 'questions[].question', type: 'string', desc: 'კითხვის ტექსტი (სავალდებულო)' },
  { field: 'questions[].options', type: 'string[]', desc: '4 სავარაუდო პასუხი ტესტისთვის' },
  {
    field: 'questions[].correct_answer',
    type: 'string',
    desc: 'სწორი პასუხის ზუსტი ტექსტი (ან correctIndex: 0..3)',
  },
  { field: 'materials[]', type: '{ title, body }[]', desc: 'არასავალდებულო კონსპექტები და ჩანაწერები' },
];

export const TICKET_JSON_SCHEMA_TEMPLATE: PersonalShareBundle = {
  schemaVersion: 1,
  title: 'ჩემი ბილეთების კრებული — ნიმუში',
  authorName: 'სტუდენტი',
  createdAt: '2026-01-01T12:00:00.000Z',
  subjects: [
    {
      key: 'anatomy_tickets',
      name: 'ანატომია — საგამოცდო ბილეთები',
      type: 'ticket',
      semester: 'ჩემი საგნები',
      tag: 'ბილეთები',
      color: '#6366f1',
      questions: [
        {
          num: 1,
          topic: 'სისხლის მიმოქცევა',
          semester: 'ჩემი საგნები',
          questionKind: 'ticket',
          question: 'ბილეთი #1: ჩამოაყალიბეთ გულის მცირე და დიდი წრის ფუნქცია და გზა.',
          answer:
            'მცირე წრე იწყება მარჯვენა პარკუჭიდან, გაივლის ფილტვებს ჟანგბადით გასამდიდრებლად და ბრუნდება მარცხენა წინაგულში. დიდი წრე იწყება მარცხენა პარკუჭიდან, აორტით ამარაგებს მთელ ორგანიზმს არტერიული სისხლით და ღრუ ვენებით ბრუნდება მარჯვენა წინაგულში.',
        },
        {
          num: 2,
          topic: 'ნერვული სისტემა',
          semester: 'ჩემი საგნები',
          questionKind: 'ticket',
          question: 'ბილეთი #2: რა არის ნეფრონი და რა ეტაპებისგან შედგება შარდის წარმოქმნა?',
          answer:
            'ნეფრონი თირკმლის სტრუქტურული და ფუნქციური ერთეულია. შარდის წარმოქმნა მოიცავს გორგლოვან ფილტრაციას (პირველადი შარდი), მილაკოვან რეაბსორბციას და სეკრეციას.',
        },
      ],
      materials: [],
    },
  ],
};

export const TICKET_JSON_SCHEMA_FIELDS: { field: string; type: string; desc: string }[] = [
  { field: 'subjects[].name', type: 'string', desc: 'ბილეთების საგნის სახელი (სავალდებულო)' },
  { field: 'subjects[].type', type: '"ticket"', desc: 'ბილეთების რეჟიმი (კითხვა + ვრცელი პასუხი)' },
  { field: 'questions[].question', type: 'string', desc: 'ბილეთის კითხვა ან პირობა (სავალდებულო)' },
  { field: 'questions[].answer', type: 'string', desc: 'ბილეთის სრული პასუხი / განმარტება (სავალდებულო)' },
  { field: 'questions[].topic', type: 'string', desc: 'თემა ან თავი (არასავალდებულო)' },
  { field: '[{ question, answer }]', type: 'array', desc: 'ან პირდაპირი მასივი საგნის გარეშე' },
];

function sanitizeJsonValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      clean[k] = sanitizeJsonValue(v);
    }
    return clean as T;
  }
  return value;
}

function safeJsonParse(rawText: string): unknown {
  if (new Blob([rawText]).size > MAX_JSON_BYTES) {
    throw new Error('JSON ფაილი ძალიან დიდია (მაქსიმუმ 5 MB).');
  }
  const parsed = JSON.parse(rawText);
  return sanitizeJsonValue(parsed);
}

function cleanColor(input: unknown, fallback = '#10b981'): string {
  if (typeof input === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(input.trim())) {
    return input.trim();
  }
  return fallback;
}

function normalizeQuestionList(
  rawList: unknown[],
  fallbackSemester: string,
  importKind: JsonImportKind = 'auto'
): QuestionItem[] {
  const out: QuestionItem[] = [];
  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const qObj = item as Record<string, unknown>;
    const qText = String(qObj.question || qObj.text || qObj.prompt || '').trim();
    if (!qText) return;

    const rawOptions = Array.isArray(qObj.options)
      ? qObj.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 8)
      : undefined;

    let correctAnswer =
      typeof qObj.correct_answer === 'string'
        ? qObj.correct_answer.trim()
        : typeof qObj.correctAnswer === 'string'
        ? qObj.correctAnswer.trim()
        : undefined;

    if (!correctAnswer && rawOptions && rawOptions.length > 0) {
      const idxRaw = qObj.correctIndex ?? qObj.correct_index;
      if (typeof idxRaw === 'number' && Number.isInteger(idxRaw) && rawOptions[idxRaw]) {
        correctAnswer = rawOptions[idxRaw];
      }
    }

    if (rawOptions && rawOptions.length >= 2 && (!correctAnswer || !rawOptions.includes(correctAnswer))) {
      correctAnswer = rawOptions[0];
    }

    const ticketAnswer =
      typeof qObj.answer === 'string'
        ? qObj.answer.trim()
        : typeof qObj.ticket_answer === 'string'
        ? qObj.ticket_answer.trim()
        : typeof qObj.ticketAnswer === 'string'
        ? qObj.ticketAnswer.trim()
        : typeof qObj.solution === 'string'
        ? qObj.solution.trim()
        : typeof qObj.explanation === 'string'
        ? qObj.explanation.trim()
        : !rawOptions?.length && typeof qObj.correct_answer === 'string'
        ? qObj.correct_answer.trim()
        : undefined;

    const incorrectText =
      typeof qObj.incorrectText === 'string' ? qObj.incorrectText.trim().slice(0, 6000) : undefined;
    const correctText =
      typeof qObj.correctText === 'string' ? qObj.correctText.trim().slice(0, 6000) : undefined;
    const textEditHint =
      typeof qObj.textEditHint === 'string' ? qObj.textEditHint.trim().slice(0, 800) : undefined;

    const audioUrl =
      typeof qObj.audioUrl === 'string' && qObj.audioUrl.trim()
        ? qObj.audioUrl.trim().slice(0, 2000)
        : undefined;
    const audioName =
      typeof qObj.audioName === 'string' ? qObj.audioName.trim().slice(0, 160) : undefined;
    const listeningGroupId =
      typeof qObj.listeningGroupId === 'string'
        ? qObj.listeningGroupId.trim().slice(0, 100)
        : undefined;
    const listeningTitle =
      typeof qObj.listeningTitle === 'string'
        ? qObj.listeningTitle.trim().slice(0, 200)
        : undefined;
    const audioTranscript =
      typeof qObj.audioTranscript === 'string'
        ? qObj.audioTranscript.trim().slice(0, 6000)
        : undefined;

    const rawKind = typeof qObj.questionKind === 'string' ? qObj.questionKind : '';
    let questionKind: QuestionKind | undefined =
      rawKind === 'text_edit' || (incorrectText && correctText)
        ? 'text_edit'
        : rawKind === 'listening' || audioUrl
        ? 'listening'
        : rawKind === 'ticket'
        ? 'ticket'
        : rawKind === 'mc'
        ? 'mc'
        : undefined;

    const isTextEditValid = Boolean(incorrectText && correctText);
    const hasMcOptions = Boolean(rawOptions && rawOptions.length >= 2);

    if (importKind === 'mc') {
      if (!hasMcOptions && !isTextEditValid) return;
      if (!questionKind) questionKind = 'mc';
    } else if (importKind === 'ticket') {
      if (!ticketAnswer) return;
      questionKind = 'ticket';
    } else {
      if (!hasMcOptions && !ticketAnswer && !isTextEditValid) {
        return;
      }
    }

    const parsedYear = Number(qObj.year);
    const year = Number.isFinite(parsedYear) && parsedYear >= 1990 && parsedYear <= 2100 ? Math.floor(parsedYear) : undefined;
    const variant =
      typeof qObj.variant === 'string' && qObj.variant.trim()
        ? qObj.variant.trim().slice(0, 60)
        : undefined;

    out.push({
      num: typeof qObj.num === 'number' && qObj.num > 0 ? Math.floor(qObj.num) : idx + 1,
      topic: typeof qObj.topic === 'string' ? qObj.topic.trim().slice(0, 100) : undefined,
      semester:
        typeof qObj.semester === 'string' && qObj.semester.trim()
          ? qObj.semester.trim().slice(0, 60)
          : fallbackSemester,
      ...(year ? { year } : {}),
      ...(variant ? { variant } : {}),
      ...(questionKind ? { questionKind } : {}),
      question: qText.slice(0, 2000),
      ...(importKind !== 'ticket' && rawOptions && rawOptions.length >= 2
        ? { options: rawOptions, correct_answer: correctAnswer }
        : {}),
      ...(ticketAnswer ? { answer: ticketAnswer.slice(0, 4000) } : {}),
      ...(audioUrl && importKind !== 'ticket' ? { audioUrl } : {}),
      ...(audioName && importKind !== 'ticket' ? { audioName } : {}),
      ...(listeningGroupId && importKind !== 'ticket' ? { listeningGroupId } : {}),
      ...(listeningTitle && importKind !== 'ticket' ? { listeningTitle } : {}),
      ...(audioTranscript && importKind !== 'ticket' ? { audioTranscript } : {}),
      ...(incorrectText && importKind !== 'ticket' ? { incorrectText } : {}),
      ...(correctText && importKind !== 'ticket' ? { correctText } : {}),
      ...(textEditHint && importKind !== 'ticket' ? { textEditHint } : {}),
    });
  });
  return out;
}

function normalizeMaterialList(rawList: unknown[], fallbackSemester: string): PersonalShareMaterial[] {
  const out: PersonalShareMaterial[] = [];
  rawList.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const m = item as Record<string, unknown>;
    const title = String(m.title || '').trim();
    const body = String(m.body || m.content || m.text || '').trim();
    if (!title && !body) return;
    out.push({
      title: (title || 'სასწავლო მასალა').slice(0, 160),
      body: body.slice(0, 12000),
      semester:
        typeof m.semester === 'string' && m.semester.trim()
          ? m.semester.trim().slice(0, 60)
          : fallbackSemester,
      ...(Array.isArray(m.images) ? { images: m.images as MaterialImageEntry[] } : {}),
      ...(Array.isArray(m.charts) ? { charts: m.charts as MaterialChartSpec[] } : {}),
    });
  });
  return out;
}

export function parseAndValidateImportJson(
  rawText: string,
  importKind: JsonImportKind = 'auto'
): ParsedImportResult {
  try {
    const parsed = safeJsonParse(rawText);

    // Case 1: Array of questions directly
    if (Array.isArray(parsed)) {
      const normalized = normalizeQuestionList(parsed, 'ჩემი საგნები', importKind);
      if (normalized.length === 0) {
        return {
          kind: 'error',
          error:
            importKind === 'ticket'
              ? 'ბილეთების JSON მასივში ვალიდური ბილეთები ვერ მოიძებნა. თითოეულ ბილეთს უნდა ჰქონდეს question და answer.'
              : importKind === 'mc'
              ? '4-პასუხიანი ტესტების JSON მასივში ვალიდური კითხვები ვერ მოიძებნა. თითოეულ კითხვას უნდა ჰქონდეს question, options და correct_answer.'
              : 'JSON მასივში ვალიდური კითხვები ვერ მოიძებნა. თითოეულ კითხვას უნდა ჰქონდეს question და options/correct_answer ან answer.',
        };
      }
      const inferredSubjectType: SubjectType =
        importKind === 'ticket'
          ? 'ticket'
          : importKind === 'mc'
          ? 'mc'
          : normalized.every((q) => !q.options?.length && !q.incorrectText)
          ? 'ticket'
          : 'mc';
      return {
        kind: 'questions_only',
        inferredSubjectType,
        questions: normalized.map(({ num: _omit, ...rest }) => rest),
      };
    }

    if (!parsed || typeof parsed !== 'object') {
      return { kind: 'error', error: 'JSON ფაილის სტრუქტურა არასწორია.' };
    }

    const obj = parsed as Record<string, unknown>;

    // Case 2: Study Share Bundle v1 (subjects array)
    if (Array.isArray(obj.subjects)) {
      const subjects: PersonalShareSubject[] = [];
      for (const rawSub of obj.subjects) {
        if (!rawSub || typeof rawSub !== 'object') continue;
        const s = rawSub as Record<string, unknown>;
        const name = String(s.name || '').trim();
        if (!name) continue;
        const sem = String(s.semester || 'ჩემი საგნები').trim() || 'ჩემი საგნები';
        const qList = Array.isArray(s.questions) ? normalizeQuestionList(s.questions, sem, importKind) : [];
        const mList = Array.isArray(s.materials) ? normalizeMaterialList(s.materials, sem) : [];
        if (qList.length === 0 && (importKind !== 'auto' || mList.length === 0)) continue;

        const inferredType: SubjectType =
          importKind === 'ticket'
            ? 'ticket'
            : importKind === 'mc'
            ? 'mc'
            : s.type === 'ticket' || (s.type !== 'mc' && qList.every((q) => !q.options?.length))
            ? 'ticket'
            : 'mc';

        subjects.push({
          key: String(s.key || '').trim() || `sub_${subjects.length + 1}`,
          name: name.slice(0, 90),
          type: inferredType,
          semester: sem.slice(0, 60),
          tag: String(s.tag || (inferredType === 'ticket' ? 'ბილეთები' : 'გაზიარებული'))
            .trim()
            .slice(0, 50),
          color: cleanColor(s.color, inferredType === 'ticket' ? '#6366f1' : '#10b981'),
          questions: qList,
          materials: mList,
        });
      }

      if (subjects.length === 0) {
        return {
          kind: 'error',
          error:
            importKind === 'ticket'
              ? 'subjects მასივში ბილეთები ვერ მოიძებნა. შეამოწმე, რომ კითხვებს ჰქონდეს question და answer.'
              : importKind === 'mc'
              ? 'subjects მასივში 4-პასუხიანი ტესტები ვერ მოიძებნა. შეამოწმე options და correct_answer ველები.'
              : 'subjects მასივში ვერ მოიძებნა საგანი ვალიდური კითხვებით ან კონსპექტებით. შეამოწმე JSON სქემა.',
        };
      }

      return {
        kind: 'share_bundle',
        bundle: {
          schemaVersion: 1,
          shareCode:
            typeof obj.shareCode === 'string' && SHARE_CODE_REGEX.test(obj.shareCode.trim())
              ? obj.shareCode.trim()
              : undefined,
          title: String(obj.title || subjects[0].name).trim().slice(0, 90),
          authorName: String(obj.authorName || 'სტუდენტი').trim().slice(0, 60),
          createdAt:
            typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
          subjects,
        },
      };
    }

    // Case 3: Single subject + questions object { subject?, questions: [...], materials? }
    if (Array.isArray(obj.questions)) {
      const subObj =
        obj.subject && typeof obj.subject === 'object'
          ? (obj.subject as Record<string, unknown>)
          : null;
      const sem = subObj && typeof subObj.semester === 'string' ? subObj.semester.trim() : 'ჩემი საგნები';
      const qList = normalizeQuestionList(obj.questions, sem, importKind);
      const mList = Array.isArray(obj.materials) ? normalizeMaterialList(obj.materials, sem) : [];

      if (qList.length === 0) {
        return {
          kind: 'error',
          error:
            importKind === 'ticket'
              ? 'ბილეთების questions მასივი ცარიელია ან ბილეთებს აკლია question და answer.'
              : importKind === 'mc'
              ? 'ტესტების questions მასივი ცარიელია ან კითხვებს აკლია options და correct_answer.'
              : 'questions მასივი ცარიელია ან კითხვებს აკლია სავალდებულო ველები (question, options/answer).',
        };
      }

      const inferredSubjType: SubjectType =
        importKind === 'ticket'
          ? 'ticket'
          : importKind === 'mc'
          ? 'mc'
          : subObj?.type === 'ticket' || qList.every((q) => !q.options?.length && !q.incorrectText)
          ? 'ticket'
          : 'mc';

      if (subObj && typeof subObj.name === 'string' && subObj.name.trim()) {
        return {
          kind: 'share_bundle',
          bundle: {
            schemaVersion: 1,
            title: String(obj.title || subObj.name).trim().slice(0, 90),
            authorName: String(obj.authorName || 'სტუდენტი').trim().slice(0, 60),
            createdAt: new Date().toISOString(),
            subjects: [
              {
                key: String(subObj.key || 'imported_sub').trim(),
                name: subObj.name.trim().slice(0, 90),
                type: inferredSubjType,
                semester: sem,
                tag: String(subObj.tag || (inferredSubjType === 'ticket' ? 'ბილეთები' : 'JSON იმპორტი'))
                  .trim()
                  .slice(0, 50),
                color: cleanColor(subObj.color, inferredSubjType === 'ticket' ? '#6366f1' : '#10b981'),
                questions: qList,
                materials: mList,
              },
            ],
          },
        };
      }

      return {
        kind: 'questions_only',
        inferredSubjectType: inferredSubjType,
        questions: qList.map(({ num: _omit, ...rest }) => rest),
        materials: mList,
      };
    }

    // Case 4: Platform Full Backup JSON
    if (
      Array.isArray(obj.semesters) ||
      typeof obj.customSubjects === 'object' ||
      typeof obj.personalCustomSubjects === 'object' ||
      typeof obj.bySubject === 'object'
    ) {
      return { kind: 'platform_backup', data: obj };
    }

    return {
      kind: 'error',
      error:
        'უცნობი JSON ფორმატი. გამოიყენე „JSON სქემის“ შაბლონი (schemaVersion + subjects) ან კითხვების მასივი.',
    };
  } catch (err) {
    return {
      kind: 'error',
      error: err instanceof Error ? `JSON წაკითხვის შეცდომა: ${err.message}` : 'ფაილი არ არის ვალიდური JSON.',
    };
  }
}

export function buildPersonalShareBundle(
  store: PlatformStore,
  subjectKeys: string[],
  authorName: string,
  customTitle?: string
): PersonalShareBundle {
  const customSubs = store.personalCustomSubjects || {};
  const customQs = store.personalCustomQuestions || {};
  const customMats = store.personalCustomMaterials || [];

  const keys = subjectKeys.filter((k) => Boolean(customSubs[k]));
  const subjects: PersonalShareSubject[] = keys.map((k) => {
    const def = customSubs[k];
    const qs = (customQs[k] || []).map((q, idx) => ({ ...q, num: idx + 1 }));
    const mats = customMats
      .filter((m) => m.subj === k)
      .map((m) => ({
        title: m.title,
        body: m.body,
        semester: m.semester || def.semester,
      }));
    return {
      key: k,
      name: def.name,
      type: def.type || 'mc',
      semester: def.semester || 'ჩემი საგნები',
      tag: def.tag || 'გაზიარებული',
      color: def.color || '#10b981',
      questions: qs,
      materials: mats,
    };
  });

  const defaultTitle =
    subjects.length === 1
      ? subjects[0].name
      : `${authorName || 'პირადი'} — ${subjects.length} საგანი`;

  return {
    schemaVersion: 1,
    title: (customTitle || defaultTitle).trim().slice(0, 90),
    authorName: (authorName || 'სტუდენტი').trim().slice(0, 60),
    createdAt: new Date().toISOString(),
    subjects,
  };
}

export function mergeShareBundleIntoTrackStore(
  store: PlatformStore,
  bundle: PersonalShareBundle,
  targetTrack: TrackMode,
  fallbackSubjectKey?: string
): {
  nextStore: PlatformStore;
  addedSubjects: number;
  addedQuestions: number;
  addedMaterials: number;
  firstSubjectKey: string | null;
} {
  if (targetTrack === 'personal') {
    return mergeShareBundleIntoPersonalStore(store, bundle);
  }

  const isAbit = targetTrack === 'abiturient';
  const semesters = isAbit
    ? [...(store.abiturientSemesters || ['ძირითადი საგნები', 'არჩევითი საგნები'])]
    : [...(store.semesters || ['I სემესტრი', 'II სემესტრი'])];
  const customSubjects = isAbit
    ? { ...(store.abiturientCustomSubjects || {}) }
    : { ...(store.customSubjects || {}) };
  const customQuestions = isAbit
    ? { ...(store.abiturientCustomQuestions || {}) }
    : { ...(store.customQuestions || {}) };
  const customMaterials = isAbit
    ? [...(store.abiturientCustomMaterials || [])]
    : [...(store.customMaterials || [])];
  const builtinStyles = isAbit ? ABITURIENT_SUBJ_STYLES : DEFAULT_SUBJ_STYLES;
  const bySubject = { ...store.bySubject };

  let addedSubjects = 0;
  let addedQuestions = 0;
  let addedMaterials = 0;
  let firstSubjectKey: string | null = null;

  for (const incoming of bundle.subjects) {
    const sem = incoming.semester?.trim() || semesters[0] || (isAbit ? 'ძირითადი საგნები' : 'I სემესტრი');
    if (!semesters.includes(sem)) {
      semesters.push(sem);
    }

    // Match builtin key, existing custom subject key/name, or fallbackSubjectKey
    let targetKey: string | undefined;
    if (builtinStyles[incoming.key]) {
      targetKey = incoming.key;
    } else {
      const matchedBuiltin = Object.keys(builtinStyles).find(
        (k) => builtinStyles[k].name.trim().toLowerCase() === incoming.name.trim().toLowerCase()
      );
      if (matchedBuiltin) {
        targetKey = matchedBuiltin;
      } else if (customSubjects[incoming.key]) {
        targetKey = incoming.key;
      } else {
        targetKey = Object.keys(customSubjects).find(
          (k) => customSubjects[k].name.trim().toLowerCase() === incoming.name.trim().toLowerCase()
        );
      }
    }

    if (!targetKey && fallbackSubjectKey && (builtinStyles[fallbackSubjectKey] || customSubjects[fallbackSubjectKey])) {
      targetKey = fallbackSubjectKey;
    }

    if (!targetKey) {
      const slugBase =
        incoming.key
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 20) || 'imp_sub';
      let candidate = `${slugBase}_${Date.now().toString(36).slice(-4)}`;
      while (customSubjects[candidate] || builtinStyles[candidate]) {
        candidate = `${slugBase}_${Math.random().toString(36).slice(2, 6)}`;
      }
      targetKey = candidate;
      customSubjects[targetKey] = {
        name: incoming.name,
        semester: sem,
        type: incoming.type || 'mc',
        tag: incoming.tag || 'JSON იმპორტი',
        color: cleanColor(incoming.color, isAbit ? '#8b5cf6' : '#38bdf8'),
        track: targetTrack,
      };
      addedSubjects += 1;
    }

    if (!firstSubjectKey) firstSubjectKey = targetKey;
    if (!bySubject[targetKey]) {
      bySubject[targetKey] = { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 };
    }

    const existingQs = [...(customQuestions[targetKey] || [])];
    const existingQSet = new Set(existingQs.map((q) => q.question.trim().toLowerCase()));
    let nextNum = existingQs.reduce((max, q) => Math.max(max, q.num || 0), 0) + 1;
    if (builtinStyles[targetKey]) {
      // offset past builtin question count to avoid num collisions
      nextNum = Math.max(nextNum, 100 + existingQs.length + 1);
    }

    for (const q of incoming.questions) {
      const normalizedText = q.question.trim().toLowerCase();
      if (!normalizedText || existingQSet.has(normalizedText)) continue;
      existingQSet.add(normalizedText);
      existingQs.push({
        ...q,
        num: nextNum++,
        semester: q.semester || sem,
      });
      addedQuestions += 1;
    }
    customQuestions[targetKey] = existingQs;

    const existingMatSet = new Set(
      customMaterials
        .filter((m) => m.subj === targetKey)
        .map((m) => `${m.title.trim().toLowerCase()}::${m.body.trim().slice(0, 40)}`)
    );

    for (const mat of incoming.materials) {
      const sig = `${mat.title.trim().toLowerCase()}::${mat.body.trim().slice(0, 40)}`;
      if (existingMatSet.has(sig)) continue;
      existingMatSet.add(sig);
      customMaterials.unshift({
        id: `tmat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        subj: targetKey,
        semester: mat.semester || sem,
        builtin: false,
        title: mat.title,
        body: mat.body,
        track: targetTrack,
        ...(mat.images ? { images: mat.images } : {}),
        ...(mat.charts ? { charts: mat.charts } : {}),
      });
      addedMaterials += 1;
    }
  }

  return {
    nextStore: isAbit
      ? {
          ...store,
          abiturientSemesters: semesters,
          abiturientCustomSubjects: customSubjects,
          abiturientCustomQuestions: customQuestions,
          abiturientCustomMaterials: customMaterials,
          bySubject,
        }
      : {
          ...store,
          semesters,
          customSubjects,
          customQuestions,
          customMaterials,
          bySubject,
        },
    addedSubjects,
    addedQuestions,
    addedMaterials,
    firstSubjectKey,
  };
}

export function mergeShareBundleIntoPersonalStore(
  store: PlatformStore,
  bundle: PersonalShareBundle
): {
  nextStore: PlatformStore;
  addedSubjects: number;
  addedQuestions: number;
  addedMaterials: number;
  firstSubjectKey: string | null;
} {
  const semesters = [...(store.personalSemesters || ['ჩემი საგნები', 'პირადი ბილეთები'])];
  const customSubjects = { ...(store.personalCustomSubjects || {}) };
  const customQuestions = { ...(store.personalCustomQuestions || {}) };
  const customMaterials = [...(store.personalCustomMaterials || [])];
  const bySubject = { ...store.bySubject };

  let addedSubjects = 0;
  let addedQuestions = 0;
  let addedMaterials = 0;
  let firstSubjectKey: string | null = null;

  for (const incoming of bundle.subjects) {
    const sem = incoming.semester?.trim() || semesters[0] || 'ჩემი საგნები';
    if (!semesters.includes(sem)) {
      semesters.push(sem);
    }

    // Check if an identical named personal subject already exists; otherwise create unique key
    let targetKey = Object.keys(customSubjects).find(
      (k) => customSubjects[k].name.trim().toLowerCase() === incoming.name.trim().toLowerCase()
    );

    if (!targetKey) {
      const slugBase = incoming.key
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 20) || 'shared_sub';
      let candidate = `ps_${slugBase}_${Date.now().toString(36).slice(-4)}`;
      while (customSubjects[candidate]) {
        candidate = `ps_${slugBase}_${Math.random().toString(36).slice(2, 6)}`;
      }
      targetKey = candidate;
      customSubjects[targetKey] = {
        name: incoming.name,
        semester: sem,
        type: incoming.type || 'mc',
        tag: incoming.tag || `ავტორი: ${bundle.authorName}`,
        color: cleanColor(incoming.color, '#10b981'),
        track: 'personal',
      };
      addedSubjects += 1;
    }

    if (!firstSubjectKey) firstSubjectKey = targetKey;
    if (!bySubject[targetKey]) {
      bySubject[targetKey] = { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 };
    }

    const existingQs = [...(customQuestions[targetKey] || [])];
    const existingQSet = new Set(existingQs.map((q) => q.question.trim().toLowerCase()));
    let nextNum = existingQs.reduce((max, q) => Math.max(max, q.num || 0), 0) + 1;

    for (const q of incoming.questions) {
      const normalizedText = q.question.trim().toLowerCase();
      if (!normalizedText || existingQSet.has(normalizedText)) continue;
      existingQSet.add(normalizedText);
      existingQs.push({
        ...q,
        num: nextNum++,
        semester: q.semester || sem,
      });
      addedQuestions += 1;
    }
    customQuestions[targetKey] = existingQs;

    const existingMatSet = new Set(
      customMaterials
        .filter((m) => m.subj === targetKey)
        .map((m) => `${m.title.trim().toLowerCase()}::${m.body.trim().slice(0, 40)}`)
    );

    for (const mat of incoming.materials) {
      const sig = `${mat.title.trim().toLowerCase()}::${mat.body.trim().slice(0, 40)}`;
      if (existingMatSet.has(sig)) continue;
      existingMatSet.add(sig);
      customMaterials.unshift({
        id: `pmat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        subj: targetKey,
        semester: mat.semester || sem,
        builtin: false,
        title: mat.title,
        body: mat.body,
        track: 'personal',
        ...(mat.images ? { images: mat.images } : {}),
        ...(mat.charts ? { charts: mat.charts } : {}),
      });
      addedMaterials += 1;
    }
  }

  return {
    nextStore: {
      ...store,
      personalSemesters: semesters,
      personalCustomSubjects: customSubjects,
      personalCustomQuestions: customQuestions,
      personalCustomMaterials: customMaterials,
      bySubject,
    },
    addedSubjects,
    addedQuestions,
    addedMaterials,
    firstSubjectKey,
  };
}

function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PS-${suffix}`;
}

export function normalizeShareCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidShareCode(code: string): boolean {
  return SHARE_CODE_REGEX.test(normalizeShareCode(code));
}

export function buildShareUrl(shareCode: string): string {
  if (typeof window === 'undefined') return `?share=${shareCode}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('share', shareCode);
  return url.toString();
}

export async function publishPersonalShareToCloud(
  sb: SupabaseClient | null,
  bundle: PersonalShareBundle,
  options?: { publishToCatalog?: boolean; category?: string }
): Promise<{ ok: boolean; shareCode?: string; shareUrl?: string; catalogPublished?: boolean; error?: string }> {
  if (!bundle.subjects.length) {
    return { ok: false, error: 'გასაზიარებლად აირჩიეთ მინიმუმ 1 საგანი.' };
  }

  const shareCode = generateShareCode();
  const payload: PersonalShareBundle = {
    ...bundle,
    shareCode,
    createdAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(`${LOCAL_SHARE_PREFIX}${shareCode}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota
  }

  const shareUrl = buildShareUrl(shareCode);
  if (!sb) {
    let catalogPublished = false;
    if (options?.publishToCatalog) {
      await publishToPublicShareCatalog(null, payload, options.category);
      catalogPublished = true;
    }
    return {
      ok: false,
      shareCode,
      shareUrl,
      catalogPublished,
      error: 'Supabase კავშირი არ არის — შენახულია მხოლოდ ამ ბრაუზერში.',
    };
  }

  const path = `shares/${shareCode}.json`;
  try {
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    let { error } = await sb.storage.from('chat').upload(path, blob, {
      contentType: 'application/json',
      upsert: true,
    });
    if (error) {
      await sb.storage.from('chat').remove([path]);
      const retry = await sb.storage.from('chat').upload(path, blob, {
        contentType: 'application/json',
        upsert: false,
      });
      error = retry.error;
    }
    if (error) {
      return {
        ok: false,
        shareCode,
        shareUrl,
        error: error.message || 'ღრუბელში გაზიარება ვერ მოხერხდა.',
      };
    }

    let catalogPublished = false;
    if (options?.publishToCatalog) {
      const catRes = await publishToPublicShareCatalog(sb, payload, options.category);
      catalogPublished = catRes.ok;
    }

    return { ok: true, shareCode, shareUrl, catalogPublished };
  } catch (err) {
    return {
      ok: false,
      shareCode,
      shareUrl,
      error: err instanceof Error ? err.message : 'გაზიარების ქსელური შეცდომა.',
    };
  }
}

export async function fetchPersonalShareFromCloud(
  sb: SupabaseClient | null,
  codeRaw: string
): Promise<{ ok: boolean; bundle?: PersonalShareBundle; error?: string }> {
  const code = normalizeShareCode(codeRaw);
  if (!isValidShareCode(code)) {
    return { ok: false, error: 'არასწორი გაზიარების კოდი. ფორმატი: PS-XXXXXX' };
  }

  const validateText = (text: string) => {
    const parsed = parseAndValidateImportJson(text);
    if (parsed.kind === 'share_bundle') {
      return { ok: true as const, bundle: { ...parsed.bundle, shareCode: code } };
    }
    return {
      ok: false as const,
      error: parsed.kind === 'error' ? parsed.error : 'გაზიარებული ფაილის ფორმატი დაზიანებულია.',
    };
  };

  if (sb) {
    const path = `shares/${code}.json`;
    try {
      const pub = sb.storage.from('chat').getPublicUrl(path);
      if (pub.data?.publicUrl) {
        const resp = await fetch(`${pub.data.publicUrl}?t=${Date.now()}`, { cache: 'no-store' });
        if (resp.ok) {
          const text = await resp.text();
          return validateText(text);
        }
      }
    } catch {
      // try storage.download fallback
    }

    try {
      const { data, error } = await sb.storage.from('chat').download(path);
      if (!error && data) {
        return validateText(await data.text());
      }
    } catch {
      // fall through to local cache
    }
  }

  try {
    const cached = localStorage.getItem(`${LOCAL_SHARE_PREFIX}${code}`);
    if (cached) {
      return validateText(cached);
    }
  } catch {
    // ignore
  }

  return { ok: false, error: `კოდით ${code} გაზიარებული კრებული ვერ მოიძებნა.` };
}

export function encodeShareChatMarker(
  shareCode: string,
  title: string,
  qCount: number,
  mCount: number
): string {
  const safeTitle = title.replace(/[|\[\]\r\n]/g, ' ').trim().slice(0, 72) || 'სასწავლო კრებული';
  return `[SHARE:${normalizeShareCode(shareCode)}|${safeTitle}|${Math.max(0, qCount)}|${Math.max(0, mCount)}]`;
}

export function parseShareChatMarkers(body: string): ShareChatSegment[] {
  if (!body) return [];
  const segments: ShareChatSegment[] = [];
  let lastIndex = 0;
  SHARE_MARKER_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = SHARE_MARKER_REGEX.exec(body)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: body.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'share',
      shareCode: match[1],
      title: match[2].trim(),
      questionCount: Number(match[3]) || 0,
      materialCount: Number(match[4]) || 0,
    });
    lastIndex = SHARE_MARKER_REGEX.lastIndex;
  }

  if (lastIndex < body.length) {
    segments.push({ type: 'text', text: body.slice(lastIndex) });
  }

  return segments;
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Public Community Share Catalog (No share-code required)
// ---------------------------------------------------------------------------
function sanitizeCatalogEntry(raw: unknown): PublicShareIndexEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const code = typeof o.shareCode === 'string' ? normalizeShareCode(o.shareCode) : '';
  if (!SHARE_CODE_REGEX.test(code)) return null;
  const title = String(o.title || '').trim().slice(0, 90);
  if (!title) return null;
  const subjectTypes: SubjectType[] = Array.isArray(o.subjectTypes)
    ? o.subjectTypes.filter((t): t is SubjectType => t === 'mc' || t === 'ticket')
    : ['mc'];
  return {
    shareCode: code,
    title,
    authorName: String(o.authorName || 'სტუდენტი').trim().slice(0, 60),
    category: String(o.category || 'სხვადასხვა').trim().slice(0, 50),
    subjectTypes: subjectTypes.length ? subjectTypes : ['mc'],
    subjectCount: Math.max(1, Number(o.subjectCount) || 1),
    questionCount: Math.max(0, Number(o.questionCount) || 0),
    materialCount: Math.max(0, Number(o.materialCount) || 0),
    accentColor: cleanColor(o.accentColor, '#38bdf8'),
    tags: Array.isArray(o.tags)
      ? o.tags
          .filter((t): t is string => typeof t === 'string' && Boolean(t.trim()))
          .map((t) => t.trim().slice(0, 40))
          .slice(0, 6)
      : [],
    importsCount: Math.max(0, Number(o.importsCount) || 0),
    createdAt: typeof o.createdAt === 'string' ? o.createdAt : new Date().toISOString(),
  };
}

function readLocalPublicCatalog(): PublicShareIndexEntry[] {
  try {
    const raw = localStorage.getItem(PUBLIC_CATALOG_LOCAL_KEY);
    if (!raw) return [];
    const parsed = safeJsonParse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeCatalogEntry).filter((x): x is PublicShareIndexEntry => Boolean(x));
  } catch {
    return [];
  }
}

function writeLocalPublicCatalog(entries: PublicShareIndexEntry[]): void {
  try {
    localStorage.setItem(PUBLIC_CATALOG_LOCAL_KEY, JSON.stringify(entries.slice(0, 200)));
  } catch {
    // ignore storage quota
  }
}

async function writeCloudPublicCatalog(
  sb: SupabaseClient,
  entries: PublicShareIndexEntry[]
): Promise<boolean> {
  try {
    const blob = new Blob([JSON.stringify(entries.slice(0, 200))], { type: 'application/json' });
    let { error } = await sb.storage.from('chat').upload(PUBLIC_CATALOG_PATH, blob, {
      contentType: 'application/json',
      upsert: true,
    });
    if (error) {
      await sb.storage.from('chat').remove([PUBLIC_CATALOG_PATH]);
      const retry = await sb.storage.from('chat').upload(PUBLIC_CATALOG_PATH, blob, {
        contentType: 'application/json',
        upsert: false,
      });
      error = retry.error;
    }
    return !error;
  } catch {
    return false;
  }
}

export async function fetchPublicShareCatalog(
  sb: SupabaseClient | null
): Promise<PublicShareIndexEntry[]> {
  const local = readLocalPublicCatalog();
  if (!sb) return local;

  const parseList = (text: string): PublicShareIndexEntry[] => {
    try {
      const parsed = safeJsonParse(text);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map(sanitizeCatalogEntry)
        .filter((x): x is PublicShareIndexEntry => Boolean(x));
    } catch {
      return [];
    }
  };

  try {
    const pub = sb.storage.from('chat').getPublicUrl(PUBLIC_CATALOG_PATH);
    if (pub.data?.publicUrl) {
      const resp = await fetch(`${pub.data.publicUrl}?t=${Date.now()}`, { cache: 'no-store' });
      if (resp.ok) {
        const list = parseList(await resp.text());
        writeLocalPublicCatalog(list);
        return list;
      }
    }
  } catch {
    // fallback to download
  }

  try {
    const { data, error } = await sb.storage.from('chat').download(PUBLIC_CATALOG_PATH);
    if (!error && data) {
      const list = parseList(await data.text());
      writeLocalPublicCatalog(list);
      return list;
    }
  } catch {
    // fallback to local cache
  }

  return local;
}

export async function publishToPublicShareCatalog(
  sb: SupabaseClient | null,
  bundle: PersonalShareBundle,
  categoryOverride?: string
): Promise<{ ok: boolean; entries: PublicShareIndexEntry[] }> {
  const code = bundle.shareCode ? normalizeShareCode(bundle.shareCode) : '';
  if (!SHARE_CODE_REGEX.test(code)) {
    return { ok: false, entries: readLocalPublicCatalog() };
  }

  const questionCount = bundle.subjects.reduce((sum, s) => sum + s.questions.length, 0);
  const materialCount = bundle.subjects.reduce((sum, s) => sum + s.materials.length, 0);
  const tags = Array.from(
    new Set(
      bundle.subjects
        .map((s) => (s.tag || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 6);

  const inferredCategory =
    (categoryOverride || '').trim() ||
    bundle.subjects[0]?.tag ||
    bundle.subjects[0]?.semester ||
    'სხვადასხვა';

  const entry: PublicShareIndexEntry = {
    shareCode: code,
    title: bundle.title.slice(0, 90),
    authorName: bundle.authorName.slice(0, 60),
    category: inferredCategory.slice(0, 50),
    subjectTypes: Array.from(new Set(bundle.subjects.map((s) => s.type))),
    subjectCount: bundle.subjects.length,
    questionCount,
    materialCount,
    accentColor: bundle.subjects[0]?.color || '#38bdf8',
    tags,
    importsCount: 0,
    createdAt: bundle.createdAt || new Date().toISOString(),
  };

  const current = await fetchPublicShareCatalog(sb);
  const next = [entry, ...current.filter((x) => x.shareCode !== code)].slice(0, 200);
  writeLocalPublicCatalog(next);
  if (!sb) return { ok: true, entries: next };
  const ok = await writeCloudPublicCatalog(sb, next);
  return { ok, entries: next };
}

export async function incrementPublicShareImportCount(
  sb: SupabaseClient | null,
  shareCodeRaw: string
): Promise<PublicShareIndexEntry[]> {
  const code = normalizeShareCode(shareCodeRaw);
  const current = await fetchPublicShareCatalog(sb);
  let changed = false;
  const next = current.map((item) => {
    if (item.shareCode !== code) return item;
    changed = true;
    return { ...item, importsCount: (item.importsCount || 0) + 1 };
  });
  if (!changed) return current;
  writeLocalPublicCatalog(next);
  if (sb) {
    await writeCloudPublicCatalog(sb, next);
  }
  return next;
}

export async function removeFromPublicShareCatalog(
  sb: SupabaseClient | null,
  shareCodeRaw: string
): Promise<PublicShareIndexEntry[]> {
  const code = normalizeShareCode(shareCodeRaw);
  const current = await fetchPublicShareCatalog(sb);
  const next = current.filter((item) => item.shareCode !== code);
  writeLocalPublicCatalog(next);
  if (sb) {
    await writeCloudPublicCatalog(sb, next);
  }
  return next;
}
