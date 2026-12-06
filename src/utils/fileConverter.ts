import { Document, HeadingLevel, ImageRun, Packer, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import * as XLSX from 'xlsx';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type FileCategory =
  | 'image'
  | 'pdf'
  | 'word'
  | 'spreadsheet'
  | 'data'
  | 'text'
  | 'audio'
  | 'video'
  | 'archive'
  | 'other';

export type ConvertTargetFormat =
  | 'png'
  | 'jpg'
  | 'webp'
  | 'bmp'
  | 'ico'
  | 'svg'
  | 'pdf'
  | 'pdf-merge'
  | 'pdf-split'
  | 'docx'
  | 'xlsx'
  | 'csv'
  | 'tsv'
  | 'json'
  | 'html'
  | 'md'
  | 'txt'
  | 'wav'
  | 'webm'
  | 'mp4'
  | 'zip'
  | 'extract-zip';

export interface TargetOption {
  id: ConvertTargetFormat;
  label: string;
  ext: string;
  group: 'სურათი' | 'დოკუმენტი' | 'ცხრილი / მონაცემი' | 'აუდიო / ვიდეო' | 'არქივი / PDF';
  hint?: string;
}

export interface ConvertedOutputFile {
  id: string;
  name: string;
  mime: string;
  size: number;
  blob: Blob;
  url: string;
  sourceName: string;
  kind: 'image' | 'video' | 'audio' | 'document' | 'archive';
}

export interface ConvertOptions {
  quality?: number; // 0.1..1
  pdfScale?: number; // 1..3
  pdfPageRange?: string; // e.g. "1-3, 5"
  onProgress?: (pct: number, message: string) => void;
}

export function getExtension(filename: string): string {
  const m = filename.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

export function getBaseName(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '') || 'file';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function detectFileCategory(file: File): FileCategory {
  const ext = getExtension(file.name);
  const type = (file.type || '').toLowerCase();

  if (
    type.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'ico', 'avif', 'tiff', 'tif'].includes(ext)
  ) {
    return 'image';
  }
  if (type === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (
    ext === 'docx' ||
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'word';
  }
  if (['xlsx', 'xls', 'csv', 'tsv', 'ods'].includes(ext) || type.includes('spreadsheet') || type === 'text/csv') {
    return 'spreadsheet';
  }
  if (['json', 'xml'].includes(ext) || type.includes('json') || type.includes('xml')) {
    return 'data';
  }
  if (['txt', 'md', 'markdown', 'html', 'htm', 'rtf', 'log'].includes(ext) || type.startsWith('text/')) {
    return 'text';
  }
  if (type.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'].includes(ext)) {
    return 'audio';
  }
  if (type.startsWith('video/') || ['mp4', 'webm', 'mov', 'mkv', 'avi', 'ogv', 'm4v'].includes(ext)) {
    return 'video';
  }
  if (ext === 'zip' || type.includes('zip')) {
    return 'archive';
  }
  return 'other';
}

const ALL_TARGET_META: Record<ConvertTargetFormat, TargetOption> = {
  jpg: { id: 'jpg', label: 'JPG სურათი', ext: 'jpg', group: 'სურათი' },
  png: { id: 'png', label: 'PNG სურათი', ext: 'png', group: 'სურათი' },
  webp: { id: 'webp', label: 'WEBP სურათი', ext: 'webp', group: 'სურათი' },
  bmp: { id: 'bmp', label: 'BMP (Bitmap)', ext: 'bmp', group: 'სურათი' },
  ico: { id: 'ico', label: 'ICO (Icon)', ext: 'ico', group: 'სურათი' },
  svg: { id: 'svg', label: 'SVG ვექტორი', ext: 'svg', group: 'სურათი' },
  pdf: { id: 'pdf', label: 'PDF დოკუმენტი', ext: 'pdf', group: 'დოკუმენტი' },
  'pdf-merge': { id: 'pdf-merge', label: 'PDF-ების გაერთიანება', ext: 'pdf', group: 'არქივი / PDF' },
  'pdf-split': { id: 'pdf-split', label: 'PDF გვერდების ამოჭრა', ext: 'pdf', group: 'არქივი / PDF' },
  docx: { id: 'docx', label: 'DOCX (Word)', ext: 'docx', group: 'დოკუმენტი' },
  html: { id: 'html', label: 'HTML გვერდი', ext: 'html', group: 'დოკუმენტი' },
  md: { id: 'md', label: 'Markdown (.md)', ext: 'md', group: 'დოკუმენტი' },
  txt: { id: 'txt', label: 'TXT ტექსტი', ext: 'txt', group: 'დოკუმენტი' },
  xlsx: { id: 'xlsx', label: 'XLSX (Excel)', ext: 'xlsx', group: 'ცხრილი / მონაცემი' },
  csv: { id: 'csv', label: 'CSV ცხრილი', ext: 'csv', group: 'ცხრილი / მონაცემი' },
  tsv: { id: 'tsv', label: 'TSV ცხრილი', ext: 'tsv', group: 'ცხრილი / მონაცემი' },
  json: { id: 'json', label: 'JSON მონაცემები', ext: 'json', group: 'ცხრილი / მონაცემი' },
  wav: { id: 'wav', label: 'WAV აუდიო (PCM)', ext: 'wav', group: 'აუდიო / ვიდეო' },
  webm: { id: 'webm', label: 'WebM ვიდეო/აუდიო', ext: 'webm', group: 'აუდიო / ვიდეო' },
  mp4: { id: 'mp4', label: 'MP4 ვიდეო', ext: 'mp4', group: 'აუდიო / ვიდეო' },
  zip: { id: 'zip', label: 'ZIP არქივი', ext: 'zip', group: 'არქივი / PDF' },
  'extract-zip': { id: 'extract-zip', label: 'ZIP-ის ამოღება', ext: '', group: 'არქივი / PDF' },
};

export function getCompatibleTargets(files: File[]): TargetOption[] {
  if (!files.length) return [];
  const cats = files.map(detectFileCategory);
  const uniqueCats = Array.from(new Set(cats));
  const ids = new Set<ConvertTargetFormat>();

  if (uniqueCats.length === 1) {
    const cat = uniqueCats[0];
    if (cat === 'image') {
      ['jpg', 'png', 'webp', 'bmp', 'ico', 'svg', 'pdf', 'docx', 'html', 'txt', 'zip'].forEach((x) =>
        ids.add(x as ConvertTargetFormat)
      );
    } else if (cat === 'pdf') {
      ['jpg', 'png', 'webp', 'docx', 'txt', 'md', 'html', 'pdf-split', 'zip'].forEach((x) =>
        ids.add(x as ConvertTargetFormat)
      );
      if (files.length > 1) ids.add('pdf-merge');
    } else if (cat === 'word') {
      ['pdf', 'html', 'txt', 'md', 'png', 'jpg', 'webp', 'zip'].forEach((x) =>
        ids.add(x as ConvertTargetFormat)
      );
    } else if (cat === 'spreadsheet') {
      ['xlsx', 'csv', 'tsv', 'json', 'html', 'txt', 'pdf', 'docx', 'png', 'jpg', 'zip'].forEach((x) =>
        ids.add(x as ConvertTargetFormat)
      );
    } else if (cat === 'data') {
      ['xlsx', 'csv', 'tsv', 'json', 'html', 'txt', 'pdf', 'docx', 'zip'].forEach((x) =>
        ids.add(x as ConvertTargetFormat)
      );
    } else if (cat === 'text') {
      ['pdf', 'docx', 'html', 'md', 'txt', 'png', 'jpg', 'zip'].forEach((x) =>
        ids.add(x as ConvertTargetFormat)
      );
    } else if (cat === 'audio') {
      ['wav', 'webm', 'zip'].forEach((x) => ids.add(x as ConvertTargetFormat));
    } else if (cat === 'video') {
      ['webm', 'mp4', 'wav', 'jpg', 'png', 'pdf', 'zip'].forEach((x) =>
        ids.add(x as ConvertTargetFormat)
      );
    } else if (cat === 'archive') {
      ['extract-zip'].forEach((x) => ids.add(x as ConvertTargetFormat));
    } else {
      ['zip', 'txt'].forEach((x) => ids.add(x as ConvertTargetFormat));
    }
  } else {
    // Mixed batch: can merge images/PDFs into a unified PDF or archive everything to ZIP
    if (cats.every((c) => c === 'image' || c === 'pdf')) {
      ids.add('pdf');
    }
    ids.add('zip');
  }

  return Array.from(ids).map((id) => ALL_TARGET_META[id]);
}

// ---------------------------------------------------------------------------
// Low-level Binary Encoders (Canvas -> BMP / ICO, AudioBuffer -> PCM WAV)
// ---------------------------------------------------------------------------
function canvasToBmpBlob(canvas: HTMLCanvasElement): Blob {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas კონტექსტი ვერ მოიძებნა.');
  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height).data;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buf = new ArrayBuffer(fileSize);
  const view = new DataView(buf);

  // BITMAPFILEHEADER
  view.setUint8(0, 0x42); // B
  view.setUint8(1, 0x4d); // M
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  let pos = 54;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      view.setUint8(pos++, imgData[idx + 2]); // B
      view.setUint8(pos++, imgData[idx + 1]); // G
      view.setUint8(pos++, imgData[idx]); // R
    }
    const pad = rowSize - width * 3;
    for (let p = 0; p < pad; p++) view.setUint8(pos++, 0);
  }

  return new Blob([buf], { type: 'image/bmp' });
}

