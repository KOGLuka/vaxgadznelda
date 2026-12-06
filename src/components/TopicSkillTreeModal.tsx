import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  GitBranch,
  Link2,
  Loader2,
  Lock,
  Maximize2,
  Network,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  MindMapEdge,
  MindMapGraph,
  MindMapNode,
  MindMapNodeStatus,
  QuestionItem,
  SubjectMeta,
} from '../types';
import type { AppLanguage } from '../utils/i18n';
import { t } from '../utils/i18n';
import { MathText } from './MathText';

export interface TopicNodeStats {
  id: string;
  title: string;
  tier: 1 | 2 | 3 | 4;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  accuracyPct: number;
  status: 'locked' | 'progress' | 'review' | 'mastered';
}

interface TopicSkillTreeModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjectMeta?: SubjectMeta;
  allSubjects?: SubjectMeta[];
  allQuestions: QuestionItem[];
  userAnswerTelemetry?: Record<string, { answered: number; correct: number }>;
  onSelectSubject?: (subjKey: string) => void;
  onSelectTopicForPractice: (topicName: string) => void;
  onOpenTopicMaterials?: (topicName: string) => void;
  materialsText?: string;
  mindMapGraph?: MindMapGraph;
  onSaveMindMap?: (nodes: MindMapNode[], edges: MindMapEdge[]) => void;
  lang?: AppLanguage;
}

const NODE_STATUS_META: Record<
  MindMapNodeStatus,
  { labelKa: string; labelEn: string; border: string; bg: string }
> = {
  mastered: {
    labelKa: 'გავლილი',
    labelEn: 'Mastered',
    border: '#10b981',
    bg: 'rgba(16,185,129,0.14)',
  },
  progress: {
    labelKa: 'მიმდინარე',
    labelEn: 'In Progress',
    border: '#3b82f6',
    bg: 'rgba(59,130,246,0.14)',
  },
  planned: {
    labelKa: 'სასწავლი',
    labelEn: 'To Study',
    border: '#f59e0b',
    bg: 'rgba(245,158,11,0.14)',
  },
  hard: {
    labelKa: 'რთული',
    labelEn: 'Hard',
    border: '#ef4444',
    bg: 'rgba(239,68,68,0.14)',
  },
};

function renderNodeStatusIcon(status: MindMapNodeStatus, color: string) {
  if (status === 'mastered') return <CheckCircle2 size={13} style={{ color }} className="shrink-0" />;
  if (status === 'progress') return <Zap size={13} style={{ color }} className="shrink-0" />;
  if (status === 'hard') return <Flame size={13} style={{ color }} className="shrink-0" />;
  return <Clock size={13} style={{ color }} className="shrink-0" />;
}

