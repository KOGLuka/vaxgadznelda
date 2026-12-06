import React, { useRef, useState, useEffect } from 'react';
import {
  Pencil,
  Eraser,
  Square,
  Circle,
  Minus,
  Trash2,
  Download,
  Undo,
  Redo,
  Sparkles,
  Type,
  ArrowRight,
  Star as StarIcon,
} from 'lucide-react';

interface PathPoint {
  x: number;
  y: number;
}

interface DrawElement {
  id: string;
  type: 'pen' | 'eraser' | 'line' | 'rect' | 'circle' | 'arrow' | 'star' | 'text';
  points?: PathPoint[];
  text?: string;
  x?: number;
  y?: number;
  color: string;
  size: number;
}

export const UniversityWhiteboardView: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [elements, setElements] = useState<DrawElement[]>([]);
  const [history, setHistory] = useState<DrawElement[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [tool, setTool] = useState<'pen' | 'eraser' | 'line' | 'rect' | 'circle' | 'arrow' | 'star' | 'text'>('pen');
  const [color, setColor] = useState('#3b82f6');
  const [size, setSize] = useState<number>(3);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<PathPoint[]>([]);
  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(null);
  const [textInputVal, setTextInputVal] = useState('');
  const [textPos, setTextPos] = useState<{ x: number; y: number } | null>(null);

  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ffffff', '#0f172a'];

  useEffect(() => {
    redrawCanvas();
  }, [elements, currentPoints, textPos]);

  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background grid lines (University whiteboard style)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x < canvas.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Draw stored elements
    elements.forEach((el) => {
      ctx.strokeStyle = el.color;
      ctx.fillStyle = el.color;
      ctx.lineWidth = el.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (el.type === 'pen' && el.points && el.points.length > 0) {
        ctx.beginPath();
        ctx.moveTo(el.points[0].x, el.points[0].y);
        for (let i = 1; i < el.points.length; i++) {
          ctx.lineTo(el.points[i].x, el.points[i].y);
        }
        ctx.stroke();
      } else if (el.type === 'eraser' && el.points && el.points.length > 0) {
        // Eraser strokes erase by drawing background color or composite
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = el.size * 4;
        ctx.beginPath();
        ctx.moveTo(el.points[0].x, el.points[0].y);
        for (let i = 1; i < el.points.length; i++) {
          ctx.lineTo(el.points[i].x, el.points[i].y);
        }
        ctx.stroke();
      } else if (el.type === 'line' && el.points && el.points.length === 2) {
        ctx.beginPath();
        ctx.moveTo(el.points[0].x, el.points[0].y);
        ctx.lineTo(el.points[1].x, el.points[1].y);
        ctx.stroke();
      } else if (el.type === 'arrow' && el.points && el.points.length === 2) {
        const fromX = el.points[0].x;
        const fromY = el.points[0].y;
        const toX = el.points[1].x;
        const toY = el.points[1].y;
        
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.stroke();

        const angle = Math.atan2(toY - fromY, toX - fromX);
        const headLen = 15;
        ctx.beginPath();
        ctx.moveTo(toX, toY);
        ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
        ctx.lineTo(toX, toY);
        ctx.fillStyle = el.color;
        ctx.fill();
      } else if (el.type === 'rect' && el.points && el.points.length === 2) {
        const x = Math.min(el.points[0].x, el.points[1].x);
        const y = Math.min(el.points[0].y, el.points[1].y);
        const w = Math.abs(el.points[1].x - el.points[0].x);
        const h = Math.abs(el.points[1].y - el.points[0].y);
        ctx.strokeRect(x, y, w, h);
      } else if (el.type === 'circle' && el.points && el.points.length === 2) {
        const rx = Math.abs(el.points[1].x - el.points[0].x) / 2;
        const ry = Math.abs(el.points[1].y - el.points[0].y) / 2;
        const cx = (el.points[0].x + el.points[1].x) / 2;
        const cy = (el.points[0].y + el.points[1].y) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (el.type === 'star' && el.points && el.points.length === 2) {
        const cx = (el.points[0].x + el.points[1].x) / 2;
        const cy = (el.points[0].y + el.points[1].y) / 2;
        const r = Math.hypot(el.points[1].x - el.points[0].x, el.points[1].y - el.points[0].y) / 2;
        
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          const x = cx + r * Math.cos(angle);
          const y = cy + r * Math.sin(angle);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      } else if (el.type === 'text' && el.text && el.x !== undefined && el.y !== undefined) {
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(el.text, el.x, el.y);
      }
    });

    // Draw active current points if drawing
    if (isDrawing && currentPoints.length > 0) {
      ctx.strokeStyle = tool === 'eraser' ? '#0f172a' : color;
      ctx.lineWidth = tool === 'eraser' ? size * 4 : size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (tool === 'pen' || tool === 'eraser') {
        ctx.beginPath();
        ctx.moveTo(currentPoints[0].x, currentPoints[0].y);
        for (let i = 1; i < currentPoints.length; i++) {
          ctx.lineTo(currentPoints[i].x, currentPoints[i].y);
        }
        ctx.stroke();
      } else if (tool === 'line' && currentPoints.length === 2) {
        ctx.beginPath();
        ctx.moveTo(currentPoints[0].x, currentPoints[0].y);
        ctx.lineTo(currentPoints[1].x, currentPoints[1].y);
        ctx.stroke();
      } else if (tool === 'arrow' && currentPoints.length === 2) {
        const fromX = currentPoints[0].x;
        const fromY = currentPoints[0].y;
        const toX = currentPoints[1].x;
        const toY = currentPoints[1].y;
        
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.stroke();

        const angle = Math.atan2(toY - fromY, toX - fromX);
        const headLen = 15;
        ctx.beginPath();
        ctx.moveTo(toX, toY);
        ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
        ctx.lineTo(toX, toY);
        ctx.fillStyle = color;
        ctx.fill();
      } else if (tool === 'rect' && currentPoints.length === 2) {
        const x = Math.min(currentPoints[0].x, currentPoints[1].x);
        const y = Math.min(currentPoints[0].y, currentPoints[1].y);
        const w = Math.abs(currentPoints[1].x - currentPoints[0].x);
        const h = Math.abs(currentPoints[1].y - currentPoints[0].y);
        ctx.strokeRect(x, y, w, h);
      } else if (tool === 'circle' && currentPoints.length === 2) {
        const rx = Math.abs(currentPoints[1].x - currentPoints[0].x) / 2;
        const ry = Math.abs(currentPoints[1].y - currentPoints[0].y) / 2;
        const cx = (currentPoints[0].x + currentPoints[1].x) / 2;
        const cy = (currentPoints[0].y + currentPoints[1].y) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (tool === 'star' && currentPoints.length === 2) {
        const cx = (currentPoints[0].x + currentPoints[1].x) / 2;
        const cy = (currentPoints[0].y + currentPoints[1].y) / 2;
        const r = Math.hypot(currentPoints[1].x - currentPoints[0].x, currentPoints[1].y - currentPoints[0].y) / 2;
        
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          const x = cx + r * Math.cos(angle);
          const y = cy + r * Math.sin(angle);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  };

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const { x, y } = getCanvasCoords(e);

    if (tool === 'text') {
      setTextPos({ x, y });
      return;
    }

    setIsDrawing(true);
    setStartPos({ x, y });
    setCurrentPoints([{ x, y }, { x, y }]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const { x, y } = getCanvasCoords(e);

    if (tool === 'pen' || tool === 'eraser') {
      setCurrentPoints((prev) => [...prev, { x, y }]);
    } else if (startPos) {
      setCurrentPoints([startPos, { x, y }]);
    }
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    if (currentPoints.length > 0) {
      const newEl: DrawElement = {
        id: 'el-' + Date.now(),
        type: tool,
        points: currentPoints,
        color: tool === 'eraser' ? '#0f172a' : color,
        size: tool === 'eraser' ? size * 4 : size,
      };

      const nextElements = [...elements, newEl];
      setElements(nextElements);
      const nextHistory = history.slice(0, historyIndex + 1);
      setHistory([...nextHistory, nextElements]);
      setHistoryIndex(nextHistory.length);
    }
    setCurrentPoints([]);
    setStartPos(null);
  };

  const handleAddTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInputVal.trim() || !textPos) return;

    const newEl: DrawElement = {
      id: 'el-' + Date.now(),
      type: 'text',
      text: textInputVal.trim(),
      x: textPos.x,
      y: textPos.y,
      color,
      size,
    };

    const nextElements = [...elements, newEl];
    setElements(nextElements);
    const nextHistory = history.slice(0, historyIndex + 1);
    setHistory([...nextHistory, nextElements]);
    setHistoryIndex(nextHistory.length);

    setTextInputVal('');
    setTextPos(null);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setElements(history[historyIndex - 1]);
    } else if (historyIndex === 0) {
      setHistoryIndex(-1);
      setElements([]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setElements(history[historyIndex + 1]);
    }
  };

  const handleClear = () => {
    setElements([]);
    const nextHistory = [...history, []];
    setHistory(nextHistory);
    setHistoryIndex(nextHistory.length - 1);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'whiteboard-note.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="w-full min-h-[420px] h-[calc(100dvh-160px)] md:h-[min(640px,calc(100dvh-180px))] flex flex-col rounded-2xl overflow-hidden border border-[var(--border)] bg-[#0f172a] shadow-xl">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 sm:p-3 bg-[var(--card)] border-b border-[var(--border)] shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-extrabold text-xs sm:text-sm text-[var(--text)] flex items-center gap-1.5 px-1 sm:px-2">
            <Sparkles size={15} className="text-amber-400 shrink-0" />
            <span>ელექტრონული დაფა</span>
          </span>

          <div className="hidden sm:block h-5 w-[1px] bg-[var(--border)] mx-1" />

          {/* Tools */}
          <button
            type="button"
            onClick={() => setTool('pen')}
            className={`ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center ${
              tool === 'pen' ? 'primary' : ''
            }`}
            title="ფანქარი / მარკერი"
          >
            <Pencil size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center ${
              tool === 'eraser' ? 'primary' : ''
            }`}
            title="საშლელი"
          >
            <Eraser size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTool('line')}
            className={`ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center ${
              tool === 'line' ? 'primary' : ''
            }`}
            title="ხაზი"
          >
            <Minus size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTool('arrow')}
            className={`ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center ${
              tool === 'arrow' ? 'primary' : ''
            }`}
            title="ისარი (Arrow)"
          >
            <ArrowRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTool('rect')}
            className={`ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center ${
              tool === 'rect' ? 'primary' : ''
            }`}
            title="მართკუთხედი"
          >
            <Square size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTool('circle')}
            className={`ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center ${
              tool === 'circle' ? 'primary' : ''
            }`}
            title="წრე"
          >
            <Circle size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTool('star')}
            className={`ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center ${
              tool === 'star' ? 'primary' : ''
            }`}
            title="ვარსკვლავი"
          >
            <StarIcon size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTool('text')}
            className={`ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center ${
              tool === 'text' ? 'primary' : ''
            }`}
            title="ტექსტის დამატება"
          >
            <Type size={16} />
          </button>
        </div>

        {/* Colors & Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`w-6 h-6 rounded-full border transition-transform ${
                  color === c ? 'scale-125 border-white ring-2 ring-blue-500' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
                aria-label={`ფერი ${c}`}
              />
            ))}
          </div>

          <div className="hidden sm:block h-5 w-[1px] bg-[var(--border)] mx-1" />

          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIndex < 0}
            className="ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center disabled:opacity-40"
            title="უკან (Undo)"
          >
            <Undo size={16} />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
            className="ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center disabled:opacity-40"
            title="წინ (Redo)"
          >
            <Redo size={16} />
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-red-400 hover:text-red-300"
            title="დაფის გასუფთავება"
          >
            <Trash2 size={16} />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="ep-btn primary !px-3 min-h-[40px] text-xs flex items-center gap-1.5"
            title="ჩამოტვირთვა სურათად"
          >
            <Download size={14} />
            <span className="hidden sm:inline">შენახვა</span>
          </button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="flex-1 relative overflow-hidden bg-[#0f172a] flex items-center justify-center cursor-crosshair">
        <canvas
          ref={canvasRef}
          width={1600}
          height={1000}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="w-full max-h-full aspect-[16/10]"
        />

        {/* Floating Text input modal popup on canvas */}
        {textPos && (
          <div
            className="absolute z-30 left-3 right-3 bottom-3 sm:left-auto sm:right-auto sm:bottom-auto p-3 rounded-xl shadow-2xl bg-[var(--card)] border border-[var(--border)] flex flex-col gap-2"
            style={
              typeof window !== 'undefined' && window.innerWidth >= 640
                ? { left: Math.min(textPos.x / 2, 520), top: Math.min(textPos.y / 2, 360) }
                : undefined
            }
          >
            <div className="text-xs font-bold text-[var(--muted)]">ტექსტის დამატება დაფაზე:</div>
            <form onSubmit={handleAddTextSubmit} className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="text"
                autoFocus
                value={textInputVal}
                onChange={(e) => setTextInputVal(e.target.value)}
                placeholder="ჩაწერე ტექსტი…"
                className="ep-input text-xs !py-2 px-2.5 flex-1 sm:w-60 min-h-[40px]"
              />
              <button type="submit" className="ep-btn primary text-xs !px-3 min-h-[40px]">
                დამატება
              </button>
              <button
                type="button"
                onClick={() => setTextPos(null)}
                className="ep-btn text-xs !px-2.5 min-h-[40px]"
              >
                გაუქმება
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
