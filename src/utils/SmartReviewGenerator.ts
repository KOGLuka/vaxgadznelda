import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  MaterialItem,
  PlatformStore,
  QuestionItem,
  QuestionTelemetryEntry,
  SubjectMeta,
  TrackMode,
} from '../types';
import { geminiChat } from './geminiClient';
import { getQuestionsForSubject } from './platform';

export type ReviewSeverity = 'critical' | 'high' | 'moderate';

export interface HighRiskQuestion {
  key: string;
  track: TrackMode;
  subjKey: string;
  subjName: string;
  subjColor: string;
  num: number;
  topic: string;
  question: string;
  options?: string[];
  correctAnswer?: string;
  answer?: string;
  attempts: number;
  wrongCount: number;
  wrongRatio: number; // 0..1
  wrongRatioPct: number; // 0..100
  avgTimeSec: number;
  priorityScore: number;
  severity: ReviewSeverity;
  lastWrongAt?: string;
}

export interface SmartReviewPhase {
  id: 'critical' | 'consolidation' | 'verification';
  title: string;
  subtitle: string;
  questionNums: number[];
  items: HighRiskQuestion[];
}

export interface LocalTheorySnippet {
  title: string;
  source: string;
  body: string;
}

export interface StructuredReviewPlan {
  targetSubjKey: string;
  targetSubjName: string;
  targetSubjColor: string;
  totalQuestions: number;
  orderedQuestionNums: number[];
  phases: SmartReviewPhase[];
  estimatedMinutes: number;
  headline: string;
  localTheorySnippets: LocalTheorySnippet[];
}

export interface SmartReviewAnalysis {
  track: TrackMode;
  highRiskQuestions: HighRiskQuestion[];
  subjectHighRisk: HighRiskQuestion[];
  recommendedSubjectKey: string;
  structuredPlan: StructuredReviewPlan | null;
  examDaysLeft: number | null;
  nearestExamTitle: string | null;
  recommendedDailyCount: number;
  hasHighRiskData: boolean;
}

export interface SmartTheoryGuide {
  overview: string;
  keyConcepts: { concept: string; explanation: string }[];
  commonPitfalls: string[];
  quickRules: string[];
  studyTip: string;
  generatedAt: string;
  rawFallbackText?: string;
}

function classifySeverity(wrongRatio: number, wrongCount: number): ReviewSeverity {
  if (wrongRatio >= 0.65 || wrongCount >= 3) return 'critical';
  if (wrongRatio >= 0.35 || wrongCount >= 2) return 'high';
  return 'moderate';
}

function computePriorityScore(
  wrongRatio: number,
  wrongCount: number,
  avgTimeSec: number
): number {
  const ratioWeight = wrongRatio * 0.72;
  const repeatWeight = Math.min(1, wrongCount / 4) * 0.18;
  const timeWeight = Math.min(1, avgTimeSec / 60) * 0.1;
  return Number((ratioWeight + repeatWeight + timeWeight).toFixed(4));
}

function buildLocalTheorySnippets(
  items: HighRiskQuestion[],
  materials: MaterialItem[],
  subjKey: string
): LocalTheorySnippet[] {
  const snippets: LocalTheorySnippet[] = [];

  // 1. Direct answer / explanation takeaways from missed questions
  items.slice(0, 6).forEach((item) => {
    const answerText = (item.answer || item.correctAnswer || '').trim();
    if (!answerText) return;
    snippets.push({
      title: `#${item.num} · ${item.topic}`,
      source: 'სწორი პასუხის არსი',
      body: `${item.question}\n→ სწორი პასუხი: ${answerText}`,
    });
  });

  // 2. Relevant course materials / conspekti for this subject
  const matchingMaterials = materials.filter((m) => m.subj === subjKey);
  matchingMaterials.slice(0, 3).forEach((mat) => {
    snippets.push({
      title: mat.title,
      source: 'საგნის კონსპექტი',
      body: mat.body.length > 420 ? `${mat.body.slice(0, 420).trim()}...` : mat.body,
    });
  });

  return snippets;
}