async function canvasToIcoBlob(sourceCanvas: HTMLCanvasElement): Promise<Blob> {
  const size = Math.min(256, Math.max(sourceCanvas.width, sourceCanvas.height));
  const iconCanvas = document.createElement('canvas');
  iconCanvas.width = size;
  iconCanvas.height = size;
  const ctx = iconCanvas.getContext('2d');
  if (!ctx) throw new Error('ICO გენერაცია ვერ მოხერხდა.');

  const scale = Math.min(size / sourceCanvas.width, size / sourceCanvas.height);
  const w = sourceCanvas.width * scale;
  const h = sourceCanvas.height * scale;
  ctx.drawImage(sourceCanvas, (size - w) / 2, (size - h) / 2, w, h);

  const pngBlob = await new Promise<Blob | null>((r) => iconCanvas.toBlob(r, 'image/png'));
  if (!pngBlob) throw new Error('PNG ბუფერი ვერ შეიქმნა.');
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());

  const buf = new ArrayBuffer(6 + 16 + pngBytes.length);
  const view = new DataView(buf);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true); // ICO type
  view.setUint16(4, 1, true); // 1 image

  view.setUint8(6, size >= 256 ? 0 : size);
  view.setUint8(7, size >= 256 ? 0 : size);
  view.setUint8(8, 0);
  view.setUint8(9, 0);
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, pngBytes.length, true);
  view.setUint32(18, 22, true);

  new Uint8Array(buf).set(pngBytes, 22);
  return new Blob([buf], { type: 'image/x-icon' });
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2;
  const out = new ArrayBuffer(44 + length);
  const view = new DataView(out);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, length, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([out], { type: 'audio/wav' });
}

