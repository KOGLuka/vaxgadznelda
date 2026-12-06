import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Boxes,
  Calculator,
  Cone,
  Cylinder,
  Eraser,
  Globe,
  Maximize2,
  MousePointer,
  Plus,
  RefreshCw,
  Ruler,
  Trash2,
  TrendingUp,
  Triangle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

type Model3DType =
  | 'cube'
  | 'prism'
  | 'pyramid'
  | 'tetrahedron'
  | 'cylinder'
  | 'cone'
  | 'sphere';

interface Vertex3D {
  id: string;
  label: string;
  x: number; // pixel-normalized coordinate for drawing
  y: number;
  z: number;
  realX: number; // real geometric units for distance calculation
  realY: number;
  realZ: number;
}

interface CustomSegment {
  id: string;
  fromId: string;
  toId: string;
  color: string;
}

const SEGMENT_COLORS = ['#f59e0b', '#10b981', '#ec4899', '#a855f7', '#06b6d4', '#ef4444'];

export const MathPlotter3DView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'plotter' | 'models3d'>('models3d');

  // 2D Plotter state
  const [customFormula, setCustomFormula] = useState('x^2 - 3*x');
  const [plotZoom, setPlotZoom] = useState<number>(32);
  const [formulaError, setFormulaError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // 3D Models & Volume Calculator state
  const [modelType, setModelType] = useState<Model3DType>('cube');
  const [dimA, setDimA] = useState<number>(4); // side / radius
  const [dimB, setDimB] = useState<number>(6); // width / height
  const [dimC, setDimC] = useState<number>(5); // depth (for prism)
  const [zoom3d, setZoom3d] = useState<number>(1.15);
  const [rotationX, setRotationX] = useState<number>(24);
  const [rotationY, setRotationY] = useState<number>(36);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [customSegments, setCustomSegments] = useState<CustomSegment[]>([]);
  const [showVertices, setShowVertices] = useState<boolean>(true);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const canvas3dRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; rotX: number; rotY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    rotX: 24,
    rotY: 36,
    moved: false,
  });
  const pointers3dRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinch3dRef = useRef<{ dist: number; zoom: number } | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const pointers2dRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinch2dRef = useRef<{ dist: number; zoom: number } | null>(null);

  // Reset segments & selection when switching 3D model type
  const handleSelectModel = (next: Model3DType) => {
    setModelType(next);
    setSelectedNodeId(null);
    setCustomSegments([]);
  };

  // Build vertices & edges for current 3D model
  const geometryData = useMemo(() => {
    const vertices: Vertex3D[] = [];
    const baseEdges: [string, string][] = [];
    const baseScale = 120;

    if (modelType === 'cube' || modelType === 'prism') {
      const rx = dimA;
      const ry = modelType === 'cube' ? dimA : dimB;
      const rz = modelType === 'cube' ? dimA : dimC;
      const maxDim = Math.max(rx, ry, rz, 1);
      const sx = (rx / maxDim) * (baseScale / 2);
      const sy = (ry / maxDim) * (baseScale / 2);
      const sz = (rz / maxDim) * (baseScale / 2);

      // Note: screen Y goes down, so top face has y = -sy, realY = ry
      const defs: [string, string, number, number, number, number, number, number][] = [
        ['A', 'A', -sx, sy, sz, 0, 0, rz],
        ['B', 'B', sx, sy, sz, rx, 0, rz],
        ['C', 'C', sx, sy, -sz, rx, 0, 0],
        ['D', 'D', -sx, sy, -sz, 0, 0, 0],
        ['A1', 'A₁', -sx, -sy, sz, 0, ry, rz],
        ['B1', 'B₁', sx, -sy, sz, rx, ry, rz],
        ['C1', 'C₁', sx, -sy, -sz, rx, ry, 0],
        ['D1', 'D₁', -sx, -sy, -sz, 0, ry, 0],
        ['O', 'O', 0, 0, 0, rx / 2, ry / 2, rz / 2],
      ];
      defs.forEach(([id, label, x, y, z, realX, realY, realZ]) => {
        vertices.push({ id, label, x, y, z, realX, realY, realZ });
      });
      baseEdges.push(
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'],
        ['A1', 'B1'], ['B1', 'C1'], ['C1', 'D1'], ['D1', 'A1'],
        ['A', 'A1'], ['B', 'B1'], ['C', 'C1'], ['D', 'D1']
      );
    } else if (modelType === 'pyramid') {
      const r = dimA;
      const h = dimB;
      const maxDim = Math.max(r, h, 1);
      const sx = (r / maxDim) * (baseScale * 0.55);
      const sy = (h / maxDim) * (baseScale * 0.65);

      const defs: [string, string, number, number, number, number, number, number][] = [
        ['A', 'A', -sx, sy * 0.5, sx, -r / 2, 0, r / 2],
        ['B', 'B', sx, sy * 0.5, sx, r / 2, 0, r / 2],
        ['C', 'C', sx, sy * 0.5, -sx, r / 2, 0, -r / 2],
        ['D', 'D', -sx, sy * 0.5, -sx, -r / 2, 0, -r / 2],
        ['S', 'S', 0, -sy * 0.65, 0, 0, h, 0],
        ['O', 'O', 0, sy * 0.5, 0, 0, 0, 0],
        ['M', 'M', sx, sy * 0.5, 0, r / 2, 0, 0],
      ];
      defs.forEach(([id, label, x, y, z, realX, realY, realZ]) => {
        vertices.push({ id, label, x, y, z, realX, realY, realZ });
      });
      baseEdges.push(
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'],
        ['S', 'A'], ['S', 'B'], ['S', 'C'], ['S', 'D']
      );
    } else if (modelType === 'tetrahedron') {
      const a = dimA;
      const h = dimB;
      const maxDim = Math.max(a, h, 1);
      const rPx = (a / maxDim) * (baseScale * 0.6);
      const hPx = (h / maxDim) * (baseScale * 0.7);
      const rReal = a / Math.sqrt(3);

      const angA = Math.PI / 2;
      const angB = angA + (2 * Math.PI) / 3;
      const angC = angB + (2 * Math.PI) / 3;

      const defs: [string, string, number, number, number, number, number, number][] = [
        ['A', 'A', rPx * Math.cos(angA), hPx * 0.45, rPx * Math.sin(angA), rReal * Math.cos(angA), 0, rReal * Math.sin(angA)],
        ['B', 'B', rPx * Math.cos(angB), hPx * 0.45, rPx * Math.sin(angB), rReal * Math.cos(angB), 0, rReal * Math.sin(angB)],
        ['C', 'C', rPx * Math.cos(angC), hPx * 0.45, rPx * Math.sin(angC), rReal * Math.cos(angC), 0, rReal * Math.sin(angC)],
        ['S', 'S', 0, -hPx * 0.6, 0, 0, h, 0],
        ['O', 'O', 0, hPx * 0.45, 0, 0, 0, 0],
      ];
      defs.forEach(([id, label, x, y, z, realX, realY, realZ]) => {
        vertices.push({ id, label, x, y, z, realX, realY, realZ });
      });
      baseEdges.push(['A', 'B'], ['B', 'C'], ['C', 'A'], ['S', 'A'], ['S', 'B'], ['S', 'C']);
    } else if (modelType === 'cylinder') {
      const r = dimA;
      const h = dimB;
      const maxDim = Math.max(r * 2, h, 1);
      const rPx = (r / maxDim) * baseScale;
      const hPx = (h / maxDim) * baseScale;

      const defs: [string, string, number, number, number, number, number, number][] = [
        ['O', 'O', 0, hPx / 2, 0, 0, 0, 0],
        ['O1', 'O₁', 0, -hPx / 2, 0, 0, h, 0],
        ['A', 'A', -rPx, hPx / 2, 0, -r, 0, 0],
        ['B', 'B', rPx, hPx / 2, 0, r, 0, 0],
        ['A1', 'A₁', -rPx, -hPx / 2, 0, -r, h, 0],
        ['B1', 'B₁', rPx, -hPx / 2, 0, r, h, 0],
      ];
      defs.forEach(([id, label, x, y, z, realX, realY, realZ]) => {
        vertices.push({ id, label, x, y, z, realX, realY, realZ });
      });
    } else if (modelType === 'cone') {
      const r = dimA;
      const h = dimB;
      const maxDim = Math.max(r * 2, h, 1);
      const rPx = (r / maxDim) * baseScale;
      const hPx = (h / maxDim) * baseScale;

      const defs: [string, string, number, number, number, number, number, number][] = [
        ['O', 'O', 0, hPx / 2, 0, 0, 0, 0],
        ['S', 'S', 0, -hPx / 2, 0, 0, h, 0],
        ['A', 'A', -rPx, hPx / 2, 0, -r, 0, 0],
        ['B', 'B', rPx, hPx / 2, 0, r, 0, 0],
        ['C', 'C', 0, hPx / 2, rPx, 0, 0, r],
      ];
      defs.forEach(([id, label, x, y, z, realX, realY, realZ]) => {
        vertices.push({ id, label, x, y, z, realX, realY, realZ });
      });
    } else if (modelType === 'sphere') {
      const r = dimA;
      const rPx = 85;
      const defs: [string, string, number, number, number, number, number, number][] = [
        ['O', 'O', 0, 0, 0, 0, 0, 0],
        ['N', 'N', 0, -rPx, 0, 0, r, 0],
        ['S', 'S', 0, rPx, 0, 0, -r, 0],
        ['A', 'A', -rPx, 0, 0, -r, 0, 0],
        ['B', 'B', rPx, 0, 0, r, 0, 0],
      ];
      defs.forEach(([id, label, x, y, z, realX, realY, realZ]) => {
        vertices.push({ id, label, x, y, z, realX, realY, realZ });
      });
    }

    return { vertices, baseEdges };
  }, [modelType, dimA, dimB, dimC]);

  // Project 3D coordinates to 2D canvas coordinates
  const projectPoint = (x: number, y: number, z: number, width: number, height: number) => {
    const radX = (rotationX * Math.PI) / 180;
    const radY = (rotationY * Math.PI) / 180;
    const x1 = x * Math.cos(radY) + z * Math.sin(radY);
    const z1 = -x * Math.sin(radY) + z * Math.cos(radY);
    const y2 = y * Math.cos(radX) - z1 * Math.sin(radX);
    const z2 = y * Math.sin(radX) + z1 * Math.cos(radX);

    const distance = 460;
    const fov = (distance / (distance + z2 + 120)) * zoom3d;
    return {
      px: width / 2 + x1 * fov,
      py: height / 2 + y2 * fov,
      depth: z2,
    };
  };

  // Draw 2D Function Graph
  useEffect(() => {
    if (activeTab !== 'plotter') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    const originX = width / 2;
    const originY = height / 2;
    const scale = plotZoom;

    // Grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = originX % scale; x < width; x += scale) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = originY % scale; y < height; y += scale) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Axes + numbers
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, originY);
    ctx.lineTo(width, originY);
    ctx.moveTo(originX, 0);
    ctx.lineTo(originX, height);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '11px monospace';
    for (let i = -12; i <= 12; i++) {
      if (i === 0) continue;
      const gx = originX + i * scale;
      const gy = originY - i * scale;
      if (gx > 10 && gx < width - 10) ctx.fillText(String(i), gx - 4, originY + 14);
      if (gy > 10 && gy < height - 10) ctx.fillText(String(i), originX + 6, gy + 4);
    }

    // Evaluate formula
    setFormulaError('');
    let evaluate: (x: number) => number;
    try {
      const sanitized = customFormula
        .replace(/\^/g, '**')
        .replace(/([0-9x)])\s*\(/g, '$1*(')
        .replace(/\b(\d+)([a-zA-Z])/g, '$1*$2')
        .replace(/\b(sin|cos|tan|abs|sqrt|log|exp|floor|ceil)\b/g, 'Math.$1')
        .replace(/\bpi\b/gi, 'Math.PI')
        .replace(/\be\b/g, 'Math.E');

      evaluate = new Function(
        'x',
        `try { return Number(${sanitized}); } catch { return NaN; }`
      ) as (x: number) => number;
      evaluate(1);
    } catch {
      setFormulaError('ფორმულა ვერ გაანალიზდა. სცადე მაგ: x^2 - 4*x ან sin(x) * 3');
      return;
    }

    // Plot curve
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();

    let first = true;
    let prevPy = 0;

    for (let px = 0; px <= width; px += 1.5) {
      const x = (px - originX) / scale;
      const y = evaluate(x);
      if (Number.isNaN(y) || !Number.isFinite(y)) {
        first = true;
        continue;
      }
      const py = originY - y * scale;
      // Avoid vertical asymptote lines jumping across screen
      if (!first && Math.abs(py - prevPy) > height * 0.75) {
        first = true;
      }
      if (first) {
        ctx.moveTo(px, py);
        first = false;
      } else {
        ctx.lineTo(px, py);
      }
      prevPy = py;
    }
    ctx.stroke();
  }, [activeTab, customFormula, plotZoom]);

  // Draw Interactive 3D Models + Custom Snapped Lines/Diagonals
  useEffect(() => {
    if (activeTab !== 'models3d') return;
    const canvas = canvas3dRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    const projectedMap = new Map<string, { px: number; py: number; depth: number; v: Vertex3D }>();
    geometryData.vertices.forEach((v) => {
      const p = projectPoint(v.x, v.y, v.z, width, height);
      projectedMap.set(v.id, { ...p, v });
    });

    // 1. Draw Wireframe Edges
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;

    if (geometryData.baseEdges.length > 0) {
      geometryData.baseEdges.forEach(([idA, idB]) => {
        const pA = projectedMap.get(idA);
        const pB = projectedMap.get(idB);
        if (!pA || !pB) return;
        ctx.beginPath();
        ctx.moveTo(pA.px, pA.py);
        ctx.lineTo(pB.px, pB.py);
        ctx.stroke();
      });
    }

    // Special curve rendering for Cylinder, Cone, Sphere
    if (modelType === 'cylinder') {
      const maxDim = Math.max(dimA * 2, dimB, 1);
      const rPx = (dimA / maxDim) * 120;
      const hPx = (dimB / maxDim) * 120;
      const steps = 32;

      for (const yRing of [-hPx / 2, hPx / 2]) {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * 2 * Math.PI;
          const pt = projectPoint(rPx * Math.cos(theta), yRing, rPx * Math.sin(theta), width, height);
          if (i === 0) ctx.moveTo(pt.px, pt.py);
          else ctx.lineTo(pt.px, pt.py);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const theta = (i / 8) * 2 * Math.PI;
        const pTop = projectPoint(rPx * Math.cos(theta), -hPx / 2, rPx * Math.sin(theta), width, height);
        const pBot = projectPoint(rPx * Math.cos(theta), hPx / 2, rPx * Math.sin(theta), width, height);
        ctx.beginPath();
        ctx.moveTo(pTop.px, pTop.py);
        ctx.lineTo(pBot.px, pBot.py);
        ctx.stroke();
      }
    } else if (modelType === 'cone') {
      const maxDim = Math.max(dimA * 2, dimB, 1);
      const rPx = (dimA / maxDim) * 120;
      const hPx = (dimB / maxDim) * 120;
      const steps = 32;
      const apex = projectPoint(0, -hPx / 2, 0, width, height);

      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * 2 * Math.PI;
        const pt = projectPoint(rPx * Math.cos(theta), hPx / 2, rPx * Math.sin(theta), width, height);
        if (i === 0) ctx.moveTo(pt.px, pt.py);
        else ctx.lineTo(pt.px, pt.py);
      }
      ctx.stroke();

      for (let i = 0; i < 10; i++) {
        const theta = (i / 10) * 2 * Math.PI;
        const pt = projectPoint(rPx * Math.cos(theta), hPx / 2, rPx * Math.sin(theta), width, height);
        ctx.beginPath();
        ctx.moveTo(apex.px, apex.py);
        ctx.lineTo(pt.px, pt.py);
        ctx.stroke();
      }
    } else if (modelType === 'sphere') {
      const rPx = 85;
      for (let lat = 1; lat < 6; lat++) {
        const theta = (lat / 6) * Math.PI;
        ctx.beginPath();
        for (let lon = 0; lon <= 32; lon++) {
          const phi = (lon / 32) * 2 * Math.PI;
          const pt = projectPoint(
            rPx * Math.sin(theta) * Math.cos(phi),
            rPx * Math.cos(theta),
            rPx * Math.sin(theta) * Math.sin(phi),
            width,
            height
          );
          if (lon === 0) ctx.moveTo(pt.px, pt.py);
          else ctx.lineTo(pt.px, pt.py);
        }
        ctx.stroke();
      }
      for (let lon = 0; lon < 6; lon++) {
        const phi = (lon / 6) * Math.PI;
        ctx.beginPath();
        for (let lat = 0; lat <= 32; lat++) {
          const theta = (lat / 32) * 2 * Math.PI;
          const pt = projectPoint(
            rPx * Math.sin(theta) * Math.cos(phi),
            rPx * Math.cos(theta),
            rPx * Math.sin(theta) * Math.sin(phi),
            width,
            height
          );
          if (lat === 0) ctx.moveTo(pt.px, pt.py);
          else ctx.lineTo(pt.px, pt.py);
        }
        ctx.stroke();
      }
    }

    // 2. Draw Custom Connected Lines / Diagonals
    customSegments.forEach((seg) => {
      const pA = projectedMap.get(seg.fromId);
      const pB = projectedMap.get(seg.toId);
      if (!pA || !pB) return;

      ctx.save();
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = 3.2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.moveTo(pA.px, pA.py);
      ctx.lineTo(pB.px, pB.py);
      ctx.stroke();
      ctx.restore();

      const dist = Math.hypot(
        pA.v.realX - pB.v.realX,
        pA.v.realY - pB.v.realY,
        pA.v.realZ - pB.v.realZ
      ).toFixed(2);
      const mx = (pA.px + pB.px) / 2;
      const my = (pA.py + pB.py) / 2;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(mx - 22, my - 10, 44, 18);
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 22, my - 10, 44, 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(dist, mx, my + 3);
    });

    // 3. Draw Clickable Vertex Snap Points & Labels
    if (showVertices) {
      projectedMap.forEach((p, id) => {
        const isSelected = selectedNodeId === id;
        const isHovered = hoveredNodeId === id;

        ctx.beginPath();
        ctx.arc(p.px, p.py, isSelected ? 9 : isHovered ? 8 : 6, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? '#f59e0b' : isHovered ? '#38bdf8' : '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        ctx.fillStyle = isSelected ? '#fbbf24' : '#e2e8f0';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(p.v.label, p.px + 10, p.py - 8);
      });
    }
  }, [
    activeTab,
    geometryData,
    modelType,
    dimA,
    dimB,
    dimC,
    zoom3d,
    rotationX,
    rotationY,
    customSegments,
    showVertices,
    selectedNodeId,
    hoveredNodeId,
  ]);

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = canvas3dRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
      w: canvas.width,
      h: canvas.height,
    };
  };

  const findNearestVertex = (cx: number, cy: number, w: number, h: number, radius = 28): string | null => {
    let bestId: string | null = null;
    let bestDist = radius;
    for (const v of geometryData.vertices) {
      const p = projectPoint(v.x, v.y, v.z, w, h);
      const d = Math.hypot(p.px - cx, p.py - cy);
      if (d < bestDist) {
        bestDist = d;
        bestId = v.id;
      }
    }
    return bestId;
  };

  const handleVertexToggle = (hitId: string | null) => {
    if (!hitId) {
      setSelectedNodeId(null);
      return;
    }
    if (!selectedNodeId) {
      setSelectedNodeId(hitId);
    } else if (selectedNodeId === hitId) {
      setSelectedNodeId(null);
    } else {
      const exists = customSegments.some(
        (s) =>
          (s.fromId === selectedNodeId && s.toId === hitId) ||
          (s.fromId === hitId && s.toId === selectedNodeId)
      );
      if (!exists) {
        const nextColor = SEGMENT_COLORS[customSegments.length % SEGMENT_COLORS.length];
        setCustomSegments((prev) => [
          ...prev,
          { id: 'seg-' + Date.now(), fromId: selectedNodeId, toId: hitId, color: nextColor },
        ]);
      }
      setSelectedNodeId(null);
    }
  };

  const handle3dPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    lastPointerTypeRef.current = e.pointerType || 'mouse';
    pointers3dRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers3dRef.current.size === 2) {
      const pts = Array.from(pointers3dRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinch3dRef.current = { dist: Math.max(1, dist), zoom: zoom3d };
      dragRef.current.active = false;
      dragRef.current.moved = true;
      return;
    }

    pinch3dRef.current = null;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      rotX: rotationX,
      rotY: rotationY,
      moved: false,
    };
  };

  const handle3dPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointers3dRef.current.has(e.pointerId)) {
      pointers3dRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointers3dRef.current.size === 2 && pinch3dRef.current) {
      const pts = Array.from(pointers3dRef.current.values());
      const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scaleFactor = newDist / pinch3dRef.current.dist;
      setZoom3d(Math.max(0.5, Math.min(2.8, +(pinch3dRef.current.zoom * scaleFactor).toFixed(2))));
      return;
    }

    if (e.pointerType !== 'touch') {
      const pt = getCanvasPoint(e.clientX, e.clientY);
      if (pt && showVertices) {
        setHoveredNodeId(findNearestVertex(pt.x, pt.y, pt.w, pt.h, 28));
      }
    }

    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const moveThreshold = e.pointerType === 'touch' ? 8 : 4;
    if (Math.abs(dx) > moveThreshold || Math.abs(dy) > moveThreshold) {
      dragRef.current.moved = true;
    }
    if (dragRef.current.moved) {
      setRotationY((dragRef.current.rotY + dx * 0.65 + 360) % 360);
      setRotationX(Math.max(-89, Math.min(89, dragRef.current.rotX + dy * 0.55)));
    }
  };

  const handle3dPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasPinching = Boolean(pinch3dRef.current);
    pointers3dRef.current.delete(e.pointerId);
    if (pointers3dRef.current.size < 2) {
      pinch3dRef.current = null;
    }

    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved || wasPinching || !showVertices || pointers3dRef.current.size > 0) return;

    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;
    const hitRadius = e.pointerType === 'touch' ? 44 : 28;
    const hitId = findNearestVertex(pt.x, pt.y, pt.w, pt.h, hitRadius);
    handleVertexToggle(hitId);
  };

  const handle3dPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointers3dRef.current.delete(e.pointerId);
    if (pointers3dRef.current.size < 2) pinch3dRef.current = null;
    dragRef.current.active = false;
    setHoveredNodeId(null);
  };

  const handle2dPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointers2dRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers2dRef.current.size === 2) {
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      const pts = Array.from(pointers2dRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinch2dRef.current = { dist: Math.max(1, dist), zoom: plotZoom };
    }
  };

  const handle2dPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointers2dRef.current.has(e.pointerId)) return;
    pointers2dRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers2dRef.current.size === 2 && pinch2dRef.current) {
      const pts = Array.from(pointers2dRef.current.values());
      const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = Math.round(pinch2dRef.current.zoom * (newDist / pinch2dRef.current.dist));
      setPlotZoom(Math.max(12, Math.min(80, nextZoom)));
    }
  };

  const handle2dPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointers2dRef.current.delete(e.pointerId);
    if (pointers2dRef.current.size < 2) pinch2dRef.current = null;
  };

  const addPresetSegment = (fromId: string, toId: string) => {
    const hasFrom = geometryData.vertices.some((v) => v.id === fromId);
    const hasTo = geometryData.vertices.some((v) => v.id === toId);
    if (!hasFrom || !hasTo) return;
    setCustomSegments((prev) => {
      if (
        prev.some(
          (s) => (s.fromId === fromId && s.toId === toId) || (s.fromId === toId && s.toId === fromId)
        )
      ) {
        return prev;
      }
      return [
        ...prev,
        {
          id: 'seg-' + Date.now() + fromId,
          fromId,
          toId,
          color: SEGMENT_COLORS[prev.length % SEGMENT_COLORS.length],
        },
      ];
    });
  };

  // Geometric calculations
  const calcVolume = () => {
    if (modelType === 'cube') return Math.pow(dimA, 3).toFixed(2);
    if (modelType === 'prism') return (dimA * dimB * dimC).toFixed(2);
    if (modelType === 'pyramid') return ((1 / 3) * dimA * dimA * dimB).toFixed(2);
    if (modelType === 'tetrahedron') return (((Math.sqrt(3) / 4) * dimA * dimA * dimB) / 3).toFixed(2);
    if (modelType === 'cylinder') return (Math.PI * dimA * dimA * dimB).toFixed(2);
    if (modelType === 'cone') return ((1 / 3) * Math.PI * dimA * dimA * dimB).toFixed(2);
    if (modelType === 'sphere') return ((4 / 3) * Math.PI * Math.pow(dimA, 3)).toFixed(2);
    return '0';
  };

  const calcSurfaceArea = () => {
    if (modelType === 'cube') return (6 * dimA * dimA).toFixed(2);
    if (modelType === 'prism') return (2 * (dimA * dimB + dimB * dimC + dimA * dimC)).toFixed(2);
    if (modelType === 'pyramid') {
      const apothem = Math.sqrt(Math.pow(dimA / 2, 2) + dimB * dimB);
      return (dimA * dimA + 2 * dimA * apothem).toFixed(2);
    }
    if (modelType === 'tetrahedron') {
      const baseArea = (Math.sqrt(3) / 4) * dimA * dimA;
      const inR = dimA / (2 * Math.sqrt(3));
      const apothem = Math.sqrt(inR * inR + dimB * dimB);
      return (baseArea + 1.5 * dimA * apothem).toFixed(2);
    }
    if (modelType === 'cylinder') return (2 * Math.PI * dimA * (dimA + dimB)).toFixed(2);
    if (modelType === 'cone') {
      const l = Math.sqrt(dimA * dimA + dimB * dimB);
      return (Math.PI * dimA * (dimA + l)).toFixed(2);
    }
    if (modelType === 'sphere') return (4 * Math.PI * dimA * dimA).toFixed(2);
    return '0';
  };

  const calcMainMetric = () => {
    if (modelType === 'cube') return { label: 'სივრცითი დიაგონალი (d)', val: (dimA * Math.sqrt(3)).toFixed(2) };
    if (modelType === 'prism') return { label: 'სივრცითი დიაგონალი (d)', val: Math.hypot(dimA, dimB, dimC).toFixed(2) };
    if (modelType === 'pyramid') return { label: 'გვერდითი წიბო (SA)', val: Math.hypot(dimA / Math.SQRT2, dimB).toFixed(2) };
    if (modelType === 'tetrahedron') return { label: 'გვერდითი წიბო (SA)', val: Math.hypot(dimA / Math.sqrt(3), dimB).toFixed(2) };
    if (modelType === 'cylinder') return { label: 'ღერძული კვეთის დიაგონალი', val: Math.hypot(2 * dimA, dimB).toFixed(2) };
    if (modelType === 'cone') return { label: 'მსახველი (l)', val: Math.hypot(dimA, dimB).toFixed(2) };
    return { label: 'დიამეტრი (D)', val: (2 * dimA).toFixed(2) };
  };

  const mainMetric = calcMainMetric();

  return (
    <div className="w-full min-h-[520px] lg:h-full flex flex-col rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--card)] shadow-xl">
      {/* Header Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-3.5 bg-[var(--card-2)] border-b border-[var(--border)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold shrink-0">
            <Ruler size={18} strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <div className="font-extrabold text-sm sm:text-base text-[var(--text)] truncate">
              მათემატიკის გრაფები და 3D სტერეომეტრია
            </div>
            <div className="text-[11px] text-[var(--muted)] truncate">
              თითით ან მაუსით ბრუნვა · ორი თითით ზუმი · წერტილებზე შეხებით დიაგონალი
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--card)] border border-[var(--border)] w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('models3d')}
            className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors min-h-[38px] inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'models3d' ? 'bg-[var(--subj-soft)] text-[var(--subj-text)]' : 'text-[var(--muted)]'
            }`}
          >
            <Box size={14} strokeWidth={2} />
            <span>3D მოდელები</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('plotter')}
            className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors min-h-[38px] inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'plotter' ? 'bg-[var(--subj-soft)] text-[var(--subj-text)]' : 'text-[var(--muted)]'
            }`}
          >
            <TrendingUp size={14} strokeWidth={2} />
            <span>გრაფიკები</span>
          </button>
        </div>
      </div>

      {/* Main Content (Canvas on top on mobile, sidebar left on desktop) */}
      <div className="flex-1 min-h-0 flex flex-col-reverse lg:flex-row overflow-hidden">
        {activeTab === 'plotter' ? (
          <>
            <div className="w-full lg:w-80 max-h-[45vh] lg:max-h-none p-3.5 sm:p-4 border-t lg:border-t-0 lg:border-r border-[var(--border)] bg-[var(--card)] flex flex-col gap-3.5 overflow-y-auto nice-scroll shrink-0">
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[var(--muted)]">
                  ჩაწერე ნებისმიერი ფუნქცია y = f(x):
                </label>
                <input
                  type="text"
                  value={customFormula}
                  onChange={(e) => setCustomFormula(e.target.value)}
                  placeholder="მაგ: x^2 - 4*x ან sin(x)*2"
                  className="ep-input text-xs py-2.5 font-mono w-full min-h-[42px]"
                />
                {formulaError && (
                  <div className="text-[11px] text-red-400 font-medium">{formulaError}</div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>მასშტაბი (Zoom):</span>
                  <span className="text-blue-400 tabular-nums">{plotZoom}px</span>
                </div>
                <input
                  type="range"
                  min="12"
                  max="80"
                  value={plotZoom}
                  onChange={(e) => setPlotZoom(parseInt(e.target.value, 10))}
                  className="w-full accent-blue-500 h-6"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--border)] text-xs text-[var(--muted)]">
                <div className="font-bold text-[var(--text)]">სწრაფი ფუნქციები:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                  {[
                    ['x^2 - 4', 'y = x² - 4 (პარაბოლა)'],
                    ['sin(x) * 3', 'y = 3·sin(x) (სინუსოიდა)'],
                    ['cos(x) * 2 + 1', 'y = 2·cos(x) + 1'],
                    ['x^3 - 3*x', 'y = x³ - 3x (კუბური)'],
                    ['1 / x', 'y = 1/x (ჰიპერბოლა)'],
                    ['sqrt(abs(x)) * 2', 'y = 2·√|x|'],
                    ['log(abs(x))', 'y = ln|x|'],
                  ].map(([expr, lbl]) => (
                    <button
                      key={expr}
                      type="button"
                      onClick={() => setCustomFormula(expr)}
                      className="ep-btn text-left text-xs py-2 px-2.5 font-mono justify-start min-h-[40px]"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1 relative flex items-center justify-center p-2.5 sm:p-4 bg-[#0f172a]">
              <canvas
                ref={canvasRef}
                width={900}
                height={620}
                onPointerDown={handle2dPointerDown}
                onPointerMove={handle2dPointerMove}
                onPointerUp={handle2dPointerUp}
                onPointerCancel={handle2dPointerUp}
                onWheel={(e) => {
                  e.preventDefault();
                  setPlotZoom((z) => Math.max(12, Math.min(80, z + (e.deltaY < 0 ? 4 : -4))));
                }}
                style={{ touchAction: 'pan-y' }}
                className="w-full aspect-[900/620] max-w-[900px] rounded-xl border border-[var(--border)] shadow-2xl"
              />
              {/* Floating Mobile-Friendly Zoom Controls */}
              <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1.5 p-1 rounded-xl bg-black/65 border border-white/15 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setPlotZoom((z) => Math.max(12, z - 6))}
                  aria-label="დაპატარავება"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white hover:bg-white/15 cursor-pointer border-0 bg-transparent"
                >
                  <ZoomOut size={16} />
                </button>
                <span className="text-[11px] font-mono font-bold text-slate-200 px-1 tabular-nums">
                  {plotZoom}px
                </span>
                <button
                  type="button"
                  onClick={() => setPlotZoom((z) => Math.min(80, z + 6))}
                  aria-label="გადიდება"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white hover:bg-white/15 cursor-pointer border-0 bg-transparent"
                >
                  <ZoomIn size={16} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* 3D Controls & Stereometry Sidebar */}
            <div className="w-full lg:w-[340px] max-h-[46vh] lg:max-h-none p-3.5 sm:p-4 border-t lg:border-t-0 lg:border-r border-[var(--border)] bg-[var(--card)] flex flex-col gap-3.5 overflow-y-auto nice-scroll shrink-0">
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[var(--muted)]">3D სხეულის არჩევა:</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['cube', 'კუბი', Box],
                      ['prism', 'პარალელეპიპედი', Boxes],
                      ['pyramid', '4-კუთხა პირამიდა', Triangle],
                      ['tetrahedron', 'ტეტრაედრი', Ruler],
                      ['cylinder', 'ცილინდრი', Cylinder],
                      ['cone', 'კონუსი', Cone],
                      ['sphere', 'სფერო', Globe],
                    ] as [Model3DType, string, React.ElementType][]
                  ).map(([key, label, ShapeIcon]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectModel(key)}
                      className={`ep-btn text-xs py-2 px-2.5 justify-start min-h-[40px] inline-flex items-center gap-1.5 ${
                        modelType === key ? 'primary' : ''
                      }`}
                    >
                      <ShapeIcon size={14} strokeWidth={2} className="shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Dimensions Sliders */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>
                      {modelType === 'cylinder' || modelType === 'cone' || modelType === 'sphere'
                        ? 'რადიუსი (r):'
                        : modelType === 'prism'
                        ? 'სიგანე (a):'
                        : 'წიბო (a):'}
                    </span>
                    <span className="text-blue-400 font-mono tabular-nums">{dimA}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="15"
                    step="0.5"
                    value={dimA}
                    onChange={(e) => setDimA(parseFloat(e.target.value))}
                    className="w-full accent-blue-500 h-6"
                  />
                </div>

                {modelType !== 'cube' && modelType !== 'sphere' && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>სიმაღლე (h):</span>
                      <span className="text-blue-400 font-mono tabular-nums">{dimB}</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="18"
                      step="0.5"
                      value={dimB}
                      onChange={(e) => setDimB(parseFloat(e.target.value))}
                      className="w-full accent-blue-500 h-6"
                    />
                  </div>
                )}

                {modelType === 'prism' && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>სიღრმე (c):</span>
                      <span className="text-blue-400 font-mono tabular-nums">{dimC}</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="15"
                      step="0.5"
                      value={dimC}
                      onChange={(e) => setDimC(parseFloat(e.target.value))}
                      className="w-full accent-blue-500 h-6"
                    />
                  </div>
                )}

                {/* Zoom Control */}
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span>ზუმი (Zoom):</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setZoom3d((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
                        className="ep-btn !p-1.5 min-w-[34px] min-h-[34px] flex items-center justify-center"
                        title="დაპატარავება"
                      >
                        <ZoomOut size={14} />
                      </button>
                      <span className="text-blue-400 font-mono w-11 text-center tabular-nums">
                        {Math.round(zoom3d * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setZoom3d((z) => Math.min(2.8, +(z + 0.15).toFixed(2)))}
                        className="ep-btn !p-1.5 min-w-[34px] min-h-[34px] flex items-center justify-center"
                        title="გადიდება"
                      >
                        <ZoomIn size={14} />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.8"
                    step="0.05"
                    value={zoom3d}
                    onChange={(e) => setZoom3d(parseFloat(e.target.value))}
                    className="w-full accent-blue-500 h-6"
                  />
                </div>
              </div>

              {/* Diagonals & Interactive Vertex Connections */}
              <div className="p-3 rounded-xl bg-[var(--card-2)] border border-[var(--border)] space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold flex items-center gap-1.5 text-[var(--text)]">
                    <Ruler size={14} className="text-amber-400" />
                    <span>ხაზები &amp; დიაგონალები</span>
                  </span>
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer text-[var(--muted)] min-h-[28px]">
                    <input
                      type="checkbox"
                      checked={showVertices}
                      onChange={(e) => setShowVertices(e.target.checked)}
                    />
                    <span>წერტილები</span>
                  </label>
                </div>

                <div className="text-[11px] leading-snug text-[var(--muted)]">
                  {selectedNodeId ? (
                    <span className="text-amber-400 font-bold">
                      არჩეულია წერტილი {selectedNodeId} — შეეხე მეორე წერტილს ფიგურაზე ან ქვემოთ!
                    </span>
                  ) : (
                    'შეეხე წერტილებს ფიგურაზე ან ქვემოთ მოცემულ წვეროებს მონაკვეთის ასაგებად:'
                  )}
                </div>

                {/* Touch-Friendly Vertex Selector Chips */}
                {showVertices && geometryData.vertices.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {geometryData.vertices.map((v) => {
                      const active = selectedNodeId === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleVertexToggle(v.id)}
                          className={`min-w-[34px] min-h-[34px] px-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-[var(--card)] text-[var(--text)] border-[var(--border)] hover:border-blue-400'
                          }`}
                        >
                          {v.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {(modelType === 'cube' || modelType === 'prism') && (
                    <>
                      <button
                        type="button"
                        onClick={() => addPresetSegment('A', 'C1')}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[var(--card)] border border-[var(--border)] hover:border-amber-400 min-h-[34px]"
                      >
                        + AC₁ (სივრც.)
                      </button>
                      <button
                        type="button"
                        onClick={() => addPresetSegment('A', 'C')}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[var(--card)] border border-[var(--border)] hover:border-amber-400 min-h-[34px]"
                      >
                        + AC (ფუძის)
                      </button>
                    </>
                  )}
                  {(modelType === 'pyramid' || modelType === 'tetrahedron' || modelType === 'cone') && (
                    <button
                      type="button"
                      onClick={() => addPresetSegment('S', 'O')}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[var(--card)] border border-[var(--border)] hover:border-amber-400 min-h-[34px]"
                    >
                      + SO (სიმაღლე)
                    </button>
                  )}
                  {modelType === 'pyramid' && (
                    <button
                      type="button"
                      onClick={() => addPresetSegment('S', 'M')}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[var(--card)] border border-[var(--border)] hover:border-amber-400 min-h-[34px]"
                    >
                      + SM (აპოთემა)
                    </button>
                  )}
                  {modelType === 'cylinder' && (
                    <button
                      type="button"
                      onClick={() => addPresetSegment('O', 'O1')}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[var(--card)] border border-[var(--border)] hover:border-amber-400 min-h-[34px]"
                    >
                      + OO₁ (ღერძი)
                    </button>
                  )}
                  {customSegments.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomSegments([])}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-red-400 bg-[var(--card)] border border-[var(--border)] min-h-[34px]"
                    >
                      გასუფთავება
                    </button>
                  )}
                </div>

                {/* Custom Segments List */}
                {customSegments.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto pt-1">
                    {customSegments.map((seg) => {
                      const vA = geometryData.vertices.find((v) => v.id === seg.fromId);
                      const vB = geometryData.vertices.find((v) => v.id === seg.toId);
                      if (!vA || !vB) return null;
                      const dist = Math.hypot(
                        vA.realX - vB.realX,
                        vA.realY - vB.realY,
                        vA.realZ - vB.realZ
                      ).toFixed(2);
                      return (
                        <div
                          key={seg.id}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[var(--card)] border border-[var(--border)] text-[11px]"
                        >
                          <span className="font-bold flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ background: seg.color }}
                            />
                            <span>
                              {vA.label}
                              {vB.label}
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-emerald-400 tabular-nums">{dist}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setCustomSegments((prev) => prev.filter((s) => s.id !== seg.id))
                              }
                              className="text-red-400 hover:text-red-300 p-1"
                              aria-label="წაშლა"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Volume & Surface Calculator */}
              <div className="p-3 rounded-xl bg-[var(--card-2)] border border-[var(--border)] space-y-1.5 text-xs">
                <div className="font-extrabold text-[var(--text)] flex items-center gap-1.5">
                  <Calculator size={14} className="text-blue-400" />
                  <span>გეომეტრიული ფორმულები:</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">მოცულობა (V):</span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">{calcVolume()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">ზედაპირი (S):</span>
                  <span className="font-mono font-bold text-blue-400 tabular-nums">{calcSurfaceArea()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">{mainMetric.label}:</span>
                  <span className="font-mono font-bold text-amber-400 tabular-nums">{mainMetric.val}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRotationX(24);
                  setRotationY(36);
                  setZoom3d(1.15);
                }}
                className="ep-btn text-xs py-2 flex items-center justify-center gap-1.5 min-h-[42px]"
              >
                <RefreshCw size={14} />
                <span>ხედის განულება</span>
              </button>
            </div>

            {/* 3D Interactive Canvas */}
            <div className="flex-1 relative flex flex-col items-center justify-center p-2.5 sm:p-4 bg-[#0f172a]">
              <div className="hidden sm:flex absolute top-5 left-5 z-10 px-2.5 py-1 rounded-lg bg-black/55 border border-white/10 text-[11px] text-slate-300 pointer-events-none items-center gap-2">
                <MousePointer size={12} className="text-blue-400" />
                <span>ბრუნვა თითით/მაუსით · ზუმი · შეეხე წერტილს დიაგონალისთვის</span>
              </div>

              <canvas
                ref={canvas3dRef}
                width={960}
                height={640}
                onPointerDown={handle3dPointerDown}
                onPointerMove={handle3dPointerMove}
                onPointerUp={handle3dPointerUp}
                onPointerCancel={handle3dPointerCancel}
                onWheel={(e) => {
                  e.preventDefault();
                  setZoom3d((z) =>
                    Math.max(0.5, Math.min(2.8, +(z + (e.deltaY < 0 ? 0.1 : -0.1)).toFixed(2)))
                  );
                }}
                style={{ touchAction: 'none' }}
                className="w-full aspect-[3/2] max-w-[960px] rounded-xl border border-[var(--border)] shadow-2xl cursor-grab active:cursor-grabbing"
              />

              {/* Floating Quick Touch Controls for 3D */}
              <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1 p-1 rounded-xl bg-black/65 border border-white/15 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setZoom3d((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
                  aria-label="დაპატარავება"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white hover:bg-white/15 cursor-pointer border-0 bg-transparent"
                >
                  <ZoomOut size={16} />
                </button>
                <span className="text-[11px] font-mono font-bold text-slate-200 px-1 tabular-nums">
                  {Math.round(zoom3d * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom3d((z) => Math.min(2.8, +(z + 0.15).toFixed(2)))}
                  aria-label="გადიდება"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white hover:bg-white/15 cursor-pointer border-0 bg-transparent"
                >
                  <ZoomIn size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRotationX(24);
                    setRotationY(36);
                    setZoom3d(1.15);
                  }}
                  aria-label="ხედის განულება"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-blue-300 hover:bg-white/15 cursor-pointer border-0 bg-transparent"
                >
                  <RefreshCw size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