export class SmartReviewGenerator {
  static analyze(
    store: PlatformStore,
    track: TrackMode,
    allSubjects: SubjectMeta[],
    currentSubj?: string,
    materials: MaterialItem[] = [],
    now = new Date()
  ): SmartReviewAnalysis {
    const subjMap = new Map(allSubjects.map((s) => [s.key, s]));
    const telemetryMap = store.questionTelemetry || {};
    const questionLookup = new Map<string, Map<number, QuestionItem>>();

    allSubjects.forEach((s) => {
      const qs = getQuestionsForSubject(store, s.key, track);
      const qm = new Map<number, QuestionItem>();
      qs.forEach((q) => qm.set(q.num, q));
      questionLookup.set(s.key, qm);
    });

    const highRiskQuestions: HighRiskQuestion[] = [];

    Object.values(telemetryMap).forEach((entry: QuestionTelemetryEntry) => {
      if (!entry || entry.track !== track) return;
      if ((entry.wrongCount || 0) <= 0) return;
      const meta = subjMap.get(entry.subjKey);
      if (!meta) return;

      const attempts = Math.max(1, Number(entry.attempts) || 1);
      const wrongCount = Math.max(0, Number(entry.wrongCount) || 0);
      const wrongRatio = Math.min(1, wrongCount / attempts);
      const wrongRatioPct = Math.round(wrongRatio * 100);
      const avgTimeSec = Number(((entry.totalTimeSec || 0) / attempts).toFixed(1));
      const fullQ = questionLookup.get(entry.subjKey)?.get(entry.num);

      const severity = classifySeverity(wrongRatio, wrongCount);
      const priorityScore = computePriorityScore(wrongRatio, wrongCount, avgTimeSec);

      highRiskQuestions.push({
        key: entry.key,
        track,
        subjKey: entry.subjKey,
        subjName: meta.name,
        subjColor: meta.color || '#38bdf8',
        num: entry.num,
        topic: (fullQ?.topic || entry.topic || '').trim() || 'ზოგადი თემა',
        question: fullQ?.question || entry.question || `კითხვა #${entry.num}`,
        options: fullQ?.options,
        correctAnswer: fullQ?.correct_answer,
        answer: fullQ?.answer,
        attempts,
        wrongCount,
        wrongRatio,
        wrongRatioPct,
        avgTimeSec,
        priorityScore,
        severity,
        lastWrongAt: entry.lastWrongAt,
      });
    });

    highRiskQuestions.sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return a.num - b.num;
    });

    const subjectHighRisk = currentSubj
      ? highRiskQuestions.filter((q) => q.subjKey === currentSubj)
      : [];

    const recommendedSubjectKey =
      subjectHighRisk.length > 0
        ? (currentSubj as string)
        : highRiskQuestions[0]?.subjKey || currentSubj || allSubjects[0]?.key || '';

    const planItems =
      subjectHighRisk.length > 0
        ? subjectHighRisk
        : highRiskQuestions.filter((q) => q.subjKey === recommendedSubjectKey);

    let structuredPlan: StructuredReviewPlan | null = null;
    if (planItems.length > 0) {
      const targetMeta = subjMap.get(recommendedSubjectKey);
      const critical = planItems.filter((q) => q.severity === 'critical');
      const high = planItems.filter((q) => q.severity === 'high');
      const moderate = planItems.filter((q) => q.severity === 'moderate');

      const phases: SmartReviewPhase[] = [];
      if (critical.length > 0) {
        phases.push({
          id: 'critical',
          title: '1. კრიტიკული ხარვეზები',
          subtitle: 'მაღალი შეცდომის წილი (≥65% ან 3+ შეცდომა) — დაიწყე აქედან',
          questionNums: critical.map((q) => q.num),
          items: critical,
        });
      }
      if (high.length > 0) {
        phases.push({
          id: 'consolidation',
          title: '2. თეორიული განმტკიცება',
          subtitle: 'განმეორებითი შეცდომები (35–64%) — გაიმყარე წესი',
          questionNums: high.map((q) => q.num),
          items: high,
        });
      }
      if (moderate.length > 0) {
        phases.push({
          id: 'verification',
          title: '3. სწრაფი გადამოწმება',
          subtitle: 'ბოლოს დაშვებული ერთეული შეცდომები ცოდნის გასამყარებლად',
          questionNums: moderate.map((q) => q.num),
          items: moderate,
        });
      }

      const orderedQuestionNums = Array.from(
        new Set(phases.flatMap((p) => p.questionNums))
      );
      const avgSecAll =
        planItems.reduce((s, q) => s + Math.max(15, q.avgTimeSec || 25), 0) /
        Math.max(1, planItems.length);
      const estimatedMinutes = Math.max(2, Math.ceil((orderedQuestionNums.length * avgSecAll) / 60));

      const topTopic = planItems[0]?.topic || 'ძირითადი თემა';
      const maxPct = Math.max(...planItems.map((q) => q.wrongRatioPct));

      structuredPlan = {
        targetSubjKey: recommendedSubjectKey,
        targetSubjName: targetMeta?.name || recommendedSubjectKey,
        targetSubjColor: targetMeta?.color || '#38bdf8',
        totalQuestions: orderedQuestionNums.length,
        orderedQuestionNums,
        phases,
        estimatedMinutes,
        headline: `${orderedQuestionNums.length} პრობლემური კითხვა · მაქს. შეცდომა ${maxPct}% · ფოკუს-თემა: ${topTopic}`,
        localTheorySnippets: buildLocalTheorySnippets(
          planItems,
          materials,
          recommendedSubjectKey
        ),
      };
    }

    // Nearest upcoming exam countdown
    const todayIso = now.toISOString().slice(0, 10);
    const upcomingExams = (store.calendarEvents || [])
      .filter((ev) => ev.kind === 'exam' && ev.date >= todayIso)
      .sort((a, b) => a.date.localeCompare(b.date));

    let examDaysLeft: number | null = null;
    let nearestExamTitle: string | null = null;
    if (upcomingExams.length > 0) {
      const ex = upcomingExams[0];
      const d1 = new Date(`${todayIso}T00:00:00Z`).getTime();
      const d2 = new Date(`${ex.date}T00:00:00Z`).getTime();
      examDaysLeft = Math.max(1, Math.round((d2 - d1) / 86400000));
      nearestExamTitle = ex.title;
    }

    const baseWeakCount = Math.max(highRiskQuestions.length, 8);
    const recommendedDailyCount = examDaysLeft
      ? Math.max(8, Math.min(45, Math.ceil((baseWeakCount * 2) / examDaysLeft)))
      : Math.max(8, Math.min(25, highRiskQuestions.length || 12));

    return {
      track,
      highRiskQuestions,
      subjectHighRisk,
      recommendedSubjectKey,
      structuredPlan,
      examDaysLeft,
      nearestExamTitle,
      recommendedDailyCount,
      hasHighRiskData: highRiskQuestions.length > 0,
    };
  }

  static async generateTheoryFromMistakes(
    sb: SupabaseClient | null | undefined,
    params: {
      track: TrackMode;
      subjectMeta?: SubjectMeta;
      items: HighRiskQuestion[];
    }
  ): Promise<SmartTheoryGuide> {
    const sampleItems = params.items.slice(0, 10);
    if (sampleItems.length === 0) {
      throw new Error('თეორიის ასაგებად ჯერ შეცდომიანი კითხვები არ არის დაფიქსირებული.');
    }

    const formattedMistakes = sampleItems
      .map((item, idx) => {
        const ans = item.answer || item.correctAnswer || 'მითითებული არ არის';
        return [
          `${idx + 1}. [თემა: ${item.topic} | შეცდომა: ${item.wrongCount}/${item.attempts} (${item.wrongRatioPct}%)]`,
          `კითხვა: ${item.question}`,
          `სწორი პასუხი: ${ans}`,
        ].join('\n');
      })
      .join('\n\n');

    const prompt = [
      `სტუდენტმა საგანში „${params.subjectMeta?.name || sampleItems[0].subjName}“ ყველაზე ხშირად დაუშვა შეცდომები შემდეგ კითხვებზე:`,
      '',
      formattedMistakes,
      '',
      'ამ კონკრეტული შეცდომებიდან გამომდინარე, მოუყევი და აუხსენი საჭირო თეორია გასაგებ, სტრუქტურირებულ ქართულ ენაზე, რათა აღარ დაუშვას იგივე შეცდომები.',
      'დააბრუნე პასუხი მხოლოდ ვალიდური JSON ობიექტის სახით (markdown code fence-ის გარეშე), შემდეგი ველებით:',
      '{',
      '  "overview": "მოკლე შესავალი — რა საერთო თეორიული ხარვეზი ჩანს ამ შეცდომებიდან (2-3 წინადადება)",',
      '  "keyConcepts": [',
      '    { "concept": "ძირითადი ცნება ან კანონი", "explanation": "მკაფიო თეორიული ახსნა მაგალითით ან ფორმულით" }',
      '  ],',
      '  "commonPitfalls": ["რატომ ცდებიან ყველაზე ხშირად ამ კითხვებში — 1", "..."],',
      '  "quickRules": ["დასამახსოვრებელი ოქროს წესი / ფორმულა — 1", "..."],',
      '  "studyTip": "პრაქტიკული რჩევა გამეორების სესიის წინ"',
      '}',
    ].join('\n');

    const rawReply = await geminiChat(
      [{ role: 'user', text: prompt }],
      {
        track: params.track,
        subjectName: params.subjectMeta?.name || sampleItems[0].subjName,
        semester: params.subjectMeta?.semester || '',
        currentQuestion: {
          num: sampleItems[0].num,
          question: sampleItems[0].question,
          options: sampleItems[0].options,
          correctAnswer: sampleItems[0].correctAnswer,
          answer: sampleItems[0].answer,
        },
      },
      sb
    );

    const trimmed = (rawReply || '').trim();
    const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]) as Partial<SmartTheoryGuide>;
        if (parsed.overview || (Array.isArray(parsed.keyConcepts) && parsed.keyConcepts.length > 0)) {
          return {
            overview: String(parsed.overview || '').trim() || 'თეორიული შეჯამება მზადაა.',
            keyConcepts: Array.isArray(parsed.keyConcepts)
              ? parsed.keyConcepts
                  .filter((k) => k && (k.concept || k.explanation))
                  .map((k) => ({
                    concept: String(k.concept || 'ძირითადი საკითხი'),
                    explanation: String(k.explanation || ''),
                  }))
              : [],
            commonPitfalls: Array.isArray(parsed.commonPitfalls)
              ? parsed.commonPitfalls.map((x) => String(x)).filter(Boolean)
              : [],
            quickRules: Array.isArray(parsed.quickRules)
              ? parsed.quickRules.map((x) => String(x)).filter(Boolean)
              : [],
            studyTip: String(parsed.studyTip || '').trim(),
            generatedAt: new Date().toISOString(),
          };
        }
      } catch {
        // fallback cleanly to structured raw prose
      }
    }

    return {
      overview: trimmed || 'თეორიული ახსნა ვერ დაგენერირდა.',
      keyConcepts: [],
      commonPitfalls: [],
      quickRules: [],
      studyTip: '',
      generatedAt: new Date().toISOString(),
      rawFallbackText: trimmed,
    };
  }
}