// ---------------------------------------------------------------------------
// Canvas Helpers for Images & Multi-page Unicode/Georgian Document Rendering
// ---------------------------------------------------------------------------
async function loadImageToCanvas(file: File, fillBg?: string): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`სურათი "${file.name}" ვერ გაიხსნა.`));
      el.src = url;
    });
    const w = img.naturalWidth || img.width || 1024;
    const h = img.naturalHeight || img.height || 1024;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas შეცდომა.');
    if (fillBg) {
      ctx.fillStyle = fillBg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function encodeCanvas(
  canvas: HTMLCanvasElement,
  target: 'png' | 'jpg' | 'webp' | 'bmp' | 'ico' | 'svg',
  quality = 0.92
): Promise<{ blob: Blob; mime: string; ext: string }> {
  if (target === 'bmp') {
    return { blob: canvasToBmpBlob(canvas), mime: 'image/bmp', ext: 'bmp' };
  }
  if (target === 'ico') {
    return { blob: await canvasToIcoBlob(canvas), mime: 'image/x-icon', ext: 'ico' };
  }
  if (target === 'svg') {
    const dataUrl = canvas.toDataURL('image/png');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"><image href="${dataUrl}" width="${canvas.width}" height="${canvas.height}" /></svg>`;
    return { blob: new Blob([svg], { type: 'image/svg+xml' }), mime: 'image/svg+xml', ext: 'svg' };
  }
  const mime =
    target === 'jpg' ? 'image/jpeg' : target === 'webp' ? 'image/webp' : 'image/png';
  const ext = target === 'jpg' ? 'jpg' : target;
  // Flatten transparent canvas onto white for JPEG
  let srcCanvas = canvas;
  if (target === 'jpg') {
    const flat = document.createElement('canvas');
    flat.width = canvas.width;
    flat.height = canvas.height;
    const fctx = flat.getContext('2d');
    if (fctx) {
      fctx.fillStyle = '#ffffff';
      fctx.fillRect(0, 0, flat.width, flat.height);
      fctx.drawImage(canvas, 0, 0);
      srcCanvas = flat;
    }
  }
  const blob = await new Promise<Blob | null>((r) => srcCanvas.toBlob(r, mime, quality));
  if (!blob) throw new Error('სურათის კოდირება ვერ მოხერხდა.');
  return { blob, mime, ext };
}

interface StyledBlock {
  text: string;
  heading?: 1 | 2 | 3;
  isMono?: boolean;
}

function renderBlocksToCanvases(blocks: StyledBlock[]): HTMLCanvasElement[] {
  const pageW = 1240;
  const pageH = 1754;
  const marginX = 88;
  const marginY = 92;
  const maxTextW = pageW - marginX * 2;
  const pages: HTMLCanvasElement[] = [];

  const newPage = () => {
    const c = document.createElement('canvas');
    c.width = pageW;
    c.height = pageH;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.fillStyle = '#0f172a';
    pages.push(c);
    return { canvas: c, ctx };
  };

  let { ctx } = newPage();
  let y = marginY;

  for (const block of blocks) {
    const fontSize =
      block.heading === 1 ? 36 : block.heading === 2 ? 28 : block.heading === 3 ? 24 : 22;
    const lineHeight = Math.round(fontSize * 1.48);
    const weight = block.heading ? '700' : '400';
    const family = block.isMono
      ? '"JetBrains Mono", ui-monospace, monospace'
      : '"Noto Sans Georgian", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.font = `${weight} ${fontSize}px ${family}`;

    const rawLines = (block.text || '').split(/\r?\n/);
    for (const rawLine of rawLines) {
      if (!rawLine.trim()) {
        y += Math.round(lineHeight * 0.6);
        if (y > pageH - marginY) {
          ({ ctx } = newPage());
          y = marginY;
        }
        continue;
      }

      const words = rawLine.split(/\s+/);
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxTextW && current) {
          if (y + lineHeight > pageH - marginY) {
            ({ ctx } = newPage());
            ctx.font = `${weight} ${fontSize}px ${family}`;
            y = marginY;
          }
          ctx.fillText(current, marginX, y);
          y += lineHeight;
          current = word;
        } else {
          current = test;
        }
      }
      if (current) {
        if (y + lineHeight > pageH - marginY) {
          ({ ctx } = newPage());
          ctx.font = `${weight} ${fontSize}px ${family}`;
          y = marginY;
        }
        ctx.fillText(current, marginX, y);
        y += lineHeight;
      }
    }
    y += block.heading ? 12 : 8;
  }

  return pages;
}

async function canvasesToPdfBlob(canvases: HTMLCanvasElement[]): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  for (const canvas of canvases) {
    const pngBlob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!pngBlob) continue;
    const pngBytes = await pngBlob.arrayBuffer();
    const img = await pdfDoc.embedPng(pngBytes);
    const page = pdfDoc.addPage([canvas.width, canvas.height]);
    page.drawImage(img, { x: 0, y: 0, width: canvas.width, height: canvas.height });
  }
  const bytes = await pdfDoc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

