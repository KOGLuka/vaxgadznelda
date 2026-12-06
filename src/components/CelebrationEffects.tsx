import React, { useEffect, useRef } from 'react';

export type CelebrationKind = 'answer' | 'exam' | 'duel' | 'achievement';

export interface CelebrationTrigger {
  kind: CelebrationKind;
  nonce: number;
}

interface CelebrationEffectsProps {
  trigger: CelebrationTrigger | null;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  rotation: number;
  vr: number;
  shape: 'rect' | 'circle' | 'spark';
  gravity: number;
}

const PALETTES: Record<CelebrationKind, string[]> = {
  answer: ['#22c55e', '#4ade80', '#38bdf8', '#a3e635'],
  exam: ['#22c55e', '#f59e0b', '#38bdf8', '#a78bfa', '#fb7185'],
  duel: ['#a78bfa', '#38bdf8', '#22c55e', '#facc15', '#f472b6'],
  achievement: ['#f59e0b', '#fbbf24', '#38bdf8', '#f97316', '#4ade80'],
};

export const CelebrationEffects: React.FC<CelebrationEffectsProps> = ({ trigger }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });
    return () => {
      window.removeEventListener('resize', resize);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!trigger || !trigger.nonce) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const colors = PALETTES[trigger.kind] || PALETTES.answer;
    const count =
      trigger.kind === 'exam' || trigger.kind === 'duel'
        ? 86
        : trigger.kind === 'achievement'
        ? 54
        : 24;

    const origins =
      trigger.kind === 'exam' || trigger.kind === 'duel'
        ? [
            { x: w * 0.28, y: h * 0.35 },
            { x: w * 0.72, y: h * 0.35 },
            { x: w * 0.5, y: h * 0.28 },
          ]
        : [{ x: w * 0.52, y: trigger.kind === 'achievement' ? h * 0.22 : h * 0.44 }];

    const shapes: Particle['shape'][] = ['rect', 'circle', 'spark'];
    for (let i = 0; i < count; i++) {
      const origin = origins[i % origins.length];
      const angle = Math.random() * Math.PI * 2;
      const speed =
        trigger.kind === 'answer'
          ? 2.2 + Math.random() * 4.5
          : 3.4 + Math.random() * 7.2;
      particlesRef.current.push({
        x: origin.x + (Math.random() - 0.5) * 40,
        y: origin.y + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (trigger.kind === 'answer' ? 2.1 : 3.2),
        size: trigger.kind === 'answer' ? 4 + Math.random() * 4 : 5 + Math.random() * 6,
        color: colors[i % colors.length],
        alpha: 1,
        decay: trigger.kind === 'answer' ? 0.022 + Math.random() * 0.012 : 0.012 + Math.random() * 0.01,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.24,
        shape: shapes[i % shapes.length],
        gravity: trigger.kind === 'answer' ? 0.14 : 0.16,
      });
    }

    // Cap maximum active particles for crisp 60fps performance
    if (particlesRef.current.length > 260) {
      particlesRef.current = particlesRef.current.slice(-260);
    }

    const startLoop = () => {
      if (rafRef.current !== null) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const tick = () => {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        const nextList: Particle[] = [];
        for (const p of particlesRef.current) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.gravity;
          p.vx *= 0.986;
          p.rotation += p.vr;
          p.alpha -= p.decay;
          if (p.alpha <= 0.02) continue;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;

          if (p.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.shape === 'spark') {
            ctx.fillRect(-p.size * 0.85, -1.3, p.size * 1.7, 2.6);
          } else {
            ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.68);
          }
          ctx.restore();
          nextList.push(p);
        }
        particlesRef.current = nextList;
        if (nextList.length > 0) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
          rafRef.current = null;
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    };

    startLoop();
  }, [trigger]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[995] w-full h-full"
    />
  );
};
