import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileImage,
  FilePlus2,
  FileText,
  Hash,
  Layers,
  Loader2,
  Minimize2,
  Pencil,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { degrees, PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { formatBytes, getBaseName, type ConvertedOutputFile } from '../utils/fileConverter';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfToolId =
  | 'merge'
  | 'split'
  | 'organize'
  | 'compress'
  | 'watermark'
  | 'numbers'
  | 'img2pdf'
  | 'pdf2img'
  | 'pdf2word';

interface PdfStudioPanelProps {
  incomingFiles?: File[];
  onSendImageToPhotoEditor?: (file: File) => void;
}

interface OrganizedPage {
  uid: string;
  origIndex: number; // 0-based
  rotate: number; // 0 | 90 | 180 | 270
  thumbUrl: string;
}

const PDF_TOOLS: {
  id: PdfToolId;
  title: string;
  desc: string;
  icon: React.ReactNode;
  multi?: boolean;
  acceptImages?: boolean;
}[] = [
  {
    id: 'merge',
    title: 'PDF გაერთიანება',
    desc: 'რამდენიმე PDF-ის შეერთება ერთ ფაილად',
    icon: <FilePlus2 size={16} />,
    multi: true,
  },
  {
    id: 'split',
    title: 'დაყოფა / ამოჭრა',
    desc: 'დიაპაზონის ამოღება ან ყველა გვერდი ZIP-ში',
    icon: <Scissors size={16} />,
  },
  {
    id: 'organize',
    title: 'გვერდების ორგანიზება',
    desc: 'შემობრუნება, გადაადგილება და გვერდების წაშლა',
    icon: <Layers size={16} />,
  },
  {
    id: 'compress',
    title: 'PDF შეკუმშვა',
    desc: 'ფაილის ზომის შემცირება ხარისხის არჩევით',
    icon: <Minimize2 size={16} />,
  },
  {
    id: 'watermark',
    title: 'წყლის ნიშანი',
    desc: 'ქართული/ინგლისური Watermark ყველა გვერდზე',
    icon: <Stamp size={16} />,
  },
  {
    id: 'numbers',
    title: 'გვერდების ნუმერაცია',
    desc: 'ავტომატური ნომრების დამატება გვერდებზე',
    icon: <Hash size={16} />,
  },
  {
    id: 'img2pdf',
    title: 'სურათები → PDF',
    desc: 'JPG / PNG / WebP სურათების PDF-ად აწყობა',
    icon: <FileImage size={16} />,
    multi: true,
    acceptImages: true,
  },
  {
    id: 'pdf2img',
    title: 'PDF → სურათები',
    desc: 'გვერდების JPG/PNG-ად ექსპორტი & რედაქტირება',
    icon: <Sparkles size={16} />,
  },
  {
    id: 'pdf2word',
    title: 'PDF → Word / TXT',
    desc: 'ტექსტის ამოღება DOCX და TXT ფორმატში',
    icon: <FileText size={16} />,
  },
];

function triggerDownload(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function parsePageIndices(rangeStr: string, totalPages: number): number[] {
  const clean = rangeStr.trim();
  if (!clean) return Array.from({ length: totalPages }, (_, i) => i);
  const out: number[] = [];
  const seen = new Set<number>();
  for (const part of clean.split(',')) {
    const seg = part.trim();
    if (!seg) continue;
    if (seg.includes('-')) {
      const [aStr, bStr] = seg.split('-');
      const a = parseInt(aStr.trim(), 10);
      const b = parseInt(bStr.trim(), 10);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      const step = a <= b ? 1 : -1;
      for (let p = a; step > 0 ? p <= b : p >= b; p += step) {
        if (p >= 1 && p <= totalPages && !seen.has(p - 1)) {
          seen.add(p - 1);
          out.push(p - 1);
        }
      }
    } else {
      const n = parseInt(seg, 10);
      if (Number.isFinite(n) && n >= 1 && n <= totalPages && !seen.has(n - 1)) {
        seen.add(n - 1);
        out.push(n - 1);
      }
    }
  }
  return out;
}

// Unicode/Georgian-safe rasterized text stamp for pdf-lib
async function renderTextStampPng(
  text: string,
  opts: { fontSize: number; color: string; opacity: number; rotateDeg?: number }
): Promise<{ pngBytes: Uint8Array; width: number; height: number }> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = `700 ${opts.fontSize}px "Noto Sans Georgian", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const textW = Math.ceil(metrics.width) + 28;
  const textH = Math.ceil(opts.fontSize * 1.45) + 20;
  const rad = ((opts.rotateDeg || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const boxW = Math.max(40, Math.ceil(textW * cos + textH * sin) + 16);
  const boxH = Math.max(30, Math.ceil(textW * sin + textH * cos) + 16);

  canvas.width = boxW * 2;
  canvas.height = boxH * 2;
  ctx.scale(2, 2);
  ctx.translate(boxW / 2, boxH / 2);
  if (rad) ctx.rotate(rad);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opts.opacity));
  ctx.fillStyle = opts.color;
  ctx.fillText(text, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG stamp failed'))), 'image/png');
  });
  return {
    pngBytes: new Uint8Array(await blob.arrayBuffer()),
    width: boxW,
    height: boxH,
  };
}

export const PdfStudioPanel: React.FC<PdfStudioPanelProps> = ({
  incomingFiles,
  onSendImageToPhotoEditor,
}) => {
  const [activeTool, setActiveTool] = useState<PdfToolId>('merge');
  const [files, setFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Split options
  const [splitMode, setSplitMode] = useState<'range' | 'all_pages'>('range');
  const [splitRange, setSplitRange] = useState('1-3');

  // Organize pages
  const [orgPages, setOrgPages] = useState<OrganizedPage[]>([]);
  const [loadingThumbs, setLoadingThumbs] = useState(false);

  // Compress options
  const [compressLevel, setCompressLevel] = useState<'extreme' | 'balanced' | 'high'>('balanced');

  // Watermark options
  const [wmText, setWmText] = useState('სასწავლო მასალა · კონფიდენციალური');
  const [wmColor, setWmColor] = useState('#dc2626');
  const [wmOpacity, setWmOpacity] = useState(0.28);
  const [wmSize, setWmSize] = useState(34);
  const [wmAngle, setWmAngle] = useState(-35);

  // Page numbers options
  const [numPosition, setNumPosition] = useState<'bottom-center' | 'bottom-right' | 'top-right'>(
    'bottom-center'
  );
  const [numFormat, setNumFormat] = useState<'slash' | 'simple' | 'ka'>('slash');
  const [numStart, setNumStart] = useState(1);

  // Img -> PDF options
  const [imgPageSize, setImgPageSize] = useState<'a4' | 'fit'>('a4');

  // PDF -> Img options
  const [exportImgFormat, setExportImgFormat] = useState<'png' | 'jpg'>('png');
  const [exportImgScale, setExportImgScale] = useState<1.5 | 2 | 3>(2);

  // PDF -> Word options
  const [wordFormat, setWordFormat] = useState<'docx' | 'txt'>('docx');

  // Execution state
  const [busy, setBusy] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [results, setResults] = useState<ConvertedOutputFile[]>([]);
  const [zipBusy, setZipBusy] = useState(false);

  const revokeResults = useCallback((list: ConvertedOutputFile[]) => {
    list.forEach((r) => {
      try {
        URL.revokeObjectURL(r.url);
      } catch {
        // ignore
      }
    });
  }, []);

  useEffect(() => {
    return () => revokeResults(results);
  }, [results, revokeResults]);

  useEffect(() => {
    if (incomingFiles?.length) {
      setFiles((prev) => [...prev, ...incomingFiles]);
    }
  }, [incomingFiles]);

  const currentToolMeta = PDF_TOOLS.find((t) => t.id === activeTool)!;
  const acceptsImages = Boolean(currentToolMeta.acceptImages);

  const loadFiles = useCallback(
    async (list: FileList | File[]) => {
      const incoming = Array.from(list).filter((f) => {
        if (acceptsImages) {
          return f.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(f.name);
        }
        return f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
      });
      if (!incoming.length) {
        setErrorMsg(
          acceptsImages
            ? 'აირჩიე სურათის ფაილები (JPG, PNG, WEBP).'
            : 'აირჩიე PDF ფაილი (.pdf).'
        );
        return;
      }
      setErrorMsg('');
      if (currentToolMeta.multi) {
        setFiles((prev) => [...prev, ...incoming]);
      } else {
        setFiles([incoming[0]]);
      }
    },
    [acceptsImages, currentToolMeta.multi]
  );

  // Render thumbnails automatically when in 'organize' mode
  useEffect(() => {
    if (activeTool !== 'organize' || !files[0]) {
      setOrgPages([]);
      return;
    }
    const target = files[0];
    if (target.type !== 'application/pdf' && !target.name.toLowerCase().endsWith('.pdf')) return;
    let alive = true;
    setLoadingThumbs(true);
    setOrgPages([]);
    (async () => {
      try {
        const buf = await target.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
        const pages: OrganizedPage[] = [];
        for (let p = 1; p <= doc.numPages; p++) {
          if (!alive) return;
          const page = await doc.getPage(p);
          const vp = page.getViewport({ scale: 0.45 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(vp.width);
          canvas.height = Math.round(vp.height);
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
          pages.push({
            uid: `pg_${p}_${Date.now()}`,
            origIndex: p - 1,
            rotate: 0,
            thumbUrl: canvas.toDataURL('image/jpeg', 0.8),
          });
        }
        if (alive) setOrgPages(pages);
      } catch (e) {
        if (alive) setErrorMsg(e instanceof Error ? e.message : 'PDF გვერდების ჩატვირთვა ვერ მოხერხდა.');
      } finally {
        if (alive) setLoadingThumbs(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [activeTool, files]);

  const moveFile = (idx: number, dir: -1 | 1) => {
    const swap = idx + dir;
    if (swap < 0 || swap >= files.length) return;
    setFiles((prev) => {
      const next = [...prev];
      const t = next[idx];
      next[idx] = next[swap];
      next[swap] = t;
      return next;
    });
  };

  const makeOut = (
    name: string,
    blob: Blob,
    sourceName: string,
    kind: ConvertedOutputFile['kind'] = 'document'
  ): ConvertedOutputFile => ({
    id: 'pdfout_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    name,
    mime: blob.type || 'application/pdf',
    size: blob.size,
    blob,
    url: URL.createObjectURL(blob),
    sourceName,
    kind,
  });

  const handleRun = async () => {
    if (!files.length || busy) return;
    setBusy(true);
    setErrorMsg('');
    setProgressPct(5);
    setProgressMsg('მუშავდება PDF...');
    revokeResults(results);
    setResults([]);

    try {
      const outs: ConvertedOutputFile[] = [];

      if (activeTool === 'merge') {
        if (files.length < 2) {
          throw new Error('გასაერთიანებლად დაამატე მინიმუმ 2 PDF ფაილი.');
        }
        const merged = await PDFDocument.create();
        for (let i = 0; i < files.length; i++) {
          setProgressPct(Math.round(((i + 0.5) / files.length) * 90));
          setProgressMsg(`შეერთება: ${files[i].name}`);
          const src = await PDFDocument.load(await files[i].arrayBuffer());
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const bytes = await merged.save();
        outs.push(
          makeOut(
            `merged_${files.length}_files.pdf`,
            new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
            files.map((f) => f.name).join(', ')
          )
        );
      } else if (activeTool === 'split') {
        const file = files[0];
        const base = getBaseName(file.name);
        const src = await PDFDocument.load(await file.arrayBuffer());
        const total = src.getPageCount();
        if (splitMode === 'range') {
          const idxs = parsePageIndices(splitRange, total);
          if (!idxs.length) throw new Error(`მიუთითე სწორი გვერდები (1–${total}).`);
          const doc = await PDFDocument.create();
          const copied = await doc.copyPages(src, idxs);
          copied.forEach((p) => doc.addPage(p));
          const bytes = await doc.save();
          outs.push(
            makeOut(
              `${base}_split.pdf`,
              new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
              file.name
            )
          );
        } else {
          for (let i = 0; i < total; i++) {
            setProgressPct(Math.round(((i + 1) / total) * 95));
            setProgressMsg(`გვერდი ${i + 1}/${total}`);
            const single = await PDFDocument.create();
            const [pg] = await single.copyPages(src, [i]);
            single.addPage(pg);
            const bytes = await single.save();
            outs.push(
              makeOut(
                `${base}_page_${i + 1}.pdf`,
                new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
                file.name
              )
            );
          }
        }
      } else if (activeTool === 'organize') {
        const file = files[0];
        if (!orgPages.length) throw new Error('დასამუშავებელი გვერდები ვერ მოიძებნა.');
        const src = await PDFDocument.load(await file.arrayBuffer());
        const outDoc = await PDFDocument.create();
        for (let i = 0; i < orgPages.length; i++) {
          const item = orgPages[i];
          const [copied] = await outDoc.copyPages(src, [item.origIndex]);
          if (item.rotate !== 0) {
            const existingRot = copied.getRotation().angle || 0;
            copied.setRotation(degrees((existingRot + item.rotate) % 360));
          }
          outDoc.addPage(copied);
        }
        const bytes = await outDoc.save();
        outs.push(
          makeOut(
            `${getBaseName(file.name)}_organized.pdf`,
            new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
            file.name
          )
        );
      } else if (activeTool === 'compress') {
        const file = files[0];
        const cfg =
          compressLevel === 'extreme'
            ? { scale: 1.0, q: 0.45 }
            : compressLevel === 'balanced'
            ? { scale: 1.35, q: 0.65 }
            : { scale: 1.75, q: 0.82 };
        const pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
          .promise;
        const outDoc = await PDFDocument.create();
        for (let p = 1; p <= pdfDoc.numPages; p++) {
          setProgressPct(Math.round((p / pdfDoc.numPages) * 92));
          setProgressMsg(`შეკუმშვა ${p}/${pdfDoc.numPages}`);
          const page = await pdfDoc.getPage(p);
          const origVp = page.getViewport({ scale: 1 });
          const renderVp = page.getViewport({ scale: cfg.scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(renderVp.width);
          canvas.height = Math.round(renderVp.height);
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
          const jpgBlob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Compress failed'))), 'image/jpeg', cfg.q);
          });
          const jpgImg = await outDoc.embedJpg(await jpgBlob.arrayBuffer());
          const pdfPage = outDoc.addPage([origVp.width, origVp.height]);
          pdfPage.drawImage(jpgImg, { x: 0, y: 0, width: origVp.width, height: origVp.height });
        }
        const bytes = await outDoc.save({ useObjectStreams: true });
        outs.push(
          makeOut(
            `${getBaseName(file.name)}_compressed.pdf`,
            new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
            file.name
          )
        );
      } else if (activeTool === 'watermark') {
        const file = files[0];
        if (!wmText.trim()) throw new Error('შეიყვანე წყლის ნიშნის ტექსტი.');
        const doc = await PDFDocument.load(await file.arrayBuffer());
        const stamp = await renderTextStampPng(wmText.trim(), {
          fontSize: wmSize,
          color: wmColor,
          opacity: wmOpacity,
          rotateDeg: wmAngle,
        });
        const img = await doc.embedPng(stamp.pngBytes);
        const pages = doc.getPages();
        pages.forEach((pg) => {
          const { width, height } = pg.getSize();
          const scale = Math.min(1, (width * 0.86) / stamp.width);
          const drawW = stamp.width * scale;
          const drawH = stamp.height * scale;
          pg.drawImage(img, {
            x: (width - drawW) / 2,
            y: (height - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        });
        const bytes = await doc.save();
        outs.push(
          makeOut(
            `${getBaseName(file.name)}_watermarked.pdf`,
            new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
            file.name
          )
        );
      } else if (activeTool === 'numbers') {
        const file = files[0];
        const doc = await PDFDocument.load(await file.arrayBuffer());
        const pages = doc.getPages();
        const total = pages.length;
        for (let i = 0; i < total; i++) {
          setProgressPct(Math.round(((i + 1) / total) * 92));
          const displayNum = numStart + i;
          const label =
            numFormat === 'slash'
              ? `${displayNum} / ${numStart + total - 1}`
              : numFormat === 'ka'
              ? `გვ. ${displayNum}`
              : `${displayNum}`;
          const stamp = await renderTextStampPng(label, {
            fontSize: 12,
            color: '#1e293b',
            opacity: 0.85,
          });
          const img = await doc.embedPng(stamp.pngBytes);
          const pg = pages[i];
          const { width, height } = pg.getSize();
          const x =
            numPosition === 'bottom-center'
              ? (width - stamp.width) / 2
              : width - stamp.width - 20;
          const y = numPosition === 'top-right' ? height - stamp.height - 14 : 14;
          pg.drawImage(img, { x, y, width: stamp.width, height: stamp.height });
        }
        const bytes = await doc.save();
        outs.push(
          makeOut(
            `${getBaseName(file.name)}_numbered.pdf`,
            new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
            file.name
          )
        );
      } else if (activeTool === 'img2pdf') {
        const doc = await PDFDocument.create();
        for (let i = 0; i < files.length; i++) {
          setProgressPct(Math.round(((i + 1) / files.length) * 90));
          const f = files[i];
          const bitmap = await createImageBitmap(f);
          const c = document.createElement('canvas');
          c.width = bitmap.width;
          c.height = bitmap.height;
          c.getContext('2d')!.drawImage(bitmap, 0, 0);
          const pngBlob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
          const img = await doc.embedPng(await pngBlob.arrayBuffer());
          if (imgPageSize === 'fit') {
            const pg = doc.addPage([bitmap.width, bitmap.height]);
            pg.drawImage(img, { x: 0, y: 0, width: bitmap.width, height: bitmap.height });
          } else {
            const isLandscape = bitmap.width > bitmap.height;
            const pw = isLandscape ? 842 : 595;
            const ph = isLandscape ? 595 : 842;
            const margin = 24;
            const scale = Math.min((pw - margin * 2) / bitmap.width, (ph - margin * 2) / bitmap.height);
            const dw = bitmap.width * scale;
            const dh = bitmap.height * scale;
            const pg = doc.addPage([pw, ph]);
            pg.drawImage(img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
          }
        }
        const bytes = await doc.save();
        outs.push(
          makeOut(
            `images_${files.length}_pages.pdf`,
            new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
            files[0].name
          )
        );
      } else if (activeTool === 'pdf2img') {
        const file = files[0];
        const base = getBaseName(file.name);
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
          .promise;
        const mime = exportImgFormat === 'jpg' ? 'image/jpeg' : 'image/png';
        for (let p = 1; p <= doc.numPages; p++) {
          setProgressPct(Math.round((p / doc.numPages) * 94));
          setProgressMsg(`გვერდი ${p}/${doc.numPages}`);
          const page = await doc.getPage(p);
          const vp = page.getViewport({ scale: exportImgScale });
          const c = document.createElement('canvas');
          c.width = Math.round(vp.width);
          c.height = Math.round(vp.height);
          const ctx = c.getContext('2d')!;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
          const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), mime, 0.92));
          outs.push(
            makeOut(
              `${base}_p${p}.${exportImgFormat}`,
              blob,
              file.name,
              'image'
            )
          );
        }
      } else if (activeTool === 'pdf2word') {
        const file = files[0];
        const base = getBaseName(file.name);
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
          .promise;
        const pagesText: string[] = [];
        for (let p = 1; p <= doc.numPages; p++) {
          setProgressPct(Math.round((p / doc.numPages) * 90));
          const page = await doc.getPage(p);
          const content = await page.getTextContent();
          const txt = content.items
            .map((it) => ('str' in it && typeof it.str === 'string' ? it.str : ''))
            .join(' ')
            .trim();
          pagesText.push(txt);
        }
        if (wordFormat === 'txt') {
          const joined = pagesText
            .map((t, i) => `--- გვერდი ${i + 1} ---\n${t}`)
            .join('\n\n');
          outs.push(
            makeOut(
              `${base}.txt`,
              new Blob([joined], { type: 'text/plain;charset=utf-8' }),
              file.name
            )
          );
        } else {
          const children: Paragraph[] = [
            new Paragraph({ text: base, heading: HeadingLevel.HEADING_1 }),
          ];
          pagesText.forEach((t, i) => {
            children.push(
              new Paragraph({
                heading: HeadingLevel.HEADING_3,
                children: [new TextRun({ text: `გვერდი ${i + 1}`, bold: true })],
              })
            );
            children.push(new Paragraph({ children: [new TextRun(t || '')] }));
          });
          const docx = new Document({ sections: [{ children }] });
          const blob = await Packer.toBlob(docx);
          outs.push(makeOut(`${base}.docx`, blob, file.name));
        }
      }

      setProgressPct(100);
      setProgressMsg('მზადაა!');
      setResults(outs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF დამუშავება ვერ მოხერხდა.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadZip = async () => {
    if (!results.length || zipBusy) return;
    setZipBusy(true);
    try {
      const zip = new JSZip();
      results.forEach((r) => zip.file(r.name, r.blob));
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `ilovepdf_studio_${Date.now()}.zip`);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setZipBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* iLovePDF Tool Grid Selector */}
      <div
        className="rounded-2xl p-4 space-y-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="m-0 text-sm sm:text-base font-extrabold flex items-center gap-2">
              <FileText size={18} style={{ color: 'var(--subj-accent)' }} />
              <span>iLovePDF სტუდია — ყველა PDF ინსტრუმენტი ბრაუზერში</span>
            </h2>
            <p className="m-0 mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
              გაერთიანება, დაყოფა, გვერდების შემობრუნება/წაშლა, შეკუმშვა, წყლის ნიშანი, ნუმერაცია და ფორმატების გადაყვანა სრული კონფიდენციალურობით.
            </p>
          </div>
          {files.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFiles([]);
                setOrgPages([]);
                revokeResults(results);
                setResults([]);
                setErrorMsg('');
              }}
              className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1"
            >
              <Trash2 size={13} />
              <span>გასუფთავება</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {PDF_TOOLS.map((tool) => {
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  if (activeTool !== tool.id) {
                    const prevImages = currentToolMeta.acceptImages;
                    const nextImages = Boolean(tool.acceptImages);
                    if (prevImages !== nextImages) {
                      setFiles([]);
                    }
                    setActiveTool(tool.id);
                    setErrorMsg('');
                    revokeResults(results);
                    setResults([]);
                  }
                }}
                className="rounded-xl p-2.5 text-left cursor-pointer transition-all flex flex-col gap-1"
                style={{
                  background: active ? 'var(--subj-soft)' : 'var(--card-2)',
                  border: `1.5px solid ${active ? 'var(--subj-accent)' : 'var(--border)'}`,
                  color: active ? 'var(--subj-text)' : 'var(--text)',
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  <span style={{ color: 'var(--subj-accent)' }}>{tool.icon}</span>
                  <span className="truncate">{tool.title}</span>
                </div>
                <div className="text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--muted)' }}>
                  {tool.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Upload & File Ordering */}
        <div
          className="xl:col-span-6 rounded-2xl p-4 space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-extrabold flex items-center gap-1.5">
              <Upload size={15} style={{ color: 'var(--subj-accent)' }} />
              <span>
                1. {acceptsImages ? 'ატვირთე სურათები' : currentToolMeta.multi ? 'ატვირთე PDF ფაილები' : 'ატვირთე PDF ფაილი'}
              </span>
            </div>
            {files.length > 0 && (
              <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                {files.length} ფაილი
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple={Boolean(currentToolMeta.multi)}
            accept={acceptsImages ? 'image/png,image/jpeg,image/webp' : 'application/pdf,.pdf'}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void loadFiles(e.target.files);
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
              if (e.dataTransfer.files) void loadFiles(e.dataTransfer.files);
            }}
            className="rounded-xl p-6 text-center cursor-pointer transition-all"
            style={{
              background: dragActive ? 'var(--subj-soft)' : 'var(--card-2)',
              border: `2px dashed ${dragActive ? 'var(--subj-accent)' : 'var(--border)'}`,
            }}
          >
            <Upload size={22} className="mx-auto mb-2" style={{ color: 'var(--subj-accent)' }} />
            <div className="text-xs sm:text-sm font-extrabold">
              დააკლიკე ან ჩააგდე {acceptsImages ? 'JPG / PNG / WEBP სურათები' : 'PDF ფაილი'}
            </div>
            <div className="text-[11px] mt-1" style={{ color: 'var(--muted)' }}>
              {currentToolMeta.title} · მუშავდება სრულად ლოკალურად
            </div>
          </div>

          {files.length > 0 && (
            <div className="space-y-1.5 max-h-[280px] overflow-y-auto nice-scroll pr-1">
              {files.map((f, idx) => (
                <div
                  key={`${f.name}_${idx}`}
                  className="rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">
                      {idx + 1}. {f.name}
                    </div>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                      {formatBytes(f.size)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {currentToolMeta.multi && files.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveFile(idx, -1)}
                          className="ep-btn !p-1.5 disabled:opacity-35"
                          title="ზემოთ"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === files.length - 1}
                          onClick={() => moveFile(idx, 1)}
                          className="ep-btn !p-1.5 disabled:opacity-35"
                          title="ქვემოთ"
                        >
                          <ArrowDown size={12} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setFiles((p) => p.filter((_, i) => i !== idx))}
                      className="ep-btn !p-1.5"
                      title="ამოღება"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Tool Parameters + Action */}
        <div
          className="xl:col-span-6 rounded-2xl p-4 space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="text-sm font-extrabold flex items-center gap-1.5">
            <span style={{ color: 'var(--subj-accent)' }}>{currentToolMeta.icon}</span>
            <span>2. {currentToolMeta.title} — პარამეტრები</span>
          </div>

          {activeTool === 'merge' && (
            <div className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
              დაალაგე PDF ფაილები სასურველი რიგითობით მარცხნივ ისრებით (`↑` `↓`) და დააჭირე გაერთიანებას.
            </div>
          )}

          {activeTool === 'split' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSplitMode('range')}
                  className={`ep-btn !py-1.5 !px-3 text-xs font-bold ${splitMode === 'range' ? 'primary' : ''}`}
                >
                  გვერდების დიაპაზონის ამოჭრა
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode('all_pages')}
                  className={`ep-btn !py-1.5 !px-3 text-xs font-bold ${splitMode === 'all_pages' ? 'primary' : ''}`}
                >
                  ყველა გვერდის ცალ-ცალკე დაყოფა
                </button>
              </div>
              {splitMode === 'range' && (
                <div>
                  <label className="block text-xs font-bold mb-1">გვერდები (მაგ: 1-3, 5, 7-8)</label>
                  <input
                    type="text"
                    value={splitRange}
                    onChange={(e) => setSplitRange(e.target.value)}
                    placeholder="1-3, 5"
                    className="ep-input w-full text-xs"
                  />
                </div>
              )}
            </div>
          )}

          {activeTool === 'organize' && (
            <div className="space-y-2">
              {loadingThumbs ? (
                <div className="text-xs flex items-center gap-2 py-4" style={{ color: 'var(--muted)' }}>
                  <Loader2 size={15} className="animate-spin" />
                  <span>იტვირთება გვერდების ესკიზები...</span>
                </div>
              ) : orgPages.length === 0 ? (
                <div className="text-xs py-2" style={{ color: 'var(--muted)' }}>
                  ატვირთე PDF მარცხნივ და აქ გამოჩნდება თითოეული გვერდი შემობრუნებისა და წაშლის ღილაკებით.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto nice-scroll pr-1">
                  {orgPages.map((pg, idx) => (
                    <div
                      key={pg.uid}
                      className="rounded-xl p-2 space-y-1.5"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="h-28 rounded-lg overflow-hidden bg-white flex items-center justify-center">
                        <img
                          src={pg.thumbUrl}
                          alt={`გვერდი ${pg.origIndex + 1}`}
                          className="max-h-full max-w-full object-contain transition-transform"
                          style={{ transform: `rotate(${pg.rotate}deg)` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                        <span>გვ. #{pg.origIndex + 1}</span>
                        {pg.rotate !== 0 && <span style={{ color: 'var(--subj-text)' }}>{pg.rotate}°</span>}
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setOrgPages((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, rotate: (x.rotate + 270) % 360 } : x
                              )
                            )
                          }
                          className="ep-btn !p-1 text-[11px]"
                          title="-90°"
                        >
                          <RotateCcw size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOrgPages((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, rotate: (x.rotate + 90) % 360 } : x
                              )
                            )
                          }
                          className="ep-btn !p-1 text-[11px]"
                          title="+90°"
                        >
                          <RotateCw size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setOrgPages((prev) => {
                              const next = [...prev];
                              const tmp = next[idx - 1];
                              next[idx - 1] = next[idx];
                              next[idx] = tmp;
                              return next;
                            })
                          }
                          className="ep-btn !p-1 text-[11px] disabled:opacity-35"
                          title="წინ"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={orgPages.length <= 1}
                          onClick={() => setOrgPages((prev) => prev.filter((_, i) => i !== idx))}
                          className="ep-btn danger-btn !p-1 text-[11px] disabled:opacity-35"
                          title="წაშლა"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTool === 'compress' && (
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'extreme' as const, label: 'მაქსიმალური შეკუმშვა (მცირე ზომა)' },
                { id: 'balanced' as const, label: 'რეკომენდებული (ბალანსი)' },
                { id: 'high' as const, label: 'მაღალი ხარისხი (მინიმალური კლება)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCompressLevel(opt.id)}
                  className={`ep-btn !py-1.5 !px-3 text-xs font-bold ${
                    compressLevel === opt.id ? 'primary' : ''
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {activeTool === 'watermark' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold mb-1">წყლის ნიშნის ტექსტი</label>
                <input
                  type="text"
                  value={wmText}
                  onChange={(e) => setWmText(e.target.value)}
                  className="ep-input w-full text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">ფერი</label>
                <input
                  type="color"
                  value={wmColor}
                  onChange={(e) => setWmColor(e.target.value)}
                  className="ep-color"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1 tabular-nums">
                  გამჭვირვალობა ({Math.round(wmOpacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={10}
                  max={85}
                  value={Math.round(wmOpacity * 100)}
                  onChange={(e) => setWmOpacity(Number(e.target.value) / 100)}
                  className="w-full accent-[var(--subj-accent)]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1 tabular-nums">ზომა ({wmSize}px)</label>
                <input
                  type="range"
                  min={16}
                  max={72}
                  value={wmSize}
                  onChange={(e) => setWmSize(Number(e.target.value))}
                  className="w-full accent-[var(--subj-accent)]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1 tabular-nums">დახრის კუთხე ({wmAngle}°)</label>
                <input
                  type="range"
                  min={-60}
                  max={60}
                  value={wmAngle}
                  onChange={(e) => setWmAngle(Number(e.target.value))}
                  className="w-full accent-[var(--subj-accent)]"
                />
              </div>
            </div>
          )}

          {activeTool === 'numbers' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={numPosition}
                onChange={(e) => setNumPosition(e.target.value as typeof numPosition)}
                className="ep-select text-xs"
              >
                <option value="bottom-center">ქვემოთ ცენტრში</option>
                <option value="bottom-right">ქვემოთ მარჯვნივ</option>
                <option value="top-right">ზემოთ მარჯვნივ</option>
              </select>
              <select
                value={numFormat}
                onChange={(e) => setNumFormat(e.target.value as typeof numFormat)}
                className="ep-select text-xs"
              >
                <option value="slash">1 / N</option>
                <option value="ka">გვ. 1</option>
                <option value="simple">1, 2, 3...</option>
              </select>
              <input
                type="number"
                min={1}
                value={numStart}
                onChange={(e) => setNumStart(Math.max(1, Number(e.target.value) || 1))}
                className="ep-input text-xs tabular-nums"
                placeholder="საწყისი გვ."
              />
            </div>
          )}

          {activeTool === 'img2pdf' && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setImgPageSize('a4')}
                className={`ep-btn !py-1.5 !px-3 text-xs font-bold ${imgPageSize === 'a4' ? 'primary' : ''}`}
              >
                A4 ფორმატი (ავტო-ორიენტაცია)
              </button>
              <button
                type="button"
                onClick={() => setImgPageSize('fit')}
                className={`ep-btn !py-1.5 !px-3 text-xs font-bold ${imgPageSize === 'fit' ? 'primary' : ''}`}
              >
                სურათის ორიგინალი ზომა
              </button>
            </div>
          )}

          {activeTool === 'pdf2img' && (
            <div className="flex flex-wrap gap-2">
              <select
                value={exportImgFormat}
                onChange={(e) => setExportImgFormat(e.target.value as 'png' | 'jpg')}
                className="ep-select text-xs"
              >
                <option value="png">PNG (მკაფიო)</option>
                <option value="jpg">JPG (მსუბუქი)</option>
              </select>
              <select
                value={exportImgScale}
                onChange={(e) => setExportImgScale(Number(e.target.value) as 1.5 | 2 | 3)}
                className="ep-select text-xs"
              >
                <option value={1.5}>1.5x სწრაფი</option>
                <option value={2}>2x სტანდარტული</option>
                <option value={3}>3x HD ხარისხი</option>
              </select>
            </div>
          )}

          {activeTool === 'pdf2word' && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setWordFormat('docx')}
                className={`ep-btn !py-1.5 !px-3 text-xs font-bold ${wordFormat === 'docx' ? 'primary' : ''}`}
              >
                Word (.docx)
              </button>
              <button
                type="button"
                onClick={() => setWordFormat('txt')}
                className={`ep-btn !py-1.5 !px-3 text-xs font-bold ${wordFormat === 'txt' ? 'primary' : ''}`}
              >
                ტექსტური (.txt)
              </button>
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

          {busy && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{progressMsg || 'მუშავდება...'}</span>
                <span className="tabular-nums">{progressPct}%</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--card-2)' }}>
                <div
                  className="h-full transition-all duration-200"
                  style={{ width: `${progressPct}%`, background: 'var(--subj-accent)' }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={busy || !files.length}
            onClick={() => void handleRun()}
            className="ep-btn primary w-full !py-2.5 text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : currentToolMeta.icon}
            <span>{busy ? 'მიმდინარეობს დამუშავება...' : `${currentToolMeta.title} — შესრულება`}</span>
          </button>
        </div>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div
          className="rounded-2xl p-4 space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-extrabold flex items-center gap-2">
              <Check size={16} style={{ color: 'var(--ok)' }} />
              <span className="tabular-nums">დამუშავებული ფაილები ({results.length})</span>
              {activeTool === 'compress' && files[0] && results[0] && (
                <span className="text-xs font-bold" style={{ color: 'var(--ok)' }}>
                  {formatBytes(files[0].size)} → {formatBytes(results[0].size)} (
                  {Math.max(0, Math.round((1 - results[0].size / Math.max(1, files[0].size)) * 100))}%
                  შემცირება)
                </span>
              )}
            </div>

            {results.length > 1 && (
              <button
                type="button"
                disabled={zipBusy}
                onClick={() => void handleDownloadZip()}
                className="ep-btn primary !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
              >
                {zipBusy ? <Loader2 size={13} className="animate-spin" /> : <Archive size={13} />}
                <span>ყველას ZIP-ად ჩამოტვირთვა</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {results.map((r) => (
              <div
                key={r.id}
                className="rounded-xl p-3 flex flex-col justify-between gap-2.5"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                {r.kind === 'image' && (
                  <div className="rounded-lg overflow-hidden h-32 bg-white flex items-center justify-center">
                    <img src={r.url} alt={r.name} className="max-h-full max-w-full object-contain" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">{r.name}</div>
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                    {formatBytes(r.size)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => triggerDownload(r.url, r.name)}
                    className="ep-btn primary flex-1 !py-1.5 !px-2.5 text-xs inline-flex items-center justify-center gap-1"
                  >
                    <Download size={13} />
                    <span>ჩამოტვირთვა</span>
                  </button>
                  {r.kind === 'image' && onSendImageToPhotoEditor && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendImageToPhotoEditor(
                          new File([r.blob], r.name, { type: r.mime || 'image/png' })
                        )
                      }
                      className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1"
                      title="ფოტო ედიტორში გახსნა"
                    >
                      <Pencil size={13} />
                      <span>ედიტორი</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