async function textToDocxBlob(title: string, text: string): Promise<Blob> {
  const lines = text.split(/\r?\n/);
  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: title })],
    }),
    ...lines.map(
      (line) =>
        new Paragraph({
          children: [new TextRun({ text: line })],
        })
    ),
  ];
  const doc = new Document({
    sections: [{ children }],
  });
  return Packer.toBlob(doc);
}

function htmlToPlainAndBlocks(html: string): { text: string; blocks: StyledBlock[]; md: string } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const blocks: StyledBlock[] = [];
  const mdLines: string[] = [];
  const textLines: string[] = [];

  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'noscript'].includes(tag)) return;
    if (tag === 'h1') {
      const t = (el.textContent || '').trim();
      if (t) {
        blocks.push({ text: t, heading: 1 });
        mdLines.push(`# ${t}\n`);
        textLines.push(t);
      }
      return;
    }
    if (tag === 'h2') {
      const t = (el.textContent || '').trim();
      if (t) {
        blocks.push({ text: t, heading: 2 });
        mdLines.push(`## ${t}\n`);
        textLines.push(t);
      }
      return;
    }
    if (['h3', 'h4', 'h5', 'h6'].includes(tag)) {
      const t = (el.textContent || '').trim();
      if (t) {
        blocks.push({ text: t, heading: 3 });
        mdLines.push(`### ${t}\n`);
        textLines.push(t);
      }
      return;
    }
    if (tag === 'li') {
      const t = (el.textContent || '').trim();
      if (t) {
        blocks.push({ text: `• ${t}` });
        mdLines.push(`- ${t}`);
        textLines.push(`• ${t}`);
      }
      return;
    }
    if (tag === 'tr') {
      const cells = Array.from(el.querySelectorAll('th, td')).map((c) =>
        (c.textContent || '').trim()
      );
      const rowStr = cells.join(' | ');
      if (rowStr.trim()) {
        blocks.push({ text: rowStr, isMono: true });
        mdLines.push(`| ${rowStr} |`);
        textLines.push(cells.join('\t'));
      }
      return;
    }
    if (['p', 'pre', 'blockquote'].includes(tag)) {
      const t = (el.textContent || '').trim();
      if (t) {
        blocks.push({ text: t, isMono: tag === 'pre' });
        mdLines.push(`${t}\n`);
        textLines.push(t);
      }
      return;
    }
    if (el.children.length > 0) {
      Array.from(el.children).forEach(walk);
    } else {
      const t = (el.textContent || '').trim();
      if (t) {
        blocks.push({ text: t });
        mdLines.push(t);
        textLines.push(t);
      }
    }
  };

  if (doc.body) {
    Array.from(doc.body.children).forEach(walk);
    if (blocks.length === 0 && doc.body.textContent?.trim()) {
      const raw = doc.body.textContent.trim();
      blocks.push({ text: raw });
      mdLines.push(raw);
      textLines.push(raw);
    }
  }

  return {
    blocks,
    text: textLines.join('\n'),
    md: mdLines.join('\n'),
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parsePageRange(rangeStr: string, maxPages: number): number[] {
  const clean = rangeStr.trim();
  if (!clean) {
    return Array.from({ length: maxPages }, (_, i) => i);
  }
  const set = new Set<number>();
  for (const part of clean.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const rangeMatch = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const a = Math.max(1, parseInt(rangeMatch[1], 10));
      const b = Math.min(maxPages, parseInt(rangeMatch[2], 10));
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
        set.add(i - 1);
      }
    } else if (/^\d+$/.test(trimmed)) {
      const n = parseInt(trimmed, 10);
      if (n >= 1 && n <= maxPages) set.add(n - 1);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

function makeOutput(
  name: string,
  blob: Blob,
  sourceName: string,
  kind: ConvertedOutputFile['kind']
): ConvertedOutputFile {
  return {
    id: `out_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    mime: blob.type || 'application/octet-stream',
    size: blob.size,
    blob,
    url: URL.createObjectURL(blob),
    sourceName,
    kind,
  };
}

// ---------------------------------------------------------------------------
// Main Universal Conversion Entry Point
// ---------------------------------------------------------------------------
export async function convertFiles(
  files: File[],
  target: ConvertTargetFormat,
  opts: ConvertOptions = {}
): Promise<ConvertedOutputFile[]> {
  if (!files.length) return [];
  const quality = opts.quality ?? 0.92;
  const pdfScale = opts.pdfScale ?? 2;
  const onProgress = opts.onProgress;
  const outputs: ConvertedOutputFile[] = [];

  // 1. Archive everything directly into a single ZIP
  if (target === 'zip') {
    onProgress?.(20, 'იქმნება ZIP არქივი...');
    const zip = new JSZip();
    files.forEach((f) => zip.file(f.name, f));
    const blob = await zip.generateAsync({ type: 'blob' }, (meta) => {
      onProgress?.(20 + Math.round(meta.percent * 0.75), 'იკუმშება ფაილები...');
    });
    const outName = files.length === 1 ? `${getBaseName(files[0].name)}.zip` : `archive_${Date.now()}.zip`;
    return [makeOutput(outName, blob, files.map((f) => f.name).join(', '), 'archive')];
  }

  // 2. Extract ZIP archives
  if (target === 'extract-zip') {
    for (let fi = 0; fi < files.length; fi++) {
      const f = files[fi];
      onProgress?.(Math.round(((fi + 0.2) / files.length) * 100), `იხსნება ${f.name}...`);
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      const entries = Object.values(zip.files).filter((e) => !e.dir);
      for (const entry of entries) {
        const blob = await entry.async('blob');
        const ext = getExtension(entry.name);
        const kind: ConvertedOutputFile['kind'] = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(ext)
          ? 'image'
          : ['mp4', 'webm', 'mov'].includes(ext)
          ? 'video'
          : ['mp3', 'wav', 'ogg', 'm4a'].includes(ext)
          ? 'audio'
          : 'document';
        outputs.push(makeOutput(entry.name.split('/').pop() || entry.name, blob, f.name, kind));
      }
    }
    return outputs;
  }

  // 3. Merge multiple PDFs (or mixed Images + PDFs) into 1 unified PDF
  if (target === 'pdf-merge' || (target === 'pdf' && files.length > 1 && files.every((f) => ['image', 'pdf'].includes(detectFileCategory(f))))) {
    const mergedPdf = await PDFDocument.create();
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      onProgress?.(Math.round(((i + 0.5) / files.length) * 90), `ემატება ${f.name}...`);
      const cat = detectFileCategory(f);
      if (cat === 'pdf') {
        const src = await PDFDocument.load(await f.arrayBuffer());
        const copied = await mergedPdf.copyPages(src, src.getPageIndices());
        copied.forEach((p) => mergedPdf.addPage(p));
      } else if (cat === 'image') {
        const canvas = await loadImageToCanvas(f);
        const pngBlob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
        if (pngBlob) {
          const img = await mergedPdf.embedPng(await pngBlob.arrayBuffer());
          const page = mergedPdf.addPage([canvas.width, canvas.height]);
          page.drawImage(img, { x: 0, y: 0, width: canvas.width, height: canvas.height });
        }
      }
    }
    const bytes = await mergedPdf.save();
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    return [makeOutput(`merged_${Date.now()}.pdf`, blob, files.map((f) => f.name).join(', '), 'document')];
  }

  // 4. Per-file conversions
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const base = getBaseName(file.name);
    const cat = detectFileCategory(file);
    const stepBase = (i / files.length) * 100;
    onProgress?.(Math.round(stepBase + 10), `მუშავდება ${file.name}...`);

    // A) IMAGE INPUT
    if (cat === 'image') {
      const canvas = await loadImageToCanvas(
        file,
        target === 'jpg' || target === 'bmp' ? '#ffffff' : undefined
      );

      if (target === 'png' || target === 'jpg' || target === 'webp' || target === 'bmp' || target === 'ico' || target === 'svg') {
        if (target === 'svg' && getExtension(file.name) === 'svg') {
          outputs.push(makeOutput(`${base}.svg`, file, file.name, 'image'));
        } else {
          const enc = await encodeCanvas(canvas, target, quality);
          outputs.push(makeOutput(`${base}.${enc.ext}`, enc.blob, file.name, 'image'));
        }
      } else if (target === 'pdf') {
        const pdfBlob = await canvasesToPdfBlob([canvas]);
        outputs.push(makeOutput(`${base}.pdf`, pdfBlob, file.name, 'document'));
      } else if (target === 'html') {
        const dataUrl = canvas.toDataURL('image/png');
        const html = `<!doctype html><html lang="ka"><head><meta charset="utf-8"><title>${escapeHtml(
          base
        )}</title></head><body style="margin:0;display:flex;justify-content:center;background:#111;"><img src="${dataUrl}" alt="${escapeHtml(
          file.name
        )}" style="max-width:100%;height:auto;"/></body></html>`;
        outputs.push(makeOutput(`${base}.html`, new Blob([html], { type: 'text/html' }), file.name, 'document'));
      } else if (target === 'txt') {
        const dataUrl = canvas.toDataURL('image/png');
        outputs.push(makeOutput(`${base}_base64.txt`, new Blob([dataUrl], { type: 'text/plain' }), file.name, 'document'));
      } else if (target === 'docx') {
        const pngBlob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
        if (!pngBlob) throw new Error('PNG ბუფერი ვერ შეიქმნა.');
        const scale = Math.min(1, 560 / canvas.width);
        const doc = new Document({
          sections: [
            {
              children: [
                new Paragraph({
                  children: [
                    new ImageRun({
                      type: 'png',
                      data: new Uint8Array(await pngBlob.arrayBuffer()),
                      transformation: {
                        width: Math.round(canvas.width * scale),
                        height: Math.round(canvas.height * scale),
                      },
                    }),
                  ],
                }),
              ],
            },
          ],
        });
        const docxBlob = await Packer.toBlob(doc);
        outputs.push(makeOutput(`${base}.docx`, docxBlob, file.name, 'document'));
      }
      continue;
    }

    // B) PDF INPUT
    if (cat === 'pdf') {
      const arrayBuf = await file.arrayBuffer();

      if (target === 'pdf-split') {
        const srcDoc = await PDFDocument.load(arrayBuf);
        const indices = parsePageRange(opts.pdfPageRange || '', srcDoc.getPageCount());
        if (!indices.length) {
          throw new Error('მიუთითე სწორი გვერდების დიაპაზონი (მაგ: 1-3, 5).');
        }
        const newDoc = await PDFDocument.create();
        const copied = await newDoc.copyPages(srcDoc, indices);
        copied.forEach((p) => newDoc.addPage(p));
        const bytes = await newDoc.save();
        outputs.push(
          makeOutput(
            `${base}_pages.pdf`,
            new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
            file.name,
            'document'
          )
        );
        continue;
      }

      const pdfTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuf) });
      const pdfDoc = await pdfTask.promise;
      const numPages = pdfDoc.numPages;

      if (target === 'jpg' || target === 'png' || target === 'webp') {
        for (let p = 1; p <= numPages; p++) {
          onProgress?.(
            Math.round(stepBase + (p / numPages) * (100 / files.length)),
            `${file.name} · გვერდი ${p}/${numPages}`
          );
          const page = await pdfDoc.getPage(p);
          const viewport = page.getViewport({ scale: pdfScale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          const enc = await encodeCanvas(canvas, target, quality);
          const suffix = numPages > 1 ? `_page-${p}` : '';
          outputs.push(makeOutput(`${base}${suffix}.${enc.ext}`, enc.blob, file.name, 'image'));
        }
      } else {
        const pageTexts: string[] = [];
        for (let p = 1; p <= numPages; p++) {
          onProgress?.(
            Math.round(stepBase + (p / numPages) * (100 / files.length)),
            `ტექსტის ამოღება ${p}/${numPages}`
          );
          const page = await pdfDoc.getPage(p);
          const content = await page.getTextContent();
          const line = content.items
            .map((it: any) => (typeof it.str === 'string' ? it.str : ''))
            .join(' ');
          pageTexts.push(line.trim());
        }
        const joinedText = pageTexts.map((t, idx) => `--- გვერდი ${idx + 1} ---\n${t}`).join('\n\n');

        if (target === 'txt') {
          outputs.push(makeOutput(`${base}.txt`, new Blob([joinedText], { type: 'text/plain;charset=utf-8' }), file.name, 'document'));
        } else if (target === 'md') {
          const md = pageTexts.map((t, idx) => `## გვერდი ${idx + 1}\n\n${t}`).join('\n\n');
          outputs.push(makeOutput(`${base}.md`, new Blob([md], { type: 'text/markdown;charset=utf-8' }), file.name, 'document'));
        } else if (target === 'html') {
          const html = `<!doctype html><html lang="ka"><head><meta charset="utf-8"><title>${escapeHtml(
            base
          )}</title><style>body{font-family:system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;line-height:1.7;}</style></head><body><h1>${escapeHtml(
            base
          )}</h1>${pageTexts
            .map((t, idx) => `<section><h3>გვერდი ${idx + 1}</h3><p>${escapeHtml(t)}</p></section>`)
            .join('')}</body></html>`;
          outputs.push(makeOutput(`${base}.html`, new Blob([html], { type: 'text/html;charset=utf-8' }), file.name, 'document'));
        } else if (target === 'docx') {
          const docxBlob = await textToDocxBlob(base, joinedText);
          outputs.push(makeOutput(`${base}.docx`, docxBlob, file.name, 'document'));
        }
      }
      continue;
    }

    // C) WORD (.DOCX) INPUT
    if (cat === 'word') {
      const arrayBuf = await file.arrayBuffer();
      const htmlRes = await mammoth.convertToHtml({ arrayBuffer: arrayBuf });
      const parsed = htmlToPlainAndBlocks(htmlRes.value || '');

      if (target === 'html') {
        const html = `<!doctype html><html lang="ka"><head><meta charset="utf-8"><title>${escapeHtml(
          base
        )}</title><style>body{font-family:system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;line-height:1.7;}</style></head><body>${
          htmlRes.value
        }</body></html>`;
        outputs.push(makeOutput(`${base}.html`, new Blob([html], { type: 'text/html;charset=utf-8' }), file.name, 'document'));
      } else if (target === 'txt') {
        const raw = await mammoth.extractRawText({ arrayBuffer: arrayBuf });
        outputs.push(
          makeOutput(
            `${base}.txt`,
            new Blob([raw.value || parsed.text], { type: 'text/plain;charset=utf-8' }),
            file.name,
            'document'
          )
        );
      } else if (target === 'md') {
        outputs.push(makeOutput(`${base}.md`, new Blob([parsed.md], { type: 'text/markdown;charset=utf-8' }), file.name, 'document'));
      } else if (target === 'pdf' || target === 'png' || target === 'jpg' || target === 'webp') {
        const canvases = renderBlocksToCanvases(
          parsed.blocks.length ? parsed.blocks : [{ text: parsed.text || 'ცარიელი დოკუმენტი' }]
        );
        if (target === 'pdf') {
          const pdfBlob = await canvasesToPdfBlob(canvases);
          outputs.push(makeOutput(`${base}.pdf`, pdfBlob, file.name, 'document'));
        } else {
          for (let p = 0; p < canvases.length; p++) {
            const enc = await encodeCanvas(canvases[p], target, quality);
            const suffix = canvases.length > 1 ? `_page-${p + 1}` : '';
            outputs.push(makeOutput(`${base}${suffix}.${enc.ext}`, enc.blob, file.name, 'image'));
          }
        }
      }
      continue;
    }

    // D) SPREADSHEET / DATA INPUT (XLSX, XLS, CSV, TSV, JSON, XML)
    if (cat === 'spreadsheet' || cat === 'data') {
      const ext = getExtension(file.name);
      let wb: XLSX.WorkBook;

      if (ext === 'json') {
        const rawText = await file.text();
        const parsedJson = JSON.parse(rawText);
        const rows = Array.isArray(parsedJson) ? parsedJson : [parsedJson];
        const ws = XLSX.utils.json_to_sheet(rows);
        wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Data');
      } else {
        const data = await file.arrayBuffer();
        wb = XLSX.read(data, { type: 'array' });
      }

      const firstSheetName = wb.SheetNames[0];
      const firstSheet = wb.Sheets[firstSheetName];

      if (target === 'xlsx') {
        const outBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
        outputs.push(
          makeOutput(
            `${base}.xlsx`,
            new Blob([outBuf], {
              type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            }),
            file.name,
            'document'
          )
        );
      } else if (target === 'csv') {
        const csv = XLSX.utils.sheet_to_csv(firstSheet);
        outputs.push(makeOutput(`${base}.csv`, new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }), file.name, 'document'));
      } else if (target === 'tsv') {
        const tsv = XLSX.utils.sheet_to_csv(firstSheet, { FS: '\t' });
        outputs.push(makeOutput(`${base}.tsv`, new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8' }), file.name, 'document'));
      } else if (target === 'json') {
        const jsonRows = XLSX.utils.sheet_to_json(firstSheet);
        outputs.push(
          makeOutput(
            `${base}.json`,
            new Blob([JSON.stringify(jsonRows, null, 2)], { type: 'application/json;charset=utf-8' }),
            file.name,
            'document'
          )
        );
      } else if (target === 'html') {
        const tableHtml = XLSX.utils.sheet_to_html(firstSheet);
        outputs.push(makeOutput(`${base}.html`, new Blob([tableHtml], { type: 'text/html;charset=utf-8' }), file.name, 'document'));
      } else if (target === 'txt' || target === 'pdf' || target === 'docx' || target === 'png' || target === 'jpg') {
        const txt = XLSX.utils.sheet_to_csv(firstSheet, { FS: '  |  ' });
        if (target === 'txt') {
          outputs.push(makeOutput(`${base}.txt`, new Blob([txt], { type: 'text/plain;charset=utf-8' }), file.name, 'document'));
        } else if (target === 'docx') {
          outputs.push(makeOutput(`${base}.docx`, await textToDocxBlob(base, txt), file.name, 'document'));
        } else {
          const canvases = renderBlocksToCanvases([{ text: base, heading: 1 }, { text: txt, isMono: true }]);
          if (target === 'pdf') {
            outputs.push(makeOutput(`${base}.pdf`, await canvasesToPdfBlob(canvases), file.name, 'document'));
          } else {
            for (let p = 0; p < canvases.length; p++) {
              const enc = await encodeCanvas(canvases[p], target, quality);
              outputs.push(
                makeOutput(`${base}${canvases.length > 1 ? `_p${p + 1}` : ''}.${enc.ext}`, enc.blob, file.name, 'image')
              );
            }
          }
        }
      }
      continue;
    }

    // E) TEXT / MARKDOWN / HTML INPUT
    if (cat === 'text' || cat === 'other') {
      const raw = await file.text();
      const ext = getExtension(file.name);
      const isHtml = ext === 'html' || ext === 'htm';
      const parsed = isHtml
        ? htmlToPlainAndBlocks(raw)
        : { text: raw, md: raw, blocks: [{ text: raw }] as StyledBlock[] };

      if (target === 'txt') {
        outputs.push(makeOutput(`${base}.txt`, new Blob([parsed.text], { type: 'text/plain;charset=utf-8' }), file.name, 'document'));
      } else if (target === 'md') {
        outputs.push(makeOutput(`${base}.md`, new Blob([parsed.md], { type: 'text/markdown;charset=utf-8' }), file.name, 'document'));
      } else if (target === 'html') {
        const html = isHtml
          ? raw
          : `<!doctype html><html lang="ka"><head><meta charset="utf-8"><title>${escapeHtml(
              base
            )}</title><style>body{font-family:system-ui,sans-serif;max-width:820px;margin:2rem auto;padding:0 1rem;white-space:pre-wrap;line-height:1.65;}</style></head><body>${escapeHtml(
              raw
            )}</body></html>`;
        outputs.push(makeOutput(`${base}.html`, new Blob([html], { type: 'text/html;charset=utf-8' }), file.name, 'document'));
      } else if (target === 'docx') {
        outputs.push(makeOutput(`${base}.docx`, await textToDocxBlob(base, parsed.text), file.name, 'document'));
      } else if (target === 'pdf' || target === 'png' || target === 'jpg') {
        const canvases = renderBlocksToCanvases(parsed.blocks);
        if (target === 'pdf') {
          outputs.push(makeOutput(`${base}.pdf`, await canvasesToPdfBlob(canvases), file.name, 'document'));
        } else {
          for (let p = 0; p < canvases.length; p++) {
            const enc = await encodeCanvas(canvases[p], target, quality);
            outputs.push(
              makeOutput(`${base}${canvases.length > 1 ? `_p${p + 1}` : ''}.${enc.ext}`, enc.blob, file.name, 'image')
            );
          }
        }
      }
      continue;
    }

    // F) AUDIO INPUT (Decode -> WAV PCM, or WebM)
    if (cat === 'audio') {
      if (target === 'wav') {
        onProgress?.(45, `აუდიოს დეკოდირება (${file.name})...`);
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        try {
          const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
          const wavBlob = audioBufferToWavBlob(decoded);
          outputs.push(makeOutput(`${base}.wav`, wavBlob, file.name, 'audio'));
        } finally {
          await ctx.close().catch(() => {});
        }
      } else if (target === 'webm') {
        const url = URL.createObjectURL(file);
        try {
          const audio = new Audio(url);
          audio.crossOrigin = 'anonymous';
          const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : 'audio/webm';
          const captureStreamFn = (audio as unknown as { captureStream?: () => MediaStream }).captureStream;
          if (!captureStreamFn) {
            throw new Error('ბრაუზერს აუდიო ნაკადის WebM კოდირება არ აქვს — სცადე WAV ფორმატი.');
          }
          await audio.play();
          const stream = captureStreamFn.call(audio);
          const rec = new MediaRecorder(stream, { mimeType: mime });
          const chunks: BlobPart[] = [];
          rec.ondataavailable = (e) => {
            if (e.data.size > 0) chunks.push(e.data);
          };
          const done = new Promise<Blob>((resolve) => {
            rec.onstop = () => resolve(new Blob(chunks, { type: mime }));
          });
          rec.start();
          audio.onended = () => {
            if (rec.state !== 'inactive') rec.stop();
          };
          const outBlob = await done;
          outputs.push(makeOutput(`${base}.webm`, outBlob, file.name, 'audio'));
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      continue;
    }

    // G) VIDEO INPUT (Frame Capture / Audio Extract / Video Re-encode / PDF Contact Sheet)
    if (cat === 'video') {
      const url = URL.createObjectURL(file);
      try {
        if (target === 'wav') {
          onProgress?.(40, 'ვიდეოდან აუდიო ბილიკის ამოღება...');
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          try {
            const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
            outputs.push(makeOutput(`${base}.wav`, audioBufferToWavBlob(decoded), file.name, 'audio'));
          } finally {
            await ctx.close().catch(() => {});
          }
          continue;
        }

        const video = document.createElement('video');
        video.src = url;
        video.muted = true;
        video.playsInline = true;
        await new Promise<void>((resolve, reject) => {
          video.onloadedmetadata = () => resolve();
          video.onerror = () => reject(new Error(`ვიდეო "${file.name}" ვერ ჩაიტვირთა.`));
        });

        const w = video.videoWidth || 1280;
        const h = video.videoHeight || 720;
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;

        if (target === 'jpg' || target === 'png') {
          video.currentTime = Math.min(duration * 0.15, Math.max(0.2, duration / 2));
          await new Promise<void>((r) => {
            video.onseeked = () => r();
          });
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          c.getContext('2d')!.drawImage(video, 0, 0, w, h);
          const enc = await encodeCanvas(c, target, quality);
          outputs.push(makeOutput(`${base}_frame.${enc.ext}`, enc.blob, file.name, 'image'));
        } else if (target === 'pdf') {
          // 4-frame contact sheet PDF
          const sheet = document.createElement('canvas');
          sheet.width = 1240;
          sheet.height = 1754;
          const sctx = sheet.getContext('2d')!;
          sctx.fillStyle = '#ffffff';
          sctx.fillRect(0, 0, sheet.width, sheet.height);
          sctx.fillStyle = '#0f172a';
          sctx.font = '700 30px "Noto Sans Georgian", system-ui, sans-serif';
          sctx.fillText(file.name, 60, 75);

          const times = [0.1, 0.35, 0.65, 0.9].map((ratio) => ratio * duration);
          for (let tIdx = 0; tIdx < times.length; tIdx++) {
            video.currentTime = times[tIdx];
            await new Promise<void>((r) => {
              video.onseeked = () => r();
            });
            const col = tIdx % 2;
            const row = Math.floor(tIdx / 2);
            const boxW = 540;
            const boxH = Math.round((boxW / w) * h);
            const x = 60 + col * 580;
            const y = 130 + row * (boxH + 70);
            sctx.drawImage(video, x, y, boxW, boxH);
            sctx.font = '600 18px system-ui, sans-serif';
            sctx.fillText(`${times[tIdx].toFixed(1)}s`, x, y + boxH + 26);
          }
          outputs.push(makeOutput(`${base}_frames.pdf`, await canvasesToPdfBlob([sheet]), file.name, 'document'));
        } else if (target === 'webm' || target === 'mp4') {
          const desiredMime =
            target === 'mp4' && MediaRecorder.isTypeSupported('video/mp4')
              ? 'video/mp4'
              : MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
              ? 'video/webm;codecs=vp9,opus'
              : 'video/webm';

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const cctx = canvas.getContext('2d')!;
          const stream = canvas.captureStream(30);
          const rec = new MediaRecorder(stream, { mimeType: desiredMime });
          const chunks: BlobPart[] = [];
          rec.ondataavailable = (e) => {
            if (e.data.size > 0) chunks.push(e.data);
          };

          const done = new Promise<Blob>((resolve) => {
            rec.onstop = () => resolve(new Blob(chunks, { type: desiredMime }));
          });

          video.currentTime = 0;
          video.muted = false;
          rec.start(250);
          await video.play();

          let raf = 0;
          const draw = () => {
            cctx.drawImage(video, 0, 0, w, h);
            onProgress?.(Math.min(96, Math.round((video.currentTime / duration) * 100)), `კოდირება ${Math.round(video.currentTime)}წ / ${Math.round(duration)}წ`);
            if (!video.paused && !video.ended) {
              raf = requestAnimationFrame(draw);
            }
          };
          raf = requestAnimationFrame(draw);

          await new Promise<void>((resolve) => {
            video.onended = () => {
              cancelAnimationFrame(raf);
              if (rec.state !== 'inactive') rec.stop();
              resolve();
            };
          });

          const outBlob = await done;
          const outExt = desiredMime.includes('mp4') ? 'mp4' : 'webm';
          outputs.push(makeOutput(`${base}.${outExt}`, outBlob, file.name, 'video'));
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    }
  }

  onProgress?.(100, 'დასრულდა!');
  return outputs;
}
