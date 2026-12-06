import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, RotateCcw, X } from 'lucide-react';
import type { AppLanguage } from '../utils/i18n';
import { t } from '../utils/i18n';

interface MissionPassedOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  missionName?: string;
  onRestartTest?: () => void;
  onChooseNewSubject?: () => void;
  lang?: AppLanguage;
}

export const MissionPassedOverlay: React.FC<MissionPassedOverlayProps> = ({
  isOpen,
  onClose,
  missionName,
  onRestartTest,
  onChooseNewSubject,
  lang = 'ka',
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const audio = new Audio(
      '/assets/aistudio/GTA_San_Andreas_-_Mission_passed_sound_-_Volix21_3f48c03a.mp3'
    );
    audio.volume = 0.9;
    audioRef.current = audio;
    audio.play().catch(() => {
      // ignore autoplay block if any
    });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    const timer = setTimeout(() => {
      onClose();
    }, 10500);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [isOpen, onClose]);

  // Real-time Green Screen Chroma Keying on <canvas> so ONLY CJ appears without green background
  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const renderFrame = () => {
      if (!active) return;

      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        if (canvas.width !== 420) canvas.width = 420;
        const aspect = video.videoHeight / video.videoWidth;
        const targetH = Math.round(420 * aspect);
        if (canvas.height !== targetH) canvas.height = targetH;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        try {
          const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = frame.data;
          const len = data.length;

          for (let i = 0; i < len; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const maxRB = r > b ? r : b;

            // Detect bright chroma-key green background (#00FF00 and spill)
            if (g > 75 && g - maxRB > 26) {
              const diff = g - maxRB;
              if (diff > 58) {
                data[i + 3] = 0;
              } else {
                // Feather edge & despill green halo around CJ
                const alphaFactor = 1 - (diff - 26) / 32;
                data[i + 3] = Math.max(0, Math.min(255, Math.round(data[i + 3] * alphaFactor)));
                data[i + 1] = maxRB;
              }
            }
          }
          ctx.putImageData(frame, 0, 0);
        } catch {
          // ignore security / frame read issues
        }
      }

      rafRef.current = requestAnimationFrame(renderFrame);
    };

    video.currentTime = 0;
    video.play().catch(() => {});
    rafRef.current = requestAnimationFrame(renderFrame);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (video) {
        video.pause();
      }
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[1200] flex items-center justify-center overflow-hidden cursor-pointer select-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.72) 100%)',
            backdropFilter: 'blur(2px)',
          }}
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label={t('close', lang)}
            className="fixed top-5 right-5 z-30 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>

          {/* Center Screen Classic GTA San Andreas Condensed Heavy Text */}
          <motion.div
            initial={{ scale: 0.6, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 1.08, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            className="relative z-20 flex flex-col items-center justify-center text-center px-4 pointer-events-none"
          >
            <div
              className="uppercase leading-none"
              style={{
                fontFamily: "'Anton', 'Impact', 'Arial Black', sans-serif",
                fontWeight: 400,
                fontSize: 'clamp(3rem, 9.5vw, 6.8rem)',
                color: '#f7a600',
                WebkitTextStroke: 'clamp(2.5px, 0.42vw, 5px) #000000',
                paintOrder: 'stroke fill',
                textShadow:
                  '0 5px 0 #000000, 0 12px 26px rgba(0,0,0,0.9), -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000',
                letterSpacing: '0.025em',
                transform: 'scaleY(1.06)',
              }}
            >
              MISSION PASSED!
            </div>

            <div
              className="mt-2 sm:mt-3 uppercase leading-none"
              style={{
                fontFamily: "'Anton', 'Impact', 'Arial Black', sans-serif",
                fontWeight: 400,
                fontSize: 'clamp(1.9rem, 5.6vw, 4.1rem)',
                color: '#ffffff',
                WebkitTextStroke: 'clamp(2px, 0.32vw, 4px) #000000',
                paintOrder: 'stroke fill',
                textShadow:
                  '0 4px 0 #000000, 0 10px 22px rgba(0,0,0,0.9), -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000',
                letterSpacing: '0.04em',
              }}
            >
              RESPECT +
            </div>

            {missionName && (
              <div className="mt-4 px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold text-white/95 bg-black/60 border border-white/15">
                {missionName}
              </div>
            )}

            {/* End-of-Test Action Buttons: Restart & New Subject */}
            {(onRestartTest || onChooseNewSubject) && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto mt-5 flex flex-wrap items-center justify-center gap-3"
              >
                {onRestartTest && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRestartTest();
                    }}
                    className="px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 shadow-lg border-2"
                    style={{
                      background: '#f7a600',
                      color: '#111827',
                      borderColor: '#000000',
                    }}
                  >
                    <RotateCcw size={15} />
                    <span>{t('restart_test', lang)}</span>
                  </button>
                )}
                {onChooseNewSubject && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onChooseNewSubject();
                    }}
                    className="px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 shadow-lg border-2"
                    style={{
                      background: '#ffffff',
                      color: '#111827',
                      borderColor: '#000000',
                    }}
                  >
                    <BookOpen size={15} />
                    <span>{t('new_subject', lang)}</span>
                  </button>
                )}
              </div>
            )}
          </motion.div>

          {/* Bottom-Right Transparent Chroma-Keyed CJ Dancing Video */}
          <div className="fixed bottom-0 right-1 sm:right-6 z-20 pointer-events-none flex items-end justify-end">
            <video
              ref={videoRef}
              src="/assets/aistudio/57609c74531c4cc29468493c5662c1fe.HD-1080p-7.2Mbps-30708753_679af935.mp4"
              muted
              loop
              playsInline
              autoPlay
              className="hidden"
            />
            <canvas
              ref={canvasRef}
              className="w-[210px] sm:w-[300px] md:w-[350px] h-auto object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.75)]"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