export const TopicSkillTreeModal: React.FC<TopicSkillTreeModalProps> = ({
  isOpen,
  onClose,
  subjectMeta,
  allSubjects = [],
  allQuestions,
  userAnswerTelemetry = {},
  onSelectSubject,
  onSelectTopicForPractice,
  onOpenTopicMaterials,
  materialsText = '',
  mindMapGraph,
  onSaveMindMap,
  lang = 'ka',
}) => {
  const [activeTab, setActiveTab] = useState<'tree' | 'mindmap'>('tree');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Derive unique topics and build tiered skill tree
  const treeNodes = useMemo<TopicNodeStats[]>(() => {
    const topicMap: Record<string, { total: number; answered: number; correct: number }> = {};

    allQuestions.forEach((q) => {
      const topicName = (q.topic || 'ზოგადი საკითხები').trim();
      if (!topicMap[topicName]) {
        topicMap[topicName] = { total: 0, answered: 0, correct: 0 };
      }
      topicMap[topicName].total += 1;
      const telem = userAnswerTelemetry[String(q.num)] || userAnswerTelemetry[`q${q.num}`];
      if (telem) {
        topicMap[topicName].answered += telem.answered || 0;
        topicMap[topicName].correct += telem.correct || 0;
      }
    });

    const topicNames = Object.keys(topicMap);
    if (topicNames.length === 0) return [];

    const totalTopics = topicNames.length;
    return topicNames.map((name, idx) => {
      const data = topicMap[name];
      const acc = data.answered > 0 ? Math.round((data.correct / data.answered) * 100) : 0;

      const tierRatio = idx / totalTopics;
      const tier: 1 | 2 | 3 | 4 =
        tierRatio < 0.28 ? 1 : tierRatio < 0.55 ? 2 : tierRatio < 0.82 ? 3 : 4;

      let status: 'locked' | 'progress' | 'review' | 'mastered' = 'progress';
      if (data.answered === 0) {
        status = tier > 2 ? 'locked' : 'progress';
      } else if (acc >= 80 && data.answered >= Math.min(3, data.total)) {
        status = 'mastered';
      } else if (acc < 70) {
        status = 'review';
      }

      return {
        id: `topic-${idx}`,
        title: name,
        tier,
        totalQuestions: data.total,
        answeredCount: data.answered,
        correctCount: data.correct,
        accuracyPct: acc,
        status,
      };
    });
  }, [allQuestions, userAnswerTelemetry]);

  const tierGroups = useMemo(() => {
    return {
      1: treeNodes.filter((n) => n.tier === 1),
      2: treeNodes.filter((n) => n.tier === 2),
      3: treeNodes.filter((n) => n.tier === 3),
      4: treeNodes.filter((n) => n.tier === 4),
    };
  }, [treeNodes]);

  const selectedNode = treeNodes.find((n) => n.id === selectedNodeId) || null;
  const totalMastered = treeNodes.filter((n) => n.status === 'mastered').length;
  const overallMasteryPct =
    treeNodes.length > 0 ? Math.round((totalMastered / treeNodes.length) * 100) : 0;

  // ==================== INTERACTIVE MIND MAP / GRAPH STATE ====================
  const buildSeedGraph = useMemo(() => {
    const nodes: MindMapNode[] = [];
    const edges: MindMapEdge[] = [];
    const rootLabel = subjectMeta?.name || (lang === 'en' ? 'Core Knowledge' : 'მთავარი საგანი');
    nodes.push({
      id: 'node_root',
      label: rootLabel,
      x: 440,
      y: 230,
      status: 'progress',
      subjectKey: subjectMeta?.key,
    });

    const topicsToSeed =
      treeNodes.length > 0
        ? treeNodes.slice(0, 8).map((n) => ({
            label: n.title,
            status: (n.status === 'mastered'
              ? 'mastered'
              : n.status === 'locked'
              ? 'planned'
              : n.status === 'review'
              ? 'hard'
              : 'progress') as MindMapNodeStatus,
          }))
        : allSubjects.slice(0, 6).map((s) => ({
            label: s.name,
            status: 'progress' as MindMapNodeStatus,
          }));

    const radiusX = 250;
    const radiusY = 150;
    topicsToSeed.forEach((item, i) => {
      const angle = (i / Math.max(1, topicsToSeed.length)) * Math.PI * 2 - Math.PI / 2;
      const id = `node_seed_${i}`;
      nodes.push({
        id,
        label: item.label,
        x: Math.round(440 + Math.cos(angle) * radiusX),
        y: Math.round(230 + Math.sin(angle) * radiusY),
        status: item.status,
      });
      edges.push({
        id: `edge_seed_${i}`,
        from: 'node_root',
        to: id,
      });
    });
    return { nodes, edges };
  }, [subjectMeta, treeNodes, allSubjects, lang]);

  const [graphNodes, setGraphNodes] = useState<MindMapNode[]>([]);
  const [graphEdges, setGraphEdges] = useState<MindMapEdge[]>([]);
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [activeGraphNodeId, setActiveGraphNodeId] = useState<string | null>(null);
  const [graphZoom, setGraphZoom] = useState(1);
  const [saveBanner, setSaveBanner] = useState(false);

  // Direct Drag-to-Connect live state
  const [connectDrag, setConnectDrag] = useState<{
    fromId: string;
    fromX: number;
    fromY: number;
    curX: number;
    curY: number;
    hoveredTargetId: string | null;
  } | null>(null);
  const connectDragRef = useRef<{
    fromId: string;
    fromX: number;
    fromY: number;
    curX: number;
    curY: number;
    startClientX: number;
    startClientY: number;
    moved: boolean;
    hoveredTargetId: string | null;
  } | null>(null);

  // AI Knowledge Tree & Connections Generator state
  const [aiMapBusy, setAiMapBusy] = useState(false);
  const [aiMapError, setAiMapError] = useState('');
  const [aiMapSummary, setAiMapSummary] = useState('');

  const canvasRef = useRef<HTMLDivElement>(null);
  const innerCanvasRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const computeFitZoom = () => {
    if (typeof window === 'undefined') return 1;
    const availW = canvasRef.current?.clientWidth || Math.max(280, window.innerWidth - 36);
    if (availW >= 880) return 1;
    return Math.max(0.42, Math.min(1, +((availW - 12) / 880).toFixed(2)));
  };

  useEffect(() => {
    if (!isOpen) return;
    if (mindMapGraph && mindMapGraph.nodes.length > 0) {
      setGraphNodes(mindMapGraph.nodes);
      setGraphEdges(mindMapGraph.edges);
    } else {
      setGraphNodes(buildSeedGraph.nodes);
      setGraphEdges(buildSeedGraph.edges);
    }
    setActiveGraphNodeId(null);
    setConnectSourceId(null);
    setConnectDrag(null);
    connectDragRef.current = null;
    setSelectedNodeId(null);
    setAiMapError('');
    setAiMapSummary('');
    setGraphZoom(typeof window !== 'undefined' && window.innerWidth < 768 ? computeFitZoom() : 1);
  }, [isOpen, mindMapGraph, buildSeedGraph]);

  const persistGraph = (nextNodes: MindMapNode[], nextEdges: MindMapEdge[]) => {
    if (!onSaveMindMap) return;
    onSaveMindMap(nextNodes, nextEdges);
    setSaveBanner(true);
    setTimeout(() => setSaveBanner(false), 1600);
  };

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const el = innerCanvasRef.current;
    if (!el) return { x: 440, y: 230 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(20, Math.min(860, (clientX - rect.left) / graphZoom)),
      y: Math.max(20, Math.min(440, (clientY - rect.top) / graphZoom)),
    };
  };

  const findTargetNodeAtCoords = (cx: number, cy: number, excludeId: string): string | null => {
    let bestId: string | null = null;
    let bestDist = Infinity;
    for (const n of graphNodes) {
      if (n.id === excludeId) continue;
      if (Math.abs(n.x - cx) <= 105 && Math.abs(n.y - cy) <= 34) {
        const d = Math.hypot(n.x - cx, n.y - cy);
        if (d < bestDist) {
          bestDist = d;
          bestId = n.id;
        }
      }
    }
    return bestId;
  };

  const createEdgeIfMissing = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const exists = graphEdges.some(
      (ed) => (ed.from === fromId && ed.to === toId) || (ed.from === toId && ed.to === fromId)
    );
    if (exists) return;
    const nextEdges: MindMapEdge[] = [
      ...graphEdges,
      { id: `edge_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, from: fromId, to: toId },
    ];
    setGraphEdges(nextEdges);
    persistGraph(graphNodes, nextEdges);
  };

  const handleDeleteEdge = (edgeId: string) => {
    const nextEdges = graphEdges.filter((e) => e.id !== edgeId);
    setGraphEdges(nextEdges);
    persistGraph(graphNodes, nextEdges);
  };

  const handleAddGraphNode = () => {
    const label = newNodeLabel.trim();
    if (!label) return;
    const id = `node_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const offset = (graphNodes.length % 6) * 24;
    const nextNode: MindMapNode = {
      id,
      label,
      x: 150 + offset,
      y: 120 + offset,
      status: 'planned',
    };
    const nextNodes = [...graphNodes, nextNode];
    let nextEdges = graphEdges;
    if (activeGraphNodeId && graphNodes.some((n) => n.id === activeGraphNodeId)) {
      nextEdges = [
        ...graphEdges,
        { id: `edge_${Date.now()}`, from: activeGraphNodeId, to: id },
      ];
    }
    setGraphNodes(nextNodes);
    setGraphEdges(nextEdges);
    setActiveGraphNodeId(id);
    setNewNodeLabel('');
    persistGraph(nextNodes, nextEdges);
  };

  const handleSetNodeStatus = (nodeId: string, status: MindMapNodeStatus) => {
    const nextNodes = graphNodes.map((n) => (n.id === nodeId ? { ...n, status } : n));
    setGraphNodes(nextNodes);
    persistGraph(nextNodes, graphEdges);
  };

  const handleCycleNodeStatus = (nodeId: string) => {
    const order: MindMapNodeStatus[] = ['planned', 'progress', 'hard', 'mastered'];
    const nextNodes = graphNodes.map((n) => {
      if (n.id !== nodeId) return n;
      const idx = order.indexOf(n.status);
      const nextStatus = order[(idx + 1) % order.length];
      return { ...n, status: nextStatus };
    });
    setGraphNodes(nextNodes);
    persistGraph(nextNodes, graphEdges);
  };

  const handleDeleteGraphNode = (nodeId: string) => {
    const nextNodes = graphNodes.filter((n) => n.id !== nodeId);
    const nextEdges = graphEdges.filter((e) => e.from !== nodeId && e.to !== nodeId);
    setGraphNodes(nextNodes);
    setGraphEdges(nextEdges);
    if (activeGraphNodeId === nodeId) setActiveGraphNodeId(null);
    if (connectSourceId === nodeId) setConnectSourceId(null);
    persistGraph(nextNodes, nextEdges);
  };

  // Start direct drag-to-connect from the node's right-edge connector handle
  const handleStartConnectDrag = (e: React.PointerEvent, node: MindMapNode) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
      canvasRef.current?.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore pointer capture issues on synthetic events
    }
    const coords = toCanvasCoords(e.clientX, e.clientY);
    connectDragRef.current = {
      fromId: node.id,
      fromX: node.x,
      fromY: node.y,
      curX: coords.x,
      curY: coords.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: true,
      hoveredTargetId: null,
    };
    setConnectDrag({
      fromId: node.id,
      fromX: node.x,
      fromY: node.y,
      curX: coords.x,
      curY: coords.y,
      hoveredTargetId: null,
    });
    setActiveGraphNodeId(node.id);
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: MindMapNode) => {
    e.stopPropagation();
    if (connectMode) {
      // Support both click-then-click and direct drag-to-connect when connectMode is active
      const coords = toCanvasCoords(e.clientX, e.clientY);
      connectDragRef.current = {
        fromId: node.id,
        fromX: node.x,
        fromY: node.y,
        curX: coords.x,
        curY: coords.y,
        startClientX: e.clientX,
        startClientY: e.clientY,
        moved: false,
        hoveredTargetId: null,
      };
      return;
    }

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      id: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };
    setActiveGraphNodeId(node.id);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    const cd = connectDragRef.current;
    if (cd) {
      const dist = Math.hypot(e.clientX - cd.startClientX, e.clientY - cd.startClientY);
      if (dist > 7) {
        cd.moved = true;
      }
      if (cd.moved) {
        const coords = toCanvasCoords(e.clientX, e.clientY);
        const hovered = findTargetNodeAtCoords(coords.x, coords.y, cd.fromId);
        cd.curX = coords.x;
        cd.curY = coords.y;
        cd.hoveredTargetId = hovered;
        setConnectDrag({
          fromId: cd.fromId,
          fromX: cd.fromX,
          fromY: cd.fromY,
          curX: coords.x,
          curY: coords.y,
          hoveredTargetId: hovered,
        });
      }
      return;
    }

    const d = dragStateRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startClientX) / graphZoom;
    const dy = (e.clientY - d.startClientY) / graphZoom;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      d.moved = true;
    }
    const nextX = Math.max(55, Math.min(820, Math.round(d.origX + dx)));
    const nextY = Math.max(36, Math.min(430, Math.round(d.origY + dy)));
    setGraphNodes((prev) =>
      prev.map((n) => (n.id === d.id ? { ...n, x: nextX, y: nextY } : n))
    );
  };

  const handleCanvasPointerUp = (e?: React.PointerEvent) => {
    const cd = connectDragRef.current;
    if (cd) {
      connectDragRef.current = null;
      setConnectDrag(null);
      if (cd.moved && e) {
        const coords = toCanvasCoords(e.clientX, e.clientY);
        const targetId = findTargetNodeAtCoords(coords.x, coords.y, cd.fromId);
        if (targetId) {
          createEdgeIfMissing(cd.fromId, targetId);
          setConnectSourceId(null);
        }
      } else {
        // Click fallback inside connectMode
        if (!connectSourceId) {
          setConnectSourceId(cd.fromId);
        } else if (connectSourceId === cd.fromId) {
          setConnectSourceId(null);
        } else {
          createEdgeIfMissing(connectSourceId, cd.fromId);
          setConnectSourceId(null);
        }
      }
      return;
    }

    const d = dragStateRef.current;
    dragStateRef.current = null;
    if (d?.moved) {
      persistGraph(graphNodes, graphEdges);
    }
  };

  const handleGenerateAiKnowledgeMap = async () => {
    if (aiMapBusy) return;
    setAiMapBusy(true);
    setAiMapError('');
    try {
      const uniqueTopics = Array.from(
        new Set(allQuestions.map((q) => (q.topic || '').trim()).filter(Boolean))
      ).slice(0, 28);
      const qSamples = allQuestions
        .slice(0, 20)
        .map((q) => (q.topic ? `[${q.topic}] ${q.question}` : q.question));

      const res = await fetch('/api/ai/knowledge-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: subjectMeta?.name || (lang === 'en' ? 'Subject' : 'საგანი'),
          topics: uniqueTopics,
          questionsSample: qSamples,
          materialsText,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error ||
            (lang === 'en' ? 'Failed to generate AI Knowledge Map.' : 'AI ცოდნის ხის გენერაცია ვერ მოხერხდა.')
        );
      }
      if (Array.isArray(data.nodes) && data.nodes.length > 0) {
        setGraphNodes(data.nodes);
        setGraphEdges(Array.isArray(data.edges) ? data.edges : []);
        setActiveGraphNodeId(data.nodes[0]?.id || null);
        setAiMapSummary(data.summary || '');
        setActiveTab('mindmap');
        persistGraph(data.nodes, Array.isArray(data.edges) ? data.edges : []);
      }
    } catch (err) {
      setAiMapError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'AI generation error'
          : 'AI გენერაციის შეცდომა'
      );
    } finally {
      setAiMapBusy(false);
    }
  };

  const activeGraphNode = graphNodes.find((n) => n.id === activeGraphNodeId) || null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="skill-tree-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[960] flex items-center justify-center p-1.5 sm:p-5"
          style={{
            background: 'rgba(5, 8, 18, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
        >
          <motion.div
            key="skill-tree-dialog"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="dl-modal-panel w-full max-w-[980px] h-[94dvh] sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="dl-modal-header px-3 sm:px-4 py-2.5 sm:py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2.5 min-w-0 flex-1">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'var(--subj-soft)',
                      color: 'var(--subj-text)',
                      border: '1px solid var(--subj-accent)',
                    }}
                  >
                    {activeTab === 'mindmap' ? <Network size={18} /> : <GitBranch size={18} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <h3 className="m-0 text-sm sm:text-base font-extrabold truncate font-serif-official">
                        {t('skill_tree_title', lang)}
                      </h3>
                      {allSubjects.length > 0 && onSelectSubject ? (
                        <select
                          value={subjectMeta?.key || allSubjects[0]?.key || ''}
                          onChange={(e) => onSelectSubject(e.target.value)}
                          aria-label={lang === 'en' ? 'Choose subject' : 'საგნის არჩევა'}
                          className="ep-input !py-1 !px-2 text-xs font-bold min-h-[32px] max-w-[165px] sm:max-w-[230px] truncate cursor-pointer"
                          style={{
                            background: 'var(--card)',
                            borderColor: 'var(--subj-accent)',
                            color: 'var(--subj-text)',
                          }}
                        >
                          {allSubjects.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs font-bold truncate" style={{ color: 'var(--subj-text)' }}>
                          · {subjectMeta?.name || (lang === 'en' ? 'Subject' : 'საგანი')}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold tabular-nums mt-0.5" style={{ color: 'var(--muted)' }}>
                      {activeTab === 'tree'
                        ? `${lang === 'en' ? 'Mastered' : 'გავლილია'}: ${totalMastered}/${treeNodes.length} (${overallMasteryPct}%)`
                        : `${graphNodes.length} ${lang === 'en' ? 'nodes' : 'კვანძი'} · ${graphEdges.length} ${lang === 'en' ? 'connections' : 'კავშირი'}`}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('close', lang)}
                  className="ep-btn !p-2 min-w-[40px] min-h-[40px] flex items-center justify-center md:hidden shrink-0"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto">
                {/* Separated Mode Switcher with distinct active contrast */}
                <div
                  className="flex md:inline-flex items-center gap-1.5 p-1 rounded-xl w-full md:w-auto"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab('tree')}
                    className="flex-1 md:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-extrabold cursor-pointer border-0 transition-all inline-flex items-center gap-1.5 whitespace-nowrap min-h-[36px]"
                    style={{
                      background: activeTab === 'tree' ? 'var(--subj-accent)' : 'transparent',
                      color: activeTab === 'tree' ? '#ffffff' : 'var(--muted)',
                      boxShadow: activeTab === 'tree' ? '0 2px 10px rgba(0,0,0,0.22)' : 'none',
                    }}
                  >
                    <GitBranch size={13} />
                    <span>{t('skill_tree_tab', lang)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('mindmap')}
                    className="flex-1 md:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-extrabold cursor-pointer border-0 transition-all inline-flex items-center gap-1.5 whitespace-nowrap min-h-[36px]"
                    style={{
                      background: activeTab === 'mindmap' ? 'var(--subj-accent)' : 'transparent',
                      color: activeTab === 'mindmap' ? '#ffffff' : 'var(--muted)',
                      boxShadow: activeTab === 'mindmap' ? '0 2px 10px rgba(0,0,0,0.22)' : 'none',
                    }}
                  >
                    <Network size={13} />
                    <span>{t('mind_map_tab', lang)}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('close', lang)}
                  className="ep-btn !p-2 min-w-[40px] min-h-[40px] hidden md:flex items-center justify-center shrink-0"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Body */}
            {activeTab === 'tree' ? (
              <div className="flex-1 overflow-y-auto nice-scroll p-4 sm:p-5 space-y-5">
                {/* Overall Progress Ribbon + AI Map Shortcut */}
                <div
                  className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                >
                  <div className="flex items-center gap-2">
                    <Award size={16} style={{ color: 'var(--subj-accent)' }} />
                    <span className="font-bold">
                      {lang === 'en' ? 'Subject Knowledge Mastery Index' : 'საგნის ცოდნის ხის ინდექსი'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="w-28 sm:w-40 h-2 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${overallMasteryPct}%`, background: 'var(--subj-accent)' }}
                      />
                    </div>
                    <span className="font-extrabold tabular-nums">{overallMasteryPct}%</span>
                    <button
                      type="button"
                      onClick={handleGenerateAiKnowledgeMap}
                      disabled={aiMapBusy}
                      className="ep-btn primary ep-oct-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                    >
                      {aiMapBusy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                      <span>{lang === 'en' ? 'AI Tree & Links' : 'AI ხე და კავშირები'}</span>
                    </button>
                  </div>
                </div>

                {treeNodes.length === 0 && (
                  <div
                    className="rounded-xl p-6 text-center text-xs space-y-2"
                    style={{ background: 'var(--card-2)', border: '1px dashed var(--border)', color: 'var(--muted)' }}
                  >
                    <div>
                      {lang === 'en'
                        ? 'No question topics found for this subject yet. Switch to Mind Map or generate an AI Knowledge Tree from materials.'
                        : 'ამ საგანში თემები ჯერ არ არის. შეგიძლია გახსნა ცოდნის რუკა ან გამოიყენო „AI ხე და კავშირები“.'}
                    </div>
                  </div>
                )}

                {/* Tiers 1 through 4 */}
                {([1, 2, 3, 4] as const).map((tierNum) => {
                  const nodes = tierGroups[tierNum];
                  if (nodes.length === 0) return null;

                  const tierTitle =
                    tierNum === 1
                      ? t('tree_tier_foundations', lang)
                      : tierNum === 2
                      ? t('tree_tier_intermediate', lang)
                      : tierNum === 3
                      ? t('tree_tier_advanced', lang)
                      : t('tree_tier_exam', lang);

                  return (
                    <div key={tierNum} className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--subj-text)' }}>
                        <span>{tierTitle}</span>
                        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                        {nodes.map((node) => {
                          const isSelected = node.id === selectedNodeId;
                          const isMastered = node.status === 'mastered';
                          const isReview = node.status === 'review';
                          const isLocked = node.status === 'locked';

                          return (
                            <div
                              key={node.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedNodeId(node.id)}
                              className="rounded-xl p-3 text-left cursor-pointer transition-all flex flex-col justify-between gap-2"
                              style={{
                                background: isSelected ? 'var(--subj-soft)' : 'var(--card-2)',
                                border: `1.5px solid ${
                                  isSelected
                                    ? 'var(--subj-accent)'
                                    : isMastered
                                    ? 'rgba(16,185,129,0.4)'
                                    : isReview
                                    ? 'rgba(245,158,11,0.4)'
                                    : 'var(--border)'
                                }`,
                              }}
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <span className="font-extrabold text-xs leading-snug line-clamp-2">
                                  <MathText text={node.title} />
                                </span>
                                <span className="shrink-0">
                                  {isMastered ? (
                                    <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                                  ) : isReview ? (
                                    <RotateCcw size={14} style={{ color: 'var(--warn)' }} />
                                  ) : isLocked ? (
                                    <Lock size={13} style={{ color: 'var(--muted)' }} />
                                  ) : (
                                    <Target size={13} style={{ color: 'var(--subj-accent)' }} />
                                  )}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                                <span>{node.totalQuestions} {lang === 'en' ? 'Qs' : 'კითხვა'}</span>
                                <span className={isMastered ? 'text-emerald-500 font-bold' : isReview ? 'text-amber-500 font-bold' : ''}>
                                  {node.answeredCount > 0 ? `${node.accuracyPct}%` : lang === 'en' ? 'New' : 'დაუწყებელი'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Interactive Mind Map / Graph View Canvas */
              <div className="flex-1 flex flex-col overflow-hidden p-2.5 sm:p-4 space-y-2">
                {/* Mind Map Controls Bar */}
                <div
                  className="rounded-xl p-2 sm:p-2.5 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddGraphNode();
                    }}
                    className="flex items-center gap-1.5 flex-1 min-w-0 sm:min-w-[200px]"
                  >
                    <input
                      type="text"
                      value={newNodeLabel}
                      onChange={(e) => setNewNodeLabel(e.target.value)}
                      placeholder={lang === 'en' ? 'Add topic / concept node...' : 'დაამატე თემა ან ცნება...'}
                      className="ep-input !py-1.5 !px-2.5 text-xs flex-1 min-h-[38px] min-w-0"
                    />
                    <button
                      type="submit"
                      className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[38px] inline-flex items-center gap-1 shrink-0"
                    >
                      <Plus size={14} />
                      <span>{lang === 'en' ? 'Add' : 'დამატება'}</span>
                    </button>
                  </form>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:flex-wrap nice-scroll">
                    <button
                      type="button"
                      onClick={() => {
                        setConnectMode((v) => !v);
                        setConnectSourceId(null);
                      }}
                      className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                        connectMode ? 'active' : ''
                      }`}
                      style={
                        connectMode
                          ? { background: 'var(--subj-accent)', color: '#fff', borderColor: 'var(--subj-accent)' }
                          : undefined
                      }
                      title={
                        lang === 'en'
                          ? 'Tap source node then target node to connect'
                          : 'შეეხე პირველ კვანძს, შემდეგ მეორეს დასაკავშირებლად'
                      }
                    >
                      <Link2 size={13} />
                      <span>
                        {connectMode
                          ? connectSourceId
                            ? lang === 'en'
                              ? 'Pick target...'
                              : 'აირჩიე მეორე...'
                            : lang === 'en'
                            ? 'Connecting'
                            : 'დაკავშირება ჩართულია'
                          : lang === 'en'
                          ? 'Connect'
                          : 'დაკავშირება'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleGenerateAiKnowledgeMap}
                      disabled={aiMapBusy}
                      className="ep-btn primary ep-oct-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      title={
                        lang === 'en'
                          ? 'AI builds topics & connections from materials'
                          : 'AI ავტომატურად ააგებს თემებს და კავშირებს საგნის მასალებიდან'
                      }
                    >
                      {aiMapBusy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                      <span>{lang === 'en' ? 'AI Tree' : 'AI ხე'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGraphNodes(buildSeedGraph.nodes);
                        setGraphEdges(buildSeedGraph.edges);
                        setAiMapSummary('');
                        persistGraph(buildSeedGraph.nodes, buildSeedGraph.edges);
                      }}
                      className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      title={lang === 'en' ? 'Reset from subject topics' : 'საგნის თემებიდან შევსება'}
                    >
                      <RotateCcw size={12} />
                      <span>{lang === 'en' ? 'Seed' : 'შევსება'}</span>
                    </button>

                    <div className="inline-flex items-center gap-0.5 border border-[var(--border)] rounded-lg px-1 bg-[var(--card)] min-h-[36px] shrink-0">
                      <button
                        type="button"
                        onClick={() => setGraphZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}
                        className="p-1.5 cursor-pointer bg-transparent border-0 text-[var(--muted)] hover:text-[var(--text)]"
                        aria-label="Zoom out"
                      >
                        <ZoomOut size={14} />
                      </button>
                      <span className="text-[11px] font-bold tabular-nums px-1">
                        {Math.round(graphZoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setGraphZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}
                        className="p-1.5 cursor-pointer bg-transparent border-0 text-[var(--muted)] hover:text-[var(--text)]"
                        aria-label="Zoom in"
                      >
                        <ZoomIn size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setGraphZoom(computeFitZoom())}
                        className="p-1.5 cursor-pointer bg-transparent border-0 text-[var(--subj-text)] hover:text-[var(--text)]"
                        title={lang === 'en' ? 'Fit to screen' : 'ეკრანზე მორგება'}
                        aria-label="Fit"
                      >
                        <Maximize2 size={13} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => persistGraph(graphNodes, graphEdges)}
                      className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      {saveBanner ? <Check size={13} /> : <Save size={13} />}
                      <span>{saveBanner ? (lang === 'en' ? 'Saved' : 'შენახულია') : lang === 'en' ? 'Save' : 'შენახვა'}</span>
                    </button>
                  </div>
                </div>

                {/* Subtle drag-to-connect hint + AI status banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]" style={{ color: 'var(--muted)' }}>
                  <span>
                    {lang === 'en'
                      ? 'Tip: Drag a node to move it, or drag from the right dot (•) onto another node to connect directly.'
                      : 'რჩევა: გადაადგილე კვანძი ან გადაათრიე მარჯვენა წერტილიდან (•) სხვა კვანძზე კავშირის გასაბმელად.'}
                  </span>
                  {aiMapSummary && (
                    <span className="font-semibold truncate max-w-[420px] inline-flex items-center gap-1" style={{ color: 'var(--subj-text)' }}>
                      <Sparkles size={11} className="shrink-0" />
                      <span className="truncate">{aiMapSummary}</span>
                    </span>
                  )}
                </div>

                {aiMapError && (
                  <div
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold"
                    style={{ background: 'var(--bad-bg)', color: 'var(--bad)', border: '1px solid var(--bad)' }}
                  >
                    {aiMapError}
                  </div>
                )}

                {/* Interactive Draggable Graph Canvas */}
                <div
                  ref={canvasRef}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={(e) => handleCanvasPointerUp(e)}
                  onPointerLeave={() => handleCanvasPointerUp()}
                  onClick={() => setActiveGraphNodeId(null)}
                  className="relative flex-1 min-h-[260px] sm:min-h-[340px] rounded-xl overflow-auto nice-scroll select-none"
                  style={{
                    backgroundColor: 'var(--bg-soft, var(--card-2))',
                    backgroundImage:
                      'radial-gradient(circle, var(--border) 1px, transparent 1px)',
                    backgroundSize: '20px 20px',
                    border: '1px solid var(--border)',
                    WebkitOverflowScrolling: 'touch',
                  }}
                >
                  <div
                    className="relative"
                    style={{
                      width: Math.round(880 * graphZoom),
                      height: Math.round(460 * graphZoom),
                    }}
                  >
                  <div
                    ref={innerCanvasRef}
                    className="relative"
                    style={{
                      width: 880,
                      height: 460,
                      transform: `scale(${graphZoom})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    {/* SVG Edges Layer */}
                    <svg
                      width={880}
                      height={460}
                      className="absolute inset-0 pointer-events-none"
                    >
                      <defs>
                        <marker
                          id="mindmap-arrow"
                          markerWidth="8"
                          markerHeight="8"
                          refX="7"
                          refY="4"
                          orient="auto"
                        >
                          <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--subj-accent)" />
                        </marker>
                      </defs>
                      {graphEdges.map((edge) => {
                        const fromN = graphNodes.find((n) => n.id === edge.from);
                        const toN = graphNodes.find((n) => n.id === edge.to);
                        if (!fromN || !toN) return null;
                        const mx = (fromN.x + toN.x) / 2;
                        const my = (fromN.y + toN.y) / 2;
                        const d = `M ${fromN.x} ${fromN.y} C ${mx} ${fromN.y}, ${mx} ${toN.y}, ${toN.x} ${toN.y}`;
                        const isEdgeHighlighted =
                          activeGraphNodeId === edge.from || activeGraphNodeId === edge.to;
                        return (
                          <g key={edge.id}>
                            <path
                              d={d}
                              fill="none"
                              stroke="var(--subj-accent)"
                              strokeOpacity={isEdgeHighlighted ? 0.9 : 0.52}
                              strokeWidth={isEdgeHighlighted ? 2.5 : 2}
                              markerEnd="url(#mindmap-arrow)"
                            />
                            {edge.label && (
                              <text
                                x={mx}
                                y={my - 8}
                                textAnchor="middle"
                                fontSize={10}
                                fontWeight={700}
                                fill="var(--muted)"
                              >
                                {edge.label}
                              </text>
                            )}
                            {isEdgeHighlighted && (
                              <g
                                className="cursor-pointer"
                                style={{ pointerEvents: 'auto' }}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  handleDeleteEdge(edge.id);
                                }}
                              >
                                <circle
                                  cx={mx}
                                  cy={my}
                                  r={8}
                                  fill="var(--card)"
                                  stroke="var(--bad, #ef4444)"
                                  strokeWidth={1.5}
                                />
                                <text
                                  x={mx}
                                  y={my + 3.5}
                                  textAnchor="middle"
                                  fontSize={10}
                                  fontWeight={800}
                                  fill="var(--bad, #ef4444)"
                                >
                                  ×
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })}

                      {/* Live Drag-to-Connect Preview Curve */}
                      {connectDrag && (() => {
                        const mx = (connectDrag.fromX + connectDrag.curX) / 2;
                        const previewD = `M ${connectDrag.fromX} ${connectDrag.fromY} C ${mx} ${connectDrag.fromY}, ${mx} ${connectDrag.curY}, ${connectDrag.curX} ${connectDrag.curY}`;
                        return (
                          <path
                            d={previewD}
                            fill="none"
                            stroke="var(--subj-accent)"
                            strokeWidth={2.5}
                            strokeDasharray="6 4"
                            markerEnd="url(#mindmap-arrow)"
                          />
                        );
                      })()}
                    </svg>

                    {/* Draggable HTML Graph Nodes */}
                    {graphNodes.map((node) => {
                      const meta = NODE_STATUS_META[node.status] || NODE_STATUS_META.planned;
                      const isSel = activeGraphNodeId === node.id || connectSourceId === node.id;
                      const isDropTarget = connectDrag?.hoveredTargetId === node.id;
                      return (
                        <div
                          key={node.id}
                          onPointerDown={(e) => handleNodePointerDown(e, node)}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            handleCycleNodeStatus(node.id);
                          }}
                          style={{
                            position: 'absolute',
                            left: node.x,
                            top: node.y,
                            transform: 'translate(-50%, -50%)',
                            background: isDropTarget ? 'var(--subj-soft)' : 'var(--card)',
                            border: `2px solid ${
                              isDropTarget || isSel ? 'var(--subj-accent)' : meta.border
                            }`,
                            boxShadow: isDropTarget
                              ? '0 0 0 4px var(--subj-soft), 0 10px 22px rgba(0,0,0,0.28)'
                              : isSel
                              ? '0 0 0 3px var(--subj-soft), 0 8px 18px rgba(0,0,0,0.22)'
                              : '0 4px 12px rgba(0,0,0,0.14)',
                            maxWidth: 195,
                            touchAction: 'none',
                          }}
                          className="group relative rounded-xl pl-3 pr-5 py-2 cursor-grab active:cursor-grabbing transition-shadow"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-extrabold leading-tight">
                            {renderNodeStatusIcon(node.status, meta.border)}
                            <span className="truncate">{node.label}</span>
                          </div>

                          {/* Right-Edge Drag-to-Connect Handle (enlarged for touchscreens) */}
                          <button
                            type="button"
                            onPointerDown={(e) => handleStartConnectDrag(e, node)}
                            onClick={(e) => e.stopPropagation()}
                            title={
                              lang === 'en'
                                ? 'Drag to another node to connect'
                                : 'გადაიტანე სხვა კვანძზე დასაკავშირებლად'
                            }
                            aria-label={
                              lang === 'en' ? 'Connect node' : 'კვანძის დაკავშირება'
                            }
                            className="absolute -right-3.5 sm:-right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-5 sm:h-5 rounded-full flex items-center justify-center cursor-crosshair transition-transform group-hover:scale-110 border-0"
                            style={{
                              background: 'var(--subj-accent)',
                              color: '#fff',
                              boxShadow: '0 0 0 2px var(--card)',
                              touchAction: 'none',
                            }}
                          >
                            <span className="w-2 h-2 sm:w-1.5 sm:h-1.5 rounded-full bg-white" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  </div>
                </div>

                {/* Selected Node Status & Quick-Action Mini-Panel */}
                {activeGraphNode && (
                  <div
                    className="rounded-xl px-3 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 text-xs"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--subj-accent)' }}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold truncate">{activeGraphNode.label}</span>
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-bold"
                          style={{
                            background: (NODE_STATUS_META[activeGraphNode.status] || NODE_STATUS_META.planned).bg,
                            color: (NODE_STATUS_META[activeGraphNode.status] || NODE_STATUS_META.planned).border,
                          }}
                        >
                          {lang === 'en'
                            ? (NODE_STATUS_META[activeGraphNode.status] || NODE_STATUS_META.planned).labelEn
                            : (NODE_STATUS_META[activeGraphNode.status] || NODE_STATUS_META.planned).labelKa}
                        </span>
                      </div>
                      {activeGraphNode.notes && (
                        <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                          {activeGraphNode.notes}
                        </div>
                      )}
                    </div>

                    {/* 1-Click Status Toggles: Mastered / To Study / Hard */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(
                        [
                          { id: 'mastered', ka: 'გავლილი', en: 'Mastered', icon: <CheckCircle2 size={12} /> },
                          { id: 'planned', ka: 'სასწავლი', en: 'To Study', icon: <Clock size={12} /> },
                          { id: 'hard', ka: 'რთული', en: 'Hard', icon: <Flame size={12} /> },
                        ] as const
                      ).map((st) => {
                        const active = activeGraphNode.status === st.id;
                        const stMeta = NODE_STATUS_META[st.id];
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleSetNodeStatus(activeGraphNode.id, st.id)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all min-h-[34px]"
                            style={{
                              background: active ? stMeta.bg : 'var(--card)',
                              color: active ? stMeta.border : 'var(--muted)',
                              border: `1px solid ${active ? stMeta.border : 'var(--border)'}`,
                            }}
                          >
                            {st.icon}
                            <span>{lang === 'en' ? st.en : st.ka}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Quick Actions: Connect / Materials / Open Practice Test / Delete */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setConnectMode(true);
                          setConnectSourceId(activeGraphNode.id);
                        }}
                        className="ep-btn !py-1.5 !px-2.5 text-[11px] inline-flex items-center gap-1 min-h-[36px]"
                      >
                        <Link2 size={12} />
                        <span>{lang === 'en' ? 'Connect' : 'დაკავშირება'}</span>
                      </button>

                      {onOpenTopicMaterials && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenTopicMaterials(activeGraphNode.label);
                          }}
                          className="ep-btn !py-1.5 !px-2.5 text-[11px] inline-flex items-center gap-1 min-h-[36px]"
                        >
                          <BookOpen size={12} />
                          <span>{lang === 'en' ? 'Materials' : 'მასალა'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectTopicForPractice(activeGraphNode.label);
                        }}
                        className="ep-btn primary !py-1.5 !px-3 text-[11px] font-bold inline-flex items-center gap-1 min-h-[36px]"
                      >
                        <Play size={12} />
                        <span>{lang === 'en' ? 'Open Test' : 'ტესტის გახსნა'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteGraphNode(activeGraphNode.id)}
                        className="ep-btn !py-1.5 !px-2.5 text-[11px] text-rose-500 min-h-[36px]"
                        title={lang === 'en' ? 'Delete Node' : 'კვანძის წაშლა'}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Selected Node Action Footer for Tree tab */}
            {activeTab === 'tree' && selectedNode && (
              <div
                className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0"
                style={{
                  background: 'var(--card-2)',
                  borderTop: '1px solid var(--border)',
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold truncate">
                    {selectedNode.title}
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                    კითხვები: {selectedNode.totalQuestions} · პასუხი გაცემულია: {selectedNode.answeredCount} · სიზუსტე: {selectedNode.accuracyPct}%
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {onOpenTopicMaterials && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTopicMaterials(selectedNode.title);
                      }}
                      className="ep-btn flex-1 sm:flex-initial justify-center !py-2 !px-3 text-xs inline-flex items-center gap-1.5 min-h-[40px]"
                    >
                      <BookOpen size={13} />
                      <span>{t('relevant_materials', lang)}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectTopicForPractice(selectedNode.title);
                    }}
                    className="ep-btn primary flex-1 sm:flex-initial justify-center !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5 font-bold min-h-[40px]"
                  >
                    <Play size={13} />
                    <span>{t('practice_topic', lang)}</span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
