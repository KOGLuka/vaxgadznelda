import type { MaterialItem, PdfEntry, PlatformStore, TrackMode } from '../types';
import { DEFAULT_MATERIALS, ABITURIENT_DEFAULT_MATERIALS } from '../data/constants';

export interface MatchedMaterialItem {
  id: string;
  title: string;
  bodySnippet: string;
  subjectKey: string;
  source: 'note' | 'pdf' | 'library';
  pdfUrl?: string;
  driveWebViewLink?: string;
}

export function findRelevantMaterials(
  store: PlatformStore,
  track: TrackMode,
  subjectKey: string,
  topic?: string,
  questionOrCardText?: string,
  extraPdfs: PdfEntry[] = []
): MatchedMaterialItem[] {
  if (!subjectKey) return [];

  // 1. Gather all notes for this track
  const baseNotes: MaterialItem[] =
    track === 'abiturient'
      ? [...ABITURIENT_DEFAULT_MATERIALS, ...(store.abiturientCustomMaterials || [])]
      : track === 'personal'
      ? store.personalCustomMaterials || []
      : [...DEFAULT_MATERIALS, ...(store.customMaterials || [])];

  const subjectNotes = baseNotes.filter((m) => m.subj === subjectKey);

  // 2. Gather all PDFs for this subject (personal + uploaded/published)
  const seenPdfIds = new Set<string>();
  const subjectPdfs: PdfEntry[] = [];
  for (const p of [...(store.personalDrivePdfs || []), ...extraPdfs]) {
    if (p.subj !== subjectKey || seenPdfIds.has(p.id)) continue;
    seenPdfIds.add(p.id);
    subjectPdfs.push(p);
  }

  // 3. Score materials by keyword match
  const rawQuery = `${topic || ''} ${questionOrCardText || ''}`.toLowerCase();
  const searchTokens = rawQuery
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?"'«»]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const scored: { item: MatchedMaterialItem; score: number }[] = [];

  for (const m of subjectNotes) {
    const titleLower = (m.title || '').toLowerCase();
    const bodyLower = (m.body || '').toLowerCase();

    let score = 0;
    if (topic && (titleLower.includes(topic.toLowerCase()) || bodyLower.includes(topic.toLowerCase()))) {
      score += 6;
    }
    for (const tok of searchTokens) {
      if (titleLower.includes(tok)) score += 3;
      if (bodyLower.includes(tok)) score += 1;
    }

    if (score > 0 || !topic || subjectNotes.length <= 2) {
      scored.push({
        score: score > 0 ? score : 0.5,
        item: {
          id: m.id,
          title: m.title,
          bodySnippet: m.body.slice(0, 320) + (m.body.length > 320 ? '...' : ''),
          subjectKey: m.subj,
          source: 'note',
          driveWebViewLink: m.driveWebViewLink,
        },
      });
    }
  }

  for (const p of subjectPdfs) {
    const nameLower = (p.name || '').toLowerCase();
    const folderLower = (p.folder || '').toLowerCase();
    let score = 0;
    if (topic && (nameLower.includes(topic.toLowerCase()) || folderLower.includes(topic.toLowerCase()))) {
      score += 6;
    }
    for (const tok of searchTokens) {
      if (nameLower.includes(tok)) score += 3;
      if (folderLower.includes(tok)) score += 1;
    }
    if (score > 0 || !topic || subjectPdfs.length <= 2) {
      scored.push({
        score: score > 0 ? score : 0.4,
        item: {
          id: p.id,
          title: p.name,
          bodySnippet: `PDF მასალა: ${p.folder || 'სასწავლო დოკუმენტი'}`,
          subjectKey: p.subj,
          source: 'pdf',
          pdfUrl: p.url,
          driveWebViewLink: p.driveWebViewLink,
        },
      });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item)
    .slice(0, 6);
}
