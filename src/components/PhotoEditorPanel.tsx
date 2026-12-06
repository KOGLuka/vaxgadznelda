import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Circle,
  Crop,
  Download,
  FileText,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  MousePointer,
  Pencil,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Square,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';

type EditorTool = 'select' | 'brush' | 'rect' | 'circle' | 'arrow' | 'text' | 'crop';
type CropAspect = 'free' | '1:1' | '16:9' | '4:3' | '9:16';

interface Adjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  grayscale: number;
  sepia: number;
}

const DEFAULT_ADJ: Adjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  grayscale: 0,
  sepia: 0,
};

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PhotoEditorPanelProps {
  externalFile?: { file: File; nonce: number } | null;
  onSendToConverter?: (file: File) => void;
  onOpenPdfStudio?: () => void;
}

export const PhotoEditorPanel: React.FC<PhotoEditorPanelProps> = ({
  externalFile,
  onSendToConverter,
  onOpenPdfStudio,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [hasImage, setHasImage] = useState(false);
  const [fileName, setFileName] = useState('edited_image');
  const [dimensions, setDimensions] = useState({ w: 0, h: 0 });
  const [tool, setTool] = useState<EditorTool>('brush');
  const [color, setColor] = useState('#38bdf8');
  const [brushSize, setBrushSize] = useState(6);
  const [textInput, setTextInput] = useState('სათაური / შენიშვნა');
  const [textSize, setTextSize] = useState(32);
  const [adj, setAdj] = useState<Adjustments>(DEFAULT_ADJ);
  const [cropAspect, setCropAspect] = useState<CropAspect>('free');
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [historyLen, setHistoryLen] = useState(0);
  const [exportFormat, setExportFormat] = useState<'png' | 'jpg' | 'webp' | 'pdf'>('png');
  const [exportQuality, setExportQuality] = useState(92);
  const [notice, setNotice] = useState('');

  // Drawing pointer tracking
  const isDrawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotBeforeStrokeRef = useRef<ImageData | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2600);
  };

  const buildFilterString = useCallback((a: Adjustments) => {
    return `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%) blur(${a.blur}px) grayscale(${a.grayscale}%) sepia(${a.sepia}%)`;
  }, []);

  // Re-composite baseCanvas + adjustments onto visible display canvas
  const renderDisplay = useCallback(
    (overlayCrop?: CropRect | null) => {
      const display = canvasRef.current;
      const base = baseCanvasRef.current;
      if (!display || !base) return;
      if (display.width !== base.width || display.height !== base.height) {
        display.width = base.width;
        display.height = base.height;
      }
      const ctx = display.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, display.width, display.height);
      ctx.save();
      ctx.filter = buildFilterString(adj);
      ctx.drawImage(base, 0, 0);
      ctx.restore();

      const activeCrop = overlayCrop !== undefined ? overlayCrop : cropRect;
      if (tool === 'crop' && activeCrop && Math.abs(activeCrop.w) > 4 && Math.abs(activeCrop.h) > 4) {
        const rx = activeCrop.w >= 0 ? activeCrop.x : activeCrop.x + activeCrop.w;
        const ry = activeCrop.h >= 0 ? activeCrop.y : activeCrop.y + activeCrop.h;
        const rw = Math.abs(activeCrop.w);
        const rh = Math.abs(activeCrop.h);

        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, 0, display.width, ry);
        ctx.fillRect(0, ry + rh, display.width, display.height - (ry + rh));
        ctx.fillRect(0, ry, rx, rh);
        ctx.fillRect(rx + rw, ry, display.width - (rx + rw), rh);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(2, display.width / 400);
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.restore();
      }
    },
    [adj, buildFilterString, cropRect, tool]
  );

  useEffect(() => {
    if (hasImage) {
      renderDisplay();
    }
  }, [hasImage, adj, tool, cropRect, renderDisplay]);

  const pushHistory = () => {
    const base = baseCanvasRef.current;
    if (!base) return;
    const ctx = base.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, base.width, base.height);
    historyRef.current = [...historyRef.current.slice(-19), snap];
    setHistoryLen(historyRef.current.length);
  };

  const loadFile = useCallback(async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('სურათი ვერ ჩაიტვირთა.'));
        el.src = url;
      });

      const w = img.naturalWidth || img.width || 1024;
      const h = img.naturalHeight || img.height || 768;

      const base = document.createElement('canvas');
      base.width = w;
      base.height = h;
      base.getContext('2d')!.drawImage(img, 0, 0, w, h);

      const orig = document.createElement('canvas');
      orig.width = w;
      orig.height = h;
      orig.getContext('2d')!.drawImage(img, 0, 0, w, h);

      baseCanvasRef.current = base;
      originalCanvasRef.current = orig;
      historyRef.current = [];
      setHistoryLen(0);
      setAdj(DEFAULT_ADJ);
      setCropRect(null);
      setFileName(file.name.replace(/\.[^/.]+$/, '') || 'edited_image');
      setDimensions({ w, h });
      setHasImage(true);
    } catch {
      showNotice('ფაილის წაკითხვა ვერ მოხერხდა.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }, []);

  useEffect(() => {
    if (externalFile?.file) {
      loadFile(externalFile.file);
    }
  }, [externalFile, loadFile]);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const display = canvasRef.current;
    if (!display) return { x: 0, y: 0 };
    const rect = display.getBoundingClientRect();
    const scaleX = display.width / (rect.width || 1);
    const scaleY = display.height / (rect.height || 1);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const drawShape = (
    ctx: CanvasRenderingContext2D,
    shapeTool: EditorTool,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (shapeTool === 'rect') {
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    } else if (shapeTool === 'circle') {
      const rx = Math.abs(x2 - x1) / 2;
      const ry = Math.abs(y2 - y1) / 2;
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shapeTool === 'arrow') {
      const headLen = Math.max(14, brushSize * 3.2);
      const angle = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!hasImage || !baseCanvasRef.current) return;
    if (tool === 'select') return;
    const pt = getCanvasCoords(e);

    if (tool === 'text') {
      const txt = textInput.trim();
      if (!txt) return;
      pushHistory();
      const bctx = baseCanvasRef.current.getContext('2d')!;
      bctx.save();
      bctx.fillStyle = color;
      bctx.font = `700 ${textSize}px "Noto Sans Georgian", "Plus Jakarta Sans", sans-serif`;
      bctx.textBaseline = 'middle';
      bctx.fillText(txt, pt.x, pt.y);
      bctx.restore();
      renderDisplay();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    startPtRef.current = pt;

    if (tool === 'crop') {
      setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
      return;
    }

    pushHistory();
    const bctx = baseCanvasRef.current.getContext('2d')!;
    snapshotBeforeStrokeRef.current = bctx.getImageData(
      0,
      0,
      baseCanvasRef.current.width,
      baseCanvasRef.current.height
    );

    if (tool === 'brush') {
      bctx.save();
      bctx.strokeStyle = color;
      bctx.lineWidth = brushSize;
      bctx.lineCap = 'round';
      bctx.lineJoin = 'round';
      bctx.beginPath();
      bctx.moveTo(pt.x, pt.y);
      bctx.lineTo(pt.x + 0.01, pt.y + 0.01);
      bctx.stroke();
      bctx.restore();
      renderDisplay();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !baseCanvasRef.current || !startPtRef.current) return;
    const pt = getCanvasCoords(e);

    if (tool === 'crop') {
      let w = pt.x - startPtRef.current.x;
      let h = pt.y - startPtRef.current.y;
      if (cropAspect !== 'free') {
        const [aw, ah] = cropAspect.split(':').map(Number);
        const ratio = aw / ah;
        const signH = h >= 0 ? 1 : -1;
        h = (Math.abs(w) / ratio) * signH;
      }
      const nextCrop = { x: startPtRef.current.x, y: startPtRef.current.y, w, h };
      setCropRect(nextCrop);
      renderDisplay(nextCrop);
      return;
    }

    const bctx = baseCanvasRef.current.getContext('2d')!;
    if (tool === 'brush') {
      bctx.save();
      bctx.strokeStyle = color;
      bctx.lineWidth = brushSize;
      bctx.lineCap = 'round';
      bctx.lineJoin = 'round';
      bctx.beginPath();
      bctx.moveTo(startPtRef.current.x, startPtRef.current.y);
      bctx.lineTo(pt.x, pt.y);
      bctx.stroke();
      bctx.restore();
      startPtRef.current = pt;
      renderDisplay();
    } else if (
      (tool === 'rect' || tool === 'circle' || tool === 'arrow') &&
      snapshotBeforeStrokeRef.current
    ) {
      bctx.putImageData(snapshotBeforeStrokeRef.current, 0, 0);
      drawShape(bctx, tool, startPtRef.current.x, startPtRef.current.y, pt.x, pt.y);
      renderDisplay();
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    startPtRef.current = null;
    snapshotBeforeStrokeRef.current = null;
  };

  const handleUndo = () => {
    const base = baseCanvasRef.current;
    if (!base || historyRef.current.length === 0) return;
    const prev = historyRef.current[historyRef.current.length - 1];
    historyRef.current = historyRef.current.slice(0, -1);
    setHistoryLen(historyRef.current.length);
    base.width = prev.width;
    base.height = prev.height;
    base.getContext('2d')!.putImageData(prev, 0, 0);
    setDimensions({ w: prev.width, h: prev.height });
    renderDisplay();
  };

  const handleResetAll = () => {
    const orig = originalCanvasRef.current;
    if (!orig) return;
    pushHistory();
    const copy = document.createElement('canvas');
    copy.width = orig.width;
    copy.height = orig.height;
    copy.getContext('2d')!.drawImage(orig, 0, 0);
    baseCanvasRef.current = copy;
    setAdj(DEFAULT_ADJ);
    setCropRect(null);
    setDimensions({ w: orig.width, h: orig.height });
    renderDisplay(null);
    showNotice('სურათი დაბრუნდა საწყის მდგომარეობაში.');
  };

  const applyRotate = (deg: 90 | -90) => {
    const base = baseCanvasRef.current;
    if (!base) return;
    pushHistory();
    const rotated = document.createElement('canvas');
    rotated.width = base.height;
    rotated.height = base.width;
    const rctx = rotated.getContext('2d')!;
    rctx.translate(rotated.width / 2, rotated.height / 2);
    rctx.rotate((deg * Math.PI) / 180);
    rctx.drawImage(base, -base.width / 2, -base.height / 2);
    baseCanvasRef.current = rotated;
    setCropRect(null);
    setDimensions({ w: rotated.width, h: rotated.height });
    renderDisplay(null);
  };

  const applyFlip = (axis: 'h' | 'v') => {
    const base = baseCanvasRef.current;
    if (!base) return;
    pushHistory();
    const flipped = document.createElement('canvas');
    flipped.width = base.width;
    flipped.height = base.height;
    const fctx = flipped.getContext('2d')!;
    fctx.translate(axis === 'h' ? base.width : 0, axis === 'v' ? base.height : 0);
    fctx.scale(axis === 'h' ? -1 : 1, axis === 'v' ? -1 : 1);
    fctx.drawImage(base, 0, 0);
    baseCanvasRef.current = flipped;
    renderDisplay();
  };

  const applyCrop = () => {
    const base = baseCanvasRef.current;
    if (!base || !cropRect) return;
    const rx = Math.max(0, Math.round(cropRect.w >= 0 ? cropRect.x : cropRect.x + cropRect.w));
    const ry = Math.max(0, Math.round(cropRect.h >= 0 ? cropRect.y : cropRect.y + cropRect.h));
    const rw = Math.min(base.width - rx, Math.round(Math.abs(cropRect.w)));
    const rh = Math.min(base.height - ry, Math.round(Math.abs(cropRect.h)));
    if (rw < 10 || rh < 10) {
      showNotice('მონიშნე უფრო დიდი არე ამოსაჭრელად.');
      return;
    }
    pushHistory();
    const cropped = document.createElement('canvas');
    cropped.width = rw;
    cropped.height = rh;
    cropped.getContext('2d')!.drawImage(base, rx, ry, rw, rh, 0, 0, rw, rh);
    baseCanvasRef.current = cropped;
    setCropRect(null);
    setDimensions({ w: rw, h: rh });
    renderDisplay(null);
    showNotice(`მოჭრილია (${rw}×${rh} px)`);
  };

  const renderFinalFlatCanvas = (): HTMLCanvasElement | null => {
    const base = baseCanvasRef.current;
    if (!base) return null;
    const out = document.createElement('canvas');
    out.width = base.width;
    out.height = base.height;
    const ctx = out.getContext('2d')!;
    if (exportFormat === 'jpg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.filter = buildFilterString(adj);
    ctx.drawImage(base, 0, 0);
    return out;
  };

  const buildOutputFile = async (fmt: 'png' | 'jpg' | 'webp' | 'pdf'): Promise<File | null> => {
    const out = renderFinalFlatCanvas();
    if (!out) return null;
    if (fmt === 'pdf') {
      const pngBlob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
      if (!pngBlob) return null;
      const pdfDoc = await PDFDocument.create();
      const img = await pdfDoc.embedPng(await pngBlob.arrayBuffer());
      const page = pdfDoc.addPage([out.width, out.height]);
      page.drawImage(img, { x: 0, y: 0, width: out.width, height: out.height });
      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      return new File([blob], `${fileName}_edited.pdf`, { type: 'application/pdf' });
    }
    const mime = fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
    const blob = await new Promise<Blob | null>((r) =>
      out.toBlob(r, mime, exportQuality / 100)
    );
    if (!blob) return null;
    return new File([blob], `${fileName}_edited.${fmt}`, { type: mime });
  };

  const handleExport = async () => {
    const file = await buildOutputFile(exportFormat);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleSendToConverterClick = async () => {
    const file = await buildOutputFile('png');
    if (file && onSendToConverter) {
      onSendToConverter(file);
    }
  };

  const tools: { id: EditorTool; label: string; icon: React.ReactNode }[] = [
    { id: 'select', label: 'ნახვა', icon: <MousePointer size={15} /> },
    { id: 'brush', label: 'ფუნჯი', icon: <Pencil size={15} /> },
    { id: 'arrow', label: 'ისარი', icon: <ArrowUpRight size={15} /> },
    { id: 'rect', label: 'მართკუთხედი', icon: <Square size={15} /> },
    { id: 'circle', label: 'წრე', icon: <Circle size={15} /> },
    { id: 'text', label: 'ტექსტი', icon: <Type size={15} /> },
    { id: 'crop', label: 'მოჭრა', icon: <Crop size={15} /> },
  ];

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadFile(f);
          e.target.value = '';
        }}
      />

      {!hasImage ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f && f.type.startsWith('image/')) loadFile(f);
          }}
          className="rounded-2xl p-8 sm:p-12 text-center space-y-3"
          style={{
            background: 'var(--card-2)',
            border: '2px dashed var(--border)',
          }}
        >
          <div
            className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center"
            style={{
              background: 'var(--subj-soft)',
              color: 'var(--subj-text)',
              border: '1px solid var(--subj-accent)',
            }}
          >
            <ImageIcon size={26} />
          </div>
          <div className="text-base font-extrabold">ფოტო ედიტორი</div>
          <div className="text-xs max-w-[440px] mx-auto" style={{ color: 'var(--muted)' }}>
            ჩააგდე სურათი (PNG, JPG, WEBP, BMP, SVG) ან გადაიღე სქრინშოთი (`Alt+S`) მოჭრის,
            ანოტაციების, ფილტრებისა და ტექსტის დასამატებლად.
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="ep-btn primary inline-flex items-center gap-2"
          >
            <Upload size={16} />
            <span>სურათის არჩევა</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-4 items-start">
          {/* Left: Toolbar + Interactive Canvas */}
          <div className="space-y-3 min-w-0">
            {/* Top tool bar */}
            <div
              className="rounded-xl p-2 flex flex-wrap items-center justify-between gap-2"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex flex-wrap items-center gap-1">
                {tools.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTool(t.id)}
                    className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      tool === t.id ? 'active' : ''
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={historyLen === 0}
                  title="დაბრუნება (Undo)"
                  className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <Undo2 size={14} />
                  <span className="tabular-nums">({historyLen})</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAll}
                  title="თავიდან დაბრუნება"
                  className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1"
                >
                  <RefreshCw size={14} />
                  <span>საწყისი</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1"
                >
                  <Upload size={14} />
                  <span>სხვა ფოტო</span>
                </button>
              </div>
            </div>

            {/* Active tool sub-controls */}
            {(tool === 'brush' || tool === 'rect' || tool === 'circle' || tool === 'arrow' || tool === 'text' || tool === 'crop') && (
              <div
                className="rounded-xl px-3 py-2 flex flex-wrap items-center gap-3 text-xs"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                {tool === 'crop' ? (
                  <>
                    <span className="font-bold">პროპორცია:</span>
                    {(['free', '1:1', '16:9', '4:3', '9:16'] as CropAspect[]).map((asp) => (
                      <button
                        key={asp}
                        type="button"
                        onClick={() => setCropAspect(asp)}
                        className={`ep-btn !py-1 !px-2 text-xs min-h-[30px] ${
                          cropAspect === asp ? 'active' : ''
                        }`}
                      >
                        {asp === 'free' ? 'თავისუფალი' : asp}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={applyCrop}
                      disabled={!cropRect}
                      className="ep-btn primary !py-1 !px-3 text-xs min-h-[32px] disabled:opacity-45 inline-flex items-center gap-1.5"
                    >
                      <Crop size={13} />
                      <span>მონიშნულის მოჭრა</span>
                    </button>
                  </>
                ) : (
                  <>
                    <label className="flex items-center gap-1.5 font-semibold">
                      <span>ფერი</span>
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        className="ep-color !w-7 !h-7"
                      />
                    </label>
                    {tool === 'text' ? (
                      <>
                        <input
                          type="text"
                          value={textInput}
                          onChange={(e) => setTextInput(e.target.value)}
                          placeholder="დასამატებელი ტექსტი..."
                          className="ep-input !py-1 !px-2.5 text-xs min-h-[32px] w-48"
                        />
                        <label className="flex items-center gap-1.5 font-semibold tabular-nums">
                          <span>ზომა: {textSize}px</span>
                          <input
                            type="range"
                            min={14}
                            max={96}
                            value={textSize}
                            onChange={(e) => setTextSize(Number(e.target.value))}
                          />
                        </label>
                        <span style={{ color: 'var(--muted)' }}>დააკლიკე ფოტოზე ტექსტის დასასმელად</span>
                      </>
                    ) : (
                      <label className="flex items-center gap-1.5 font-semibold tabular-nums">
                        <span>სისქე: {brushSize}px</span>
                        <input
                          type="range"
                          min={2}
                          max={36}
                          value={brushSize}
                          onChange={(e) => setBrushSize(Number(e.target.value))}
                        />
                      </label>
                    )}
                  </>
                )}
              </div>
            )}

            {notice && (
              <div className="text-xs font-semibold px-1" style={{ color: 'var(--ok)' }}>
                {notice}
              </div>
            )}

            {/* Canvas Viewport */}
            <div
              className="rounded-2xl p-3 flex items-center justify-center overflow-auto max-h-[65dvh]"
              style={{
                background: 'repeating-conic-gradient(rgba(148,163,184,0.12) 0% 25%, transparent 0% 50%) 50% / 20px 20px',
                border: '1px solid var(--border)',
              }}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="max-w-full max-h-[58dvh] rounded-lg shadow-lg touch-none"
                style={{
                  cursor: tool === 'select' ? 'default' : tool === 'text' ? 'text' : 'crosshair',
                }}
              />
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
              {fileName} · {dimensions.w} × {dimensions.h} px
            </div>
          </div>

          {/* Right: Transform, Filters, Export */}
          <div className="space-y-3">
            {/* Transform */}
            <div
              className="rounded-xl p-3 space-y-2"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-bold">ტრანსფორმაცია</div>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => applyRotate(-90)}
                  title="მარცხნივ 90°"
                  className="ep-btn !p-2 min-h-[36px] flex items-center justify-center"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => applyRotate(90)}
                  title="მარჯვნივ 90°"
                  className="ep-btn !p-2 min-h-[36px] flex items-center justify-center"
                >
                  <RotateCw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => applyFlip('h')}
                  title="ჰორიზონტალური შებრუნება"
                  className="ep-btn !p-2 min-h-[36px] flex items-center justify-center"
                >
                  <FlipHorizontal size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => applyFlip('v')}
                  title="ვერტიკალური შებრუნება"
                  className="ep-btn !p-2 min-h-[36px] flex items-center justify-center"
                >
                  <FlipVertical size={15} />
                </button>
              </div>
            </div>

            {/* Filters */}
            <div
              className="rounded-xl p-3 space-y-2.5"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">ფილტრები და ფერები</span>
                <button
                  type="button"
                  onClick={() => setAdj(DEFAULT_ADJ)}
                  className="text-[11px] font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--subj-text)' }}
                >
                  განულება
                </button>
              </div>

              {/* Quick filter presets */}
              <div className="flex flex-wrap gap-1">
                {[
                  { label: 'ორიგინალი', val: DEFAULT_ADJ },
                  { label: 'შავ-თეთრი', val: { ...DEFAULT_ADJ, grayscale: 100, contrast: 112 } },
                  { label: 'სეპია', val: { ...DEFAULT_ADJ, sepia: 85, contrast: 105 } },
                  { label: 'მკვეთრი', val: { ...DEFAULT_ADJ, contrast: 125, saturation: 135 } },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setAdj(preset.val)}
                    className="ep-btn !py-1 !px-2 text-[11px] min-h-[28px]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {(
                [
                  { key: 'brightness', label: 'სიკაშკაშე', min: 40, max: 180, unit: '%' },
                  { key: 'contrast', label: 'კონტრასტი', min: 40, max: 180, unit: '%' },
                  { key: 'saturation', label: 'გაჯერება', min: 0, max: 200, unit: '%' },
                  { key: 'blur', label: 'დაბინდვა (Blur)', min: 0, max: 10, unit: 'px' },
                  { key: 'grayscale', label: 'შავ-თეთრი', min: 0, max: 100, unit: '%' },
                  { key: 'sepia', label: 'სეპია', min: 0, max: 100, unit: '%' },
                ] as const
              ).map((item) => (
                <label key={item.key} className="block text-[11px]">
                  <div className="flex justify-between mb-0.5 tabular-nums">
                    <span style={{ color: 'var(--muted)' }}>{item.label}</span>
                    <span className="font-bold">
                      {adj[item.key]}
                      {item.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={item.min}
                    max={item.max}
                    value={adj[item.key]}
                    onChange={(e) =>
                      setAdj((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))
                    }
                    className="w-full"
                  />
                </label>
              ))}
            </div>

            {/* Export */}
            <div
              className="rounded-xl p-3 space-y-2.5"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-bold">შენახვა და ექსპორტი</div>
              <div className="grid grid-cols-4 gap-1">
                {(['png', 'jpg', 'webp', 'pdf'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setExportFormat(fmt)}
                    className={`ep-btn !py-1.5 text-xs uppercase ${
                      exportFormat === fmt ? 'active' : ''
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
              {(exportFormat === 'jpg' || exportFormat === 'webp') && (
                <label className="block text-[11px] tabular-nums">
                  <div className="flex justify-between mb-0.5">
                    <span style={{ color: 'var(--muted)' }}>ხარისხი</span>
                    <span className="font-bold">{exportQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={exportQuality}
                    onChange={(e) => setExportQuality(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
              )}
              <button
                type="button"
                onClick={handleExport}
                className="ep-btn primary w-full min-h-[40px] flex items-center justify-center gap-2 font-bold"
              >
                <Download size={15} />
                <span>ჩამოტვირთვა ({exportFormat.toUpperCase()})</span>
              </button>
              {onSendToConverter && (
                <button
                  type="button"
                  onClick={handleSendToConverterClick}
                  className="ep-btn w-full min-h-[36px] text-xs flex items-center justify-center gap-1.5"
                >
                  <RefreshCw size={14} />
                  <span>სხვა ფორმატში კონვერტაცია</span>
                </button>
              )}
              {onOpenPdfStudio && (
                <button
                  type="button"
                  onClick={onOpenPdfStudio}
                  className="ep-btn w-full min-h-[36px] text-xs flex items-center justify-center gap-1.5"
                >
                  <FileText size={14} />
                  <span>iLovePDF სტუდია (გაერთიანება / დაყოფა / Watermark)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
